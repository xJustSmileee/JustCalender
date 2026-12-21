# Packt die Oberfläche in eine Datei, unterschreibt sie und lädt sie zu GitHub hoch.
# -NurBauen: erstellt nur justcalender.update und lädt nichts hoch.
param([switch]$NurBauen, [string]$Nachricht)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$konto = 'xJustSmileee'
$repo = "$konto/JustCalender"
$main = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$assets = "$main\projekt\app\src\main\assets"
$utf8 = New-Object Text.UTF8Encoding($false)
$rxVersion = '<meta name="app-version" content="([0-9.]+)">'
$rxNativ = '<meta name="app-native" content="(\d+)">'

function Read-Text($p) { return [IO.File]::ReadAllText($p, $utf8).Replace("`r`n", "`n") }
function Invoke-Git {
    $ErrorActionPreference = 'Continue'
    $out = & git -C $main @args 2>&1 | ForEach-Object { "$_" }
    if ($LASTEXITCODE -ne 0) { throw "git $($args[0]): $($out -join ' ')" }
    return $out
}

try {
    $html = Read-Text "$assets\index.html"
    $version = [regex]::Match($html, $rxVersion).Groups[1].Value
    if (-not $version) { throw 'In index.html fehlt die Versionsnummer.' }

    if (-not $NurBauen) {
        $gh = @('C:\AndroidTools\gh\bin\gh.exe', (Get-Command gh -ErrorAction SilentlyContinue).Source) | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
        if (-not $gh) { throw 'Das GitHub-Werkzeug (gh) fehlt.' }
        $ErrorActionPreference = 'Continue'
        $online = (& $gh api -H 'Accept: application/vnd.github.raw' "repos/$repo/contents/projekt/app/src/main/assets/index.html" 2>$null) -join "`n"
        $da = $LASTEXITCODE -eq 0
        $ErrorActionPreference = 'Stop'
        if ($da) {
            $alt = [regex]::Match($online, $rxVersion).Groups[1].Value
            if ([version]$version -le [version]$alt) {
                $a = [version]$alt
                $version = "$($a.Major).$($a.Minor + 1)"
                $html = [regex]::Replace($html, $rxVersion, "<meta name=`"app-version`" content=`"$version`">")
                [IO.File]::WriteAllText("$assets\index.html", $html, $utf8)
            }
            $nAlt = [regex]::Match($online, $rxNativ).Groups[1].Value
            $nNeu = [regex]::Match($html, $rxNativ).Groups[1].Value
            if ($nAlt -ne $nNeu) { Write-Host 'ACHTUNG: Diese Version braucht auch eine neue APK auf den Handys.' }
        }
    }

    # Alles in eine Seite packen; nur genau diese Skripte dürfen laufen
    $sha = [Security.Cryptography.SHA256]::Create()
    $csp = ''
    foreach ($n in 'bilder.js', 'sprueche.js', 'app.js') {
        $js = Read-Text "$assets\$n"
        $tag = "<script src=`"$n`"></script>"
        if (-not $html.Contains($tag) -or $js.Contains('</script')) { throw "$n kann nicht eingebaut werden." }
        $csp += " 'sha256-" + [Convert]::ToBase64String($sha.ComputeHash($utf8.GetBytes($js))) + "'"
        $html = $html.Replace($tag, "<script>$js</script>")
    }
    if (-not $html.Contains("script-src 'self' file:")) { throw 'Die Sicherheitsregel in index.html fehlt.' }
    $html = $html.Replace("script-src 'self' file:", 'script-src' + $csp)

    # Unterschreiben
    $keyDir = @('C:\AndroidTools\JustCalender-Schluessel', $main) | Where-Object { Test-Path "$_\keystore.properties" } | Select-Object -First 1
    if (-not $keyDir) { throw 'Der JustCalender-Schlüssel fehlt.' }
    $kp = @{}
    Get-Content "$keyDir\keystore.properties" | ForEach-Object { $k, $v = $_ -split '=', 2; if ($v) { $kp[$k.Trim()] = $v.Trim() } }
    $cert = New-Object Security.Cryptography.X509Certificates.X509Certificate2("$keyDir\$($kp.storeFile)", $kp.storePassword)
    $rsa = [Security.Cryptography.X509Certificates.RSACertificateExtensions]::GetRSAPrivateKey($cert)
    $daten = $utf8.GetBytes($html)
    $sig = $rsa.SignData($daten, [Security.Cryptography.HashAlgorithmName]::SHA256, [Security.Cryptography.RSASignaturePadding]::Pkcs1)
    $kopf = [Text.Encoding]::ASCII.GetBytes([Convert]::ToBase64String($sig) + "`n")
    [IO.File]::WriteAllBytes("$main\justcalender.update", [byte[]]($kopf + $daten))
    Write-Host "Version $version ist gepackt und unterschrieben."
    if ($NurBauen) { exit 0 }

    # Hochladen
    if (-not (Get-Command git -ErrorAction SilentlyContinue)) { throw 'Git fehlt auf diesem PC.' }
    if (-not (Test-Path "$main\.git")) {
        Invoke-Git init -b main | Out-Null
        Invoke-Git remote add origin "https://github.com/$repo.git" | Out-Null
    }
    $cred = "credential.helper=!'" + $gh.Replace('\', '/') + "' auth git-credential"
    if ($da) {
        Invoke-Git -c credential.helper= -c $cred fetch origin main | Out-Null
        Invoke-Git reset --mixed origin/main | Out-Null
    }
    Invoke-Git add -A | Out-Null
    $geheim = Invoke-Git diff --cached --name-only | Where-Object { $_ -match '\.jks$|keystore\.properties$' }
    if ($geheim) { throw 'Der Schlüssel darf nicht hochgeladen werden.' }
    if (-not $Nachricht) { $Nachricht = "Version $version" }
    Invoke-Git -c "user.name=$konto" -c "user.email=$konto@users.noreply.github.com" commit -m $Nachricht | Out-Null
    Invoke-Git -c credential.helper= -c $cred push origin HEAD:main | Out-Null
    Write-Host "FERTIG: Version $version ist online. Die Handys holen sie sich beim Öffnen der App."
    exit 0
} catch {
    Write-Host "FEHLER: $($_.Exception.Message)"
    exit 1
}

# Findet oder lädt die Bauwerkzeuge und bereitet den Schlüssel vor.
param([switch]$NewKey)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$proj = Split-Path $PSScriptRoot -Parent
$main = Split-Path $proj -Parent
$tools = 'C:\AndroidTools'
$keyDir = "$tools\JustCalender-Schluessel"

function Get-JdkMajor($dir) {
    if (-not $dir -or -not (Test-Path "$dir\bin\javac.exe") -or -not (Test-Path "$dir\release")) { return 0 }
    $m = [regex]::Match((Get-Content "$dir\release" -Raw), 'JAVA_VERSION="(\d+)')
    if ($m.Success) { return [int]$m.Groups[1].Value }
    return 0
}
function Get-Archive($url, $target) {
    $tmp = Join-Path $env:TEMP ("justcalender_" + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Force $tmp | Out-Null
    Write-Host "Lade $url ..."
    Invoke-WebRequest -UseBasicParsing $url -OutFile "$tmp\a.zip"
    Expand-Archive "$tmp\a.zip" "$tmp\x" -Force
    $inner = Get-ChildItem "$tmp\x" -Directory | Select-Object -First 1
    New-Item -ItemType Directory -Force (Split-Path $target -Parent) | Out-Null
    Move-Item $inner.FullName $target
    Remove-Item $tmp -Recurse -Force
}
function Find-Cached($group, $wanted) {
    $p = "$env:USERPROFILE\.gradle\caches\modules-2\files-2.1\$group"
    if ((Test-Path "$p\$wanted") -or -not (Test-Path $p)) { return $wanted }
    $pre = ($wanted -split '\.')[0..1] -join '.'
    $hit = Get-ChildItem $p -Directory | Where-Object { $_.Name -match ('^' + [regex]::Escape($pre) + '\.\d+$') } | Select-Object -Last 1
    if ($hit) { return $hit.Name }
    return $wanted
}

try {
    # Java 17 bis 22
    $jdk = @("$tools\jdk17", "$proj\tools\jdk17", $env:JAVA_HOME, "$env:ProgramFiles\Android\Android Studio\jbr") |
        Where-Object { $v = Get-JdkMajor $_; $v -ge 17 -and $v -le 22 } | Select-Object -First 1
    if (-not $jdk) {
        $jdk = "$tools\jdk17"
        Get-Archive 'https://api.adoptium.net/v3/binary/latest/17/ga/windows/x64/jdk/hotspot/normal/eclipse' $jdk
    }
    $env:JAVA_HOME = $jdk

    # Android-SDK
    $sdk = @("$tools\sdk", "$proj\tools\sdk", $env:ANDROID_HOME, $env:ANDROID_SDK_ROOT, "$env:LOCALAPPDATA\Android\Sdk") |
        Where-Object { $_ -and ((Test-Path "$_\platforms\android-35") -or (Test-Path "$_\platforms\android-34")) } | Select-Object -First 1
    if (-not $sdk) {
        $sdk = "$tools\sdk"
        $cl = "$sdk\cmdline-tools\latest"
        if (-not (Test-Path "$cl\bin\sdkmanager.bat")) {
            Get-Archive 'https://dl.google.com/android/repository/commandlinetools-win-11076708_latest.zip' $cl
        }
        $yes = 1..40 | ForEach-Object { 'y' }
        $yes | & "$cl\bin\sdkmanager.bat" "--sdk_root=$sdk" --licenses | Out-Null
        $yes | & "$cl\bin\sdkmanager.bat" "--sdk_root=$sdk" "platform-tools" "platforms;android-35" "build-tools;35.0.0"
        if (-not (Test-Path "$sdk\platforms\android-35")) { throw 'Das Android-SDK konnte nicht installiert werden.' }
    }
    $api = if (Test-Path "$sdk\platforms\android-35") { 35 } else { 34 }

    # Gradle
    $gradle = @("$tools\gradle-8.9", "$proj\tools\gradle-8.9") | Where-Object { Test-Path "$_\bin\gradle.bat" } | Select-Object -First 1
    if (-not $gradle) {
        $gradle = "$tools\gradle-8.9"
        Get-Archive 'https://services.gradle.org/distributions/gradle-8.9-bin.zip' $gradle
    }

    # Schlüssel
    $src = @($main, $keyDir, $proj) | Where-Object { Test-Path "$_\keystore.properties" } | Select-Object -First 1
    if (-not $src) {
        if (-not $NewKey) { throw 'Kein Schlüssel gefunden. Bitte APK-BAUEN.bat im Hauptordner starten.' }
        New-Item -ItemType Directory -Force $keyDir | Out-Null
        if (Test-Path "$keyDir\justcalender.jks") { throw "In $keyDir liegt eine Schlüsseldatei ohne keystore.properties. Bitte zuerst klären." }
        $b = New-Object byte[] 24
        $rng = [Security.Cryptography.RandomNumberGenerator]::Create(); $rng.GetBytes($b)
        $env:NYX_PW = -join ($b | ForEach-Object { $_.ToString('x2') })
        $ErrorActionPreference = 'Continue'
        & "$jdk\bin\keytool.exe" -genkeypair -storetype PKCS12 -keystore "$keyDir\justcalender.jks" -alias justcalender -keyalg RSA -keysize 4096 -validity 36500 -storepass:env NYX_PW -dname 'CN=JustCalender' 2>$null
        $rc = $LASTEXITCODE
        $ErrorActionPreference = 'Stop'
        if ($rc -ne 0) { throw 'Der Schlüssel konnte nicht erstellt werden.' }
        [IO.File]::WriteAllText("$keyDir\keystore.properties", "storeFile=justcalender.jks`r`nstorePassword=$env:NYX_PW`r`nkeyAlias=justcalender`r`nkeyPassword=$env:NYX_PW`r`n")
        $env:NYX_PW = $null
        Write-Host "Neuer Schlüssel erstellt: $keyDir (bitte auf einen USB-Stick kopieren)"
        $src = $keyDir
    }
    foreach ($dest in $keyDir, $proj) {
        if ($src -ne $dest) {
            New-Item -ItemType Directory -Force $dest | Out-Null
            if ($dest -eq $proj -or -not (Test-Path "$dest\keystore.properties")) {
                Copy-Item "$src\justcalender.jks", "$src\keystore.properties" $dest -Force
            }
        }
    }

    $agp = Find-Cached 'com.android.tools.build\gradle' '8.7.3'
    $kt = Find-Cached 'org.jetbrains.kotlin\kotlin-gradle-plugin' '2.0.21'
    $lines = '@echo off', "set `"JAVA_HOME=$jdk`"", "set `"ANDROID_HOME=$sdk`"", "set `"ANDROID_SDK_ROOT=$sdk`"", "set `"NYX_GRADLE=$gradle\bin\gradle.bat`"", "set `"NYX_AGP=$agp`"", "set `"NYX_KOTLIN=$kt`"", "set `"NYX_SDK=$api`""
    [IO.File]::WriteAllText("$proj\build-env.bat", ($lines -join "`r`n") + "`r`n", [Text.Encoding]::Default)
    exit 0
} catch {
    Write-Host "FEHLER: $($_.Exception.Message)"
    exit 1
}

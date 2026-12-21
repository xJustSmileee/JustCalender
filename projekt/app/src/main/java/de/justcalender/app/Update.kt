package de.justcalender.app

import android.content.Context
import android.content.pm.PackageManager
import android.util.Base64
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.PublicKey
import java.security.Signature
import java.security.cert.CertificateFactory

/**
 * Holt neue Oberflächen von GitHub. Aufbau der Datei: erste Zeile Unterschrift (Base64), danach die HTML-Seite.
 * Angenommen wird nur, was mit demselben Schlüssel unterschrieben ist wie die installierte APK.
 */
object Update {
    /** Stand der Kotlin-Brücke. Erhöhen, wenn eine neue Oberfläche neue Kotlin-Funktionen braucht. */
    private const val NATIV = 1
    private const val ADRESSE = "https://raw.githubusercontent.com/xJustSmileee/JustCalender/main/justcalender.update"
    private const val STUNDE = 3600000L
    private const val MAX = 5000000

    private fun datei(c: Context) = File(c.filesDir, "oberflaeche.update")
    private fun prefs(c: Context) = c.getSharedPreferences("update", Context.MODE_PRIVATE)
    private fun meta(html: String, name: String): String? =
        Regex("<meta name=\"$name\" content=\"([0-9.]+)\">").find(html)?.groupValues?.get(1)

    private fun neuer(a: String, b: String): Boolean {
        val x = a.split(".").map { it.toIntOrNull() ?: 0 }
        val y = b.split(".").map { it.toIntOrNull() ?: 0 }
        for (i in 0 until maxOf(x.size, y.size)) {
            val d = x.getOrElse(i) { 0 } - y.getOrElse(i) { 0 }
            if (d != 0) return d > 0
        }
        return false
    }

    private fun schluessel(c: Context): PublicKey {
        val info = c.packageManager.getPackageInfo(c.packageName, PackageManager.GET_SIGNING_CERTIFICATES)
        val roh = info.signingInfo!!.apkContentsSigners[0].toByteArray()
        return CertificateFactory.getInstance("X.509").generateCertificate(ByteArrayInputStream(roh)).publicKey
    }

    private fun eingebaut(c: Context): String = c.packageManager.getPackageInfo(c.packageName, 0).versionName ?: "0"

    /** Liefert die HTML-Seite, wenn Unterschrift und Brückenstand passen, sonst null. */
    private fun geprueft(c: Context, roh: ByteArray): String? {
        val ende = roh.indexOf(10)
        if (ende <= 0) return null
        val s = Signature.getInstance("SHA256withRSA")
        s.initVerify(schluessel(c))
        s.update(roh, ende + 1, roh.size - ende - 1)
        if (!s.verify(Base64.decode(String(roh, 0, ende, Charsets.US_ASCII).trim(), Base64.DEFAULT))) return null
        val html = String(roh, ende + 1, roh.size - ende - 1, Charsets.UTF_8)
        val nativ = meta(html, "app-native")?.toIntOrNull() ?: return null
        return if (nativ <= NATIV) html else null
    }

    /** Geladene Oberfläche, falls sie neuer ist als die mit der APK installierte. */
    @Synchronized
    fun gespeichert(c: Context): String? {
        return try {
            val f = datei(c)
            if (!f.exists()) return null
            val html = geprueft(c, f.readBytes())
            val v = if (html != null) meta(html, "app-version") else null
            if (v != null && neuer(v, eingebaut(c))) html else {
                f.delete()
                null
            }
        } catch (e: Exception) {
            null
        }
    }

    /** Version, die beim nächsten Start gezeigt wird. */
    fun version(c: Context): String = gespeichert(c)?.let { meta(it, "app-version") } ?: eingebaut(c)

    /** Startet eine geladene Oberfläche nicht, wird sie entfernt und nicht noch einmal geholt. */
    @Synchronized
    fun verwerfen(c: Context) {
        val v = gespeichert(c)?.let { meta(it, "app-version") }
        if (v != null) prefs(c).edit().putString("kaputt", v).commit()
        datei(c).delete()
    }

    /** Antwort: "neu", "aktuell" oder "fehler". Von selbst höchstens einmal pro Stunde. */
    @Synchronized
    fun suchen(c: Context, vonHand: Boolean): String {
        val p = prefs(c)
        val jetzt = System.currentTimeMillis()
        if (!vonHand && jetzt - p.getLong("zuletzt", 0L) in 0 until STUNDE) return "aktuell"
        return try {
            val roh = laden() ?: return "fehler"
            val html = geprueft(c, roh) ?: return "fehler"
            val version = meta(html, "app-version") ?: return "fehler"
            p.edit().putLong("zuletzt", jetzt).apply()
            val jetzige = version(c)
            if (!neuer(version, jetzige) || version == p.getString("kaputt", "")) return "aktuell"
            val t = File(c.filesDir, "oberflaeche.neu")
            t.writeBytes(roh)
            if (t.renameTo(datei(c))) "neu" else "fehler"
        } catch (e: Exception) {
            "fehler"
        }
    }

    private fun laden(): ByteArray? {
        val v = URL(ADRESSE).openConnection() as HttpURLConnection
        v.connectTimeout = 10000
        v.readTimeout = 15000
        v.useCaches = false
        try {
            if (v.responseCode != 200) return null
            val aus = ByteArrayOutputStream()
            v.inputStream.use { ein ->
                val b = ByteArray(16384)
                while (true) {
                    val n = ein.read(b)
                    if (n < 0) break
                    aus.write(b, 0, n)
                    if (aus.size() > MAX) return null
                }
            }
            return aus.toByteArray()
        } finally {
            v.disconnect()
        }
    }
}

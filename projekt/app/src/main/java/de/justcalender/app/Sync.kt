package de.justcalender.app

import java.net.HttpURLConnection
import java.net.URL

/** Verbindung zur Familien-Datenbank. Erlaubt sind nur die vier festen Funktionen. */
object Sync {
    private const val BASIS = "https://kgzhgajipjyuberpptdg.supabase.co/rest/v1/rpc/"
    private const val SCHLUESSEL = "sb_publishable_LwnpcbtXKqfTH3PrjupApw_aTY9o203"
    private val ERLAUBT = setOf("jc_create", "jc_join", "jc_sync", "jc_rename")

    fun senden(fn: String, body: String): Pair<Int, String> {
        if (fn !in ERLAUBT) return Pair(0, "")
        return try {
            val v = URL(BASIS + fn).openConnection() as HttpURLConnection
            try {
                v.requestMethod = "POST"
                v.connectTimeout = 10000
                v.readTimeout = 20000
                v.doOutput = true
                v.setRequestProperty("apikey", SCHLUESSEL)
                v.setRequestProperty("Content-Type", "application/json")
                v.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
                val status = v.responseCode
                val ein = if (status < 400) v.inputStream else v.errorStream
                Pair(status, ein?.use { String(it.readBytes(), Charsets.UTF_8) } ?: "")
            } finally {
                v.disconnect()
            }
        } catch (e: Exception) {
            Pair(0, "")
        }
    }
}

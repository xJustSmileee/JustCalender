package de.justcalender.app

import org.json.JSONArray
import org.json.JSONObject
import java.text.Collator
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

/** Was in den Widgets steht. Dazu die Termin-Erinnerungen. Rechnet genauso wie app.js (occ, eventsOn, tasksOn, alarms). */
object WidgetDaten {
    /** [fertig] ist nur bei Aufgaben gesetzt, [farbe] ist leer oder #rrggbb. */
    class Zeile(val kopf: Boolean, val text: String, val neben: String, val farbe: String, val fertig: Boolean?)

    private val TEILE = listOf("m", "t", "a", "")
    private val UHRZEIT = Regex("([01]\\d|2[0-3]):[0-5]\\d")
    private const val HAUPTFARBE = "#0e8f7e"

    fun datum(tag: Long, muster: String): String =
        LocalDate.ofEpochDay(tag).format(DateTimeFormatter.ofPattern(muster, Locale.GERMAN))

    /** Eigene Daten der App, ergänzt um Neueres, das im Hintergrund geholt wurde. */
    fun zusammen(daten: JSONObject, frisch: JSONObject?): Map<String, JSONObject> {
        val m = LinkedHashMap<String, JSONObject>()
        for (quelle in listOf(daten.optJSONObject("items"), frisch)) {
            if (quelle == null) continue
            for (id in quelle.keys()) {
                val o = quelle.optJSONObject(id) ?: continue
                val alt = m[id]
                if (alt == null || o.optLong("u") > alt.optLong("u")) m[id] = o
            }
        }
        return m
    }

    fun hatPersonen(m: Map<String, JSONObject>) = alle(m, "m").isNotEmpty()

    fun aufgaben(m: Map<String, JSONObject>, me: String, tag: Long): List<Zeile> {
        val out = ArrayList<Zeile>()
        val ordnung = Collator.getInstance(Locale.GERMAN)
        val kinder = alle(m, "m").filter { it.optString("role") == "k" }
            .sortedWith { a, b -> ordnung.compare(a.optString("name"), b.optString("name")) }
        val ich = kinder.find { it.optString("id") == me }
        val iso = LocalDate.ofEpochDay(tag).toString()
        for (k in if (ich != null) listOf(ich) else kinder) {
            val id = k.optString("id")
            val heute = alle(m, "t").filter { id in liste(it, "who") && faellig(it, tag) }
                .sortedBy { TEILE.indexOf(it.optString("part")) }
            if (heute.isEmpty()) continue
            val zeilen = heute.map { t ->
                val d = m["d_" + t.optString("id") + "_" + id + "_" + iso]
                val p = t.optInt("pts")
                Zeile(false, (t.optString("emoji") + " " + t.optString("title")).trim(), if (p > 0) "$p ★" else "", "", d != null && !d.optBoolean("x"))
            }
            out.add(Zeile(true, (k.optString("emoji") + " " + k.optString("name")).trim(), "${zeilen.count { it.fertig == true }} von ${zeilen.size}", k.optString("color"), null))
            out.addAll(zeilen)
        }
        return out
    }

    fun termine(m: Map<String, JSONObject>, me: String, heute: Long, tage: Int): List<Zeile> {
        val out = ArrayList<Zeile>()
        val kind = m[me]?.let { !it.optBoolean("x") && it.optString("role") == "k" } ?: false
        val ordnung = Collator.getInstance(Locale.GERMAN)
        val termine = alle(m, "e").filter { !kind || liste(it, "who").let { w -> w.isEmpty() || me in w } }
        for (n in heute until heute + tage) {
            val l = termine.filter { start(it, n) != null }.sortedWith(
                compareBy<JSONObject> { if (it.optBoolean("allDay")) 0 else 1 }.thenBy { it.optString("start") }
                    .thenComparator { a, b -> ordnung.compare(a.optString("title"), b.optString("title")) }
            )
            if (l.isEmpty()) continue
            val name = if (n == heute) "Heute" else if (n == heute + 1) "Morgen" else datum(n, "EEEE")
            out.add(Zeile(true, name, datum(n, "d. MMMM"), "", null))
            for (e in l) {
                val wer = liste(e, "who").mapNotNull { m[it] }.firstOrNull { !it.optBoolean("x") }
                out.add(Zeile(false, e.optString("title"), if (e.optBoolean("allDay")) "ganztägig" else e.optString("start"), wer?.optString("color") ?: HAUPTFARBE, null))
            }
            if (out.size >= 60) break
        }
        return out
    }

    /**
     * Die nächsten Erinnerungen, wie alarms() in app.js. [neu] sind Termine, die gerade erst von einem anderen
     * Handy kamen: Ist ihre Erinnerungszeit schon vorbei, der Termin aber noch nicht, wird sofort erinnert.
     */
    fun erinnerungen(m: Map<String, JSONObject>, me: String, jetzt: Long, zone: ZoneId, neu: Set<String>): JSONArray {
        val heute = java.time.Instant.ofEpochMilli(jetzt).atZone(zone).toLocalDate().toEpochDay()
        val ordnung = Collator.getInstance(Locale.GERMAN)
        val termine = alle(m, "e").filter { e -> e.optInt("rem", -1) >= 0 && liste(e, "who").let { me.isEmpty() || it.isEmpty() || me in it } }
        val out = ArrayList<Pair<Long, JSONObject>>()
        for (n in heute..heute + 21) {
            val l = termine.filter { start(it, n) == n }.sortedWith(
                compareBy<JSONObject> { if (ganztags(it)) 0 else 1 }.thenBy { it.optString("start") }
                    .thenComparator { a, b -> ordnung.compare(a.optString("title"), b.optString("title")) }
            )
            for (e in l) {
                val ganz = ganztags(e)
                val uhr = if (ganz) "08:00" else e.optString("start")
                val beginn = LocalDate.ofEpochDay(n).atTime(LocalTime.parse(uhr)).atZone(zone).toInstant().toEpochMilli()
                var t = beginn - minOf(20160, e.optInt("rem")) * 60000L
                if (t <= jetzt && beginn > jetzt && e.optString("id") in neu) t = jetzt
                else if (t <= jetzt) continue
                val ort = e.optString("place")
                val text = datum(n, "EE, d. MMM") + (if (ganz) "" else ", $uhr Uhr") + (if (ort.isEmpty()) "" else " · $ort")
                out.add(Pair(t, JSONObject().put("t", t).put("title", e.optString("title").ifEmpty { "Termin" }).put("text", text)))
            }
        }
        val a = JSONArray()
        out.sortedBy { it.first }.take(50).forEach { a.put(it.second) }
        return a
    }

    private fun ganztags(e: JSONObject) = e.optBoolean("allDay") || !UHRZEIT.matches(e.optString("start"))

    private fun alle(m: Map<String, JSONObject>, art: String) =
        m.values.filter { it.optString("k") == art && !it.optBoolean("x") }

    private fun liste(o: JSONObject, name: String): List<String> {
        val a: JSONArray = o.optJSONArray(name) ?: return emptyList()
        return (0 until a.length()).map { a.optString(it) }
    }

    private fun tag(s: String): Long? = try {
        LocalDate.parse(s).toEpochDay()
    } catch (e: Exception) {
        null
    }

    private fun wochentag(n: Long) = LocalDate.ofEpochDay(n).dayOfWeek.value - 1

    private fun faellig(t: JSONObject, n: Long): Boolean {
        val am = tag(t.optString("date"))
        if (am != null) return am == n
        val ab = tag(t.optString("from"))
        return wochentag(n).toString() in liste(t, "days") && (ab == null || ab <= n)
    }

    /** Starttag des Vorkommens, das auf Tag n fällt. */
    fun start(e: JSONObject, n: Long): Long? {
        val s = tag(e.optString("date")) ?: return null
        val dauer = minOf(60L, maxOf(0L, (tag(e.optString("end")) ?: s) - s))
        val bis = tag(e.optString("until"))
        val a = LocalDate.ofEpochDay(s)
        val aus = liste(e, "ex")
        var k = n
        while (k >= n - dauer && k >= s) {
            val b = LocalDate.ofEpochDay(k)
            val abstand = k - s
            val trifft = abstand == 0L || when (e.optString("rep")) {
                "d" -> true
                "w" -> abstand % 7 == 0L
                "2w" -> abstand % 14 == 0L
                "m" -> gleicherTag(a, b)
                "y" -> a.month == b.month && gleicherTag(a, b)
                else -> false
            }
            if (trifft && (bis == null || k <= bis) && b.toString() !in aus) return k
            k--
        }
        return null
    }

    /** Der 31. fällt in kurzen Monaten auf den letzten Tag. */
    private fun gleicherTag(a: LocalDate, b: LocalDate) = b.dayOfMonth == minOf(a.dayOfMonth, b.lengthOfMonth())
}

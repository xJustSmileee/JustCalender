package de.justcalender.app

import android.app.AlarmManager
import android.app.PendingIntent
import android.app.job.JobInfo
import android.app.job.JobScheduler
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.Paint
import android.net.Uri
import android.os.Build
import android.view.View
import android.widget.RemoteViews
import android.widget.RemoteViewsService
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.time.LocalDate
import java.time.ZoneId

class AufgabenWidget : Widget()
class TermineWidget : Widget()

abstract class Widget : AppWidgetProvider() {
    override fun onReceive(c: Context, i: Intent) {
        if (i.action == Widgets.MITTERNACHT) Widgets.auffrischen(c) else super.onReceive(c, i)
    }

    override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) = Widgets.auffrischen(c)

    override fun onDisabled(c: Context) = Widgets.planen(c)
}

object Widgets {
    const val MITTERNACHT = "de.justcalender.app.NEUER_TAG"
    // Zwei Nummern im Wechsel: der laufende Auftrag darf sich nicht selbst neu stellen
    private const val JOB = 8
    private const val JOB2 = 9
    private const val ABSTAND = 300000L
    private var zuletzt = ""
    private val netz = Any()

    private fun klasse(art: String) = if (art == "task") AufgabenWidget::class.java else TermineWidget::class.java

    private fun ids(c: Context, art: String): IntArray =
        AppWidgetManager.getInstance(c)?.getAppWidgetIds(ComponentName(c, klasse(art))) ?: IntArray(0)

    private fun vorhanden(c: Context) = ids(c, "task").isNotEmpty() || ids(c, "cal").isNotEmpty()

    /** Bietet das Widget zum Ablegen an. Falsch, wenn der Startbildschirm das nicht kann. */
    fun anbieten(c: Context, art: String): Boolean {
        val m = AppWidgetManager.getInstance(c) ?: return false
        return m.isRequestPinAppWidgetSupported && m.requestPinAppWidget(ComponentName(c, klasse(art)), null, null)
    }

    /* ---------- Daten ---------- */

    private fun lesen(f: File): JSONObject? = try {
        if (f.exists()) JSONObject(f.readText(Charsets.UTF_8)) else null
    } catch (e: Exception) {
        null
    }

    fun daten(c: Context): JSONObject? = synchronized(Speicher.lock) {
        lesen(File(c.filesDir, "daten.json")) ?: lesen(File(c.filesDir, "daten.alt"))
    }

    private fun code(d: JSONObject?) = d?.optJSONObject("fam")?.optString("code") ?: ""

    /** Im Hintergrund Geholtes gilt nur, solange die App selbst noch nicht so weit ist. */
    @Synchronized
    private fun frisch(c: Context, d: JSONObject): JSONObject? {
        val f = File(c.filesDir, "widget.json")
        val w = lesen(f) ?: return null
        if (code(d).isNotEmpty() && w.optString("code") == code(d) && w.optLong("seq") > d.optLong("seq")) return w
        f.delete()
        return null
    }

    @Synchronized
    private fun merken(c: Context, w: JSONObject) {
        val tmp = File(c.filesDir, "widget.tmp")
        tmp.writeText(w.toString(), Charsets.UTF_8)
        tmp.renameTo(File(c.filesDir, "widget.json"))
    }

    /**
     * Holt Neues von den anderen Handys, für die Widgets und die Termin-Erinnerungen.
     * Die Daten der App bleiben dabei unberührt.
     */
    fun holen(c: Context) = synchronized(netz) {
        try {
            abholen(c)
        } finally {
            // Hält auch den Auftrag für die Widgets am Laufen
            auffrischen(c)
        }
    }

    private fun abholen(c: Context) {
        val d = daten(c) ?: return
        val code = code(d)
        if (code.isEmpty() || d.optBoolean("gone") || d.optBoolean("wait")) return
        val w = frisch(c, d) ?: JSONObject().put("code", code).put("seq", d.optLong("seq")).put("items", JSONObject())
        val items = w.optJSONObject("items") ?: return
        var neu = false
        val termine = HashSet<String>()
        val eigene = d.optJSONObject("items")
        for (runde in 1..20) {
            val frage = JSONObject().put("p_code", code).put("p_since", w.optLong("seq")).put("p_items", JSONArray())
            val (status, text) = Sync.senden("jc_sync", frage.toString())
            if (status != 200) break
            val antwort = try {
                JSONObject(text)
            } catch (e: Exception) {
                break
            }
            val l = antwort.optJSONArray("items") ?: break
            for (i in 0 until l.length()) {
                val o = l.optJSONObject(i) ?: continue
                if (o.optString("k") !in setOf("m", "e", "t", "d")) continue
                val id = o.optString("id")
                items.put(id, o)
                // Was dieses Handy selbst eingetragen hat, ist nicht neu
                val alt = eigene?.optJSONObject(id)
                if (o.optString("k") == "e" && (alt == null || o.optLong("u") > alt.optLong("u"))) termine.add(id)
            }
            if (antwort.optLong("seq") > w.optLong("seq")) neu = true
            w.put("seq", maxOf(w.optLong("seq"), antwort.optLong("seq")))
            if (!antwort.optBoolean("more")) break
        }
        if (neu) merken(c, w)
        erinnern(c, termine, true)
    }

    /**
     * Stellt die Erinnerungen der nächsten drei Wochen neu, samt allem, was im Hintergrund geholt wurde.
     * Ohne [immer] nur, wenn das neuer ist als der Stand der App. Sonst falsch, dann gilt die Liste der App.
     */
    fun erinnern(c: Context, neu: Set<String>, immer: Boolean): Boolean {
        val d = daten(c) ?: return false
        val items = frisch(c, d)?.optJSONObject("items")
        if (items == null && !immer) return false
        val m = WidgetDaten.zusammen(d, items)
        Reminder.store(c, WidgetDaten.erinnerungen(m, d.optString("me"), System.currentTimeMillis(), ZoneId.systemDefault(), neu).toString())
        Reminder.schedule(c)
        return true
    }

    /** Hat dieses Gerät eine Familie, mit der es sich abgleicht? */
    fun verbunden(c: Context): Boolean = daten(c).let { code(it).isNotEmpty() && it?.optBoolean("gone") != true }

    fun zeilen(c: Context, art: String): List<WidgetDaten.Zeile> {
        val d = daten(c) ?: return emptyList()
        val m = WidgetDaten.zusammen(d, frisch(c, d)?.optJSONObject("items"))
        val heute = LocalDate.now().toEpochDay()
        return if (art == "task") WidgetDaten.aufgaben(m, d.optString("me"), heute) else WidgetDaten.termine(m, d.optString("me"), heute, 30)
    }

    fun dunkel(c: Context): Boolean = when (daten(c)?.optString("theme")) {
        "light" -> false
        "auto" -> c.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK == Configuration.UI_MODE_NIGHT_YES
        else -> true
    }

    /* ---------- Zeichnen ---------- */

    /** Nach dem Speichern: nur neu zeichnen, wenn sich wirklich etwas geändert hat. */
    @Synchronized
    fun geaendert(c: Context, json: String) {
        if (json == zuletzt) return
        zuletzt = json
        auffrischen(c)
    }

    fun auffrischen(c: Context) {
        val m = AppWidgetManager.getInstance(c) ?: return
        for (art in listOf("task", "cal")) {
            val ids = ids(c, art)
            if (ids.isEmpty()) continue
            for (id in ids) m.updateAppWidget(id, bauen(c, art, id))
            @Suppress("DEPRECATION")
            m.notifyAppWidgetViewDataChanged(ids, R.id.w_liste)
        }
        planen(c)
    }

    private fun oeffnen(c: Context, art: String, aenderbar: Boolean): PendingIntent {
        val i = Intent(c, MainActivity::class.java).putExtra("tab", art)
            .setData(Uri.parse("justcalender://" + art)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        // Die Vorlage für die Zeilen muss Android ergänzen dürfen, ihr Ziel steht aber fest
        val art2 = if (!aenderbar) PendingIntent.FLAG_IMMUTABLE else if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0
        return PendingIntent.getActivity(c, if (aenderbar) 11 else 10, i, PendingIntent.FLAG_UPDATE_CURRENT or art2)
    }

    @Suppress("DEPRECATION")
    private fun bauen(c: Context, art: String, id: Int): RemoteViews {
        val dunkel = dunkel(c)
        val v = RemoteViews(c.packageName, R.layout.widget)
        val d = daten(c)
        val leer = if (d == null || !WidgetDaten.hatPersonen(WidgetDaten.zusammen(d, null))) "Öffne JustCalender und lege deine Familie an."
        else if (art == "task") "Heute keine Aufgaben" else "In den nächsten 30 Tagen steht nichts an"
        v.setInt(R.id.w_grund, "setBackgroundResource", if (dunkel) R.drawable.w_grund_dunkel else R.drawable.w_grund_hell)
        v.setImageViewResource(R.id.w_bild, if (art == "task") R.drawable.w_aufgaben else R.drawable.w_termine)
        v.setTextViewText(R.id.w_titel, if (art == "task") "Aufgaben" else "Termine")
        v.setTextViewText(R.id.w_datum, WidgetDaten.datum(LocalDate.now().toEpochDay(), "EE, d. MMM"))
        v.setTextViewText(R.id.w_leer, leer)
        v.setTextColor(R.id.w_titel, schrift(dunkel))
        v.setTextColor(R.id.w_datum, leise(dunkel))
        v.setTextColor(R.id.w_leer, leise(dunkel))
        v.setRemoteAdapter(R.id.w_liste, Intent(c, WidgetListe::class.java).setData(Uri.parse("justcalender://$art/$id")))
        v.setEmptyView(R.id.w_liste, R.id.w_leer)
        v.setPendingIntentTemplate(R.id.w_liste, oeffnen(c, art, true))
        v.setOnClickPendingIntent(R.id.w_grund, oeffnen(c, art, false))
        return v
    }

    fun schrift(dunkel: Boolean) = Color.parseColor(if (dunkel) "#e7eeee" else "#1d2a2c")
    fun leise(dunkel: Boolean) = Color.parseColor(if (dunkel) "#9fb0b2" else "#5f6d70")

    /* ---------- Zeitplan ---------- */

    fun gehoert(job: Int) = job == JOB || job == JOB2

    /** Stellt den nächsten Auftrag. Android kann ihn zum Stromsparen etwas verschieben. */
    fun naechster(c: Context, jetzt: Int) {
        c.getSystemService(JobScheduler::class.java).schedule(
            JobInfo.Builder(if (jetzt == JOB) JOB2 else JOB, ComponentName(c, Waechter::class.java))
                .setMinimumLatency(ABSTAND)
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setPersisted(true)
                .build()
        )
    }

    /** Solange ein Widget liegt: etwa alle 5 Minuten nachsehen und um Mitternacht den neuen Tag zeigen. */
    fun planen(c: Context) {
        val js = c.getSystemService(JobScheduler::class.java)
        val am = c.getSystemService(AlarmManager::class.java)
        val pi = PendingIntent.getBroadcast(
            c, 12, Intent(c, AufgabenWidget::class.java).setAction(MITTERNACHT),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        if (!vorhanden(c)) {
            js.cancel(JOB)
            js.cancel(JOB2)
            am.cancel(pi)
            return
        }
        // Bis Version 1.4 lief ein fester 15-Minuten-Auftrag
        if (js.getPendingJob(JOB)?.isPeriodic == true) js.cancel(JOB)
        if (js.getPendingJob(JOB) == null && js.getPendingJob(JOB2) == null) naechster(c, JOB2)
        val t = LocalDate.now().plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli() + 1000
        if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()) am.setExact(AlarmManager.RTC, t, pi)
        else am.set(AlarmManager.RTC, t, pi)
    }
}

/** Liefert dem Startbildschirm die einzelnen Zeilen. */
class WidgetListe : RemoteViewsService() {
    override fun onGetViewFactory(i: Intent): RemoteViewsFactory = Zeilen(applicationContext, i.data?.host ?: "task")
}

private class Zeilen(val c: Context, val art: String) : RemoteViewsService.RemoteViewsFactory {
    private var zeilen = emptyList<WidgetDaten.Zeile>()
    private var dunkel = true

    override fun onCreate() {}
    override fun onDestroy() {}
    override fun getCount() = zeilen.size
    override fun getLoadingView(): RemoteViews? = null
    override fun getViewTypeCount() = 2
    override fun getItemId(p: Int) = p.toLong()
    override fun hasStableIds() = false

    override fun onDataSetChanged() {
        dunkel = Widgets.dunkel(c)
        zeilen = Widgets.zeilen(c, art)
    }

    private fun farbe(s: String, sonst: Int) = try {
        Color.parseColor(s)
    } catch (e: Exception) {
        sonst
    }

    override fun getViewAt(p: Int): RemoteViews {
        val z = zeilen.getOrNull(p) ?: return RemoteViews(c.packageName, R.layout.widget_zeile)
        val v = RemoteViews(c.packageName, if (z.kopf) R.layout.widget_kopf else R.layout.widget_zeile)
        v.setTextViewText(R.id.z_text, z.text)
        v.setTextViewText(R.id.z_neben, z.neben)
        v.setTextColor(R.id.z_neben, Widgets.leise(dunkel))
        v.setTextColor(R.id.z_text, if (z.fertig == true) Widgets.leise(dunkel) else Widgets.schrift(dunkel))
        if (z.kopf) {
            v.setViewVisibility(R.id.z_punkt, if (z.farbe.isEmpty()) View.GONE else View.VISIBLE)
        } else {
            v.setInt(R.id.z_text, "setPaintFlags", Paint.ANTI_ALIAS_FLAG or if (z.fertig == true) Paint.STRIKE_THRU_TEXT_FLAG else 0)
            v.setImageViewResource(R.id.z_punkt, if (z.fertig == null) R.drawable.w_strich else if (z.fertig) R.drawable.w_fertig else R.drawable.w_offen)
        }
        if (z.fertig == null) v.setInt(R.id.z_punkt, "setColorFilter", farbe(z.farbe, Widgets.leise(dunkel)))
        else v.setInt(R.id.z_punkt, "setColorFilter", if (z.fertig) Color.parseColor(if (dunkel) "#74d3a2" else "#18794e") else Widgets.leise(dunkel))
        v.setOnClickFillInIntent(R.id.z_zeile, Intent())
        return v
    }
}

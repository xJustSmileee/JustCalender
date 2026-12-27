package de.justcalender.app

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import org.json.JSONArray
import org.json.JSONObject

/** Warnt Eltern, wenn auf einem anderen Handy die PIN mehrmals falsch eingegeben wurde. */
object Warnung {
    private const val JOB = 7
    private const val ABSTAND = 900000L

    private fun prefs(c: Context) = c.getSharedPreferences("wache", Context.MODE_PRIVATE)

    @Synchronized
    fun einstellen(c: Context, json: String) {
        val js = c.getSystemService(JobScheduler::class.java)
        if (json.isEmpty()) {
            js.cancel(JOB)
            prefs(c).edit().clear().commit()
            return
        }
        val o = try {
            JSONObject(json)
        } catch (e: Exception) {
            return
        }
        val code = o.optString("code")
        val p = prefs(c)
        val seq = if (p.getString("code", "") == code) maxOf(p.getLong("seq", 0L), o.optLong("seq")) else o.optLong("seq")
        p.edit().putString("code", code).putLong("seq", seq).commit()
        if (js.getPendingJob(JOB) == null) {
            js.schedule(
                JobInfo.Builder(JOB, ComponentName(c, Waechter::class.java))
                    .setPeriodic(ABSTAND)
                    .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                    .setPersisted(true)
                    .build()
            )
        }
    }

    /** Holt alles seit dem letzten Mal und meldet neue Warnungen. */
    fun pruefen(c: Context) {
        val p = prefs(c)
        val code = p.getString("code", "") ?: ""
        if (code.isEmpty()) return
        var seq = p.getLong("seq", 0L)
        for (runde in 1..20) {
            val frage = JSONObject().put("p_code", code).put("p_since", seq).put("p_items", JSONArray())
            val (status, text) = Sync.senden("jc_sync", frage.toString())
            if (status != 200) return
            val antwort = try {
                JSONObject(text)
            } catch (e: Exception) {
                return
            }
            // Inzwischen verlassen oder gewechselt
            if (p.getString("code", "") != code) return
            val l = antwort.optJSONArray("items") ?: return
            for (i in 0 until l.length()) {
                val o = l.optJSONObject(i) ?: continue
                if (o.optString("k") == "w" && !o.optBoolean("x")) zeigen(c, o.optString("id"), o.optString("text"))
            }
            seq = maxOf(seq, antwort.optLong("seq"))
            p.edit().putLong("seq", seq).commit()
            if (!antwort.optBoolean("more")) return
        }
    }

    /** Jede Warnung erscheint nur einmal. */
    @Synchronized
    fun zeigen(c: Context, id: String, text: String) {
        val p = prefs(c)
        val gesehen = (p.getString("gesehen", "") ?: "").split(",").filter { it.isNotEmpty() }
        if (id.isEmpty() || id in gesehen) return
        p.edit().putString("gesehen", (gesehen + id).takeLast(100).joinToString(",")).commit()
        val nm = c.getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(
            NotificationChannel("sicherheit", "Kindersicherung", NotificationManager.IMPORTANCE_HIGH)
        )
        val open = PendingIntent.getActivity(
            c, 3, Intent(c, MainActivity::class.java), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        nm.notify(
            id.hashCode(), Notification.Builder(c, "sicherheit")
                .setSmallIcon(R.drawable.ic_note)
                .setColor(0xFFF26B5B.toInt())
                .setContentTitle("Falsche Eltern-PIN")
                .setContentText(text)
                .setStyle(Notification.BigTextStyle().bigText(text))
                .setContentIntent(open)
                .setAutoCancel(true)
                .build()
        )
    }
}

/** Schaut etwa alle 15 Minuten nach neuen Terminen, damit Erinnerungen auch bei geschlossener App stimmen. */
object Terminwache {
    const val JOB = 10
    private const val ABSTAND = 900000L

    fun planen(c: Context) {
        val js = c.getSystemService(JobScheduler::class.java)
        if (!Widgets.verbunden(c)) return js.cancel(JOB)
        if (js.getPendingJob(JOB) != null) return
        js.schedule(
            JobInfo.Builder(JOB, ComponentName(c, Waechter::class.java))
                .setPeriodic(ABSTAND)
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setPersisted(true)
                .build()
        )
    }
}

class Waechter : JobService() {
    override fun onStartJob(params: JobParameters): Boolean {
        val widget = Widgets.gehoert(params.jobId)
        if (widget) Widgets.naechster(applicationContext, params.jobId)
        Thread {
            try {
                if (widget || params.jobId == Terminwache.JOB) Widgets.holen(applicationContext) else Warnung.pruefen(applicationContext)
            } finally {
                jobFinished(params, false)
            }
        }.start()
        return true
    }

    override fun onStopJob(params: JobParameters): Boolean = false
}

package de.justcalender.app

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import org.json.JSONArray

/** Es ist immer nur der nächste Wecker gestellt. Klingelt er, folgt der übernächste. */
object Reminder {
    const val ACTION = "de.justcalender.app.ERINNERN"
    private const val FLAGS = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    private const val ZU_SPAET = 3600000L

    private fun prefs(c: Context) = c.getSharedPreferences("erinnerung", Context.MODE_PRIVATE)

    private fun liste(c: Context): JSONArray = try {
        JSONArray(prefs(c).getString("liste", "[]"))
    } catch (e: Exception) {
        JSONArray()
    }

    @Synchronized
    fun store(c: Context, json: String) {
        // Fällige, noch nicht gezeigte Erinnerungen gehen beim Ersetzen der Liste nicht verloren
        show(c)
        prefs(c).edit().putString("liste", json).commit()
    }

    @Synchronized
    fun schedule(c: Context) {
        val am = c.getSystemService(AlarmManager::class.java)
        val pi = PendingIntent.getBroadcast(c, 1, Intent(c, ReminderReceiver::class.java).setAction(ACTION), FLAGS)
        am.cancel(pi)
        val l = liste(c)
        var t = Long.MAX_VALUE
        for (i in 0 until l.length()) t = minOf(t, l.optJSONObject(i)?.optLong("t", Long.MAX_VALUE) ?: Long.MAX_VALUE)
        if (t == Long.MAX_VALUE) return
        if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()) {
            am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, pi)
        } else {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, pi)
        }
    }

    /** Zeigt alle fälligen Erinnerungen und nimmt sie aus der Liste. */
    @Synchronized
    fun show(c: Context) {
        val jetzt = System.currentTimeMillis()
        val l = liste(c)
        val rest = JSONArray()
        val nm = c.getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(
            NotificationChannel("termine", "Termin-Erinnerungen", NotificationManager.IMPORTANCE_HIGH)
        )
        val open = PendingIntent.getActivity(c, 2, Intent(c, MainActivity::class.java), FLAGS)
        for (i in 0 until l.length()) {
            val o = l.optJSONObject(i) ?: continue
            val t = o.optLong("t")
            if (t > jetzt) {
                rest.put(o)
                continue
            }
            if (jetzt - t > ZU_SPAET) continue
            val titel = o.optString("title")
            nm.notify(
                (titel + t).hashCode(), Notification.Builder(c, "termine")
                    .setSmallIcon(R.drawable.ic_note)
                    .setColor(0xFF0E7C86.toInt())
                    .setContentTitle(titel)
                    .setContentText(o.optString("text"))
                    .setContentIntent(open)
                    .setAutoCancel(true)
                    .build()
            )
        }
        prefs(c).edit().putString("liste", rest.toString()).commit()
    }
}

class ReminderReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        Reminder.show(c)
        Reminder.schedule(c)
        // Datum, Uhrzeit oder App-Version haben sich geändert
        if (i.action != Reminder.ACTION) {
            Widgets.auffrischen(c)
            Terminwache.planen(c)
        }
    }
}

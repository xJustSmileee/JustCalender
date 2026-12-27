package de.justcalender.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ContentValues
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.MediaStore
import android.view.View
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicReference

/** Schreibt nacheinander in einem eigenen Faden. */
internal object Speicher {
    val lock = Any()
    val neu = AtomicReference<String?>(null)
    val faden: ExecutorService = Executors.newSingleThreadExecutor()

    /** Wartet, bis alles bisher Übergebene geschrieben ist. */
    fun warten() {
        try {
            faden.submit { }.get(5, TimeUnit.SECONDS)
        } catch (e: Exception) {
            // Dann gilt der letzte Stand auf dem Speicher
        }
    }
}

class MainActivity : Activity() {
    private lateinit var web: WebView
    private lateinit var root: FrameLayout
    private var bereit = false
    private var sichtbar = false
    private var start = 0
    private var gezeigt = ""
    private var meldung: String? = null
    private var ziel: String? = null
    private var vollbild = false
    private var dunkel = true
    private var fileCallback: ValueCallback<Array<Uri>>? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        root = FrameLayout(this)
        web = WebView(this)
        web.setBackgroundColor(Color.TRANSPARENT)
        web.overScrollMode = View.OVER_SCROLL_NEVER
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.settings.allowFileAccess = false
        web.settings.allowContentAccess = true
        web.settings.blockNetworkLoads = true
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean = true
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
                fileCallback?.onReceiveValue(null)
                fileCallback = callback
                val image = params.acceptTypes.any { it.startsWith("image") }
                val intent = Intent(Intent.ACTION_GET_CONTENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(if (image) "image/*" else "*/*")
                try {
                    startActivityForResult(intent, REQ_FILE)
                } catch (e: Exception) {
                    fileCallback = null
                    return false
                }
                return true
            }
        }
        web.addJavascriptInterface(Bridge(), "JustCalenderNative")
        root.addView(web, FrameLayout.LayoutParams(-1, -1))
        setContentView(root)
        setupInsets()
        if (savedInstanceState == null) zielMerken(intent)
        starten()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        zielMerken(intent)
        zumZiel()
    }

    /** Ein Widget sagt, welche Seite aufgehen soll. */
    private fun zielMerken(i: Intent) {
        if (i.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0) return
        ziel = i.getStringExtra("tab")?.takeIf { it == "task" || it == "cal" }
    }

    private fun zumZiel() {
        val z = ziel ?: return
        if (!bereit) return
        ziel = null
        web.evaluateJavascript("window.jcOpen&&jcOpen('$z')", null)
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus && vollbild) leisten()
    }

    /** Blendet die Leisten des Geräts aus oder wieder ein. */
    @Suppress("DEPRECATION")
    private fun leisten() {
        if (Build.VERSION.SDK_INT >= 30) {
            val w = window.insetsController ?: return
            if (vollbild) {
                w.systemBarsBehavior = WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
                w.hide(WindowInsets.Type.systemBars())
            } else {
                w.show(WindowInsets.Type.systemBars())
            }
        } else {
            window.decorView.systemUiVisibility =
                (if (dunkel) 0 else View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR or View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR) or
                (if (vollbild) View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or View.SYSTEM_UI_FLAG_FULLSCREEN or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION else 0)
        }
    }

    override fun onStart() {
        super.onStart()
        sichtbar = true
        suchen(false)
    }

    override fun onStop() {
        sichtbar = false
        super.onStop()
    }

    /** Zeigt die neueste geprüfte Oberfläche, sonst die mit der APK installierte. */
    private fun starten() {
        val neu = Update.gespeichert(this)
        gezeigt = Update.version(this)
        meldung = null
        bereit = false
        val lauf = ++start
        if (neu == null) {
            web.loadUrl(SEITE)
            return
        }
        web.loadDataWithBaseURL(SEITE, neu, "text/html", "utf-8", null)
        pruefeStart(lauf)
    }

    /** Meldet sich eine geladene Oberfläche nicht, geht es mit der eingebauten weiter. */
    private fun pruefeStart(lauf: Int) {
        root.postDelayed({
            if (lauf == start && !bereit && !isDestroyed) {
                if (sichtbar) {
                    Update.verwerfen(this)
                    starten()
                } else {
                    pruefeStart(lauf)
                }
            }
        }, 15000)
    }

    private fun suchen(vonHand: Boolean) {
        Thread {
            val r = Update.suchen(applicationContext, vonHand)
            val vorhanden = Update.version(applicationContext)
            runOnUiThread {
                val neu = r == "neu" || vorhanden != gezeigt
                if (!isDestroyed && (vonHand || neu)) {
                    meldung = "window.jcUpdate&&jcUpdate('${if (neu) "neu" else r}',$vonHand)"
                    melden()
                }
            }
        }.start()
    }

    /** Gibt die Meldung erst weiter, wenn die Oberfläche fertig geladen ist. */
    private fun melden() {
        val m = meldung ?: return
        if (!bereit) return
        meldung = null
        web.evaluateJavascript(m, null)
    }

    @Suppress("DEPRECATION")
    private fun setupInsets() {
        if (Build.VERSION.SDK_INT >= 30) {
            window.setDecorFitsSystemWindows(false)
            // Ohne das bliebe im Vollbild neben der Kamera ein schwarzer Streifen
            window.attributes = window.attributes.apply {
                layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
            }
            root.setOnApplyWindowInsetsListener { v, insets ->
                val i = insets.getInsets(
                    WindowInsets.Type.systemBars() or WindowInsets.Type.ime() or WindowInsets.Type.displayCutout()
                )
                v.setPadding(i.left, i.top, i.right, i.bottom)
                WindowInsets.CONSUMED
            }
        } else {
            root.fitsSystemWindows = true
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == REQ_FILE) {
            val uri = if (resultCode == RESULT_OK) data?.data else null
            fileCallback?.onReceiveValue(if (uri != null) arrayOf(uri) else null)
            fileCallback = null
        }
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<String>, results: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, results)
        if (requestCode == REQ_NOTE && results.isNotEmpty() && results[0] != PackageManager.PERMISSION_GRANTED) {
            web.evaluateJavascript("window.jcRemDenied&&jcRemDenied()", null)
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        web.evaluateJavascript("window.jcBack?String(jcBack()):'false'") { r ->
            if (r != "\"true\"") moveTaskToBack(true)
        }
    }

    override fun onDestroy() {
        root.removeAllViews()
        web.destroy()
        super.onDestroy()
    }

    inner class Bridge {
        private val lock = Speicher.lock

        private fun fileFor(name: String): File? =
            if (name == "daten") File(filesDir, "$name.json") else null

        private fun readValid(f: File): String? {
            if (!f.exists()) return null
            return try {
                val t = f.readText(Charsets.UTF_8)
                JSONObject(t)
                t
            } catch (e: Exception) {
                null
            }
        }

        /** Liefert die Daten; ist die Datei beschädigt, wird die Vorversion genommen. */
        @JavascriptInterface
        fun load(name: String): String? {
            Speicher.warten()
            synchronized(lock) {
                val f = fileFor(name) ?: return null
                val t = readValid(f)
                if (t != null) return t
                if (f.exists()) f.copyTo(File(filesDir, "$name.defekt"), true)
                return readValid(File(filesDir, "$name.alt"))
            }
        }

        /** Speichert im Hintergrund, damit die Knöpfe nicht auf den Speicher warten. */
        @JavascriptInterface
        fun saveLater(name: String, json: String) {
            Speicher.neu.set(json)
            Speicher.faden.execute {
                // Mehrere Änderungen kurz hintereinander: nur die neueste schreiben
                val t = Speicher.neu.getAndSet(null)
                if (t != null && !save(name, t)) {
                    runOnUiThread { if (!isDestroyed) web.evaluateJavascript("window.jcSaveFailed&&jcSaveFailed()", null) }
                }
            }
        }

        @JavascriptInterface
        fun save(name: String, json: String): Boolean {
            val ok = schreiben(name, json)
            if (ok) {
                try {
                    Widgets.geaendert(applicationContext, json)
                } catch (e: Exception) {
                    // Gespeichert ist trotzdem, das Widget folgt beim nächsten Mal
                }
            }
            return ok
        }

        private fun schreiben(name: String, json: String): Boolean {
            synchronized(lock) {
                val f = fileFor(name) ?: return false
                val tmp = File(filesDir, "$name.tmp")
                return try {
                    FileOutputStream(tmp).use {
                        it.write(json.toByteArray(Charsets.UTF_8))
                        it.fd.sync()
                    }
                    if (f.exists()) f.renameTo(File(filesDir, "$name.alt"))
                    tmp.renameTo(f)
                } catch (e: Exception) {
                    tmp.delete()
                    false
                }
            }
        }

        /** Schreibt eine Datei nach Dokumente/JustCalender und liefert den Pfad, sonst leer. */
        @JavascriptInterface
        fun backup(name: String, text: String): String {
            val safe = name.replace(Regex("[\\\\/:*?\"<>|]"), "_")
            val values = ContentValues().apply {
                put(MediaStore.MediaColumns.DISPLAY_NAME, safe)
                put(MediaStore.MediaColumns.MIME_TYPE, "application/json")
                put(MediaStore.MediaColumns.RELATIVE_PATH, "Documents/JustCalender")
            }
            var uri: Uri? = null
            return try {
                uri = contentResolver.insert(MediaStore.Files.getContentUri("external"), values)
                val out = uri?.let { contentResolver.openOutputStream(it) } ?: return ""
                out.use { it.write(text.toByteArray(Charsets.UTF_8)) }
                "Dokumente/JustCalender/$safe"
            } catch (e: Exception) {
                uri?.let { contentResolver.delete(it, null, null) }
                ""
            }
        }

        @JavascriptInterface
        fun ready() {
            runOnUiThread {
                bereit = true
                melden()
                zumZiel()
            }
        }

        @JavascriptInterface
        fun checkUpdate() {
            runOnUiThread { suchen(true) }
        }

        @JavascriptInterface
        fun applyUpdate() {
            runOnUiThread { starten() }
        }

        /** Merkt sich die nächsten Termin-Erinnerungen und stellt die Wecker. */
        @JavascriptInterface
        fun alarms(json: String) {
            Speicher.warten()
            // Kennt das Handy im Hintergrund schon neuere Termine als die App, zählen diese mit
            if (!Widgets.erinnern(applicationContext, emptySet(), false)) {
                Reminder.store(this@MainActivity, json)
                Reminder.schedule(this@MainActivity)
            }
            Terminwache.planen(applicationContext)
            if (json.length > 2 || Widgets.verbunden(applicationContext)) fragen()
        }

        /** Zeigt der Oberfläche, dass auch bei geschlossener App nach Terminen geschaut wird. */
        @JavascriptInterface
        fun terminwache(): Boolean = true

        /** Bittet einmal um die Erlaubnis für Benachrichtigungen. */
        private fun fragen() {
            if (Build.VERSION.SDK_INT < 33) return
            runOnUiThread {
                val p = getSharedPreferences("erinnerung", MODE_PRIVATE)
                if (!p.getBoolean("gefragt", false) &&
                    checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
                ) {
                    p.edit().putBoolean("gefragt", true).apply()
                    requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), REQ_NOTE)
                }
            }
        }

        /** Eltern-Handy: schaut im Hintergrund nach Warnungen. Leerer Text schaltet das ab. */
        @JavascriptInterface
        fun watch(json: String) {
            Warnung.einstellen(applicationContext, json)
            if (json.isNotEmpty()) fragen()
        }

        @JavascriptInterface
        fun warn(id: String, text: String) {
            Warnung.zeigen(applicationContext, id, text)
        }

        /** Abgleich: Antwort kommt über jcNet(id, Status, Text) zurück. Status 0 = keine Verbindung. */
        @JavascriptInterface
        fun net(id: Int, fn: String, body: String) {
            Thread {
                val (status, text) = Sync.senden(fn, body)
                runOnUiThread {
                    if (!isDestroyed) web.evaluateJavascript("window.jcNet&&jcNet($id,$status,${JSONObject.quote(text)})", null)
                }
            }.start()
        }

        @JavascriptInterface
        fun full(an: Boolean) {
            runOnUiThread {
                val neu = vollbild != an
                vollbild = an
                if (neu) leisten()
            }
        }

        /** Bietet ein Widget für den Startbildschirm an. */
        @JavascriptInterface
        fun widget(art: String): Boolean = try {
            Widgets.anbieten(applicationContext, art)
        } catch (e: Exception) {
            false
        }

        @JavascriptInterface
        fun share(text: String) {
            runOnUiThread {
                try {
                    startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), null))
                } catch (e: Exception) {
                    // Keine App zum Teilen vorhanden
                }
            }
        }

        /** Farbe hinter Status- und Navigationsleiste passend zum Design. */
        @Suppress("DEPRECATION")
        @JavascriptInterface
        fun color(dark: Boolean, hex: String) {
            if (!Regex("#[0-9a-fA-F]{6}").matches(hex)) return
            runOnUiThread {
                dunkel = dark
                root.setBackgroundColor(Color.parseColor(hex))
                if (Build.VERSION.SDK_INT >= 30) {
                    val m = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS or
                        WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
                    window.insetsController?.setSystemBarsAppearance(if (dark) 0 else m, m)
                } else {
                    leisten()
                }
            }
        }
    }

    companion object {
        private const val SEITE = "file:///android_asset/index.html"
        private const val REQ_FILE = 1
        private const val REQ_NOTE = 2
    }
}

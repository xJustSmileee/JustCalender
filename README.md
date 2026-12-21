# JustCalender

Familienplaner für Android: gemeinsamer Kalender, Aufgaben für Kinder mit Punkten, Belohnungen und Listen.

- `justcalender.update`: unterschriebene Oberfläche, die sich die App selbst holt
- `projekt/`: Quellcode der Android-App
- `server/`: Aufbau der Datenbank (Supabase)
- Die Bilder wurden mit ChatGPT erstellt. `projekt/bilder_bauen.py` macht daraus `bilder.js` und das App-Symbol.

Mehrere Handys teilen sich die Daten über einen geheimen Familien-Code. Wer den Code hat, kann alles sehen und ändern. Der im Quellcode sichtbare Supabase-Schlüssel ist öffentlich und gibt allein keinen Zugriff auf Familiendaten.

## Neue Version veröffentlichen

1. Änderungen in `projekt/app/src/main/assets/` machen.
2. `UPDATE-VEROEFFENTLICHEN.bat` starten. Die Versionsnummer steigt dabei automatisch. Der Signaturschlüssel liegt nicht in diesem Ordner.

Bei Änderungen am Kotlin-Teil `app-native` in `index.html` und `NATIV` in `Update.kt` erhöhen. Dann ist auch eine neue APK nötig (`APK-BAUEN.bat`).

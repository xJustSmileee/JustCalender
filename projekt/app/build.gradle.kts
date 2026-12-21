import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val html = file("src/main/assets/index.html").readText(Charsets.UTF_8)
val appVersion = Regex("name=\"app-version\" content=\"([^\"]+)\"").find(html)?.groupValues?.get(1) ?: "1.0"
val minutesSince2024 = ((System.currentTimeMillis() - 1704067200000L) / 60000L).toInt()
val keyProps = Properties().apply {
    val f = rootProject.file("keystore.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}

android {
    namespace = "de.justcalender.app"
    compileSdk = (findProperty("nyxSdk") as String? ?: "35").toInt()
    defaultConfig {
        applicationId = "de.justcalender.app"
        minSdk = 29
        targetSdk = compileSdk
        versionCode = minutesSince2024
        versionName = appVersion
    }
    signingConfigs {
        if (keyProps.isNotEmpty()) create("release") {
            storeFile = rootProject.file(keyProps.getProperty("storeFile"))
            storePassword = keyProps.getProperty("storePassword")
            keyAlias = keyProps.getProperty("keyAlias")
            keyPassword = keyProps.getProperty("keyPassword")
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = signingConfigs.findByName("release")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    lint { checkReleaseBuilds = false }
}

kotlin {
    compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17) }
}

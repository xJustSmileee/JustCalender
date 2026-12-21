pluginManagement {
    val agp = providers.gradleProperty("nyxAgp").getOrElse("8.7.3")
    val kt = providers.gradleProperty("nyxKotlin").getOrElse("2.0.21")
    repositories { google(); mavenCentral(); gradlePluginPortal() }
    plugins {
        id("com.android.application") version agp
        id("org.jetbrains.kotlin.android") version kt
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories { google(); mavenCentral() }
}
rootProject.name = "JustCalender"
include(":app")

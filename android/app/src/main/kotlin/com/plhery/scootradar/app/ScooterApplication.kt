package com.plhery.scootradar.app

import android.app.Application
import com.plhery.scootradar.core.model.LiveCatalog
import com.plhery.scootradar.core.model.LiveCatalogStore
import com.plhery.scootradar.core.model.ScooterCatalog
import kotlin.concurrent.thread

/**
 * The app: it makes the [AppContainer] and sets :core's hooks before any screen shows, and reads the catalog
 * meanwhile, the live one if it saved one (docs/live-catalog.md), which the first screen would otherwise read on the
 * main thread.
 */
open class ScooterApplication : Application() {
    lateinit var container: AppContainer
        private set

    /** Whether the app asks the website for the live catalog: not in a JVM test's, which never reaches the network. */
    protected open val asksForLiveCatalog: Boolean get() = true

    override fun onCreate() {
        super.onCreate()
        // Before anything reads the catalog: its first read, just below, installs the copy saved for the whole process.
        LiveCatalog.configure(LiveCatalogStore.standard(filesDir))
        thread(name = "Catalog") { ScooterCatalog.Generated.load() }
        thread(name = "Rules") { ScooterCatalog.Generated.loadRules() }
        container = AppContainer(this, asksForLiveCatalog = asksForLiveCatalog)
        container.setHooks()
        container.watchNetwork()
    }
}

package com.plhery.scootradar

import com.plhery.scootradar.app.ScooterApplication

/**
 * The app as Robolectric starts it for every JVM test (robolectric.properties): the app itself, but that it never asks
 * the website for the live catalog, so that no test reaches the network. It runs with the catalog it was built with.
 */
class TestScooterApplication : ScooterApplication() {
    override val asksForLiveCatalog: Boolean get() = false
}

package com.plhery.scootradar.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The build for Google Play has Settings › About's "Rate ScootRadar" (its row and what it opens are
 * ExternalDestinationsTest's), and opens the page of Google Play's package: the play build's applicationId, which no
 * build type changes. The fdroid build's has none (MainActivityStoreReviewTest).
 */
class PlayListingTest {
    @Test
    fun thePlayBuildsSettingsHaveTheRateRow() {
        assertTrue(STORE_RATES)
    }

    @Test
    fun thePageIsGooglePlaysPackages() {
        assertEquals("com.plhery.scootradar", PlayListing.PACKAGE)
        assertEquals("market://details?id=com.plhery.scootradar", PlayListing.storeUri)
        assertEquals("https://play.google.com/store/apps/details?id=com.plhery.scootradar", PlayListing.webUrl)
    }
}

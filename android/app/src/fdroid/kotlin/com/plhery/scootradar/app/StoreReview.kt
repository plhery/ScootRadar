package com.plhery.scootradar.app

import android.app.Activity
import com.plhery.scootradar.ui.ReviewRequester

/**
 * None in the build for F-Droid's catalog, which takes no library that isn't free software, as Google Play's review
 * library isn't: the map waits for no moment to ask, and asks and counts nothing (ScooterMapScreen). The play flavor's
 * StoreReview asks Google Play.
 */
@Suppress("UNUSED_PARAMETER")
internal fun storeReviewRequester(activity: Activity, standIn: () -> Boolean): ReviewRequester? = null

/**
 * No "Rate ScootRadar" in Settings › About: Google Play's page rates Google Play's copies, and the build for F-Droid's
 * catalog asks for no rating ([PlayListing]). The play flavor's StoreReview has the row.
 */
internal const val STORE_RATES = false

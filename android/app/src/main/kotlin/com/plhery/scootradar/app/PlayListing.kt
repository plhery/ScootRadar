package com.plhery.scootradar.app

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import androidx.core.net.toUri

/**
 * ScootRadar's page on Google Play, which Settings › About's "Rate ScootRadar" opens where the iPhone's opens the App
 * Store's page for a review (ScooterLinks.review): in the Play Store app, or, on a phone without it, the same page on
 * the web, through the browser as the app's other links open. A plain link, open at any time: Google Play's card to
 * rate the app (StoreReview, X-AD27) is asked for only at a calm moment on the map, and Play may show nothing then, nor
 * after a tap. Peek's Settings has the same row (delivery-tracker's PlayListing).
 */
internal object PlayListing {
    /** The Play Store app, which takes `market://` addresses (other stores may too, without ScootRadar). */
    const val STORE_PACKAGE = "com.android.vending"

    /**
     * The app's package on Google Play. Its own, not the running copy's: a build whose package has a suffix, as no build
     * has today, would open a page that doesn't exist.
     */
    const val PACKAGE = "com.plhery.scootradar"

    /**
     * Whether Settings has "Rate ScootRadar": in the build for Google Play, never in F-Droid's ([STORE_RATES]), as
     * Google Play's page rates Google Play's copies, and the F-Droid build asks for no rating. Tests set it either way.
     */
    var listed: Boolean = STORE_RATES

    val storeUri: String get() = "market://details?id=$PACKAGE"

    val webUrl: String get() = "https://play.google.com/store/apps/details?id=$PACKAGE"

    /** The page in the Play Store app, or [elsewhere], the browser, with the web's page on a phone without it. */
    fun open(context: Context, elsewhere: (String) -> Unit) {
        val store = Intent(Intent.ACTION_VIEW, storeUri.toUri()).setPackage(STORE_PACKAGE)
        if (context !is Activity) store.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        try {
            context.startActivity(store)
        } catch (_: ActivityNotFoundException) {
            elsewhere(webUrl)
        }
    }
}

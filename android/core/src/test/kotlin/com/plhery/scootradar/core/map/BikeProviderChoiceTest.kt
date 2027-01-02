package com.plhery.scootradar.core.map

import com.plhery.scootradar.core.generated.ScooterProvider
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** What a bikes' list kept before only-bike-provider says of the day it was made, and of the choice it was made with. */
class BikeProviderChoiceTest {
    private val all = PROVIDERS_SINCE_5_DECEMBER_2026.flatten()

    /** The catalog with a provider put on the map since. */
    private val later = all + "newco"

    /** The catalog's providers the day [newest] came. */
    private fun upTo(newest: String): List<String> =
        PROVIDERS_SINCE_5_DECEMBER_2026.take(PROVIDERS_SINCE_5_DECEMBER_2026.indexOfFirst { newest in it } + 1).flatten()

    private fun chosen(bikesOff: List<String>, scootersOff: List<String> = emptyList(), only: String? = null) =
        providersChosen(bikesOff.toSet(), scootersOff.toSet(), only, catalog = later.toSet())

    private fun alone(provider: String) = ProvidersChosen(scooters = null, bikes = setOf(provider))

    private val everyOne = ProvidersChosen(scooters = later.toSet(), bikes = later.toSet())

    @Test
    fun theProvidersThatDateAListAreEachThereOnceAndInTheCatalog() {
        assertEquals(all.size, all.toSet().size)
        assertEquals(122, PROVIDERS_SINCE_5_DECEMBER_2026.take(14).flatten().size)
        assertEquals(emptyList<String>(), all.filter { ScooterProvider.fromRawValue(it) == null })
    }

    @Test
    fun oneProviderOnThatDayIsAloneAgainAndTwoAreAsKept() {
        for (newest in listOf("zippy", "moin", "neuron", "long_beach_bike_share")) {
            assertEquals(newest, alone("voi"), chosen(bikesOff = upTo(newest) - "voi"))
            assertNull(newest, chosen(bikesOff = upTo(newest) - "voi" - "lime"))
        }
        assertNull(chosen(bikesOff = emptyList()))
        assertNull(chosen(bikesOff = listOf("newco")))
        // A new one turned off by hand since makes the list no newer, an older one on by hand no older.
        for (since in listOf("felyx", "neuron", "newco")) {
            assertEquals(since, alone("voi"), chosen(bikesOff = upTo("zippy") - "voi" + since))
        }
        assertNull(chosen(bikesOff = upTo("neuron") - "voi" - "moin"))
    }

    @Test
    fun twoOnForScootersAndBikesAlikeWereChosenHoweverNewOneIs() {
        val two = later - "lime" - "newco"
        assertNull(chosen(bikesOff = two, scootersOff = two))
        // One that joined Lime's bikes by itself is off for its scooters, and only-provider is kept beside them.
        assertEquals(alone("lime"), chosen(bikesOff = two, scootersOff = later - "lime", only = "lime"))
        // Kept, though this catalog doesn't have it: still a rider with one app for scooters.
        assertEquals(alone("lime"), chosen(bikesOff = two, scootersOff = two, only = "gone"))
    }

    @Test
    fun noneOnThatDayIsTheScootersOneProviderOrTheEmptyMapOfATap() {
        // The scooters' one provider, chosen alone for both the day it came.
        assertEquals(alone("neuron"), chosen(bikesOff = upTo("monabike"), scootersOff = upTo("monabike"), only = "neuron"))
        assertEquals(alone("newco"), chosen(bikesOff = all, scootersOff = all, only = "newco"))
        // Its bikes are off by name.
        assertNull(chosen(bikesOff = upTo("neuron"), scootersOff = upTo("monabike"), only = "neuron"))
        // One that came since the tap, and so is the only one on for scooters, was not chosen.
        assertEquals(everyOne, chosen(bikesOff = upTo("moin"), scootersOff = all - "neuron", only = "neuron"))
        assertEquals(everyOne, chosen(bikesOff = upTo("neuron"), scootersOff = all, only = "newco"))
        // No scooters on either: the map the tap emptied with Both. Some on: as kept.
        assertEquals(everyOne, chosen(bikesOff = upTo("neuron"), scootersOff = all))
        assertNull(chosen(bikesOff = upTo("neuron"), scootersOff = all - "bolt"))
        assertNull(chosen(bikesOff = upTo("neuron")))
    }
}

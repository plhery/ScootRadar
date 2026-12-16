package com.plhery.scootradar.core.model

import java.io.File
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import kotlinx.serialization.json.putJsonObject

/**
 * The live catalog as the website has it (public/catalog/v1.json, which scripts/generate-provider-catalog.mjs writes),
 * and the same with a brand of its own the app was not built with, zzz_test: a prefix, an area, a town, rental links
 * some of which the app's rules refuse. Its area and town lie in the North Sea, where no other operator is.
 */
internal object LiveCatalogFixtures {
    val repo = File(System.getProperty("scootradar.repo"))

    /** The website's file, as it is in the repository. */
    val realBytes: ByteArray by lazy { File(repo, "public/catalog/v1.json").readBytes() }

    val real: JsonObject by lazy { Json.parseToJsonElement(realBytes.decodeToString()).jsonObject }

    /** The towns of the catalog the app was built with, which a file is to have nine tenths of. */
    val bundledTowns: Int get() = CatalogData.bundled.cities.size

    const val TEST_KEY = "zzz_test"

    /** South, west, north and east of the test brand's area and town. */
    val testBox = listOf(55.0, 3.0, 55.1, 3.1)
    val testCentre = listOf(55.05, 3.05)
    val testViewport = GeoBounds(south = 55.02, west = 3.02, north = 55.08, east = 3.08)

    val testBrand: JsonObject = buildJsonObject {
        put("key", TEST_KEY)
        put("name", "Zed Test")
        put("initials", "Zt")
        put("color", "#123456")
        putJsonObject("app") {
            put("link", "https://zzz.example/")
            put("appStoreId", 123)
            put("googlePlayId", "com.example.zzz")
        }
        putJsonObject("systemIds") {
            putJsonArray("exact") { add(JsonPrimitive("zzz_exact")) }
            putJsonArray("prefixes") { add(JsonPrimitive("zzz_")) }
        }
        putJsonObject("rental") {
            putJsonArray("schemes") { listOf("zzz", "javascript", "Zzz", "intent").forEach { add(JsonPrimitive(it)) } }
            putJsonArray("hosts") {
                listOf("zzz.example", "rides.zzz.example", "app.link", "localhost", "zzz.123", "ZZZ.example", "zzz.example:8080")
                    .forEach { add(JsonPrimitive(it)) }
            }
        }
    }

    val testTown: JsonObject = buildJsonObject {
        put("id", "de:zzzville")
        put("name", "Zzzville")
        put("countryCode", "DE")
        put("center", numbers(testCentre))
        put("bounds", numbers(testBox))
    }

    /** The website's file with zzz_test, its area and its town, and an area of each kind naming a brand nobody knows. */
    fun withTestBrand(file: JsonObject = real, brand: JsonObject = testBrand): JsonObject = file
        .with("providers", JsonArray(file.array("providers") + brand))
        .with("matcherOrder", JsonArray(file.array("matcherOrder") + JsonPrimitive(brand.string("key"))))
        // A JsonArray added to a list is its elements: each area is put in a list of its own.
        .with("regionalSystems", JsonArray(file.array("regionalSystems") + listOf(area(brand.string("key")), area("nobody"))))
        .with("bikeAreas", JsonArray(file.array("bikeAreas") + listOf(area("nobody"))))
        .with("swissAreas", JsonArray(file.array("swissAreas") + swissArea("nobody")))
        .with("cities", JsonArray(file.array("cities") + testTown))

    /** A Swiss town's entry, with its operators. */
    fun swissArea(vararg providers: String): JsonObject = buildJsonObject {
        put("center", numbers(testCentre))
        put("bounds", numbers(testBox))
        putJsonArray("providers") { providers.forEach { add(JsonPrimitive(it)) } }
    }

    /** A provider's area in the test box. */
    fun area(key: String): JsonArray = buildJsonArray {
        add(JsonPrimitive(key))
        testBox.forEach { add(JsonPrimitive(it)) }
    }

    fun numbers(values: List<Double>): JsonArray = JsonArray(values.map(::JsonPrimitive))

    fun bytes(file: JsonObject): ByteArray = file.toString().encodeToByteArray()

    fun snapshot(file: JsonObject = withTestBrand()): LiveCatalogSnapshot = LiveCatalogSnapshot.parse(bytes(file), bundledTowns)

    fun JsonObject.with(key: String, value: JsonElement): JsonObject = JsonObject(this + (key to value))

    fun JsonObject.without(key: String): JsonObject = JsonObject(this - key)

    fun JsonObject.array(key: String): JsonArray = getValue(key).jsonArray

    fun JsonObject.string(key: String): String = getValue(key).jsonPrimitive.content

    /** The file with the provider of [key] changed by [change]. */
    fun JsonObject.provider(key: String, change: (JsonObject) -> JsonObject): JsonObject = with(
        "providers",
        JsonArray(array("providers").map { entry -> entry.jsonObject.let { if (it.string("key") == key) change(it) else it } }),
    )

    /** The file with the first entry of the section [key] changed by [change]. */
    fun JsonObject.first(key: String, change: (JsonElement) -> JsonElement): JsonObject {
        val section = array(key)
        return with(key, JsonArray(listOf(change(section.first())) + section.drop(1)))
    }
}

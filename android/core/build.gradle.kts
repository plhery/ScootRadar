plugins {
    alias(libs.plugins.kotlin.jvm)
    alias(libs.plugins.kotlin.serialization)
    // Android Lint, run from :app (checkDependencies), reads :core's sources too.
    alias(libs.plugins.android.lint)
    // Lint's NewApi check skips a JVM module, so :core's classes are checked against Android 12's API
    // (minSdk 31) by animal sniffer: the JVM has APIs Android 12 lacks, such as LocalDate.ofInstant (API 34).
    alias(libs.plugins.animalsniffer)
}

kotlin {
    jvmToolchain(21)
}

val repo: File = rootDir.parentFile

// The API contract's models and the provider catalog come from the scripts that write the website's and
// the iPhone app's (scripts/generate-api-contract.mjs, generate-provider-catalog.mjs), run with node into
// the build directory: never stale, and never checked in for the website's checks to fail on. The
// catalog's script needs the repository's npm packages (`npm ci` at the top of the repository), or, for a
// build without them such as F-Droid's, tldts alone (node android/fdroid/install-node-packages.mjs): it then
// reads scripts/lime-grid.generated.mjs, which a build with them checks is up to date.
// -Pscootradar.node=/path/to/node when node is not on the PATH Gradle sees.
val node = providers.gradleProperty("scootradar.node").orElse("node")
val apiContractKotlin = layout.buildDirectory.dir("generated/apiContract/kotlin")
val catalogSources = layout.buildDirectory.dir("generated/catalog")

val generateApiContract by tasks.registering(Exec::class) {
    inputs.files(repo.resolve("data/scooter-api.schema.json"), repo.resolve("scripts/generate-api-contract.mjs"))
        .withPropertyName("sources")
    outputs.dir(apiContractKotlin)
    workingDir(repo)
    commandLine(node.get(), "scripts/generate-api-contract.mjs", "--kotlin=${apiContractKotlin.get().asFile}")
}

val generateCatalog by tasks.registering(Exec::class) {
    inputs.dir(repo.resolve("data")).withPropertyName("data")
    inputs.files(
        repo.resolve("scripts/generate-provider-catalog.mjs"),
        repo.resolve("scripts/country-catalog.mjs"),
        repo.resolve("scripts/rental-links.mjs"),
        repo.resolve("scripts/zone-downloads.mjs"),
        repo.resolve("src/lib/limeGrid.ts"),
        repo.resolve("scripts/lime-grid.generated.mjs"),
        repo.resolve("src/generated/timeZones.ts"),
    ).withPropertyName("sources")
    outputs.dir(catalogSources)
    workingDir(repo)
    commandLine(node.get(), "scripts/generate-provider-catalog.mjs", "--android=${catalogSources.get().asFile}")
}

// The catalog's two files, 12.5 MB, cut into those the app reads apart, each when it needs it: they stay out themselves.
val catalogParts = layout.buildDirectory.dir("generated/catalogParts")
val splitCatalog by tasks.registering(Exec::class) {
    val script = rootDir.resolve("scripts/split-catalog.mjs")
    val catalog = files(catalogSources.map { it.dir("resources") }).builtBy(generateCatalog)
    inputs.files(catalog, script).withPropertyName("sources")
    outputs.dir(catalogParts)
    // A city that is no longer built in leaves with its file.
    doFirst { outputs.files.forEach { it.deleteRecursively() } }
    commandLine(node.get(), script.absolutePath, catalogSources.get().dir("resources").asFile, catalogParts.get().asFile)
}

// The app's strings are the iPhone app's, read as they are when the app runs (ScooterStrings.kt): a
// translation changed for the iPhone is changed here too. Android's own wording, where the iPhone's names the
// iPhone, goes beside them from android/strings.
val iosStrings = layout.buildDirectory.dir("generated/iosStrings")
val copyIosStrings by tasks.registering(Sync::class) {
    from(repo.resolve("ios/ScootRadar")) {
        include("*.lproj/Localizable.strings", "*.lproj/Localizable.stringsdict")
    }
    from(repo.resolve("android/strings")) {
        include("*.strings")
        eachFile { path = "${name.removeSuffix(".strings")}.lproj/Android.strings" }
    }
    into(iosStrings.map { it.dir("com/plhery/scootradar/core/strings") })
}

sourceSets.main {
    kotlin.srcDir(files(apiContractKotlin).builtBy(generateApiContract))
    kotlin.srcDir(files(catalogSources.map { it.dir("kotlin") }).builtBy(generateCatalog))
    resources.srcDir(files(catalogSources.map { it.dir("resources") }).builtBy(generateCatalog))
    resources.srcDir(files(catalogParts).builtBy(splitCatalog))
    resources.exclude("com/plhery/scootradar/core/generated/catalog.json", "com/plhery/scootradar/core/generated/city-zones.json")
    resources.srcDir(files(iosStrings).builtBy(copyIosStrings))
}

dependencies {
    implementation(libs.kotlinx.serialization.json)
    implementation(libs.kotlinx.coroutines.core)
    // The clients of the app's server and of analytics take an OkHttpClient and an HttpUrl.
    api(libs.okhttp)
    // The zones' shapes, merged and clipped as the iPhone does with Core Graphics' paths
    // (ScooterZoneOverlay.kt); the map draws them from JTS's polygons and lines.
    api(libs.jts.core)

    signature(variantOf(libs.gummy.bears.api31) { artifactType("signature") })

    testImplementation(libs.junit)
    testImplementation(libs.kotlinx.coroutines.test)
    testImplementation(libs.mockwebserver3)
}

animalsniffer {
    sourceSets = listOf(project.sourceSets.main.get())
    // The JVM's defaults of what the app sets from Android at launch.
    annotation = "com.plhery.scootradar.core.JvmOnly"
}

// ScooterGridClusteringTest holds the port to the web's clusterVehicles, run with node on the same scooters
// (src/test/web/clustering.mjs, which bundles it with the repository's esbuild).
val webClusteringScript = file("src/test/web/clustering.mjs")
val webClustering = layout.buildDirectory.file("generated/webClustering/clustering.json")
val runWebClustering by tasks.registering(Exec::class) {
    inputs.files(repo.resolve("src/lib/clustering.ts"), repo.resolve("src/generated/countries.ts"), webClusteringScript)
        .withPropertyName("sources")
    outputs.file(webClustering)
    workingDir(repo)
    commandLine(node.get(), webClusteringScript.absolutePath, webClustering.get().asFile.absolutePath)
}

// CatalogParityTest and TimeZonesParityTest read the iPhone app's generated files (its catalog, its cities' zones
// in CityZones.generated.json, its time zones) to check the Android ones hold the same; RentalLinkPolicyParityTest
// reads its rental link table.
val iosModels = repo.resolve("ios/ScootRadar/Models")
tasks.test {
    dependsOn(runWebClustering)
    inputs.file(webClustering).withPropertyName("webClustering")
    systemProperty("scootradar.webClustering", webClustering.get().asFile.absolutePath)
    inputs.files(
        iosModels.resolve("ProviderCatalog.generated.swift"),
        iosModels.resolve("CityZones.generated.json"),
        iosModels.resolve("TimeZones.generated.swift"),
        iosModels.resolve("ScooterModels.swift"),
    ).withPropertyName("iosModels")
    // LiveCatalogTest reads the website's live catalog and checks its rental-link rules against the website's.
    inputs.files(repo.resolve("public/catalog/v1.json"), repo.resolve("scripts/rental-links.mjs"))
        .withPropertyName("liveCatalog")
    // SourceCharactersTest reads every module's sources.
    inputs.files(fileTree(rootDir) { include("*.kts", "gradle/*.toml", "*/*.kts", "*/src/**") })
        .withPropertyName("androidSources")
    systemProperty("scootradar.repo", repo.absolutePath)
}

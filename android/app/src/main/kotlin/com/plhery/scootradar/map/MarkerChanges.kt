package com.plhery.scootradar.map

import com.plhery.scootradar.core.map.ScooterMapController
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.merge
import kotlinx.coroutines.launch

/**
 * Calls [update] each time something the markers are drawn from changes, and once for all that changes at one go: the
 * controller sets ten or so of these for an answer, and as many as the camera comes to rest. Each called an update of
 * its own until 25 December 2026, the first of which had drawn all there was. It is called at the turn of the main
 * thread that follows, once the controller is done, and reads the controller as it is then.
 */
internal suspend fun onMarkerChanges(controller: ScooterMapController, update: () -> Unit) = coroutineScope {
    var isDue = false
    merge(
        controller.mapScootersRevision,
        controller.mapClustersRevision,
        controller.mapLastSeenRevision,
        controller.lastSeenProviders,
        controller.isPausedForIdle,
        controller.parking,
        controller.showsParking,
        controller.stations,
        controller.viewport,
        controller.viewportZoom,
        controller.viewportZoomLevel,
        controller.enabledProviders,
        controller.enabledBikeProviders,
        controller.walk,
        controller.selectedScooterID,
        controller.selectedParkingID,
        controller.selectedStationID,
        controller.responseMetadata,
        controller.lastUpdated,
        controller.loadIssue,
        controller.maintenance,
        controller.userLocation,
        controller.searchedDestination,
        controller.language,
        controller.vehicleKinds,
        controller.brandsRevision,
    ).collect {
        if (isDue) return@collect
        isDue = true
        launch {
            isDue = false
            update()
        }
    }
}

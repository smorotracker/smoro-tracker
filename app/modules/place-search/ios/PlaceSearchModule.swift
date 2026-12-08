import ExpoModulesCore
import MapKit

// Asks Apple Maps for places matching `query` near a spot.
// Used to notice when Codie stops at a wholesaler (L&H, Haymans, ...).
// Apple Maps search is free inside an iOS app: no key needed.

public class PlaceSearchModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PlaceSearch")

    AsyncFunction("searchNearby") { (lat: Double, lon: Double, query: String, radius: Double) async throws -> [[String: Any]] in
      let center = CLLocationCoordinate2D(latitude: lat, longitude: lon)
      let request = MKLocalSearch.Request()
      request.naturalLanguageQuery = query
      request.region = MKCoordinateRegion(center: center, latitudinalMeters: radius * 2, longitudinalMeters: radius * 2)
      request.resultTypes = .pointOfInterest

      let response = try await MKLocalSearch(request: request).start()
      return response.mapItems.map { item in
        let c = item.placemark.coordinate
        return [
          "name": item.name ?? "",
          "lat": c.latitude,
          "lon": c.longitude,
          "address": item.placemark.title ?? "",
        ]
      }
    }
  }
}

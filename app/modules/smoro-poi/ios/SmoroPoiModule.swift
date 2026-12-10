// Nearby businesses (points of interest) from Apple Maps, for spotting wholesaler stops.
// Runs on the phone through MapKit: no key, no Smoro server. Apple sees the area searched.
import ExpoModulesCore
import MapKit

public class SmoroPoiModule: Module {
  public func definition() -> ModuleDefinition {
    Name("SmoroPoi")

    // Businesses within `radius` metres of lat/lon: name, Apple category, position.
    // Resolves an empty list if Apple can't answer (offline, nothing there).
    AsyncFunction("nearby") { (lat: Double, lon: Double, radius: Double, promise: Promise) in
      let center = CLLocationCoordinate2D(latitude: lat, longitude: lon)
      let request = MKLocalPointsOfInterestRequest(center: center, radius: max(10, min(radius, 500)))
      let search = MKLocalSearch(request: request)
      search.start { response, _ in
        let items: [[String: Any]] = (response?.mapItems ?? []).map { item in
          let c = item.placemark.coordinate
          return [
            "name": item.name ?? "",
            "category": item.pointOfInterestCategory?.rawValue ?? "",
            "lat": c.latitude,
            "lon": c.longitude,
          ]
        }
        promise.resolve(items)
      }
    }
  }
}

import ExpoModulesCore
import Foundation

// Hands Siri / Shortcuts / Action Button clock on and off to JS. The App Intents
// (plugins/swift/SmoroClockIntents.swift, in the app target) add {action, at} to a queue in
// UserDefaults and post "SmoroClockQueued". JS drains the queue and saves the times.

public class SmoroIntentsModule: Module {
  private let key = "smoro.clockQueue"
  private var observer: NSObjectProtocol?

  public func definition() -> ModuleDefinition {
    Name("SmoroIntents")
    Events("onQueued")

    /// Everything waiting, oldest first. Empties the queue.
    Function("drain") { () -> [[String: Any]] in
      let d = UserDefaults.standard
      // Same lock as SmoroClockQueue.add (app target), so read + clear is one step.
      objc_sync_enter(d)
      defer { objc_sync_exit(d) }
      let q = d.array(forKey: self.key) as? [[String: Any]] ?? []
      d.removeObject(forKey: self.key)
      return q
    }

    OnStartObserving {
      self.observer = NotificationCenter.default.addObserver(
        forName: Notification.Name("SmoroClockQueued"), object: nil, queue: .main
      ) { [weak self] _ in
        self?.sendEvent("onQueued", [:])
      }
    }

    OnStopObserving {
      if let o = self.observer { NotificationCenter.default.removeObserver(o) }
      self.observer = nil
    }
  }
}

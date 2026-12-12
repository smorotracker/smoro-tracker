import AppIntents
import Foundation

// "Clock on", "Clock off", "Start break" and "End break" for Siri, the Shortcuts app and the Action Button.
// Added to the main app target by plugins/withClockIntents.js (App Shortcuts must live there).
// The intent only notes the action and the time in a small queue. Smoro's JS applies it
// (modules/smoro-intents) as soon as it runs: right away if the app is open, else the next
// time the app opens or wakes for a location update. The time saved is the moment you asked.

@available(iOS 16.0, *)
enum SmoroClockQueue {
  static let key = "smoro.clockQueue"

  static func add(_ action: String) -> Date {
    let now = Date()
    let d = UserDefaults.standard
    // Same lock as SmoroIntentsModule.drain, so a tap that lands while JS is draining isn't lost.
    objc_sync_enter(d)
    var q = d.array(forKey: key) as? [[String: Any]] ?? []
    q.append(["action": action, "at": now.timeIntervalSince1970 * 1000])
    d.set(q, forKey: key)
    objc_sync_exit(d)
    NotificationCenter.default.post(name: Notification.Name("SmoroClockQueued"), object: nil)
    return now
  }

  static func time(_ date: Date) -> String {
    let f = DateFormatter()
    f.locale = Locale(identifier: "en_AU")
    f.dateFormat = "h:mm a"
    return f.string(from: date).lowercased()
  }
}

@available(iOS 16.0, *)
struct ClockOnIntent: AppIntent {
  static let title: LocalizedStringResource = "Clock on"
  static let description = IntentDescription("Start your work day in Smoro now.")
  static let openAppWhenRun: Bool = false

  func perform() async throws -> some IntentResult & ProvidesDialog {
    let t = SmoroClockQueue.add("on")
    return .result(dialog: IntentDialog(stringLiteral: "Clocked on at \(SmoroClockQueue.time(t))."))
  }
}

@available(iOS 16.0, *)
struct ClockOffIntent: AppIntent {
  static let title: LocalizedStringResource = "Clock off"
  static let description = IntentDescription("Finish your work day in Smoro now.")
  static let openAppWhenRun: Bool = false

  func perform() async throws -> some IntentResult & ProvidesDialog {
    let t = SmoroClockQueue.add("off")
    return .result(dialog: IntentDialog(stringLiteral: "Clocked off at \(SmoroClockQueue.time(t))."))
  }
}

@available(iOS 16.0, *)
struct StartBreakIntent: AppIntent {
  static let title: LocalizedStringResource = "Start break"
  static let description = IntentDescription("Start a break in Smoro now. Your break time comes off your hours.")
  static let openAppWhenRun: Bool = false

  func perform() async throws -> some IntentResult & ProvidesDialog {
    let t = SmoroClockQueue.add("breakStart")
    return .result(dialog: IntentDialog(stringLiteral: "Break started at \(SmoroClockQueue.time(t))."))
  }
}

@available(iOS 16.0, *)
struct EndBreakIntent: AppIntent {
  static let title: LocalizedStringResource = "End break"
  static let description = IntentDescription("End your break in Smoro now.")
  static let openAppWhenRun: Bool = false

  func perform() async throws -> some IntentResult & ProvidesDialog {
    let t = SmoroClockQueue.add("breakEnd")
    return .result(dialog: IntentDialog(stringLiteral: "Break ended at \(SmoroClockQueue.time(t))."))
  }
}

@available(iOS 16.0, *)
struct SmoroShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(
      intent: ClockOnIntent(),
      phrases: [
        "Clock on with \(.applicationName)",
        "Clock in with \(.applicationName)",
        "Start work in \(.applicationName)",
      ]
    )
    AppShortcut(
      intent: ClockOffIntent(),
      phrases: [
        "Clock off with \(.applicationName)",
        "Clock out with \(.applicationName)",
        "Finish work in \(.applicationName)",
      ]
    )
    AppShortcut(
      intent: StartBreakIntent(),
      phrases: [
        "Start break with \(.applicationName)",
        "Start my break in \(.applicationName)",
      ]
    )
    AppShortcut(
      intent: EndBreakIntent(),
      phrases: [
        "End break with \(.applicationName)",
        "End my break in \(.applicationName)",
      ]
    )
  }
}

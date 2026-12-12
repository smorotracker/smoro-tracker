import ExpoModulesCore
import Foundation

// Smoro's backup in the person's own iCloud Drive (the app's private iCloud container).
// Nothing goes to Smoro: Apple stores the file in their iCloud account, like a note.
// One file, replaced each time. Async functions run off the main thread, which matters
// because the first call to url(forUbiquityContainerIdentifier:) can be slow.

struct BackupInfo: Record {
  @Field var available: Bool = false // signed in to iCloud with iCloud Drive on for Smoro
  @Field var exists: Bool = false // a backup is there (maybe not downloaded yet)
  @Field var modified: Double? = nil // ms since 1970, when known
  @Field var bytes: Double? = nil
}

public class SmoroICloudModule: Module {
  private let fileName = "smoro-backup.json"

  private func fileURL() -> URL? {
    guard FileManager.default.ubiquityIdentityToken != nil,
          let root = FileManager.default.url(forUbiquityContainerIdentifier: nil) else { return nil }
    let docs = root.appendingPathComponent("Documents", isDirectory: true)
    try? FileManager.default.createDirectory(at: docs, withIntermediateDirectories: true)
    return docs.appendingPathComponent(fileName)
  }

  /// iCloud keeps a small ".name.icloud" stand-in until the real file is downloaded.
  private func placeholder(_ url: URL) -> URL {
    url.deletingLastPathComponent().appendingPathComponent(".\(url.lastPathComponent).icloud")
  }

  public func definition() -> ModuleDefinition {
    Name("SmoroICloud")

    AsyncFunction("info") { () -> BackupInfo in
      var info = BackupInfo()
      guard let url = self.fileURL() else { return info }
      info.available = true
      let fm = FileManager.default
      if fm.fileExists(atPath: url.path) {
        info.exists = true
        let v = try? url.resourceValues(forKeys: [.contentModificationDateKey, .fileSizeKey])
        if let d = v?.contentModificationDate { info.modified = d.timeIntervalSince1970 * 1000 }
        if let b = v?.fileSize { info.bytes = Double(b) }
      } else if fm.fileExists(atPath: self.placeholder(url).path) {
        info.exists = true
      }
      return info
    }

    AsyncFunction("write") { (text: String) throws -> Double in
      guard let url = self.fileURL() else { throw ICloudOffException() }
      let data = Data(text.utf8)
      var coordError: NSError?
      var writeError: Error?
      NSFileCoordinator(filePresenter: nil).coordinate(writingItemAt: url, options: .forReplacing, error: &coordError) { u in
        do { try data.write(to: u, options: .atomic) } catch { writeError = error }
      }
      if let e = coordError ?? writeError { throw WriteFailedException(e.localizedDescription) }
      return Date().timeIntervalSince1970 * 1000
    }

    AsyncFunction("read") { () throws -> String? in
      guard let url = self.fileURL() else { throw ICloudOffException() }
      let fm = FileManager.default
      if !fm.fileExists(atPath: url.path) {
        guard fm.fileExists(atPath: self.placeholder(url).path) else { return nil }
        // New phone: ask iCloud for the file and wait up to 60 seconds for it.
        try fm.startDownloadingUbiquitousItem(at: url)
        let until = Date().addingTimeInterval(60)
        while !fm.fileExists(atPath: url.path) && Date() < until {
          Thread.sleep(forTimeInterval: 0.5)
        }
        if !fm.fileExists(atPath: url.path) { throw DownloadSlowException() }
      }
      var coordError: NSError?
      var text: String?
      var readError: Error?
      NSFileCoordinator(filePresenter: nil).coordinate(readingItemAt: url, options: [], error: &coordError) { u in
        do { text = try String(contentsOf: u, encoding: .utf8) } catch { readError = error }
      }
      // A file that is there but can't be read is an error, not "no backup".
      if let e = coordError ?? readError { throw WriteFailedException(e.localizedDescription) }
      return text
    }
  }
}

final class ICloudOffException: Exception {
  override var reason: String { "iCloud Drive is off for Smoro" }
}

final class DownloadSlowException: Exception {
  override var reason: String { "The backup is still downloading from iCloud" }
}

final class WriteFailedException: GenericException<String> {
  override var reason: String { "iCloud file error: \(param)" }
}

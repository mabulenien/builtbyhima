import ExpoModulesCore
import WatchConnectivity

// Sends today's workout (JSON text) to the BBH Apple Watch app.
public class WatchBridgeModule: Module {
  public func definition() -> ModuleDefinition {
    Name("WatchBridge")

    OnCreate {
      WatchLink.shared.activate()
    }

    Function("sendToday") { (json: String) in
      WatchLink.shared.send(json)
    }

    Function("watchReady") { () -> Bool in
      guard WCSession.isSupported() else { return false }
      let s = WCSession.default
      return s.activationState == .activated && s.isPaired && s.isWatchAppInstalled
    }
  }
}

final class WatchLink: NSObject, WCSessionDelegate {
  static let shared = WatchLink()
  private var pending: String?

  func activate() {
    guard WCSession.isSupported() else { return }
    let s = WCSession.default
    if s.delegate == nil { s.delegate = self }
    if s.activationState == .notActivated { s.activate() }
  }

  func send(_ json: String) {
    pending = json
    activate()
    flush()
  }

  private func flush() {
    guard WCSession.isSupported() else { return }
    let s = WCSession.default
    guard s.activationState == .activated, let json = pending else { return }
    do {
      try s.updateApplicationContext(["today": json, "at": Date().timeIntervalSince1970])
    } catch {
      // No paired watch or the watch app is not installed: nothing to do.
    }
  }

  func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
    flush()
  }

  func sessionDidBecomeInactive(_ session: WCSession) {}

  func sessionDidDeactivate(_ session: WCSession) {
    session.activate()
  }
}

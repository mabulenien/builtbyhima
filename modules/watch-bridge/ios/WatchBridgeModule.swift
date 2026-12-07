import ExpoModulesCore
import WatchConnectivity

// Sends today's workout (JSON text) to the BBH Apple Watch app.
public class WatchBridgeModule: Module {
  public func definition() -> ModuleDefinition {
    Name("WatchBridge")

    // Sets ticked on the watch: {"date","dayId","exerciseId","sets":[{set_no,kg,reps}]}
    Events("onWatchSets")

    OnCreate {
      WatchLink.shared.onSets = { [weak self] json in
        self?.sendEvent("onWatchSets", ["json": json])
      }
      WatchLink.shared.activate()
    }

    OnStartObserving {
      WatchLink.shared.listening = true
      WatchLink.shared.drain()
    }

    OnStopObserving {
      WatchLink.shared.listening = false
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
  var onSets: ((String) -> Void)?
  var listening = false
  /// sets that came in before the app was listening
  private var inbox: [String] = []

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

  func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any] = [:]) {
    guard let json = userInfo["sets"] as? String else { return }
    DispatchQueue.main.async {
      self.inbox.append(json)
      self.drain()
    }
  }

  func drain() {
    guard listening, let cb = onSets else { return }
    let items = inbox
    inbox.removeAll()
    items.forEach(cb)
  }

  func sessionDidBecomeInactive(_ session: WCSession) {}

  func sessionDidDeactivate(_ session: WCSession) {
    session.activate()
  }
}

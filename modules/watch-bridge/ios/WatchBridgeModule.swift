import ExpoModulesCore
import HealthKit
import WatchConnectivity

// Sends the coming week's workouts (JSON text) to the BBH Apple Watch app, and receives the sets
// ticked on the watch. The last week sent is kept on the phone, so the watch can ask for it any
// time (WatchConnectivity wakes this app in the background), even when nobody opened the app today.
public class WatchBridgeModule: Module {
  public func definition() -> ModuleDefinition {
    Name("WatchBridge")

    // Sets ticked on the watch: {"date","dayId","exerciseId","sets":[{set_no,kg,reps}]}
    Events("onWatchSets", "onWatchLive", "onWatchAction")

    OnCreate {
      WatchLink.shared.onSets = { [weak self] json in
        self?.sendEvent("onWatchSets", ["json": json])
      }
      WatchLink.shared.onLive = { [weak self] json in
        self?.sendEvent("onWatchLive", ["json": json])
      }
      WatchLink.shared.onAction = { [weak self] json in
        self?.sendEvent("onWatchAction", ["json": json])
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

    /// Old builds' JS: today's workout only.
    Function("sendToday") { (json: String) in
      WatchLink.shared.send(today: json, week: nil)
    }

    /// {"lang","days":[day, day, ...]} for the next 7 days.
    Function("sendWeek") { (json: String) in
      WatchLink.shared.send(today: nil, week: json)
    }

    /// The running workout, both ways: current exercise, sets, rest timer (JSON text).
    Function("sendLive") { (json: String) in
      WatchLink.shared.sendLive(json)
    }

    /// The last live state the watch sent (when the app was not listening yet), or "".
    Function("lastWatchLive") { () -> String in
      WatchLink.shared.lastLiveFromWatch ?? ""
    }

    Function("watchReady") { () -> Bool in
      guard WCSession.isSupported() else { return false }
      let s = WCSession.default
      return s.activationState == .activated && s.isPaired && s.isWatchAppInstalled
    }
  }
}

/// Starts the watch link as soon as the app launches (also when iOS wakes it in the background for the watch).
public class WatchBridgeAppDelegate: ExpoAppDelegateSubscriber {
  public func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
    WatchLink.shared.activate()
    if #available(iOS 17.0, *) { WorkoutMirror.shared.listen() }
    return true
  }
}

/// The workout started on the watch is mirrored to the phone (iOS 17+): live heart rate, calories
/// and the shared state arrive here within a second, even while WatchConnectivity is slow.
@available(iOS 17.0, *)
final class WorkoutMirror: NSObject, HKWorkoutSessionDelegate {
  static let shared = WorkoutMirror()
  private let health = HKHealthStore()
  private var session: HKWorkoutSession?

  func listen() {
    guard HKHealthStore.isHealthDataAvailable() else { return }
    health.workoutSessionMirroringStartHandler = { [weak self] mirrored in
      DispatchQueue.main.async {
        self?.session = mirrored
        mirrored.delegate = self
      }
    }
  }

  /// Phone -> watch through the mirrored session. false = no workout running on the watch.
  func send(_ json: String) -> Bool {
    guard let s = session, let data = json.data(using: .utf8) else { return false }
    s.sendToRemoteWorkoutSession(data: data) { _, _ in }
    return true
  }

  func workoutSession(_ workoutSession: HKWorkoutSession, didChangeTo toState: HKWorkoutSessionState, from fromState: HKWorkoutSessionState, date: Date) {
    if toState == .ended || toState == .stopped {
      DispatchQueue.main.async { if self.session === workoutSession { self.session = nil } }
    }
  }

  func workoutSession(_ workoutSession: HKWorkoutSession, didFailWithError error: Error) {}

  @available(iOS 17.0, *)
  func workoutSession(_ workoutSession: HKWorkoutSession, didReceiveDataFromRemoteWorkoutSession data: [Data]) {
    for d in data {
      if let json = String(data: d, encoding: .utf8) { WatchLink.shared.receivedLive(json) }
    }
  }

  @available(iOS 17.0, *)
  func workoutSession(_ workoutSession: HKWorkoutSession, didDisconnectFromRemoteDeviceWithError error: Error?) {
    DispatchQueue.main.async { if self.session === workoutSession { self.session = nil } }
  }
}

final class WatchLink: NSObject, WCSessionDelegate {
  static let shared = WatchLink()
  private let weekKey = "bbh.watch.week"
  private let todayKey = "bbh.watch.today"
  var onSets: ((String) -> Void)?
  var onLive: ((String) -> Void)?
  /// a button pressed on a BBH reminder on the watch
  var onAction: ((String) -> Void)?
  private var actionInbox: [String] = []
  private let liveKey = "bbh.watch.live"
  var lastLiveFromWatch: String?
  var listening = false
  /// sets that came in before the app was listening
  private var inbox: [String] = []

  func activate() {
    guard WCSession.isSupported() else { return }
    let s = WCSession.default
    if s.delegate == nil { s.delegate = self }
    if s.activationState == .notActivated { s.activate() }
  }

  func send(today: String?, week: String?) {
    let d = UserDefaults.standard
    if let today { d.set(today, forKey: todayKey) }
    if let week { d.set(week, forKey: weekKey) }
    activate()
    flush(queue: true)
  }

  private var context: [String: Any] {
    var ctx: [String: Any] = ["at": Date().timeIntervalSince1970]
    if let w = UserDefaults.standard.string(forKey: weekKey) { ctx["week"] = w }
    if let t = UserDefaults.standard.string(forKey: todayKey) { ctx["today"] = t }
    if let l = UserDefaults.standard.string(forKey: liveKey) { ctx["live"] = l }
    return ctx
  }

  /// Latest plan as the app context (the watch reads it at launch), and once in the background
  /// queue (delivered even if the watch app isn't running right now).
  private func flush(queue: Bool) {
    guard WCSession.isSupported() else { return }
    let s = WCSession.default
    guard s.activationState == .activated, s.isPaired, s.isWatchAppInstalled else { return }
    let ctx = context
    guard ctx["week"] != nil || ctx["today"] != nil else { return }
    try? s.updateApplicationContext(ctx)
    if queue, let w = ctx["week"] as? String {
      s.outstandingUserInfoTransfers.filter { $0.userInfo["week"] != nil }.forEach { $0.cancel() }
      s.transferUserInfo(["week": w])
    }
  }

  func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
    flush(queue: false)
  }

  func sessionWatchStateDidChange(_ session: WCSession) {
    // e.g. the watch app was just installed
    flush(queue: true)
  }

  /// The watch asks for the plan (it opened and has nothing for today).
  func session(_ session: WCSession, didReceiveMessage message: [String: Any], replyHandler: @escaping ([String: Any]) -> Void) {
    if let json = message["live"] as? String { gotLive(json) }
    if let json = message["action"] as? String { gotAction(json) }
    replyHandler(context)
  }

  /// Live workout from the phone: straight to the watch when it is reachable, else queued.
  func sendLive(_ json: String) {
    UserDefaults.standard.set(json, forKey: liveKey)
    // fastest path while the watch runs a workout; WatchConnectivity below stays as the backup
    if #available(iOS 17.0, *) { _ = WorkoutMirror.shared.send(json) }
    activate()
    guard WCSession.isSupported() else { return }
    let s = WCSession.default
    guard s.activationState == .activated, s.isPaired, s.isWatchAppInstalled else { return }
    try? s.updateApplicationContext(context)
    if s.isReachable {
      s.sendMessage(["live": json], replyHandler: nil) { _ in
        s.transferUserInfo(["live": json])
      }
    } else {
      s.outstandingUserInfoTransfers.filter { $0.userInfo["live"] != nil }.forEach { $0.cancel() }
      s.transferUserInfo(["live": json])
    }
  }

  private func gotAction(_ json: String) {
    DispatchQueue.main.async {
      self.actionInbox.append(json)
      self.drain()
    }
  }

  func receivedLive(_ json: String) { gotLive(json) }

  private func gotLive(_ json: String) {
    DispatchQueue.main.async {
      self.lastLiveFromWatch = json
      if self.listening { self.onLive?(json) }
    }
  }

  func session(_ session: WCSession, didReceiveMessage message: [String: Any]) {
    if let json = message["live"] as? String { gotLive(json) }
    if let json = message["action"] as? String { gotAction(json) }
  }

  func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any] = [:]) {
    if let json = userInfo["live"] as? String { gotLive(json) }
    if let json = userInfo["action"] as? String { gotAction(json) }
    guard let json = userInfo["sets"] as? String else { return }
    DispatchQueue.main.async {
      self.inbox.append(json)
      self.drain()
    }
  }

  func drain() {
    if listening, let act = onAction, !actionInbox.isEmpty {
      let acts = actionInbox
      actionInbox.removeAll()
      acts.forEach(act)
    }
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

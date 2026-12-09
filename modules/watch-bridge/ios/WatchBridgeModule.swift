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
      WatchLink.shared.onSets = { [weak self] key, json in
        self?.sendEvent("onWatchSets", ["json": json, "key": key])
      }
      WatchLink.shared.onLive = { [weak self] json in
        self?.sendEvent("onWatchLive", ["json": json])
      }
      WatchLink.shared.onAction = { [weak self] key, json in
        self?.sendEvent("onWatchAction", ["json": json, "key": key])
      }
      WatchLink.shared.activate()
    }

    OnStartObserving {
      DispatchQueue.main.async {
        WatchLink.shared.listening = true
        WatchLink.shared.drain()
      }
    }

    OnStopObserving {
      DispatchQueue.main.async { WatchLink.shared.listening = false }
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

    /// {"lang","notes":[{id,title,body,at,cat,url,mealId}]}: the phone's coming reminders, rung by the watch too.
    Function("sendNotes") { (json: String) in
      WatchLink.shared.send(notes: json)
    }

    /// The last live state the watch sent (when the app was not listening yet), or "".
    Function("lastWatchLive") { () -> String in
      WatchLink.shared.lastLiveFromWatch ?? ""
    }

    /// JS has handled (saved) a set or action message: it can leave the inbox.
    Function("ackWatch") { (key: String) in
      WatchLink.shared.ack(key)
    }

    /// JS just started listening for "sets" or "action": send it everything still waiting of that kind.
    Function("drainWatch") { (kind: String) in
      WatchLink.shared.redeliver(kind)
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
  /// (key, json): sets ticked on the watch
  var onSets: ((String, String) -> Void)?
  var onLive: ((String) -> Void)?
  /// (key, json): a button pressed on a BBH reminder on the watch, or a water / meal tap
  var onAction: ((String, String) -> Void)?
  private let liveKey = "bbh.watch.live"
  var lastLiveFromWatch: String?
  var listening = false
  /// sets and actions from the watch, kept on disk until JS says it saved them (ackWatch):
  /// nothing is lost when iOS ends the app before JS ran. [{"k": key, "t": "sets"|"action", "j": json}]
  private let inboxKey = "bbh.watch.inbox"
  private lazy var inbox: [[String: String]] = (UserDefaults.standard.array(forKey: inboxKey) as? [[String: String]]) ?? []
  /// keys already sent to JS in this run (sent again only when JS asks: drainWatch)
  private var delivered = Set<String>()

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

  private let notesKey = "bbh.watch.notes"

  /// The reminders list: in the app context (latest wins) and once in the queue (arrives with the app closed).
  func send(notes: String) {
    let d = UserDefaults.standard
    if d.string(forKey: notesKey) == notes { return }
    d.set(notes, forKey: notesKey)
    activate()
    guard WCSession.isSupported() else { return }
    let s = WCSession.default
    guard s.activationState == .activated, s.isPaired, s.isWatchAppInstalled else { return }
    try? s.updateApplicationContext(context)
    s.outstandingUserInfoTransfers.filter { $0.userInfo["notes"] != nil }.forEach { $0.cancel() }
    s.transferUserInfo(["notes": notes])
  }

  private var context: [String: Any] {
    var ctx: [String: Any] = ["at": Date().timeIntervalSince1970]
    if let w = UserDefaults.standard.string(forKey: weekKey) { ctx["week"] = w }
    if let t = UserDefaults.standard.string(forKey: todayKey) { ctx["today"] = t }
    if let l = UserDefaults.standard.string(forKey: liveKey) { ctx["live"] = l }
    if let n = UserDefaults.standard.string(forKey: notesKey) { ctx["notes"] = n }
    return ctx
  }

  /// Latest plan as the app context (the watch reads it at launch), and once in the background
  /// queue (delivered even if the watch app isn't running right now). With a BBH complication on the
  /// watch face it goes as complication data: the watch app is woken to update it at once (daily budget).
  private func flush(queue: Bool) {
    guard WCSession.isSupported() else { return }
    let s = WCSession.default
    guard s.activationState == .activated, s.isPaired, s.isWatchAppInstalled else { return }
    let ctx = context
    guard ctx["week"] != nil || ctx["today"] != nil else { return }
    try? s.updateApplicationContext(ctx)
    if queue, let w = ctx["week"] as? String {
      s.outstandingUserInfoTransfers.filter { $0.userInfo["week"] != nil }.forEach { $0.cancel() }
      if s.isComplicationEnabled && s.remainingComplicationUserInfoTransfers > 0 {
        s.transferCurrentComplicationUserInfo(["week": w])
      } else {
        s.transferUserInfo(["week": w])
      }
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
  /// (Not the app context: that would send the whole week again on every set. The latest live state
  /// rides along the next time the plan is sent; the watch skips it when it is older than its own.)
  func sendLive(_ json: String) {
    UserDefaults.standard.set(json, forKey: liveKey)
    // fastest path while the watch runs a workout; WatchConnectivity below stays as the backup
    if #available(iOS 17.0, *) { _ = WorkoutMirror.shared.send(json) }
    activate()
    guard WCSession.isSupported() else { return }
    let s = WCSession.default
    guard s.activationState == .activated, s.isPaired, s.isWatchAppInstalled else { return }
    if s.isReachable {
      s.sendMessage(["live": json], replyHandler: nil) { _ in
        s.transferUserInfo(["live": json])
      }
    } else {
      s.outstandingUserInfoTransfers.filter { $0.userInfo["live"] != nil }.forEach { $0.cancel() }
      s.transferUserInfo(["live": json])
    }
  }

  private func gotAction(_ json: String) { keep("action", json) }

  /// Into the inbox on disk, then to JS if it listens.
  private func keep(_ kind: String, _ json: String) {
    DispatchQueue.main.async {
      self.inbox.append(["k": UUID().uuidString, "t": kind, "j": json])
      // never grows without end (JS not running for days): the oldest go first
      if self.inbox.count > 500 { self.inbox.removeFirst(self.inbox.count - 500) }
      self.saveInbox()
      self.drain()
    }
  }

  private func saveInbox() {
    UserDefaults.standard.set(inbox, forKey: inboxKey)
  }

  /// JS saved this one: it leaves the inbox.
  func ack(_ key: String) {
    DispatchQueue.main.async {
      self.inbox.removeAll { $0["k"] == key }
      self.delivered.remove(key)
      self.saveInbox()
    }
  }

  /// JS started listening for one kind: everything of that kind still waiting goes again
  /// (an event sent before its listener existed is dropped by React Native).
  func redeliver(_ kind: String) {
    DispatchQueue.main.async {
      for item in self.inbox where item["t"] == kind {
        if let k = item["k"] { self.delivered.remove(k) }
      }
      self.drain()
    }
  }

  func receivedLive(_ json: String) { gotLive(json) }

  private func gotLive(_ json: String) {
    // a heart rate reading carries no sets, rest or exercise: it must not stand in for the last full state
    // (JS reads that at launch). It only goes to JS when JS listens.
    let hrOnly = WatchLink.isHrOnly(json)
    DispatchQueue.main.async {
      if !hrOnly { self.lastLiveFromWatch = json }
      if self.listening { self.onLive?(json) }
    }
  }

  static func isHrOnly(_ json: String) -> Bool {
    guard let data = json.data(using: .utf8),
          let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return false }
    if let b = obj["hrOnly"] as? Bool { return b }
    if let n = obj["hrOnly"] as? NSNumber { return n.boolValue }
    return false
  }

  func session(_ session: WCSession, didReceiveMessage message: [String: Any]) {
    if let json = message["live"] as? String { gotLive(json) }
    if let json = message["action"] as? String { gotAction(json) }
  }

  func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any] = [:]) {
    if let json = userInfo["live"] as? String { gotLive(json) }
    if let json = userInfo["action"] as? String { gotAction(json) }
    if let json = userInfo["sets"] as? String { keep("sets", json) }
  }

  /// Sends JS what it has not had yet in this run. Items stay in the inbox until JS acks them,
  /// so after a crash or kill they come again at the next launch (JS ignores ids it already did).
  func drain() {
    guard listening else { return }
    for item in inbox {
      guard let k = item["k"], let t = item["t"], let j = item["j"], !delivered.contains(k) else { continue }
      if t == "sets", let cb = onSets {
        delivered.insert(k)
        cb(k, j)
      } else if t == "action", let cb = onAction {
        delivered.insert(k)
        cb(k, j)
      }
    }
  }

  func sessionDidBecomeInactive(_ session: WCSession) {}

  func sessionDidDeactivate(_ session: WCSession) {
    session.activate()
  }
}

import Foundation
import WatchConnectivity
import WatchKit
import WidgetKit

// The phone's numbers may come as 75, 75.0 or "75": accept all of them.
extension KeyedDecodingContainer {
  func num(_ k: Key) -> Double? {
    if let v = try? decodeIfPresent(Double.self, forKey: k) { return v }
    if let v = try? decodeIfPresent(String.self, forKey: k) { return Double(v) }
    return nil
  }
  func int(_ k: Key, _ dflt: Int) -> Int { num(k).map { Int($0.rounded()) } ?? dflt }
  func str(_ k: Key) -> String? {
    if let v = try? decodeIfPresent(String.self, forKey: k) { return v }
    return num(k).map { String(Int($0)) }
  }
  func bool(_ k: Key) -> Bool {
    if let v = try? decodeIfPresent(Bool.self, forKey: k) { return v }
    return (num(k) ?? 0) != 0
  }
}

struct WLast: Codable, Hashable {
  let kg: Double
  let reps: Int
  enum CodingKeys: String, CodingKey { case kg, reps }
  init(from decoder: Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    kg = c.num(.kg) ?? 0
    reps = c.int(.reps, 0)
  }
}

struct WExercise: Codable, Identifiable, Hashable {
  let id: String
  let name: String
  let sets: Int
  let reps: String
  let rest: Int
  let note: String?
  /// weight per set from last time (may be empty)
  let last: [WLast]?
  let bodyweight: Bool?
  /// the 3D clip's file id (nil = no clip)
  let clip: String?
  /// held for time (a plank): reps are seconds
  let timed: Bool?

  enum CodingKeys: String, CodingKey { case id, name, sets, reps, rest, note, last, bodyweight, clip, timed }
  init(from decoder: Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    id = c.str(.id) ?? UUID().uuidString
    name = c.str(.name) ?? ""
    sets = max(1, c.int(.sets, 3))
    reps = c.str(.reps) ?? "10"
    rest = c.int(.rest, 90)
    note = c.str(.note)
    last = (try? c.decodeIfPresent([WLast].self, forKey: .last)) ?? nil
    bodyweight = c.bool(.bodyweight)
    clip = c.str(.clip)
    timed = c.bool(.timed)
  }

  var isBodyweight: Bool { bodyweight ?? false }
  var isTimed: Bool { timed ?? false }
  /// low end of "8–10" (or the number itself)
  var targetReps: Int {
    let digits = reps.split(whereSeparator: { !$0.isNumber }).first.map(String.init) ?? ""
    return Int(digits) ?? 10
  }
}

struct WDay: Codable {
  let date: String
  let lang: String?
  let dayId: String?
  let title: String
  let rest: Bool
  let minutes: Int
  let cardio: String?
  let exercises: [WExercise]

  enum CodingKeys: String, CodingKey { case date, lang, dayId, title, rest, minutes, cardio, exercises }
  init(from decoder: Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    date = c.str(.date) ?? ""
    lang = c.str(.lang)
    dayId = c.str(.dayId)
    title = c.str(.title) ?? ""
    rest = c.bool(.rest)
    minutes = c.int(.minutes, 60)
    cardio = c.str(.cardio)
    exercises = (try? c.decodeIfPresent([WExercise].self, forKey: .exercises)) ?? []
  }
}

/// Progress numbers for the watch's first screen (sent by the phone with the week).
struct WStats: Codable, Hashable {
  let streak: Int
  let trainedWeek: Int
  let planWeek: Int
  let trainedToday: Bool
  let weightStart: Double
  let weightNow: Double
  let weightGoal: Double
  let kcalEaten: Int
  let kcalTarget: Int
  let waterMl: Int
  let waterGoal: Int

  enum CodingKeys: String, CodingKey {
    case streak, trainedWeek, planWeek, trainedToday, weightStart, weightNow, weightGoal, kcalEaten, kcalTarget, waterMl, waterGoal
  }
  init(from decoder: Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    streak = c.int(.streak, 0)
    trainedWeek = c.int(.trainedWeek, 0)
    planWeek = c.int(.planWeek, 0)
    trainedToday = c.bool(.trainedToday)
    weightStart = c.num(.weightStart) ?? 0
    weightNow = c.num(.weightNow) ?? 0
    weightGoal = c.num(.weightGoal) ?? 0
    kcalEaten = c.int(.kcalEaten, 0)
    kcalTarget = c.int(.kcalTarget, 0)
    waterMl = c.int(.waterMl, 0)
    waterGoal = c.int(.waterGoal, 0)
  }
}

/// The coming 7 days, as the phone sent them.
struct WWeek: Codable {
  let lang: String?
  let days: [WDay]
  let stats: WStats?
  /// "m" or "f": which 3D character the clips show
  let sex: String?

  enum CodingKeys: String, CodingKey { case lang, days, stats, sex }
  init(from decoder: Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    lang = c.str(.lang)
    days = (try? c.decodeIfPresent([WDay].self, forKey: .days)) ?? []
    stats = try? c.decodeIfPresent(WStats.self, forKey: .stats)
    sex = c.str(.sex)
  }
}

/// Where the watch is: the dashboard (empty path), the workout list, or one exercise.
enum Route: Hashable {
  case workout
  case exercise(WExercise)
}

/// The running workout as the phone and the watch share it (same JSON as the app's LiveState).
struct WLive: Decodable {
  let from: String
  let at: Double
  let date: String
  let dayId: String
  let active: Bool
  let current: String
  let sets: [String: [WLiveSet]]
  let restEnd: Double
  let restTotal: Int

  enum CodingKeys: String, CodingKey { case from, at, date, dayId, active, current, sets, restEnd, restTotal }
  init(from decoder: Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    from = c.str(.from) ?? ""
    at = c.num(.at) ?? 0
    date = c.str(.date) ?? ""
    dayId = c.str(.dayId) ?? ""
    active = c.bool(.active)
    current = c.str(.current) ?? ""
    sets = (try? c.decodeIfPresent([String: [WLiveSet]].self, forKey: .sets)) ?? [:]
    restEnd = c.num(.restEnd) ?? 0
    restTotal = c.int(.restTotal, 0)
  }
}

struct WLiveSet: Decodable {
  let setNo: Int
  let kg: Double
  let reps: Int
  enum CodingKeys: String, CodingKey { case setNo = "set_no", kg, reps }
  init(from decoder: Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    setNo = c.int(.setNo, 0)
    kg = c.num(.kg) ?? 0
    reps = c.int(.reps, 0)
  }
}

/// One set done. setNo is the set's number in the exercise (1, 2, 3...), the same number the phone
/// uses, so set 3 ticked on the phone stays set 3 here even when set 2 is not done.
struct WSet: Codable, Hashable {
  let setNo: Int
  let kg: Double
  let reps: Int

  enum CodingKeys: String, CodingKey { case setNo, kg, reps }
  init(setNo: Int, kg: Double, reps: Int) {
    self.setNo = setNo
    self.kg = kg
    self.reps = reps
  }
  init(from decoder: Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    setNo = c.int(.setNo, 0)
    kg = c.num(.kg) ?? 0
    reps = c.int(.reps, 0)
  }
}

/// Sets saved by an older build have no number: number them by position. Sorted by number.
func numbered(_ list: [WSet]) -> [WSet] {
  list.enumerated().map { i, s in s.setNo > 0 ? s : WSet(setNo: i + 1, kg: s.kg, reps: s.reps) }.sorted { $0.setNo < $1.setNo }
}

/// What the watch shows after a workout ends.
struct WSummary: Hashable {
  let seconds: Int
  let kcal: Int
  let avgHeart: Int
  let sets: Int
}

/// Today's workout (sent by the iPhone app), the sets done on the watch, the rest timer and navigation.
final class Store: NSObject, ObservableObject, WCSessionDelegate {
  static let shared = Store()

  @Published var day: WDay?
  /// the coming days the phone sent (so the watch knows tomorrow's workout without the phone)
  @Published var week: [WDay] = []
  /// last time the phone sent the plan (nil = never)
  @Published var lastSync: Date?
  /// sets done today, per exercise id
  @Published var log: [String: [WSet]] = [:]
  /// weight picked on the watch for the next set, per exercise id
  @Published var kgPick: [String: Double] = [:]
  @Published var path: [Route] = []
  @Published var stats: WStats?
  @Published var sex: String = "m"
  /// the user started or joined today's workout on the watch
  @Published var inWorkout = false
  /// the phone has a workout open right now, and which exercise
  @Published var phoneActive = false
  @Published var phoneCurrent = ""
  /// time (ms) of the newest live change seen from either side
  private var liveAt: Double = 0
  private var phoneSeen: Date?
  @Published var restEnd: Date?
  @Published var restTotal: Int = 0
  @Published var summary: WSummary?

  private let dayKey = "bbh.day"
  private let weekKey = "bbh.week"
  private let syncKey = "bbh.sync"
  private let logKey = "bbh.log"
  private let logDateKey = "bbh.logDate"
  private var restTimer: Timer?

  override init() {
    super.init()
    let d = UserDefaults.standard
    if let data = d.data(forKey: dayKey), let v = try? JSONDecoder().decode(WDay.self, from: data) { day = v }
    if let data = d.data(forKey: weekKey), let v = try? JSONDecoder().decode(WWeek.self, from: data) {
      week = v.days
      stats = v.stats
      sex = v.sex == "f" ? "f" : "m"
    }
    lastSync = d.object(forKey: syncKey) as? Date
    pickToday()
    if d.string(forKey: logDateKey) == Store.today,
       let data = d.data(forKey: logKey), let v = try? JSONDecoder().decode([String: [WSet]].self, from: data) {
      log = v.mapValues(numbered)
    }
    if WCSession.isSupported() {
      WCSession.default.delegate = self
      WCSession.default.activate()
    }
  }

  static var today: String {
    let f = DateFormatter()
    f.calendar = Calendar(identifier: .gregorian)
    f.locale = Locale(identifier: "en_US_POSIX")
    f.dateFormat = "yyyy-MM-dd"
    return f.string(from: Date())
  }

  /// The phone sent this plan on an earlier day: it is not today's workout.
  var isStale: Bool { day.map { $0.date != Store.today } ?? false }

  var isArabic: Bool {
    if let l = day?.lang { return l == "ar" }
    return Locale.preferredLanguages.first?.hasPrefix("ar") ?? false
  }

  func t(_ en: String, _ ar: String) -> String { isArabic ? ar : en }

  // MARK: sets

  /// Clears yesterday's ticks when the date changes while the app stays open.
  func rollDay() {
    pickToday()
    if UserDefaults.standard.string(forKey: logDateKey) != Store.today && !log.isEmpty {
      log = [:]
      save()
    }
  }

  func setsDone(_ e: WExercise) -> Int { min(log[e.id]?.count ?? 0, e.sets) }

  var totalSets: Int { day?.exercises.reduce(0) { $0 + $1.sets } ?? 0 }
  var totalDone: Int { day?.exercises.reduce(0) { $0 + setsDone($1) } ?? 0 }
  var progress: Double { totalSets == 0 ? 0 : Double(totalDone) / Double(totalSets) }

  /// First exercise that still has sets left.
  var nextUp: WExercise? { day?.exercises.first { setsDone($0) < $0.sets } }

  func next(after e: WExercise) -> WExercise? {
    guard let list = day?.exercises, let i = list.firstIndex(of: e) else { return nil }
    return list[(i + 1)...].first { setsDone($0) < $0.sets } ?? list[..<i].first { setsDone($0) < $0.sets }
  }

  /// Weight for the next set: what was picked on the watch, else last time's weight for that set.
  func kg(_ e: WExercise) -> Double {
    if let k = kgPick[e.id] { return k }
    if let done = log[e.id]?.last { return done.kg }
    let n = setsDone(e)
    let last = e.last ?? []
    if n < last.count { return last[n].kg }
    return last.last?.kg ?? 0
  }

  func lastTime(_ e: WExercise) -> WLast? {
    let last = e.last ?? []
    let n = setsDone(e)
    return n < last.count ? last[n] : last.last
  }

  func tick(_ e: WExercise) {
    guard setsDone(e) < e.sets else { return }
    var sets = log[e.id] ?? []
    // the first set number not done yet (the phone may have ticked a later one)
    let taken = Set(sets.map(\.setNo))
    let no = (1...max(e.sets, sets.count + 1)).first { !taken.contains($0) } ?? sets.count + 1
    sets.append(WSet(setNo: no, kg: e.isBodyweight ? 0 : kg(e), reps: e.targetReps))
    log[e.id] = numbered(sets)
    save()
    sendToPhone(e)
    WKInterfaceDevice.current().play(.success)
    if setsDone(e) < e.sets && e.rest > 0 { setRest(e.rest) }
    publishLive(current: e.id)
  }

  func untick(_ e: WExercise) {
    guard var sets = log[e.id], !sets.isEmpty else { return }
    // the highest set number goes (it is deleted on the phone too)
    let gone = sets.removeLast()
    log[e.id] = sets
    save()
    sendToPhone(e, removed: [gone.setNo])
    clearRest()
    publishLive(current: e.id)
  }

  private func save() {
    let d = UserDefaults.standard
    if let data = try? JSONEncoder().encode(log) { d.set(data, forKey: logKey) }
    d.set(Store.today, forKey: logDateKey)
    saveForWidget()
  }

  /// What the watch face widget shows: today's workout, sets done, streak.
  func saveForWidget() {
    guard let g = UserDefaults(suiteName: "group.com.builtbyhima.app") else { return }
    let sig = "\(day?.date ?? "")|\(day?.title ?? "")|\(totalDone)|\(totalSets)|\(stats?.streak ?? 0)|\(isArabic)"
    if g.string(forKey: "w.sig") == sig { return }
    g.set(sig, forKey: "w.sig")
    g.set(day?.date ?? "", forKey: "w.date")
    g.set(day?.title ?? "", forKey: "w.title")
    g.set(day?.rest ?? false, forKey: "w.rest")
    g.set(totalDone, forKey: "w.done")
    g.set(totalSets, forKey: "w.total")
    // the streak counts today once a set is done
    let streak = stats?.streak ?? 0
    g.set(streak + ((stats?.trainedToday ?? true) || totalDone == 0 ? 0 : 1), forKey: "w.streak")
    g.set(isArabic, forKey: "w.ar")
    WidgetCenter.shared.reloadAllTimelines()
  }

  // MARK: rest timer (lives here so it keeps going when you leave the screen)

  var restLeft: Int {
    guard let end = restEnd else { return 0 }
    return max(0, Int(ceil(end.timeIntervalSinceNow)))
  }

  private func setRest(_ seconds: Int) {
    restTotal = seconds
    restEnd = Date().addingTimeInterval(TimeInterval(seconds))
    armTimer()
  }

  private func clearRest() {
    restTimer?.invalidate()
    restTimer = nil
    restEnd = nil
  }

  func addRest(_ seconds: Int) {
    guard let end = restEnd else { return }
    restEnd = end.addingTimeInterval(TimeInterval(seconds))
    restTotal += seconds
    armTimer()
    publishLive()
  }

  func stopRest() {
    clearRest()
    publishLive()
  }

  private func armTimer() {
    restTimer?.invalidate()
    guard let end = restEnd else { return }
    let t = Timer(fire: end, interval: 0, repeats: false) { [weak self] _ in
      guard let self else { return }
      WKInterfaceDevice.current().play(.notification)
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) { WKInterfaceDevice.current().play(.start) }
      self.restEnd = nil
    }
    RunLoop.main.add(t, forMode: .common)
    restTimer = t
  }

  // MARK: live workout shared with the phone

  /// The phone's workout counts as running if it said so in the last 3 hours.
  var phoneLive: Bool { phoneActive && (phoneSeen.map { Date().timeIntervalSince($0) < 3 * 3600 } ?? false) }

  func exercise(_ id: String) -> WExercise? { day?.exercises.first { $0.id == id } }

  /// The exercise to open when starting or joining: the one open on the phone, else the next with sets left.
  var joinTarget: WExercise? {
    if phoneLive, let e = exercise(phoneCurrent), setsDone(e) < e.sets { return e }
    return nextUp ?? day?.exercises.first
  }

  /// Start (or join) today's workout on the watch and open the right exercise.
  func beginWorkout() {
    inWorkout = true
    if let e = joinTarget {
      path = [.workout, .exercise(e)]
      publishLive(current: e.id)
    } else {
      path = [.workout]
      publishLive()
    }
  }

  func endWorkout() {
    inWorkout = false
    clearRest()
    publishLive(current: "", active: false)
  }

  /// An exercise screen opened on the watch: tell the phone so it follows.
  func opened(_ e: WExercise) {
    if inWorkout && phoneCurrent != e.id { publishLive(current: e.id) }
  }

  private var currentId = ""

  /// Sends the running workout to the phone (straight away when it is reachable, else queued).
  func publishLive(current: String? = nil, active: Bool? = nil) {
    if let current { currentId = current }
    guard WCSession.isSupported(), WCSession.default.activationState == .activated, let day else { return }
    let now = Date().timeIntervalSince1970 * 1000
    liveAt = now
    var sets: [String: Any] = [:]
    for (id, list) in log {
      sets[id] = list.map { s in ["set_no": s.setNo, "kg": s.kg, "reps": s.reps] as [String: Any] }
    }
    let body: [String: Any] = [
      "from": "watch", "at": now, "date": Store.today, "dayId": day.dayId ?? "",
      "active": active ?? inWorkout, "current": currentId, "sets": sets,
      "restEnd": restEnd.map { $0.timeIntervalSince1970 * 1000 } ?? 0, "restTotal": restTotal,
    ]
    guard let data = try? JSONSerialization.data(withJSONObject: body), let json = String(data: data, encoding: .utf8) else { return }
    let s = WCSession.default
    if s.isReachable {
      s.sendMessage(["live": json], replyHandler: nil) { _ in s.transferUserInfo(["live": json]) }
    } else {
      s.outstandingUserInfoTransfers.filter { $0.userInfo["live"] != nil }.forEach { $0.cancel() }
      s.transferUserInfo(["live": json])
    }
  }

  /// A change from the phone: sets, the rest timer, and which exercise is open.
  private func applyLive(_ json: String) {
    guard let data = json.data(using: .utf8), let v = try? JSONDecoder().decode(WLive.self, from: data) else { return }
    DispatchQueue.main.async {
      guard v.from != "watch", v.date == Store.today, v.at > self.liveAt else { return }
      self.liveAt = v.at
      self.phoneSeen = Date(timeIntervalSince1970: v.at / 1000)
      self.phoneActive = v.active
      self.phoneCurrent = v.current
      for (id, list) in v.sets {
        self.log[id] = numbered(list.map { WSet(setNo: $0.setNo, kg: $0.kg, reps: $0.reps) })
      }
      self.save()
      let end = v.restEnd > 0 ? Date(timeIntervalSince1970: v.restEnd / 1000) : nil
      if let end, end > Date() {
        if self.restEnd == nil || abs(self.restEnd!.timeIntervalSince(end)) > 0.5 {
          self.restEnd = end
          self.restTotal = max(1, v.restTotal)
          self.armTimer()
        }
      } else if self.restEnd != nil {
        self.clearRest()
      }
      // follow the phone to the exercise it moved to
      if self.inWorkout, v.active, let e = self.exercise(v.current) {
        self.currentId = e.id
        if case .exercise(let open)? = self.path.last, open.id == e.id {} else {
          self.path = [.workout, .exercise(e)]
        }
      }
    }
  }

  // MARK: phone link

  /// Sends the sets of one exercise to the iPhone, so they count in the app (last time, streak).
  /// removed: set numbers just unticked, so the phone deletes them (the list alone can't say a set went).
  private func sendToPhone(_ e: WExercise, removed: [Int] = []) {
    guard WCSession.isSupported(), WCSession.default.activationState == .activated, let day else { return }
    let sets = (log[e.id] ?? []).map { s in ["set_no": s.setNo, "kg": s.kg, "reps": s.reps] as [String: Any] }
    let body: [String: Any] = ["date": Store.today, "dayId": day.dayId ?? "", "exerciseId": e.id, "sets": sets, "removed": removed]
    guard let data = try? JSONSerialization.data(withJSONObject: body), let json = String(data: data, encoding: .utf8) else { return }
    WCSession.default.transferUserInfo(["sets": json])
  }

  /// Today's workout from the stored week (the phone may not have been opened today).
  func pickToday() {
    guard let v = week.first(where: { $0.date == Store.today }) else { return }
    setDay(v)
  }

  private func setDay(_ v: WDay) {
    if day?.date != v.date || day?.title != v.title {
      log = [:]
      kgPick = [:]
      path = []
      save()
    }
    day = v
    if let data = try? JSONEncoder().encode(v) { UserDefaults.standard.set(data, forKey: dayKey) }
    saveForWidget()
  }

  private func apply(_ ctx: [String: Any]) {
    let weekData = (ctx["week"] as? String)?.data(using: .utf8)
    let todayData = (ctx["today"] as? String)?.data(using: .utf8)
    let w = weekData.flatMap { try? JSONDecoder().decode(WWeek.self, from: $0) }
    let t = todayData.flatMap { try? JSONDecoder().decode(WDay.self, from: $0) }
    if let live = ctx["live"] as? String { applyLive(live) }
    guard w != nil || t != nil else { return }
    DispatchQueue.main.async {
      if let w, let weekData {
        self.week = w.days
        if let st = w.stats {
          self.stats = st
          self.saveForWidget()
        }
        if let sx = w.sex { self.sex = sx == "f" ? "f" : "m" }
        UserDefaults.standard.set(weekData, forKey: self.weekKey)
      }
      if let today = self.week.first(where: { $0.date == Store.today }) {
        self.setDay(today)
      } else if let t {
        self.setDay(t)
      }
      self.lastSync = Date()
      UserDefaults.standard.set(self.lastSync, forKey: self.syncKey)
    }
  }

  /// Asks the iPhone for the plan (iOS wakes the BBH app in the background to answer).
  func askPhone() {
    guard WCSession.isSupported(), WCSession.default.activationState == .activated, WCSession.default.isReachable else { return }
    WCSession.default.sendMessage(["want": "week"], replyHandler: { [weak self] reply in
      self?.apply(reply)
    }, errorHandler: nil)
  }

  /// Nothing for today yet: ask the phone.
  func refreshIfNeeded() {
    rollDay()
    if day == nil || isStale { askPhone() }
  }

  func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
    apply(session.receivedApplicationContext)
    DispatchQueue.main.async { self.refreshIfNeeded() }
  }

  func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any] = [:]) {
    apply(userInfo)
  }

  func sessionReachabilityDidChange(_ session: WCSession) {
    if session.isReachable { DispatchQueue.main.async { self.refreshIfNeeded() } }
  }

  func session(_ session: WCSession, didReceiveMessage message: [String: Any]) {
    if let live = message["live"] as? String { applyLive(live) }
  }

  func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any]) {
    apply(applicationContext)
  }
}

import Foundation
import WatchConnectivity
import WatchKit

struct WLast: Codable, Hashable {
  let kg: Double
  let reps: Int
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

  var isBodyweight: Bool { bodyweight ?? false }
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
}

struct WSet: Codable, Hashable {
  let kg: Double
  let reps: Int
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
  /// sets done today, per exercise id
  @Published var log: [String: [WSet]] = [:]
  /// weight picked on the watch for the next set, per exercise id
  @Published var kgPick: [String: Double] = [:]
  @Published var path: [WExercise] = []
  @Published var restEnd: Date?
  @Published var restTotal: Int = 0
  @Published var summary: WSummary?

  private let dayKey = "bbh.day"
  private let logKey = "bbh.log"
  private let logDateKey = "bbh.logDate"
  private var restTimer: Timer?

  override init() {
    super.init()
    let d = UserDefaults.standard
    if let data = d.data(forKey: dayKey), let v = try? JSONDecoder().decode(WDay.self, from: data) { day = v }
    if d.string(forKey: logDateKey) == Store.today,
       let data = d.data(forKey: logKey), let v = try? JSONDecoder().decode([String: [WSet]].self, from: data) {
      log = v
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
    sets.append(WSet(kg: e.isBodyweight ? 0 : kg(e), reps: e.targetReps))
    log[e.id] = sets
    save()
    sendToPhone(e)
    WKInterfaceDevice.current().play(.success)
    if setsDone(e) < e.sets && e.rest > 0 { startRest(e.rest) }
  }

  func untick(_ e: WExercise) {
    guard var sets = log[e.id], !sets.isEmpty else { return }
    sets.removeLast()
    log[e.id] = sets
    save()
    sendToPhone(e)
    stopRest()
  }

  private func save() {
    let d = UserDefaults.standard
    if let data = try? JSONEncoder().encode(log) { d.set(data, forKey: logKey) }
    d.set(Store.today, forKey: logDateKey)
  }

  // MARK: rest timer (lives here so it keeps going when you leave the screen)

  var restLeft: Int {
    guard let end = restEnd else { return 0 }
    return max(0, Int(ceil(end.timeIntervalSinceNow)))
  }

  func startRest(_ seconds: Int) {
    restTotal = seconds
    restEnd = Date().addingTimeInterval(TimeInterval(seconds))
    armTimer()
  }

  func addRest(_ seconds: Int) {
    guard let end = restEnd else { return }
    restEnd = end.addingTimeInterval(TimeInterval(seconds))
    restTotal += seconds
    armTimer()
  }

  func stopRest() {
    restTimer?.invalidate()
    restTimer = nil
    restEnd = nil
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

  // MARK: phone link

  /// Sends the sets of one exercise to the iPhone, so they count in the app (last time, streak).
  private func sendToPhone(_ e: WExercise) {
    guard WCSession.isSupported(), WCSession.default.activationState == .activated, let day else { return }
    let sets = (log[e.id] ?? []).enumerated().map { i, s in ["set_no": i + 1, "kg": s.kg, "reps": s.reps] as [String: Any] }
    let body: [String: Any] = ["date": Store.today, "dayId": day.dayId ?? "", "exerciseId": e.id, "sets": sets]
    guard let data = try? JSONSerialization.data(withJSONObject: body), let json = String(data: data, encoding: .utf8) else { return }
    WCSession.default.transferUserInfo(["sets": json])
  }

  private func apply(_ ctx: [String: Any]) {
    guard let text = ctx["today"] as? String, let data = text.data(using: .utf8),
          let v = try? JSONDecoder().decode(WDay.self, from: data) else { return }
    DispatchQueue.main.async {
      if self.day?.date != v.date || self.day?.title != v.title {
        self.log = [:]
        self.kgPick = [:]
        self.path = []
        self.save()
      }
      self.day = v
      UserDefaults.standard.set(data, forKey: self.dayKey)
    }
  }

  func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
    apply(session.receivedApplicationContext)
  }

  func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any]) {
    apply(applicationContext)
  }
}

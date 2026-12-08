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
  /// muscles it trains (chest, back, delts, arms, abs, quads, hams, glutes, calves)
  let muscles: [String]?
  /// other exercises for the same muscles, picked by the coach (machine busy)
  let alts: [WAlt]?

  enum CodingKeys: String, CodingKey { case id, name, sets, reps, rest, note, last, bodyweight, clip, timed, muscles, alts }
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
    muscles = (try? c.decodeIfPresent([String].self, forKey: .muscles)) ?? nil
    alts = (try? c.decodeIfPresent([WAlt].self, forKey: .alts)) ?? nil
  }

  var isBodyweight: Bool { bodyweight ?? false }
  var isTimed: Bool { timed ?? false }
  /// low end of "8–10" (or the number itself)
  var targetReps: Int {
    let digits = reps.split(whereSeparator: { !$0.isNumber }).first.map(String.init) ?? ""
    return Int(digits) ?? 10
  }
}

/// Another exercise for the same muscles.
struct WAlt: Codable, Hashable {
  let id: String
  let name: String
  enum CodingKeys: String, CodingKey { case id, name }
  init(from decoder: Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    id = c.str(.id) ?? UUID().uuidString
    name = c.str(.name) ?? ""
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
  /// muscles today trains (lights them on the BBH figure)
  let muscles: [String]?

  enum CodingKeys: String, CodingKey { case date, lang, dayId, title, rest, minutes, cardio, exercises, muscles }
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
    muscles = (try? c.decodeIfPresent([String].self, forKey: .muscles)) ?? nil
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
  var kcalEaten: Int
  let kcalTarget: Int
  var waterMl: Int
  let waterGoal: Int
  /// today's meals (the watch can tick one as eaten)
  var meals: [WMeal]
  /// today's "A word from Hima"
  let word: String
  /// check-in weekday, written out ("Friday")
  let checkin: String
  let workoutDone: Bool

  enum CodingKeys: String, CodingKey {
    case streak, trainedWeek, planWeek, trainedToday, weightStart, weightNow, weightGoal, kcalEaten, kcalTarget, waterMl, waterGoal,
      meals, word, checkin, workoutDone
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
    meals = (try? c.decode([WMeal].self, forKey: .meals)) ?? []
    word = (try? c.decode(String.self, forKey: .word)) ?? ""
    checkin = (try? c.decode(String.self, forKey: .checkin)) ?? ""
    workoutDone = c.bool(.workoutDone)
  }
}

struct WMeal: Codable, Hashable, Identifiable {
  let id: String
  let name: String
  let kcal: Int
  let protein: Int
  var done: Bool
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
  case cardio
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
  let cardioStart: Double

  enum CodingKeys: String, CodingKey { case from, at, date, dayId, active, current, sets, restEnd, restTotal, cardioStart }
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
    cardioStart = c.num(.cardioStart) ?? 0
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
  /// reps left in the tank (0, 1, 2, 3 = 3 or more); nil = not asked
  var rir: Int?

  enum CodingKeys: String, CodingKey { case setNo, kg, reps, rir }
  init(setNo: Int, kg: Double, reps: Int, rir: Int? = nil) {
    self.setNo = setNo
    self.kg = kg
    self.reps = reps
    self.rir = rir
  }
  init(from decoder: Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    setNo = c.int(.setNo, 0)
    kg = c.num(.kg) ?? 0
    reps = c.int(.reps, 0)
    rir = c.num(.rir).map { Int($0) }
  }
}

/// Sets saved by an older build have no number: number them by position. Sorted by number.
func numbered(_ list: [WSet]) -> [WSet] {
  list.enumerated().map { i, s in s.setNo > 0 ? s : WSet(setNo: i + 1, kg: s.kg, reps: s.reps, rir: s.rir) }.sorted { $0.setNo < $1.setNo }
}

/// What the watch shows after a workout ends.
struct WSummary: Hashable {
  let seconds: Int
  let kcal: Int
  let avgHeart: Int
  let sets: Int
  var lifted: Double = 0
  var records: Int = 0
}

/// A set heavier than last time (or the same weight for more reps).
struct WRecord: Hashable {
  let name: String
  let kg: Double
  let reps: Int
  /// how much more than last time (kg), 0 when it is more reps
  let more: Double
}

/// The parts of the BBH figure that can light up.
let frontMuscles: Set<String> = ["chest", "abs", "quads", "delts", "arms", "calves"]
let backMuscles: Set<String> = ["back", "glutes", "hams", "delts", "arms", "calves"]

/// Muscles from a day or exercise name, for plans sent before the phone sent muscles.
func musclesFrom(_ text: String) -> Set<String> {
  let t = text.lowercased()
  var m = Set<String>()
  func has(_ words: [String]) -> Bool { words.contains { t.contains($0) } }
  if has(["full", "كامل"]) { return frontMuscles.union(backMuscles) }
  if has(["push", "chest", "bench", "press", "fly", "dip", "صدر", "دفع"]) { m.formUnion(["chest", "delts", "arms"]) }
  if has(["pull", "back", "row", "lat", "deadlift", "ظهر", "سحب"]) { m.formUnion(["back", "arms", "delts"]) }
  if has(["leg", "lower", "squat", "lunge", "أرجل", "رجل", "سفلي"]) { m.formUnion(["quads", "hams", "glutes", "calves"]) }
  if has(["upper", "علوي"]) { m.formUnion(["chest", "back", "delts", "arms"]) }
  if has(["shoulder", "raise", "كتف", "أكتاف"]) { m.insert("delts") }
  if has(["arm", "curl", "tricep", "bicep", "ذراع"]) { m.insert("arms") }
  if has(["abs", "core", "crunch", "plank", "بطن"]) { m.insert("abs") }
  if has(["glute", "hip thrust", "أرداف"]) { m.insert("glutes") }
  if has(["calf", "calves", "سمانة"]) { m.insert("calves") }
  if has(["hamstring", "rdl", "leg curl"]) { m.insert("hams") }
  return m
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
  /// reps picked on the watch for the next set, per exercise id
  @Published var repsPick: [String: Int] = [:]
  /// the set just ticked: ask how many more reps were left (feeds next time's weight)
  @Published var effortFor: WExercise?
  /// shown for a moment after a set beats last time
  @Published var record: WRecord?
  @Published var recordsToday = 0
  /// exercise swapped on the watch (machine busy): id -> the other exercise's name
  @Published var swaps: [String: WAlt] = [:]
  /// live heart rate from the workout (sent to the phone with the live state)
  @Published var heartRate: Double = 0
  /// heart rate when the rest started, to show how far it has dropped
  @Published var restStartHR: Double = 0
  /// the cardio at the end of the workout started (nil = not yet)
  @Published var cardioStart: Date?
  /// sends the live state through the mirrored Health workout too (set by WorkoutManager)
  var mirrorSend: ((Data) -> Void)?
  /// ends the Health workout on the watch (set by WorkoutManager): a running workout keeps the app on screen
  var endHealthWorkout: (() -> Void)?
  /// last time a set, rest or exercise changed: a forgotten workout ends by itself
  var lastActivity = Date()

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

  /// Today's muscles for the BBH figure.
  var litMuscles: Set<String> {
    guard let day else { return [] }
    if let m = day.muscles, !m.isEmpty { return Set(m) }
    var m = Set<String>()
    for e in day.exercises { m.formUnion(e.muscles.map { Set($0) } ?? musclesFrom(e.name)) }
    return m.isEmpty ? musclesFrom(day.title) : m
  }

  /// Show the back of the figure when today is mostly back, glutes and hamstrings.
  var figureBack: Bool {
    let m = litMuscles
    return m.intersection(["back", "glutes", "hams"]).count > m.intersection(["chest", "abs", "quads"]).count
  }

  /// kg × reps of every set today.
  var lifted: Double { log.values.flatMap { $0 }.reduce(0) { $0 + $1.kg * Double($1.reps) } }

  /// Trained days this week (from the phone) plus today once a set is done.
  var weekDone: Int { (stats?.trainedWeek ?? 0) + ((stats?.trainedToday ?? true) || totalDone == 0 ? 0 : 1) }
  var weekPlan: Int { max(stats?.planWeek ?? 0, weekDone) }

  func displayName(_ e: WExercise) -> String { swaps[e.id]?.name ?? e.name }

  func swap(_ e: WExercise, to alt: WAlt?) {
    if let alt { swaps[e.id] = alt } else { swaps[e.id] = nil }
  }

  func reps(_ e: WExercise) -> Int {
    if let r = repsPick[e.id] { return r }
    if let done = log[e.id]?.last { return done.reps }
    return e.targetReps
  }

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
    let w = e.isBodyweight ? 0 : kg(e)
    let r = reps(e)
    let before = lastTime(e)
    sets.append(WSet(setNo: no, kg: w, reps: r))
    log[e.id] = numbered(sets)
    lastActivity = Date()
    save()
    sendToPhone(e)
    // beat last time: more weight, or the same weight for more reps
    if let l = before, l.kg > 0, w > 0, swaps[e.id] == nil, w > l.kg || (w == l.kg && r > l.reps) {
      record = WRecord(name: e.name, kg: w, reps: r, more: max(0, w - l.kg))
      recordsToday += 1
      WKInterfaceDevice.current().play(.success)
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) { WKInterfaceDevice.current().play(.success) }
    } else {
      WKInterfaceDevice.current().play(.success)
    }
    if !e.isBodyweight && !e.isTimed { effortFor = e }
    if setsDone(e) < e.sets && e.rest > 0 { setRest(e.rest) }
    publishLive(current: e.id)
  }

  /// Reps left in the tank for the last set of this exercise.
  func setEffort(_ e: WExercise, _ rir: Int) {
    effortFor = nil
    guard var sets = log[e.id], !sets.isEmpty else { return }
    sets[sets.count - 1].rir = rir
    log[e.id] = sets
    // 3 or more reps left: the next set goes up 2.5 kg (0 left keeps the weight)
    if rir >= 3 && !e.isBodyweight && setsDone(e) < e.sets { kgPick[e.id] = kg(e) + 2.5 }
    save()
    sendToPhone(e)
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
    let st = stats
    let next = nextMeal
    let rest = restEnd.map { Int($0.timeIntervalSince1970) } ?? 0
    let lit = litMuscles.sorted().joined(separator: ",")
    let workoutDone = (st?.workoutDone ?? false) || (totalSets > 0 && totalDone >= totalSets)
    let sig = "\(day?.date ?? "")|\(day?.title ?? "")|\(totalDone)|\(totalSets)|\(st?.streak ?? 0)|\(isArabic)|\(dayPercent)|\(st?.waterMl ?? 0)|\(next?.id ?? "")|\(st?.word ?? "")|\(rest)|\(lit)|\(sex)|\(inWorkout)"
    if g.string(forKey: "w.sig") == sig { return }
    g.set(sig, forKey: "w.sig")
    g.set(day?.date ?? "", forKey: "w.date")
    g.set(day?.title ?? "", forKey: "w.title")
    g.set(day?.rest ?? false, forKey: "w.rest")
    g.set(totalDone, forKey: "w.done")
    g.set(totalSets, forKey: "w.total")
    g.set(workoutDone, forKey: "w.workoutDone")
    g.set(day?.exercises.count ?? 0, forKey: "w.exercises")
    g.set(day?.minutes ?? 0, forKey: "w.minutes")
    // the streak counts today once a set is done
    let streak = st?.streak ?? 0
    g.set(streak + ((st?.trainedToday ?? true) || totalDone == 0 ? 0 : 1), forKey: "w.streak")
    g.set(isArabic, forKey: "w.ar")
    g.set(dayPercent, forKey: "w.pct")
    g.set(st?.waterMl ?? 0, forKey: "w.water")
    g.set(st?.waterGoal ?? 0, forKey: "w.waterGoal")
    g.set(next?.name ?? "", forKey: "w.meal")
    g.set(next?.kcal ?? 0, forKey: "w.mealKcal")
    g.set(st?.meals.filter(\.done).count ?? 0, forKey: "w.mealsDone")
    g.set(st?.meals.count ?? 0, forKey: "w.mealsAll")
    g.set(st?.word ?? "", forKey: "w.word")
    g.set(rest, forKey: "w.restEnd")
    g.set(restTotal, forKey: "w.restTotal")
    g.set(inWorkout, forKey: "w.live")
    g.set(currentExerciseName, forKey: "w.current")
    g.set(sex, forKey: "w.sex")
    g.set(lit, forKey: "w.lit")
    g.set(figureBack, forKey: "w.back")
    WidgetCenter.shared.reloadAllTimelines()
  }

  /// The exercise the workout is on now, for the live widget.
  private var currentExerciseName: String {
    guard inWorkout, let ex = day?.exercises else { return "" }
    return (ex.first { setsDone($0) < $0.sets } ?? ex.last)?.name ?? ""
  }

  // MARK: rest timer (lives here so it keeps going when you leave the screen)

  var restLeft: Int {
    guard let end = restEnd else { return 0 }
    return max(0, Int(ceil(end.timeIntervalSinceNow)))
  }

  private func setRest(_ seconds: Int) {
    restStartHR = heartRate
    restTotal = seconds
    restEnd = Date().addingTimeInterval(TimeInterval(seconds))
    armTimer()
    saveForWidget()
  }

  private func clearRest() {
    restTimer?.invalidate()
    restTimer = nil
    if restEnd != nil {
      restEnd = nil
      saveForWidget()
    }
  }

  func addRest(_ seconds: Int) {
    guard let end = restEnd else { return }
    restEnd = end.addingTimeInterval(TimeInterval(seconds))
    restTotal += seconds
    armTimer()
    publishLive()
    saveForWidget()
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
    lastActivity = Date()
    if let e = joinTarget {
      path = [.workout, .exercise(e)]
      publishLive(current: e.id)
    } else {
      path = [.workout]
      publishLive()
    }
  }

  /// All sets done: the cardio is the last part of the workout.
  func startCardio() {
    clearRest()
    cardioStart = Date()
    publishLive(current: "cardio")
  }

  func endWorkout() {
    inWorkout = false
    cardioStart = nil
    clearRest()
    publishLive(current: "", active: false)
  }

  /// An exercise screen opened on the watch: tell the phone so it follows.
  func opened(_ e: WExercise) {
    if inWorkout && phoneCurrent != e.id { publishLive(current: e.id) }
  }

  private var currentId = ""

  /// Sends the running workout to the phone (straight away when it is reachable, else queued).
  /// hrOnly: just the new heart rate, sent only through the mirrored session (no WatchConnectivity traffic).
  func publishLive(current: String? = nil, active: Bool? = nil, hrOnly: Bool = false) {
    if let current { currentId = current }
    guard WCSession.isSupported(), WCSession.default.activationState == .activated, let day else { return }
    let now = Date().timeIntervalSince1970 * 1000
    // a heart rate reading carries only the number: a full copy could undo a set just ticked on the phone
    if hrOnly {
      guard heartRate > 0, inWorkout else { return }
      let hb: [String: Any] = ["from": "watch", "at": now, "date": Store.today, "dayId": day.dayId ?? "", "hrOnly": true,
                               "hr": Int(heartRate.rounded()), "active": true, "current": currentId, "sets": [String: Any](),
                               "restEnd": 0, "restTotal": 0]
      if let d = try? JSONSerialization.data(withJSONObject: hb) { mirrorSend?(d) }
      return
    }
    liveAt = now
    var sets: [String: Any] = [:]
    for (id, list) in log {
      sets[id] = list.map { s in ["set_no": s.setNo, "kg": s.kg, "reps": s.reps] as [String: Any] }
    }
    var body: [String: Any] = [
      "from": "watch", "at": now, "date": Store.today, "dayId": day.dayId ?? "",
      "active": active ?? inWorkout, "current": currentId, "sets": sets,
      "restEnd": restEnd.map { $0.timeIntervalSince1970 * 1000 } ?? 0, "restTotal": restTotal,
    ]
    if heartRate > 0 { body["hr"] = Int(heartRate.rounded()) }
    body["cardioStart"] = cardioStart.map { $0.timeIntervalSince1970 * 1000 } ?? 0
    guard let data = try? JSONSerialization.data(withJSONObject: body), let json = String(data: data, encoding: .utf8) else { return }
    // fastest path while a workout runs: the mirrored Health session (same JSON)
    mirrorSend?(data)
    let s = WCSession.default
    if s.isReachable {
      s.sendMessage(["live": json], replyHandler: nil) { _ in s.transferUserInfo(["live": json]) }
    } else {
      s.outstandingUserInfoTransfers.filter { $0.userInfo["live"] != nil }.forEach { $0.cancel() }
      s.transferUserInfo(["live": json])
    }
  }

  /// A change from the phone: sets, the rest timer, and which exercise is open.
  func applyLive(_ json: String) {
    guard let data = json.data(using: .utf8), let v = try? JSONDecoder().decode(WLive.self, from: data) else { return }
    DispatchQueue.main.async {
      guard v.from != "watch", v.date == Store.today, v.at > self.liveAt else { return }
      self.liveAt = v.at
      self.phoneSeen = Date(timeIntervalSince1970: v.at / 1000)
      let phoneEnded = self.phoneActive && !v.active
      self.phoneActive = v.active
      self.phoneCurrent = v.current
      self.lastActivity = Date()
      // finished on the phone: finish here too, or the open Health workout keeps bringing the app back
      if phoneEnded && self.inWorkout {
        self.inWorkout = false
        self.cardioStart = nil
        self.clearRest()
        self.path = []
        self.endHealthWorkout?()
      }
      for (id, list) in v.sets {
        let mine = self.log[id] ?? []
        self.log[id] = numbered(list.map { s in WSet(setNo: s.setNo, kg: s.kg, reps: s.reps, rir: mine.first { $0.setNo == s.setNo }?.rir) })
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
      // the phone started (or ended) the cardio
      if v.cardioStart > 0 {
        if self.cardioStart == nil { self.cardioStart = Date(timeIntervalSince1970: v.cardioStart / 1000) }
      } else if !v.active {
        self.cardioStart = nil
      }
      if v.current == "cardio", self.inWorkout, v.active {
        if case .cardio? = self.path.last {} else { self.path = [.workout, .cardio] }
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

  // MARK: the day pages: water and meals, done on the watch, saved on the phone

  /// Water drunk: shown here at once, added on the phone (same as the reminder's +250 button).
  func addWater(_ ml: Int) {
    guard ml == 250 || ml == 500 else { return }
    stats?.waterMl += ml
    WKInterfaceDevice.current().play(.click)
    sendAction(ml == 250 ? "w250" : "w500")
    saveForWidget()
  }

  /// A meal eaten, ticked on the watch.
  func ateMeal(_ m: WMeal) {
    guard var st = stats, let i = st.meals.firstIndex(where: { $0.id == m.id }), !st.meals[i].done else { return }
    st.meals[i].done = true
    st.kcalEaten += m.kcal
    stats = st
    WKInterfaceDevice.current().play(.success)
    sendAction("eaten", mealId: m.id)
  }

  /// The next meal not eaten yet.
  var nextMeal: WMeal? { stats?.meals.first { !$0.done } }

  /// Today in one number: workout, meals and water, a third each (the same as the phone's Home ring).
  var dayPercent: Int {
    guard let st = stats else { return 0 }
    let workout: Double = (day?.rest ?? false) || st.workoutDone || (totalSets > 0 && totalDone >= totalSets) ? 1 : progress
    let meals = st.meals.isEmpty ? 0 : Double(st.meals.filter(\.done).count) / Double(st.meals.count)
    let water = st.waterGoal > 0 ? min(1, Double(st.waterMl) / Double(st.waterGoal)) : 0
    return Int(((workout + meals + water) / 3 * 100).rounded())
  }

  private func sendAction(_ action: String, mealId: String? = nil) {
    var body: [String: Any] = ["id": "dash-\(UUID().uuidString)", "action": action, "category": "dash", "at": Date().timeIntervalSince1970 * 1000]
    if let mealId { body["mealId"] = mealId }
    guard let json = try? JSONSerialization.data(withJSONObject: body), let s = String(data: json, encoding: .utf8),
          WCSession.isSupported(), WCSession.default.activationState == .activated else { return }
    WCSession.default.transferUserInfo(["action": s])
    if WCSession.default.isReachable { WCSession.default.sendMessage(["action": s], replyHandler: nil, errorHandler: nil) }
  }

  // MARK: phone link

  /// Sends the sets of one exercise to the iPhone, so they count in the app (last time, streak).
  /// removed: set numbers just unticked, so the phone deletes them (the list alone can't say a set went).
  private func sendToPhone(_ e: WExercise, removed: [Int] = []) {
    guard WCSession.isSupported(), WCSession.default.activationState == .activated, let day else { return }
    let sets = (log[e.id] ?? []).map { s -> [String: Any] in
      var v: [String: Any] = ["set_no": s.setNo, "kg": s.kg, "reps": s.reps]
      if let r = s.rir { v["rir"] = r }
      return v
    }
    // swapped on the watch (machine busy): the sets belong to the exercise really done
    let body: [String: Any] = ["date": Store.today, "dayId": day.dayId ?? "", "exerciseId": swaps[e.id]?.id ?? e.id, "sets": sets, "removed": removed]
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
      repsPick = [:]
      swaps = [:]
      recordsToday = 0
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

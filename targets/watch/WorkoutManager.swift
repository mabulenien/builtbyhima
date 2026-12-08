import Foundation
import HealthKit

/// A strength-training workout on the watch: live heart rate and calories, saved to Apple Health at the end.
/// While it runs, the app keeps working with the wrist down, so the rest timer can tap you.
final class WorkoutManager: NSObject, ObservableObject, HKWorkoutSessionDelegate, HKLiveWorkoutBuilderDelegate {
  private let health = HKHealthStore()
  private var session: HKWorkoutSession?
  private var builder: HKLiveWorkoutBuilder?
  private var heartSum: Double = 0
  private var heartCount: Int = 0

  @Published var running = false
  @Published var starting = false
  /// Health access was refused: show how to allow it.
  @Published var denied = false
  @Published var heartRate: Double = 0
  @Published var kcal: Double = 0
  @Published var startedAt: Date?
  @Published var paused = false
  /// heart rate over the workout, for the graph on the Body page
  @Published var hrSamples: [Double] = []
  /// the cardio at the end of the workout (or a walk on a rest day) is running
  @Published var cardio = false
  private var lastHRSend = Date.distantPast
  /// age for heart-rate zones (220 - age); 30 until the phone sends it
  var age = 30

  /// Heart-rate zone 1-5 (0 = no reading yet).
  var zone: Int {
    guard heartRate > 0 else { return 0 }
    let r = heartRate / Double(220 - age)
    return r < 0.6 ? 1 : r < 0.7 ? 2 : r < 0.8 ? 3 : r < 0.9 ? 4 : 5
  }

  private var heartType: HKQuantityType? { HKQuantityType.quantityType(forIdentifier: .heartRate) }
  private var energyType: HKQuantityType? { HKQuantityType.quantityType(forIdentifier: .activeEnergyBurned) }

  override init() {
    super.init()
    // The app was closed by the system during a workout: pick it up again.
    health.recoverActiveWorkoutSession { [weak self] s, _ in
      guard let self, let s else { return }
      DispatchQueue.main.async { self.attach(s, start: nil) }
    }
  }

  var avgHeart: Int { heartCount == 0 ? 0 : Int((heartSum / Double(heartCount)).rounded()) }
  var elapsed: Int { startedAt.map { Int(Date().timeIntervalSince($0)) } ?? 0 }

  func start(walk: Bool = false) {
    guard HKHealthStore.isHealthDataAvailable(), !running, !starting else { return }
    walking = walk
    starting = true
    var read = Set<HKObjectType>()
    if let h = heartType { read.insert(h) }
    if let e = energyType { read.insert(e) }
    let share: Set<HKSampleType> = [HKObjectType.workoutType()]
    health.requestAuthorization(toShare: share, read: read) { [weak self] ok, _ in
      DispatchQueue.main.async {
        guard let self else { return }
        self.starting = false
        if ok && self.health.authorizationStatus(for: HKObjectType.workoutType()) == .sharingAuthorized {
          self.denied = false
          self.begin()
        } else {
          self.denied = true
        }
      }
    }
  }

  private var walking = false

  private func begin() {
    let config = HKWorkoutConfiguration()
    config.activityType = walking ? .walking : .traditionalStrengthTraining
    config.locationType = walking ? .outdoor : .indoor
    do {
      let s = try HKWorkoutSession(healthStore: health, configuration: config)
      let b = s.associatedWorkoutBuilder()
      b.dataSource = HKLiveWorkoutDataSource(healthStore: health, workoutConfiguration: config)
      let now = Date()
      attach(s, start: now)
      s.startActivity(with: now)
      b.beginCollection(withStart: now) { _, _ in }
      mirror(s)
    } catch {
      running = false
    }
  }

  private func attach(_ s: HKWorkoutSession, start: Date?) {
    let b = s.associatedWorkoutBuilder()
    s.delegate = self
    b.delegate = self
    session = s
    builder = b
    running = true
    startedAt = start ?? b.startDate ?? Date()
    if start != nil {
      heartRate = 0
      kcal = 0
      heartSum = 0
      heartCount = 0
      hrSamples = []
      paused = false
    }
    Store.shared.endHealthWorkout = { [weak self] in _ = self?.end() }
    armIdleCheck()
    // the live state also goes through the mirrored session (faster than WatchConnectivity)
    Store.shared.mirrorSend = { [weak self] data in
      guard let self, let s = self.session else { return }
      if #available(watchOS 10.0, *) {
        s.sendToRemoteWorkoutSession(data: data) { _, _ in }
      }
    }
  }

  private var idleTimer: Timer?

  /// A workout left open (no set, rest or cardio for 30 min, or a walk past 3 h) ends by itself and is saved,
  /// so the app stops coming back to the screen.
  private func armIdleCheck() {
    idleTimer?.invalidate()
    let t = Timer(timeInterval: 60, repeats: true) { [weak self] _ in
      guard let self, self.running else { return }
      let store = Store.shared
      let idle = Date().timeIntervalSince(store.lastActivity)
      let resting = store.restEnd != nil
      let tooLong = self.elapsed > 3 * 3600
      if tooLong || (!self.cardio && !self.walking && !resting && idle > 30 * 60) {
        _ = self.end()
        if store.inWorkout { store.endWorkout() }
        store.path = []
      }
    }
    RunLoop.main.add(t, forMode: .common)
    idleTimer = t
  }

  /// The iPhone gets the same workout live (heart rate, calories, the shared state). watchOS 10+.
  private func mirror(_ s: HKWorkoutSession) {
    if #available(watchOS 10.0, *) {
      s.startMirroringToCompanionDevice { _, _ in }
    }
  }

  func togglePause() {
    guard let s = session else { return }
    if paused { s.resume() } else { s.pause() }
    paused.toggle()
  }

  /// Strength part done: the cardio at the end runs in the same Health workout.
  func beginCardio() {
    cardio = true
    builder?.addWorkoutEvents([HKWorkoutEvent(type: .segment, dateInterval: DateInterval(start: Date(), duration: 0), metadata: ["BBH": "cardio"])]) { _, _ in }
  }

  /// Ends the workout, saves it to Apple Health and returns what to show on the summary.
  func end() -> (seconds: Int, kcal: Int, avgHeart: Int) {
    let result = (seconds: elapsed, kcal: Int(kcal.rounded()), avgHeart: avgHeart)
    guard let s = session, let b = builder else { return result }
    s.end()
    b.endCollection(withEnd: Date()) { _, _ in
      b.finishWorkout { _, _ in }
    }
    running = false
    cardio = false
    paused = false
    session = nil
    builder = nil
    Store.shared.mirrorSend = nil
    Store.shared.endHealthWorkout = nil
    Store.shared.heartRate = 0
    idleTimer?.invalidate()
    idleTimer = nil
    walking = false
    return result
  }

  // MARK: HKWorkoutSessionDelegate
  func workoutSession(_ workoutSession: HKWorkoutSession, didChangeTo toState: HKWorkoutSessionState, from fromState: HKWorkoutSessionState, date: Date) {
    if toState == .ended || toState == .stopped {
      DispatchQueue.main.async {
        if self.session === workoutSession && toState == .ended { self.running = false }
      }
    }
  }

  /// A change from the phone through the mirrored session (same JSON as WatchConnectivity).
  @available(watchOS 10.0, *)
  func workoutSession(_ workoutSession: HKWorkoutSession, didReceiveDataFromRemoteWorkoutSession data: [Data]) {
    for d in data {
      if let json = String(data: d, encoding: .utf8) { Store.shared.applyLive(json) }
    }
  }

  func workoutSession(_ workoutSession: HKWorkoutSession, didFailWithError error: Error) {
    DispatchQueue.main.async { self.running = false }
  }

  // MARK: HKLiveWorkoutBuilderDelegate
  func workoutBuilderDidCollectEvent(_ workoutBuilder: HKLiveWorkoutBuilder) {}
  func workoutBuilder(_ workoutBuilder: HKLiveWorkoutBuilder, didCollectDataOf collectedTypes: Set<HKSampleType>) {
    for type in collectedTypes {
      guard let q = type as? HKQuantityType, let stats = workoutBuilder.statistics(for: q) else { continue }
      if q == heartType {
        let bpm = stats.mostRecentQuantity()?.doubleValue(for: HKUnit.count().unitDivided(by: HKUnit.minute())) ?? 0
        DispatchQueue.main.async {
          self.heartRate = bpm
          if bpm > 0 {
            self.heartSum += bpm
            self.heartCount += 1
            self.hrSamples.append(bpm)
            if self.hrSamples.count > 240 { self.hrSamples.removeFirst(self.hrSamples.count - 240) }
            Store.shared.heartRate = bpm
            // the phone shows the heart rate live: every 5 s through the mirrored session
            if Date().timeIntervalSince(self.lastHRSend) > 5 {
              self.lastHRSend = Date()
              Store.shared.publishLive(hrOnly: true)
            }
          }
        }
      } else if q == energyType {
        let k = stats.sumQuantity()?.doubleValue(for: HKUnit.kilocalorie()) ?? 0
        DispatchQueue.main.async { self.kcal = k }
      }
    }
  }
}

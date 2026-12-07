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

  func start() {
    guard HKHealthStore.isHealthDataAvailable(), !running, !starting else { return }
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

  private func begin() {
    let config = HKWorkoutConfiguration()
    config.activityType = .traditionalStrengthTraining
    config.locationType = .indoor
    do {
      let s = try HKWorkoutSession(healthStore: health, configuration: config)
      let b = s.associatedWorkoutBuilder()
      b.dataSource = HKLiveWorkoutDataSource(healthStore: health, workoutConfiguration: config)
      let now = Date()
      attach(s, start: now)
      s.startActivity(with: now)
      b.beginCollection(withStart: now) { _, _ in }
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
    }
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
    session = nil
    builder = nil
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
          }
        }
      } else if q == energyType {
        let k = stats.sumQuantity()?.doubleValue(for: HKUnit.kilocalorie()) ?? 0
        DispatchQueue.main.async { self.kcal = k }
      }
    }
  }
}

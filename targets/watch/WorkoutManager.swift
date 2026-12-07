import Foundation
import HealthKit

/// A strength-training workout on the watch: live heart rate and calories, saved to Apple Health at the end.
final class WorkoutManager: NSObject, ObservableObject, HKWorkoutSessionDelegate, HKLiveWorkoutBuilderDelegate {
  private let health = HKHealthStore()
  private var session: HKWorkoutSession?
  private var builder: HKLiveWorkoutBuilder?

  @Published var running = false
  @Published var heartRate: Double = 0
  @Published var kcal: Double = 0
  @Published var startedAt: Date?

  private var heartType: HKQuantityType? { HKQuantityType.quantityType(forIdentifier: .heartRate) }
  private var energyType: HKQuantityType? { HKQuantityType.quantityType(forIdentifier: .activeEnergyBurned) }

  func start() {
    guard HKHealthStore.isHealthDataAvailable(), !running else { return }
    var read = Set<HKObjectType>()
    if let h = heartType { read.insert(h) }
    if let e = energyType { read.insert(e) }
    let share: Set<HKSampleType> = [HKObjectType.workoutType()]
    health.requestAuthorization(toShare: share, read: read) { [weak self] ok, _ in
      guard ok else { return }
      DispatchQueue.main.async { self?.begin() }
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
      s.delegate = self
      b.delegate = self
      session = s
      builder = b
      let now = Date()
      s.startActivity(with: now)
      b.beginCollection(withStart: now) { _, _ in }
      running = true
      startedAt = now
      heartRate = 0
      kcal = 0
    } catch {
      running = false
    }
  }

  func end() {
    guard let s = session, let b = builder else { return }
    s.end()
    b.endCollection(withEnd: Date()) { _, _ in
      b.finishWorkout { _, _ in }
    }
    running = false
    session = nil
    builder = nil
  }

  // MARK: HKWorkoutSessionDelegate
  func workoutSession(_ workoutSession: HKWorkoutSession, didChangeTo toState: HKWorkoutSessionState, from fromState: HKWorkoutSessionState, date: Date) {}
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
        DispatchQueue.main.async { self.heartRate = bpm }
      } else if q == energyType {
        let k = stats.sumQuantity()?.doubleValue(for: HKUnit.kilocalorie()) ?? 0
        DispatchQueue.main.async { self.kcal = k }
      }
    }
  }
}

import Foundation
import WatchConnectivity

struct WExercise: Codable, Identifiable, Hashable {
  let id: String
  let name: String
  let sets: Int
  let reps: String
  let rest: Int
  let note: String?
}

struct WDay: Codable {
  let date: String
  let lang: String?
  let title: String
  let rest: Bool
  let minutes: Int
  let cardio: String?
  let exercises: [WExercise]
}

/// Today's workout, sent by the iPhone app, plus the sets ticked on the watch.
final class Store: NSObject, ObservableObject, WCSessionDelegate {
  static let shared = Store()

  @Published var day: WDay?
  @Published var done: [String: Int] = [:]

  private let dayKey = "bbh.day"
  private let doneKey = "bbh.done"

  override init() {
    super.init()
    let d = UserDefaults.standard
    if let data = d.data(forKey: dayKey), let v = try? JSONDecoder().decode(WDay.self, from: data) { day = v }
    if let v = d.dictionary(forKey: doneKey) as? [String: Int] { done = v }
    if WCSession.isSupported() {
      WCSession.default.delegate = self
      WCSession.default.activate()
    }
  }

  var isArabic: Bool { day?.lang == "ar" }

  func setsDone(_ e: WExercise) -> Int { done[e.id] ?? 0 }

  var totalSets: Int { day?.exercises.reduce(0) { $0 + $1.sets } ?? 0 }
  var totalDone: Int { day?.exercises.reduce(0) { $0 + min(setsDone($1), $1.sets) } ?? 0 }

  func tick(_ e: WExercise) {
    done[e.id] = min(setsDone(e) + 1, e.sets)
    save()
  }

  func untick(_ e: WExercise) {
    done[e.id] = max(setsDone(e) - 1, 0)
    save()
  }

  private func save() { UserDefaults.standard.set(done, forKey: doneKey) }

  private func apply(_ ctx: [String: Any]) {
    guard let text = ctx["today"] as? String, let data = text.data(using: .utf8),
          let v = try? JSONDecoder().decode(WDay.self, from: data) else { return }
    DispatchQueue.main.async {
      if self.day?.date != v.date || self.day?.title != v.title {
        self.done = [:]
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

import Foundation

// Only for scripts/watch-shots (store pictures). Never part of the app that ships.
// Fills the watch with a sample week, so the real app screens can be photographed in the simulator.
enum Shot {
  static let env = ProcessInfo.processInfo.environment
  static var page: Int { Int(env["SHOT_PAGE"] ?? "0") ?? 0 }
  static var opensSet: Bool { env["SHOT_SET"] == "1" }

  static func seed() {
    let ar = env["SHOT_LANG"] == "ar"
    let today = Store.today
    func ex(_ id: String, _ name: String, _ sets: Int, _ reps: String, _ kg: Double, _ last: Int) -> [String: Any] {
      ["id": id, "name": name, "sets": sets, "reps": reps, "rest": 90, "muscles": ["back"],
       "last": Array(repeating: ["kg": kg, "reps": last], count: sets)]
    }
    let day: [String: Any] = [
      "date": today, "lang": ar ? "ar" : "en", "dayId": "pull", "title": ar ? "ظهر وذراعان" : "Back and arms",
      "rest": false, "minutes": 60, "muscles": ["back", "arms"],
      "exercises": [
        ex("lat", "Lat pulldown", 4, "8–10", 60, 8), ex("row", "Seated cable row", 4, "8–10", 55, 9),
        ex("dbrow", "One-arm row", 3, "10–12", 27.5, 10), ex("face", "Face pull", 3, "12–15", 20, 14),
        ex("curl", "Dumbbell curl", 3, "10–12", 12.5, 11), ex("hammer", "Hammer curl", 3, "10–12", 12.5, 10),
      ],
    ]
    func meal(_ id: String, _ name: String, _ kcal: Int, _ protein: Int, _ done: Bool) -> [String: Any] {
      ["id": id, "name": name, "kcal": kcal, "protein": protein, "done": done]
    }
    let stats: [String: Any] = [
      "streak": 12, "trainedWeek": 3, "planWeek": 5, "trainedToday": false,
      "weightStart": 86, "weightNow": 80.4, "weightGoal": 78, "kcalEaten": 910, "kcalTarget": 2200,
      "waterMl": 1750, "waterGoal": 3000, "date": today, "workoutDone": false, "acks": [String](),
      "checkin": ar ? "الجمعة" : "Friday",
      "word": env["SHOT_WORD"] ?? "",
      "meals": [
        meal("b", ar ? "الفطور" : "Breakfast", 560, 38, true), meal("s", ar ? "وجبة خفيفة" : "Snack", 350, 30, true),
        meal("l", ar ? "الغداء" : "Lunch", 690, 52, false), meal("d", ar ? "العشاء" : "Dinner", 600, 45, false),
      ],
    ]
    let week: [String: Any] = ["lang": ar ? "ar" : "en", "sex": "m", "days": [day], "stats": stats]
    let sets = [1, 2].map { ["setNo": $0, "kg": 60, "reps": 9] }
    let d = UserDefaults.standard
    d.set(try? JSONSerialization.data(withJSONObject: day), forKey: "bbh.day")
    d.set(try? JSONSerialization.data(withJSONObject: week), forKey: "bbh.week")
    d.set(try? JSONSerialization.data(withJSONObject: ["lat": sets]), forKey: "bbh.log")
    d.set(today, forKey: "bbh.logDate")
    d.set(Date(), forKey: "bbh.sync")
    d.removeObject(forKey: "bbh.workout")
  }
}

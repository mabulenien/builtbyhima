import SwiftUI

@main
struct BBHWatchApp: App {
  @StateObject private var store = Store.shared
  @StateObject private var workout = WorkoutManager()

  init() {
    NoteActions.shared.start()
  }

  var body: some Scene {
    WindowGroup {
      RootView()
        .environmentObject(store)
        .environmentObject(workout)
        .tint(Color.bbhOrange)
    }
    // BBH's own design for its reminders, per kind
    WKNotificationScene(controller: WorkoutNote.self, category: "workout")
    WKNotificationScene(controller: MealNote.self, category: "meal")
    WKNotificationScene(controller: WaterNote.self, category: "water")
    WKNotificationScene(controller: RestNote.self, category: "rest")
    WKNotificationScene(controller: WordNote.self, category: "word")
    WKNotificationScene(controller: StreakNote.self, category: "streak")
    WKNotificationScene(controller: RestDayNote.self, category: "restday")
    WKNotificationScene(controller: CheckinNote.self, category: "checkin")
  }
}

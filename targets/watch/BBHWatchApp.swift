import SwiftUI

@main
struct BBHWatchApp: App {
  @StateObject private var store = Store.shared
  @StateObject private var workout = WorkoutManager()

  init() {
    NoteActions.shared.start()
    // the phone link starts at launch, also when the system wakes the app in the background
    _ = Store.shared
  }

  var body: some Scene {
    WindowGroup {
      RootView()
        .environmentObject(store)
        .environmentObject(workout)
        .tint(Color.bbhLime)
        // Western digits also on a watch set to Arabic (numbers, timers, dates)
        .environment(\.locale, Locale(identifier: "en_US"))
    }
    // woken for data from the phone (the week, a set, a live change): stay up until it is in,
    // then reload the widgets (else the watch face would wait for the app to be opened)
    .backgroundTask(.watchConnectivity) {
      await Store.shared.receivePendingFromPhone()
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

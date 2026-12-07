import SwiftUI

@main
struct BBHWatchApp: App {
  @StateObject private var store = Store.shared
  @StateObject private var workout = WorkoutManager()

  var body: some Scene {
    WindowGroup {
      RootView()
        .environmentObject(store)
        .environmentObject(workout)
        .tint(Color.bbhOrange)
    }
  }
}

import SwiftUI

@main
struct BBHWatchApp: App {
  @StateObject private var store = Store.shared
  @StateObject private var workout = WorkoutManager()

  var body: some Scene {
    WindowGroup {
      NavigationStack {
        HomeView()
      }
      .environmentObject(store)
      .environmentObject(workout)
      .tint(Color.bbhOrange)
    }
  }
}

extension Color {
  static let bbhOrange = Color(red: 252 / 255, green: 147 / 255, blue: 31 / 255)
}

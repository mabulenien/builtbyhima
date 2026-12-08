import SwiftUI
import UserNotifications
import WatchConnectivity
import WatchKit

// BBH's own look for its reminders on the watch: a coloured badge per kind, the title and text,
// and the buttons the iPhone app set (Start, +250 ml, I ate it, Next set...).

struct NoteStyle {
  let icon: String
  let color: Color
  let label: (en: String, ar: String)

  static func of(_ category: String) -> NoteStyle {
    switch category {
    case "workout": return NoteStyle(icon: "dumbbell.fill", color: .bbhOrange, label: ("WORKOUT", "التمرين"))
    case "meal": return NoteStyle(icon: "fork.knife", color: Color.bbhPeach, label: ("MEAL", "الوجبة"))
    case "water": return NoteStyle(icon: "drop.fill", color: Color.bbhCream, label: ("WATER", "الماء"))
    case "rest": return NoteStyle(icon: "timer", color: .bbhOrange, label: ("REST IS OVER", "انتهت الراحة"))
    case "streak": return NoteStyle(icon: "flame.fill", color: .bbhOrange, label: ("STREAK", "الاستمرارية"))
    case "restday": return NoteStyle(icon: "moon.zzz.fill", color: Color.bbhCream, label: ("REST DAY", "يوم راحة"))
    case "checkin": return NoteStyle(icon: "camera.fill", color: Color.bbhPeach, label: ("CHECK-IN", "المتابعة"))
    default: return NoteStyle(icon: "quote.opening", color: .bbhOrange, label: ("A WORD FROM HIMA", "كلمة من هيما"))
    }
  }
}

struct NoteView: View {
  let category: String
  let title: String
  let text: String
  let arabic: Bool

  var body: some View {
    let st = NoteStyle.of(category)
    VStack(alignment: .leading, spacing: 6) {
      HStack(spacing: 6) {
        ZStack {
          Circle().fill(st.color.opacity(0.2)).frame(width: 30, height: 30)
          Image(systemName: st.icon).font(.system(size: 14, weight: .bold)).foregroundStyle(st.color)
        }
        Text(arabic ? st.label.ar : st.label.en)
          .font(.system(size: 11, weight: .heavy, design: .rounded)).foregroundStyle(st.color)
        Spacer(minLength: 0)
        Text("bbh.").font(.system(size: 11, weight: .heavy, design: .rounded)).foregroundStyle(Color.bbhMuted)
      }
      if !title.isEmpty {
        Text(title).font(.system(.headline, design: .rounded)).foregroundStyle(Color.bbhCream).fixedSize(horizontal: false, vertical: true)
      }
      if !text.isEmpty {
        Text(text).font(.system(.footnote, design: .rounded)).foregroundStyle(Color.bbhCream.opacity(0.8)).fixedSize(horizontal: false, vertical: true)
      }
    }
    .padding(10)
    .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(st.color.opacity(0.1)))
    .environment(\.layoutDirection, arabic ? .rightToLeft : .leftToRight)
  }
}

class BBHNoteController: WKUserNotificationHostingController<NoteView> {
  var category = ""
  var noteTitle = ""
  var noteText = ""

  override var body: NoteView {
    let ar = noteTitle.unicodeScalars.contains { (0x0600...0x06FF).contains($0.value) } || noteText.unicodeScalars.contains { (0x0600...0x06FF).contains($0.value) }
    return NoteView(category: category, title: noteTitle, text: noteText, arabic: ar)
  }

  override func didReceive(_ notification: UNNotification) {
    let c = notification.request.content
    category = c.categoryIdentifier
    noteTitle = c.title
    noteText = c.body
  }
}

final class WorkoutNote: BBHNoteController {}
final class MealNote: BBHNoteController {}
final class WaterNote: BBHNoteController {}
final class RestNote: BBHNoteController {}
final class WordNote: BBHNoteController {}
final class StreakNote: BBHNoteController {}
final class RestDayNote: BBHNoteController {}
final class CheckinNote: BBHNoteController {}

/// A button pressed on a BBH reminder on the watch: pass it to the iPhone app, which does the work
/// (adds the water, marks the meal eaten) and keeps the numbers in one place.
final class NoteActions: NSObject, UNUserNotificationCenterDelegate {
  static let shared = NoteActions()

  func start() {
    UNUserNotificationCenter.current().delegate = self
  }

  func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse, withCompletionHandler done: @escaping () -> Void) {
    let req = response.notification.request
    let data = req.content.userInfo
    var body: [String: Any] = [
      "id": req.identifier,
      "action": response.actionIdentifier,
      "category": req.content.categoryIdentifier,
      "at": Date().timeIntervalSince1970 * 1000,
    ]
    if let m = data["mealId"] { body["mealId"] = "\(m)" }
    if let u = data["url"] { body["url"] = "\(u)" }
    if let json = try? JSONSerialization.data(withJSONObject: body), let s = String(data: json, encoding: .utf8),
       WCSession.isSupported(), WCSession.default.activationState == .activated {
      // only the queued transfer: it arrives once, also when the phone app is closed
      // (a second copy by message would make the phone add the water twice)
      WCSession.default.transferUserInfo(["action": s])
    }
    // "Next set" from the rest reminder: back to the workout on the watch (never on a rest day,
    // and not for a plain tap or another button: those only open the app)
    if response.actionIdentifier == "next" {
      DispatchQueue.main.async {
        let store = Store.shared
        guard let day = store.day, !day.rest, !store.isStale, !day.exercises.isEmpty else { return }
        store.beginWorkout()
      }
    }
    done()
  }

  func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification, withCompletionHandler done: @escaping (UNNotificationPresentationOptions) -> Void) {
    done([.banner, .sound])
  }
}

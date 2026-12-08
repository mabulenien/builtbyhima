import SwiftUI
import WidgetKit

// What the BBH watch app last saved for the watch face (see Store.saveForWidget).
struct BBHEntry: TimelineEntry {
  let date: Date
  let title: String
  let rest: Bool
  let done: Int
  let total: Int
  let streak: Int
  let arabic: Bool

  var progress: Double { total == 0 ? 0 : min(1, Double(done) / Double(total)) }

  static let sample = BBHEntry(date: .now, title: "Push", rest: false, done: 6, total: 18, streak: 5, arabic: false)

  static func load() -> BBHEntry {
    let d = UserDefaults(suiteName: "group.com.builtbyhima.app")
    let today: String = {
      let f = DateFormatter()
      f.calendar = Calendar(identifier: .gregorian)
      f.locale = Locale(identifier: "en_US_POSIX")
      f.dateFormat = "yyyy-MM-dd"
      return f.string(from: Date())
    }()
    let fresh = d?.string(forKey: "w.date") == today
    return BBHEntry(
      date: .now,
      title: fresh ? (d?.string(forKey: "w.title") ?? "") : "",
      rest: fresh ? (d?.bool(forKey: "w.rest") ?? false) : false,
      done: fresh ? (d?.integer(forKey: "w.done") ?? 0) : 0,
      total: fresh ? (d?.integer(forKey: "w.total") ?? 0) : 0,
      streak: d?.integer(forKey: "w.streak") ?? 0,
      arabic: d?.bool(forKey: "w.ar") ?? false
    )
  }
}

struct BBHProvider: TimelineProvider {
  func placeholder(in context: Context) -> BBHEntry { .sample }
  func getSnapshot(in context: Context, completion: @escaping (BBHEntry) -> Void) {
    completion(context.isPreview ? .sample : .load())
  }
  func getTimeline(in context: Context, completion: @escaping (Timeline<BBHEntry>) -> Void) {
    // the app reloads the widget on every set; also refresh after midnight for the new day
    let next = Calendar.current.nextDate(after: .now, matching: DateComponents(hour: 0, minute: 5), matchingPolicy: .nextTime) ?? .now.addingTimeInterval(3600)
    completion(Timeline(entries: [.load()], policy: .after(next)))
  }
}

private let orange = Color(red: 252 / 255, green: 147 / 255, blue: 31 / 255)

struct BBHWidgetView: View {
  @Environment(\.widgetFamily) var family
  let e: BBHEntry

  private func t(_ en: String, _ ar: String) -> String { e.arabic ? ar : en }

  var body: some View {
    switch family {
    case .accessoryCircular:
      Gauge(value: e.progress) {
        Image(systemName: e.rest ? "moon.zzz.fill" : "dumbbell.fill")
      } currentValueLabel: {
        if e.rest || e.total == 0 {
          Image(systemName: e.rest ? "moon.zzz.fill" : "dumbbell.fill")
        } else {
          Text("\(e.done)")
        }
      }
      .gaugeStyle(.accessoryCircularCapacity)
      .tint(orange)
      .widgetAccentable()
    case .accessoryCorner:
      Image(systemName: "flame.fill")
        .font(.title3)
        .widgetLabel { Text("\(e.streak)") }
        .widgetAccentable()
    case .accessoryInline:
      if e.rest {
        Text(t("Rest day · 🔥\(e.streak)", "يوم راحة · 🔥\(e.streak)"))
      } else if e.total > 0 {
        Text("\(e.title) \(e.done)/\(e.total) · 🔥\(e.streak)")
      } else {
        Text("bbh. · 🔥\(e.streak)")
      }
    default:
      VStack(alignment: .leading, spacing: 2) {
        HStack(spacing: 4) {
          Text("bbh.").font(.system(.headline, design: .rounded).weight(.heavy)).widgetAccentable()
          Spacer(minLength: 0)
          Image(systemName: "flame.fill").font(.caption2).foregroundStyle(orange)
          Text("\(e.streak)").font(.system(.caption, design: .rounded).weight(.bold))
        }
        if e.rest {
          Text(t("Rest day", "يوم راحة")).font(.system(.body, design: .rounded).weight(.semibold))
        } else if e.total > 0 {
          Text(e.title).font(.system(.body, design: .rounded).weight(.semibold)).lineLimit(1)
          ProgressView(value: e.progress).tint(orange)
          Text(t("\(e.done)/\(e.total) sets", "\(e.done)/\(e.total) جولات")).font(.system(.caption2, design: .rounded))
        } else {
          Text(t("Open BBH", "افتح BBH")).font(.system(.body, design: .rounded))
        }
      }
      .environment(\.layoutDirection, e.arabic ? .rightToLeft : .leftToRight)
    }
  }
}

@main
struct BBHWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "BBHWidget", provider: BBHProvider()) { e in
      BBHWidgetView(e: e).containerBackground(.fill.tertiary, for: .widget)
    }
    .configurationDisplayName("BBH")
    .description("Today's workout and your streak.")
    .supportedFamilies([.accessoryCircular, .accessoryRectangular, .accessoryInline, .accessoryCorner])
  }
}

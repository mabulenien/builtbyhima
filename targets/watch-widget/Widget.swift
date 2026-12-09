import SwiftUI
import WidgetKit

// BBH on the watch face and in the Smart Stack. Everything is read from what the
// watch app last saved in the shared app group (see Store.saveForWidget).

private let group = "group.com.builtbyhima.app"
// the logo colours: BBH orange, off-white, soft orange
private let lime = Color(red: 252 / 255, green: 147 / 255, blue: 31 / 255)
private let orange = Color(red: 252 / 255, green: 147 / 255, blue: 31 / 255)
private let blue = Color(red: 245 / 255, green: 245 / 255, blue: 240 / 255)
private let peach = Color(red: 255 / 255, green: 200 / 255, blue: 138 / 255)
private let cream = Color(red: 245 / 255, green: 245 / 255, blue: 240 / 255)
private let muted = Color.white.opacity(0.6)

struct BBHEntry: TimelineEntry {
  var date: Date = .now
  var fresh = true
  var title = ""
  var rest = false
  var done = 0
  var total = 0
  var workoutDone = false
  var exercises = 0
  var minutes = 0
  var streak = 0
  var arabic = false
  var pct = 0
  var water = 0
  var waterGoal = 0
  var meal = ""
  var mealKcal = 0
  var mealsDone = 0
  var mealsAll = 0
  var word = ""
  var restEnd: Date?
  var restTotal = 0
  var live = false
  var current = ""
  var sex = "m"
  var lit: Set<String> = []
  var back = false

  var progress: Double { total == 0 ? 0 : min(1, Double(done) / Double(total)) }
  var waterProgress: Double { waterGoal == 0 ? 0 : min(1, Double(water) / Double(waterGoal)) }
  var resting: Bool { (restEnd ?? .distantPast) > date }
  /// The countdown's range. Never "now...end" alone: the entry may be drawn after the rest is over,
  /// and a range whose start is after its end stops the widget.
  func restRange(_ end: Date) -> ClosedRange<Date> {
    let start = min(date, end)
    return start...end
  }
  func t(_ en: String, _ ar: String) -> String { arabic ? ar : en }

  static let sample = BBHEntry(title: "Push day", done: 6, total: 18, exercises: 5, minutes: 50, streak: 5, pct: 64,
                               water: 1500, waterGoal: 3000, meal: "Chicken and rice", mealKcal: 620, mealsDone: 2, mealsAll: 4,
                               word: "Show up today. Tomorrow you will thank you.", lit: ["chest", "delts", "arms"])

  static func load(at date: Date = .now) -> BBHEntry {
    let d = UserDefaults(suiteName: group)
    let today: String = {
      let f = DateFormatter()
      f.calendar = Calendar(identifier: .gregorian)
      f.locale = Locale(identifier: "en_US_POSIX")
      f.dateFormat = "yyyy-MM-dd"
      return f.string(from: date)
    }()
    var e = BBHEntry(date: date)
    e.arabic = d?.bool(forKey: "w.ar") ?? false
    e.streak = d?.integer(forKey: "w.streak") ?? 0
    e.sex = d?.string(forKey: "w.sex") ?? "m"
    // a workout running past midnight keeps its day on the watch face until it ends
    // (the watch app ends a workout by itself after 3 hours: never longer than that here)
    let liveStart = d?.integer(forKey: "w.liveStart") ?? 0
    let liveAge = date.timeIntervalSince1970 - TimeInterval(liveStart)
    let stillLive = (d?.bool(forKey: "w.live") ?? false) && liveStart > 0 && liveAge < 3.5 * 3600
    guard d?.string(forKey: "w.date") == today || stillLive else {
      // the app has not run yet today: take today from the week it saved (no sets, water or meals yet)
      return fromWeek(e, d, today)
    }
    e.title = d?.string(forKey: "w.title") ?? ""
    e.rest = d?.bool(forKey: "w.rest") ?? false
    e.done = d?.integer(forKey: "w.done") ?? 0
    e.total = d?.integer(forKey: "w.total") ?? 0
    e.workoutDone = d?.bool(forKey: "w.workoutDone") ?? false
    e.exercises = d?.integer(forKey: "w.exercises") ?? 0
    e.minutes = d?.integer(forKey: "w.minutes") ?? 0
    e.pct = d?.integer(forKey: "w.pct") ?? 0
    e.water = d?.integer(forKey: "w.water") ?? 0
    e.waterGoal = d?.integer(forKey: "w.waterGoal") ?? 0
    e.meal = d?.string(forKey: "w.meal") ?? ""
    e.mealKcal = d?.integer(forKey: "w.mealKcal") ?? 0
    e.mealsDone = d?.integer(forKey: "w.mealsDone") ?? 0
    e.mealsAll = d?.integer(forKey: "w.mealsAll") ?? 0
    e.word = d?.string(forKey: "w.word") ?? ""
    let r = d?.integer(forKey: "w.restEnd") ?? 0
    e.restEnd = r > 0 ? Date(timeIntervalSince1970: TimeInterval(r)) : nil
    e.restTotal = d?.integer(forKey: "w.restTotal") ?? 0
    e.live = d?.bool(forKey: "w.live") ?? false
    e.current = d?.string(forKey: "w.current") ?? ""
    e.lit = Set((d?.string(forKey: "w.lit") ?? "").split(separator: ",").map(String.init))
    e.back = d?.bool(forKey: "w.back") ?? false
    return e
  }

  /// Today's plan from the week the watch app saved ("w.days", keyed by date).
  private static func fromWeek(_ base: BBHEntry, _ d: UserDefaults?, _ today: String) -> BBHEntry {
    var e = base
    guard let days = d?.dictionary(forKey: "w.days"), let v = days[today] as? [String: Any] else {
      e.fresh = false
      return e
    }
    e.title = (v["title"] as? String) ?? ""
    e.rest = (v["rest"] as? Bool) ?? false
    e.total = (v["total"] as? Int) ?? 0
    e.exercises = (v["exercises"] as? Int) ?? 0
    e.minutes = (v["minutes"] as? Int) ?? 0
    let lit = (v["lit"] as? String) ?? ""
    e.lit = Set(lit.split(separator: ",").map(String.init))
    e.back = (v["back"] as? Bool) ?? false
    e.waterGoal = d?.integer(forKey: "w.waterGoal") ?? 0
    // the streak saved yesterday may have counted yesterday's sets: it is still the streak going into today
    return e
  }
}

/// An Arabic count with its noun in the right form (MSA, Western digits).
private func arCount(_ n: Int, one: String, two: String, few: String, many: String, zero: String) -> String {
  let h = n % 100
  if n == 1 { return one }
  if n == 2 { return two }
  if (3...10).contains(h) { return "\(n) \(few)" }
  if h >= 11 { return "\(n) \(many)" }
  return "\(n) \(zero)"
}

private func arSets(_ n: Int) -> String {
  arCount(n, one: "مجموعة واحدة", two: "مجموعتان", few: "مجموعات", many: "مجموعةً", zero: "مجموعة")
}

/// After "من" (of): genitive, "2 من مجموعتين"
private func arSetsOf(_ n: Int) -> String {
  arCount(n, one: "مجموعة واحدة", two: "مجموعتين", few: "مجموعات", many: "مجموعةً", zero: "مجموعة")
}

private func arExercises(_ n: Int) -> String {
  arCount(n, one: "تمرين واحد", two: "تمرينان", few: "تمارين", many: "تمرينًا", zero: "تمرين")
}

private func arStreak(_ n: Int) -> String {
  arCount(n, one: "يوم واحد متتالٍ", two: "يومان متتاليان", few: "أيام متتالية", many: "يومًا متتاليًا", zero: "يوم متتالٍ")
}

struct BBHProvider: TimelineProvider {
  func placeholder(in context: Context) -> BBHEntry { .sample }
  func getSnapshot(in context: Context, completion: @escaping (BBHEntry) -> Void) {
    completion(context.isPreview ? .sample : .load())
  }
  func getTimeline(in context: Context, completion: @escaping (Timeline<BBHEntry>) -> Void) {
    // The app reloads the widgets on every set, glass and meal. A running rest gets a
    // second entry for the moment it ends; the new day starts just after midnight.
    let now = BBHEntry.load()
    var entries = [now]
    if let end = now.restEnd, end > now.date { entries.append(.load(at: end.addingTimeInterval(1))) }
    let midnight = Calendar.current.nextDate(after: .now, matching: DateComponents(hour: 0, minute: 2), matchingPolicy: .nextTime)
      ?? .now.addingTimeInterval(3600)
    // just after midnight the next day shows by itself (from the saved week), even if nothing reloads us
    let next = BBHEntry.load(at: midnight)
    if next.date > (entries.last?.date ?? .now) { entries.append(next) }
    // a workout kept past midnight: the new day shows by itself once it can no longer be running
    let liveStart = UserDefaults(suiteName: group)?.integer(forKey: "w.liveStart") ?? 0
    if now.live && liveStart > 0 {
      let over = Date(timeIntervalSince1970: TimeInterval(liveStart) + 3.5 * 3600 + 60)
      if over > (entries.last?.date ?? .now) { entries.append(.load(at: over)) }
    }
    completion(Timeline(entries: entries, policy: .after(midnight.addingTimeInterval(60))))
  }
}

// MARK: pieces

/// The BBH figure with today's muscles lit (from the watch app's pictures).
struct Figure: View {
  let e: BBHEntry
  var color: Color = lime

  var body: some View {
    let who = e.sex == "f" ? "f" : "m"
    let side = e.back ? "back" : "front"
    let all = e.back ? ["back", "glutes", "hams", "delts", "arms", "calves"] : ["chest", "abs", "quads", "delts", "arms", "calves"]
    ZStack {
      Image("fig-\(who)-\(side)").resizable().scaledToFit().opacity(0.85)
      ForEach(all.filter { e.lit.contains($0) }, id: \.self) { p in
        color.mask(Image("fig-\(who)-\(side)-\(p)").resizable().scaledToFit())
      }
    }
    .aspectRatio(324.0 / 760.0, contentMode: .fit)
    .widgetAccentable()
  }
}

private struct Mark: View {
  var body: some View {
    HStack(spacing: 0) {
      Text("bbh").foregroundStyle(cream)
      Text(".").foregroundStyle(orange)
    }
    .font(.system(size: 13, weight: .heavy, design: .rounded))
  }
}

private struct Bar: View {
  let value: Double
  let color: Color
  var body: some View {
    GeometryReader { g in
      ZStack(alignment: .leading) {
        Capsule().fill(Color.white.opacity(0.18))
        Capsule().fill(color).frame(width: max(4, g.size.width * value))
      }
    }
    .frame(height: 5)
    .widgetAccentable()
  }
}

private func liters(_ ml: Int) -> String { String(format: "%.1f", Double(ml) / 1000) }

// MARK: 1 today (rectangular): workout, live rest, done, rest day

struct TodayCard: View {
  let e: BBHEntry

  var body: some View {
    Group {
      if !e.fresh {
        open
      } else if e.resting, let end = e.restEnd {
        restCard(end)
      } else if e.rest {
        restDay
      } else if e.workoutDone || (e.total > 0 && e.done >= e.total) {
        doneCard
      } else if e.total > 0 {
        workout
      } else {
        open
      }
    }
    .environment(\.layoutDirection, e.arabic ? .rightToLeft : .leftToRight)
  }

  private var workout: some View {
    HStack(spacing: 6) {
      VStack(alignment: .leading, spacing: 2) {
        HStack(spacing: 4) {
          Image(systemName: e.live ? "play.circle.fill" : "dumbbell.fill").foregroundStyle(lime)
          Text(e.live ? e.t("Now", "الآن") : e.t("Today", "اليوم")).foregroundStyle(muted)
        }
        .font(.system(size: 12, weight: .bold, design: .rounded))
        Text(e.live && !e.current.isEmpty ? e.current : e.title)
          .font(.system(size: 16, weight: .heavy, design: .rounded)).foregroundStyle(cream)
          .lineLimit(1).minimumScaleFactor(0.7)
        Bar(value: e.progress, color: lime)
        Text(workoutLine)
          .font(.system(size: 12, weight: .semibold, design: .rounded)).foregroundStyle(muted).lineLimit(1)
      }
      Spacer(minLength: 0)
      Figure(e: e)
    }
  }

  private var workoutLine: String {
    if e.done > 0 {
      let ar: String = "\(e.done) من " + arSetsOf(e.total)
      return e.t("\(e.done) of \(e.total) sets", ar)
    }
    let ar: String = arExercises(e.exercises) + "، \(e.minutes) د"
    return e.t(e.exercises == 1 ? "1 exercise, \(e.minutes) min" : "\(e.exercises) exercises, \(e.minutes) min", ar)
  }

  private func restCard(_ end: Date) -> some View {
    VStack(alignment: .leading, spacing: 2) {
      HStack(spacing: 4) {
        Image(systemName: "timer").foregroundStyle(orange)
        Text(e.t("Rest", "راحة")).foregroundStyle(muted)
        Spacer(minLength: 0)
        Text(e.t("\(e.done)/\(e.total)", "\(e.done)/\(e.total)")).foregroundStyle(muted)
      }
      .font(.system(size: 12, weight: .bold, design: .rounded))
      Text(timerInterval: e.restRange(end), countsDown: true)
        .font(.system(size: 26, weight: .heavy, design: .rounded).monospacedDigit()).foregroundStyle(orange)
        .environment(\.layoutDirection, .leftToRight)
      ProgressView(timerInterval: end.addingTimeInterval(-TimeInterval(max(1, e.restTotal)))...end, countsDown: true) {
        EmptyView()
      } currentValueLabel: {
        EmptyView()
      }
      .tint(orange)
      .widgetAccentable()
      if !e.current.isEmpty {
        Text(e.t("Next: \(e.current)", "التالي: \(e.current)")).font(.system(size: 11, design: .rounded)).foregroundStyle(muted).lineLimit(1)
      }
    }
  }

  private var doneCard: some View {
    HStack(spacing: 6) {
      VStack(alignment: .leading, spacing: 2) {
        HStack(spacing: 4) {
          Image(systemName: "checkmark.seal.fill").foregroundStyle(lime)
          Text(e.t("Done today", "تم اليوم")).foregroundStyle(lime)
        }
        .font(.system(size: 12, weight: .heavy, design: .rounded))
        Text(e.title).font(.system(size: 15, weight: .heavy, design: .rounded)).foregroundStyle(cream).lineLimit(1).minimumScaleFactor(0.7)
        HStack(spacing: 3) {
          Image(systemName: "flame.fill").foregroundStyle(orange)
          Text(e.t("\(e.streak) day streak", arStreak(e.streak))).foregroundStyle(cream)
        }
        .font(.system(size: 12, weight: .bold, design: .rounded))
      }
      Spacer(minLength: 0)
      Figure(e: e, color: orange)
    }
  }

  private var restDay: some View {
    VStack(alignment: .leading, spacing: 2) {
      HStack(spacing: 4) {
        Image(systemName: "moon.zzz.fill").foregroundStyle(blue)
        Text(e.t("Rest day", "يوم راحة")).foregroundStyle(cream)
      }
      .font(.system(size: 15, weight: .heavy, design: .rounded))
      Text(e.t("Muscles grow today. Walk and drink water.", "العضلات تنمو اليوم. امشِ واشرب الماء."))
        .font(.system(size: 12, design: .rounded)).foregroundStyle(muted).lineLimit(2)
      HStack(spacing: 3) {
        Image(systemName: "flame.fill").foregroundStyle(orange)
        Text("\(e.streak)").foregroundStyle(cream)
      }
      .font(.system(size: 12, weight: .bold, design: .rounded))
    }
  }

  private var open: some View {
    HStack(spacing: 6) {
      VStack(alignment: .leading, spacing: 3) {
        Mark()
        Text(e.t("Open BBH on your iPhone to load today.", "افتح BBH على الآيفون لتحميل يومك."))
          .font(.system(size: 12, design: .rounded)).foregroundStyle(muted).lineLimit(3)
      }
      Spacer(minLength: 0)
    }
  }
}

// MARK: 2 your day (rectangular): one ring for the day + the three parts

struct DayCard: View {
  let e: BBHEntry

  var body: some View {
    HStack(spacing: 8) {
      Gauge(value: Double(e.pct) / 100) {
        EmptyView()
      } currentValueLabel: {
        Text("\(e.pct)%").font(.system(size: 13, weight: .heavy, design: .rounded))
      }
      .gaugeStyle(.accessoryCircularCapacity)
      .tint(lime)
      .widgetAccentable()
      VStack(alignment: .leading, spacing: 1) {
        row("dumbbell.fill", lime, e.rest ? e.t("Rest day", "يوم راحة") : e.t("\(e.done)/\(e.total) sets", "\(e.done)/\(e.total) مجموعات"))
        row("fork.knife", peach, e.t("\(e.mealsDone)/\(e.mealsAll) meals", "\(e.mealsDone)/\(e.mealsAll) وجبات"))
        row("drop.fill", blue, e.t("\(liters(e.water))/\(liters(e.waterGoal)) L", "\(liters(e.water))/\(liters(e.waterGoal)) لتر"))
      }
      Spacer(minLength: 0)
    }
    .environment(\.layoutDirection, e.arabic ? .rightToLeft : .leftToRight)
  }

  private func row(_ icon: String, _ color: Color, _ text: String) -> some View {
    HStack(spacing: 4) {
      Image(systemName: icon).foregroundStyle(color).frame(width: 14)
      Text(text).foregroundStyle(cream).lineLimit(1).minimumScaleFactor(0.7)
    }
    .font(.system(size: 13, weight: .semibold, design: .rounded))
  }
}

// MARK: 3 Hima's word (rectangular)

struct WordCard: View {
  let e: BBHEntry

  var body: some View {
    VStack(alignment: .leading, spacing: 2) {
      HStack(spacing: 4) {
        Mark()
        Text(e.t("Hima says", "هيما يقول")).font(.system(size: 12, weight: .bold, design: .rounded)).foregroundStyle(lime)
      }
      Text(e.word.isEmpty ? e.t("Open BBH on your iPhone for today's word.", "افتح BBH على الآيفون لكلمة اليوم.") : e.word)
        .font(.system(size: 13, weight: .semibold, design: .rounded)).foregroundStyle(cream)
        .lineLimit(3).minimumScaleFactor(0.8)
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .environment(\.layoutDirection, e.arabic ? .rightToLeft : .leftToRight)
  }
}

// MARK: 4 water + next meal (rectangular)

struct FuelCard: View {
  let e: BBHEntry

  var body: some View {
    VStack(alignment: .leading, spacing: 3) {
      HStack(spacing: 4) {
        Image(systemName: "drop.fill").foregroundStyle(blue)
        Text(e.t("\(liters(e.water)) of \(liters(e.waterGoal)) L", "\(liters(e.water)) من \(liters(e.waterGoal)) لتر"))
          .foregroundStyle(cream)
      }
      .font(.system(size: 14, weight: .heavy, design: .rounded))
      Bar(value: e.waterProgress, color: blue)
      HStack(spacing: 4) {
        Image(systemName: "fork.knife").foregroundStyle(peach)
        Text(e.meal.isEmpty ? e.t("Meals done today", "أنهيت وجبات اليوم") : e.t("Next: \(e.meal)", "التالية: \(e.meal)"))
          .foregroundStyle(cream).lineLimit(1).minimumScaleFactor(0.7)
      }
      .font(.system(size: 12, weight: .semibold, design: .rounded))
    }
    .environment(\.layoutDirection, e.arabic ? .rightToLeft : .leftToRight)
  }
}

// MARK: small: circular, corner, inline

struct RingDay: View {
  let e: BBHEntry
  var body: some View {
    Gauge(value: Double(e.pct) / 100) {
      Text("bbh.")
    } currentValueLabel: {
      Text("\(e.pct)").font(.system(.body, design: .rounded).weight(.heavy))
    }
    .gaugeStyle(.accessoryCircularCapacity)
    .tint(lime)
    .widgetAccentable()
  }
}

struct RingWorkout: View {
  let e: BBHEntry
  var body: some View {
    Gauge(value: e.rest ? 1 : e.progress) {
      Image(systemName: "dumbbell.fill")
    } currentValueLabel: {
      if e.resting, let end = e.restEnd {
        Text(timerInterval: e.restRange(end), countsDown: true).font(.system(size: 12, weight: .bold, design: .rounded).monospacedDigit())
      } else if e.rest || e.total == 0 {
        Image(systemName: e.rest ? "moon.zzz.fill" : "dumbbell.fill")
      } else if e.done >= e.total {
        Image(systemName: "checkmark")
      } else {
        Text("\(e.done)").font(.system(.body, design: .rounded).weight(.heavy))
      }
    }
    .gaugeStyle(.accessoryCircularCapacity)
    .tint(e.resting ? orange : lime)
    .widgetAccentable()
  }
}

struct RingWater: View {
  let e: BBHEntry
  var body: some View {
    Gauge(value: e.waterProgress) {
      Image(systemName: "drop.fill")
    } currentValueLabel: {
      Text(liters(e.water)).font(.system(size: 14, weight: .heavy, design: .rounded))
    }
    .gaugeStyle(.accessoryCircularCapacity)
    .tint(blue)
    .widgetAccentable()
  }
}

struct RingStreak: View {
  let e: BBHEntry
  var body: some View {
    ZStack {
      AccessoryWidgetBackground()
      VStack(spacing: -2) {
        Image(systemName: "flame.fill").font(.system(size: 13)).foregroundStyle(orange)
        Text("\(e.streak)").font(.system(size: 18, weight: .heavy, design: .rounded))
      }
    }
    .widgetAccentable()
  }
}

struct InlineLine: View {
  let e: BBHEntry
  var body: some View {
    if e.resting, let end = e.restEnd {
      Text(timerInterval: e.restRange(end), countsDown: true)
    } else if e.rest {
      Text(e.t("Rest day · \(e.pct)% · 🔥\(e.streak)", "يوم راحة · \(e.pct)% · 🔥\(e.streak)"))
    } else if e.total > 0 {
      Text("\(e.title) \(e.done)/\(e.total) · 🔥\(e.streak)")
    } else {
      Text("bbh. · 🔥\(e.streak)")
    }
  }
}

// MARK: the widgets

private extension View {
  /// Also Western digits everywhere (an Arabic watch would show Arabic-Indic digits in numbers and timers).
  func bbhBackground() -> some View {
    containerBackground(.black.gradient, for: .widget)
      .environment(\.locale, Locale(identifier: "en_US"))
  }
}

/// Today's workout: the plan, the live rest, done, or rest day.
struct TodayWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "BBHWidget", provider: BBHProvider()) { e in
      TodayWidgetView(e: e).bbhBackground()
    }
    .configurationDisplayName("BBH Workout")
    .description("Today's workout, your rest timer and your streak.")
    .supportedFamilies([.accessoryRectangular, .accessoryCircular, .accessoryCorner, .accessoryInline])
  }
}

struct TodayWidgetView: View {
  @Environment(\.widgetFamily) var family
  let e: BBHEntry
  var body: some View {
    switch family {
    case .accessoryCircular: RingWorkout(e: e)
    case .accessoryCorner:
      Image(systemName: "flame.fill").font(.title3).widgetLabel { Text("\(e.streak)") }.widgetAccentable()
    case .accessoryInline: InlineLine(e: e)
    default: TodayCard(e: e)
    }
  }
}

/// Your day in one ring: workout, meals and water.
struct DayWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "BBHDay", provider: BBHProvider()) { e in
      DayWidgetView(e: e).bbhBackground()
    }
    .configurationDisplayName("BBH Your day")
    .description("How much of today is done: workout, meals and water.")
    .supportedFamilies([.accessoryRectangular, .accessoryCircular, .accessoryCorner])
  }
}

struct DayWidgetView: View {
  @Environment(\.widgetFamily) var family
  let e: BBHEntry
  var body: some View {
    switch family {
    case .accessoryCircular: RingDay(e: e)
    case .accessoryCorner:
      Text("\(e.pct)%").font(.system(.title3, design: .rounded).weight(.heavy))
        .widgetCurvesContent()
        .widgetLabel { Gauge(value: Double(e.pct) / 100) { Text("bbh") }.tint(lime) }
    default: DayCard(e: e)
    }
  }
}

/// A word from Hima, new every day.
struct WordWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "BBHWord", provider: BBHProvider()) { e in
      WordCard(e: e).bbhBackground()
    }
    .configurationDisplayName("BBH Hima says")
    .description("Today's word from Hima.")
    .supportedFamilies([.accessoryRectangular])
  }
}

/// Water and the next meal.
struct FuelWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "BBHFuel", provider: BBHProvider()) { e in
      FuelWidgetView(e: e).bbhBackground()
    }
    .configurationDisplayName("BBH Water and meals")
    .description("Your water today and your next meal.")
    .supportedFamilies([.accessoryRectangular, .accessoryCircular])
  }
}

struct FuelWidgetView: View {
  @Environment(\.widgetFamily) var family
  let e: BBHEntry
  var body: some View {
    switch family {
    case .accessoryCircular: RingWater(e: e)
    default: FuelCard(e: e)
    }
  }
}

/// Your streak.
struct StreakWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "BBHStreak", provider: BBHProvider()) { e in
      RingStreak(e: e).bbhBackground()
    }
    .configurationDisplayName("BBH Streak")
    .description("Days in a row you kept your plan.")
    .supportedFamilies([.accessoryCircular])
  }
}

@main
struct BBHWidgets: WidgetBundle {
  var body: some Widget {
    TodayWidget()
    DayWidget()
    WordWidget()
    FuelWidget()
    StreakWidget()
  }
}

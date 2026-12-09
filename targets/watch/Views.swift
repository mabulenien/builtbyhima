import SwiftUI
import WatchKit

// MARK: look

extension Color {
  static let bbhOrange = Color(red: 252 / 255, green: 147 / 255, blue: 31 / 255)
  static let bbhCream = Color(red: 245 / 255, green: 245 / 255, blue: 240 / 255)
  static let bbhCard = Color.white.opacity(0.09)
  static let bbhMuted = Color.white.opacity(0.55)
  /// The logo's colours only: BBH orange for what you do now (buttons, live, today's muscles),
  /// off-white for water and quiet things, a soft orange for meals. (The names are kept from v5.)
  static let bbhLime = Color(red: 252 / 255, green: 147 / 255, blue: 31 / 255)
  static let bbhBlue = Color(red: 245 / 255, green: 245 / 255, blue: 240 / 255)
  static let bbhPeach = Color(red: 255 / 255, green: 200 / 255, blue: 138 / 255)
}

func clock(_ s: Int) -> String {
  s >= 3600 ? String(format: "%d:%02d:%02d", s / 3600, (s % 3600) / 60, s % 60) : String(format: "%d:%02d", s / 60, s % 60)
}

/// "reps" or "sec" after the target; in Arabic the noun agrees with the number (MSA):
/// 3–10 تكرارات / ثوانٍ, 11 and up تكرارًا / ثانيةً (a range like 12–15 goes by its top number).
private func unitWord(_ e: WExercise) -> String {
  let store = Store.shared
  guard store.isArabic else { return e.isTimed ? "sec" : "reps" }
  let top = e.reps.split(whereSeparator: { !$0.isNumber }).compactMap { Int($0) }.max() ?? 0
  let h = top % 100
  if (3...10).contains(h) { return e.isTimed ? "ثوانٍ" : "تكرارات" }
  if h >= 11 { return e.isTimed ? "ثانيةً" : "تكرارًا" }
  return e.isTimed ? "ثانية" : "تكرار"
}

/// An Arabic count with its noun in the right form (MSA, Western digits):
/// 1 = singular + واحد/واحدة, 2 = dual, 3–10 = plural, 11–99 = singular accusative, 0 and 100s = singular.
func arCount(_ n: Int, one: String, two: String, few: String, many: String, zero: String) -> String {
  let h = n % 100
  if n == 1 { return one }
  if n == 2 { return two }
  if (3...10).contains(h) { return "\(n) \(few)" }
  if h >= 11 { return "\(n) \(many)" }
  return "\(n) \(zero)"
}

/// "3 مجموعات" (sets)
func arSets(_ n: Int) -> String {
  arCount(n, one: "مجموعة واحدة", two: "مجموعتان", few: "مجموعات", many: "مجموعةً", zero: "مجموعة")
}

/// After "من" (of): genitive, "2 من مجموعتين"
func arSetsOf(_ n: Int) -> String {
  arCount(n, one: "مجموعة واحدة", two: "مجموعتين", few: "مجموعات", many: "مجموعةً", zero: "مجموعة")
}

/// "3 تمارين" (exercises)
func arExercises(_ n: Int) -> String {
  arCount(n, one: "تمرين واحد", two: "تمرينان", few: "تمارين", many: "تمرينًا", zero: "تمرين")
}

/// The words under a streak number shown on its own ("5" / "أيام متتالية"): they agree with the number.
func arStreakLabel(_ n: Int) -> String {
  let h = n % 100
  if n == 2 { return "يومان متتاليان" }
  if (3...10).contains(h) { return "أيام متتالية" }
  if h >= 11 { return "يومًا متتاليًا" }
  return "يوم متتالٍ"
}

/// "3 أكواب" (glasses)
func arCups(_ n: Int) -> String {
  arCount(n, one: "كوب واحد", two: "كوبان", few: "أكواب", many: "كوبًا", zero: "كوب")
}

/// Text size for this watch: small labels are raised to stay readable, and everything follows the
/// screen size (40 mm up to 49 mm Ultra).
func fs(_ size: CGFloat) -> CGFloat {
  let w = WKInterfaceDevice.current().screenBounds.width
  let scale = min(1.12, max(0.92, w / 184))
  let base = size < 13 ? size + 2 : size
  return (base * scale).rounded()
}

func kgText(_ kg: Double) -> String {
  kg.truncatingRemainder(dividingBy: 1) == 0 ? String(Int(kg)) : String(format: "%.1f", kg)
}

extension View {
  /// Double tap (watchOS 11) presses this button.
  @ViewBuilder func doubleTapAction(_ on: Bool = true) -> some View {
    if on {
      if #available(watchOS 11.0, *) { self.handGestureShortcut(.primaryAction) } else { self }
    } else {
      self
    }
  }

  func card(_ highlight: Bool = false) -> some View {
    self
      .padding(10)
      .frame(maxWidth: .infinity, alignment: .leading)
      .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(highlight ? Color.bbhOrange.opacity(0.16) : Color.bbhCard))
      .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).strokeBorder(highlight ? Color.bbhOrange.opacity(0.9) : .clear, lineWidth: 1.5))
  }
}

struct Ring: View {
  let progress: Double
  var width: CGFloat = 6
  var color: Color = .bbhOrange

  var body: some View {
    ZStack {
      Circle().stroke(color.opacity(0.22), lineWidth: width)
      Circle()
        .trim(from: 0, to: max(0.001, min(1, progress)))
        .stroke(
          AngularGradient(colors: [color.opacity(0.75), color], center: .center),
          style: StrokeStyle(lineWidth: width, lineCap: .round)
        )
        .rotationEffect(.degrees(-90))
        .animation(.easeOut(duration: 0.5), value: progress)
    }
  }
}

struct PrimaryButton: View {
  let title: String
  var icon: String? = nil
  var doubleTap = false
  /// 44 pt; a little less on the smallest watches
  var height: CGFloat = 44
  let action: () -> Void

  var body: some View {
    Button(action: action) {
      HStack(spacing: 6) {
        if let icon { Image(systemName: icon) }
        Text(title).lineLimit(1).minimumScaleFactor(0.7)
      }
      .font(.system(.body, design: .rounded).weight(.bold))
      .foregroundStyle(.black)
      .frame(maxWidth: .infinity, minHeight: height)
      .background(Capsule().fill(Color.bbhLime))
    }
    .buttonStyle(.plain)
    .doubleTapAction(doubleTap)
  }
}

struct GhostButton: View {
  let title: String
  var icon: String? = nil
  var doubleTap = false
  let action: () -> Void

  var body: some View {
    Button(action: action) {
      HStack(spacing: 4) {
        if let icon { Image(systemName: icon) }
        Text(title).lineLimit(1).minimumScaleFactor(0.7)
      }
      .font(.system(.footnote, design: .rounded).weight(.semibold))
      .foregroundStyle(Color.bbhCream)
      .frame(maxWidth: .infinity, minHeight: 36)
      .background(Capsule().fill(Color.bbhCard))
    }
    .buttonStyle(.plain)
    .doubleTapAction(doubleTap)
  }
}

// MARK: the BBH figure

/// The user's own BBH figure (man or woman) with the muscles of the day lit up.
struct BodyFigure: View {
  let sex: String
  let back: Bool
  let lit: Set<String>
  var color: Color = .bbhLime

  private var side: String { back ? "back" : "front" }
  private var parts: [String] {
    let all = back ? ["back", "glutes", "hams", "delts", "arms", "calves"] : ["chest", "abs", "quads", "delts", "arms", "calves"]
    return all.filter { lit.contains($0) }
  }

  var body: some View {
    let who = sex == "f" ? "f" : "m"
    ZStack {
      Image("fig-\(who)-\(side)").resizable().scaledToFit()
      ForEach(parts, id: \.self) { p in
        color
          .mask(Image("fig-\(who)-\(side)-\(p)").resizable().scaledToFit())
          .shadow(color: color.opacity(0.7), radius: 3)
      }
    }
    .aspectRatio(324.0 / 760.0, contentMode: .fit)
    .accessibilityHidden(true)
  }
}

/// "5 of 6 this week" with one dash per planned day.
struct WeekDashes: View {
  @EnvironmentObject var store: Store

  var body: some View {
    let plan = max(1, store.weekPlan)
    VStack(alignment: .leading, spacing: 3) {
      Text(store.t("\(store.weekDone) of \(plan) this week", "\(store.weekDone) من \(plan) هذا الأسبوع"))
        .font(.system(size: fs(10), weight: .semibold, design: .rounded)).foregroundStyle(Color.bbhMuted)
      HStack(spacing: 3) {
        ForEach(0..<plan, id: \.self) { i in
          Capsule()
            .fill(i < store.weekDone ? Color.bbhLime : Color.white.opacity(0.16))
            .frame(width: 11, height: 3)
        }
      }
    }
  }
}

/// The screen's edge is the timer: a line around the display that runs down.
struct EdgeRing: View {
  let progress: Double
  var color: Color = .bbhLime

  var body: some View {
    ZStack {
      RoundedRectangle(cornerRadius: 38, style: .continuous).stroke(color.opacity(0.14), lineWidth: 6)
      RoundedRectangle(cornerRadius: 38, style: .continuous)
        .trim(from: 0, to: max(0.001, min(1, progress)))
        .stroke(color, style: StrokeStyle(lineWidth: 6, lineCap: .round))
        .animation(.linear(duration: 1), value: progress)
    }
    .padding(2)
    .ignoresSafeArea()
    .allowsHitTesting(false)
  }
}

// MARK: root

/// The app's language direction, set on each page's own content (never above a TabView).
struct AppDirection: ViewModifier {
  @EnvironmentObject var store: Store
  func body(content: Content) -> some View {
    content.environment(\.layoutDirection, store.isArabic ? .rightToLeft : .leftToRight)
  }
}
extension View {
  func appDirection() -> some View { modifier(AppDirection()) }
}

struct RootView: View {
  @EnvironmentObject var store: Store
  @EnvironmentObject var workout: WorkoutManager

  var body: some View {
    NavigationStack(path: $store.path) {
      DayPager()
        .navigationDestination(for: Route.self) { r in
          switch r {
          case .workout: WorkoutPager(exercise: nil)
          case .cardio: WorkoutPager(exercise: nil, cardio: true)
          case .exercise(let e): WorkoutPager(exercise: e).id(e.id)
          }
        }
    }
    // No layout direction forced here: the page scrollers (TabView) follow the watch's own
    // language, and forcing the other one above them mirrored the whole screen (text backwards)
    // when the app and the watch were set to different languages. Each page sets it inside.
    .sheet(isPresented: Binding(get: { store.summary != nil }, set: { if !$0 { store.summary = nil } })) {
      if let s = store.summary { SummaryView(summary: s).appDirection().environmentObject(store) }
    }
    .overlay {
      if intro {
        OpeningView().transition(.opacity).zIndex(1)
      }
    }
    .onAppear {
      // the opening plays once per launch, never when a workout is running
      if store.inWorkout { intro = false; return }
      DispatchQueue.main.asyncAfter(deadline: .now() + 1.4) { withAnimation(.easeOut(duration: 0.3)) { intro = false } }
    }
  }

  @State private var intro = true
}

func startTitle(_ store: Store) -> String {
  if store.inWorkout { return store.t("Continue", "متابعة") }
  if store.phoneLive { return store.t("Join", "انضم") }
  return store.t("Start", "ابدأ")
}

/// Ends the workout on the watch and shows the summary.
func finishWorkout(_ store: Store, _ workout: WorkoutManager) {
  let r = workout.end()
  store.endWorkout()
  store.summary = WSummary(seconds: r.seconds, kcal: r.kcal, avgHeart: r.avgHeart, sets: store.totalDone,
                           lifted: store.lifted, records: store.recordsToday)
}

// MARK: today (first screen)

struct TodayView: View {
  @EnvironmentObject var store: Store
  @EnvironmentObject var workout: WorkoutManager

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 10) {
        if let day = store.day {
          if store.isStale {
            Label(store.t("Open BBH on your iPhone to get today's plan.", "افتح BBH على الآيفون لتحديث تمرين اليوم."), systemImage: "arrow.triangle.2.circlepath")
              .font(.footnote).foregroundStyle(Color.bbhMuted).card()
          }
          if day.rest { restDay(day) } else { trainDay(day) }
        } else {
          empty
        }
      }
      .padding(.horizontal, 4)
    }
    .onAppear { store.refreshIfNeeded() }
  }

  private func trainDay(_ day: WDay) -> some View {
    let done = store.totalSets > 0 && store.totalDone >= store.totalSets
    return VStack(alignment: .leading, spacing: 8) {
      HStack(alignment: .top, spacing: 4) {
        VStack(alignment: .leading, spacing: 4) {
          WeekDashes()
          Spacer(minLength: 6)
          if store.phoneLive && !store.inWorkout {
            Label(store.t("Live on iPhone", "مباشر على الآيفون"), systemImage: "iphone")
              .font(.system(size: fs(10), weight: .heavy, design: .rounded)).foregroundStyle(Color.bbhLime)
          }
          Text(day.title)
            .font(.system(size: fs(24), weight: .heavy, design: .rounded)).foregroundStyle(Color.bbhCream)
            .lineLimit(3).minimumScaleFactor(0.6)
          Text(dayLine(day, done))
            .font(.system(size: fs(11), design: .rounded)).foregroundStyle(Color.bbhMuted)
        }
        Spacer(minLength: 0)
        BodyFigure(sex: store.sex, back: store.figureBack, lit: store.litMuscles, color: done ? .bbhOrange : .bbhLime)
          .frame(height: 112)
      }
      if done {
        Label(store.t("Done for today", "أنهيت تمرين اليوم"), systemImage: "checkmark.seal.fill")
          .font(.system(.footnote, design: .rounded).weight(.bold)).foregroundStyle(Color.bbhLime)
          .frame(maxWidth: .infinity, minHeight: 40)
          .background(Capsule().fill(Color.bbhLime.opacity(0.14)))
      } else {
        PrimaryButton(title: workout.starting ? "…" : startTitle(store), icon: store.phoneLive && !store.inWorkout ? "iphone" : "play.fill", doubleTap: true) {
          if !workout.running { workout.start() }
          store.beginWorkout()
        }
      }
      // only where it helps: not once today's workout is done
      if workout.denied && !done && !day.rest {
        Text(store.t("To track heart rate, allow BBH in Settings > Health on your watch, or in the Health app on your iPhone.",
                     "لقياس النبض، اسمح لـ BBH من الإعدادات > الصحة على ساعتك، أو من تطبيق الصحة على الآيفون."))
          .font(.system(size: fs(11))).foregroundStyle(Color.bbhMuted)
      }
    }
  }

  private func dayLine(_ day: WDay, _ done: Bool) -> String {
    let kg = kgText(store.lifted)
    if done {
      let ar: String = arSets(store.totalDone) + " · " + kg + " كجم"
      return store.t("\(store.totalDone) sets · \(kg) kg", ar)
    }
    let n = day.exercises.count
    let ar: String = arExercises(n) + "، \(day.minutes) د"
    return store.t(n == 1 ? "1 exercise, \(day.minutes) min" : "\(n) exercises, \(day.minutes) min", ar)
  }

  private func restDay(_ day: WDay) -> some View {
    // tomorrow's muscles in blue: they are resting for it
    let tomorrow = store.week.first { $0.date > day.date && !$0.rest }
    let lit = tomorrow.map { t in t.muscles.map { Set($0) } ?? musclesFrom(t.title) } ?? []
    let back = lit.intersection(["back", "glutes", "hams"]).count > lit.intersection(["chest", "abs", "quads"]).count
    return VStack(alignment: .leading, spacing: 8) {
      HStack(alignment: .top, spacing: 4) {
        VStack(alignment: .leading, spacing: 4) {
          WeekDashes()
          Spacer(minLength: 6)
          Text(store.t("Rest day", "يوم راحة"))
            .font(.system(size: fs(24), weight: .heavy, design: .rounded)).foregroundStyle(Color.bbhCream)
            .lineLimit(2).minimumScaleFactor(0.6)
          Text(restLine(day, tomorrow))
            .font(.system(size: fs(11), design: .rounded)).foregroundStyle(Color.bbhMuted).lineLimit(4)
        }
        Spacer(minLength: 0)
        BodyFigure(sex: store.sex, back: back, lit: lit, color: .bbhBlue).frame(height: 112)
      }
      if day.cardio != nil {
        GhostButton(title: workout.running ? store.t("Walking…", "مشي…") : store.t("Start walk", "ابدأ المشي"), icon: "figure.walk") {
          if workout.running {
            _ = workout.end()
          } else {
            workout.start(walk: true)
          }
        }
      }
    }
  }

  private func restLine(_ day: WDay, _ tomorrow: WDay?) -> String {
    var parts: [String] = []
    if let c = day.cardio, !c.isEmpty { parts.append(c) }
    if let t = tomorrow { parts.append(store.t("Next: \(t.title).", "التالي: \(t.title).")) }
    if parts.isEmpty { return store.t("Muscles grow while you rest.", "تنمو العضلات وقت الراحة.") }
    return parts.joined(separator: " ")
  }

  private var empty: some View {
    VStack(spacing: 8) {
      ZStack {
        Circle().fill(Color.bbhLime.opacity(0.14)).frame(width: 54, height: 54)
        Image(systemName: "iphone.gen3").font(.title2).foregroundStyle(Color.bbhLime)
      }
      Text(store.t("Open BBH on your iPhone", "افتح BBH على الآيفون")).font(.system(.headline, design: .rounded)).multilineTextAlignment(.center)
      Text(store.t("Your workout for today will appear here.", "تمرين اليوم سيظهر هنا."))
        .font(.footnote).foregroundStyle(Color.bbhMuted).multilineTextAlignment(.center)
    }
    .frame(maxWidth: .infinity)
    .padding(.top, 8)
  }
}

struct StatsGrid: View {
  @EnvironmentObject var store: Store
  let st: WStats

  var body: some View {
    LazyVGrid(columns: [GridItem(.flexible(), spacing: 6), GridItem(.flexible(), spacing: 6)], spacing: 6) {
      tile(icon: "flame.fill", value: "\(st.streak)", label: store.t("day streak", arStreakLabel(st.streak)), progress: nil)
      if st.weightNow > 0 { tile(icon: "scalemass.fill", value: kgText(st.weightNow), label: weightLabel, progress: weightProgress) }
      if st.kcalTarget > 0 {
        tile(icon: "fork.knife", value: "\(st.kcalEaten)", label: store.t("of \(st.kcalTarget) kcal", "من \(st.kcalTarget) سعرة"),
             progress: Double(st.kcalEaten) / Double(st.kcalTarget))
      }
      if st.waterGoal > 0 {
        let goal = String(format: "%.1f", Double(st.waterGoal) / 1000)
        tile(icon: "drop.fill", value: String(format: "%.1f", Double(st.waterMl) / 1000), label: store.t("of \(goal) L water", "من \(goal) لتر ماء"),
             progress: Double(st.waterMl) / Double(st.waterGoal))
      }
    }
  }

  private var weightLabel: String {
    guard st.weightGoal > 0 else { return store.t("kg now", "كجم الآن") }
    let left = abs(st.weightGoal - st.weightNow)
    return left < 0.05 ? store.t("goal reached", "وصلت للهدف") : store.t("\(kgText(left)) kg to goal", "\(kgText(left)) كجم للهدف")
  }

  private var weightProgress: Double? {
    guard st.weightGoal > 0, st.weightStart > 0, abs(st.weightGoal - st.weightStart) > 0.05 else { return nil }
    return max(0, min(1, (st.weightNow - st.weightStart) / (st.weightGoal - st.weightStart)))
  }

  private func tile(icon: String, value: String, label: String, progress: Double?) -> some View {
    VStack(alignment: .leading, spacing: 3) {
      HStack {
        Image(systemName: icon).font(.system(size: fs(11))).foregroundStyle(Color.bbhLime)
        Spacer(minLength: 0)
        if let p = progress { Ring(progress: p, width: 2.5, color: .bbhLime).frame(width: 14, height: 14) }
      }
      Text(value).font(.system(.body, design: .rounded).weight(.bold).monospacedDigit()).foregroundStyle(Color.bbhCream)
        .lineLimit(1).minimumScaleFactor(0.7)
      Text(label).font(.system(size: fs(9.5))).foregroundStyle(Color.bbhMuted).lineLimit(2).minimumScaleFactor(0.8)
    }
    .padding(8)
    .frame(maxWidth: .infinity, minHeight: 72, alignment: .topLeading)
    .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(Color.bbhCard))
  }
}

// MARK: during the workout: swipe Controls | Set | Body | Plan

struct WorkoutPager: View {
  @EnvironmentObject var store: Store
  @EnvironmentObject var workout: WorkoutManager
  /// nil = no exercise picked yet: start on the plan
  let exercise: WExercise?
  var cardio = false
  @State private var page = 1

  var body: some View {
    TabView(selection: $page) {
      ControlsPage().appDirection().tag(0)
      Group {
        if cardio { CardioView() } else if let e = exercise { MainPage(exercise: e) } else { PlanPage() }
      }
      .appDirection()
      .tag(1)
      BodyPage().appDirection().tag(2)
      if exercise != nil || cardio { PlanPage().appDirection().tag(3) }
    }
    .tabViewStyle(.page)
    .navigationBarBackButtonHidden(store.inWorkout)
    .toolbar(store.inWorkout ? .hidden : .visible, for: .navigationBar)
    .onAppear { if let e = exercise { store.opened(e) } }
  }
}

/// The middle page: a set, how hard it was, the rest, or a record.
struct MainPage: View {
  @EnvironmentObject var store: Store
  let exercise: WExercise

  var body: some View {
    ZStack {
      if let r = store.record {
        RecordView(record: r)
      } else if let e = store.effortFor {
        EffortView(exercise: e)
      } else if store.restEnd != nil {
        RestView(exercise: exercise)
      } else if store.setsDone(exercise) >= exercise.sets {
        DoneView(exercise: exercise)
      } else {
        SetView(exercise: exercise)
      }
    }
    .animation(.easeOut(duration: 0.25), value: store.restEnd != nil)
    .animation(.easeOut(duration: 0.25), value: store.effortFor != nil)
  }
}

struct SetView: View {
  @EnvironmentObject var store: Store
  @EnvironmentObject var workout: WorkoutManager
  let exercise: WExercise
  @State private var crown: Double = 0
  @State private var swapping = false
  /// 40/41 mm and smaller: tighter, so the Done button always fits
  private var small: Bool { WKInterfaceDevice.current().screenBounds.height < 230 }
  /// 40 mm and smaller: tighter still (smaller weight, a shorter ladder and button)
  private var tiny: Bool { WKInterfaceDevice.current().screenBounds.height < 205 }

  var body: some View {
    let done = store.setsDone(exercise)
    VStack(alignment: .leading, spacing: tiny ? 1 : (small ? 2 : 4)) {
      HStack(alignment: .firstTextBaseline, spacing: 4) {
        Text(store.displayName(exercise))
          .font(.system(.footnote, design: .rounded).weight(.bold)).foregroundStyle(Color.bbhCream).lineLimit(1).minimumScaleFactor(0.7)
        Spacer(minLength: 0)
        if !(exercise.alts ?? []).isEmpty {
          Button { swapping = true } label: {
            Image(systemName: "arrow.left.arrow.right").font(.system(size: fs(11), weight: .bold)).foregroundStyle(Color.bbhLime)
              .frame(width: 26, height: 22)
          }
          .buttonStyle(.plain)
          .accessibilityLabel(store.t("Swap exercise", "تبديل التمرين"))
        }
      }
      HStack(spacing: 3) {
        ForEach(0..<exercise.sets, id: \.self) { i in
          Capsule().fill(dotColor(i, done)).frame(width: dotWidth, height: 3)
        }
        Text(store.t("Set \(done + 1) of \(exercise.sets)", "المجموعة \(done + 1) من \(exercise.sets)"))
          .font(.system(size: fs(10), weight: .semibold, design: .rounded)).foregroundStyle(Color.bbhMuted).padding(.leading, 4)
          .lineLimit(1).minimumScaleFactor(0.6)
      }
      if !small, let note = exercise.note, !note.isEmpty {
        Text(store.t("Hima: ", "هيما: ") + note).font(.system(size: fs(10), design: .rounded)).foregroundStyle(Color.bbhMuted).lineLimit(1)
      }
      Spacer(minLength: 0)
      if exercise.isBodyweight || exercise.isTimed { bodyweight } else { weighted }
      Spacer(minLength: 0)
      PrimaryButton(title: store.t("Done", "تم"), icon: "checkmark", doubleTap: true, height: tiny ? 36 : 44) {
        if !exercise.isBodyweight && !exercise.isTimed { store.kgPick[exercise.id] = crown }
        store.tick(exercise)
        if store.inWorkout && !workout.running && !workout.denied { workout.start() }
      }
    }
    .padding(.horizontal, 6)
    .onAppear { crown = exercise.isBodyweight || exercise.isTimed ? Double(store.reps(exercise)) : store.kg(exercise) }
    .sheet(isPresented: $swapping) { SwapView(exercise: exercise).appDirection().environmentObject(store) }
  }

  /// Dots get narrower with many sets or a small screen, so the "Set 2 of 6" text keeps its room.
  private var dotWidth: CGFloat {
    if exercise.sets > 5 { return small ? 6 : 8 }
    return small ? 9 : 12
  }

  private func dotColor(_ i: Int, _ done: Int) -> Color {
    if i < done { return Color.bbhLime }
    if i == done { return Color.bbhCream.opacity(0.7) }
    return Color.white.opacity(0.18)
  }

  /// Big weight on the crown, a small ladder of the weights around it, reps under it.
  private var weighted: some View {
    HStack(alignment: .center, spacing: 4) {
      VStack(alignment: .leading, spacing: 0) {
        HStack(alignment: .lastTextBaseline, spacing: 2) {
          Text(kgText(crown))
            .font(.system(size: fs(weightSize), weight: .heavy, design: .rounded).monospacedDigit()).foregroundStyle(Color.bbhCream)
            .lineLimit(1).minimumScaleFactor(0.6)
            .contentTransition(.numericText())
          Text(store.t("kg", "كجم")).font(.system(size: fs(11), weight: .semibold, design: .rounded)).foregroundStyle(Color.bbhMuted)
        }
        .focusable(true)
        .digitalCrownRotation($crown, from: 0, through: 400, by: 2.5, sensitivity: .low, isContinuous: false, isHapticFeedbackEnabled: true)
        .onChange(of: crown) { _, v in if abs(v - store.kg(exercise)) > 0.01 { store.kgPick[exercise.id] = v } }
        HStack(spacing: tiny ? 4 : 6) {
          step("minus") { store.repsPick[exercise.id] = max(1, store.reps(exercise) - 1) }
          VStack(spacing: -3) {
            Text("\(store.reps(exercise))").font(.system(size: fs(tiny ? 15 : 18), weight: .bold, design: .rounded).monospacedDigit()).foregroundStyle(Color.bbhCream)
            Text(store.t("reps", "تكرار")).font(.system(size: fs(8), design: .rounded)).foregroundStyle(Color.bbhMuted)
          }
          step("plus") { store.repsPick[exercise.id] = min(99, store.reps(exercise) + 1) }
        }
      }
      Spacer(minLength: 0)
      VStack(alignment: .trailing, spacing: 1) {
        ForEach(ladder, id: \.self) { d in
          if crown + d >= 0 {
            Text(kgText(crown + d)).font(.system(size: fs(10), weight: .semibold, design: .rounded).monospacedDigit())
              .foregroundStyle(Color.white.opacity(abs(d) > 3 ? 0.25 : 0.5))
          }
          if d == 2.5 { Capsule().fill(Color.bbhLime).frame(width: 16, height: 3).padding(.vertical, 2) }
        }
        if let l = store.lastTime(exercise), l.kg > 0 {
          Text(store.t("Last time", "آخر مرة")).font(.system(size: fs(8.5), design: .rounded)).foregroundStyle(Color.bbhMuted).padding(.top, tiny ? 1 : 4)
          Text("\(kgText(l.kg)) × \(l.reps)").font(.system(size: fs(10), weight: .bold, design: .rounded).monospacedDigit()).foregroundStyle(Color.bbhCream)
        }
      }
    }
  }

  /// Bodyweight or a hold: the crown sets the reps (or seconds).
  private var bodyweight: some View {
    VStack(alignment: .leading, spacing: 0) {
      HStack(alignment: .lastTextBaseline, spacing: 4) {
        Text("\(Int(crown))")
          .font(.system(size: fs(weightSize), weight: .heavy, design: .rounded).monospacedDigit()).foregroundStyle(Color.bbhCream)
          .contentTransition(.numericText())
        Text(unitWord(exercise)).font(.system(size: fs(11), weight: .semibold, design: .rounded)).foregroundStyle(Color.bbhMuted)
      }
      .focusable(true)
      .digitalCrownRotation($crown, from: 1, through: 300, by: 1, sensitivity: .low, isContinuous: false, isHapticFeedbackEnabled: true)
      .onChange(of: crown) { _, v in store.repsPick[exercise.id] = Int(v) }
      Text(store.t("Target \(exercise.reps)", "الهدف \(exercise.reps)")).font(.system(size: fs(10), design: .rounded)).foregroundStyle(Color.bbhMuted)
    }
  }

  /// the big number: smaller on small watches
  private var weightSize: CGFloat { tiny ? 32 : (small ? 38 : 46) }

  /// the weights around the picked one (only the nearest on the smallest watches)
  private var ladder: [Double] { tiny ? [2.5, -2.5] : [5.0, 2.5, -2.5, -5.0] }

  private func step(_ icon: String, _ action: @escaping () -> Void) -> some View {
    let side: CGFloat = tiny ? 20 : 24
    return Button(action: action) {
      Image(systemName: icon).font(.system(size: fs(10), weight: .heavy)).foregroundStyle(Color.bbhCream)
        .frame(width: side, height: side).background(Circle().fill(Color.bbhCard))
    }
    .buttonStyle(.plain)
  }
}

/// "How many more could you do?" after a set. Feeds next time's weight.
struct EffortView: View {
  @EnvironmentObject var store: Store
  let exercise: WExercise
  /// 40/41 mm and smaller: smaller buttons, and it scrolls, so Skip is never cut off
  private var small: Bool { WKInterfaceDevice.current().screenBounds.height < 230 }

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: small ? 4 : 6) {
        Text(store.t("How many more could you do?", "كم تكرارًا كان بإمكانك أن تضيف؟"))
          .font(.system(.footnote, design: .rounded).weight(.bold)).foregroundStyle(Color.bbhCream).lineLimit(2).minimumScaleFactor(0.8)
        Text(store.t("3+ adds 2.5 kg to your next set", "3+ تضيف 2.5 كجم لمجموعتك القادمة"))
          .font(.system(size: fs(9.5), design: .rounded)).foregroundStyle(Color.bbhMuted).lineLimit(1).minimumScaleFactor(0.7)
        LazyVGrid(columns: [GridItem(.flexible(), spacing: 6), GridItem(.flexible(), spacing: 6)], spacing: small ? 4 : 6) {
          ForEach(0..<4, id: \.self) { n in
            effortButton(n)
          }
        }
        Button(store.t("Skip", "تخطَّ")) { store.effortFor = nil }
          .font(.system(size: fs(11), design: .rounded)).foregroundStyle(Color.bbhMuted).buttonStyle(.plain)
          .frame(maxWidth: .infinity, minHeight: 28)
      }
      .padding(.horizontal, 6)
    }
  }

  private func effortButton(_ n: Int) -> some View {
    let label = n == 3 ? "3+" : "\(n)"
    let fg: Color = n == 1 ? Color.black : Color.bbhCream
    let bg: Color = n == 1 ? Color.bbhLime : Color.bbhCard
    return Button { store.setEffort(exercise, n) } label: {
      Text(verbatim: label)
        .font(.system(size: fs(small ? 20 : 26), weight: .heavy, design: .rounded))
        .foregroundStyle(fg)
        .frame(maxWidth: .infinity, minHeight: small ? 34 : 44)
        .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(bg))
    }
    .buttonStyle(.plain)
  }
}

/// Rest: the screen edge runs down, heart rate drops, and the next set is shown.
struct RestView: View {
  @EnvironmentObject var store: Store
  @EnvironmentObject var workout: WorkoutManager
  let exercise: WExercise

  var body: some View {
    TimelineView(.periodic(from: .now, by: 1)) { _ in
      let left = store.restLeft
      ZStack {
        EdgeRing(progress: store.restTotal == 0 ? 0 : Double(left) / Double(store.restTotal))
        VStack(spacing: 2) {
          Text(store.t("Rest", "راحة")).font(.system(size: fs(12), weight: .bold, design: .rounded)).foregroundStyle(Color.bbhLime)
          Text(clock(left))
            .font(.system(size: fs(52), weight: .heavy, design: .rounded).monospacedDigit()).foregroundStyle(Color.bbhCream)
            .contentTransition(.numericText(countsDown: true))
          if workout.heartRate > 0 {
            HStack(spacing: 3) {
              Image(systemName: "heart.fill").font(.system(size: fs(9))).foregroundStyle(Color.bbhOrange)
              Text(store.restStartHR > 0 ? "\(Int(store.restStartHR)) → \(Int(workout.heartRate))" : "\(Int(workout.heartRate))")
                .font(.system(size: fs(11), weight: .semibold, design: .rounded).monospacedDigit()).foregroundStyle(Color.bbhCream)
            }
            .environment(\.layoutDirection, .leftToRight)
          }
          Spacer(minLength: 4)
          Text(store.t("Next up", "التالي")).font(.system(size: fs(9.5), design: .rounded)).foregroundStyle(Color.bbhMuted)
          Text(nextLine).font(.system(size: fs(11), weight: .semibold, design: .rounded).monospacedDigit()).foregroundStyle(Color.bbhCream).lineLimit(1).minimumScaleFactor(0.7)
          HStack(spacing: 6) {
            GhostButton(title: store.t("+15 s", "+15 ث")) { store.addRest(15) }
            GhostButton(title: store.t("Skip", "تخطَّ"), doubleTap: true) { store.stopRest() }
          }
          .padding(.top, 2)
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 4)
      }
    }
  }

  private var nextLine: String {
    let n = store.setsDone(exercise) + 1
    if n > exercise.sets, let nx = store.next(after: exercise) { return store.displayName(nx) }
    let w = kgText(store.kg(exercise))
    let reps = store.reps(exercise)
    let en = exercise.isBodyweight ? "" : "\(w) kg × "
    let ar = exercise.isBodyweight ? "" : "\(w) كجم × "
    return store.t("Set \(n), \(en)\(reps)", "المجموعة \(n)، \(ar)\(reps)")
  }
}

struct DoneView: View {
  @EnvironmentObject var store: Store
  @EnvironmentObject var workout: WorkoutManager
  let exercise: WExercise

  var body: some View {
    VStack(spacing: 8) {
      ZStack {
        Circle().fill(Color.bbhLime.opacity(0.16)).frame(width: 52, height: 52)
        Image(systemName: "checkmark").font(.system(size: fs(24), weight: .heavy)).foregroundStyle(Color.bbhLime)
      }
      Text(store.displayName(exercise)).font(.system(.headline, design: .rounded)).foregroundStyle(Color.bbhCream).multilineTextAlignment(.center).lineLimit(2)
      if let n = store.next(after: exercise) {
        PrimaryButton(title: store.t("Next: \(store.displayName(n))", "التالي: \(store.displayName(n))"), icon: "arrow.right", doubleTap: true) {
          store.path = [.workout, .exercise(n)]
          store.opened(n)
        }
      } else if let c = store.day?.cardio, !c.isEmpty {
        PrimaryButton(title: store.t("Next: cardio", "التالي: الكارديو"), icon: "figure.walk", doubleTap: true) {
          store.startCardio()
          workout.beginCardio()
          store.path = [.workout, .cardio]
        }
      } else {
        PrimaryButton(title: store.t("Finish workout", "إنهاء التمرين"), icon: "flag.checkered", doubleTap: true) { finishWorkout(store, workout) }
      }
      Button(store.t("Undo last set", "تراجع عن آخر مجموعة")) { store.untick(exercise) }
        .font(.system(size: fs(11), design: .rounded)).foregroundStyle(Color.bbhMuted).buttonStyle(.plain)
    }
    .padding(.horizontal, 6)
  }
}

/// A set that beat last time: orange edge, confetti, two taps.
struct RecordView: View {
  @EnvironmentObject var store: Store
  let record: WRecord
  private let bits: [(CGFloat, CGFloat, Double, Bool)] = RecordView.makeBits()

  private static func makeBits() -> [(CGFloat, CGFloat, Double, Bool)] {
    var out: [(CGFloat, CGFloat, Double, Bool)] = []
    for i in 0..<18 {
      let x: CGFloat = CGFloat((i * 37) % 100) / 100
      let y: CGFloat = CGFloat((i * 53) % 28) / 100
      let angle: Double = Double((i * 41) % 90) - 45
      out.append((x, y, angle, i % 3 == 0))
    }
    return out
  }

  var body: some View {
    GeometryReader { g in
      ZStack {
        EdgeRing(progress: 1, color: .bbhOrange)
        ForEach(0..<bits.count, id: \.self) { i in
          let b = bits[i]
          let px: CGFloat = g.size.width * (0.08 + b.0 * 0.84)
          let py: CGFloat = g.size.height * (0.06 + b.1)
          Capsule().fill(b.3 ? Color.bbhLime : Color.bbhOrange)
            .frame(width: 3, height: 8)
            .rotationEffect(.degrees(b.2))
            .position(x: px, y: py)
        }
        VStack(spacing: 2) {
          Spacer(minLength: 0)
          Text(store.t("New record", "رقم قياسي جديد")).font(.system(size: fs(12), weight: .bold, design: .rounded)).foregroundStyle(Color.bbhOrange)
          Text(store.t("\(kgText(record.kg)) kg × \(record.reps)", "\(kgText(record.kg)) كجم × \(record.reps)"))
            .font(.system(size: fs(34), weight: .heavy, design: .rounded).monospacedDigit()).foregroundStyle(Color.bbhCream)
            .lineLimit(1).minimumScaleFactor(0.5)
            .environment(\.layoutDirection, .leftToRight)
          Text(record.name).font(.system(size: fs(12), weight: .semibold, design: .rounded)).foregroundStyle(Color.bbhCream).lineLimit(1)
          Text(record.more > 0
               ? store.t("\(kgText(record.more)) kg more than last time", "\(kgText(record.more)) كجم أكثر من المرة السابقة")
               : store.t("More reps than last time", "تكرارات أكثر من المرة السابقة"))
            .font(.system(size: fs(10), design: .rounded)).foregroundStyle(Color.bbhMuted)
          Spacer(minLength: 0)
        }
        .padding(.horizontal, 10)
      }
    }
    .contentShape(Rectangle())
    .onTapGesture { store.record = nil }
    .task {
      try? await Task.sleep(nanoseconds: 2_600_000_000)
      if store.record == record { store.record = nil }
    }
  }
}

/// Live heart rate, zone, calories and time.
struct BodyPage: View {
  @EnvironmentObject var store: Store
  @EnvironmentObject var workout: WorkoutManager

  private let zoneColors: [Color] = [.gray, .bbhCream, .bbhPeach, .bbhOrange, .bbhOrange, .bbhOrange]

  var body: some View {
    let z = workout.zone
    VStack(alignment: .leading, spacing: 4) {
      HStack(spacing: 4) {
        Image(systemName: "heart.fill").font(.system(size: fs(10))).foregroundStyle(Color.bbhOrange)
        Text(zoneName(z)).font(.system(size: fs(11), weight: .semibold, design: .rounded)).foregroundStyle(Color.bbhCream)
      }
      HStack(alignment: .lastTextBaseline, spacing: 3) {
        Text(workout.heartRate > 0 ? "\(Int(workout.heartRate))" : "--")
          .font(.system(size: fs(50), weight: .heavy, design: .rounded).monospacedDigit()).foregroundStyle(Color.bbhCream)
        Text("bpm").font(.system(size: fs(11), weight: .semibold, design: .rounded)).foregroundStyle(Color.bbhOrange)
      }
      .environment(\.layoutDirection, .leftToRight)
      HeartGraph(samples: workout.hrSamples).frame(height: 26)
      HStack(spacing: 3) {
        ForEach(1...5, id: \.self) { i in
          Capsule().fill(zoneColors[i].opacity(i == z ? 1 : 0.35)).frame(height: i == z ? 5 : 3)
        }
      }
      HStack(spacing: 6) {
        tile("\(Int(workout.kcal))", store.t("kcal", "سعرة"))
        TimelineView(.periodic(from: .now, by: 1)) { _ in
          tile(clock(workout.elapsed), store.t("time", "الوقت"))
        }
      }
    }
    .padding(.horizontal, 6)
  }

  private func zoneName(_ z: Int) -> String {
    switch z {
    case 1: return store.t("Zone 1, easy", "المنطقة 1، سهل")
    case 2: return store.t("Zone 2, light", "المنطقة 2، خفيف")
    case 3: return store.t("Zone 3, steady", "المنطقة 3، ثابت")
    case 4: return store.t("Zone 4, hard", "المنطقة 4، صعب")
    case 5: return store.t("Zone 5, max", "المنطقة 5، أقصى")
    default: return store.t("Heart rate", "نبض القلب")
    }
  }

  private func tile(_ value: String, _ label: String) -> some View {
    VStack(alignment: .leading, spacing: 0) {
      Text(value).font(.system(size: fs(18), weight: .heavy, design: .rounded).monospacedDigit()).foregroundStyle(Color.bbhCream)
        .lineLimit(1).minimumScaleFactor(0.7)
      Text(label).font(.system(size: fs(9), design: .rounded)).foregroundStyle(Color.bbhMuted)
    }
    .padding(.horizontal, 8).padding(.vertical, 5)
    .frame(maxWidth: .infinity, alignment: .leading)
    .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(Color.bbhCard))
  }
}

struct HeartGraph: View {
  let samples: [Double]

  var body: some View {
    GeometryReader { g in
      let pts = samples.suffix(60)
      if pts.count > 1, let lo = pts.min(), let hi = pts.max() {
        let span = max(10, hi - lo)
        Path { p in
          for (i, v) in pts.enumerated() {
            let x = g.size.width * CGFloat(i) / CGFloat(pts.count - 1)
            let y = g.size.height * (1 - CGFloat((v - lo) / span))
            if i == 0 { p.move(to: CGPoint(x: x, y: y)) } else { p.addLine(to: CGPoint(x: x, y: y)) }
          }
        }
        .stroke(Color.bbhOrange, style: StrokeStyle(lineWidth: 2, lineCap: .round, lineJoin: .round))
        .environment(\.layoutDirection, .leftToRight)
      } else {
        Capsule().fill(Color.white.opacity(0.1)).frame(height: 2).frame(maxHeight: .infinity)
      }
    }
  }
}

/// Today's exercises: tap one to go to it.
struct PlanPage: View {
  @EnvironmentObject var store: Store

  var body: some View {
    ScrollView {
      VStack(spacing: 5) {
        ForEach(Array((store.day?.exercises ?? []).enumerated()), id: \.element.id) { i, e in
          row(i + 1, e)
        }
        if let c = store.day?.cardio, !c.isEmpty {
          Button {
            if store.cardioStart == nil { store.startCardio() }
            store.path = [.workout, .cardio]
          } label: {
            Label(c, systemImage: "figure.walk").font(.system(size: fs(11), design: .rounded))
              .foregroundStyle(store.cardioStart != nil ? Color.bbhLime : Color.bbhMuted).card()
          }
          .buttonStyle(.plain)
        }
      }
      .padding(.horizontal, 4)
    }
  }

  private func row(_ n: Int, _ e: WExercise) -> some View {
    let done = store.setsDone(e)
    let finished = done >= e.sets
    let current: Bool = {
      if case .exercise(let open)? = store.path.last { return open.id == e.id }
      return false
    }()
    return Button {
      if !store.inWorkout { store.inWorkout = true }
      store.path = [.workout, .exercise(e)]
      store.opened(e)
    } label: {
      HStack(spacing: 7) {
        ZStack {
          Circle().fill(finished ? Color.bbhLime.opacity(0.2) : (current ? Color.black.opacity(0.2) : Color.white.opacity(0.1)))
          if finished {
            Image(systemName: "checkmark").font(.system(size: fs(10), weight: .heavy)).foregroundStyle(Color.bbhLime)
          } else {
            Text("\(n)").font(.system(size: fs(10), weight: .bold, design: .rounded)).foregroundStyle(current ? Color.black : Color.bbhCream)
          }
        }
        .frame(width: 20, height: 20)
        Text(store.displayName(e)).font(.system(size: fs(12.5), weight: .semibold, design: .rounded))
          .foregroundStyle(current ? Color.black : Color.bbhCream).lineLimit(1)
        Spacer(minLength: 0)
        Text(finished || current
             ? store.t("\(done) of \(e.sets)", "\(done) من \(e.sets)")
             : store.t(e.sets == 1 ? "1 set" : "\(e.sets) sets", arSets(e.sets)))
          .font(.system(size: fs(9.5), design: .rounded).monospacedDigit()).foregroundStyle(current ? Color.black.opacity(0.7) : Color.bbhMuted)
      }
      .padding(.horizontal, 8).padding(.vertical, 8)
      .background(Capsule().fill(current ? Color.bbhLime : Color.bbhCard))
    }
    .buttonStyle(.plain)
  }
}

/// Pause, end, water lock, music.
struct ControlsPage: View {
  @EnvironmentObject var store: Store
  @EnvironmentObject var workout: WorkoutManager
  @State private var confirmEnd = false
  @State private var music = false

  var body: some View {
    LazyVGrid(columns: [GridItem(.flexible(), spacing: 6), GridItem(.flexible(), spacing: 6)], spacing: 6) {
      tile(workout.paused ? "play.fill" : "pause.fill", workout.paused ? store.t("Resume", "استئناف") : store.t("Pause", "إيقاف مؤقت"), .bbhCream, Color.bbhCard) {
        workout.togglePause()
      }
      tile("xmark", store.t("End", "إنهاء"), Color(red: 1, green: 0.45, blue: 0.45), Color(red: 0.4, green: 0.08, blue: 0.08)) { confirmEnd = true }
      tile("drop.fill", store.t("Water lock", "قفل الماء"), .bbhCream, Color.bbhCard) {
        WKInterfaceDevice.current().enableWaterLock()
      }
      tile("music.note", store.t("Music", "الموسيقى"), .bbhCream, Color.bbhCard) { music = true }
    }
    .padding(.horizontal, 6)
    .confirmationDialog(store.t("Finish workout?", "إنهاء التمرين؟"), isPresented: $confirmEnd) {
      Button(store.t("Finish and save", "إنهاء وحفظ")) { finishWorkout(store, workout) }
      Button(store.t("Keep going", "أكمل"), role: .cancel) {}
    }
    .sheet(isPresented: $music) { NowPlayingView() }
  }

  private func tile(_ icon: String, _ label: String, _ fg: Color, _ bg: Color, _ action: @escaping () -> Void) -> some View {
    Button(action: action) {
      VStack(spacing: 5) {
        Image(systemName: icon).font(.system(size: fs(18), weight: .bold)).foregroundStyle(fg)
        Text(label).font(.system(size: fs(10), weight: .semibold, design: .rounded)).foregroundStyle(fg).lineLimit(1).minimumScaleFactor(0.7)
      }
      .frame(maxWidth: .infinity, minHeight: 62)
      .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(bg))
    }
    .buttonStyle(.plain)
  }
}

/// Machine busy: the same muscles, picked by Hima.
struct SwapView: View {
  @EnvironmentObject var store: Store
  @Environment(\.dismiss) private var dismiss
  let exercise: WExercise

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 5) {
        Label(store.t("Machine busy?", "الجهاز مشغول؟"), systemImage: "arrow.left.arrow.right")
          .font(.system(.footnote, design: .rounded).weight(.bold)).foregroundStyle(Color.bbhCream)
        Text(store.t("Same muscles, picked by Hima", "نفس العضلات، اختارها هيما"))
          .font(.system(size: fs(10), design: .rounded)).foregroundStyle(Color.bbhMuted)
        if store.swaps[exercise.id] != nil {
          option(exercise.name) { store.swap(exercise, to: nil) }
        }
        ForEach(exercise.alts ?? [], id: \.self) { a in
          if store.swaps[exercise.id] != a { option(a.name) { store.swap(exercise, to: a) } }
        }
      }
      .padding(.horizontal, 4)
    }
  }

  private func option(_ name: String, _ action: @escaping () -> Void) -> some View {
    Button {
      action()
      dismiss()
    } label: {
      HStack {
        Text(name).font(.system(size: fs(12.5), weight: .semibold, design: .rounded)).foregroundStyle(Color.bbhCream).lineLimit(1)
        Spacer(minLength: 0)
        Image(systemName: "arrow.left.arrow.right").font(.system(size: fs(9), weight: .bold)).foregroundStyle(Color.bbhMuted)
      }
      .padding(.horizontal, 10).padding(.vertical, 9)
      .background(Capsule().fill(Color.bbhCard))
    }
    .buttonStyle(.plain)
  }
}

// MARK: after the workout

struct SummaryView: View {
  @EnvironmentObject var store: Store
  let summary: WSummary

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 8) {
        HStack(alignment: .top, spacing: 4) {
          VStack(alignment: .leading, spacing: 6) {
            Text(store.t("\(store.day?.title ?? "Workout") is done", "انتهى \(store.day?.title ?? "التمرين")"))
              .font(.system(size: fs(18), weight: .heavy, design: .rounded)).foregroundStyle(Color.bbhCream)
              .lineLimit(2).minimumScaleFactor(0.6)
            LazyVGrid(columns: [GridItem(.flexible(), spacing: 4), GridItem(.flexible(), spacing: 4)], alignment: .leading, spacing: 6) {
              stat(liftedText, store.t("kg lifted", "كجم مرفوعة"), .bbhCream)
              stat("\(summary.seconds / 60)", store.t("min", "دقيقة"), .bbhCream)
              stat("\(summary.records)", store.t("records", "أرقام قياسية"), summary.records > 0 ? .bbhOrange : .bbhCream)
              stat(summary.avgHeart > 0 ? "\(summary.avgHeart)" : "--", store.t("avg bpm", "متوسط النبض"), .bbhCream)
            }
          }
          Spacer(minLength: 0)
          BodyFigure(sex: store.sex, back: store.figureBack, lit: store.litMuscles).frame(height: 104)
        }
        Text(store.t("Saved to Apple Health and your BBH app.", "حُفظ في Apple Health وفي تطبيق BBH."))
          .font(.system(size: fs(10))).foregroundStyle(Color.bbhMuted)
        PrimaryButton(title: store.t("Finish", "إنهاء"), doubleTap: true) {
          store.summary = nil
          store.path = []
        }
      }
      .padding(.horizontal, 4)
    }
  }

  private var liftedText: String {
    let f = NumberFormatter()
    f.numberStyle = .decimal
    f.locale = Locale(identifier: "en_US")
    f.maximumFractionDigits = 0
    return f.string(from: NSNumber(value: summary.lifted)) ?? "\(Int(summary.lifted))"
  }

  private func stat(_ value: String, _ label: String, _ color: Color) -> some View {
    VStack(alignment: .leading, spacing: 0) {
      Text(value).font(.system(size: fs(19), weight: .heavy, design: .rounded).monospacedDigit()).foregroundStyle(color)
        .lineLimit(1).minimumScaleFactor(0.6)
      Text(label).font(.system(size: fs(8.5), design: .rounded)).foregroundStyle(Color.bbhMuted).lineLimit(1).minimumScaleFactor(0.7)
    }
  }
}

/// The cardio at the end of the workout: what Hima set, the time, the heart rate, then Finish.
struct CardioView: View {
  @EnvironmentObject var store: Store
  @EnvironmentObject var workout: WorkoutManager

  var body: some View {
    TimelineView(.periodic(from: .now, by: 1)) { _ in
      let secs = store.cardioStart.map { Int(Date().timeIntervalSince($0)) } ?? 0
      let goal = cardioMinutes * 60
      ZStack {
        if goal > 0 { EdgeRing(progress: min(1, Double(secs) / Double(goal))) }
        VStack(spacing: 3) {
          Label(store.t("Cardio", "الكارديو"), systemImage: "figure.walk")
            .font(.system(size: fs(12), weight: .bold, design: .rounded)).foregroundStyle(Color.bbhLime)
          Text(clock(secs))
            .font(.system(size: fs(46), weight: .heavy, design: .rounded).monospacedDigit()).foregroundStyle(Color.bbhCream)
          if workout.heartRate > 0 {
            Label("\(Int(workout.heartRate))", systemImage: "heart.fill")
              .font(.system(size: fs(11), weight: .semibold, design: .rounded).monospacedDigit()).foregroundStyle(Color.bbhOrange)
          }
          Text(store.day?.cardio ?? "").font(.system(size: fs(10), design: .rounded)).foregroundStyle(Color.bbhMuted)
            .multilineTextAlignment(.center).lineLimit(2)
          PrimaryButton(title: store.t("Finish workout", "إنهاء التمرين"), icon: "flag.checkered", doubleTap: true) {
            finishWorkout(store, workout)
          }
          .padding(.top, 2)
        }
        .padding(.horizontal, 12)
      }
    }
  }

  /// "Walk 30 minutes" -> 30 (0 when no number)
  private var cardioMinutes: Int {
    let text = store.day?.cardio ?? ""
    return text.split(whereSeparator: { !$0.isNumber }).compactMap { Int($0) }.first { $0 >= 5 && $0 <= 120 } ?? 0
  }
}

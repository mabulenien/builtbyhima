import SwiftUI
import WatchKit

// MARK: look

extension Color {
  static let bbhOrange = Color(red: 252 / 255, green: 147 / 255, blue: 31 / 255)
  static let bbhCream = Color(red: 242 / 255, green: 239 / 255, blue: 233 / 255)
  static let bbhCard = Color.white.opacity(0.09)
  static let bbhMuted = Color.white.opacity(0.55)
}

private func clock(_ s: Int) -> String {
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

private func kgText(_ kg: Double) -> String {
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
  let action: () -> Void

  var body: some View {
    Button(action: action) {
      HStack(spacing: 6) {
        if let icon { Image(systemName: icon) }
        Text(title).lineLimit(1).minimumScaleFactor(0.7)
      }
      .font(.system(.body, design: .rounded).weight(.bold))
      .foregroundStyle(.black)
      .frame(maxWidth: .infinity, minHeight: 44)
      .background(Capsule().fill(Color.bbhOrange))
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

// MARK: root

struct RootView: View {
  @EnvironmentObject var store: Store

  var body: some View {
    NavigationStack(path: $store.path) {
      DashboardView()
        .navigationDestination(for: Route.self) { r in
          switch r {
          case .workout: HomeView()
          case .exercise(let e): ExerciseView(exercise: e).id(e.id)
          }
        }
    }
    .environment(\.layoutDirection, store.isArabic ? .rightToLeft : .leftToRight)
    .sheet(isPresented: Binding(get: { store.summary != nil }, set: { if !$0 { store.summary = nil } })) {
      if let s = store.summary { SummaryView(summary: s).environmentObject(store) }
    }
  }
}

// MARK: today

struct HomeView: View {
  @EnvironmentObject var store: Store
  @EnvironmentObject var workout: WorkoutManager
  @State private var confirmEnd = false

  var body: some View {
    ScrollView {
      VStack(spacing: 8) {
        if let day = store.day {
          if store.isStale {
            Label(store.t("Open BBH on your iPhone to get today's plan.", "افتح BBH على الآيفون لتحديث تمرين اليوم."), systemImage: "arrow.triangle.2.circlepath")
              .font(.footnote).foregroundStyle(Color.bbhMuted).card()
          }
          header(day)
          if day.rest {
            restDay(day)
          } else {
            if store.restEnd != nil { RestBanner() }
            if workout.running { LiveStats() } else { startButton }
            if workout.denied {
              Text(store.t("Allow Health for BBH in the Watch app on your iPhone to track heart rate.", "اسمح لـ BBH بالوصول إلى Health من تطبيق Watch على الآيفون لقياس النبض."))
                .font(.footnote).foregroundStyle(Color.bbhMuted)
            }
            ForEach(Array(day.exercises.enumerated()), id: \.element.id) { i, e in
              ExerciseRow(index: i + 1, exercise: e, isNext: store.nextUp == e && store.totalDone > 0)
            }
            if let c = day.cardio { cardio(c) }
            if workout.running {
              GhostButton(title: store.t("Finish workout", "إنهاء التمرين"), icon: "flag.checkered") { confirmEnd = true }
                .padding(.top, 4)
            }
          }
        } else {
          empty
        }
      }
      .padding(.horizontal, 2)
    }
    .navigationTitle {
      Text("bbh").font(.system(.headline, design: .rounded).weight(.heavy)) + Text(".").font(.system(.headline, design: .rounded).weight(.heavy)).foregroundColor(.bbhOrange)
    }
    .onAppear { store.refreshIfNeeded() }
    .confirmationDialog(store.t("Finish workout?", "إنهاء التمرين؟"), isPresented: $confirmEnd) {
      Button(store.t("Finish and save", "إنهاء وحفظ")) { finish() }
      Button(store.t("Keep going", "أكمل"), role: .cancel) {}
    }
  }

  private func finish() {
    let r = workout.end()
    store.endWorkout()
    store.summary = WSummary(seconds: r.seconds, kcal: r.kcal, avgHeart: r.avgHeart, sets: store.totalDone)
  }

  private func header(_ day: WDay) -> some View {
    HStack(spacing: 10) {
      if !day.rest {
        ZStack {
          Ring(progress: store.progress, width: 6)
          VStack(spacing: -2) {
            Text("\(store.totalDone)").font(.system(.headline, design: .rounded).weight(.bold).monospacedDigit())
            Text("/\(store.totalSets)").font(.system(size: 10, weight: .semibold, design: .rounded)).foregroundStyle(Color.bbhMuted)
          }
        }
        .frame(width: 50, height: 50)
      }
      VStack(alignment: .leading, spacing: 2) {
        Text(store.t("TODAY", "اليوم")).font(.system(size: 10, weight: .bold, design: .rounded)).foregroundStyle(Color.bbhOrange)
        Text(day.title).font(.system(.headline, design: .rounded)).foregroundStyle(Color.bbhCream).lineLimit(2).minimumScaleFactor(0.8)
        if !day.rest {
          Text(store.t("\(day.exercises.count) exercises · ~\(day.minutes) min", "\(day.exercises.count) تمارين · ~\(day.minutes) د"))
            .font(.system(size: 11, design: .rounded)).foregroundStyle(Color.bbhMuted)
        }
      }
      Spacer(minLength: 0)
    }
    .padding(.vertical, 2)
  }

  private var startButton: some View {
    Group {
      if store.totalSets > 0 && store.totalDone >= store.totalSets {
        Label(store.t("All sets done. Great work!", "أنهيت كل الجولات. أحسنت!"), systemImage: "checkmark.seal.fill")
          .font(.system(.footnote, design: .rounded).weight(.semibold)).foregroundStyle(Color.bbhOrange).card(true)
      } else {
        PrimaryButton(title: workout.starting ? "…" : startTitle(store), icon: store.phoneLive ? "iphone" : "play.fill", doubleTap: true) {
          if !workout.running { workout.start() }
          store.beginWorkout()
        }
      }
    }
  }

  private func restDay(_ day: WDay) -> some View {
    VStack(spacing: 8) {
      VStack(alignment: .leading, spacing: 4) {
        Image(systemName: "moon.zzz.fill").font(.title3).foregroundStyle(Color.bbhOrange)
        Text(store.t("Rest day", "يوم راحة")).font(.system(.headline, design: .rounded)).foregroundStyle(Color.bbhCream)
        Text(store.t("Muscles grow while you recover. Sleep well and hit your protein.", "تنمو العضلات وقت الراحة. نَم جيدًا واحرص على البروتين."))
          .font(.footnote).foregroundStyle(Color.bbhMuted)
      }
      .card()
      if let c = day.cardio { cardio(c) }
    }
  }

  private func cardio(_ c: String) -> some View {
    HStack(alignment: .top, spacing: 8) {
      Image(systemName: "figure.walk").foregroundStyle(Color.bbhOrange)
      VStack(alignment: .leading, spacing: 2) {
        Text(store.t("Cardio", "الكارديو")).font(.system(.footnote, design: .rounded).weight(.bold)).foregroundStyle(Color.bbhCream)
        Text(c).font(.system(size: 12)).foregroundStyle(Color.bbhMuted)
      }
    }
    .card()
  }

  private var empty: some View {
    VStack(spacing: 8) {
      ZStack {
        Circle().fill(Color.bbhOrange.opacity(0.16)).frame(width: 54, height: 54)
        Image(systemName: "iphone.gen3").font(.title2).foregroundStyle(Color.bbhOrange)
      }
      Text(store.t("Open BBH on your iPhone", "افتح BBH على الآيفون")).font(.system(.headline, design: .rounded)).multilineTextAlignment(.center)
      Text(store.t("Your workout for today will appear here.", "تمرين اليوم سيظهر هنا."))
        .font(.footnote).foregroundStyle(Color.bbhMuted).multilineTextAlignment(.center)
    }
    .padding(.top, 8)
  }
}

struct ExerciseRow: View {
  @EnvironmentObject var store: Store
  let index: Int
  let exercise: WExercise
  let isNext: Bool

  var body: some View {
    let done = store.setsDone(exercise)
    let finished = done >= exercise.sets
    Button {
      if !store.inWorkout { store.inWorkout = true }
      store.path = [.workout, .exercise(exercise)]
    } label: {
      HStack(spacing: 9) {
        ZStack {
          Ring(progress: Double(done) / Double(max(1, exercise.sets)), width: 3.5)
          if finished {
            Image(systemName: "checkmark").font(.system(size: 13, weight: .heavy)).foregroundStyle(Color.bbhOrange)
          } else {
            Text("\(index)").font(.system(size: 13, weight: .bold, design: .rounded)).foregroundStyle(Color.bbhCream)
          }
        }
        .frame(width: 30, height: 30)
        VStack(alignment: .leading, spacing: 1) {
          if isNext {
            Text(store.t("NEXT", "التالي")).font(.system(size: 9, weight: .heavy, design: .rounded)).foregroundStyle(Color.bbhOrange)
          }
          Text(exercise.name)
            .font(.system(.footnote, design: .rounded).weight(.semibold))
            .foregroundStyle(finished ? Color.bbhMuted : Color.bbhCream)
            .lineLimit(2)
          Text(subtitle).font(.system(size: 11, design: .rounded).monospacedDigit()).foregroundStyle(Color.bbhMuted)
        }
        Spacer(minLength: 0)
      }
      .card(isNext)
    }
    .buttonStyle(.plain)
  }

  private var subtitle: String {
    let base = "\(exercise.sets) × \(exercise.reps)"
    let kg = store.kg(exercise)
    return exercise.isBodyweight || kg <= 0 ? base : "\(base) · \(kgText(kg)) kg"
  }
}

struct LiveStats: View {
  @EnvironmentObject var workout: WorkoutManager

  var body: some View {
    HStack(spacing: 0) {
      stat(icon: "heart.fill", color: .red, value: workout.heartRate > 0 ? "\(Int(workout.heartRate))" : "--")
      Divider().frame(height: 24)
      stat(icon: "flame.fill", color: .bbhOrange, value: "\(Int(workout.kcal))")
      Divider().frame(height: 24)
      VStack(spacing: 1) {
        Image(systemName: "timer").font(.system(size: 11)).foregroundStyle(Color.bbhMuted)
        if let s = workout.startedAt {
          Text(s, style: .timer).font(.system(.footnote, design: .rounded).weight(.semibold).monospacedDigit()).foregroundStyle(Color.bbhCream)
        }
      }
      .frame(maxWidth: .infinity)
    }
    .padding(.vertical, 8)
    .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(Color.bbhCard))
  }

  private func stat(icon: String, color: Color, value: String) -> some View {
    VStack(spacing: 1) {
      Image(systemName: icon).font(.system(size: 11)).foregroundStyle(color)
      Text(value).font(.system(.footnote, design: .rounded).weight(.semibold).monospacedDigit()).foregroundStyle(Color.bbhCream)
    }
    .frame(maxWidth: .infinity)
  }
}

struct RestBanner: View {
  @EnvironmentObject var store: Store

  var body: some View {
    TimelineView(.periodic(from: .now, by: 1)) { _ in
      let left = store.restLeft
      HStack(spacing: 8) {
        Ring(progress: store.restTotal == 0 ? 0 : Double(left) / Double(store.restTotal), width: 3.5)
          .frame(width: 24, height: 24)
        Text(store.t("Rest", "راحة")).font(.system(.footnote, design: .rounded).weight(.semibold)).foregroundStyle(Color.bbhCream)
        Spacer(minLength: 0)
        Text(clock(left)).font(.system(.body, design: .rounded).weight(.bold).monospacedDigit()).foregroundStyle(Color.bbhOrange)
      }
      .card(true)
    }
  }
}

// MARK: one exercise

struct ExerciseView: View {
  @EnvironmentObject var store: Store
  @EnvironmentObject var workout: WorkoutManager
  @Environment(\.dismiss) private var dismiss
  let exercise: WExercise

  @State private var crownKg: Double = 0

  var body: some View {
    ScrollView {
      VStack(spacing: 8) {
        if store.restEnd != nil {
          restView
        } else if store.setsDone(exercise) >= exercise.sets {
          doneView
        } else {
          setView
        }
        if let note = exercise.note, !note.isEmpty {
          HStack(alignment: .top, spacing: 6) {
            Image(systemName: "lightbulb.fill").font(.system(size: 11)).foregroundStyle(Color.bbhOrange)
            Text(note).font(.system(size: 12)).foregroundStyle(Color.bbhMuted)
          }
          .card()
        }
      }
      .padding(.horizontal, 2)
    }
    .navigationTitle(store.t("Set \(min(store.setsDone(exercise) + 1, exercise.sets))/\(exercise.sets)", "جولة \(min(store.setsDone(exercise) + 1, exercise.sets))/\(exercise.sets)"))
    .onAppear {
      crownKg = store.kg(exercise)
      store.opened(exercise)
    }
    .onChange(of: crownKg) { _, v in
      if abs(v - store.kg(exercise)) > 0.01 { store.kgPick[exercise.id] = v }
    }
  }

  private var dots: some View {
    let done = store.setsDone(exercise)
    return HStack(spacing: 4) {
      ForEach(0..<exercise.sets, id: \.self) { i in
        Capsule()
          .fill(i < done ? Color.bbhOrange : (i == done ? Color.bbhCream.opacity(0.6) : Color.white.opacity(0.18)))
          .frame(height: 5)
      }
    }
  }

  private var setView: some View {
    let done = store.setsDone(exercise)
    return VStack(spacing: 8) {
      ClipView(clip: exercise.clip)
      Text(exercise.name)
        .font(.system(.headline, design: .rounded)).foregroundStyle(Color.bbhCream)
        .multilineTextAlignment(.center).lineLimit(3).minimumScaleFactor(0.8)
      dots
      if exercise.isBodyweight {
        Text("\(exercise.reps)").font(.system(size: 34, weight: .bold, design: .rounded).monospacedDigit()).foregroundColor(.bbhCream)
          + Text(" " + unitWord(exercise)).font(.system(.footnote, design: .rounded)).foregroundColor(.bbhMuted)
      } else {
        weightPicker
        Text("× \(exercise.reps) " + unitWord(exercise)).font(.system(.footnote, design: .rounded)).foregroundStyle(Color.bbhMuted)
      }
      if let l = store.lastTime(exercise), l.kg > 0 || l.reps > 0, !exercise.isBodyweight {
        Text(store.t("Last time \(kgText(l.kg)) kg × \(l.reps)", "آخر مرة \(kgText(l.kg)) كجم × \(l.reps)"))
          .font(.system(size: 11, design: .rounded)).foregroundStyle(Color.bbhMuted)
      }
      PrimaryButton(title: store.t("Set \(done + 1) done", "أنهيت الجولة \(done + 1)"), icon: "checkmark", doubleTap: true) {
        if crownKg > 0 { store.kgPick[exercise.id] = crownKg }
        store.tick(exercise)
        if !workout.running && !workout.denied { workout.start() }
      }
      if done > 0 {
        Button(store.t("Undo last set", "تراجع عن آخر جولة")) { store.untick(exercise) }
          .font(.system(size: 12, design: .rounded)).foregroundStyle(Color.bbhMuted).buttonStyle(.plain)
      }
      if workout.running && workout.heartRate > 0 {
        Label("\(Int(workout.heartRate))", systemImage: "heart.fill")
          .font(.system(size: 12, design: .rounded).monospacedDigit()).foregroundStyle(.red)
      }
    }
  }

  private var weightPicker: some View {
    HStack(spacing: 6) {
      Button { crownKg = max(0, crownKg - 2.5) } label: {
        Image(systemName: "minus").font(.system(size: 13, weight: .bold)).frame(width: 30, height: 30).background(Circle().fill(Color.bbhCard))
      }
      .buttonStyle(.plain)
      VStack(spacing: -4) {
        Text(kgText(crownKg)).font(.system(size: 34, weight: .bold, design: .rounded).monospacedDigit()).foregroundStyle(Color.bbhCream)
          .contentTransition(.numericText())
        Text("kg").font(.system(size: 11, weight: .semibold, design: .rounded)).foregroundStyle(Color.bbhOrange)
      }
      .frame(minWidth: 70)
      .focusable(true)
      .digitalCrownRotation($crownKg, from: 0, through: 400, by: 2.5, sensitivity: .low, isContinuous: false, isHapticFeedbackEnabled: true)
      Button { crownKg = min(400, crownKg + 2.5) } label: {
        Image(systemName: "plus").font(.system(size: 13, weight: .bold)).frame(width: 30, height: 30).background(Circle().fill(Color.bbhCard))
      }
      .buttonStyle(.plain)
    }
    .foregroundStyle(Color.bbhCream)
  }

  private var restView: some View {
    TimelineView(.periodic(from: .now, by: 1)) { _ in
      let left = store.restLeft
      VStack(spacing: 8) {
        ZStack {
          Ring(progress: store.restTotal == 0 ? 0 : Double(left) / Double(store.restTotal), width: 9)
          VStack(spacing: 0) {
            Text(store.t("REST", "راحة")).font(.system(size: 10, weight: .heavy, design: .rounded)).foregroundStyle(Color.bbhOrange)
            Text(clock(left)).font(.system(size: 34, weight: .bold, design: .rounded).monospacedDigit()).foregroundStyle(Color.bbhCream)
          }
        }
        .frame(width: 112, height: 112)
        Text(store.t("Next: set \(store.setsDone(exercise) + 1) of \(exercise.sets)", "التالي: جولة \(store.setsDone(exercise) + 1) من \(exercise.sets)"))
          .font(.system(size: 12, design: .rounded)).foregroundStyle(Color.bbhMuted)
        HStack(spacing: 6) {
          GhostButton(title: "+30s") { store.addRest(30) }
          GhostButton(title: store.t("Skip", "تخطّي"), icon: "forward.fill", doubleTap: true) { store.stopRest() }
        }
      }
    }
  }

  private var doneView: some View {
    VStack(spacing: 8) {
      ZStack {
        Circle().fill(Color.bbhOrange.opacity(0.18)).frame(width: 60, height: 60)
        Image(systemName: "checkmark").font(.system(size: 26, weight: .heavy)).foregroundStyle(Color.bbhOrange)
      }
      Text(exercise.name).font(.system(.headline, design: .rounded)).foregroundStyle(Color.bbhCream).multilineTextAlignment(.center).lineLimit(2)
      Text(store.t("All \(exercise.sets) sets done", "أنهيت جميع الجولات (\(exercise.sets))")).font(.footnote).foregroundStyle(Color.bbhMuted)
      if let n = store.next(after: exercise) {
        PrimaryButton(title: store.t("Next: \(n.name)", "التالي: \(n.name)"), icon: "arrow.right", doubleTap: true) {
          store.path = [.workout, .exercise(n)]
          store.opened(n)
        }
      } else {
        PrimaryButton(title: store.t("Back to today", "العودة إلى التمرين"), icon: "list.bullet", doubleTap: true) { dismiss() }
      }
      Button(store.t("Undo last set", "تراجع عن آخر جولة")) { store.untick(exercise) }
        .font(.system(size: 12, design: .rounded)).foregroundStyle(Color.bbhMuted).buttonStyle(.plain)
    }
  }
}

// MARK: after the workout

struct SummaryView: View {
  @EnvironmentObject var store: Store
  let summary: WSummary

  var body: some View {
    ScrollView {
      VStack(spacing: 10) {
        ZStack {
          Ring(progress: store.progress, width: 7)
          Image(systemName: "trophy.fill").font(.system(size: 24)).foregroundStyle(Color.bbhOrange)
        }
        .frame(width: 70, height: 70)
        Text(store.t("Workout saved", "تم حفظ التمرين")).font(.system(.headline, design: .rounded)).foregroundStyle(Color.bbhCream)
        LazyVGrid(columns: [GridItem(.flexible(), spacing: 6), GridItem(.flexible(), spacing: 6)], spacing: 6) {
          tile(store.t("Time", "الوقت"), clock(summary.seconds), "timer")
          tile(store.t("Sets", "الجولات"), "\(summary.sets)/\(store.totalSets)", "checkmark.circle")
          tile(store.t("Calories", "سعرات"), "\(summary.kcal)", "flame.fill")
          tile(store.t("Avg heart", "متوسط النبض"), summary.avgHeart > 0 ? "\(summary.avgHeart)" : "--", "heart.fill")
        }
        Text(store.t("Saved to Apple Health and your BBH app.", "حُفظ في Apple Health وفي تطبيق BBH."))
          .font(.system(size: 11)).foregroundStyle(Color.bbhMuted).multilineTextAlignment(.center)
        PrimaryButton(title: store.t("Done", "تم")) {
          store.summary = nil
          store.path = []
        }
      }
    }
  }

  private func tile(_ label: String, _ value: String, _ icon: String) -> some View {
    VStack(alignment: .leading, spacing: 2) {
      Image(systemName: icon).font(.system(size: 11)).foregroundStyle(Color.bbhOrange)
      Text(value).font(.system(.body, design: .rounded).weight(.bold).monospacedDigit()).foregroundStyle(Color.bbhCream)
      Text(label).font(.system(size: 10)).foregroundStyle(Color.bbhMuted)
    }
    .padding(8)
    .frame(maxWidth: .infinity, alignment: .leading)
    .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(Color.bbhCard))
  }
}

// MARK: first screen: progress dashboard

func startTitle(_ store: Store) -> String {
  if store.inWorkout { return store.t("Continue workout", "متابعة التمرين") }
  if store.phoneLive { return store.t("Join workout", "انضم إلى التمرين") }
  return store.t("Start workout", "ابدأ التمرين")
}

struct DashboardView: View {
  @EnvironmentObject var store: Store
  @EnvironmentObject var workout: WorkoutManager

  var body: some View {
    ScrollView {
      VStack(spacing: 8) {
        if let day = store.day {
          if store.isStale {
            Label(store.t("Open BBH on your iPhone to get today's plan.", "افتح BBH على الآيفون لتحديث تمرين اليوم."), systemImage: "arrow.triangle.2.circlepath")
              .font(.footnote).foregroundStyle(Color.bbhMuted).card()
          }
          todayCard(day)
        } else {
          VStack(spacing: 6) {
            Image(systemName: "iphone.gen3").font(.title2).foregroundStyle(Color.bbhOrange)
            Text(store.t("Open BBH on your iPhone", "افتح BBH على الآيفون")).font(.system(.headline, design: .rounded)).multilineTextAlignment(.center)
            Text(store.t("Your workout and progress will appear here.", "سيظهر هنا تمرينك وتقدّمك."))
              .font(.footnote).foregroundStyle(Color.bbhMuted).multilineTextAlignment(.center)
          }
          .padding(.top, 6)
        }
        if let st = store.stats { stats(st) }
      }
      .padding(.horizontal, 2)
    }
    .navigationTitle {
      Text("bbh").font(.system(.headline, design: .rounded).weight(.heavy)) + Text(".").font(.system(.headline, design: .rounded).weight(.heavy)).foregroundColor(.bbhOrange)
    }
    .onAppear { store.refreshIfNeeded() }
  }

  private func todayCard(_ day: WDay) -> some View {
    VStack(alignment: .leading, spacing: 8) {
      Button { store.path = [.workout] } label: {
        HStack(spacing: 10) {
          if !day.rest {
            ZStack {
              Ring(progress: store.progress, width: 5)
              Text("\(Int((store.progress * 100).rounded()))%").font(.system(size: 11, weight: .bold, design: .rounded).monospacedDigit())
            }
            .frame(width: 40, height: 40)
          } else {
            Image(systemName: "moon.zzz.fill").font(.title3).foregroundStyle(Color.bbhOrange).frame(width: 40)
          }
          VStack(alignment: .leading, spacing: 1) {
            HStack(spacing: 4) {
              Text(store.t("TODAY", "اليوم")).font(.system(size: 10, weight: .bold, design: .rounded)).foregroundStyle(Color.bbhOrange)
              if store.phoneLive {
                Label(store.t("LIVE", "مباشر"), systemImage: "iphone").font(.system(size: 9, weight: .heavy, design: .rounded)).foregroundStyle(.green)
              }
            }
            Text(day.rest ? store.t("Rest day", "يوم راحة") : day.title)
              .font(.system(.footnote, design: .rounded).weight(.semibold)).foregroundStyle(Color.bbhCream).lineLimit(2)
            if !day.rest {
              Text(store.t("\(store.totalDone)/\(store.totalSets) sets · ~\(day.minutes) min", "\(store.totalDone)/\(store.totalSets) جولات · ~\(day.minutes) د"))
                .font(.system(size: 11, design: .rounded).monospacedDigit()).foregroundStyle(Color.bbhMuted)
            }
          }
          Spacer(minLength: 0)
        }
      }
      .buttonStyle(.plain)
      if !day.rest {
        if store.totalSets > 0 && store.totalDone >= store.totalSets {
          Label(store.t("Workout done. Great work!", "أنهيت تمرين اليوم. أحسنت!"), systemImage: "checkmark.seal.fill")
            .font(.system(size: 12, weight: .semibold, design: .rounded)).foregroundStyle(Color.bbhOrange)
        } else {
          PrimaryButton(title: workout.starting ? "…" : startTitle(store), icon: store.phoneLive && !store.inWorkout ? "iphone" : "play.fill", doubleTap: true) {
            if !workout.running { workout.start() }
            store.beginWorkout()
          }
        }
      }
    }
    .card(store.phoneLive || store.inWorkout)
  }

  private func stats(_ st: WStats) -> some View {
    LazyVGrid(columns: [GridItem(.flexible(), spacing: 6), GridItem(.flexible(), spacing: 6)], spacing: 6) {
      tile(icon: "flame.fill", value: "\(st.streak)", label: store.t("day streak", "أيام متتالية"), progress: nil)
      tile(icon: "calendar", value: "\(st.trainedWeek)/\(max(st.planWeek, st.trainedWeek))", label: store.t("this week", "هذا الأسبوع"),
           progress: st.planWeek > 0 ? Double(st.trainedWeek) / Double(st.planWeek) : nil)
      if st.weightNow > 0 { tile(icon: "scalemass.fill", value: kgText(st.weightNow), label: weightLabel(st), progress: weightProgress(st)) }
      if st.kcalTarget > 0 {
        tile(icon: "fork.knife", value: "\(st.kcalEaten)", label: store.t("of \(st.kcalTarget) kcal", "من \(st.kcalTarget) سعرة"),
             progress: Double(st.kcalEaten) / Double(st.kcalTarget))
      }
      if st.waterGoal > 0 {
        tile(icon: "drop.fill", value: String(format: "%.1f", Double(st.waterMl) / 1000), label: store.t("of \(String(format: "%.1f", Double(st.waterGoal) / 1000)) L water", "من \(String(format: "%.1f", Double(st.waterGoal) / 1000)) لتر ماء"),
             progress: Double(st.waterMl) / Double(st.waterGoal))
      }
    }
  }

  private func weightLabel(_ st: WStats) -> String {
    guard st.weightGoal > 0 else { return store.t("kg now", "كجم الآن") }
    let left = abs(st.weightGoal - st.weightNow)
    return left < 0.05 ? store.t("goal reached", "وصلت للهدف") : store.t("\(kgText(left)) kg to goal", "\(kgText(left)) كجم للهدف")
  }

  private func weightProgress(_ st: WStats) -> Double? {
    guard st.weightGoal > 0, st.weightStart > 0, abs(st.weightGoal - st.weightStart) > 0.05 else { return nil }
    return max(0, min(1, (st.weightNow - st.weightStart) / (st.weightGoal - st.weightStart)))
  }

  private func tile(icon: String, value: String, label: String, progress: Double?) -> some View {
    VStack(alignment: .leading, spacing: 3) {
      HStack {
        Image(systemName: icon).font(.system(size: 11)).foregroundStyle(Color.bbhOrange)
        Spacer(minLength: 0)
        if let p = progress { Ring(progress: p, width: 2.5).frame(width: 14, height: 14) }
      }
      Text(value).font(.system(.body, design: .rounded).weight(.bold).monospacedDigit()).foregroundStyle(Color.bbhCream)
        .lineLimit(1).minimumScaleFactor(0.7)
      Text(label).font(.system(size: 9.5)).foregroundStyle(Color.bbhMuted).lineLimit(2).minimumScaleFactor(0.8)
    }
    .padding(8)
    .frame(maxWidth: .infinity, minHeight: 72, alignment: .topLeading)
    .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(Color.bbhCard))
  }
}

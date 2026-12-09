import HealthKit
import SwiftUI
import WatchKit

// The watch opens on your day, not only the workout: turn the crown through
// your day in one ring, the workout, water, meals, Hima's word, your body and your progress.

// MARK: opening

/// The bbh. mark with the lime ring drawing in, about one second, then the day.
struct OpeningView: View {
  @State private var ring: CGFloat = 0
  @State private var dot = false
  @State private var show = false

  var body: some View {
    ZStack {
      Color.black.ignoresSafeArea()
      RadialGradient(colors: [Color.bbhLime.opacity(0.28), .clear], center: .bottom, startRadius: 0, endRadius: 160)
        .ignoresSafeArea()
        .opacity(show ? 1 : 0)
      VStack(spacing: 10) {
        ZStack {
          Circle().stroke(Color.bbhLime.opacity(0.16), lineWidth: 7)
          Circle()
            .trim(from: 0, to: ring)
            .stroke(Color.bbhLime, style: StrokeStyle(lineWidth: 7, lineCap: .round))
            .rotationEffect(.degrees(-90))
          HStack(spacing: 0) {
            Text("bbh").foregroundStyle(Color.bbhCream)
            Text(".").foregroundStyle(Color.bbhOrange).scaleEffect(dot ? 1 : 0.2).opacity(dot ? 1 : 0)
          }
          .font(.system(size: fs(30), weight: .heavy, design: .rounded))
          .opacity(show ? 1 : 0)
          .scaleEffect(show ? 1 : 0.85)
        }
        .frame(width: fs(104), height: fs(104))
        Text("BUILT BY HIMA").font(.system(size: fs(10), weight: .bold, design: .rounded)).tracking(1.5)
          .foregroundStyle(Color.bbhMuted).opacity(show ? 1 : 0)
      }
    }
    .environment(\.layoutDirection, .leftToRight)
    .onAppear {
      withAnimation(.easeOut(duration: 0.35)) { show = true }
      withAnimation(.easeInOut(duration: 0.8).delay(0.1)) { ring = 0.75 }
      withAnimation(.spring(response: 0.35, dampingFraction: 0.5).delay(0.6)) { dot = true }
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.55) { WKInterfaceDevice.current().play(.click) }
    }
    .accessibilityLabel("BBH")
  }
}

// MARK: the day pager

struct DayPager: View {
  @EnvironmentObject var store: Store
  @State private var page = 0

  var body: some View {
    TabView(selection: $page) {
      DayRingPage().appDirection().tag(0)
      TodayView().appDirection().tag(1)
      WaterPage().appDirection().tag(2)
      if !(store.stats?.meals ?? []).isEmpty { MealsPage().appDirection().tag(3) }
      if !(store.stats?.word ?? "").isEmpty { HimaPage().appDirection().tag(4) }
      BodyDayPage().appDirection().tag(5)
      ProgressDayPage().appDirection().tag(6)
    }
    .tabViewStyle(.verticalPage)
    .onAppear {
      // a workout running: open on it
      if store.inWorkout { page = 1 }
    }
  }
}

/// A ring with something inside.
struct BigRing: View {
  let progress: Double
  var color: Color = .bbhLime
  var width: CGFloat = 9

  var body: some View {
    ZStack {
      Circle().stroke(color.opacity(0.18), lineWidth: width)
      Circle()
        .trim(from: 0, to: max(0.001, min(1, progress)))
        .stroke(color, style: StrokeStyle(lineWidth: width, lineCap: .round))
        .rotationEffect(.degrees(-90))
        .animation(.easeOut(duration: 0.6), value: progress)
    }
  }
}

private func pageTitle(_ text: String, _ icon: String, _ color: Color) -> some View {
  Label {
    Text(text).foregroundStyle(Color.bbhCream)
  } icon: {
    Image(systemName: icon).foregroundStyle(color)
  }
  .font(.system(size: fs(13), weight: .bold, design: .rounded))
}

// MARK: 1 your day

struct DayRingPage: View {
  @EnvironmentObject var store: Store

  var body: some View {
    let st = store.stats
    let pct = store.dayPercent
    let mealsDone = st?.meals.filter(\.done).count ?? 0
    let mealsAll = st?.meals.count ?? 0
    let workoutLine: String = {
      if store.day?.rest ?? false { return store.t("Rest day", "يوم راحة") }
      let done = (st?.workoutDone ?? false) || (store.totalSets > 0 && store.totalDone >= store.totalSets)
      if done { return store.t("Done", "تم") }
      let ar: String = "\(store.totalDone) من " + arSetsOf(store.totalSets)
      return store.t("\(store.totalDone) of \(store.totalSets) sets", ar)
    }()
    let waterLine = st.map { store.t("\(liters($0.waterMl)) of \(liters($0.waterGoal)) L", "\(liters($0.waterMl)) من \(liters($0.waterGoal)) لتر") } ?? "–"
    ScrollView {
      VStack(alignment: .leading, spacing: 10) {
        HStack(spacing: 10) {
          ZStack {
            BigRing(progress: Double(pct) / 100, width: 8)
            VStack(spacing: -2) {
              Text("\(pct)%").font(.system(size: fs(26), weight: .heavy, design: .rounded).monospacedDigit()).foregroundStyle(Color.bbhCream)
                .lineLimit(1).minimumScaleFactor(0.6)
              Text(store.t("today", "اليوم")).font(.system(size: fs(10), weight: .semibold, design: .rounded)).foregroundStyle(Color.bbhMuted)
            }
            .environment(\.layoutDirection, .leftToRight)
          }
          .frame(width: fs(84), height: fs(84))
          VStack(alignment: .leading, spacing: 5) {
            row(store.t("Workout", "التمرين"), workoutLine, .bbhLime)
            row(store.t("Meals", "الوجبات"), mealsAll > 0 ? store.t("\(mealsDone) of \(mealsAll)", "\(mealsDone) من \(mealsAll)") : "–", .bbhPeach)
            row(store.t("Water", "الماء"), waterLine, .bbhBlue)
          }
        }
        if let w = st?.word, !w.isEmpty {
          Text("“\(w)”")
            .font(.system(size: fs(13), weight: .semibold, design: .rounded)).foregroundStyle(Color.bbhCream)
            .fixedSize(horizontal: false, vertical: true)
            .padding(10)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(Color.bbhLime.opacity(0.12)))
        }
        if store.isStale || st == nil {
          Text(store.t("Open BBH on your iPhone to update today.", "افتح BBH على الآيفون لتحديث يومك."))
            .font(.system(size: fs(11), design: .rounded)).foregroundStyle(Color.bbhMuted)
        }
      }
      .padding(.horizontal, 4)
    }
  }

  private func row(_ label: String, _ value: String, _ color: Color) -> some View {
    HStack(alignment: .top, spacing: 6) {
      Circle().fill(color).frame(width: 7, height: 7).padding(.top, 4)
      VStack(alignment: .leading, spacing: 0) {
        Text(label).font(.system(size: fs(10), weight: .semibold, design: .rounded)).foregroundStyle(Color.bbhMuted)
        Text(value).font(.system(size: fs(12), weight: .bold, design: .rounded).monospacedDigit()).foregroundStyle(Color.bbhCream)
          .lineLimit(1).minimumScaleFactor(0.7)
      }
    }
  }
}

func liters(_ ml: Int) -> String { String(format: "%.1f", Double(ml) / 1000) }

// MARK: 3 water

struct WaterPage: View {
  @EnvironmentObject var store: Store
  /// 40/41 mm and smaller: a smaller ring so the buttons fit
  private var small: Bool { WKInterfaceDevice.current().screenBounds.height < 230 }

  var body: some View {
    let ml = store.stats?.waterMl ?? 0
    let goal = max(1, store.stats?.waterGoal ?? 3000)
    let glasses = max(0, Int(ceil(Double(goal - ml) / 250)))
    let ring: CGFloat = small ? fs(70) : fs(88)
    let buttonH: CGFloat = small ? 34 : 40
    VStack(spacing: small ? 3 : 6) {
      pageTitle(store.t("Water", "الماء"), "drop.fill", .bbhBlue)
        .frame(maxWidth: .infinity, alignment: .leading)
      ZStack {
        BigRing(progress: Double(ml) / Double(goal), color: .bbhBlue, width: 8)
        VStack(spacing: -2) {
          Text(liters(ml)).font(.system(size: fs(small ? 24 : 30), weight: .heavy, design: .rounded).monospacedDigit()).foregroundStyle(Color.bbhCream)
            .lineLimit(1).minimumScaleFactor(0.7)
            .contentTransition(.numericText())
          Text(store.t("of \(liters(goal)) L", "من \(liters(goal)) لتر")).font(.system(size: fs(10), weight: .semibold, design: .rounded))
            .foregroundStyle(Color.bbhMuted)
        }
      }
      .frame(width: ring, height: ring)
      Text(glassesLine(glasses))
        .font(.system(size: fs(11), weight: .semibold, design: .rounded)).foregroundStyle(Color.bbhMuted)
        .lineLimit(1).minimumScaleFactor(0.7)
      Spacer(minLength: 0)
      HStack(spacing: 6) {
        Button { store.addWater(250) } label: {
          Text(store.t("+250 ml", "+250 مل")).font(.system(size: fs(14), weight: .bold, design: .rounded)).foregroundStyle(.black)
            .frame(maxWidth: .infinity, minHeight: buttonH).background(Capsule().fill(Color.bbhBlue))
        }
        .buttonStyle(.plain)
        .doubleTapAction()
        Button { store.addWater(500) } label: {
          Text("+500").font(.system(size: fs(13), weight: .bold, design: .rounded)).foregroundStyle(Color.bbhCream)
            .frame(width: fs(58), height: buttonH).background(Capsule().fill(Color.bbhCard))
        }
        .buttonStyle(.plain)
      }
    }
    .padding(.horizontal, 6)
  }
}

extension WaterPage {
  fileprivate func glassesLine(_ glasses: Int) -> String {
    if glasses == 0 { return store.t("Goal reached", "وصلت للهدف") }
    let ar: String = "بقي " + arCups(glasses)
    return store.t("\(glasses) glasses left", ar)
  }
}

// MARK: 4 meals

struct MealsPage: View {
  @EnvironmentObject var store: Store

  var body: some View {
    let st = store.stats
    let meals = st?.meals ?? []
    ScrollView {
      VStack(alignment: .leading, spacing: 6) {
        if let st, st.kcalTarget > 0 {
          Text(store.t("\(st.kcalEaten) of \(st.kcalTarget) kcal", "\(st.kcalEaten) من \(st.kcalTarget) سعرة"))
            .font(.system(size: fs(11), weight: .semibold, design: .rounded).monospacedDigit()).foregroundStyle(Color.bbhMuted)
        }
        if let m = store.nextMeal {
          Text(store.t("Next: \(m.name)", "التالية: \(m.name)"))
            .font(.system(size: fs(20), weight: .heavy, design: .rounded)).foregroundStyle(Color.bbhCream)
            .lineLimit(2).minimumScaleFactor(0.7)
          Text(store.t("\(m.kcal) kcal · \(m.protein) g protein", "\(m.kcal) سعرة · \(m.protein) جم بروتين"))
            .font(.system(size: fs(11), design: .rounded)).foregroundStyle(Color.bbhMuted)
          PrimaryButton(title: store.t("I ate it", "تناولتها"), icon: "checkmark", doubleTap: true) { store.ateMeal(m) }
            .padding(.vertical, 4)
        } else {
          Label(store.t("All meals done today", "أنهيت وجبات اليوم"), systemImage: "checkmark.seal.fill")
            .font(.system(size: fs(14), weight: .bold, design: .rounded)).foregroundStyle(Color.bbhOrange)
        }
        ForEach(meals) { m in
          Button { store.ateMeal(m) } label: {
            HStack(spacing: 8) {
              ZStack {
                Circle().fill(m.done ? Color.bbhPeach.opacity(0.22) : Color.white.opacity(0.1))
                if m.done { Image(systemName: "checkmark").font(.system(size: fs(9), weight: .heavy)).foregroundStyle(Color.bbhPeach) }
              }
              .frame(width: 20, height: 20)
              Text(m.name).font(.system(size: fs(12), weight: .semibold, design: .rounded))
                .foregroundStyle(m.done ? Color.bbhMuted : Color.bbhCream).lineLimit(1)
              Spacer(minLength: 0)
              Text("\(m.kcal)").font(.system(size: fs(10), design: .rounded).monospacedDigit()).foregroundStyle(Color.bbhMuted)
            }
            .padding(.vertical, 5)
          }
          .buttonStyle(.plain)
          .disabled(m.done)
        }
      }
      .padding(.horizontal, 4)
    }
  }
}

// MARK: 5 Hima's word

struct HimaPage: View {
  @EnvironmentObject var store: Store

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 10) {
        HStack(spacing: 8) {
          ZStack {
            Circle().fill(Color.black)
            Circle().strokeBorder(Color.bbhLime, lineWidth: 1.5)
            HStack(spacing: 0) {
              Text("bbh").foregroundStyle(Color.bbhCream)
              Text(".").foregroundStyle(Color.bbhOrange)
            }
            .font(.system(size: fs(10), weight: .heavy, design: .rounded))
          }
          .frame(width: fs(30), height: fs(30))
          Text(store.t("Hima says", "هيما يقول")).font(.system(size: fs(14), weight: .bold, design: .rounded)).foregroundStyle(Color.bbhCream)
        }
        Text("“\(store.stats?.word ?? "")”")
          .font(.system(size: fs(16), weight: .bold, design: .rounded)).foregroundStyle(Color.bbhCream)
          .fixedSize(horizontal: false, vertical: true)
        VStack(alignment: .leading, spacing: 3) {
          Text(store.t("Tip of the day", "نصيحة اليوم")).font(.system(size: fs(10), weight: .bold, design: .rounded)).foregroundStyle(Color.bbhLime)
          Text(tip).font(.system(size: fs(12), design: .rounded)).foregroundStyle(Color.bbhCream).fixedSize(horizontal: false, vertical: true)
        }
        .padding(10)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(Color.bbhCard))
      }
      .padding(.horizontal, 4)
    }
  }

  /// One practical tip a day, the same all day.
  private var tip: String {
    let tips: [(String, String)] = [
      ("Drink a glass of water before every meal. You will eat less without trying.", "اشرب كوب ماء قبل كل وجبة. ستأكل أقل دون مجهود."),
      ("Protein first on your plate, then the rest.", "ابدأ طبقك بالبروتين، ثم الباقي."),
      ("A 10-minute walk after eating helps your blood sugar.", "مشي 10 دقائق بعد الأكل يساعد سكر الدم."),
      ("Sleep 7 hours tonight. Muscles grow while you sleep.", "نم 7 ساعات الليلة. العضلات تنمو وأنت نائم."),
      ("Write tomorrow's meals tonight. Fewer choices, better choices.", "اكتب وجبات الغد الليلة. اختيارات أقل، قرارات أفضل."),
      ("Last time's weight is your target. One more rep counts.", "وزن المرة السابقة هو هدفك. تكرار واحد إضافي يُحتسب."),
      ("Keep a bottle of water in sight. You drink what you see.", "ضع زجاجة ماء أمامك. تشرب ما تراه."),
    ]
    let day = Calendar.current.ordinality(of: .day, in: .year, for: Date()) ?? 0
    let t = tips[day % tips.count]
    return store.t(t.0, t.1)
  }
}

// MARK: 6 your body (read from Apple Health on the watch)

final class DayHealth: ObservableObject {
  static let shared = DayHealth()
  private let health = HKHealthStore()
  @Published var steps = 0
  @Published var sleepMin = 0
  @Published var restingHR = 0
  @Published var restingAvg = 0
  @Published var asked = false

  func load() {
    guard HKHealthStore.isHealthDataAvailable() else { return }
    // the same single request as the workout (see HealthAccess): one question for everything
    HealthAccess.request { [weak self] _ in
      DispatchQueue.main.async { self?.asked = true }
      self?.read()
    }
  }

  private func read() {
    let cal = Calendar.current
    let now = Date()
    let today = cal.startOfDay(for: now)
    if let t = HKQuantityType.quantityType(forIdentifier: .stepCount) {
      let q = HKStatisticsQuery(quantityType: t, quantitySamplePredicate: HKQuery.predicateForSamples(withStart: today, end: now), options: .cumulativeSum) { [weak self] _, r, _ in
        let v = Int(r?.sumQuantity()?.doubleValue(for: .count()) ?? 0)
        DispatchQueue.main.async { self?.steps = v }
      }
      health.execute(q)
    }
    if let t = HKQuantityType.quantityType(forIdentifier: .restingHeartRate) {
      let week = cal.date(byAdding: .day, value: -7, to: today) ?? today
      let sort = NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: false)
      let q = HKSampleQuery(sampleType: t, predicate: HKQuery.predicateForSamples(withStart: week, end: now), limit: 30, sortDescriptors: [sort]) { [weak self] _, s, _ in
        let unit = HKUnit.count().unitDivided(by: .minute())
        let vals = (s as? [HKQuantitySample] ?? []).map { ($0.startDate, $0.quantity.doubleValue(for: unit)) }
        let todayV = vals.first { $0.0 >= today }?.1 ?? 0
        let older = vals.filter { $0.0 < today }.map(\.1)
        let avg = older.isEmpty ? 0 : older.reduce(0, +) / Double(older.count)
        DispatchQueue.main.async {
          self?.restingHR = Int(todayV.rounded())
          self?.restingAvg = Int(avg.rounded())
        }
      }
      health.execute(q)
    }
    if let t = HKCategoryType.categoryType(forIdentifier: .sleepAnalysis) {
      let start = today.addingTimeInterval(-6 * 3600)
      let q = HKSampleQuery(sampleType: t, predicate: HKQuery.predicateForSamples(withStart: start, end: now), limit: HKObjectQueryNoLimit, sortDescriptors: nil) { [weak self] _, s, _ in
        // asleep, core, deep, REM; several sources overlap, so merge the times
        let asleep: Set<Int> = [1, 3, 4, 5]
        let spans = (s as? [HKCategorySample] ?? []).filter { asleep.contains($0.value) }
          .map { ($0.startDate, $0.endDate) }.sorted { $0.0 < $1.0 }
        var total: TimeInterval = 0
        var cur: (Date, Date)?
        for sp in spans {
          if let c = cur, sp.0 <= c.1 { cur = (c.0, max(c.1, sp.1)) } else {
            if let c = cur { total += c.1.timeIntervalSince(c.0) }
            cur = sp
          }
        }
        if let c = cur { total += c.1.timeIntervalSince(c.0) }
        DispatchQueue.main.async { self?.sleepMin = Int(total / 60) }
      }
      health.execute(q)
    }
  }

  /// 0-100: sleep and resting heart rate against your own week.
  var readiness: Int? {
    guard sleepMin > 0 || restingHR > 0 else { return nil }
    var score = 70.0
    if sleepMin > 0 { score += sleepMin >= 450 ? 12 : sleepMin < 360 ? -18 : 0 }
    if restingHR > 0 && restingAvg > 0 { score += Double(restingAvg - restingHR) * 3 }
    return Int(max(10, min(99, score)))
  }
}

struct BodyDayPage: View {
  @EnvironmentObject var store: Store
  @ObservedObject var h = DayHealth.shared

  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      pageTitle(store.t("Today's body", "جسمك اليوم"), "heart.fill", .bbhOrange)
      HStack(spacing: 10) {
        ZStack {
          BigRing(progress: Double(h.readiness ?? 0) / 100, color: ringColor, width: 7)
          Text(h.readiness.map { "\($0)" } ?? "–").font(.system(size: fs(20), weight: .heavy, design: .rounded).monospacedDigit())
            .foregroundStyle(Color.bbhCream)
        }
        .frame(width: fs(62), height: fs(62))
        Text(line).font(.system(size: fs(13), weight: .bold, design: .rounded)).foregroundStyle(Color.bbhCream)
          .lineLimit(4).minimumScaleFactor(0.8)
      }
      Spacer(minLength: 0)
      HStack(spacing: 5) {
        tile(h.sleepMin > 0 ? String(format: "%d:%02d", h.sleepMin / 60, h.sleepMin % 60) : "–", store.t("sleep", "نوم"))
        tile(h.restingHR > 0 ? "\(h.restingHR)" : "–", store.t("resting", "نبض الراحة"))
        tile(h.steps > 0 ? h.steps.formatted(.number.locale(Locale(identifier: "en_US"))) : "–", store.t("steps", "خطوة"))
      }
    }
    .padding(.horizontal, 6)
    .onAppear { h.load() }
  }

  private var ringColor: Color {
    guard let r = h.readiness else { return .bbhMuted }
    return r >= 80 ? .bbhLime : r < 55 ? .bbhOrange : .bbhLime
  }

  private var line: String {
    guard let r = h.readiness else {
      return store.t("Wear your watch to sleep to see how ready you are.", "نم بساعتك لترى مدى جاهزيتك.")
    }
    if r >= 80 { return store.t("Well recovered. Push your weights today.", "تعافيت جيدًا. زِد أوزانك اليوم.") }
    if r < 55 { return store.t("Your body is tired. Keep today's weights.", "جسمك متعب. حافظ على أوزانك اليوم.") }
    return store.t("Normal day. Train as planned.", "يوم عادي. تمرّن كما هو مخطط.")
  }

  private func tile(_ v: String, _ label: String) -> some View {
    VStack(alignment: .leading, spacing: 0) {
      Text(v).font(.system(size: fs(16), weight: .heavy, design: .rounded).monospacedDigit()).foregroundStyle(Color.bbhCream)
        .lineLimit(1).minimumScaleFactor(0.6)
      Text(label).font(.system(size: fs(9), design: .rounded)).foregroundStyle(Color.bbhMuted).lineLimit(1).minimumScaleFactor(0.7)
    }
    .padding(.horizontal, 7).padding(.vertical, 6)
    .frame(maxWidth: .infinity, alignment: .leading)
    .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(Color.bbhCard))
  }
}

// MARK: 7 progress

struct ProgressDayPage: View {
  @EnvironmentObject var store: Store

  var body: some View {
    let st = store.stats
    VStack(alignment: .leading, spacing: 5) {
      Text(store.t("Progress", "التقدّم")).font(.system(size: fs(12), weight: .bold, design: .rounded)).foregroundStyle(Color.bbhMuted)
      if let st, st.weightNow > 0 {
        HStack(alignment: .lastTextBaseline, spacing: 4) {
          Text(kgText(st.weightNow)).font(.system(size: fs(40), weight: .heavy, design: .rounded).monospacedDigit()).foregroundStyle(Color.bbhCream)
            .lineLimit(1).minimumScaleFactor(0.6)
          Text(store.t("kg now", "كجم الآن")).font(.system(size: fs(11), weight: .semibold, design: .rounded)).foregroundStyle(Color.bbhMuted)
        }
        .environment(\.layoutDirection, .leftToRight)
        if st.weightGoal > 0 {
          let left = abs(st.weightGoal - st.weightNow)
          Text(left < 0.05 ? store.t("Goal reached", "وصلت للهدف")
               : store.t("\(kgText(left)) kg to your \(kgText(st.weightGoal)) kg goal", "\(kgText(left)) كجم لهدفك \(kgText(st.weightGoal)) كجم"))
            .font(.system(size: fs(12), weight: .bold, design: .rounded)).foregroundStyle(Color.bbhCream).lineLimit(2)
          GeometryReader { g in
            ZStack(alignment: .leading) {
              Capsule().fill(Color.white.opacity(0.12))
              Capsule().fill(Color.bbhLime).frame(width: g.size.width * goalProgress(st))
            }
          }
          .frame(height: 6)
        }
      } else {
        Text(store.t("Log your weight in the app to see it here.", "سجّل وزنك في التطبيق ليظهر هنا."))
          .font(.system(size: fs(12), design: .rounded)).foregroundStyle(Color.bbhMuted)
      }
      Spacer(minLength: 0)
      HStack(spacing: 6) {
        VStack(alignment: .leading, spacing: 0) {
          HStack(spacing: 3) {
            Image(systemName: "flame.fill").font(.system(size: fs(11))).foregroundStyle(Color.bbhOrange)
            Text("\(st?.streak ?? 0)").font(.system(size: fs(20), weight: .heavy, design: .rounded).monospacedDigit()).foregroundStyle(Color.bbhOrange)
          }
          Text(store.t("day streak", arStreakLabel(st?.streak ?? 0))).font(.system(size: fs(9), design: .rounded)).foregroundStyle(Color.bbhMuted)
        }
        .padding(8).frame(maxWidth: .infinity, alignment: .leading)
        .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(Color.bbhCard))
        if let c = st?.checkin, !c.isEmpty {
          VStack(alignment: .leading, spacing: 0) {
            Text(c).font(.system(size: fs(14), weight: .heavy, design: .rounded)).foregroundStyle(Color.bbhCream).lineLimit(1).minimumScaleFactor(0.7)
            Text(store.t("check-in", "المتابعة")).font(.system(size: fs(9), design: .rounded)).foregroundStyle(Color.bbhMuted)
          }
          .padding(8).frame(maxWidth: .infinity, alignment: .leading)
          .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(Color.bbhCard))
        }
      }
    }
    .padding(.horizontal, 6)
  }

  private func goalProgress(_ st: WStats) -> CGFloat {
    guard st.weightStart > 0, abs(st.weightGoal - st.weightStart) > 0.05 else { return 0 }
    return CGFloat(max(0, min(1, (st.weightNow - st.weightStart) / (st.weightGoal - st.weightStart))))
  }
}

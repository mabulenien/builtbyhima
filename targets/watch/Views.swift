import SwiftUI
import WatchKit

private func L(_ store: Store, _ en: String, _ ar: String) -> String { store.isArabic ? ar : en }

struct HomeView: View {
  @EnvironmentObject var store: Store
  @EnvironmentObject var workout: WorkoutManager

  var body: some View {
    if let day = store.day {
      List {
        Section {
          VStack(alignment: .leading, spacing: 2) {
            Text(day.title).font(.headline)
            if !day.rest {
              Text("\(store.totalDone)/\(store.totalSets) " + L(store, "sets", "جولات"))
                .font(.footnote).foregroundStyle(.secondary)
            }
          }
          if !day.rest { WorkoutButton() }
        }
        if day.rest {
          Section {
            Text(L(store, "Rest day", "يوم راحة")).font(.headline)
            if let c = day.cardio { Text(c).font(.footnote) }
          }
        } else {
          Section {
            ForEach(day.exercises) { e in
              NavigationLink(value: e) {
                HStack {
                  VStack(alignment: .leading, spacing: 2) {
                    Text(e.name).font(.body).lineLimit(2)
                    Text("\(e.sets) × \(e.reps)").font(.footnote).foregroundStyle(.secondary)
                  }
                  Spacer()
                  let n = store.setsDone(e)
                  if n >= e.sets {
                    Image(systemName: "checkmark.circle.fill").foregroundStyle(Color.bbhOrange)
                  } else {
                    Text("\(n)/\(e.sets)").font(.footnote.monospacedDigit()).foregroundStyle(.secondary)
                  }
                }
              }
            }
          }
          if let c = day.cardio {
            Section(L(store, "Cardio", "الكارديو")) { Text(c).font(.footnote) }
          }
        }
      }
      .navigationTitle("BBH")
      .navigationDestination(for: WExercise.self) { e in ExerciseView(exercise: e) }
    } else {
      ScrollView {
        VStack(spacing: 8) {
          Image(systemName: "iphone").font(.title2).foregroundStyle(Color.bbhOrange)
          Text("Open BBH on your iPhone to send today's workout.")
            .multilineTextAlignment(.center).font(.footnote)
        }.padding()
      }
      .navigationTitle("BBH")
    }
  }
}

struct WorkoutButton: View {
  @EnvironmentObject var store: Store
  @EnvironmentObject var workout: WorkoutManager

  var body: some View {
    if workout.running {
      VStack(alignment: .leading, spacing: 4) {
        HStack(spacing: 10) {
          Label(workout.heartRate > 0 ? "\(Int(workout.heartRate))" : "--", systemImage: "heart.fill")
            .foregroundStyle(.red)
          Label("\(Int(workout.kcal))", systemImage: "flame.fill").foregroundStyle(Color.bbhOrange)
        }.font(.footnote.monospacedDigit())
        if let s = workout.startedAt {
          Text(s, style: .timer).font(.title3.monospacedDigit())
        }
        Button(L(store, "End workout", "إنهاء التمرين"), role: .destructive) { workout.end() }
      }
    } else {
      Button {
        workout.start()
      } label: {
        Label(L(store, "Start workout", "ابدأ التمرين"), systemImage: "play.fill")
      }
      .tint(Color.bbhOrange)
    }
  }
}

struct ExerciseView: View {
  @EnvironmentObject var store: Store
  @EnvironmentObject var workout: WorkoutManager
  let exercise: WExercise

  @State private var restEnd: Date?
  @State private var now = Date()
  @State private var buzzed = false
  private let timer = Timer.publish(every: 1, on: .main, in: .common).autoconnect()

  private var left: Int {
    guard let end = restEnd else { return 0 }
    return max(0, Int(ceil(end.timeIntervalSince(now))))
  }

  var body: some View {
    let done = store.setsDone(exercise)
    ScrollView {
      VStack(spacing: 8) {
        Text(exercise.name).font(.headline).multilineTextAlignment(.center)
        Text("\(exercise.sets) × \(exercise.reps)").font(.footnote).foregroundStyle(.secondary)
        HStack(spacing: 5) {
          ForEach(0..<exercise.sets, id: \.self) { i in
            Circle()
              .fill(i < done ? Color.bbhOrange : Color.gray.opacity(0.35))
              .frame(width: 11, height: 11)
          }
        }
        if restEnd != nil && left > 0 {
          VStack(spacing: 2) {
            Text(L(store, "Rest", "راحة")).font(.footnote).foregroundStyle(.secondary)
            Text(String(format: "%d:%02d", left / 60, left % 60))
              .font(.system(size: 40, weight: .bold, design: .rounded).monospacedDigit())
              .foregroundStyle(Color.bbhOrange)
            Button(L(store, "Skip rest", "تخطي الراحة")) { restEnd = nil }
          }
        } else if done >= exercise.sets {
          Label(L(store, "Done", "تم"), systemImage: "checkmark.circle.fill")
            .foregroundStyle(Color.bbhOrange).font(.headline)
          Button(L(store, "Undo last set", "تراجع عن آخر جولة")) { store.untick(exercise) }
            .font(.footnote)
        } else {
          Button {
            store.tick(exercise)
            WKInterfaceDevice.current().play(.click)
            if store.setsDone(exercise) < exercise.sets {
              buzzed = false
              now = Date()
              restEnd = Date().addingTimeInterval(TimeInterval(exercise.rest))
            }
          } label: {
            Label(L(store, "Set \(done + 1) done", "انتهت الجولة \(done + 1)"), systemImage: "checkmark")
              .frame(maxWidth: .infinity)
          }
          .tint(Color.bbhOrange)
          if done > 0 {
            Button(L(store, "Undo last set", "تراجع عن آخر جولة")) { store.untick(exercise) }
              .font(.footnote)
          }
        }
        if let note = exercise.note, !note.isEmpty {
          Text(note).font(.footnote).foregroundStyle(.secondary).multilineTextAlignment(.center)
        }
        if workout.running && workout.heartRate > 0 {
          Label("\(Int(workout.heartRate))", systemImage: "heart.fill")
            .font(.footnote.monospacedDigit()).foregroundStyle(.red)
        }
      }
      .padding(.horizontal, 4)
    }
    .navigationTitle(L(store, "Sets", "الجولات"))
    .onReceive(timer) { t in
      now = t
      if restEnd != nil && left == 0 && !buzzed {
        buzzed = true
        WKInterfaceDevice.current().play(.notification)
        restEnd = nil
      }
    }
  }
}

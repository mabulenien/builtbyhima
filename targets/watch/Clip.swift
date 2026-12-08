import SwiftUI
import UIKit

/// The exercise's 3D demo as a short looping clip: 16 frames pre-rendered from the app's 3D character,
/// packed in one picture (4 × 4), downloaded once and kept on the watch.
final class ClipCache {
  static let shared = ClipCache()
  private let base = "https://hsfirgbhkzzfxeabxmsq.supabase.co/storage/v1/object/public/clips"
  private var memory: [String: [UIImage]] = [:]
  private var loading: Set<String> = []

  private func file(_ key: String) -> URL {
    let dir = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0].appendingPathComponent("clips", isDirectory: true)
    try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
    return dir.appendingPathComponent(key.replacingOccurrences(of: "/", with: "-") + ".jpg")
  }

  func frames(sex: String, clip: String, done: @escaping ([UIImage]) -> Void) {
    let key = "\(sex)/\(clip)"
    if let f = memory[key] { done(f); return }
    let local = file(key)
    if let data = try? Data(contentsOf: local), let f = cut(data) {
      memory[key] = f
      done(f)
      return
    }
    guard !loading.contains(key), let url = URL(string: "\(base)/\(key).jpg") else { return }
    loading.insert(key)
    URLSession.shared.dataTask(with: url) { [weak self] data, resp, _ in
      guard let self else { return }
      DispatchQueue.main.async {
        self.loading.remove(key)
        guard let data, (resp as? HTTPURLResponse)?.statusCode == 200, let f = self.cut(data) else { return }
        try? data.write(to: local)
        self.memory[key] = f
        done(f)
      }
    }.resume()
  }

  private func cut(_ data: Data) -> [UIImage]? {
    guard let img = UIImage(data: data), let cg = img.cgImage else { return nil }
    let w = cg.width / 4, h = cg.height / 4
    var out: [UIImage] = []
    for i in 0..<16 {
      let r = CGRect(x: (i % 4) * w, y: (i / 4) * h, width: w, height: h)
      if let part = cg.cropping(to: r) { out.append(UIImage(cgImage: part)) }
    }
    return out.count == 16 ? out : nil
  }
}

struct ClipView: View {
  @EnvironmentObject var store: Store
  let clip: String?
  @State private var frames: [UIImage] = []

  var body: some View {
    Group {
      if frames.isEmpty {
        Color.clear.frame(height: 0)
      } else {
        TimelineView(.animation(minimumInterval: 1.0 / 8)) { ctx in
          let i = Int(ctx.date.timeIntervalSinceReferenceDate * 8) % frames.count
          Image(uiImage: frames[i])
            .resizable()
            .aspectRatio(1, contentMode: .fit)
            .frame(maxWidth: .infinity)
            .frame(height: 96)
            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
        }
      }
    }
    .onAppear {
      guard let clip, !clip.isEmpty else { return }
      ClipCache.shared.frames(sex: store.sex, clip: clip) { frames = $0 }
    }
  }
}

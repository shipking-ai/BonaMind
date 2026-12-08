import SwiftUI

struct ActivityRing: Identifiable, Hashable {
    let label: String
    let progress: Double
    let color: Color

    var id: String { label }
}

/// Concentric Fitness-style rings on dimmed tracks, round caps, drawn in on
/// first appearance. Respects Reduce Motion.
struct ActivityRings: View {
    let rings: [ActivityRing]
    var size: CGFloat = 132
    var stroke: CGFloat = 16

    @Environment(\.accessibilityReduceMotion) private var systemReduceMotion
    @AppStorage(Preferences.reduceMotion) private var inAppReduceMotion = false
    @State private var drawn = false

    private var reduceMotion: Bool {
        systemReduceMotion || inAppReduceMotion
    }

    var body: some View {
        ZStack {
            ForEach(Array(rings.enumerated()), id: \.element.id) { index, ring in
                let radius = max(0, size / 2 - stroke / 2 - CGFloat(index) * (stroke + 2))
                Circle()
                    .stroke(ring.color.opacity(0.22), lineWidth: stroke)
                    .frame(width: radius * 2, height: radius * 2)
                Circle()
                    .trim(from: 0, to: drawn ? min(1, max(0, ring.progress)) : 0)
                    .stroke(ring.color, style: StrokeStyle(lineWidth: stroke, lineCap: .round))
                    .frame(width: radius * 2, height: radius * 2)
                    .rotationEffect(.degrees(-90))
                    .animation(
                        reduceMotion ? nil : .timingCurve(0.2, 0.9, 0.3, 1, duration: 1.1),
                        value: drawn
                    )
            }
        }
        .frame(width: size, height: size)
        .onAppear {
            if reduceMotion {
                drawn = true
            } else {
                withAnimation { drawn = true }
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(accessibilityText)
    }

    private var accessibilityText: String {
        rings
            .map { "\($0.label) \(Int((min(1, max(0, $0.progress)) * 100).rounded())) percent" }
            .joined(separator: ", ")
    }
}

import SwiftUI

/// What you see after turning the alarm off. In the full app this is
/// "who's up" and today's games; here it's a placeholder for the proof of concept.
struct GoodMorningView: View {
    @Environment(AlarmModel.self) private var model

    var body: some View {
        ZStack {
            LinearGradient(colors: [.daybreakGold, .daybreakOrange, Color(red: 0.86, green: 0.25, blue: 0.45)],
                           startPoint: .top, endPoint: .bottom)
                .ignoresSafeArea()

            VStack(spacing: 20) {
                Spacer()
                Image(systemName: "sunrise.fill")
                    .font(.system(size: 72))
                    .foregroundStyle(.white)
                Text("Good morning")
                    .font(.system(.largeTitle, design: .serif, weight: .bold))
                    .foregroundStyle(.white)
                Text("Alarm off. Today's games are next.")
                    .font(.headline)
                    .foregroundStyle(.white.opacity(0.9))
                Spacer()
                Button("Back to alarm") { model.backToAlarm() }
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(.white)
                    .padding(.bottom, 24)
            }
            .padding(24)
        }
    }
}

#Preview {
    GoodMorningView().environment(AlarmModel.shared)
}

import SwiftUI

/// Where you set the alarm in Daybreak.
struct SetAlarmView: View {
    @Environment(AlarmModel.self) private var model

    var body: some View {
        @Bindable var model = model
        ZStack {
            LinearGradient(colors: [.daybreakNight, Color(red: 0.29, green: 0.16, blue: 0.42)],
                           startPoint: .top, endPoint: .bottom)
                .ignoresSafeArea()

            VStack(spacing: 24) {
                Text("Daybreak")
                    .font(.system(.largeTitle, design: .serif, weight: .bold))
                    .foregroundStyle(.white)
                    .padding(.top, 32)

                Text("Win your morning before your feed does.")
                    .font(.subheadline)
                    .foregroundStyle(.white.opacity(0.7))

                DatePicker("Wake up at", selection: $model.wakeTime, displayedComponents: .hourAndMinute)
                    .datePickerStyle(.wheel)
                    .labelsHidden()
                    .colorScheme(.dark)

                Toggle(isOn: $model.isOn) {
                    Text("Alarm")
                        .font(.headline)
                        .foregroundStyle(.white)
                }
                .tint(.daybreakOrange)
                .padding(.horizontal, 8)

                Text(model.statusText)
                    .font(.footnote)
                    .foregroundStyle(.white.opacity(0.8))
                    .multilineTextAlignment(.center)

                Spacer()

                Button {
                    Task { await model.ringInOneMinute() }
                } label: {
                    Text("Test: ring in 1 minute")
                        .font(.subheadline.weight(.semibold))
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 14)
                }
                .buttonStyle(.borderedProminent)
                .tint(.daybreakOrange)
            }
            .padding(24)
        }
        .onChange(of: model.wakeTime) { Task { await model.apply() } }
        .onChange(of: model.isOn) { Task { await model.apply() } }
    }
}

#Preview {
    SetAlarmView().environment(AlarmModel.shared)
}

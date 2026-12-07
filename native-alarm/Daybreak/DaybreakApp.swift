import SwiftUI

@main
struct DaybreakApp: App {
    @State private var model = AlarmModel.shared
    @Environment(\.scenePhase) private var scenePhase

    var body: some Scene {
        WindowGroup {
            Group {
                if model.showGoodMorning {
                    GoodMorningView()
                } else {
                    SetAlarmView()
                }
            }
            .environment(model)
            .task { await model.start() }
        }
        .onChange(of: scenePhase) { _, phase in
            // Opening Daybreak by any route while the alarm rings turns it off.
            if phase == .active { model.stopRingingAlarms() }
        }
    }
}

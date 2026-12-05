import AlarmKit
import AppIntents

/// Runs when either button on the ringing alarm is used.
/// It opens Daybreak, stops the alarm and shows the morning screen.
/// There is no snooze: the alarm has no countdown, so the system offers none.
struct OpenDaybreakIntent: LiveActivityIntent {
    static var title: LocalizedStringResource = "Open Daybreak"
    static var description = IntentDescription("Turns off the alarm and opens Daybreak.")
    static var openAppWhenRun = true

    @Parameter(title: "Alarm ID")
    var alarmID: String

    init(alarmID: String) {
        self.alarmID = alarmID
    }

    init() {
        self.alarmID = ""
    }

    @MainActor
    func perform() async throws -> some IntentResult {
        if let id = UUID(uuidString: alarmID) {
            try? AlarmManager.shared.stop(id: id)
        }
        AlarmModel.shared.wokeUp()
        return .result()
    }
}

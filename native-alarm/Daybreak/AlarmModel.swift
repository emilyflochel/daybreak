import AlarmKit
import Foundation
import Observation
import SwiftUI

/// AlarmKit needs a metadata type. Daybreak doesn't need any extra data yet.
struct DaybreakAlarmData: AlarmMetadata {}

@MainActor
@Observable
final class AlarmModel {
    static let shared = AlarmModel()

    private let manager = AlarmManager.shared
    private let defaults = UserDefaults.standard

    /// The wake-up time chosen in Daybreak. Only hour and minute are used.
    var wakeTime: Date {
        didSet { defaults.set(wakeTime, forKey: "wakeTime") }
    }
    var isOn: Bool {
        didSet { defaults.set(isOn, forKey: "isOn") }
    }
    var showGoodMorning = false
    var statusText = ""
    var isAuthorized = false

    private init() {
        let fallback = Calendar.current.date(bySettingHour: 7, minute: 0, second: 0, of: .now) ?? .now
        wakeTime = defaults.object(forKey: "wakeTime") as? Date ?? fallback
        isOn = defaults.bool(forKey: "isOn")
    }

    // MARK: Lifecycle

    func start() async {
        isAuthorized = manager.authorizationState == .authorized
        refreshStatus()
        // Keep the status line right even if alarms changed while the app was closed.
        // (We deliberately don't stop a ringing alarm here: if Daybreak was left open
        // overnight, that would silence the alarm the moment it starts.)
        for await _ in manager.alarmUpdates {
            refreshStatus()
        }
    }

    func wokeUp() {
        withAnimation(.easeInOut(duration: 0.6)) { showGoodMorning = true }
    }

    func backToAlarm() {
        withAnimation { showGoodMorning = false }
    }

    /// If an alarm is ringing, stop it and show the morning screen.
    func stopRingingAlarms() {
        guard let alarms = try? manager.alarms else { return }
        let ringing = alarms.filter { $0.state == .alerting }
        guard !ringing.isEmpty else { return }
        for alarm in ringing { try? manager.stop(id: alarm.id) }
        wokeUp()
    }

    // MARK: Scheduling

    /// Called whenever the time or the on/off switch changes.
    func apply() async {
        cancelAll()
        guard isOn else {
            refreshStatus()
            return
        }
        guard await authorize() else {
            isOn = false
            return
        }
        let parts = Calendar.current.dateComponents([.hour, .minute], from: wakeTime)
        let everyDay = Alarm.Schedule.relative(.init(
            time: .init(hour: parts.hour ?? 7, minute: parts.minute ?? 0),
            repeats: .weekly([.monday, .tuesday, .wednesday, .thursday, .friday, .saturday, .sunday])
        ))
        await schedule(everyDay)
    }

    /// For testing on the phone: rings one minute from now.
    func ringInOneMinute() async {
        guard await authorize() else { return }
        await schedule(.fixed(Date.now.addingTimeInterval(60)), isTest: true)
    }

    private func schedule(_ schedule: Alarm.Schedule, isTest: Bool = false) async {
        let id = UUID()
        let alert = AlarmPresentation.Alert(
            title: "Good morning. Your games are ready",
            secondaryButton: AlarmButton(text: "Open Daybreak", textColor: .white, systemImageName: "sunrise.fill"),
            secondaryButtonBehavior: .custom
        )
        let attributes = AlarmAttributes<DaybreakAlarmData>(
            presentation: AlarmPresentation(alert: alert),
            metadata: DaybreakAlarmData(),
            tintColor: Color.daybreakOrange
        )
        let configuration = AlarmManager.AlarmConfiguration<DaybreakAlarmData>.alarm(
            schedule: schedule,
            attributes: attributes,
            stopIntent: OpenDaybreakIntent(alarmID: id.uuidString),
            secondaryIntent: OpenDaybreakIntent(alarmID: id.uuidString),
            sound: .default
        )
        do {
            _ = try await manager.schedule(id: id, configuration: configuration)
            statusText = isTest ? "Test alarm rings in about a minute. Lock your phone." : ""
            if !isTest { refreshStatus() }
        } catch {
            statusText = "Couldn't set the alarm: \(error.localizedDescription)"
        }
    }

    private func cancelAll() {
        guard let alarms = try? manager.alarms else { return }
        for alarm in alarms { try? manager.cancel(id: alarm.id) }
    }

    private func authorize() async -> Bool {
        switch manager.authorizationState {
        case .authorized:
            isAuthorized = true
        case .denied:
            isAuthorized = false
            statusText = "Alarms are off for Daybreak. Turn them on in Settings, Apps, Daybreak."
        case .notDetermined:
            let state = try? await manager.requestAuthorization()
            isAuthorized = state == .authorized
            if !isAuthorized { statusText = "Daybreak needs permission to ring your alarm." }
        @unknown default:
            isAuthorized = false
        }
        return isAuthorized
    }

    private func refreshStatus() {
        guard isOn else {
            statusText = "Alarm is off"
            return
        }
        statusText = "Rings every day at \(wakeTime.formatted(date: .omitted, time: .shortened))"
    }
}

extension Color {
    static let daybreakOrange = Color(red: 1.0, green: 0.357, blue: 0.122)
    static let daybreakNight = Color(red: 0.141, green: 0.071, blue: 0.227)
    static let daybreakGold = Color(red: 1.0, green: 0.773, blue: 0.192)
}

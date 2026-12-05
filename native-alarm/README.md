# Daybreak native alarm (proof of concept)

A tiny iPhone app that shows the real Daybreak alarm can work. It is separate from the hackathon web app (`index.html` in the repo root is untouched).

What it does:

- You pick a wake-up time in Daybreak and switch the alarm on.
- It rings like the Clock app: full-screen on the lock screen, through Silent mode and Focus, using Apple's **AlarmKit**.
- **No snooze.** The alarm has no snooze button.
- The alarm shows an **Open Daybreak** button. Tapping it (or using Stop) turns the alarm off and opens Daybreak on a "Good morning" screen. Opening Daybreak any other way while it rings also turns it off.
- A **Test: ring in 1 minute** button so you don't have to wait until morning.

It's a proof of concept: the "Good morning" screen is a placeholder where "who's up" and today's games would go.

## What you need

- A Mac with **Xcode 26** or later (free on the Mac App Store).
- An iPhone on **iOS 26** or later (Settings, General, About, iOS Version).
- A USB cable for the phone.
- Your Apple ID. A free account is fine; you don't need the paid developer program.

Use a real phone to hear how it actually rings on the lock screen and in Silent mode.

## Run it on your iPhone (about 10 minutes the first time)

1. **Get the code.** On GitHub, open the repo, click **Code**, then **Download ZIP**, and unzip it. (Or `git clone` it.)
2. **Open the project.** In the unzipped folder, open `native-alarm`, then double-click `Daybreak.xcodeproj`. Xcode opens.
3. **Sign in to Xcode.** Menu bar: **Xcode, Settings, Accounts**, click **+**, choose **Apple ID**, and sign in.
4. **Set up signing.**
   - In the left sidebar click the blue **Daybreak** project icon at the top.
   - Under **Targets** pick **Daybreak**, then open the **Signing & Capabilities** tab.
   - Tick **Automatically manage signing**.
   - **Team**: pick your name (it will say "Personal Team").
   - **Bundle Identifier**: change `com.CHANGEME.daybreak` to something only you use, for example `com.emily.daybreak`. A red error about the identifier means it's taken; add a few letters and try again.
5. **Plug in your iPhone** and unlock it. If the phone asks "Trust This Computer?", tap **Trust**.
6. **Turn on Developer Mode** on the phone (first time only): Settings, Privacy & Security, scroll to the bottom, **Developer Mode**, switch it on. The phone restarts; confirm when asked.
7. **Pick your phone** in the device menu at the top of the Xcode window (next to the word Daybreak), then press **Run** (the play button, or Cmd R).
8. **Trust yourself as a developer** (first time only). If the phone says "Untrusted Developer": Settings, General, **VPN & Device Management**, tap your Apple ID under Developer App, tap **Trust**. Then press Run in Xcode again.

Daybreak is now on your home screen. With a free Apple ID it keeps working for 7 days; after that, plug in and press Run again.

## Try it

1. Open Daybreak and tap **Test: ring in 1 minute**. Allow alarms when iPhone asks.
2. Lock the phone and flip the Silent switch on if you like.
3. After a minute it rings full-screen. There is no snooze. Tap **Open Daybreak** (unlock if asked) and you land on "Good morning", with the alarm off.
4. For a real morning: pick a time on the wheel and switch **Alarm** on. It repeats every day until you switch it off.

## How it works

| File | What it does |
| --- | --- |
| `Daybreak/AlarmModel.swift` | Asks permission, schedules a daily AlarmKit alarm at your time (or a one-off test in 1 minute), stops a ringing alarm when you open the app |
| `Daybreak/OpenDaybreakIntent.swift` | Runs when you tap the alarm's buttons: opens Daybreak, stops the alarm, shows Good morning |
| `Daybreak/SetAlarmView.swift` | The set-alarm screen |
| `Daybreak/GoodMorningView.swift` | Placeholder morning screen |
| `Info.plist` | The permission text iPhone shows (`NSAlarmKitUsageDescription`) |

Notes:

- AlarmKit always provides a system Stop control; apps can't remove it. In this build Stop is also wired to open Daybreak. Whether iOS opens the app from Stop as well as from the Open Daybreak button is something to check on the phone.
- No widget extension is included. Apple only requires one for alarms with a countdown or snooze, which Daybreak doesn't have.
- This was written without a Mac, so it hasn't been compiled yet. If Xcode shows an error on first build, copy it into the project chat and it can be fixed quickly.

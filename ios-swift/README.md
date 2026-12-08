# BonaMind for iPhone — SwiftUI

A native SwiftUI port of BonaMind's iPhone screens. It is a sibling to the
React/Capacitor app in `bonamind-web/`, not a replacement: the web app, the
Capacitor project in `bonamind-web/ios/`, and `mobile/` are untouched.

The screens, copy, sample workspace and visual language come from
`bonamind-web/src/components/ios/` and
`bonamind-web/src/styles/ios-native.css`. Every number in the preview — 9 due
cards in Neuroscience, 14 in Spanish, a 12-day streak — appears here too.

## Requirements

- macOS with Xcode 16 or newer (iOS 17 deployment target)
- [XcodeGen](https://github.com/yonaskolb/XcodeGen): `brew install xcodegen`
- An iPhone simulator, or a device with a development team

## Run it

```bash
cd ios-swift
bash Scripts/generate.sh
open BonaMind.xcodeproj
```

Choose an iPhone simulator and Run. The project file is generated and ignored
by git; re-run the script after adding or deleting a source file.

From the command line:

```bash
xcodebuild \
  -project BonaMind.xcodeproj \
  -scheme BonaMind \
  -destination 'platform=iOS Simulator,name=iPhone 16' \
  build
```

Tests (scheduler formatting, deck statistics and the Linnea helpers):

```bash
xcodebuild test \
  -project BonaMind.xcodeproj \
  -scheme BonaMind \
  -destination 'platform=iOS Simulator,name=iPhone 16'
```

The app builds and runs without an Apple Developer account on the simulator.
Running on a physical iPhone needs a team in Signing & Capabilities; the bundle
identifier is `com.bonamind.swiftui`.

## What is here

| Area | Files |
| --- | --- |
| Shell | `App/BonaMindApp.swift`, `App/RootView.swift`, `Screens/WelcomeView.swift` |
| Today | `Screens/TodayView.swift`, `Components/ActivityRings.swift` |
| Library | `Screens/LibraryView.swift`, `Screens/DeckDetailView.swift` |
| Study | `Screens/StudyView.swift`, `Screens/Study/StudySessionView.swift` |
| Settings | `Screens/SettingsView.swift`, `Components/ChoiceSheet.swift` |
| Prof. Linnea | `Screens/LinneaChatView.swift`, `Screens/Linnea/` |
| Design system | `Design/Theme.swift`, `DeckGradient.swift`, `Haptics.swift` |
| Models | `Models/` — workspace, scheduler, session, preferences |
| Tests | `BonaMindTests/` |

The five tabs are Today, Library, Study, Linnea and Settings, in that order. A
hidden system tab bar sits behind a floating 64pt glass bar; large titles and
toolbar buttons are native, and the study session is a full-screen cover.

## Design and behaviour notes

- **System font, dark only.** `UIUserInterfaceStyle` is `Dark`; the palette,
  spacing and hairlines mirror the CSS tokens in `ios-native.css`.
- **Sample workspace.** Decks, cards, streak and the Neuroscience conversation
  are local and deterministic. There is no Supabase session, AI stream, FSRS-6
  engine or billing in this target.
- **Study scheduling.** Cards move through a small preview scheduler
  (`StudyScheduler.previewIntervals`) whose labels match `formatInterval` in
  `@bonamind/core` (`10m`, `1d`, `3w`, `3mo`, `1.5y`). It is isolated so the
  real scheduler can replace it without touching a view.
- **Settings persist** through `@AppStorage` using the shared `bonamind_*`
  keys. Card style, daily goal, voice, reminders and the Linnea chat mode
  survive relaunches. Reduce Motion is honoured by the orb, flips and stack
  animations.
- **Voice.** Talk mode uses `SFSpeechRecognizer` while the button is held;
  read-aloud and captions use `AVSpeechSynthesizer`. Both are optional and
  fail politely, with the keyboard as the fallback. Usage strings are in
  `BonaMind/Info.plist`.
- **Missing web-owned destinations** (deck generation, classes, study tools,
  billing, privacy policy) show an explanatory alert rather than a dead end.

## Deliberately out of scope

Signing and provisioning, push notifications, StoreKit, live AI replies,
account sync, deck generation and the FSRS-6 engine remain in the web app.
Linnea's replies here are a small local sample so every screen can be used
offline; the view boundary is shaped so a real chat service can be dropped in.

## Verification

There is no Swift toolchain on the Windows workstation where this port was
written. The CI workflow in
`.github/workflows/ios-swift.yml` generates the project and runs the unit
tests on a macOS runner. Until that workflow is green (or the app has been run
in Xcode), treat visuals and compile status as unverified.

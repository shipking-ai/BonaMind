# Changelog

All notable changes to BonaMind will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Fixed

- **The subscribe page no longer flashes after signing in.** People with a plan
  saw it for a moment before their dashboard, because the app used "no plan"
  from before they signed in until the server answered

## [2.4.0] - 2026-12-29

### Added

- **Continue with Google** in the iPhone and Android apps. Google's page opens
  in the phone's browser sheet and returns to the app signed in
- **Continue with Google and Notion** in the Windows app. The page opens in your
  browser and returns to the app signed in
- **App Store preparation for the iPhone app**: Sign in with Apple (hidden until
  the signed build turns it on), Apple's privacy file, a manual workflow that
  signs the app and sends it to TestFlight, and the store page's text and answers
- **The iPhone app asks before using AI.** The first time, it says what is sent
  and which companies get it. Nothing is sent until you allow it, and you can
  turn it off in Settings

### Fixed

- **Dictation in the chat**: spoken words now land in the message box, whether you
  tap to stop or the phone stops by itself after a pause. They used to be thrown
  away because they arrive just after listening ends. The phone apps no longer open
  the microphone twice, and the iPhone chat shows all your words as it hears them
  and says so when the microphone or speech recognition is off
- **The iPhone notebook's opening sentence** sits on the page's lines, which used
  to run through it
- **Study cards on lined paper**: the words now sit on the lines, on both sides
  of the card and while a long card scrolls, in the iPhone app and on the
  website. Text centred on the card used to land between the lines or across them
- **Your profile picture** now shows on the iPhone app's Today and Settings
  screens, which only drew initials. A picture you uploaded is also kept when
  you sign in with Google, instead of being replaced by Google's photo
- **The admin revenue report** showed every figure as zero, because it asked
  Stripe for more subscriptions at once than Stripe allows. It now reads them
  all, and says so when Stripe can't be reached
- **The 7-day grace period after a failed payment** is counted from the first
  failure. Each time Stripe retried the card and failed, the 7 days started
  again

## [2.3.9] - 2026-12-21

### Changed

- **Suggestion buttons in chat** are written by Prof. Linnea for the
  conversation you are having, on every platform. The iPhone layout, which had
  none after the first message, now shows them too

### Fixed
- **Quizzes in chat** can be tapped. Prof. Linnea's A) to D) questions were
  never picked up, and numbered lists could be mistaken for one. A tapped
  answer is only marked right or wrong once she has checked it
- **Flashcards Prof. Linnea suggests** can all be saved to your deck. When she
  suggested two or three, the extra ones showed up as code in her message, and
  the save button did nothing
- **AI answers** can fall back to OpenRouter's free models again; the ones named
  before were retired. Only models that don't train on your content are used
- **Every screen fits every window**, from the smallest phones to large monitors,
  sideways phones, foldables and enlarged text. In particular:
  - Prof. Linnea's message box is no longer off the bottom of the screen on
    iPhones, small phones and phones held sideways, long messages no longer
    slide the chat sideways, and its menu and history open in front of the page
  - the Study, Share and Delete buttons on a deck, and the buttons at the top
    of a study session, stay on screen on phones
  - long words and long answers on a flashcard wrap or scroll instead of being
    cut off
  - pages and buttons keep clear of the notch and the home bar
- **Windows app** windows can be made much smaller (500 x 480), so BonaMind can
  sit beside another app on a laptop screen
- **Memory sparks** say what is on the card. The AI voice made things up when a
  card had symbols or code in it; cards are now turned into plain words first
- **Read-aloud** stops when you reveal, rate or close a card, instead of talking
  over the next one
- **Prof. Linnea's messages** show bold, italic and code properly instead of
  leaving `**` and backticks in the text

## [2.3.8] - 2026-12-16

### Added
- **Windows app: Microsoft Store package** - BonaMind for Windows can now be
  published in the Microsoft Store, which installs it without the "Windows
  protected your PC" warning and keeps it up to date
- **Personal review schedule** - once you have about 400 reviews, BonaMind
  fits the FSRS-6 scheduler to how you actually remember, and uses the fit
  only if it predicts your recall better than the defaults
- **Android app** has its own study session screen

### Fixed
- **Flashcards on the website** flip when you click them again, not only when
  you press the space bar
- **Subscriptions** are confirmed by Stripe again, so paying customers keep
  their access, and Settings always opens billing to change or cancel a plan
- **Deleting an account** now also cancels its subscription, and says so when
  something went wrong instead of reporting success
- **Subscribing again** while a subscription is still running restores access
  instead of starting a second one; the free trial is once per account
- **Android app** tapping a notification opens the app directly, without an
  "Open with" prompt
- **Android app** release builds now include the Firebase config, so push
  notifications can work once the Firebase project is set up
- **iPhone app** no longer crashes when you open "New course" to create a
  course
- **Android app** reading aloud no longer stops partway through a very long
  text when a sentence ends exactly at the speech engine's length limit
- **Wear OS app** can now receive decks from the phone: it uses the phone
  app's package name, which the watch connection and Google Play both require
- **Wear OS app** cards you grade on the watch while the phone app is closed
  are no longer lost: the phone keeps them until the app has saved them

## [2.3.7] - 2026-11-11

### Added
- **Forgot password?** on the sign-in form
- **Chat** - switching history saving off offers to delete the copies
  already saved online

### Changed
- **Website sign-in** uses Supabase's code flow (PKCE). A reset or
  confirmation link has to be opened in the browser that asked for it
- **Live notifications and shared study rooms** use private channels. The
  installed apps need this release to keep receiving them
- **Account emails** (password reset, sign-up confirmation and the rest) are
  BonaMind's, sent from noreply@mail.bonamind.app
- **Privacy policy** names every outside service that receives user data;
  store listings and import options describe only what the app does

### Fixed
- **Password reset links** open "Set a new password" instead of the landing
  page, and an expired link says so
- **Open tabs** reload once after a new release instead of failing to load
  parts of the app
- **Offline reviews** sync, the deck cache refreshes, and chat sync is back
- **Large decks** load and count every card past the first 1,000
- **Exports and Reset progress** do what they say; session pacing goes the
  way its labels say; Prof. Linnea's app guide links to pages that exist
- **Version** shows the real version everywhere
- **Leagues** show your league's real names; the demo leaderboard is gone
- **Plan** shown from the account's billing record on every screen
- Security fixes

### Removed
- The Schoology integration, which never worked, and the made-up rating in
  the site's search data

## [2.3.6] - 2026-10-19

### Added
- **Windows app: Updates in Settings** - the installed version, Check for
  updates and Restart and update (About was unreachable in the app)

### Changed
- **Windows app** - Quick Review is a small paper index card (handwritten
  answer, ink buttons) and "Drop to make a course" is paper and ink,
  matching the rest of the Windows look

### Fixed
- **Courses made from a file** are named after it without the extension
  ("Water cycle Flashcards", not "water-cycle.pdf Flashcards")
- **Generator** - switching Quiz to Flashcards no longer drops the topic or
  a file handed in from Explorer or a drop
- **Windows app** - the tray's Quick review item shows the current
  shortcut; Quick Review no longer offers cards already studied in the
  main window

## [2.3.5] - 2026-10-18

### Fixed
- **PDF import (every platform)** - every PDF failed with "Failed to
  extract text from PDF": pdf.js's worker was loaded from unpkg under a
  name pdf.js 4+ no longer publishes. The worker now ships in the app
- **Windows app: generating a course** always failed ("check your
  connection"): AI requests carried two extra headers the API's CORS rules
  didn't allow from the app. The app stops sending them and the API accepts
  them, so installed copies work again once the site deploys
- **Windows app: Start with Windows** opened the window at sign-in instead
  of starting quietly in the tray (the window-state plugin restored
  "visible")

## [2.3.4] - 2026-10-18

### Fixed
- **Windows app: Quick Review** - cards rated in the panel now update
  Today, the Library and the tray count straight away, instead of after a
  restart

## [2.3.3] - 2026-10-18

### Fixed
- **Windows app: Quick Review** - opening it froze the whole app (the
  panel was built on the thread WebView2 needs to finish it), and once
  that was fixed it showed an old "Page not found": the panel loaded from
  http://tauri.localhost instead of the main window's https origin, so it
  had no sign-in and an old service worker served a stale app

## [2.3.2] - 2026-10-18

### Fixed
- **Windows app** - when another app already owns the Quick Review
  shortcut (Ctrl+Alt+Space), Settings now says so and asks for another,
  instead of showing a shortcut that does nothing
- **Windows app** - the window title on launch says "Today · BonaMind"
  rather than "BonaMind"

## [2.3.1] - 2026-10-18

### Fixed
- **Windows app, light mode** - the Quick Review shortcut, its Change
  button and the Start with Windows switch in Settings, and the selected
  Study Coach / Companion pill in Prof. Linnea, were nearly invisible
- **Windows app** - the Library says "1 card due", and the window title on
  Today says "Today"

## [2.3.0] - 2026-10-18

### Changed
- **Windows app look** - paper and ink instead of generic cards: a command
  bar, plain lists with columns and a status bar; warm paper (light) and a
  warm desk (dark); serif headlines; study sessions on a ruled index card
  with the answer in handwriting. The title bar matches the app's theme

## [2.2.0] - 2026-10-16

### Added
- **Windows app: its own simple layout** - a Windows 11-style sidebar
  (Today, Library, Create, Prof. Linnea, Settings) that collapses with ☰ or
  Ctrl+B; a Today screen with what's due and one Start review button; a
  searchable Library with a right-click menu; study sessions inside the
  window driven by the keyboard (Space, 1–4, Esc); and the app, window and
  title bar following Windows light or dark mode

### Changed
- **Windows app** uses the normal Windows mouse pointer instead of the
  website's custom cursor

## [2.1.0] - 2026-10-16

### BonaMind rename

- **AuraMind is now BonaMind, and Prof. Aura is now Prof. Linnea** - on <!-- legacy-name: ok -->
  every screen, notification, store listing and doc, across the website,
  Android, Wear OS, iOS and Windows apps
- **Saved data moves with you** - settings, reminders, XP, streaks,
  achievements, consent choices, queued offline reviews and placed widgets
  and watch tiles carry over to the new names on first launch; nothing is
  deleted
- **New `bonamind://` links** - every app now sends `bonamind://` links, and
  older links still open the app
- **Permanent names stay** - the app ID `com.auramind.app` and a few stored
  names are kept on purpose so installs, updates and settings survive (see
  `scripts/check-brand.mjs`)
- **Brand guard in CI** - `scripts/check-brand.mjs` fails a PR that brings
  an old name back outside its allow-list

### Added
- **Community tab in the Library** - browse decks other learners published
  (search, category, popular/newest) and add one to your library. Adding
  forks the deck on the server, so the copy and its cards are yours. Shows a
  real empty state instead of the hard-coded demo decks the old browse code
  fell back to
- **Windows app** - a new Tauri 2 desktop app around the bundled web build:
  its own window that remembers its size, one instance at a time, outside
  links (including checkout) opening in the browser, and signed auto-updates
  from GitHub Releases with an in-app "Restart and update" prompt. Replaces
  the retired June desktop build
- **Windows app, full desktop integration** - tray with the due count,
  taskbar badge, study reminders as Windows notifications with Quick
  review / Later, a Quick Review corner window on Ctrl+Alt+Space, drag a
  file onto the window (or right-click it in Explorer) to make a course,
  `bonamind://` links, a navy Windows 11 title bar and no white flash on
  launch
- **Classroom portal** - teachers create classes, students join with a
  6-character code or deep link, and teachers assign decks and
  multiple-choice quizzes graded on the server, with per-student progress
  and most-missed terms. Every write goes through a SECURITY DEFINER RPC
- **Memory sparks** - cards that are fading (not yet forgotten) resurface
  as in-app pop-ups, native notifications, and cards mixed into study
  sessions, all driven by one FSRS-based scheduler
- **Onboarding flow** - role and topic, with a starter deck created before
  the paywall so the library is never empty
- **Tester role** - an internal QA role that skips the paywall with no
  staff powers
- **Unified admin hub** - every `/admin/*` page in the dashboard shell, a new
  Overview and Settings page, a working notification panel, and review
  charts built from real `card_reviews` history
- **Push sender** - FCM HTTP v1 sender, admin `POST /api/push/send`, and a
  daily due-card reminder; dormant until Firebase credentials are set
- **Voice on Android** - read-aloud and spoken-answer listening through
  native plugins (the WebView has no Web Speech API), spoken reminders,
  and natural AI voices with the device voice as fallback
- **iOS app** - Capacitor 8 project built unsigned in CI, with an
  iOS-native design, Prof. Linnea chat (Talk / Notebook / Cards), the study
  session as a Live Activity, and Siri / Shortcuts ("quiz me", "what's
  due"). A public sample-data preview builds with `npm run build:ios-preview`
- **Android 16 Live Update** for study sessions, plus launcher shortcuts,
  a Quick Settings tile, deck pinning, and a Material shell
- **Desktop web extras** - Study Float (an always-on-top review window),
  a Windows 11 widget board widget, and on-device key-idea / translation
  with Chrome's built-in AI
- **Scroll-reactive aurora** - depth parallax and hue drift on the
  dashboard, landing hero, and Android aura; off under reduced motion
- **"Accept only necessary"** option on the cookie banner
- **Admin bulk email** - the endpoint now sends through Resend with
  per-recipient `{sent, failed}` accounting instead of logging and
  reporting a fake success
- **Cookie-consent banner** - one-time, non-blocking; analytics init
  skips until Accept, Decline keeps it off, legacy Settings opt-outs
  are honored silently

### Changed
- **Scheduler is now the official `ts-fsrs` (FSRS-6)** - see Fixed.
  Per-user FSRS tuning is ignored until it is rebuilt for FSRS-6
- **Employees get free access in the app** - the server already let them use
  AI for free while the UI showed them the paywall; both now agree, and a
  test fails if the client and server role lists drift
- **CI runs on Node 22 and 24**; Node 20 (end of life) was dropped
- Reminders sync at app start as well as from Settings
- Turnstile is disabled and OAuth buttons hidden inside the native apps
- Unused files, routes and dependencies removed, including the legacy
  unentitled chat endpoint and the learning-paths feature

### Fixed
- **Forking a marketplace deck always failed** - it selected a `cards.image`
  column that doesn't exist, and would have copied zero cards anyway (RLS
  hides other users' cards from the client). Forking is now one server-side
  RPC, and `fork_count` can no longer be bumped without actually forking
- **Download page offered installers that don't exist** - the macOS and
  Linux buttons 404'd and the Windows one served an unmaintained June build
  of the removed Tauri app. The page now explains installing the web app
  from the browser, shows Android as in closed testing, and no longer
  publishes the internal store-submission checklist
- **FSRS intervals were ~140x too long** - the hand-written scheduler
  mis-mapped grades, so "Hard" could schedule a card 100 years out. Replaced
  with `ts-fsrs`; a migration reset the schedules it had written
- **Weekly league XP double-counted** - now added once, written only through
  the `increment_weekly_xp` RPC
- **Memory sparks** ignored the global gap between sparks, and re-plans
  used up the daily cap
- **Review ratings of 5 rejected** - `record_card_review` still capped
  at 0..4 after the table went 0..5; Easy/perfect-recall reviews 22000'd
- **Session replay lost re-graded cards** - `card_reviews` kept one row
  per card, so a later re-grade moved the row out of the earlier
  session's time window; the table now stores one row per review with
  a `(user_id, card_id, reviewed_at)` idempotency key for offline retry
- **Payment-success email showed no billing date** - it read
  `invoice.next_payment_attempt`, null on success; now uses the
  subscription's `current_period_end`
- **Undeclared `zod` dependency** - imported by the API but only present
  via lockfile residue and local hoisting; CI's clean install failed.
  Now declared at the last locked 3.22.4
- **E2E auth tests hung on `networkidle`** - Turnstile holds a
  challenges.cloudflare.com connection open; those tests wait on
  `domcontentloaded` plus locator assertions instead

### Security
- **Cross-user card injection** - `cards` had two permissive policies per
  command that OR'd together, so a user could insert or move their own card
  into another user's deck (where the owner would then see and study it),
  and a deck owner could reassign a card to another user. Every command now
  requires both card and deck ownership. The same migration drops leftover
  public league policies that let signed-out visitors list every user id
  and weekly XP
- **Admin user list and export trusted `user_metadata`** - role and plan
  were read from fields any user can set, so a free account could appear to
  staff as an admin on Pro. Both now come from `app_metadata`. The CSV
  export also escapes cells and neutralises leading `=`/`+`/`-`/`@`, so a
  user-chosen name can no longer run as a spreadsheet formula
- **Admin oracle closed** - any signed-in user could call `is_admin(uuid)` /
  `is_super_admin(uuid)` to learn whether an account was an admin. Client
  EXECUTE revoked; the `audit_events` policy uses `current_user_is_admin()`
- **Client role came from `user_metadata`** - one `auth.updateUser` call
  could set `role: 'admin'` and unlock the paywall in the UI. Roles now come
  from `app_metadata` only, on client and server alike
- **Metadata wiped on billing events** - `updateUserById` replaces
  `app_metadata` wholesale, so a purchase or dunning event could demote
  staff. Every call site now merges the existing metadata
- **Classroom writes are RPC-only**, and a student can no longer copy
  another user's private deck through an assignment
- **Production dependency audit is clean** in the app, API, and root
- **`fetch-url` / `fetch-youtube-transcript` required no auth** - open
  fetch-and-parse proxy behind only IP rate limiting; both now require
  the session bearer token, which the generator screens send
- **Transcription skipped entitlement** - any signed-in free account
  could spend server Whisper budget; now gated like chat (402)
- **Realtime-notify edge function authenticated** - previously broadcast
  any payload to any user's channel; fail-closed shared secret, and 11
  unused legacy edge functions (open Groq proxy, open email relay,
  hard-coded test secret) deleted

## [2.0.0] - 2026-09-09

First release published to Google Play (closed testing). Android ships from
the same React source via Capacitor 8.

### Added
- **FSRS v5** - replaced SM-2 with the Free Spaced Repetition Scheduler
- **AI provider failover** - Groq -> Cerebras -> Gemini -> OpenRouter, all
  OpenAI-shaped, so a spent free tier degrades to another free tier instead of
  an outage. A 4xx that would fail identically everywhere does not fail over
- **Puter.js fallback** - user-pays in-browser AI offered when every server
  provider is rate limited
- **AI fact-checking**, **Anki export**, **offline study** (IndexedDB with a
  sync queue), **PWA install**, **data export**, **cookie consent**
- **Cloudflare Turnstile** on captcha-gated Supabase auth calls
- **Android home-screen widget** - 2x2 RemoteViews showing cards due, fed by
  the web layer through Capacitor Preferences so FSRS stays in one place
- **Editorial design system for Android** - a token layer over the platform
  styles: a real mobile type scale, three radii, one hairline, and a full-bleed
  hero. Replaces a look assembled from ad-hoc values
- **Haptics on the study loop** - the card flip and session completion, which
  had none, alongside the existing rating feedback
- **Press feedback** - controls dip on touch, behind prefers-reduced-motion
- **3D card flip** - a shell rotates the card while the tilt continues
  underneath, replacing a crossfade
- **SEO** - Open Graph, Twitter Cards and JSON-LD structured data
- **Loading skeletons** and a custom 404 page
- **Environment validation** - fail fast on missing required variables
- **Security headers** - CSP, HSTS, X-Frame-Options

### Changed
- **Entitlement moved to `app_metadata`** - see Security
- **Reminders sync at app start**, not only while the Settings screen is open,
  so a schedule can be repaired without visiting Settings
- **Service worker no longer runs on native** - see Fixed
- **Streak derived from `study_sessions`** rather than a profile column
- **Android release pipeline** - versionCode from CI run number, closed-track
  uploads, and a release status input (draft until the first publish)
- Socratic tutoring - Prof. Aura guides toward an answer rather than stating it
- Header avatar shows the account picture rather than initials
- The signed-in email is masked in Settings, revealed on tap

### Fixed
- **Rate limiting never applied.** `applyMiddleware` was called without
  `await`, so every request proceeded before the limiter resolved
- **Daily reminders fired once and never again.** Capacitor treats an `on`
  pattern as one-shot unless `repeats` is set; the OS held every reminder with
  `repeats: false`
- **Service worker served the previous release's JavaScript.** Capacitor's
  origin never changes, so a registered worker survives app updates and
  answered navigations from its own precache. Assets already ship in the APK,
  so the precache could only ever serve an older copy of a local file
- **Two loading screens on launch** - the splash now holds until the app can
  render instead of handing off to a second, differently-styled loader
- **Android AI calls resolved against the device** rather than the API host
- **`card_analytics` leaked every user's cards** - the view ran as its owner
- Chat header overflowed the viewport on 412px phones; section headings
  collided with their subtitles; tap targets below 40px
- CSP blocked the Google Fonts stylesheet and the PostHog scripts

### Security
- **Paywall bypass.** `subscription_status` lived in `user_metadata`, which a
  signed-in user can write directly, so any account could grant itself a
  permanent subscription. Entitlement now reads `app_metadata`, writable only
  with the service-role key, with no fallback
- **Client bundle published every `VITE_` variable.** A dynamic
  `import.meta.env[name]` lookup defeats Vite's per-variable substitution and
  inlines the whole env object. Reads now go through a static allowlist
- `anon` could execute all 18 SECURITY DEFINER functions over PostgREST
- `search_path` pinned on public functions
- Turnstile added to auth


## [1.0.0] - 2026-01-15

### Added
- Initial release of BonaMind
- AI-powered flashcard generation (Groq, OpenRouter, Local AI)
- Spaced repetition with SM-2 algorithm
- Study modes: Flashcard review, Quiz, Study Buddy chat
- Supabase authentication and database
- Stripe subscription management
- Dashboard with analytics and progress tracking
- Import from Anki, Notion, Obsidian, PDF, PPTX
- Responsive design for desktop and mobile
- Dark/light theme support
- Gamification with streaks and achievements
- PostHog analytics integration

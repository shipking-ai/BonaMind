# App Store: what to enter, and what is left

Everything for the iPhone app's App Store page. The text lives in
`listings/en-US/`; `src/__tests__/iosAppStore.test.ts` checks it fits Apple's
limits. Rules were read on Apple's site on 2026-12-29.

## Before submitting

Apple would probably reject the app until these are done.

- [x] **Ask before sending anything to an AI company** (guideline 5.1.2(i)).
      The app asks the first time an AI feature is used, and Settings can turn
      it off. A new function that contacts an AI company must await
      `requireAiConsent()` (`src/lib/aiConsent.ts`), and a new company must be
      named in `IOSAiConsent.tsx` and in the privacy policy.
- [ ] **Decide how the iPhone app sells subscriptions.** See Payments below.
- [ ] **Revoke Apple's token when an account is deleted.** Apple asks this of
      apps with Sign in with Apple. It needs a Sign in with Apple key on the
      server, and the authorization code saved at sign-in.
- [ ] **CastleRock's name** on the website, privacy policy and terms (#258).
- [ ] **An account for Apple's reviewer**, already subscribed and with a few
      decks. Enter it in App Store Connect only, never in this repository.
- [ ] **iPad.** The app is set to run on iPad, so Apple also wants 13-inch iPad
      screenshots and tests it there. Either check the layout on iPad, or make
      the first version iPhone only (`TARGETED_DEVICE_FAMILY = 1`). Support
      for iPad can be added later but not taken away.

## Payments

`/subscribe` in the iPhone app shows the plans and opens Stripe in Safari.

- **United States:** guideline 3.1.1(a) allows links to other ways to pay.
- **Everywhere else:** it isn't allowed. Guideline 3.1.3(b) lets people use a
  subscription bought on the website only if the app also sells it as an
  in-app purchase.

So either launch in the United States only, or add Apple's in-app purchase.

## One-time setup, once the membership is approved

1. **App ID.** [Identifiers](https://developer.apple.com/account/resources/identifiers/list)
   → **+** → App IDs → App. Bundle ID `com.auramind.app`, with **Sign In with
   Apple** ticked. Add a second for `com.auramind.app.widgets`.
2. **App.** [App Store Connect](https://appstoreconnect.apple.com/apps) → **+**
   → New App → iOS, bundle ID `com.auramind.app`.
3. **API key.** App Store Connect → Users and Access → Integrations → App Store
   Connect API → **+**, with the **Admin** role. The `.p8` file downloads once.
4. **GitHub secrets.** [Actions secrets](https://github.com/shipking-ai/BonaMind/settings/secrets/actions):

   | Secret | Where it is |
   |---|---|
   | `APPLE_TEAM_ID` | [Membership details](https://developer.apple.com/account#MembershipDetailsCard) |
   | `ASC_KEY_ID` | next to the key |
   | `ASC_ISSUER_ID` | above the list of keys |
   | `ASC_KEY_P8` | everything inside the `.p8` file |

5. **Supabase.** Authentication → Providers → Apple → on, with
   `com.auramind.app` as the client ID. An app-only setup needs no secret key.
6. **Hidden email addresses.** Someone can sign in with an address that Apple
   forwards. Apple only forwards mail from senders listed under
   [Services](https://developer.apple.com/account/resources/services/configure),
   so add `bonamind.app` and `send.bonamind.app`.
7. **A device.** If the first build says the team has no devices, register one
   iPhone under [Devices](https://developer.apple.com/account/resources/devices/list).

Then run **iOS TestFlight** on GitHub's Actions page. It has never been run, so
expect the first try to need fixing.

## App information

| Field | Value |
|---|---|
| Name (30) | `listings/en-US/name.txt` |
| Subtitle (30) | `listings/en-US/subtitle.txt` |
| Category | Education; second: Productivity |
| Privacy policy | https://bonamind.app/privacy |
| Support link (required) | https://bonamind.app/about, which has the contact email |
| Promotional text (170) | `listings/en-US/promotional_text.txt` |
| Description (4000) | `listings/en-US/description.txt` |
| Keywords (100 bytes) | `listings/en-US/keywords.txt` |
| Copyright | the company's legal name, once #258 is settled |
| Price | Free |

## App Privacy answers

These match `bonamind-web/ios/App/App/PrivacyInfo.xcprivacy`. Change both
together. Nothing is used for tracking.

| Data | Linked to the person | Used for |
|---|---|---|
| Name, email address, user ID | Yes | App functionality |
| Photos (profile picture, photos of notes) | Yes | App functionality |
| Audio (dictation, recordings) | Yes | App functionality |
| Other user content (cards, notes, chat) | Yes | App functionality, personalization |
| Product interaction (reviews, streaks) | Yes | App functionality, personalization |
| Purchase history (subscription status) | Yes | App functionality |

The iPhone builds have no PostHog or Sentry key, so they collect no analytics
or crash data. Adding either changes these answers.

## Age rating

Answer Apple's questions from these facts: no violence, sexual content, drugs,
gambling or ads. It has an AI chat. Leagues show a member's name, picture and
points to 14 others, with no messages between people. The privacy policy sets
13 as the youngest age.

## Screenshots

Not picked yet. Every run of the Mobile iOS workflow takes them from the real
app with sample data; download its `ios-simulator` artifact. Before uploading:

- Use a run on a Pro Max simulator, and check the size against App Store
  Connect's list. The workflow picks the largest iPhone it finds.
- Save them without transparency. The simulator's files have an alpha channel,
  which Apple refuses.
- Leave out the ones with diagnostic text at the bottom.

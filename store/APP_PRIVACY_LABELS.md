# App Store Connect – App Privacy answers

App Store Connect → your app → **App Privacy** → Get Started. Must match `PRIVACY_POLICY.md` and the manifest in `app.config.ts` (`ios.privacyManifests`).

## Step 1 – "Do you or your third-party partners collect data from this app?"
**Yes, we collect data.** (PostHog and Sentry are third-party partners; any data sent to them counts as collected.)

## Step 2 – Data types

| Category → Type | Collected | Purposes | Linked to user? | Used for tracking? |
|---|---|---|---|---|
| Usage Data → **Product Interaction** | Yes | Analytics | **No** | **No** |
| Identifiers → **Device ID** (random install ID; see below) | Yes | Analytics | **No** | **No** |
| Diagnostics → **Crash Data** | Yes | App Functionality | **No** | **No** |
| Diagnostics → **Performance Data** | Yes | App Functionality | **No** | **No** |
| Diagnostics → **Other Diagnostic Data** | Yes | App Functionality, Analytics | **No** | **No** |

Other Diagnostic Data carries "Analytics" as a second purpose because device model, OS version, app version and build number are sent to PostHog with analytics events. Crash Data and Performance Data (Sentry) stay "App Functionality" only.

Everything else (Contact Info, Health, Financial, Location, Sensitive, Contacts, User Content, Browsing/Search History, Purchases, Identifiers other than Device ID, Other Data): **Not collected**.

## The anonymous install ID: Identifiers → "Device ID" / "User ID"?
Apple defines Device ID as a device-level ID such as IDFV or IDFA, and User ID as an account/identity-linked ID. The app generates a **random UUID only after the user agrees to analytics** (none exists before or if they decline; "Reset all data" deletes it), stores it only locally and sends it with analytics events; it is not derived from the device, not shared across apps, and not connected to any identity.

- Strictly, Apple's guidance is about identifiers that identify a *user or device*. A per-install random ID used only to group events from one install is commonly declared as **not collected as an Identifier**, since the data is not linked to the user's identity.
- **Conservative recommendation (use this):** the review risk of over-declaring is nil, while under-declaring can cause rejection or a later correction request. Additionally declare **Identifiers → Device ID**: collected, purposes **Analytics**, **not linked** to the user's identity, **not used for tracking**. If you want the minimal declaration instead, omit it; the app is still compliant as long as the ID is never tied to a person.
- Mapping rule: if the code ever links the ID to a name, email or account, switch every row above to "Linked to the user".
- `app.config.ts` already includes `NSPrivacyCollectedDataTypeDeviceID` (analytics, not linked, no tracking) so the manifest matches this conservative choice. If you opt for the minimal declaration, remove that entry too.

## Step 3 – Tracking
"Do you use data for tracking?" → **No** for every type. Tracking in Apple's sense means linking your app's data with third-party data for advertising/measurement, or sharing it with data brokers. Mole does none of that.

## Why no App Tracking Transparency (ATT) prompt
- No data is linked with other companies' apps/sites data for ads or measurement.
- No IDFA is read; `NSUserTrackingUsageDescription` is not in the Info.plist and `AppTrackingTransparency` is not used. `NSPrivacyTracking` is `false`, tracking domains list is empty.
- PostHog and Sentry act as processors for us only and do not combine our data with other customers' data or sell/share it with ad networks or brokers.
Therefore ATT is not required, and showing it would be misleading.

## Privacy Policy URL
Required (see `metadata/en.md` URLs).

## Keep in sync checklist
- Added a new SDK or event property? Re-check this file, the policy and the manifest.
- Third-party SDK manifests (PostHog, Sentry, Expo modules) are bundled automatically.

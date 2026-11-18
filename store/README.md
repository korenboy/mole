# store/ – App Store release kit for Mole (חפרפרת)

| Path | What it is | Used for |
|---|---|---|
| `RELEASE_CHECKLIST.md` | Beginner-friendly step-by-step release guide | Start here |
| `metadata/en.md`, `metadata/he.md` | Name, subtitle, promo text, keywords, description, what's new, categories, age rating, review notes (with character counts) | Paste into App Store Connect (English U.S. and Hebrew) |
| `PRIVACY_POLICY.md` | Privacy policy, English + Hebrew (source of truth) | Reference / legal text |
| `web/privacy/index.html` | Static dark page of the policy (EN + HE) | Host publicly; URL goes in "Privacy Policy URL" |
| `web/support/index.html` | Static support page with FAQ + email | Host publicly; URL goes in "Support URL" |
| `APP_PRIVACY_LABELS.md` | Exact App Privacy answers + ATT reasoning | App Store Connect → App Privacy |
| `SCREENSHOTS.md` | Required sizes, 6 shots, EN/HE captions, workflow | Screenshot upload |
| `screenshots/raw/<lang>/` | Simulator captures (`scripts/screenshots/capture.sh`) | Input to compose |
| `screenshots/final/<lang>/{6.9,6.5}/` | Marketing images (`scripts/screenshots/compose.mjs`) | Upload to App Store Connect |
| `assets/app-icon-1024.png` | 1024x1024 opaque App Store icon (from `npm run assets:generate`) | Reference copy; the build uses `assets/icon.png` |
| `locales/en.json`, `locales/he.json` | Localized home-screen app name ("Mole" / "חפרפרת") | Referenced by `locales` in `app.config.ts` |

Related files outside this folder: `app.config.ts`, `eas.json`, `metro.config.js`, `assets/brand/*.svg` (artwork sources), `scripts/generate-assets.mjs`.

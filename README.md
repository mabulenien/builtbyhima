# BuiltByHima

Coaching app for Android and iPhone, built with Expo (React Native) and Expo Router.

This is the first test version: all 12 approved screens with sample data, dark / light / auto themes, and Arabic + English (right-to-left in Arabic).

## Run it

```bash
npm install
npx expo start --tunnel   # scan the QR code with Expo Go on your phone
```

## Where things are

- `src/app/` screens (one file per screen)
- `src/components/` shared building blocks (cards, buttons, tab bar, mannequin, icons)
- `src/theme/tokens.ts` colors for the dark and light themes
- `src/i18n/strings.ts` every text in English and Arabic
- `src/data/sample.ts` sample data, replaced by the real database later

## Before App Store submission

Sample data, "coming soon" buttons and placeholder art must be replaced; add account deletion, Sign in with Apple, real In-App Purchase with working Terms / Privacy links and Restore, and permission texts for camera, photos and Apple Health.

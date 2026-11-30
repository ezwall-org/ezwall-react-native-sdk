# Ezwall React Native SDK (Android)

Thin React Native Android module wrapping the official [Ezwall Android Offerwall SDK](https://github.com/ezwall-org/ezwall-android-sdk) (`1.0.0`, `minSdk 24+`).
Opens the hosted Ezwall offerwall (Offers, Surveys, and My account) fullscreen inside your React Native Android app and emits `onOpened`, `onClosed`, and `onError` events to JavaScript / TypeScript.

## Installation

```bash
npm install github:ezwall-org/ezwall-react-native-sdk
```

### Android Gradle setup

1. Ensure JitPack is added to `android/build.gradle` inside `allprojects { repositories { ... } }` (or `android/settings.gradle`):

```groovy
maven { url "https://jitpack.io" }
```

2. Ensure `minSdkVersion` in `android/build.gradle` is `24` or higher.
3. Rebuild your Android app (`npx react-native run-android` or `npx expo prebuild --platform android` for Expo dev builds).

## Quick launch (no extra server session call)

```ts
import { configure, showOfferwall } from '@ezwall-org/react-native-sdk';

await configure({
  baseUrl: 'https://ezwall.org',
  collectGaid: true,
});

await showOfferwall(
  '11111111-1111-4111-8111-111111111111',
  currentUser.id,
  { view: 'all', subId1: 'earn_screen' },
  {
    onOpened: () => {
      console.log('Offerwall opened');
    },
    onClosed: () => {
      // Refresh player balance from your backend
    },
    onError: (error) => {
      console.warn('Offerwall error', error.code, error.message);
    },
  }
);
```

Never embed a placement API key inside your React Native bundle.

## Secure session launch (recommended for apps with a backend)

Request a one-time `iframe_url` on your server via `POST /api/v1/partner/sessions` (omit `embed_origin` for Android App placements), then pass it to React Native:

```ts
import { showOfferwallWithSessionUrl } from '@ezwall-org/react-native-sdk';

await showOfferwallWithSessionUrl(sessionUrlFromServer, {
  onClosed: () => {
    // Refresh player balance
  },
});
```

You can also register global listeners with `const sub = addListener({ onClosed: () => ... })` and clean up with `sub.remove()`.

## Rewarding users

Rewards are delivered via signed GET postbacks configured in **Postbacks -> Offers** and **Postbacks -> Surveys**. See [ezwall-postback-examples](https://github.com/ezwall-org/ezwall-postback-examples) for ready-to-deploy Firebase Cloud Functions, PlayFab, Node.js, and PHP receivers.

## Google Play Data Safety

When targeting Android 13+, the underlying Android SDK declares `com.google.android.gms.permission.AD_ID`. For child-directed or Families Policy apps, pass `collectGaid: false` to `configure`. In **Google Play Console -> App content -> Data safety**, disclose:

- Data type: Device or other IDs (Advertising ID)
- Collected and shared: Yes (ephemeral session use, encrypted in transit over HTTPS)
- Purposes: Advertising or marketing; Fraud prevention, security and compliance
- Optional: Yes (users can opt out in Android settings, or disable via `collectGaid: false`)

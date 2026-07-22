# Samsung Internet PWA Install Workaround Design

## Problem

On Android 14 and newer, Samsung Internet can generate a WebAPK that Google Play Protect blocks as targeting an old Android version. The site cannot control the generated APK's `targetSdkVersion`, so invoking Samsung Internet's install prompt gives users an unsafe-app warning.

## Decision

When the installability event is received in Samsung Internet, the home install button will display `Chrome에서 설치` in Korean or `Install with Chrome` in English. Clicking it will open the same HTTPS page in the Android Chrome package instead of invoking Samsung Internet's PWA prompt.

Other browsers will keep the existing behavior: the button appears after `beforeinstallprompt` and invokes the browser-provided install prompt.

## Components

- `public/install-prompt.js`
  - Detect Samsung Internet from its `SamsungBrowser/` user-agent token.
  - Build an Android intent URL for `com.android.chrome` from the current HTTPS URL.
  - Route Samsung Internet clicks to Chrome while preserving the existing prompt flow elsewhere.
- `public/app.js`
  - Provide the user agent, current URL, Chrome navigation callback, and localized button label to the install controller.
- `public/i18n.js`
  - Add Korean and English labels for the Chrome-specific install action.

## Failure Handling

- The intent includes the current HTTPS page as a browser fallback URL.
- The Samsung Internet prompt is never called, preventing the known Play Protect warning path.
- If Chrome cannot open, the fallback returns to the same web page without starting an installation loop.

## Testing

- Unit-test Samsung Internet user-agent detection.
- Unit-test Chrome intent URL generation and fallback encoding.
- Verify Samsung Internet clicks open Chrome and never call the deferred install prompt.
- Keep the existing tests for ordinary browser installation, duplicate clicks, standalone mode, install completion, and prompt failures.
- Run the full test suite, TypeScript check, and browser verification for normal Chrome behavior.

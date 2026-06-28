# English Service And Language Selection Design

Date: 2026-06-28
Status: Design approved, implementation not started

## Goal

Make daily-bunt usable in both Korean and English while keeping the current single-page PWA simple.

The app should automatically choose a reasonable language from the browser on first visit, allow the user to switch languages explicitly, and remember that choice. All user-facing app copy should be available in both languages, including the long "상번제란?" explanatory content and push notification text.

## Current Context

The app is a static PWA served by a Cloudflare Worker.

- `public/index.html` contains most Korean page content directly in static HTML.
- `public/app.js` controls panel navigation, browser capability checks, status loading, subscription actions, and dynamic Korean status messages.
- `src/push.ts` sends a fixed Korean push payload to every subscription.
- `public/sw.js` displays the push notification and has a Korean fallback payload.
- `public/manifest.webmanifest` contains Korean install metadata.
- Current tests already cover static content and Worker behavior through Vitest.

There is no existing i18n layer, route-level locale split, or build step.

## Chosen Approach

Use a single app URL with client-side i18n.

Supported languages:

- `ko`
- `en`

Language resolution order:

1. URL query parameter: `?lang=ko` or `?lang=en`
2. Saved user preference in `localStorage`
3. Browser language from `navigator.languages`
4. Default fallback: `ko`

This keeps the Worker routing, PWA install path, service worker scope, and static asset model unchanged.

## Alternatives Considered

### Separate `/ko/` And `/en/` Routes

This gives clearer shareable URLs and better SEO signals, but it complicates the PWA manifest, service worker scope, static asset paths, and content duplication. It is more structure than the current app needs.

### Duplicate Both Languages In HTML

This is fast to implement, but it makes `public/index.html` much larger and harder to maintain. The app already has dynamic status copy and push copy outside the HTML, so duplicated HTML alone would not solve the full service language problem.

### Single App With Client-Side I18n

This is the approved approach. It is the smallest change that covers the full app surface, including dynamic UI messages and push language.

## Content Scope

Translate the full public user experience:

- Page title and meta description
- Header title
- Navigation labels
- Home panel
- Prayer time status card
- iOS install warning
- About panel, including the long Tamid explanation
- Installation guide
- Options panel
- Footer
- Button labels
- Runtime status and error messages
- Push notification title/body

The admin UI is out of scope unless separately requested.

## English Scripture Policy

Korean scripture quotes continue to use 개역한글.

English scripture quotes use the King James Version by default because it is public domain and avoids licensing risk. The implementation should preserve citation labels such as `Exodus 29:38-39, 42 (KJV)`.

The explanatory English prose should translate the meaning faithfully rather than mechanically mirroring Korean sentence order.

Do not change the approved theological emphasis from the existing Korean content:

- The Old Testament daily offering gives the morning and evening rhythm.
- Prayer continues the offering rhythm after the temple context.
- Christ is the true sacrifice shown most clearly at the cross.
- New Testament believers continue fixed-time prayer in reliance on Christ's sacrifice, not human merit.

## Architecture

Add a small i18n module in the public client code.

Recommended structure:

- `public/i18n.js`
  - exports supported language constants
  - exports translation dictionaries
  - resolves initial language
  - applies translated text to the DOM
  - formats prayer times per language
- `public/app.js`
  - imports or loads i18n helpers
  - stores the active language
  - updates dynamic labels through translation keys
  - sends the selected language during subscription registration
- `src/push.ts`
  - stores and reads subscription language metadata
  - builds the push payload in the subscription language
- `public/sw.js`
  - uses the payload language if present
  - keeps a Korean fallback for old or malformed payloads

If browser module loading is used, change script tags deliberately and test service worker/PWA behavior in the browser. If avoiding module conversion is simpler, `i18n.js` can attach a small global object such as `window.DailyBuntI18n`.

## DOM Translation Strategy

Use translation keys in HTML instead of keeping Korean text as the source of truth.

For short labels and static copy:

```html
<h1 data-i18n="app.title"></h1>
```

For rich content that needs paragraphs, blockquotes, `strong`, figures, and citations, keep section rendering explicit rather than trying to translate text nodes in place. The "about" panel can be generated from structured content data per language.

The active language application should update:

- `document.documentElement.lang`
- `document.title`
- `meta[name="description"]`
- visible text content
- image `alt` text
- figure captions
- button labels
- current dynamic status values

## Language Selector

Add a compact language selector in the header.

Expected behavior:

- Shows current language.
- Lets the user choose Korean or English.
- Updates the page immediately without reload.
- Persists the explicit choice to `localStorage`.
- Does not break the existing mobile hamburger menu.

The selector should be visually restrained because this is an operational devotional PWA, not a marketing page.

## Data Flow

Initial page load:

1. Resolve language from URL, stored preference, browser language, or fallback.
2. Apply static translations.
3. Load `/api/status`.
4. Format season and prayer times in the active language.
5. Refresh subscription UI in the active language.

Language change:

1. Save the chosen language to `localStorage`.
2. Apply static translations.
3. Re-render dynamic status labels from cached status/subscription state where practical.
4. Re-register the current push subscription with the selected language so future notifications use it.

Subscription registration:

1. Client sends the normal push subscription JSON plus `lang`.
2. Worker validates the subscription as before.
3. Worker stores `lang` in KV metadata with a fallback of `ko`.

Push send:

1. Worker reads subscription metadata.
2. Worker selects message text by `lang`.
3. Payload includes `title`, `body`, and `lang`.
4. Service worker passes `lang` to `showNotification`.

Existing subscriptions without language metadata should receive Korean notifications until they open the app and are re-registered.

## Error Handling

Unsupported or invalid language values fall back to `ko`.

If `localStorage` is unavailable, use browser language for that session and continue without persistence.

If language-specific content is missing for a key, implementation should fail tests rather than silently showing blank text.

If current subscription re-registration fails after a language change, the page should still switch language locally. The next app open or subscription action can retry registration.

If the push payload is missing or malformed, `public/sw.js` keeps a Korean fallback notification.

## Testing And Verification

Add focused tests before implementation:

- Language resolution chooses URL parameter before saved preference.
- Saved preference wins over browser language.
- Browser English resolves to `en`.
- Unsupported language falls back to `ko`.
- Static content includes both Korean and English about-page content.
- English content uses `KJV` citation labels.
- Subscribe payload with `lang: "en"` stores language metadata.
- Push send uses English payload for English subscriptions and Korean payload for missing or Korean subscriptions.

Manual browser checks:

- First visit with an English browser shows English.
- First visit with a Korean browser shows Korean.
- Selector changes language immediately.
- Reload preserves explicit language choice.
- Mobile header menu and selector do not overlap.
- iOS install guide and notification permission messages are translated.

Run the full test suite before completion:

```bash
bun run test
```

## Out Of Scope

- New languages beyond Korean and English.
- Admin page localization.
- Route-level localized URLs such as `/en/`.
- SEO hreflang work.
- User accounts or per-user settings beyond subscription metadata.
- Rewriting notification times or season logic.
- Changing theological content beyond faithful English translation.

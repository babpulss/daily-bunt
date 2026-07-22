# Samsung Internet PWA Install Workaround Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Route Samsung Internet PWA installation attempts to Chrome so users do not encounter the outdated-WebAPK Play Protect warning.

**Architecture:** Add pure helpers for Samsung Internet detection and Chrome intent generation to the existing install controller. The app selects an alternate Chrome navigation callback only for Samsung Internet; all other browsers retain the current deferred `beforeinstallprompt` flow.

**Tech Stack:** Browser JavaScript modules, Web App Manifest/PWA APIs, Vitest, Bun, Playwright CLI

## Global Constraints

- Do not invoke Samsung Internet's deferred install prompt.
- Keep the existing install prompt behavior unchanged in other browsers.
- Use `Chrome에서 설치` in Korean and `Install with Chrome` in English.
- Open the current HTTPS page with Android package `com.android.chrome`.
- Include the current page as an encoded browser fallback URL.
- Add no runtime dependency.

---

### Task 1: Route Samsung Internet Installation to Chrome

**Files:**
- Modify: `test/install-prompt.test.ts`
- Modify: `test/i18n.test.ts`
- Modify: `public/install-prompt.js`
- Modify: `public/app.js`
- Modify: `public/i18n.js`

**Interfaces:**
- Produces: `isSamsungInternet(userAgent: string): boolean`
- Produces: `createChromeIntent(url: string): string`
- Extends: `setupInstallPrompt({ eventTarget, button, isStandalone, openAlternative? })`
- Consumes: `home.installWithChrome` from the Korean and English dictionaries

- [ ] **Step 1: Write failing helper and controller tests**

Add these imports and cases to `test/install-prompt.test.ts`:

```ts
import {
  createChromeIntent,
  isSamsungInternet,
  setupInstallPrompt,
} from '../public/install-prompt.js';

it('Samsung Internet user agent만 판별한다', () => {
  expect(isSamsungInternet('Mozilla/5.0 SamsungBrowser/28.0 Chrome/130.0')).toBe(true);
  expect(isSamsungInternet('Mozilla/5.0 Chrome/130.0 Mobile Safari/537.36')).toBe(false);
});

it('현재 HTTPS 주소를 Chrome intent와 fallback 주소로 변환한다', () => {
  const intent = createChromeIntent('https://example.com/path?q=1#home');

  expect(intent).toBe(
    'intent://example.com/path?q=1#Intent;scheme=https;package=com.android.chrome;' +
      'S.browser_fallback_url=https%3A%2F%2Fexample.com%2Fpath%3Fq%3D1%23home;end',
  );
});

it('대체 설치 경로에서는 Samsung 설치 프롬프트를 호출하지 않는다', () => {
  const eventTarget = new EventTarget();
  const button = new FakeButton();
  const prompt = vi.fn(async () => {});
  const openAlternative = vi.fn();
  setupInstallPrompt({
    eventTarget,
    button,
    isStandalone: () => false,
    openAlternative,
  });
  eventTarget.dispatchEvent(createInstallEvent(prompt));

  button.dispatchEvent(new Event('click'));

  expect(openAlternative).toHaveBeenCalledTimes(1);
  expect(prompt).not.toHaveBeenCalled();
  expect(button.hidden).toBe(true);
  expect(button.disabled).toBe(false);
});
```

- [ ] **Step 2: Write failing localization and integration assertions**

Add to `test/i18n.test.ts`:

```ts
expect(t('ko', 'home.installWithChrome')).toBe('Chrome에서 설치');
expect(t('en', 'home.installWithChrome')).toBe('Install with Chrome');
```

Extend the existing install integration test in `test/install-prompt.test.ts`:

```ts
expect(appScript).toContain("installButton.dataset.i18n = 'home.installWithChrome'");
expect(appScript).toContain('createChromeIntent(window.location.href)');
```

- [ ] **Step 3: Run focused tests and verify RED**

Run:

```bash
bunx vitest run test/install-prompt.test.ts test/i18n.test.ts
```

Expected: FAIL because `isSamsungInternet`, `createChromeIntent`, `openAlternative`, and `home.installWithChrome` do not exist yet.

- [ ] **Step 4: Implement Samsung detection, Chrome intent, and alternate click routing**

Add to `public/install-prompt.js`:

```js
export function isSamsungInternet(userAgent) {
  return /SamsungBrowser\//i.test(userAgent);
}

export function createChromeIntent(url) {
  const target = new URL(url);
  const intentTarget = `${target.host}${target.pathname}${target.search}`;
  const fallbackUrl = encodeURIComponent(target.href);
  return `intent://${intentTarget}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${fallbackUrl};end`;
}
```

Extend `setupInstallPrompt` with a nullable `openAlternative` option. In the button click handler, before the existing prompt path, add:

```js
if (openAlternative) {
  try {
    openAlternative();
  } finally {
    reset();
  }
  return;
}
```

- [ ] **Step 5: Wire Samsung Internet and localized copy into the app**

In `public/app.js`, import all three install functions and configure the button before calling the controller:

```js
import {
  createChromeIntent,
  isSamsungInternet,
  setupInstallPrompt,
} from './install-prompt.js';

const installButton = $('install-btn');
const useChromeInstall = isSamsungInternet(navigator.userAgent);
if (useChromeInstall) installButton.dataset.i18n = 'home.installWithChrome';

setupInstallPrompt({
  eventTarget: window,
  button: installButton,
  isStandalone: () => isStandalone,
  openAlternative: useChromeInstall
    ? () => window.location.assign(createChromeIntent(window.location.href))
    : null,
});
```

Add the dictionary entries to `public/i18n.js`:

```js
installWithChrome: 'Chrome에서 설치',
```

```js
installWithChrome: 'Install with Chrome',
```

- [ ] **Step 6: Run focused tests and verify GREEN**

Run:

```bash
bunx vitest run test/install-prompt.test.ts test/i18n.test.ts
```

Expected: both test files pass with no warnings.

- [ ] **Step 7: Run full verification**

Run independently:

```bash
bun run test
bunx tsc --noEmit
git diff --check
```

Expected: all tests pass, TypeScript exits 0, and `git diff --check` prints nothing.

Use Playwright CLI to verify at a 390x844 viewport:

- Normal Chrome behavior still reveals the install button after a synthetic `beforeinstallprompt` and invokes the deferred prompt once.
- A Samsung Internet user agent displays `Chrome에서 설치` and routes to a `com.android.chrome` intent without invoking the deferred prompt.
- No console errors or layout overlap occur.

- [ ] **Step 8: Commit the implementation**

```bash
git add public/install-prompt.js public/app.js public/i18n.js test/install-prompt.test.ts test/i18n.test.ts
git commit -m "🐛 삼성 인터넷 PWA 설치를 Chrome으로 우회"
```

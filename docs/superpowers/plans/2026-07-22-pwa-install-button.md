# PWA Install Button Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 브라우저가 PWA 설치를 지원할 때 홈 화면에서 네이티브 설치 창을 바로 열 수 있는 버튼을 제공한다.

**Architecture:** `public/install-prompt.js`가 `beforeinstallprompt`, 버튼 클릭, `appinstalled`의 수명주기를 독립적으로 관리한다. `public/app.js`는 실제 `window`, 홈 설치 버튼, standalone 판정만 주입하고, 기존 i18n과 CSS가 문구와 표현을 담당한다.

**Tech Stack:** Vanilla JavaScript ES modules, Web App Manifest, `beforeinstallprompt`, Vitest, Playwright CLI

## Global Constraints

- 버튼 위치는 홈 화면의 `알림 받기` 아래다.
- 설치 버튼 문구는 한국어 `상번제 앱 설치`, 영어 `Install App`이다.
- 버튼은 `beforeinstallprompt`를 받은 경우에만 표시한다.
- standalone 모드, 이미 설치된 상태, 직접 설치를 지원하지 않는 브라우저에서는 버튼을 숨긴다.
- 프롬프트 결과나 오류와 관계없이 사용한 이벤트를 폐기하고 버튼을 숨긴다.
- 사용자 에이전트 문자열로 Android를 판별하지 않는다.
- iOS 설치 창 호출, 설치 강제, 알림 권한 요청과 설치 동작의 결합은 범위에 포함하지 않는다.
- `public/i18n.js`에는 기존 미커밋 변경이 있으므로 구현 파일을 자동 커밋하지 않는다.

---

## File Map

- Create `public/install-prompt.js`: 설치 가능 이벤트와 버튼 상태의 수명주기만 관리한다.
- Create `test/install-prompt.test.ts`: 실제 `EventTarget`을 사용해 설치 제어기와 페이지 연결을 검증한다.
- Modify `public/app.js`: 설치 제어기를 홈 버튼과 연결한다.
- Modify `public/index.html`: 숨겨진 설치 버튼을 홈 화면에 추가한다.
- Modify `public/styles.css`: 설치 버튼을 기존 기본 버튼과 구분되는 보조 액션으로 표시한다.
- Modify `public/i18n.js`: 한국어와 영어 설치 버튼 문구를 제공한다.
- Modify `test/i18n.test.ts`: 설치 버튼 번역을 검증한다.

### Task 1: 설치 프롬프트 제어기

**Files:**
- Create: `public/install-prompt.js`
- Create: `test/install-prompt.test.ts`

**Interfaces:**
- Consumes: `eventTarget.addEventListener`, `button.addEventListener`, `button.hidden`, `button.disabled`, `isStandalone(): boolean`
- Produces: `setupInstallPrompt({ eventTarget, button, isStandalone }): void`

- [ ] **Step 1: 설치 이벤트가 버튼을 표시하는 실패 테스트 작성**

```ts
import { describe, expect, it, vi } from 'vitest';
import { setupInstallPrompt } from '../public/install-prompt.js';

class FakeButton extends EventTarget {
  hidden = true;
  disabled = false;
}

function createInstallEvent(prompt = vi.fn(async () => {})) {
  const event = new Event('beforeinstallprompt', { cancelable: true });
  Object.assign(event, {
    prompt,
    userChoice: Promise.resolve({ outcome: 'accepted', platform: 'web' }),
  });
  return event;
}

describe('PWA install prompt controller', () => {
  it('설치 가능 이벤트를 받으면 기본 동작을 막고 버튼을 표시한다', () => {
    const eventTarget = new EventTarget();
    const button = new FakeButton();
    setupInstallPrompt({ eventTarget, button, isStandalone: () => false });

    const event = createInstallEvent();
    eventTarget.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(button.hidden).toBe(false);
    expect(button.disabled).toBe(false);
  });
});
```

- [ ] **Step 2: 테스트를 실행해 RED 확인**

Run: `bun run test -- test/install-prompt.test.ts`

Expected: FAIL because `../public/install-prompt.js` does not exist.

- [ ] **Step 3: 최소 설치 제어기 구현**

```js
export function setupInstallPrompt({ eventTarget, button, isStandalone }) {
  let deferredPrompt = null;

  const reset = () => {
    deferredPrompt = null;
    button.hidden = true;
    button.disabled = false;
  };

  eventTarget.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    if (isStandalone()) {
      reset();
      return;
    }
    deferredPrompt = event;
    button.hidden = false;
    button.disabled = false;
  });

  button.addEventListener('click', async () => {
    const promptEvent = deferredPrompt;
    if (!promptEvent || button.disabled) return;

    deferredPrompt = null;
    button.disabled = true;
    try {
      await promptEvent.prompt();
      await promptEvent.userChoice;
    } catch {
      // 브라우저가 설치 프롬프트를 거부해도 버튼 상태는 복구한다.
    } finally {
      button.hidden = true;
      button.disabled = false;
    }
  });

  eventTarget.addEventListener('appinstalled', reset);
}
```

- [ ] **Step 4: 버튼 클릭·중복 방지·설치 완료 테스트 추가**

```ts
it('버튼을 누르면 프롬프트를 한 번 호출하고 결과 처리 후 숨긴다', async () => {
  const eventTarget = new EventTarget();
  const button = new FakeButton();
  const prompt = vi.fn(async () => {});
  setupInstallPrompt({ eventTarget, button, isStandalone: () => false });
  eventTarget.dispatchEvent(createInstallEvent(prompt));

  button.dispatchEvent(new Event('click'));
  button.dispatchEvent(new Event('click'));
  await vi.waitFor(() => expect(button.hidden).toBe(true));

  expect(prompt).toHaveBeenCalledTimes(1);
  expect(button.disabled).toBe(false);
});

it('standalone 상태와 설치 완료 상태에서는 버튼을 숨긴다', () => {
  const standaloneTarget = new EventTarget();
  const standaloneButton = new FakeButton();
  setupInstallPrompt({
    eventTarget: standaloneTarget,
    button: standaloneButton,
    isStandalone: () => true,
  });
  standaloneTarget.dispatchEvent(createInstallEvent());
  expect(standaloneButton.hidden).toBe(true);

  const eventTarget = new EventTarget();
  const button = new FakeButton();
  setupInstallPrompt({ eventTarget, button, isStandalone: () => false });
  eventTarget.dispatchEvent(createInstallEvent());
  eventTarget.dispatchEvent(new Event('appinstalled'));
  expect(button.hidden).toBe(true);
});

it('프롬프트 호출 실패 후에도 버튼을 숨긴다', async () => {
  const eventTarget = new EventTarget();
  const button = new FakeButton();
  const prompt = vi.fn(async () => {
    throw new Error('prompt failed');
  });
  setupInstallPrompt({ eventTarget, button, isStandalone: () => false });
  eventTarget.dispatchEvent(createInstallEvent(prompt));

  button.dispatchEvent(new Event('click'));
  await vi.waitFor(() => expect(button.hidden).toBe(true));

  expect(prompt).toHaveBeenCalledTimes(1);
  expect(button.disabled).toBe(false);
});
```

- [ ] **Step 5: 제어기 테스트를 실행해 GREEN 확인**

Run: `bun run test -- test/install-prompt.test.ts`

Expected: 4 tests PASS with no unhandled rejection.

### Task 2: 홈 버튼과 다국어 UI 연결

**Files:**
- Modify: `test/install-prompt.test.ts`
- Modify: `test/i18n.test.ts:107-111`
- Modify: `public/index.html:50-51`
- Modify: `public/app.js:1-9,57-61`
- Modify: `public/styles.css:222-237,328-332`
- Modify: `public/i18n.js:56-67,118-129`

**Interfaces:**
- Consumes: `setupInstallPrompt({ eventTarget, button, isStandalone })` from Task 1
- Produces: DOM element `#install-btn`, i18n key `home.install`, secondary button styling

- [ ] **Step 1: 페이지 연결과 번역 실패 테스트 작성**

Append to `test/install-prompt.test.ts`:

```ts
import appScript from '../public/app.js?raw';
import html from '../public/index.html?raw';

describe('PWA install button integration', () => {
  it('홈에 숨겨진 설치 버튼을 두고 설치 제어기에 연결한다', () => {
    expect(html).toContain('id="install-btn"');
    expect(html).toContain('data-i18n="home.install"');
    expect(html).toContain('id="install-btn" hidden');
    expect(appScript).toContain("button: $('install-btn')");
    expect(appScript).toContain('setupInstallPrompt({');
  });
});
```

Add to the existing `returns translated short copy by key` test in `test/i18n.test.ts`:

```ts
expect(t('ko', 'home.install')).toBe('상번제 앱 설치');
expect(t('en', 'home.install')).toBe('Install App');
```

- [ ] **Step 2: 대상 테스트를 실행해 RED 확인**

Run: `bun run test -- test/install-prompt.test.ts test/i18n.test.ts`

Expected: FAIL because `#install-btn`, controller wiring, and `home.install` do not exist.

- [ ] **Step 3: 홈 버튼과 번역 추가**

Add after `#subscribe-btn` in `public/index.html`:

```html
<button id="install-btn" hidden data-i18n="home.install">상번제 앱 설치</button>
```

Add `install` to both `home` dictionaries in `public/i18n.js`:

```js
install: '상번제 앱 설치',
```

```js
install: 'Install App',
```

- [ ] **Step 4: 앱 시작 시 설치 제어기 연결**

Add the import in `public/app.js`:

```js
import { setupInstallPrompt } from './install-prompt.js';
```

After calculating `isStandalone`, initialize the controller:

```js
setupInstallPrompt({
  eventTarget: window,
  button: $('install-btn'),
  isStandalone: () => isStandalone,
});
```

- [ ] **Step 5: 설치 버튼 보조 스타일 추가**

Extend the common button selector and split primary/secondary colors in `public/styles.css`:

```css
#subscribe-btn, #opt-toggle-btn, #install-btn {
  display: block;
  width: 100%;
  padding: 0.95rem;
  margin: 1rem 0;
  border-radius: 12px;
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
}
#subscribe-btn, #opt-toggle-btn {
  background: var(--blue);
  color: #fff;
  border: none;
}
#install-btn {
  background: var(--card);
  color: var(--blue-deep);
  border: 1px solid var(--blue);
}
#install-btn:disabled { opacity: 0.65; cursor: wait; }
#subscribe-btn:active, #opt-toggle-btn:active { background: var(--blue-deep); }
#install-btn:active { background: var(--blue-soft); }
```

Extend the pointer hover rule:

```css
#subscribe-btn:hover, #opt-toggle-btn:hover { background: var(--blue-deep); }
#install-btn:hover { background: var(--blue-soft); }
```

- [ ] **Step 6: 대상 테스트를 실행해 GREEN 확인**

Run: `bun run test -- test/install-prompt.test.ts test/i18n.test.ts`

Expected: all install prompt and i18n tests PASS.

### Task 3: 전체 및 브라우저 검증

**Files:**
- Verify only; no production changes expected

**Interfaces:**
- Consumes: completed install button implementation
- Produces: test, type, diff, and browser evidence

- [ ] **Step 1: 전체 자동 검증**

Run:

```bash
bun run test
bunx tsc --noEmit
git diff --check
```

Expected: all test files PASS, TypeScript exits 0, and `git diff --check` prints nothing.

- [ ] **Step 2: 로컬 Worker 시작**

Run: `bun run dev`

Expected: Wrangler prints an unused localhost URL, normally `http://localhost:8787`.

- [ ] **Step 3: Playwright에서 기본 숨김 상태 확인**

Run:

```bash
playwright-cli open http://localhost:8787
playwright-cli eval "document.querySelector('#install-btn').hidden"
```

Expected: `true`.

- [ ] **Step 4: 설치 이벤트를 주입해 노출·클릭·숨김 확인**

Run:

```bash
playwright-cli run-code "async page => { await page.evaluate(() => { const event = new Event('beforeinstallprompt', { cancelable: true }); Object.assign(event, { prompt: async () => { window.__installPromptCalled = true; }, userChoice: Promise.resolve({ outcome: 'accepted', platform: 'web' }) }); window.dispatchEvent(event); }); const button = page.locator('#install-btn'); if (!(await button.isVisible())) throw new Error('install button did not become visible'); await button.click(); await page.waitForFunction(() => window.__installPromptCalled === true); await page.waitForFunction(() => document.querySelector('#install-btn').hidden === true); }"
playwright-cli console warning
playwright-cli close
```

Expected: command exits 0 and no application warnings are reported.

- [ ] **Step 5: 구현 diff 검토**

Run:

```bash
git diff -- public/install-prompt.js public/app.js public/index.html public/styles.css public/i18n.js test/install-prompt.test.ts test/i18n.test.ts
git status -sb
```

Expected: only the requested install button behavior is added; existing unrelated staged and unstaged changes remain preserved.

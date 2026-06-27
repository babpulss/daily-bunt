# Crucifixion Tamid Content Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the Mark 15 crucifixion and Tamid-offering connection to the "상번제란?" page with one classical crucifixion artwork.

**Architecture:** This is a static content update in the existing single-page PWA. Add a focused content regression test, add one `public/art` image asset, and insert one HTML section in the existing `#panel-about` flow without changing Worker APIs or CSS architecture.

**Tech Stack:** Vanilla HTML/CSS, static assets under `public/`, Vitest with Vite raw imports, Bun scripts, Wikimedia Commons source image.

---

## File Structure

- Create: `test/content.test.ts`
  - Verifies that the static "상번제란?" HTML contains the new crucifixion section, uses the approved placement, references Mark 15, uses the sacrifice-centered wording, and does not add the rejected "Jesus prayed at prayer time" interpretation.
- Create: `public/art/crucifixion.jpg`
  - Classical crucifixion image resized to match the existing 760px-wide artwork pattern.
- Modify: `public/index.html`
  - Insert one paragraph, two Mark 15 quote blocks, one classical-art figure, and one theological summary paragraph after the Zechariah figure and before the New Testament believer prayer examples.
- No changes: `public/styles.css`
  - Existing `.art` and `blockquote` styles are sufficient.
- No changes: Worker/API files.

## Task 1: Static Content Regression Test

**Files:**
- Create: `test/content.test.ts`

- [ ] **Step 1: Create the failing test**

Create `test/content.test.ts` with this exact content:

```ts
import { describe, expect, it } from 'vitest';
import html from '../public/index.html?raw';

describe('상번제란? 십자가 연결 콘텐츠', () => {
  it('사가랴 이후, 신약 성도 정시기도 예시 이전에 십자가 단락을 둔다', () => {
    const zacharias = html.indexOf('/art/zacharias.jpg');
    const crucifixion = html.indexOf('/art/crucifixion.jpg');
    const newTestamentPrayer = html.indexOf('신약 시대의 성도들도 상번제의 시간을 따라');

    expect(zacharias).toBeGreaterThan(-1);
    expect(crucifixion).toBeGreaterThan(zacharias);
    expect(newTestamentPrayer).toBeGreaterThan(crucifixion);
  });

  it('마가복음 15장 시간과 희생제물 중심 해석을 포함한다', () => {
    expect(html).toContain('마가복음 15:25');
    expect(html).toContain('마가복음 15:33-37');
    expect(html).toContain('제삼시');
    expect(html).toContain('제구시');
    expect(html).toContain('오전 9시 무렵');
    expect(html).toContain('오후 3시 무렵');
    expect(html).toContain('희생제물이 되심으로 그 실체를 이루셨습니다');
    expect(html).toContain('희생제물이 되신 그리스도를 의지해 하나님께 나아갑니다');
  });

  it('예수님이 기도 시간에 기도하셨다는 해석을 추가하지 않는다', () => {
    expect(html).not.toContain('예수님도 기도 시간에 기도');
    expect(html).not.toContain('예수님은 기도 시간에 친히 기도');
  });
});
```

- [ ] **Step 2: Run the new test and verify it fails for the expected reason**

Run:

```bash
bun run test test/content.test.ts
```

Expected result:

- The first test fails because `/art/crucifixion.jpg` is absent from `public/index.html`.
- The second test fails because `마가복음 15:25`, `마가복음 15:33-37`, and the sacrifice-centered phrases are absent.
- The third test passes.

- [ ] **Step 3: Commit the failing test**

Run:

```bash
git add test/content.test.ts
git commit -m "🧪 십자가 상번제 콘텐츠 테스트 추가"
```

## Task 2: Classical Crucifixion Artwork Asset

**Files:**
- Create: `public/art/crucifixion.jpg`

- [ ] **Step 1: Download the source artwork to `/tmp`**

Use Diego Velazquez, `Christ Crucified` (`Cristo crucificado`), circa 1632, from Wikimedia Commons. The Commons file page is:

```text
https://commons.wikimedia.org/wiki/File:Cristo_crucificado.jpg
```

Run:

```bash
curl -L 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d7/Cristo_crucificado.jpg/960px-Cristo_crucificado.jpg' -o /tmp/daily-bunt-crucifixion-source.jpg
```

Expected:

- `/tmp/daily-bunt-crucifixion-source.jpg` exists.
- `file /tmp/daily-bunt-crucifixion-source.jpg` reports a JPEG image around `960x1432`.

- [ ] **Step 2: Resize to the existing 760px artwork width**

Run:

```bash
sips -Z 760 /tmp/daily-bunt-crucifixion-source.jpg --out public/art/crucifixion.jpg
```

Expected:

- `public/art/crucifixion.jpg` exists.
- `file public/art/crucifixion.jpg` reports a JPEG image around `760x1134`.

- [ ] **Step 3: Verify the image dimensions**

Run:

```bash
file public/art/crucifixion.jpg
```

Expected output includes:

```text
public/art/crucifixion.jpg: JPEG image data
```

and dimensions equivalent to:

```text
760x1134
```

- [ ] **Step 4: Commit the artwork**

Run:

```bash
git add public/art/crucifixion.jpg
git commit -m "🖼️ 십자가 고전회화 추가"
```

## Task 3: Insert Mark 15 Crucifixion Section

**Files:**
- Modify: `public/index.html`

- [ ] **Step 1: Insert the new section after the Zechariah figure**

In `public/index.html`, find this block:

```html
    <figure class="art">
      <img src="/art/zacharias.jpg" alt="성전 분향단 곁에서 천사를 만나는 제사장 사가랴" loading="lazy" width="760" height="967">
      <figcaption>〈사가랴에게 나타난 천사〉 — 도메니코 기를란다요, 1486–1490</figcaption>
    </figure>
    <p>신약 시대의 성도들도 상번제의 시간을 따라 <strong>정해진 시간에 기도</strong>했습니다. 베드로와 요한은 오후 기도 시간에 성전으로 올라갔고,</p>
```

Replace it with:

```html
    <figure class="art">
      <img src="/art/zacharias.jpg" alt="성전 분향단 곁에서 천사를 만나는 제사장 사가랴" loading="lazy" width="760" height="967">
      <figcaption>〈사가랴에게 나타난 천사〉 — 도메니코 기를란다요, 1486–1490</figcaption>
    </figure>
    <p>그리고 상번제의 시간은 십자가에서 가장 깊은 뜻을 드러냅니다. 예수님은 제삼시, 곧 오전 9시 무렵 십자가에 못박히셨고, 제구시, 곧 오후 3시 무렵 큰 소리를 지르시고 운명하셨습니다. 매일 아침과 저녁 드리던 어린양은 장차 오실 그리스도를 가리키고 있었고, 예수님은 우리를 위해 친히 희생제물이 되심으로 그 실체를 이루셨습니다.</p>
    <blockquote>
      <p>때가 제 삼시가 되어 십자가에 못 박으니라</p>
      <cite>마가복음 15:25 (개역한글)</cite>
    </blockquote>
    <blockquote>
      <p>제 육시가 되매 온 땅에 어두움이 임하여 제 구시까지 계속하더니 제 구시에 예수께서 크게 소리지르시되 `엘리 엘리 라마 사박다니 !' 하시니 이를 번역하면 [나의 하나님 나의 하나님 어찌하여 나를 버리셨나이까 ?] 하는 뜻이라 곁에 섰던 자 중 어떤 이들이 듣고 가로되 `보라 엘리야를 부른다' 하고 한사람이 달려가서 해융에 신포도주를 머금게 하여 갈대에 꿰어 마시우고 가로되 `가만 두어라 엘리야가 와서 저를 내려 주나 보자' 하더라 예수께서 큰 소리를 지르시고 운명하시다</p>
      <cite>마가복음 15:33-37 (개역한글)</cite>
    </blockquote>
    <figure class="art">
      <img src="/art/crucifixion.jpg" alt="십자가에 못박히신 예수님" loading="lazy" width="760" height="1134">
      <figcaption>〈십자가에 못박히신 그리스도〉 — 디에고 벨라스케스, 1632년경</figcaption>
    </figure>
    <p>그래서 신약의 기도 시간은 단순한 습관이 아닙니다. 우리는 사람의 공로가 아니라, 우리를 위해 희생제물이 되신 그리스도를 의지해 하나님께 나아갑니다.</p>
    <p>신약 시대의 성도들도 상번제의 시간을 따라 <strong>정해진 시간에 기도</strong>했습니다. 베드로와 요한은 오후 기도 시간에 성전으로 올라갔고,</p>
```

- [ ] **Step 2: Verify the content test now passes**

Run:

```bash
bun run test test/content.test.ts
```

Expected:

```text
Test Files  1 passed
Tests  3 passed
```

- [ ] **Step 3: Commit the HTML update**

Run:

```bash
git add public/index.html
git commit -m "✏️ 십자가 상번제 의미 추가"
```

## Task 4: Full Verification

**Files:**
- Verify: `public/index.html`
- Verify: `public/art/crucifixion.jpg`
- Verify: `test/content.test.ts`

- [ ] **Step 1: Run the full test suite**

Run:

```bash
bun run test
```

Expected:

- All existing Worker tests pass.
- `test/content.test.ts` passes.
- No unhandled errors.

- [ ] **Step 2: Run whitespace and patch sanity check**

Run:

```bash
git diff --check HEAD~3 HEAD
```

Expected:

- No output.
- Exit code `0`.

- [ ] **Step 3: Inspect the exact insertion order**

Run:

```bash
rg -n "zacharias|상번제의 시간은 십자가|crucifixion|신약 시대의 성도들도" public/index.html
```

Expected ordering:

1. `/art/zacharias.jpg`
2. `상번제의 시간은 십자가`
3. `/art/crucifixion.jpg`
4. `신약 시대의 성도들도`

- [ ] **Step 4: Start a local server for browser verification**

Run:

```bash
bun run dev
```

Expected:

- Wrangler prints a local URL, normally `http://localhost:8787`.
- Keep this process running for the browser checks.

- [ ] **Step 5: Browser-check desktop and mobile widths**

Open:

```text
http://localhost:8787/#about
```

Verify:

- The new crucifixion paragraph appears after Zechariah and before Peter and John.
- The Velazquez image renders.
- The image is not visually broken or stretched.
- The section does not say that Jesus prayed at the prayer time.
- Desktop width around `1280x900` is readable.
- Mobile width around `390x844` is readable.

- [ ] **Step 6: Stop the dev server**

Press `Ctrl-C` in the `bun run dev` terminal.

- [ ] **Step 7: Final status check**

Run:

```bash
git status --short
```

Expected:

- No uncommitted files after the three task commits.

## Self-Review

- Spec coverage: covered approved placement, Mark 15 textual basis, sacrifice-centered theology, classical artwork, existing `.art` styling, no API changes, image render checks, and full test verification.
- Placeholder scan: no deferred implementation markers or undefined functions remain in this plan.
- Type consistency: the only new test imports `../public/index.html?raw` and uses Vitest APIs already present in the repo.

# Tamid Prayer Times Correction Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Correct the "상번제란?" content so New Testament Tamid examples use only the third-hour and ninth-hour pattern, removing Peter's sixth-hour rooftop vision and adding the Pentecost third-hour blessing.

**Architecture:** This is a static content update. The explanatory article is stored as structured data in `public/i18n.js`, and tests inspect serialized `ABOUT_SECTIONS` data in `test/content.test.ts`.

**Tech Stack:** Bun, Vitest, Cloudflare Workers static assets, browser-rendered JavaScript modules.

---

## File Structure

- Modify: `test/content.test.ts`
  - Adds regression tests for the corrected Tamid prayer-time examples.
  - Keeps tests at the content-data level because the about page is rendered from `ABOUT_SECTIONS`.
- Modify: `public/i18n.js`
  - Updates `ABOUT_SECTIONS.ko`.
  - Updates `ABOUT_SECTIONS.en`.
  - Leaves API, push, schedule, Worker, manifest, CSS, and image assets unchanged.
- Reference: `docs/superpowers/specs/2026-07-05-tamid-prayer-times-correction-design.md`
  - Defines the approved scope and wording constraints.

## Source Standard

Use the user-provided reference as the content standard: https://churchofgod.wiki/상번제

The implementation must preserve this rule: New Testament Tamid examples align to the third hour and ninth hour. Peter's sixth-hour rooftop vision must not be presented as a Tamid prayer-time example.

---

### Task 1: Korean Content Correction

**Files:**
- Modify: `test/content.test.ts:49`
- Modify: `public/i18n.js:188-198`

- [ ] **Step 1: Add the failing Korean regression test**

Insert this new `describe` block after the existing `describe('상번제란? 십자가 연결 콘텐츠', ...)` block and before `describe('public shell', ...)` in `test/content.test.ts`.

```ts
describe('상번제 정시기도 근거', () => {
  it('한국어 콘텐츠는 제육시 베드로 환상을 제거하고 제삼시 오순절 근거를 포함한다', () => {
    const text = serialized('ko');

    expect(text).not.toContain('이튿날 베드로도 한낮의 기도 시간');
    expect(text).not.toContain('사도행전 10:9-16');
    expect(text).not.toContain('/art/fetti-vision.jpg');
    expect(text).toContain('오순절');
    expect(text).toContain('성령');
    expect(text).toContain('제 삼시');
    expect(text).toContain('사도행전 2:1-15');
    expect(text).toContain('사도행전 3:1');
    expect(text).toContain('사도행전 10:3');
  });
});
```

- [ ] **Step 2: Run the Korean regression test to verify it fails**

Run:

```bash
bun run test -- test/content.test.ts -t "한국어 콘텐츠는 제육시 베드로 환상을 제거하고 제삼시 오순절 근거를 포함한다"
```

Expected: FAIL. The current content still contains `사도행전 10:9-16` and `/art/fetti-vision.jpg`, and does not contain `사도행전 2:1-15`.

- [ ] **Step 3: Replace the Korean New Testament example block**

In `public/i18n.js`, replace the current Korean block from the paragraph beginning `그래서 신약의 기도 시간은 단순한 습관이 아닙니다.` through the paragraph beginning `그래서 우리도 아침과 오후` with this block.

```js
    { type: 'p', html: '그래서 신약의 기도 시간은 단순한 습관이 아닙니다. 우리는 사람의 공로가 아니라, 우리를 위해 희생제물이 되신 그리스도를 의지해 하나님께 나아갑니다.' },
    { type: 'p', html: '신약 시대의 성도들에게도 상번제의 제삼시와 제구시의 뜻은 이어졌습니다. 오순절에는 약속하신 성령의 축복이 제삼시 무렵에 내려졌고,' },
    { type: 'quote', text: '오순절날이 이미 이르매 저희가 다 같이 한곳에 모였더니 … 때가 제 삼시니 너희 생각과 같이 이 사람들이 취한 것이 아니라', cite: '사도행전 2:1-15 (개역한글)' },
    { type: 'p', html: '베드로와 요한은 오후 기도 시간에 성전으로 올라갔습니다.' },
    { type: 'quote', text: '제 구 시 기도 시간에 베드로와 요한이 성전에 올라갈새', cite: '사도행전 3:1 (개역한글)' },
    { type: 'figure', src: '/art/raphael-lame-man.jpg', alt: '성전 기둥 사이에서 앉은뱅이를 고치는 베드로와 요한', caption: '〈앉은뱅이를 고치는 베드로와 요한〉 — 라파엘로, 1515년경', width: 760, height: 489 },
    { type: 'p', html: '같은 오후 기도 시간(제구시), 가이사랴의 이방인 백부장 고넬료도 자기 집에서 기도하다가 환상 중에 하나님의 사자를 만났습니다.' },
    { type: 'quote', text: '하루는 제 구시쯤 되어 환상 중에 밝히 보매 하나님의 사자가 들어와 가로되 고넬료야 하니', cite: '사도행전 10:3 (개역한글)' },
    { type: 'figure', src: '/art/cornelius.jpg', alt: '기도 중 천사를 만나 무릎 꿇은 백부장 고넬료', caption: '〈고넬료의 환상〉 — 헤르브란트 판 덴 에이크하우트, 1664', width: 760, height: 574 },
    { type: 'p', html: '그래서 우리도 제삼시와 제구시의 뜻을 따라 아침과 오후, <strong>하루 두 번</strong> 하던 일을 멈추고 하나님 앞에 나아갑니다.' },
```

- [ ] **Step 4: Run the Korean regression test to verify it passes**

Run:

```bash
bun run test -- test/content.test.ts -t "한국어 콘텐츠는 제육시 베드로 환상을 제거하고 제삼시 오순절 근거를 포함한다"
```

Expected: PASS.

- [ ] **Step 5: Commit the Korean correction**

Run:

```bash
git add test/content.test.ts public/i18n.js
git commit -m "🐛 상번제 한국어 기도 시간 근거 보정"
```

Expected: Commit succeeds with changes in `test/content.test.ts` and `public/i18n.js`.

---

### Task 2: English Content Correction

**Files:**
- Modify: `test/content.test.ts`
- Modify: `public/i18n.js:220-230`

- [ ] **Step 1: Add the failing English regression test**

Add this test inside the existing `describe('상번제 정시기도 근거', ...)` block in `test/content.test.ts`, after the Korean test.

```ts
  it('영어 콘텐츠는 sixth-hour Peter vision을 제거하고 third-hour Pentecost 근거를 포함한다', () => {
    const text = serialized('en');

    expect(text).not.toContain('Peter went up to the housetop');
    expect(text).not.toContain('same rhythm of prayer');
    expect(text).not.toContain('Acts 10:9-16');
    expect(text).not.toContain('/art/fetti-vision.jpg');
    expect(text).toContain('Pentecost');
    expect(text).toContain('Holy Spirit');
    expect(text).toContain('third hour');
    expect(text).toContain('Acts 2:1-15');
    expect(text).toContain('Acts 3:1');
    expect(text).toContain('Acts 10:3');
  });
```

- [ ] **Step 2: Run the English regression test to verify it fails**

Run:

```bash
bun run test -- test/content.test.ts -t "영어 콘텐츠는 sixth-hour Peter vision을 제거하고 third-hour Pentecost 근거를 포함한다"
```

Expected: FAIL. The current English content still contains `Acts 10:9-16` and `/art/fetti-vision.jpg`, and does not contain `Acts 2:1-15`.

- [ ] **Step 3: Replace the English New Testament example block**

In `public/i18n.js`, replace the current English block from the paragraph beginning `So fixed-time prayer in the New Testament is not mere habit.` through the paragraph beginning `So we also pause morning and afternoon` with this block.

```js
    { type: 'p', html: 'So fixed-time prayer in the New Testament is not mere habit. We come before God not by human merit, but by relying on Christ, who became the sacrifice for us.' },
    { type: 'p', html: 'New Testament examples also align with this <strong>third-hour and ninth-hour</strong> rhythm. On Pentecost, the promised Holy Spirit was poured out around the third hour.' },
    { type: 'quote', text: 'For these are not drunken, as ye suppose, seeing it is but the third hour of the day.', cite: 'Acts 2:1-15 (KJV)' },
    { type: 'p', html: 'Peter and John went up to the temple at the ninth-hour prayer time.' },
    { type: 'quote', text: 'Now Peter and John went up together into the temple at the hour of prayer, being the ninth hour.', cite: 'Acts 3:1 (KJV)' },
    { type: 'figure', src: '/art/raphael-lame-man.jpg', alt: 'Peter and John healing the lame man between temple columns', caption: 'The Healing of the Lame Man — Raphael, c. 1515', width: 760, height: 489 },
    { type: 'p', html: 'At the same afternoon prayer time, the ninth hour, Cornelius the centurion was praying in his house when an angel of God came to him in a vision.' },
    { type: 'quote', text: 'He saw in a vision evidently about the ninth hour of the day an angel of God coming in to him, and saying unto him, Cornelius.', cite: 'Acts 10:3 (KJV)' },
    { type: 'figure', src: '/art/cornelius.jpg', alt: 'Cornelius kneeling as an angel appears during prayer', caption: 'The Vision of Cornelius — Gerbrand van den Eeckhout, 1664', width: 760, height: 574 },
    { type: 'p', html: 'So we also follow the meaning of the third and ninth hours, pausing morning and afternoon, <strong>twice each day</strong>, and come before God.' },
```

- [ ] **Step 4: Run the English regression test to verify it passes**

Run:

```bash
bun run test -- test/content.test.ts -t "영어 콘텐츠는 sixth-hour Peter vision을 제거하고 third-hour Pentecost 근거를 포함한다"
```

Expected: PASS.

- [ ] **Step 5: Commit the English correction**

Run:

```bash
git add test/content.test.ts public/i18n.js
git commit -m "🐛 상번제 영어 기도 시간 근거 보정"
```

Expected: Commit succeeds with changes in `test/content.test.ts` and `public/i18n.js`.

---

### Task 3: Full Verification

**Files:**
- Verify: `test/content.test.ts`
- Verify: `public/i18n.js`

- [ ] **Step 1: Run the full test suite**

Run:

```bash
bun run test
```

Expected: PASS for all Vitest files.

- [ ] **Step 2: Verify the correction strings directly**

Run:

```bash
rg -n "사도행전 10:9-16|Acts 10:9-16|fetti-vision|오순절|Acts 2:1-15" public/i18n.js test/content.test.ts
```

Expected:

- `사도행전 10:9-16`, `Acts 10:9-16`, and `fetti-vision` appear only in negative test assertions in `test/content.test.ts`.
- `오순절` appears in `public/i18n.js` and in the Korean positive test assertion.
- `Acts 2:1-15` appears in `public/i18n.js` and in the English positive test assertion.

- [ ] **Step 3: Verify git state**

Run:

```bash
git status --short
```

Expected: no output.


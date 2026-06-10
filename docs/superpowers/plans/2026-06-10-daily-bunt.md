# daily-bunt (상번제 알람 PWA) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 교회 식구들에게 하루 두 번(하절기 KST 9:00/15:00, 동절기 10:00/14:30) 상번제 기도 푸시 알림을 보내는 PWA를 Cloudflare Worker 하나로 구현한다.

**Architecture:** 단일 Cloudflare Worker가 정적 PWA 서빙(assets) + 구독 API(fetch) + 크론 발송(scheduled)을 모두 담당. 구독은 KV에 저장하되 **구독 JSON을 KV 메타데이터에 넣어** list 한 번으로 발송 가능하게 한다. 무료 플랜의 invocation당 서브리퀘스트 50개 제한 때문에 발송은 **20개씩 배치**로 처리하고, self service binding(`SELF`)으로 다음 배치를 체이닝한다.

**Tech Stack:** TypeScript, Cloudflare Workers (wrangler), Workers KV, `@block65/webcrypto-web-push@1.0.2`, vitest 4.1 + `@cloudflare/vitest-pool-workers`, bun (패키지 매니저), 프런트는 바닐라 HTML/CSS/JS.

---

## 파일 구조

```
wrangler.jsonc          — Worker 설정 (assets, KV, cron, self service binding)
package.json            — 스크립트/의존성 (bun)
tsconfig.json
vitest.config.ts        — workers pool + 테스트용 VAPID 바인딩
.gitignore              — node_modules, .wrangler, .dev.vars
.dev.vars               — 로컬 dev 시크릿 (커밋 안 함)
src/
  index.ts              — Env 타입, fetch 라우팅, scheduled 핸들러 (얇게, 배선만)
  schedule.ts           — 절기/슬롯 순수 로직 (테스트 핵심)
  push.ts               — sendBatch: KV list → Web Push 발송 → 만료 청소
  admin.ts              — /admin HTML + 절기 토글/테스트 발송 핸들러
test/
  schedule.test.ts
  push.test.ts
  api.test.ts
public/
  index.html            — 홈 + 햄버거 메뉴(상번제란?/설치 안내/옵션) SPA
  styles.css
  app.js                — 구독 로직, iOS 감지, 패널 전환
  sw.js                 — push / notificationclick / pushsubscriptionchange
  manifest.webmanifest
  icons/icon-192.png, icon-512.png
scripts/gen_icons.py    — Pillow로 아이콘 생성 (uv run)
README.md               — 배포/운영 절차
```

**핵심 데이터 계약**

- KV key `sub:<sha256hex(endpoint)>` — value = 구독 JSON 문자열, **metadata = 구독 객체** (`{endpoint, keys:{p256dh,auth}}`, 900바이트 제한 검증)
- KV key `config:season` — `"summer" | "winter"`, 없으면 `"summer"`
- KV key `state:lastSlot` — 마지막 발송 슬롯 (`"2026-06-10T00:00"` 형식)
- Cron(UTC): `0,30 0,1,5,6 * * *` — 하루 8회 깨어나 절기에 맞는 2회만 발송
  - summer → UTC `00:00`, `06:00` (KST 9시/15시) / winter → UTC `01:00`, `05:30` (KST 10시/14시30분)
- `/internal/send?cursor=…` — `X-Internal-Token: <ADMIN_TOKEN>` 필수. 한 배치(20개) 발송 후 다음 cursor가 있으면 `SELF.fetch`로 체이닝

---

### Task 1: 프로젝트 스캐폴딩

**Files:**
- Create: `package.json`, `wrangler.jsonc`, `tsconfig.json`, `vitest.config.ts`, `.gitignore`, `.dev.vars`

- [ ] **Step 1: bun 초기화 및 의존성 설치**

```bash
cd /Users/pildong/playground/daily-bunt
bun init -y 2>/dev/null; rm -f index.ts  # bun이 만든 잡파일 정리
bun add @block65/webcrypto-web-push
bun add -d wrangler typescript @cloudflare/workers-types vitest@^4.1.0 @cloudflare/vitest-pool-workers
```

Expected: `package.json`에 의존성 추가됨.

- [ ] **Step 2: VAPID 키 2쌍 생성 (테스트용 + 로컬 dev용)**

```bash
bunx web-push generate-vapid-keys --json   # 1회: 테스트용 (vitest.config.ts에 커밋)
bunx web-push generate-vapid-keys --json   # 1회: 로컬 dev용 (.dev.vars, 커밋 안 함)
```

Expected: 각각 `{"publicKey":"B...","privateKey":"..."}` 출력. 프로덕션 키는 배포 시 별도 생성(README).

- [ ] **Step 3: 설정 파일 작성**

`wrangler.jsonc`:
```jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "daily-bunt",
  "main": "src/index.ts",
  "compatibility_date": "2026-06-01",
  "assets": { "directory": "./public", "binding": "ASSETS" },
  "kv_namespaces": [{ "binding": "KV", "id": "PLACEHOLDER_REPLACE_ON_DEPLOY" }],
  "services": [{ "binding": "SELF", "service": "daily-bunt" }],
  "triggers": { "crons": ["0,30 0,1,5,6 * * *"] },
  "observability": { "enabled": true }
}
```

`tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ES2022",
    "moduleResolution": "bundler",
    "strict": true,
    "noEmit": true,
    "skipLibCheck": true,
    "lib": ["ES2022"],
    "types": ["@cloudflare/workers-types"]
  },
  "include": ["src/**/*.ts", "test/**/*.ts"]
}
```

`vitest.config.ts` (키는 Step 2의 테스트용 키로 치환):
```ts
import { defineConfig } from 'vitest/config';
import { cloudflareTest } from '@cloudflare/vitest-pool-workers';

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: './wrangler.jsonc' },
      miniflare: {
        bindings: {
          VAPID_SUBJECT: 'mailto:test@example.com',
          VAPID_PUBLIC_KEY: '<테스트용 publicKey>',
          VAPID_PRIVATE_KEY: '<테스트용 privateKey>',
          ADMIN_TOKEN: 'test-admin-token',
        },
      },
    }),
  ],
});
```
(참고: `cloudflareTest` 플러그인 API가 설치 버전에서 다르면 구버전 `defineWorkersConfig` + `poolOptions.workers.miniflare.bindings`로 동일 설정.)

`.gitignore`:
```
node_modules
.wrangler
.dev.vars
```

`.dev.vars` (dev용 키):
```
VAPID_SUBJECT=mailto:pildongkim@gmail.com
VAPID_PUBLIC_KEY=<dev publicKey>
VAPID_PRIVATE_KEY=<dev privateKey>
ADMIN_TOKEN=<openssl rand -hex 16 결과>
```

`package.json` scripts:
```json
{
  "scripts": {
    "dev": "wrangler dev --test-scheduled",
    "test": "vitest run",
    "deploy": "wrangler deploy",
    "icons": "uv run scripts/gen_icons.py"
  }
}
```

- [ ] **Step 4: 빈 엔트리로 부팅 확인**

`src/index.ts` (임시 최소):
```ts
export default {
  async fetch(): Promise<Response> {
    return new Response('ok');
  },
} satisfies ExportedHandler;
```

Run: `bunx tsc --noEmit` / Expected: 에러 없음.

- [ ] **Step 5: Commit** — `🎉 프로젝트 스캐폴딩 (wrangler/vitest/bun 설정)`

---

### Task 2: schedule.ts — 절기/슬롯 순수 로직 (TDD)

**Files:**
- Create: `src/schedule.ts`, `test/schedule.test.ts`

- [ ] **Step 1: 실패하는 테스트 작성**

`test/schedule.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { KST_TIMES, parseSeason, slotFor } from '../src/schedule';

describe('parseSeason', () => {
  it('winter 문자열만 winter, 나머지는 summer', () => {
    expect(parseSeason('winter')).toBe('winter');
    expect(parseSeason('summer')).toBe('summer');
    expect(parseSeason(null)).toBe('summer');
    expect(parseSeason('garbage')).toBe('summer');
  });
});

describe('slotFor', () => {
  it('하절기: UTC 00:00, 06:00에만 슬롯 반환 (KST 9시/15시)', () => {
    expect(slotFor(new Date('2026-06-10T00:00:00Z'), 'summer')).toBe('2026-06-10T00:00');
    expect(slotFor(new Date('2026-06-10T06:00:00Z'), 'summer')).toBe('2026-06-10T06:00');
    expect(slotFor(new Date('2026-06-10T01:00:00Z'), 'summer')).toBeNull();
    expect(slotFor(new Date('2026-06-10T05:30:00Z'), 'summer')).toBeNull();
  });
  it('동절기: UTC 01:00, 05:30에만 슬롯 반환 (KST 10시/14시30분)', () => {
    expect(slotFor(new Date('2026-01-10T01:00:00Z'), 'winter')).toBe('2026-01-10T01:00');
    expect(slotFor(new Date('2026-01-10T05:30:00Z'), 'winter')).toBe('2026-01-10T05:30');
    expect(slotFor(new Date('2026-01-10T00:00:00Z'), 'winter')).toBeNull();
    expect(slotFor(new Date('2026-01-10T06:00:00Z'), 'winter')).toBeNull();
  });
});

describe('KST_TIMES', () => {
  it('표시용 KST 시각', () => {
    expect(KST_TIMES.summer).toEqual(['09:00', '15:00']);
    expect(KST_TIMES.winter).toEqual(['10:00', '14:30']);
  });
});
```

- [ ] **Step 2: 실패 확인** — Run: `bun run test` / Expected: FAIL (모듈 없음)

- [ ] **Step 3: 구현**

`src/schedule.ts`:
```ts
export type Season = 'summer' | 'winter';

export const UTC_SLOTS: Record<Season, readonly string[]> = {
  summer: ['00:00', '06:00'], // KST 09:00, 15:00
  winter: ['01:00', '05:30'], // KST 10:00, 14:30
};

export const KST_TIMES: Record<Season, readonly string[]> = {
  summer: ['09:00', '15:00'],
  winter: ['10:00', '14:30'],
};

export function parseSeason(value: string | null): Season {
  return value === 'winter' ? 'winter' : 'summer';
}

/** 해당 UTC 시각이 절기의 발송 시각이면 슬롯 ID("YYYY-MM-DDTHH:MM")를, 아니면 null. */
export function slotFor(date: Date, season: Season): string | null {
  const iso = date.toISOString();
  const hhmm = iso.slice(11, 16);
  return UTC_SLOTS[season].includes(hhmm) ? iso.slice(0, 16) : null;
}
```

- [ ] **Step 4: 통과 확인** — Run: `bun run test` / Expected: PASS
- [ ] **Step 5: Commit** — `✨ 절기/슬롯 판정 로직`

---

### Task 3: push.ts — 배치 발송 + 만료 청소 (TDD)

**Files:**
- Create: `src/push.ts`, `test/push.test.ts`

설계: `sendBatch(env, cursor, fetchFn)`은 KV `list({prefix:'sub:', limit:20, cursor})` 한 페이지의 **metadata**로 바로 발송한다. 404/410이면 해당 키 삭제. 반환 `{sent, removed, failed, cursor}` (cursor는 다음 페이지, 없으면 null). 서브리퀘스트: list 1 + push ≤20 + delete ≤20 = 최악 41 < 50.

- [ ] **Step 1: 실패하는 테스트 작성**

`test/push.test.ts`:
```ts
import { env } from 'cloudflare:test';
import { beforeEach, describe, expect, it } from 'vitest';
import { sendBatch, subKey } from '../src/push';

/** 브라우저 구독처럼 유효한 P-256 키를 가진 테스트 구독 생성 */
async function makeSubscription(endpoint: string) {
  const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const raw = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const auth = crypto.getRandomValues(new Uint8Array(16));
  const b64url = (u: Uint8Array) =>
    btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return { endpoint, keys: { p256dh: b64url(raw), auth: b64url(auth) } };
}

async function seed(endpoint: string) {
  const sub = await makeSubscription(endpoint);
  await env.KV.put(await subKey(endpoint), JSON.stringify(sub), { metadata: sub });
  return sub;
}

beforeEach(async () => {
  const all = await env.KV.list({ prefix: 'sub:' });
  for (const k of all.keys) await env.KV.delete(k.name);
});

describe('sendBatch', () => {
  it('모든 구독에 발송하고 성공 수를 센다', async () => {
    await seed('https://push.example.com/a');
    await seed('https://push.example.com/b');
    const calls: string[] = [];
    const fetchFn = (async (url: RequestInfo | URL) => {
      calls.push(String(url));
      return new Response(null, { status: 201 });
    }) as typeof fetch;
    const result = await sendBatch(env, undefined, fetchFn);
    expect(result.sent).toBe(2);
    expect(result.removed).toBe(0);
    expect(result.cursor).toBeNull();
    expect(calls.sort()).toEqual(['https://push.example.com/a', 'https://push.example.com/b']);
  });

  it('410 응답이면 구독을 삭제한다', async () => {
    await seed('https://push.example.com/dead');
    const fetchFn = (async () => new Response(null, { status: 410 })) as typeof fetch;
    const result = await sendBatch(env, undefined, fetchFn);
    expect(result.removed).toBe(1);
    expect((await env.KV.list({ prefix: 'sub:' })).keys.length).toBe(0);
  });

  it('개별 실패는 failed로 세고 나머지는 계속 발송한다', async () => {
    await seed('https://push.example.com/ok');
    await seed('https://push.example.com/boom');
    const fetchFn = (async (url: RequestInfo | URL) => {
      if (String(url).endsWith('boom')) throw new Error('network');
      return new Response(null, { status: 201 });
    }) as typeof fetch;
    const result = await sendBatch(env, undefined, fetchFn);
    expect(result.sent).toBe(1);
    expect(result.failed).toBe(1);
  });

  it('20개 초과면 cursor를 반환한다', async () => {
    for (let i = 0; i < 25; i++) await seed(`https://push.example.com/n${i}`);
    const fetchFn = (async () => new Response(null, { status: 201 })) as typeof fetch;
    const first = await sendBatch(env, undefined, fetchFn);
    expect(first.sent).toBe(20);
    expect(first.cursor).not.toBeNull();
    const second = await sendBatch(env, first.cursor!, fetchFn);
    expect(second.sent).toBe(5);
    expect(second.cursor).toBeNull();
  });
});
```

- [ ] **Step 2: 실패 확인** — Run: `bun run test` / Expected: FAIL

- [ ] **Step 3: 구현**

`src/push.ts`:
```ts
import { buildPushPayload, type PushSubscription } from '@block65/webcrypto-web-push';
import type { Env } from './index';

export const BATCH_SIZE = 20;

export interface StoredSub {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

export async function subKey(endpoint: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint));
  const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `sub:${hex}`;
}

export interface BatchResult {
  sent: number;
  removed: number;
  failed: number;
  cursor: string | null;
}

const MESSAGE = JSON.stringify({
  title: '상번제',
  body: '🙏 상번제 기도 시간입니다',
});

export async function sendBatch(
  env: Env,
  cursor: string | undefined,
  fetchFn: typeof fetch = fetch,
): Promise<BatchResult> {
  const vapid = {
    subject: env.VAPID_SUBJECT,
    publicKey: env.VAPID_PUBLIC_KEY,
    privateKey: env.VAPID_PRIVATE_KEY,
  };
  const page = await env.KV.list<StoredSub>({ prefix: 'sub:', limit: BATCH_SIZE, cursor });
  let sent = 0;
  let removed = 0;
  let failed = 0;
  for (const key of page.keys) {
    const sub = key.metadata;
    if (!sub) {
      await env.KV.delete(key.name);
      removed++;
      continue;
    }
    try {
      const payload = await buildPushPayload(
        { data: MESSAGE, options: { ttl: 3600, urgency: 'high' } },
        sub as PushSubscription,
        vapid,
      );
      const res = await fetchFn(sub.endpoint, payload);
      if (res.status === 404 || res.status === 410) {
        await env.KV.delete(key.name);
        removed++;
      } else if (res.ok) {
        sent++;
      } else {
        failed++;
      }
    } catch {
      failed++;
    }
  }
  return { sent, removed, failed, cursor: page.list_complete ? null : page.cursor };
}
```

(참고: `res.ok`는 201 포함 2xx 전부 커버.)

- [ ] **Step 4: 통과 확인** — Run: `bun run test` / Expected: PASS (Env 타입은 Task 4 전이므로 임시로 `src/index.ts`에 Env export 추가 필요 시 같이 작성)
- [ ] **Step 5: Commit** — `✨ Web Push 배치 발송 + 만료 구독 청소`

---

### Task 4: index.ts — 라우팅 + scheduled (TDD)

**Files:**
- Modify: `src/index.ts`
- Create: `test/api.test.ts`

설계: 라우트 — `POST /api/subscribe`, `POST /api/unsubscribe`, `GET /api/status`, `GET|POST /internal/send`(X-Internal-Token 검증, 배치 후 cursor 있으면 `ctx.waitUntil(env.SELF.fetch(...))` 체이닝), `/admin*`(Task 5). 나머지는 `env.ASSETS.fetch(request)`로 폴백. `scheduled`는 슬롯 판정 + lastSlot 중복 가드 + `/internal/send` 킥오프만.

- [ ] **Step 1: 실패하는 테스트 작성**

`test/api.test.ts`:
```ts
import { env, createExecutionContext, waitOnExecutionContext } from 'cloudflare:test';
import { beforeEach, describe, expect, it } from 'vitest';
import worker from '../src/index';
import { subKey } from '../src/push';

const sub = {
  endpoint: 'https://push.example.com/abc',
  keys: { p256dh: 'BPdummy', auth: 'authdummy' },
};

function req(path: string, init?: RequestInit & { token?: string }) {
  const headers = new Headers(init?.headers);
  if (init?.token) headers.set('X-Internal-Token', init.token);
  return new Request(`https://daily-bunt.example${path}`, { ...init, headers });
}

async function call(request: Request) {
  const ctx = createExecutionContext();
  const res = await worker.fetch(request, env, ctx);
  await waitOnExecutionContext(ctx);
  return res;
}

beforeEach(async () => {
  for (const prefix of ['sub:', 'state:', 'config:']) {
    const all = await env.KV.list({ prefix });
    for (const k of all.keys) await env.KV.delete(k.name);
  }
});

describe('POST /api/subscribe', () => {
  it('구독을 저장한다 (value + metadata)', async () => {
    const res = await call(req('/api/subscribe', {
      method: 'POST',
      body: JSON.stringify(sub),
      headers: { 'Content-Type': 'application/json' },
    }));
    expect(res.status).toBe(201);
    const key = await subKey(sub.endpoint);
    const { value, metadata } = await env.KV.getWithMetadata(key);
    expect(JSON.parse(value!)).toEqual(sub);
    expect(metadata).toEqual(sub);
  });

  it('잘못된 페이로드는 400', async () => {
    for (const body of ['not-json', '{}', JSON.stringify({ endpoint: 'http://insecure', keys: sub.keys })]) {
      const res = await call(req('/api/subscribe', { method: 'POST', body }));
      expect(res.status).toBe(400);
    }
  });
});

describe('POST /api/unsubscribe', () => {
  it('구독을 삭제한다', async () => {
    await call(req('/api/subscribe', { method: 'POST', body: JSON.stringify(sub) }));
    const res = await call(req('/api/unsubscribe', { method: 'POST', body: JSON.stringify({ endpoint: sub.endpoint }) }));
    expect(res.status).toBe(200);
    expect(await env.KV.get(await subKey(sub.endpoint))).toBeNull();
  });
});

describe('GET /api/status', () => {
  it('절기/시간/VAPID 공개키를 반환한다', async () => {
    const res = await call(req('/api/status'));
    const body = await res.json() as any;
    expect(body.season).toBe('summer');
    expect(body.times).toEqual(['09:00', '15:00']);
    expect(body.vapidPublicKey).toBe(env.VAPID_PUBLIC_KEY);
  });
  it('동절기 설정이 반영된다', async () => {
    await env.KV.put('config:season', 'winter');
    const body = await (await call(req('/api/status'))).json() as any;
    expect(body.season).toBe('winter');
    expect(body.times).toEqual(['10:00', '14:30']);
  });
});

describe('/internal/send', () => {
  it('토큰 없으면 401', async () => {
    expect((await call(req('/internal/send', { method: 'POST' }))).status).toBe(401);
  });
});

describe('scheduled', () => {
  async function runScheduled(at: string) {
    const ctx = createExecutionContext();
    await worker.scheduled(
      { scheduledTime: Date.parse(at), cron: '0,30 0,1,5,6 * * *', noRetry() {} } as ScheduledController,
      env, ctx,
    );
    await waitOnExecutionContext(ctx);
  }

  it('하절기 발송 시각이면 lastSlot을 기록한다', async () => {
    await runScheduled('2026-06-10T00:00:00Z');
    expect(await env.KV.get('state:lastSlot')).toBe('2026-06-10T00:00');
  });

  it('발송 시각이 아니면 아무것도 안 한다', async () => {
    await runScheduled('2026-06-10T01:00:00Z'); // 하절기에 UTC 01:00은 슬롯 아님
    expect(await env.KV.get('state:lastSlot')).toBeNull();
  });
});
```

- [ ] **Step 2: 실패 확인** — Run: `bun run test` / Expected: FAIL

- [ ] **Step 3: 구현**

`src/index.ts`:
```ts
import { handleAdmin } from './admin';
import { sendBatch, subKey, type StoredSub } from './push';
import { KST_TIMES, parseSeason, slotFor } from './schedule';

export interface Env {
  KV: KVNamespace;
  SELF: Fetcher;
  ASSETS: Fetcher;
  VAPID_SUBJECT: string;
  VAPID_PUBLIC_KEY: string;
  VAPID_PRIVATE_KEY: string;
  ADMIN_TOKEN: string;
}

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

function isValidSub(value: unknown): value is StoredSub {
  const sub = value as StoredSub;
  return (
    !!sub && typeof sub.endpoint === 'string' && sub.endpoint.startsWith('https://') &&
    !!sub.keys && typeof sub.keys.p256dh === 'string' && typeof sub.keys.auth === 'string' &&
    JSON.stringify({ endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } }).length <= 900
  );
}

/** 다음 배치 킥오프 (응답을 기다리지 않고 waitUntil로 던짐) */
function kickoffSend(env: Env, ctx: ExecutionContext, cursor?: string): void {
  const url = new URL('https://daily-bunt.internal/internal/send');
  if (cursor) url.searchParams.set('cursor', cursor);
  ctx.waitUntil(env.SELF.fetch(url, { method: 'POST', headers: { 'X-Internal-Token': env.ADMIN_TOKEN } }));
}

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;

    if (pathname === '/api/subscribe' && request.method === 'POST') {
      let body: unknown;
      try { body = await request.json(); } catch { return json({ error: 'invalid json' }, 400); }
      if (!isValidSub(body)) return json({ error: 'invalid subscription' }, 400);
      const stored: StoredSub = { endpoint: body.endpoint, keys: { p256dh: body.keys.p256dh, auth: body.keys.auth } };
      await env.KV.put(await subKey(stored.endpoint), JSON.stringify(stored), { metadata: stored });
      return json({ ok: true }, 201);
    }

    if (pathname === '/api/unsubscribe' && request.method === 'POST') {
      let body: { endpoint?: string };
      try { body = await request.json(); } catch { return json({ error: 'invalid json' }, 400); }
      if (typeof body.endpoint !== 'string') return json({ error: 'endpoint required' }, 400);
      await env.KV.delete(await subKey(body.endpoint));
      return json({ ok: true });
    }

    if (pathname === '/api/status') {
      const season = parseSeason(await env.KV.get('config:season'));
      return json({ season, times: KST_TIMES[season], vapidPublicKey: env.VAPID_PUBLIC_KEY });
    }

    if (pathname === '/internal/send' && request.method === 'POST') {
      if (request.headers.get('X-Internal-Token') !== env.ADMIN_TOKEN) return json({ error: 'unauthorized' }, 401);
      const cursor = url.searchParams.get('cursor') ?? undefined;
      const result = await sendBatch(env, cursor);
      if (result.cursor) kickoffSend(env, ctx, result.cursor);
      return json(result);
    }

    if (pathname.startsWith('/admin')) {
      return handleAdmin(request, env, ctx, kickoffSend);
    }

    return env.ASSETS.fetch(request);
  },

  async scheduled(controller, env, ctx): Promise<void> {
    const season = parseSeason(await env.KV.get('config:season'));
    const slot = slotFor(new Date(controller.scheduledTime), season);
    if (!slot) return;
    if ((await env.KV.get('state:lastSlot')) === slot) return;
    await env.KV.put('state:lastSlot', slot);
    kickoffSend(env, ctx);
  },
} satisfies ExportedHandler<Env>;
```

(주의: `handleAdmin`은 Task 5에서 작성 — Task 4 시점에는 `return new Response('admin: 준비 중', { status: 503 })`을 리턴하는 스텁 `src/admin.ts`를 만들어 컴파일만 통과시킨다:)
```ts
// src/admin.ts (Task 4 시점 스텁)
import type { Env } from './index';
export async function handleAdmin(
  _request: Request, _env: Env, _ctx: ExecutionContext,
  _kickoff: (env: Env, ctx: ExecutionContext, cursor?: string) => void,
): Promise<Response> {
  return new Response('admin: 준비 중', { status: 503 });
}
```

- [ ] **Step 4: 통과 확인** — Run: `bun run test` / Expected: PASS
- [ ] **Step 5: Commit** — `✨ 구독 API + 크론 스케줄 핸들러`

---

### Task 5: admin.ts — 관리 페이지 (TDD)

**Files:**
- Modify: `src/admin.ts` (스텁 → 구현)
- Create: `test/admin.test.ts`

설계: `GET /admin?token=…` — 토큰 일치 시 HTML(현재 절기, 구독자 수, 절기 토글 버튼, 테스트 발송 버튼). `POST /admin/season` — `{season}` JSON, `X-Admin-Token` 헤더 검증, KV 갱신. `POST /admin/test-send` — 검증 후 `kickoff` 호출, 202. 토큰 불일치/부재는 401.

- [ ] **Step 1: 실패하는 테스트 작성**

`test/admin.test.ts`:
```ts
import { env, createExecutionContext, waitOnExecutionContext } from 'cloudflare:test';
import { beforeEach, describe, expect, it } from 'vitest';
import worker from '../src/index';

const TOKEN = 'test-admin-token';

async function call(path: string, init?: RequestInit) {
  const ctx = createExecutionContext();
  const res = await worker.fetch(new Request(`https://x.example${path}`, init), env, ctx);
  await waitOnExecutionContext(ctx);
  return res;
}

beforeEach(async () => {
  const all = await env.KV.list({ prefix: 'config:' });
  for (const k of all.keys) await env.KV.delete(k.name);
});

describe('/admin', () => {
  it('토큰 없으면 401', async () => {
    expect((await call('/admin')).status).toBe(401);
    expect((await call('/admin?token=wrong')).status).toBe(401);
  });
  it('토큰 맞으면 관리 페이지', async () => {
    const res = await call(`/admin?token=${TOKEN}`);
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('하절기');
  });
  it('POST /admin/season 으로 절기 전환', async () => {
    const res = await call('/admin/season', {
      method: 'POST',
      headers: { 'X-Admin-Token': TOKEN, 'Content-Type': 'application/json' },
      body: JSON.stringify({ season: 'winter' }),
    });
    expect(res.status).toBe(200);
    expect(await env.KV.get('config:season')).toBe('winter');
  });
  it('POST /admin/test-send 는 202', async () => {
    const res = await call('/admin/test-send', { method: 'POST', headers: { 'X-Admin-Token': TOKEN } });
    expect(res.status).toBe(202);
  });
});
```

- [ ] **Step 2: 실패 확인** — Run: `bun run test` / Expected: FAIL (503 스텁)

- [ ] **Step 3: 구현**

`src/admin.ts`:
```ts
import type { Env } from './index';
import { KST_TIMES, parseSeason, type Season } from './schedule';

type Kickoff = (env: Env, ctx: ExecutionContext, cursor?: string) => void;

function authorized(request: Request, env: Env): boolean {
  const url = new URL(request.url);
  const token = request.headers.get('X-Admin-Token') ?? url.searchParams.get('token');
  return !!env.ADMIN_TOKEN && token === env.ADMIN_TOKEN;
}

const SEASON_LABEL: Record<Season, string> = { summer: '하절기', winter: '동절기' };

export async function handleAdmin(request: Request, env: Env, ctx: ExecutionContext, kickoff: Kickoff): Promise<Response> {
  if (!authorized(request, env)) {
    return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401, headers: { 'Content-Type': 'application/json' } });
  }
  const { pathname } = new URL(request.url);

  if (pathname === '/admin/season' && request.method === 'POST') {
    let body: { season?: string };
    try { body = await request.json(); } catch { return new Response('invalid json', { status: 400 }); }
    if (body.season !== 'summer' && body.season !== 'winter') return new Response('season must be summer|winter', { status: 400 });
    await env.KV.put('config:season', body.season);
    return new Response(JSON.stringify({ ok: true, season: body.season }), { headers: { 'Content-Type': 'application/json' } });
  }

  if (pathname === '/admin/test-send' && request.method === 'POST') {
    kickoff(env, ctx);
    return new Response(JSON.stringify({ ok: true, message: '발송 시작' }), { status: 202, headers: { 'Content-Type': 'application/json' } });
  }

  if (pathname === '/admin' && request.method === 'GET') {
    const season = parseSeason(await env.KV.get('config:season'));
    let count = 0;
    let cursor: string | undefined;
    do {
      const page = await env.KV.list({ prefix: 'sub:', limit: 1000, cursor });
      count += page.keys.length;
      cursor = page.list_complete ? undefined : page.cursor;
    } while (cursor);
    return new Response(adminPage(season, count), { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }

  return new Response('not found', { status: 404 });
}

function adminPage(season: Season, subscriberCount: number): string {
  const other: Season = season === 'summer' ? 'winter' : 'summer';
  return `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>상번제 관리</title>
<style>body{font-family:sans-serif;max-width:480px;margin:2rem auto;padding:0 1rem}
button{font-size:1rem;padding:.6rem 1rem;margin:.3rem 0;cursor:pointer}#msg{color:#0a7;min-height:1.2em}</style>
</head><body>
<h1>상번제 관리</h1>
<p>현재 절기: <strong>${SEASON_LABEL[season]}</strong> (알람 ${KST_TIMES[season].join(', ')})</p>
<p>구독자 수: <strong>${subscriberCount}</strong></p>
<button id="toggle">${SEASON_LABEL[other]}로 전환</button><br>
<button id="testsend">전체 테스트 발송</button>
<p id="msg"></p>
<script>
const token = new URLSearchParams(location.search).get('token');
const headers = { 'X-Admin-Token': token, 'Content-Type': 'application/json' };
document.getElementById('toggle').onclick = async () => {
  await fetch('/admin/season', { method: 'POST', headers, body: JSON.stringify({ season: '${other}' }) });
  location.reload();
};
document.getElementById('testsend').onclick = async () => {
  const res = await fetch('/admin/test-send', { method: 'POST', headers });
  document.getElementById('msg').textContent = res.ok ? '발송 시작했어요' : '실패: ' + res.status;
};
</script>
</body></html>`;
}
```

- [ ] **Step 4: 통과 확인** — Run: `bun run test` / Expected: PASS (전체 suite)
- [ ] **Step 5: Commit** — `✨ 관리 페이지 (절기 전환·테스트 발송)`

---

### Task 6: PWA 클라이언트

**Files:**
- Create: `public/index.html`, `public/styles.css`, `public/app.js`, `public/sw.js`, `public/manifest.webmanifest`, `scripts/gen_icons.py`, `public/icons/icon-192.png`, `public/icons/icon-512.png`

- [ ] **Step 1: manifest.webmanifest**

```json
{
  "name": "상번제",
  "short_name": "상번제",
  "description": "하루 두 번 상번제 기도 알람",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#10141f",
  "theme_color": "#10141f",
  "icons": [
    { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any maskable" },
    { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable" }
  ]
}
```

- [ ] **Step 2: 아이콘 생성 스크립트**

`scripts/gen_icons.py` — 새벽/저녁을 상징하는 지평선+태양 아이콘 (남색 배경, 금색 태양, 흰 지평선 호):
```python
# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow"]
# ///
from PIL import Image, ImageDraw

def make(size: int, path: str) -> None:
    img = Image.new("RGB", (size, size), "#10141f")
    d = ImageDraw.Draw(img)
    s = size / 512
    # 태양 (금색 원)
    d.ellipse([200 * s, 130 * s, 312 * s, 242 * s], fill="#e8b54a")
    # 햇살
    for x1, y1, x2, y2 in [(256, 60, 256, 100), (150, 100, 175, 130), (362, 100, 337, 130)]:
        d.line([x1 * s, y1 * s, x2 * s, y2 * s], fill="#e8b54a", width=max(1, int(14 * s)))
    # 지평선 (제단을 암시하는 두 줄)
    d.rounded_rectangle([110 * s, 300 * s, 402 * s, 330 * s], radius=15 * s, fill="#f5f2ea")
    d.rounded_rectangle([150 * s, 360 * s, 362 * s, 388 * s], radius=14 * s, fill="#8a93ad")
    img.save(path)

make(192, "public/icons/icon-192.png")
make(512, "public/icons/icon-512.png")
print("icons generated")
```

Run: `mkdir -p public/icons && uv run scripts/gen_icons.py` / Expected: `icons generated`, PNG 2개 생성.

- [ ] **Step 3: sw.js**

```js
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let data = { title: '상번제', body: '🙏 상번제 기도 시간입니다' };
  try { data = { ...data, ...event.data.json() }; } catch { /* 고정 메시지 사용 */ }
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      lang: 'ko',
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      const existing = clients.find((c) => 'focus' in c);
      return existing ? existing.focus() : self.clients.openWindow('/');
    }),
  );
});

self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil(
    fetch('/api/status')
      .then((r) => r.json())
      .then(({ vapidPublicKey }) =>
        self.registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: vapidPublicKey,
        }),
      )
      .then((sub) =>
        fetch('/api/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(sub.toJSON()),
        }),
      ),
  );
});
```

- [ ] **Step 4: index.html** — 홈 + 햄버거 메뉴(☰) + 4개 패널. 상번제란? 패널의 구절 본문은 Task 7에서 채우고, 이 시점엔 구조와 설명문만:

```html
<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>상번제 — 하루 두 번 기도 알람</title>
<meta name="description" content="구약의 상번제를 따라 하루 두 번 기도 시간을 알려드립니다.">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="stylesheet" href="/styles.css">
<link rel="apple-touch-icon" href="/icons/icon-192.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="theme-color" content="#10141f">
</head>
<body>
<header>
  <button id="menu-btn" aria-label="메뉴 열기" aria-expanded="false">☰</button>
  <h1>상번제</h1>
</header>

<nav id="menu" hidden>
  <a href="#home" data-panel="home">홈</a>
  <a href="#about" data-panel="about">상번제란?</a>
  <a href="#install" data-panel="install">설치 안내</a>
  <a href="#options" data-panel="options">옵션</a>
</nav>

<main>
  <section id="panel-home" class="panel">
    <p class="verse-line">"한 어린 양은 아침에 드리고 한 어린 양은 저녁 때에 드릴지며" — 출 29:39</p>
    <div id="status-card">
      <p>현재 절기: <strong id="season-label">…</strong></p>
      <p>기도 알람: <strong id="times-label">…</strong></p>
      <p>알림 상태: <strong id="sub-label">확인 중…</strong></p>
    </div>
    <button id="subscribe-btn" hidden>🔔 알림 받기</button>
    <div id="ios-guide" hidden>
      <p><strong>아이폰은 먼저 홈 화면에 추가해야 알림을 받을 수 있어요.</strong></p>
      <ol>
        <li>사파리 하단의 <strong>공유 버튼</strong> (□↑) 탭</li>
        <li><strong>"홈 화면에 추가"</strong> 선택</li>
        <li>홈 화면에 생긴 <strong>상번제</strong> 앱을 열고 "알림 받기" 탭</li>
      </ol>
    </div>
    <p id="home-msg" role="status"></p>
  </section>

  <section id="panel-about" class="panel" hidden>
    <h2>상번제란?</h2>
    <!-- Task 7에서 개역한글 구절 본문 삽입 -->
  </section>

  <section id="panel-install" class="panel" hidden>
    <h2>설치 안내</h2>
    <h3>아이폰 (iOS 16.4 이상)</h3>
    <ol>
      <li><strong>사파리</strong>로 이 페이지 열기 (카톡 내부 브라우저면 사파리로 열기 먼저)</li>
      <li>하단 공유 버튼 (□↑) → <strong>홈 화면에 추가</strong></li>
      <li>홈 화면의 <strong>상번제</strong> 앱 열기 → <strong>알림 받기</strong> 탭 → 허용</li>
    </ol>
    <h3>안드로이드 (크롬)</h3>
    <ol>
      <li><strong>크롬</strong>으로 이 페이지 열기 (카톡 내부 브라우저면 크롬으로 열기 먼저)</li>
      <li><strong>알림 받기</strong> 탭 → 허용</li>
      <li>(선택) 메뉴 ⋮ → <strong>홈 화면에 추가</strong>로 앱처럼 설치</li>
    </ol>
  </section>

  <section id="panel-options" class="panel" hidden>
    <h2>옵션</h2>
    <p>알림: <strong id="opt-sub-label">확인 중…</strong></p>
    <button id="opt-toggle-btn" hidden></button>
    <p>현재 절기 알람: <span id="opt-times-label">…</span></p>
    <p class="hint">절기(하절기/동절기) 전환은 교회 공지에 따라 관리자가 변경합니다.</p>
    <p id="opt-msg" role="status"></p>
  </section>
</main>

<footer><p>매일 두 번, 주님 앞에 — 출 29:38-42</p></footer>
<script src="/app.js"></script>
</body>
</html>
```

- [ ] **Step 5: styles.css** — 남색 바탕 + 금색 포인트 (아이콘과 톤 일치), 시스템 폰트, 모바일 우선:

```css
:root {
  --bg: #10141f; --card: #1a2030; --line: #2a3148;
  --text: #f0ead6; --muted: #9aa3bd; --gold: #e8b54a; --gold-dark: #c4922f;
}
* { box-sizing: border-box; }
body {
  margin: 0; background: var(--bg); color: var(--text);
  font-family: -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif;
  line-height: 1.6; padding-bottom: env(safe-area-inset-bottom);
}
header {
  display: flex; align-items: center; gap: .75rem;
  padding: calc(.75rem + env(safe-area-inset-top)) 1rem .75rem;
  border-bottom: 1px solid var(--line); position: sticky; top: 0; background: var(--bg);
}
header h1 { font-size: 1.15rem; margin: 0; letter-spacing: .3em; color: var(--gold); }
#menu-btn { background: none; border: none; color: var(--text); font-size: 1.5rem; cursor: pointer; padding: .25rem .5rem; }
nav { border-bottom: 1px solid var(--line); background: var(--card); }
nav a { display: block; padding: .8rem 1.25rem; color: var(--text); text-decoration: none; border-top: 1px solid var(--line); }
nav a:first-child { border-top: none; }
nav a:active { background: var(--line); }
main { max-width: 560px; margin: 0 auto; padding: 1.25rem 1rem 3rem; }
.panel h2 { color: var(--gold); font-size: 1.3rem; }
.verse-line { color: var(--muted); font-style: italic; text-align: center; margin: 1.5rem 0; }
#status-card { background: var(--card); border: 1px solid var(--line); border-radius: 12px; padding: 1rem 1.25rem; margin: 1rem 0; }
#status-card p { margin: .4rem 0; }
button { font: inherit; }
#subscribe-btn, #opt-toggle-btn {
  display: block; width: 100%; padding: .9rem; margin: 1rem 0;
  background: var(--gold); color: #1a1408; border: none; border-radius: 12px;
  font-size: 1.05rem; font-weight: 700; cursor: pointer;
}
#subscribe-btn:active, #opt-toggle-btn:active { background: var(--gold-dark); }
#ios-guide { background: var(--card); border: 1px solid var(--gold-dark); border-radius: 12px; padding: 1rem 1.25rem; }
blockquote {
  margin: 1.25rem 0; padding: .75rem 1rem; background: var(--card);
  border-left: 3px solid var(--gold); border-radius: 0 10px 10px 0; color: var(--text);
}
blockquote cite { display: block; margin-top: .5rem; color: var(--muted); font-style: normal; font-size: .9rem; }
.hint, footer { color: var(--muted); font-size: .9rem; }
footer { text-align: center; padding: 1rem 0 2rem; }
ol li { margin: .4rem 0; }
#home-msg, #opt-msg { min-height: 1.4em; color: var(--gold); }
```

- [ ] **Step 6: app.js**

```js
const $ = (id) => document.getElementById(id);

// ---- 메뉴/패널 ----
const menu = $('menu');
const menuBtn = $('menu-btn');
menuBtn.addEventListener('click', () => {
  menu.hidden = !menu.hidden;
  menuBtn.setAttribute('aria-expanded', String(!menu.hidden));
});
function showPanel(name) {
  for (const p of document.querySelectorAll('.panel')) p.hidden = p.id !== `panel-${name}`;
  menu.hidden = true;
  menuBtn.setAttribute('aria-expanded', 'false');
}
for (const link of menu.querySelectorAll('a')) {
  link.addEventListener('click', () => showPanel(link.dataset.panel));
}
showPanel(location.hash.replace('#', '') || 'home');

// ---- 환경 감지 ----
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
const isStandalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const pushSupported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

// ---- 상태 표시 ----
const SEASON_LABEL = { summer: '하절기', winter: '동절기' };
let vapidPublicKey = null;

async function loadStatus() {
  const res = await fetch('/api/status');
  const { season, times, vapidPublicKey: key } = await res.json();
  vapidPublicKey = key;
  $('season-label').textContent = SEASON_LABEL[season] ?? season;
  $('times-label').textContent = times.join(' / ');
  $('opt-times-label').textContent = times.join(' / ');
}

function urlBase64ToUint8Array(base64) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function currentSubscription() {
  if (!pushSupported) return null;
  const reg = await navigator.serviceWorker.ready;
  return reg.pushManager.getSubscription();
}

async function refreshSubUI() {
  const subBtn = $('subscribe-btn');
  const optBtn = $('opt-toggle-btn');
  if (isIOS && !isStandalone) {
    $('ios-guide').hidden = false;
    $('sub-label').textContent = '홈 화면 추가 필요';
    $('opt-sub-label').textContent = '홈 화면 추가 필요';
    return;
  }
  if (!pushSupported) {
    $('sub-label').textContent = '이 브라우저는 알림 미지원';
    $('opt-sub-label').textContent = '이 브라우저는 알림 미지원';
    return;
  }
  const sub = await currentSubscription();
  $('sub-label').textContent = sub ? '켜짐 🔔' : '꺼짐';
  $('opt-sub-label').textContent = sub ? '켜짐 🔔' : '꺼짐';
  subBtn.hidden = !!sub;
  optBtn.hidden = false;
  optBtn.textContent = sub ? '알림 끄기' : '알림 켜기';
}

async function subscribe() {
  try {
    const reg = await navigator.serviceWorker.ready;
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      $('home-msg').textContent = '알림이 차단되어 있어요. 브라우저 설정에서 허용해 주세요.';
      return;
    }
    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
    });
    const res = await fetch('/api/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(sub.toJSON()),
    });
    $('home-msg').textContent = res.ok ? '알림이 켜졌어요 🙏' : '등록 실패. 잠시 후 다시 시도해 주세요.';
  } catch (e) {
    $('home-msg').textContent = '실패: ' + e.message;
  }
  refreshSubUI();
}

async function unsubscribe() {
  const sub = await currentSubscription();
  if (sub) {
    await fetch('/api/unsubscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint: sub.endpoint }),
    });
    await sub.unsubscribe();
    $('opt-msg').textContent = '알림을 껐어요';
  }
  refreshSubUI();
}

$('subscribe-btn').addEventListener('click', subscribe);
$('opt-toggle-btn').addEventListener('click', async () => {
  (await currentSubscription()) ? unsubscribe() : subscribe();
});

// ---- 초기화 ----
(async () => {
  if ('serviceWorker' in navigator) await navigator.serviceWorker.register('/sw.js');
  await loadStatus();
  // 구독 유실 대비: 열 때마다 서버에 재등록 (멱등 upsert)
  const sub = await currentSubscription();
  if (sub) {
    fetch('/api/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(sub.toJSON()),
    });
  }
  if (!isIOS || isStandalone) $('subscribe-btn').hidden = false;
  await refreshSubUI();
})();
```

- [ ] **Step 7: 타입 체크 + 전체 테스트** — Run: `bunx tsc --noEmit && bun run test` / Expected: PASS
- [ ] **Step 8: Commit** — `✨ PWA 클라이언트 (홈·햄버거 메뉴·구독·SW·아이콘)`

---

### Task 7: "상번제란?" 페이지 — 개역한글 구절 수록

**Files:**
- Modify: `public/index.html` (`#panel-about` 내부)

- [ ] **Step 1: 개역한글 본문 수집**

개역한글판(1961, 저작권 만료)을 웹에서 가져와 교차 확인한다. 후보 소스 (WebFetch 사용):
- `https://ibibles.net/quote.php?kor-exo/29:38-42` (개역한글)
- `https://ibibles.net/quote.php?kor-num/28:3-6`
- `https://ibibles.net/quote.php?kor-psa/141:2`
- `https://ibibles.net/quote.php?kor-act/3:1`
- `https://ibibles.net/quote.php?kor-act/10:9-16`

ibibles가 실패하면 대안: `http://m.bskorea.or.kr` 개역한글 보기, 또는 위키문헌 개역한글. **기억으로 쓰지 말고 반드시 소스에서 가져온 본문을 사용**, 두 소스가 다르면 대한성서공회 쪽을 따른다.

- [ ] **Step 2: about 패널 콘텐츠 작성**

구성 (설명문 사이에 `<blockquote>본문<cite>장절 (개역한글)</cite></blockquote>` 배치):
1. 도입 — 상번제(常燔祭)는 "항상 드리는 번제". 아침과 저녁, 매일 두 번.
2. 출 29:38-42 인용 — 제정
3. 민 28:3-6 인용 — "상번제" 명칭
4. 전환 설명 — 제사에서 기도로: 시 141:2 인용
5. 신약 — 정시 기도: 행 3:1 인용, 행 10:9-16 인용 (베드로가 지붕에서 기도하다 본 환상)
6. 맺음 — "그래서 우리도 하루 두 번, 하절기 9시·15시 / 동절기 10시·14시 30분에 함께 기도합니다."

- [ ] **Step 3: 확인** — Run: `bun run dev` 후 브라우저로 `/#about` 열어 본문/출처 표기 확인
- [ ] **Step 4: Commit** — `📝 상번제 소개 페이지 (개역한글 구절 수록)`

---

### Task 8: 로컬 스모크 테스트 (wrangler dev)

**Files:** 없음 (검증만)

- [ ] **Step 1: dev 서버 기동** — Run: `bun run dev` (백그라운드, `--test-scheduled` 포함)
- [ ] **Step 2: API 스모크**

```bash
curl -s http://localhost:8787/api/status            # → {"season":"summer","times":["09:00","15:00"],...}
curl -s -X POST http://localhost:8787/api/subscribe -H 'Content-Type: application/json' \
  -d '{"endpoint":"https://push.example.com/x","keys":{"p256dh":"BP_x","auth":"a_x"}}'   # → 201
curl -s "http://localhost:8787/admin?token=<dev ADMIN_TOKEN>" | grep 하절기              # → 관리 페이지
curl -s -X POST "http://localhost:8787/admin/season" -H "X-Admin-Token: <dev ADMIN_TOKEN>" \
  -H 'Content-Type: application/json' -d '{"season":"winter"}'                           # → ok
curl -s "http://localhost:8787/__scheduled?cron=0,30+0,1,5,6+*+*+*"                      # → scheduled 트리거
```

Expected: 각 주석대로. scheduled는 dev 로그에서 슬롯 판정 동작 확인 (현재 시각이 슬롯이 아니면 no-op — 정상).

- [ ] **Step 3: 화면 확인** — playwright-cli 스킬로 `http://localhost:8787` 열어 홈/메뉴/패널 전환 스크린샷, 콘솔 에러 없는지 확인
- [ ] **Step 4: Commit** (수정 생겼을 때만)

---

### Task 9: README + 배포 가이드

**Files:**
- Create: `README.md`

- [ ] **Step 1: README 작성** — 내용: 프로젝트 소개(상번제), 로컬 개발(`bun install`, `bun run dev`, `bun run test`), 배포 절차:

```bash
bunx wrangler login
bunx wrangler kv namespace create KV        # 출력된 id를 wrangler.jsonc에 반영
bunx web-push generate-vapid-keys --json    # 프로덕션 키 생성
bunx wrangler secret put VAPID_SUBJECT      # mailto:pildongkim@gmail.com
bunx wrangler secret put VAPID_PUBLIC_KEY
bunx wrangler secret put VAPID_PRIVATE_KEY
bunx wrangler secret put ADMIN_TOKEN        # openssl rand -hex 16
bun run deploy
```

운영 노트도 포함:
- 절기 전환: `/admin?token=…` 접속 → 전환 버튼
- 테스트 발송 버튼 사용법
- 무료 플랜 제약: 서브리퀘스트 50/invocation → 20명 배치 체이닝으로 해결됨. CPU 10ms/invocation은 배치당 푸시 20건 수준이면 통상 문제없으나, 구독자가 수천 명 규모가 되면 유료 플랜($5/월) 검토
- iOS 요건: 16.4+, 홈 화면 추가 필수
- 알림이 안 올 때: 구독 만료(자동 청소됨) → 앱 다시 열면 재등록

- [ ] **Step 2: Commit** — `📝 README (배포·운영 가이드)`

---

## Self-Review 체크 결과

- **스펙 커버리지**: 구독 API(T4), 크론/절기(T2/T4), 발송+청소(T3), admin 절기 전환·테스트 발송(T5), PWA 화면 4종+햄버거 메뉴(T6), 상번제란? 구절(T7), iOS 안내(T6), 운영 문서(T9) — 스펙 4~9장 전부 매핑됨. 스펙의 "state:lastSlot" 중복 가드는 T4 scheduled에 반영.
- **타입 일관성**: `Env`(index.ts에서 export, push/admin이 import), `StoredSub`, `Season`, `kickoff` 시그니처 통일 확인.
- **플레이스홀더**: 성경 구절 본문만 의도적으로 T7의 "소스에서 가져오기" 단계로 남김 (정확성 때문에 기억으로 쓰지 않음 — 가져오는 방법과 URL은 명시됨). KV id `PLACEHOLDER_REPLACE_ON_DEPLOY`는 배포 시 교체가 정상 절차(README 반영).

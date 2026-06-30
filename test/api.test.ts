import { createExecutionContext, env, waitOnExecutionContext } from 'cloudflare:test';
import { beforeEach, describe, expect, it } from 'vitest';
import worker from '../src/index';
import { subKey } from '../src/push';

const sub = {
  endpoint: 'https://push.example.com/abc',
  keys: { p256dh: 'BPdummy', auth: 'authdummy' },
};

function req(path: string, init?: RequestInit) {
  return new Request(`https://daily-bunt.example${path}`, init);
}

async function call(request: Request, testEnv: typeof env = env) {
  const ctx = createExecutionContext();
  const res = await worker.fetch(request, testEnv, ctx);
  await waitOnExecutionContext(ctx);
  return res;
}

/** env.KV에 위임하면서 put 호출을 가로채는 래퍼 */
function countingKV(onPut?: () => void) {
  let puts = 0;
  const kv = {
    get: (...a: unknown[]) => (env.KV.get as Function)(...a),
    getWithMetadata: (...a: unknown[]) => (env.KV.getWithMetadata as Function)(...a),
    list: (...a: unknown[]) => (env.KV.list as Function)(...a),
    delete: (...a: unknown[]) => (env.KV.delete as Function)(...a),
    put: (...a: unknown[]) => {
      puts++;
      if (onPut) onPut();
      return (env.KV.put as Function)(...a);
    },
  } as unknown as KVNamespace;
  return { kv, puts: () => puts };
}

/** SELF 호출(다음 배치 킥오프)을 기록하는 스파이 */
function selfSpy() {
  const kicks: string[] = [];
  const self = {
    fetch: async (url: RequestInfo | URL) => {
      kicks.push(url.toString());
      return new Response('{}');
    },
  } as unknown as Fetcher;
  return { self, kicks };
}

beforeEach(async () => {
  for (const prefix of ['sub:', 'state:', 'config:']) {
    const all = await env.KV.list({ prefix });
    for (const k of all.keys) await env.KV.delete(k.name);
  }
});

describe('POST /api/subscribe', () => {
  it('구독을 저장한다 (value + metadata)', async () => {
    const res = await call(
      req('/api/subscribe', {
        method: 'POST',
        body: JSON.stringify(sub),
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    expect(res.status).toBe(201);
    const key = await subKey(sub.endpoint);
    const { value, metadata } = await env.KV.getWithMetadata(key);
    expect(JSON.parse(value!)).toEqual({ ...sub, lang: 'ko' });
    expect(metadata).toEqual({ ...sub, lang: 'ko' });
  });

  it('구독 언어를 metadata에 저장한다', async () => {
    const res = await call(
      req('/api/subscribe', {
        method: 'POST',
        body: JSON.stringify({ ...sub, lang: 'en' }),
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    expect(res.status).toBe(201);
    const key = await subKey(sub.endpoint);
    const { value, metadata } = await env.KV.getWithMetadata(key);
    expect(JSON.parse(value!)).toEqual({ ...sub, lang: 'en' });
    expect(metadata).toEqual({ ...sub, lang: 'en' });
  });

  it('같은 구독 재등록은 KV 쓰기를 생략한다 (쓰기 쿼터 보호)', async () => {
    const { kv, puts } = countingKV();
    const testEnv = { ...env, KV: kv };
    const subscribe = () =>
      call(req('/api/subscribe', { method: 'POST', body: JSON.stringify(sub) }), testEnv);
    expect((await subscribe()).status).toBe(201);
    expect(puts()).toBe(1);
    expect((await subscribe()).status).toBe(201);
    expect(puts()).toBe(1); // 동일 구독은 put 생략
  });

  it('잘못된 페이로드는 400', async () => {
    const bad = [
      'not-json',
      '{}',
      JSON.stringify({ endpoint: 'http://insecure.example.com/x', keys: sub.keys }),
      JSON.stringify({ endpoint: `https://push.example.com/${'x'.repeat(900)}`, keys: sub.keys }),
    ];
    for (const body of bad) {
      const res = await call(req('/api/subscribe', { method: 'POST', body }));
      expect(res.status).toBe(400);
    }
  });
});

describe('POST /api/unsubscribe', () => {
  it('구독을 삭제한다', async () => {
    await call(req('/api/subscribe', { method: 'POST', body: JSON.stringify(sub) }));
    const res = await call(
      req('/api/unsubscribe', { method: 'POST', body: JSON.stringify({ endpoint: sub.endpoint }) }),
    );
    expect(res.status).toBe(200);
    expect(await env.KV.get(await subKey(sub.endpoint))).toBeNull();
  });
});

describe('GET /api/status', () => {
  it('절기/시간/VAPID 공개키를 반환한다', async () => {
    const res = await call(req('/api/status'));
    const body = (await res.json()) as { season: string; times: string[]; vapidPublicKey: string };
    expect(body.season).toBe('summer');
    expect(body.times).toEqual(['09:00', '15:00']);
    expect(body.vapidPublicKey).toBe(env.VAPID_PUBLIC_KEY);
  });
  it('동절기 설정이 반영된다', async () => {
    await env.KV.put('config:season', 'winter');
    const body = (await (await call(req('/api/status'))).json()) as { season: string; times: string[] };
    expect(body.season).toBe('winter');
    expect(body.times).toEqual(['10:00', '14:30']);
  });
});

describe('/internal/send', () => {
  it('토큰 없으면 401', async () => {
    expect((await call(req('/internal/send', { method: 'POST' }))).status).toBe(401);
  });
  it('토큰 틀리면 401', async () => {
    const res = await call(
      req('/internal/send', { method: 'POST', headers: { 'X-Internal-Token': 'nope' } }),
    );
    expect(res.status).toBe(401);
  });
  it('올바른 토큰이면 배치를 처리하고 결과를 반환한다', async () => {
    // 메타데이터 없는 키 → 네트워크 발송 없이 청소 경로만 탄다
    await env.KV.put('sub:no-metadata', 'x');
    const res = await call(
      req('/internal/send', { method: 'POST', headers: { 'X-Internal-Token': env.ADMIN_TOKEN } }),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ sent: 0, removed: 1, failed: 0, cursor: null });
  });
  it('커서가 남으면 SELF로 다음 배치를 체이닝한다', async () => {
    for (let i = 0; i < 21; i++) await env.KV.put(`sub:${String(i).padStart(2, '0')}`, 'x');
    const { self, kicks } = selfSpy();
    const res = await call(
      req('/internal/send', { method: 'POST', headers: { 'X-Internal-Token': env.ADMIN_TOKEN } }),
      { ...env, SELF: self },
    );
    const body = (await res.json()) as { removed: number; cursor: string | null };
    expect(body.removed).toBe(20);
    expect(body.cursor).toBeTruthy();
    expect(kicks).toHaveLength(1);
    expect(kicks[0]).toContain('cursor=');
  });
});

describe('scheduled', () => {
  async function runScheduled(at: string, testEnv: typeof env = env) {
    const ctx = createExecutionContext();
    await worker.scheduled(
      {
        scheduledTime: Date.parse(at),
        cron: '59 23,0,5 * * *',
        noRetry() {},
      } as ScheduledController,
      testEnv,
      ctx,
    );
    await waitOnExecutionContext(ctx);
  }

  it('하절기 목표 시각 1분 전이면 목표 lastSlot을 기록한다', async () => {
    await runScheduled('2026-06-09T23:59:00Z');
    expect(await env.KV.get('state:lastSlot')).toBe('2026-06-10T00:00');
  });

  it('발송 시각이 아니면 아무것도 안 한다', async () => {
    await runScheduled('2026-06-10T00:00:00Z'); // 하절기 목표 시각 정각은 슬롯 아님
    expect(await env.KV.get('state:lastSlot')).toBeNull();
  });

  it('동절기 설정이면 동절기 목표 시각 1분 전에 목표 슬롯을 기록한다', async () => {
    await env.KV.put('config:season', 'winter');
    await runScheduled('2026-01-10T05:29:00Z');
    expect(await env.KV.get('state:lastSlot')).toBe('2026-01-10T05:30');
  });

  it('같은 슬롯이면 두 번째 크론은 발송을 다시 시작하지 않는다', async () => {
    const { self, kicks } = selfSpy();
    const testEnv = { ...env, SELF: self };
    await runScheduled('2026-06-09T23:59:00Z', testEnv);
    await runScheduled('2026-06-09T23:59:00Z', testEnv);
    expect(kicks).toHaveLength(1);
  });

  it('lastSlot 기록이 실패해도 발송은 시작된다 (쓰기 쿼터 소진 대비)', async () => {
    const { self, kicks } = selfSpy();
    const { kv } = countingKV(() => {
      throw new Error('KV put limit exceeded');
    });
    await runScheduled('2026-06-09T23:59:00Z', { ...env, KV: kv, SELF: self });
    expect(kicks).toHaveLength(1);
  });
});

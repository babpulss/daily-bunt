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
    expect(JSON.parse(value!)).toEqual(sub);
    expect(metadata).toEqual(sub);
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
});

describe('scheduled', () => {
  async function runScheduled(at: string) {
    const ctx = createExecutionContext();
    await worker.scheduled(
      {
        scheduledTime: Date.parse(at),
        cron: '0,30 0,1,5,6 * * *',
        noRetry() {},
      } as ScheduledController,
      env,
      ctx,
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

  it('동절기 설정이면 동절기 슬롯에 기록한다', async () => {
    await env.KV.put('config:season', 'winter');
    await runScheduled('2026-01-10T05:30:00Z');
    expect(await env.KV.get('state:lastSlot')).toBe('2026-01-10T05:30');
  });
});

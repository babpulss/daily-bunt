import { createExecutionContext, env, waitOnExecutionContext } from 'cloudflare:test';
import { beforeEach, describe, expect, it } from 'vitest';
import worker from '../src/index';

const TOKEN = env.ADMIN_TOKEN;

async function call(path: string, init?: RequestInit) {
  const ctx = createExecutionContext();
  const res = await worker.fetch(new Request(`https://x.example${path}`, init), env, ctx);
  await waitOnExecutionContext(ctx);
  return res;
}

beforeEach(async () => {
  for (const prefix of ['config:', 'sub:']) {
    const all = await env.KV.list({ prefix });
    for (const k of all.keys) await env.KV.delete(k.name);
  }
});

describe('/admin', () => {
  it('토큰 없거나 틀리면 401', async () => {
    expect((await call('/admin')).status).toBe(401);
    expect((await call('/admin?token=wrong')).status).toBe(401);
  });

  it('토큰 맞으면 관리 페이지 (절기·구독자 수 표시)', async () => {
    const res = await call(`/admin?token=${TOKEN}`);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('하절기');
    expect(html).toContain('구독자');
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

  it('POST /admin/season 잘못된 값은 400', async () => {
    const res = await call('/admin/season', {
      method: 'POST',
      headers: { 'X-Admin-Token': TOKEN },
      body: JSON.stringify({ season: 'spring' }),
    });
    expect(res.status).toBe(400);
  });

  it('POST /admin/test-send 는 202', async () => {
    const res = await call('/admin/test-send', {
      method: 'POST',
      headers: { 'X-Admin-Token': TOKEN },
    });
    expect(res.status).toBe(202);
  });
});

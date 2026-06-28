import { env } from 'cloudflare:test';
import { beforeEach, describe, expect, it } from 'vitest';
import { normalizeLang as normalizePushLang, notificationDataForLang, sendBatch, subKey } from '../src/push';

/** 브라우저 구독처럼 유효한 P-256 키를 가진 테스트 구독 생성 */
async function makeSubscription(endpoint: string) {
  const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, [
    'deriveBits',
  ]);
  const raw = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const auth = crypto.getRandomValues(new Uint8Array(16));
  const b64url = (u: Uint8Array) =>
    btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return { endpoint, keys: { p256dh: b64url(raw), auth: b64url(auth) } };
}

async function seed(endpoint: string, lang?: 'ko' | 'en') {
  const sub = await makeSubscription(endpoint);
  await env.KV.put(await subKey(endpoint), JSON.stringify({ ...sub, lang }), {
    metadata: lang ? { ...sub, lang } : sub,
  });
  return sub;
}

beforeEach(async () => {
  const all = await env.KV.list({ prefix: 'sub:' });
  for (const k of all.keys) await env.KV.delete(k.name);
});

describe('notificationDataForLang', () => {
  it('지원 언어와 fallback 알림 문구를 반환한다', () => {
    expect(normalizePushLang('en-US')).toBe('en');
    expect(notificationDataForLang('en')).toEqual({
      title: 'Daily Burnt Offering',
      body: '🙏 Time for daily prayer',
      lang: 'en',
    });
    expect(notificationDataForLang('en-US')).toEqual({
      title: 'Daily Burnt Offering',
      body: '🙏 Time for daily prayer',
      lang: 'en',
    });
    expect(notificationDataForLang(undefined)).toEqual({
      title: '상번제',
      body: '🙏 상번제 기도 시간입니다',
      lang: 'ko',
    });
  });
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
    expect(result.failed).toBe(0);
    expect(result.cursor).toBeNull();
    expect(calls.sort()).toEqual(['https://push.example.com/a', 'https://push.example.com/b']);
  });

  it('410 응답이면 구독을 삭제한다', async () => {
    await seed('https://push.example.com/dead');
    const fetchFn = (async () => new Response(null, { status: 410 })) as typeof fetch;
    const result = await sendBatch(env, undefined, fetchFn);
    expect(result.removed).toBe(1);
    expect(result.sent).toBe(0);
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

  it('20개 초과면 cursor를 반환하고 다음 배치로 이어진다', async () => {
    for (let i = 0; i < 25; i++) await seed(`https://push.example.com/n${i}`);
    const fetchFn = (async () => new Response(null, { status: 201 })) as typeof fetch;
    const first = await sendBatch(env, undefined, fetchFn);
    expect(first.sent).toBe(20);
    expect(first.cursor).not.toBeNull();
    const second = await sendBatch(env, first.cursor!, fetchFn);
    expect(second.sent).toBe(5);
    expect(second.cursor).toBeNull();
  });

  it('언어별 알림 payload를 만든다', async () => {
    await seed('https://push.example.com/en', 'en');
    const payloads: unknown[] = [];
    const buildPayload = (async ({ data }: { data: string }) => {
      payloads.push(JSON.parse(data));
      return { method: 'POST' };
    }) as Parameters<typeof sendBatch>[3];
    const fetchFn = (async () => new Response(null, { status: 201 })) as typeof fetch;

    const result = await sendBatch(env, undefined, fetchFn, buildPayload);

    expect(result.sent).toBe(1);
    expect(payloads).toEqual([
      { title: 'Daily Burnt Offering', body: '🙏 Time for daily prayer', lang: 'en' },
    ]);
  });

  it('언어가 없는 기존 구독은 한국어 payload를 만든다', async () => {
    await seed('https://push.example.com/legacy');
    const payloads: unknown[] = [];
    const buildPayload = (async ({ data }: { data: string }) => {
      payloads.push(JSON.parse(data));
      return { method: 'POST' };
    }) as Parameters<typeof sendBatch>[3];
    const fetchFn = (async () => new Response(null, { status: 201 })) as typeof fetch;

    const result = await sendBatch(env, undefined, fetchFn, buildPayload);

    expect(result.sent).toBe(1);
    expect(payloads).toEqual([
      { title: '상번제', body: '🙏 상번제 기도 시간입니다', lang: 'ko' },
    ]);
  });
});

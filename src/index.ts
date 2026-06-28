import { handleAdmin } from './admin';
import { normalizeLang, sendBatch, subKey, type StoredSub } from './push';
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
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

function isValidSub(value: unknown): value is StoredSub {
  const sub = value as StoredSub;
  return (
    !!sub &&
    typeof sub.endpoint === 'string' &&
    sub.endpoint.startsWith('https://') &&
    !!sub.keys &&
    typeof sub.keys.p256dh === 'string' &&
    typeof sub.keys.auth === 'string' &&
    // KV metadata 한도(1024B) 안에 들어가야 list만으로 발송 가능
    JSON.stringify({
      endpoint: sub.endpoint,
      keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth },
      lang: normalizeLang((sub as { lang?: unknown }).lang),
    }).length <= 900
  );
}

/** 다음 배치 킥오프 — 새 invocation으로 서브리퀘스트 예산을 리셋하기 위해 SELF로 보낸다 */
export function kickoffSend(env: Env, ctx: ExecutionContext, cursor?: string): void {
  const url = new URL('https://daily-bunt.internal/internal/send');
  if (cursor) url.searchParams.set('cursor', cursor);
  ctx.waitUntil(
    env.SELF.fetch(url, { method: 'POST', headers: { 'X-Internal-Token': env.ADMIN_TOKEN } }),
  );
}

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;

    if (pathname === '/api/subscribe' && request.method === 'POST') {
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return json({ error: 'invalid json' }, 400);
      }
      if (!isValidSub(body)) return json({ error: 'invalid subscription' }, 400);
      const stored: StoredSub = {
        endpoint: body.endpoint,
        keys: { p256dh: body.keys.p256dh, auth: body.keys.auth },
        lang: normalizeLang((body as { lang?: unknown }).lang),
      };
      const key = await subKey(stored.endpoint);
      const value = JSON.stringify(stored);
      // 클라이언트가 열 때마다 재등록하므로, 같은 값이면 put을 생략해 쓰기 쿼터(1천/일)를 지킨다
      if ((await env.KV.get(key)) !== value) {
        await env.KV.put(key, value, { metadata: stored });
      }
      return json({ ok: true }, 201);
    }

    if (pathname === '/api/unsubscribe' && request.method === 'POST') {
      let body: { endpoint?: string };
      try {
        body = await request.json();
      } catch {
        return json({ error: 'invalid json' }, 400);
      }
      if (typeof body.endpoint !== 'string') return json({ error: 'endpoint required' }, 400);
      await env.KV.delete(await subKey(body.endpoint));
      return json({ ok: true });
    }

    if (pathname === '/api/status') {
      const season = parseSeason(await env.KV.get('config:season'));
      return json({ season, times: KST_TIMES[season], vapidPublicKey: env.VAPID_PUBLIC_KEY });
    }

    if (pathname === '/internal/send' && request.method === 'POST') {
      if (request.headers.get('X-Internal-Token') !== env.ADMIN_TOKEN) {
        return json({ error: 'unauthorized' }, 401);
      }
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
    if ((await env.KV.get('state:lastSlot')) === slot) return; // 중복 발송 가드
    try {
      await env.KV.put('state:lastSlot', slot);
    } catch (e) {
      // 가드는 best-effort — 쓰기 쿼터 소진 등으로 실패해도 발송은 진행한다
      console.error('[cron] lastSlot 기록 실패:', e);
    }
    kickoffSend(env, ctx);
  },
} satisfies ExportedHandler<Env>;

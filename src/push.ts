import { buildPushPayload, type PushSubscription } from '@block65/webcrypto-web-push';
import type { Env } from './index';

/**
 * 무료 플랜 서브리퀘스트 50/invocation 한도 안에서 한 배치가 처리할 구독 수.
 * 서비스 바인딩 체인 깊이 한도(32회)로 인해 전체 상한은 약 32×20 = 640 구독 — README 한도 표 참고.
 */
export const BATCH_SIZE = 20;

export type SupportedLang = 'ko' | 'en';

export function normalizeLang(value: unknown): SupportedLang {
  if (typeof value !== 'string') return 'ko';
  const lang = value.toLowerCase();
  return lang === 'en' || lang.startsWith('en-') ? 'en' : 'ko';
}

export function notificationDataForLang(lang: unknown) {
  return normalizeLang(lang) === 'en'
    ? { title: 'Daily Burnt Offering', body: '🙏 Time for daily prayer', lang: 'en' as const }
    : { title: '상번제', body: '🙏 상번제 기도 시간입니다', lang: 'ko' as const };
}

export interface StoredSub {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  lang?: SupportedLang;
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

/**
 * KV 한 페이지(BATCH_SIZE개)의 구독에 Web Push를 발송한다.
 * 구독 본문은 KV metadata에서 바로 읽어 sub당 get 1회를 아낀다.
 * 404/410(만료)은 삭제, 개별 실패는 전체를 막지 않는다.
 */
export async function sendBatch(
  env: Env,
  cursor: string | undefined,
  fetchFn: typeof fetch = fetch,
  buildPayload: typeof buildPushPayload = buildPushPayload,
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
      // 메타데이터 없는 키는 발송 불가 — 청소
      await env.KV.delete(key.name);
      removed++;
      continue;
    }
    try {
      const payload = await buildPayload(
        {
          data: JSON.stringify(notificationDataForLang(sub.lang)),
          options: { ttl: 3600, urgency: 'high' },
        },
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
        console.error('[push] 발송 실패:', new URL(sub.endpoint).host, res.status);
      }
    } catch (e) {
      failed++;
      console.error('[push] 발송 실패:', new URL(sub.endpoint).host, e);
    }
  }
  const result: BatchResult = {
    sent,
    removed,
    failed,
    cursor: page.list_complete ? null : page.cursor,
  };
  // 크론 경로에선 결과가 waitUntil로 버려지므로 여기서 남겨야 관측 가능하다
  console.log('[push] batch:', JSON.stringify(result));
  return result;
}

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

const FALLBACK_NOTIFICATION = { title: '상번제', body: '🙏 상번제 기도 시간입니다', lang: 'ko' };
const STATE_CACHE = 'daily-bunt-state';
const LANG_REQUEST = '/state/lang';

const normalizeLang = (value) => {
  if (typeof value !== 'string') return 'ko';
  const lang = value.toLowerCase();
  return lang === 'en' || lang.startsWith('en-') ? 'en' : 'ko';
};

async function readStoredLang() {
  try {
    const cached = await (await caches.open(STATE_CACHE)).match(LANG_REQUEST);
    return normalizeLang(cached ? await cached.text() : 'ko');
  } catch {
    return 'ko';
  }
}

async function writeStoredLang(lang) {
  try {
    await (await caches.open(STATE_CACHE)).put(LANG_REQUEST, new Response(normalizeLang(lang)));
  } catch {
    // 언어 저장 실패 시 재구독은 한국어 fallback으로 진행된다
  }
}

self.addEventListener('message', (event) => {
  if (event.data?.type !== 'set-lang') return;
  event.waitUntil(writeStoredLang(event.data.lang));
});

self.addEventListener('push', (event) => {
  let data = FALLBACK_NOTIFICATION;
  try {
    data = { ...FALLBACK_NOTIFICATION, ...event.data.json() };
  } catch {
    // 페이로드가 없거나 JSON이 아니면 고정 메시지 사용
  }
  const lang = normalizeLang(data.lang);
  const title = typeof data.title === 'string' && data.title ? data.title : FALLBACK_NOTIFICATION.title;
  const body = typeof data.body === 'string' && data.body ? data.body : FALLBACK_NOTIFICATION.body;
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      lang,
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

// 브라우저가 구독을 갈아끼우면 재구독 + 서버 재등록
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
      .then(async (sub) => {
        const lang = await readStoredLang();
        return fetch('/api/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...sub.toJSON(), lang }),
        });
      }),
  );
});

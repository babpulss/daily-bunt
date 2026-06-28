self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let data = { title: '상번제', body: '🙏 상번제 기도 시간입니다', lang: 'ko' };
  try {
    data = { ...data, ...event.data.json() };
  } catch {
    // 페이로드가 없거나 JSON이 아니면 고정 메시지 사용
  }
  const lang = data.lang === 'en' ? 'en' : 'ko';
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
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
      .then((sub) =>
        fetch('/api/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(sub.toJSON()),
        }),
      ),
  );
});

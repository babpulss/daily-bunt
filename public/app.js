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
  window.scrollTo(0, 0); // 긴 패널을 읽다 이동해도 새 패널 처음부터 보이게
}
for (const link of menu.querySelectorAll('a')) {
  link.addEventListener('click', () => showPanel(link.dataset.panel));
}
showPanel(['home', 'about', 'install', 'options'].includes(location.hash.replace('#', ''))
  ? location.hash.replace('#', '')
  : 'home');

// ---- 환경 감지 ----
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
const isStandalone =
  matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const pushSupported =
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

// ---- 상태 ----
const SEASON_LABEL = { summer: '하절기', winter: '동절기' };
let vapidPublicKey = null;

// "15:30" → "오후 3시 30분"
function fmtTime(t) {
  const [h, m] = t.split(':').map(Number);
  const hh = h % 12 || 12;
  return `${h < 12 ? '오전' : '오후'} ${hh}시${m ? ` ${m}분` : ''}`;
}

async function loadStatus() {
  try {
    const res = await fetch('/api/status');
    const { season, times, vapidPublicKey: key } = await res.json();
    vapidPublicKey = key;
    $('season-label').textContent = SEASON_LABEL[season] ?? season;
    $('times-label').textContent = times.map(fmtTime).join(' · ');
    $('opt-times-label').textContent = times.map(fmtTime).join(' · ');
  } catch {
    $('season-label').textContent = '연결 실패';
  }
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
  if (isIOS && !isStandalone) {
    $('ios-guide').hidden = false;
    $('subscribe-btn').hidden = true;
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
  $('sub-label').textContent = sub ? '켜짐' : '꺼짐';
  $('opt-sub-label').textContent = sub ? '켜짐' : '꺼짐';
  $('subscribe-btn').hidden = !!sub;
  const optBtn = $('opt-toggle-btn');
  optBtn.hidden = false;
  optBtn.textContent = sub ? '알림 끄기' : '알림 켜기';
}

async function registerOnServer(sub) {
  return fetch('/api/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(sub.toJSON()),
  });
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
    const res = await registerOnServer(sub);
    $('home-msg').textContent = res.ok
      ? '알림이 켜졌어요. 기도 시간에 만나요.'
      : '등록에 실패했어요. 잠시 후 다시 시도해 주세요.';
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
  if ('serviceWorker' in navigator) {
    try {
      await navigator.serviceWorker.register('/sw.js');
    } catch {
      // 등록 실패해도 페이지는 동작
    }
  }
  await loadStatus();
  // 구독 유실 대비: 열 때마다 서버에 재등록 (멱등 upsert)
  const sub = await currentSubscription();
  if (sub) registerOnServer(sub);
  if (!sub && (!isIOS || isStandalone) && pushSupported) $('subscribe-btn').hidden = false;
  await refreshSubUI();
})();

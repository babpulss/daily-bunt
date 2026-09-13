import {
  createChromeIntent,
  isSamsungInternet,
  setupInstallPrompt,
} from './install-prompt.js';
import {
  applyLanguage,
  formatTimes,
  normalizeLang,
  readStoredLang,
  resolveLang,
  t,
  writeStoredLang,
} from './i18n.js';

const $ = (id) => document.getElementById(id);

let activeLang = resolveLang({
  search: location.search,
  storedLang: readStoredLang(),
  browserLanguages: navigator.languages ?? [navigator.language],
});
let statusCache = null;
let vapidPublicKey = null;
let homeMsgState = null;
let optMsgState = null;

function tr(key) {
  return t(activeLang, key);
}

function applyCurrentLanguage() {
  applyLanguage(activeLang);
  const selector = $('lang-select');
  if (selector) selector.value = activeLang;
  renderStatus();
  renderMessages();
}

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
  window.scrollTo(0, 0);
}

for (const link of menu.querySelectorAll('a')) {
  link.addEventListener('click', () => showPanel(link.dataset.panel));
}

showPanel(['home', 'about', 'install', 'options'].includes(location.hash.replace('#', ''))
  ? location.hash.replace('#', '')
  : 'home');

const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
const isStandalone =
  matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const pushSupported =
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const installButton = $('install-btn');
const useChromeInstall = isSamsungInternet(navigator.userAgent);
if (useChromeInstall) installButton.dataset.i18n = 'home.installWithChrome';

setupInstallPrompt({
  eventTarget: window,
  button: installButton,
  isStandalone: () => isStandalone,
  openAlternative: useChromeInstall
    ? () => window.location.assign(createChromeIntent(window.location.href))
    : null,
});

function renderStatus() {
  if (!statusCache) return;
  const { season, times } = statusCache;
  $('season-label').textContent = tr(`status.${season}`) || season;
  const timesText = formatTimes(activeLang, times);
  $('times-label').textContent = timesText;
  $('opt-times-label').textContent = timesText;
}

function renderMessage(target, state) {
  target.textContent = state ? tr(state.key) + state.detail : '';
}

function renderMessages() {
  renderMessage($('home-msg'), homeMsgState);
  renderMessage($('opt-msg'), optMsgState);
}

function setHomeMsg(key, detail = '') {
  homeMsgState = key ? { key, detail } : null;
  renderMessages();
}

function setOptMsg(key, detail = '') {
  optMsgState = key ? { key, detail } : null;
  renderMessages();
}

async function syncServiceWorkerLang() {
  if (!('serviceWorker' in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.ready;
    reg.active?.postMessage({ type: 'set-lang', lang: activeLang });
  } catch {
    // 언어 동기화 실패는 다음 앱 열기/구독 등록에서 복구된다
  }
}

async function loadStatus() {
  try {
    const res = await fetch('/api/status');
    const { season, times, vapidPublicKey: key } = await res.json();
    statusCache = { season, times };
    vapidPublicKey = key;
    renderStatus();
  } catch {
    $('season-label').textContent = tr('status.connectedFail');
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
    $('sub-label').textContent = tr('status.homeScreenRequired');
    $('opt-sub-label').textContent = tr('status.homeScreenRequired');
    return;
  }
  if (!pushSupported) {
    $('sub-label').textContent = tr('status.unsupported');
    $('opt-sub-label').textContent = tr('status.unsupported');
    return;
  }
  const sub = await currentSubscription();
  $('sub-label').textContent = sub ? tr('status.on') : tr('status.off');
  $('opt-sub-label').textContent = sub ? tr('status.on') : tr('status.off');
  const homeBtn = $('subscribe-btn');
  homeBtn.hidden = false;
  homeBtn.dataset.i18n = sub ? 'status.turnOff' : 'home.subscribe';
  homeBtn.textContent = tr(homeBtn.dataset.i18n);
  const optBtn = $('opt-toggle-btn');
  optBtn.hidden = false;
  optBtn.textContent = sub ? tr('status.turnOff') : tr('status.turnOn');
}

async function registerOnServer(sub) {
  return fetch('/api/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...sub.toJSON(), lang: activeLang }),
  });
}

async function subscribe() {
  try {
    const reg = await navigator.serviceWorker.ready;
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      setHomeMsg('status.permissionBlocked');
      return;
    }
    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
    });
    const res = await registerOnServer(sub);
    setHomeMsg(res.ok ? 'status.subscribed' : 'status.subscribeFailed');
  } catch (e) {
    setHomeMsg('status.failedPrefix', e.message);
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
    setHomeMsg('status.unsubscribed');
    setOptMsg('status.unsubscribed');
  }
  refreshSubUI();
}

async function toggleSubscription() {
  return (await currentSubscription()) ? unsubscribe() : subscribe();
}

$('subscribe-btn').addEventListener('click', toggleSubscription);
$('opt-toggle-btn').addEventListener('click', toggleSubscription);

$('lang-select').addEventListener('change', async (event) => {
  activeLang = normalizeLang(event.target.value);
  writeStoredLang(activeLang);
  applyCurrentLanguage();
  syncServiceWorkerLang();
  await refreshSubUI();
  const sub = await currentSubscription();
  if (sub) await registerOnServer(sub);
});

applyCurrentLanguage();

(async () => {
  if ('serviceWorker' in navigator) {
    try {
      await navigator.serviceWorker.register('/sw.js');
      syncServiceWorkerLang();
    } catch {
      // The page still works without service worker registration.
    }
  }
  await loadStatus();
  const sub = await currentSubscription();
  if (sub) registerOnServer(sub);
  if (!sub && (!isIOS || isStandalone) && pushSupported) $('subscribe-btn').hidden = false;
  await refreshSubUI();
})();

import { describe, expect, it, vi } from 'vitest';
import appScript from '../public/app.js?raw';
import html from '../public/index.html?raw';
import {
  createChromeIntent,
  isSamsungInternet,
  setupInstallPrompt,
} from '../public/install-prompt.js';

class FakeButton extends EventTarget {
  hidden = true;
  disabled = false;
}

function createInstallEvent(prompt = vi.fn(async () => {})) {
  const event = new Event('beforeinstallprompt', { cancelable: true });
  Object.assign(event, {
    prompt,
    userChoice: Promise.resolve({ outcome: 'accepted', platform: 'web' }),
  });
  return event;
}

describe('PWA install prompt controller', () => {
  it('Samsung Internet user agent만 판별한다', () => {
    expect(isSamsungInternet('Mozilla/5.0 SamsungBrowser/28.0 Chrome/130.0')).toBe(true);
    expect(isSamsungInternet('Mozilla/5.0 Chrome/130.0 Mobile Safari/537.36')).toBe(false);
  });

  it('현재 HTTPS 주소를 Chrome intent와 fallback 주소로 변환한다', () => {
    const intent = createChromeIntent('https://example.com/path?q=1#home');

    expect(intent).toBe(
      'intent://example.com/path?q=1#Intent;scheme=https;package=com.android.chrome;' +
        'S.browser_fallback_url=https%3A%2F%2Fexample.com%2Fpath%3Fq%3D1%23home;end',
    );
  });

  it('설치 가능 이벤트를 받으면 기본 동작을 막고 버튼을 표시한다', () => {
    const eventTarget = new EventTarget();
    const button = new FakeButton();
    setupInstallPrompt({ eventTarget, button, isStandalone: () => false });

    const event = createInstallEvent();
    eventTarget.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(button.hidden).toBe(false);
    expect(button.disabled).toBe(false);
  });

  it('버튼을 누르면 프롬프트를 한 번 호출하고 결과 처리 후 숨긴다', async () => {
    const eventTarget = new EventTarget();
    const button = new FakeButton();
    const prompt = vi.fn(async () => {});
    setupInstallPrompt({ eventTarget, button, isStandalone: () => false });
    eventTarget.dispatchEvent(createInstallEvent(prompt));

    button.dispatchEvent(new Event('click'));
    button.dispatchEvent(new Event('click'));
    await vi.waitFor(() => expect(button.hidden).toBe(true));

    expect(prompt).toHaveBeenCalledTimes(1);
    expect(button.disabled).toBe(false);
  });

  it('standalone 상태와 설치 완료 상태에서는 버튼을 숨긴다', () => {
    const standaloneTarget = new EventTarget();
    const standaloneButton = new FakeButton();
    setupInstallPrompt({
      eventTarget: standaloneTarget,
      button: standaloneButton,
      isStandalone: () => true,
    });
    standaloneTarget.dispatchEvent(createInstallEvent());
    expect(standaloneButton.hidden).toBe(true);

    const eventTarget = new EventTarget();
    const button = new FakeButton();
    setupInstallPrompt({ eventTarget, button, isStandalone: () => false });
    eventTarget.dispatchEvent(createInstallEvent());
    eventTarget.dispatchEvent(new Event('appinstalled'));
    expect(button.hidden).toBe(true);
  });

  it('프롬프트 호출 실패 후에도 버튼을 숨긴다', async () => {
    const eventTarget = new EventTarget();
    const button = new FakeButton();
    const prompt = vi.fn(async () => {
      throw new Error('prompt failed');
    });
    setupInstallPrompt({ eventTarget, button, isStandalone: () => false });
    eventTarget.dispatchEvent(createInstallEvent(prompt));

    button.dispatchEvent(new Event('click'));
    await vi.waitFor(() => expect(button.hidden).toBe(true));

    expect(prompt).toHaveBeenCalledTimes(1);
    expect(button.disabled).toBe(false);
  });

  it('대체 설치 경로에서는 Samsung 설치 프롬프트를 호출하지 않는다', () => {
    const eventTarget = new EventTarget();
    const button = new FakeButton();
    const prompt = vi.fn(async () => {});
    const openAlternative = vi.fn();
    setupInstallPrompt({
      eventTarget,
      button,
      isStandalone: () => false,
      openAlternative,
    });
    eventTarget.dispatchEvent(createInstallEvent(prompt));

    button.dispatchEvent(new Event('click'));

    expect(openAlternative).toHaveBeenCalledTimes(1);
    expect(prompt).not.toHaveBeenCalled();
    expect(button.hidden).toBe(true);
    expect(button.disabled).toBe(false);
  });
});

describe('PWA install button integration', () => {
  it('홈에 숨겨진 설치 버튼을 두고 설치 제어기에 연결한다', () => {
    expect(html).toContain('id="install-btn"');
    expect(html).toContain('data-i18n="home.install"');
    expect(html).toContain('id="install-btn" hidden');
    expect(appScript).toContain('button: installButton');
    expect(appScript).toContain('setupInstallPrompt({');
    expect(appScript).toContain("installButton.dataset.i18n = 'home.installWithChrome'");
    expect(appScript).toContain('createChromeIntent(window.location.href)');
  });
});

import { describe, expect, it } from 'vitest';
import appScript from '../public/app.js?raw';
import html from '../public/index.html?raw';
import manifest from '../public/manifest.webmanifest?raw';
import swScript from '../public/sw.js?raw';
import { ABOUT_SECTIONS } from '../public/i18n.js';

const serialized = (lang: 'ko' | 'en') => JSON.stringify(ABOUT_SECTIONS[lang]);
const indexOfSection = (lang: 'ko' | 'en', needle: string) =>
  ABOUT_SECTIONS[lang].findIndex((section) => JSON.stringify(section).includes(needle));

describe('상번제란? 십자가 연결 콘텐츠', () => {
  it('사가랴 이후, 신약 성도 정시기도 예시 이전에 십자가 단락을 둔다', () => {
    const zacharias = indexOfSection('ko', '/art/zacharias.jpg');
    const crucifixion = indexOfSection('ko', '/art/crucifixion.jpg');
    const newTestamentPrayer = indexOfSection('ko', '신약 시대의 성도들에게도 상번제의 제삼시와 제구시의 뜻은 이어졌습니다');

    expect(zacharias).toBeGreaterThan(-1);
    expect(crucifixion).toBeGreaterThan(zacharias);
    expect(newTestamentPrayer).toBeGreaterThan(crucifixion);
  });

  it('마가복음 15장 시간과 희생제물 중심 해석을 포함한다', () => {
    const text = serialized('ko');
    expect(text).toContain('마가복음 15:25');
    expect(text).toContain('마가복음 15:33-37');
    expect(text).toContain('제삼시');
    expect(text).toContain('제구시');
    expect(text).toContain('오전 9시 무렵');
    expect(text).toContain('오후 3시 무렵');
    expect(text).toContain('희생제물이 되심으로 그 실체를 이루셨습니다');
    expect(text).toContain('희생제물이 되신 그리스도를 의지해 하나님께 나아갑니다');
  });

  it('예수님이 기도 시간에 기도하셨다는 해석을 추가하지 않는다', () => {
    const text = serialized('ko');
    expect(text).not.toContain('예수님도 기도 시간에 기도');
    expect(text).not.toContain('예수님은 기도 시간에 친히 기도');
  });

  it('영어 콘텐츠는 KJV 인용과 동일한 십자가 흐름을 포함한다', () => {
    const text = serialized('en');
    expect(text).toContain('Exodus 29:38-39, 42 (KJV)');
    expect(text).toContain('Mark 15:25 (KJV)');
    expect(text).toContain('Mark 15:33-37 (KJV)');
    expect(text).toContain('Christ, the true sacrifice');
    expect(text).toContain('(KJV)');
  });
});

describe('상번제 정시기도 근거', () => {
  it('한국어 콘텐츠는 제육시 베드로 환상을 제거하고 제삼시 오순절 근거를 포함한다', () => {
    const text = serialized('ko');

    expect(text).not.toContain('이튿날 베드로도 한낮의 기도 시간');
    expect(text).not.toContain('사도행전 10:9-16');
    expect(text).not.toContain('/art/fetti-vision.jpg');
    expect(text).toContain('오순절');
    expect(text).toContain('성령');
    expect(text).toContain('제 삼시');
    expect(text).toContain('사도행전 2:1-15');
    expect(text).toContain('사도행전 3:1');
    expect(text).toContain('사도행전 10:3');
  });

  it('영어 콘텐츠는 sixth-hour Peter vision을 제거하고 third-hour Pentecost 근거를 포함한다', () => {
    const text = serialized('en');

    expect(text).not.toContain('Peter went up to the housetop');
    expect(text).not.toContain('same rhythm of prayer');
    expect(text).not.toContain('Acts 10:9-16');
    expect(text).not.toContain('/art/fetti-vision.jpg');
    expect(text).toContain('Pentecost');
    expect(text).toContain('Holy Spirit');
    expect(text).toContain('third hour');
    expect(text).toContain('Acts 2:1-15');
    expect(text).toContain('Acts 3:1');
    expect(text).toContain('Acts 10:3');
  });
});

describe('public shell', () => {
  it('언어 선택기와 module script를 포함한다', () => {
    expect(html).toContain('id="lang-select"');
    expect(html).toContain('data-i18n="nav.about"');
    expect(html).toContain('id="about-content"');
    expect(html).toContain('<script type="module" src="/app.js"></script>');
  });

  it('설치 manifest에 영어 이름과 설명을 포함한다', () => {
    expect(manifest).toContain('Daily Burnt Offering');
    expect(manifest).toContain('Twice-daily prayer reminder');
  });

  it('언어 변경 시 기존 런타임 메시지를 다시 렌더링한다', () => {
    expect(appScript).toContain('let homeMsgState');
    expect(appScript).toContain('let optMsgState');
    expect(appScript).toContain('renderMessages();');
    expect(appScript).toContain("'status.subscribed'");
    expect(appScript).toContain("setOptMsg('status.unsubscribed')");
  });

  it('서비스 워커 재구독은 저장된 언어를 함께 등록한다', () => {
    expect(appScript).toContain("postMessage({ type: 'set-lang', lang: activeLang })");
    expect(swScript).toContain("self.addEventListener('message'");
    expect(swScript).toContain("body: JSON.stringify({ ...sub.toJSON(), lang })");
  });
});

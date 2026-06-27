import { describe, expect, it } from 'vitest';
import html from '../public/index.html?raw';

describe('상번제란? 십자가 연결 콘텐츠', () => {
  it('사가랴 이후, 신약 성도 정시기도 예시 이전에 십자가 단락을 둔다', () => {
    const zacharias = html.indexOf('/art/zacharias.jpg');
    const crucifixion = html.indexOf('/art/crucifixion.jpg');
    const newTestamentPrayer = html.indexOf('신약 시대의 성도들도 상번제의 시간을 따라');

    expect(zacharias).toBeGreaterThan(-1);
    expect(crucifixion).toBeGreaterThan(zacharias);
    expect(newTestamentPrayer).toBeGreaterThan(crucifixion);
  });

  it('마가복음 15장 시간과 희생제물 중심 해석을 포함한다', () => {
    expect(html).toContain('마가복음 15:25');
    expect(html).toContain('마가복음 15:33-37');
    expect(html).toContain('제삼시');
    expect(html).toContain('제구시');
    expect(html).toContain('오전 9시 무렵');
    expect(html).toContain('오후 3시 무렵');
    expect(html).toContain('희생제물이 되심으로 그 실체를 이루셨습니다');
    expect(html).toContain('희생제물이 되신 그리스도를 의지해 하나님께 나아갑니다');
  });

  it('예수님이 기도 시간에 기도하셨다는 해석을 추가하지 않는다', () => {
    expect(html).not.toContain('예수님도 기도 시간에 기도');
    expect(html).not.toContain('예수님은 기도 시간에 친히 기도');
  });
});

import { describe, expect, it } from 'vitest';
import {
  ABOUT_SECTIONS,
  DEFAULT_LANG,
  SUPPORTED_LANGS,
  formatTime,
  formatTimes,
  normalizeLang,
  notificationDataForLang,
  resolveLang,
  t,
} from '../public/i18n.js';

describe('i18n language resolution', () => {
  it('supports Korean and English with Korean as fallback', () => {
    expect(SUPPORTED_LANGS).toEqual(['ko', 'en']);
    expect(DEFAULT_LANG).toBe('ko');
    expect(normalizeLang('ko-KR')).toBe('ko');
    expect(normalizeLang('en-US')).toBe('en');
    expect(normalizeLang('fr-FR')).toBe('ko');
    expect(normalizeLang(null)).toBe('ko');
  });

  it('resolves URL language before saved preference and browser language', () => {
    expect(resolveLang({ search: '?lang=en', storedLang: 'ko', browserLanguages: ['ko-KR'] })).toBe(
      'en',
    );
    expect(resolveLang({ search: '?lang=ko', storedLang: 'en', browserLanguages: ['en-US'] })).toBe(
      'ko',
    );
  });

  it('resolves saved preference before browser language', () => {
    expect(resolveLang({ search: '', storedLang: 'en', browserLanguages: ['ko-KR'] })).toBe('en');
  });

  it('resolves English browser language and falls back to Korean for unsupported browsers', () => {
    expect(resolveLang({ search: '', storedLang: null, browserLanguages: ['en-US', 'ko-KR'] })).toBe(
      'en',
    );
    expect(resolveLang({ search: '', storedLang: null, browserLanguages: ['ja-JP'] })).toBe('ko');
  });
});

describe('i18n storage helpers', () => {
  it('reads and writes stored language safely', async () => {
    const { readStoredLang, writeStoredLang } = await import('../public/i18n.js');
    const values = new Map<string, string>();
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    };
    writeStoredLang('en', storage as Storage);
    expect(readStoredLang(storage as Storage)).toBe('en');
    writeStoredLang('fr', storage as Storage);
    expect(readStoredLang(storage as Storage)).toBe('ko');
  });

  it('swallows storage method failures', async () => {
    const { readStoredLang, writeStoredLang } = await import('../public/i18n.js');
    const storage = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };

    expect(readStoredLang(storage as unknown as Storage)).toBeNull();
    expect(() => writeStoredLang('en', storage as unknown as Storage)).not.toThrow();
  });

  it('swallows blocked global localStorage access', async () => {
    const { readStoredLang, writeStoredLang } = await import('../public/i18n.js');
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get: () => {
        throw new Error('blocked');
      },
    });

    try {
      expect(readStoredLang()).toBeNull();
      expect(() => writeStoredLang('en')).not.toThrow();
    } finally {
      if (descriptor) {
        Object.defineProperty(globalThis, 'localStorage', descriptor);
      } else {
        Reflect.deleteProperty(globalThis, 'localStorage');
      }
    }
  });
});

describe('i18n formatting and dictionaries', () => {
  it('formats prayer times in the active language', () => {
    expect(formatTime('ko', '09:00')).toBe('오전 9시');
    expect(formatTime('ko', '14:30')).toBe('오후 2시 30분');
    expect(formatTime('en', '09:00')).toBe('9:00 AM');
    expect(formatTime('en', '14:30')).toBe('2:30 PM');
    expect(formatTimes('ko', ['09:00', '15:00'])).toBe('오전 9시 · 오후 3시');
    expect(formatTimes('en', ['09:00', '15:00'])).toBe('9:00 AM · 3:00 PM');
  });

  it('returns translated short copy by key', () => {
    expect(t('ko', 'app.title')).toBe('상번제');
    expect(t('en', 'app.title')).toBe('Daily Burnt Offering');
    expect(t('en', 'nav.about')).toBe('What is the Daily Burnt Offering?');
    expect(t('ko', 'home.install')).toBe('상번제 앱 설치');
    expect(t('en', 'home.install')).toBe('Install App');
    expect(t('ko', 'home.installWithChrome')).toBe('Chrome에서 설치');
    expect(t('en', 'home.installWithChrome')).toBe('Install with Chrome');
  });

  it('exposes Korean and English about content with KJV labels', () => {
    const koText = JSON.stringify(ABOUT_SECTIONS.ko);
    const enText = JSON.stringify(ABOUT_SECTIONS.en);
    expect(koText).toContain('마가복음 15:25');
    expect(koText).toContain('희생제물이 되심으로 그 실체를 이루셨습니다');
    expect(enText).toContain('Mark 15:25 (KJV)');
    expect(enText).toContain('(KJV)');
    expect(enText).toContain('Christ, the true sacrifice');
  });

  it('returns notification text for Korean, English, and invalid values', () => {
    expect(notificationDataForLang('ko')).toEqual({
      title: '상번제',
      body: '🙏 상번제 기도 시간입니다',
      lang: 'ko',
    });
    expect(notificationDataForLang('en')).toEqual({
      title: 'Daily Burnt Offering',
      body: '🙏 Time for daily prayer',
      lang: 'en',
    });
    expect(notificationDataForLang('fr')).toEqual({
      title: '상번제',
      body: '🙏 상번제 기도 시간입니다',
      lang: 'ko',
    });
  });
});

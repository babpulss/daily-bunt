import { describe, expect, it } from 'vitest';
import { KST_TIMES, parseSeason, slotFor } from '../src/schedule';

describe('parseSeason', () => {
  it('winter 문자열만 winter, 나머지는 summer', () => {
    expect(parseSeason('winter')).toBe('winter');
    expect(parseSeason('summer')).toBe('summer');
    expect(parseSeason(null)).toBe('summer');
    expect(parseSeason('garbage')).toBe('summer');
  });
});

describe('slotFor', () => {
  it('하절기: 목표 UTC 00:00, 06:00의 1분 전에 목표 슬롯을 반환한다 (KST 8:59/14:59 실행)', () => {
    expect(slotFor(new Date('2026-06-09T23:59:00Z'), 'summer')).toBe('2026-06-10T00:00');
    expect(slotFor(new Date('2026-06-10T05:59:00Z'), 'summer')).toBe('2026-06-10T06:00');
    expect(slotFor(new Date('2026-06-10T00:00:00Z'), 'summer')).toBeNull();
    expect(slotFor(new Date('2026-06-10T06:00:00Z'), 'summer')).toBeNull();
    expect(slotFor(new Date('2026-06-10T01:00:00Z'), 'summer')).toBeNull();
    expect(slotFor(new Date('2026-06-10T05:30:00Z'), 'summer')).toBeNull();
    expect(slotFor(new Date('2026-06-10T00:30:00Z'), 'summer')).toBeNull();
  });
  it('동절기: 목표 UTC 01:00, 05:30의 1분 전에 목표 슬롯을 반환한다 (KST 9:59/14:29 실행)', () => {
    expect(slotFor(new Date('2026-01-10T00:59:00Z'), 'winter')).toBe('2026-01-10T01:00');
    expect(slotFor(new Date('2026-01-10T05:29:00Z'), 'winter')).toBe('2026-01-10T05:30');
    expect(slotFor(new Date('2026-01-10T01:00:00Z'), 'winter')).toBeNull();
    expect(slotFor(new Date('2026-01-10T05:30:00Z'), 'winter')).toBeNull();
    expect(slotFor(new Date('2026-01-10T00:00:00Z'), 'winter')).toBeNull();
    expect(slotFor(new Date('2026-01-10T06:00:00Z'), 'winter')).toBeNull();
  });
});

describe('KST_TIMES', () => {
  it('표시용 KST 시각', () => {
    expect(KST_TIMES.summer).toEqual(['09:00', '15:00']);
    expect(KST_TIMES.winter).toEqual(['10:00', '14:30']);
  });
});

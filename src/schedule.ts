export type Season = 'summer' | 'winter';

const ONE_MINUTE_MS = 60 * 1000;

/** 목표 UTC 시각. 실제 Cron Trigger는 푸시 지연 보정을 위해 1분 전에 실행한다. */
export const UTC_SLOTS: Record<Season, readonly string[]> = {
  summer: ['00:00', '06:00'], // KST 09:00, 15:00
  winter: ['01:00', '05:30'], // KST 10:00, 14:30
};

export const KST_TIMES: Record<Season, readonly string[]> = {
  summer: ['09:00', '15:00'],
  winter: ['10:00', '14:30'],
};

export function parseSeason(value: string | null): Season {
  return value === 'winter' ? 'winter' : 'summer';
}

/** 해당 UTC 시각이 절기의 목표 발송 시각 1분 전이면 목표 슬롯 ID("YYYY-MM-DDTHH:MM")를, 아니면 null. */
export function slotFor(date: Date, season: Season): string | null {
  const iso = new Date(date.getTime() + ONE_MINUTE_MS).toISOString();
  const hhmm = iso.slice(11, 16);
  return UTC_SLOTS[season].includes(hhmm) ? iso.slice(0, 16) : null;
}

import { defineConfig } from 'vitest/config';
import { cloudflareTest } from '@cloudflare/vitest-pool-workers';

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: './wrangler.jsonc' },
      miniflare: {
        bindings: {
          // 테스트 전용 VAPID 키 (프로덕션 키 아님 — 커밋해도 무방)
          VAPID_SUBJECT: 'mailto:test@example.com',
          VAPID_PUBLIC_KEY:
            'BF8fHqfOf3RLd8ucFlTpzU_pPgCk4_2fm4vyH1edYyDsfmBOpbU1j9U2-33M6Q8EYUR_6wr3_w_c58HMCcwh_wY',
          VAPID_PRIVATE_KEY: 'gl-8JAYVSzaiiRX7kUnDU5opahZu9kZ_mYpvUqFPGYE',
          ADMIN_TOKEN: 'test-admin-token',
        },
      },
    }),
  ],
});

# daily-bunt — 상번제 기도 알람 PWA

구약의 상번제(출 29:38-42, 민 28:3-8)를 따라 **하루 두 번** 기도 시간을 푸시 알림으로 보내주는 PWA.

| 절기 | 기도 알람 (KST) |
|------|----------------|
| 하절기 | 09:00 / 15:00 |
| 동절기 | 10:00 / 14:30 |

절기 전환은 고정 날짜가 아니라 교회 공지에 따라 관리자가 `/admin`에서 수동 전환한다.

## 구조

Cloudflare Worker 하나가 전부 담당한다 — 정적 PWA 서빙(`public/`), 구독 API, 크론 발송. 저장은 Workers KV. 외부 서비스(FCM 계정 등) 의존 없음 — 브라우저 표준 Web Push(VAPID)로 직접 발송한다.

```
src/index.ts     라우팅(fetch) + 크론(scheduled)
src/schedule.ts  절기/슬롯 판정 (KST↔UTC 매핑)
src/push.ts      배치 발송 + 만료 구독 자동 청소
src/admin.ts     관리 페이지 (절기 전환·테스트 발송)
public/          PWA (index.html, app.js, sw.js, manifest, icons)
```

- **크론**: UTC `59 23,0,5 * * *`, `29 5 * * *`로 목표 시각 1분 전에 깨어나, KV의 절기 설정과 맞는 시각일 때만 발송 (한국은 서머타임이 없어 매핑 고정)
- **배치 체이닝**: 무료 플랜 서브리퀘스트 한도(50/invocation) 때문에 20명씩 발송 후 self service binding으로 다음 배치를 새 invocation으로 넘김
- **KV metadata**: 구독 JSON을 KV 메타데이터에 저장해 `list` 한 번으로 발송 (구독당 `get` 절약)
- **만료 청소**: 푸시 서버가 404/410을 주면 해당 구독 자동 삭제

## 로컬 개발

```bash
bun install
bun run test        # vitest (workers 런타임에서 실행)
bun run dev         # http://localhost:8787 (--test-scheduled 포함)
bun run icons       # 아이콘 재생성 (uv + pillow)
```

`.dev.vars`(커밋 안 됨)에 로컬용 시크릿이 필요하다:

```
VAPID_SUBJECT=mailto:<연락 가능한 이메일>
VAPID_PUBLIC_KEY=<bunx web-push generate-vapid-keys --json>
VAPID_PRIVATE_KEY=<위와 같은 쌍>
ADMIN_TOKEN=<openssl rand -hex 16>
```

크론 수동 트리거: `curl "http://localhost:8787/__scheduled?cron=59+23,0,5+*+*+*"`

## 배포 (최초 1회)

```bash
bunx wrangler login

# 1. KV 네임스페이스 생성 → 출력된 id를 wrangler.jsonc의 kv_namespaces[0].id에 반영
bunx wrangler kv namespace create KV

# 2. 프로덕션 VAPID 키 생성 (로컬/테스트 키와 별개로!)
bunx web-push generate-vapid-keys --json

# 3. 시크릿 등록
bunx wrangler secret put VAPID_SUBJECT       # mailto:연락이메일
bunx wrangler secret put VAPID_PUBLIC_KEY
bunx wrangler secret put VAPID_PRIVATE_KEY
bunx wrangler secret put ADMIN_TOKEN         # openssl rand -hex 16

# 4. 배포
bun run deploy
```

배포 주소는 `https://daily-bunt.<계정>.workers.dev` (HTTPS 기본 — 푸시 필수 요건).

> **주의**: VAPID 키를 나중에 바꾸면 기존 구독이 전부 무효가 된다. 프로덕션 키는 한 번 정하면 유지할 것.

## 운영

- **절기 전환**: `https://<주소>/admin?token=<ADMIN_TOKEN>` → "동절기로 전환" 버튼. 다음 크론부터 즉시 반영
- **테스트 발송**: 같은 admin 페이지의 "전체 테스트 발송" 버튼 — 크론을 기다리지 않고 바로 확인
- **식구들 온보딩**: 단톡방에 URL 공유. 앱 안의 "설치 안내" 메뉴에 기종별 안내 있음
  - 아이폰: iOS 16.4+, 사파리 → 공유 → **홈 화면에 추가** → 앱 열어서 "알림 받기" (홈 화면 추가 없이는 iOS가 웹 푸시를 막음)
  - 안드로이드: 크롬에서 바로 "알림 받기"
- **알림이 안 올 때**: 구독이 만료되면 서버가 자동 청소한다. 앱을 다시 열면 자동 재등록됨

## 무료 플랜 한도 (수백 명 규모 기준)

| 한도 | 사용량 | 비고 |
|------|--------|------|
| 요청 10만/일 | 수백 | 여유 |
| KV 읽기 10만/일 | 크론당 list 수십 회 | 여유 |
| KV 쓰기 1천/일 | 가입 시 + lastSlot 2/일 | 여유 |
| 서브리퀘스트 50/invocation | 배치당 ~41 | 20명 배치 체이닝으로 해결 |
| 서비스 바인딩 체인 32회 | 배치 수 = ⌈구독자÷20⌉ | **구독자 약 640명이 상한.** 넘으면 배치 크기 조정 또는 유료 플랜(Queues) 검토 |
| CPU 10ms/invocation | 배치당 푸시 암호화 20건 | 통상 문제없음. 구독자 수천 명이 되면 유료 플랜($5/월) 검토 |

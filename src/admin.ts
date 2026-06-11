import type { Env } from './index';
import { KST_TIMES, parseSeason, type Season } from './schedule';

type Kickoff = (env: Env, ctx: ExecutionContext, cursor?: string) => void;

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

function authorized(request: Request, env: Env): boolean {
  const url = new URL(request.url);
  const token = request.headers.get('X-Admin-Token') ?? url.searchParams.get('token');
  return !!env.ADMIN_TOKEN && token === env.ADMIN_TOKEN;
}

const SEASON_LABEL: Record<Season, string> = { summer: '하절기', winter: '동절기' };

export async function handleAdmin(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
  kickoff: Kickoff,
): Promise<Response> {
  if (!authorized(request, env)) return json({ error: 'unauthorized' }, 401);

  const { pathname } = new URL(request.url);

  if (pathname === '/admin/season' && request.method === 'POST') {
    let body: { season?: string };
    try {
      body = await request.json();
    } catch {
      return json({ error: 'invalid json' }, 400);
    }
    if (body.season !== 'summer' && body.season !== 'winter') {
      return json({ error: 'season must be summer|winter' }, 400);
    }
    await env.KV.put('config:season', body.season);
    return json({ ok: true, season: body.season });
  }

  if (pathname === '/admin/test-send' && request.method === 'POST') {
    kickoff(env, ctx);
    return json({ ok: true, message: '발송 시작' }, 202);
  }

  if (pathname === '/admin' && request.method === 'GET') {
    const season = parseSeason(await env.KV.get('config:season'));
    let count = 0;
    let cursor: string | undefined;
    do {
      const page = await env.KV.list({ prefix: 'sub:', limit: 1000, cursor });
      count += page.keys.length;
      cursor = page.list_complete ? undefined : page.cursor;
    } while (cursor);
    return new Response(adminPage(season, count), {
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    });
  }

  return json({ error: 'not found' }, 404);
}

function adminPage(season: Season, subscriberCount: number): string {
  const other: Season = season === 'summer' ? 'winter' : 'summer';
  return `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>상번제 관리</title>
<style>
body{font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",sans-serif;max-width:480px;margin:2rem auto;padding:0 1rem;background:#f3f5f7;color:#333;letter-spacing:-.2px;word-break:keep-all}
h1{font-size:1.25rem;font-weight:700}
.card{background:#fff;border:1px solid #e7ebf1;border-radius:16px;box-shadow:0 2px 10px rgba(30,50,95,.05);padding:1.1rem 1.3rem;margin:1rem 0}
button{font:inherit;display:block;width:100%;padding:.85rem;margin:.5rem 0;background:#4978f4;color:#fff;border:none;border-radius:12px;font-weight:600;cursor:pointer}
button:active{background:#2d56d4}
#msg{color:#2d56d4;min-height:1.4em}
</style>
</head><body>
<h1>상번제 관리</h1>
<div class="card">
<p>현재 절기: <strong>${SEASON_LABEL[season]}</strong></p>
<p>알람 시간: <strong>${KST_TIMES[season].join(' / ')}</strong></p>
<p>구독자 수: <strong>${subscriberCount}</strong></p>
</div>
<button id="toggle">${SEASON_LABEL[other]}로 전환</button>
<button id="testsend">전체 테스트 발송</button>
<p id="msg"></p>
<script>
const token = new URLSearchParams(location.search).get('token');
const headers = { 'X-Admin-Token': token, 'Content-Type': 'application/json' };
document.getElementById('toggle').onclick = async () => {
  const res = await fetch('/admin/season', { method: 'POST', headers, body: JSON.stringify({ season: '${other}' }) });
  if (res.ok) location.reload();
  else document.getElementById('msg').textContent = '전환 실패: ' + res.status;
};
document.getElementById('testsend').onclick = async () => {
  const res = await fetch('/admin/test-send', { method: 'POST', headers });
  document.getElementById('msg').textContent = res.ok ? '발송을 시작했어요' : '실패: ' + res.status;
};
</script>
</body></html>`;
}

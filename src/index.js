import { eventsApi } from './events.js';
import { notifyApi, tick } from './notify.js';
import { projectsApi } from './projects.js';
import { examApi } from './exam.js';
import { briefApi } from './brief.js';
import { newsApi } from './news.js';
import { filmApi } from './film.js';
import { boxApi } from './box.js';
import { tasksApi } from './tasks.js';
import { lockRoute, lockedResponse, lockedShell, knownDevice, unlocked, lockReady, publicDecide, asksOpening, clearOnce } from './lock.js';
import { json, authorized, ensureTables, CORS, withCors } from './util.js';

const TLL = 'https://tll.oasilsu0829.workers.dev/';

export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname;
    // 판단 화면(/decide/)은 2026-12-17에 지웠다. WS(/decide/ws)로 보낸다
    if (path === '/decide' || path === '/decide/' || path === '/decide/index.html') return Response.redirect(new URL('/decide/ws' + new URL(req.url).search, req.url).href, 302);
    // 잠금(src/lock.js): /lock 에서 코드 입력, WS 화면(/decide/*)은 쿠키가 있어야 열린다(매니페스트·아이콘은 공개).
    // wrangler.toml [assets] run_worker_first 로 /decide/* 정적 파일도 여기를 먼저 지난다
    if (path === '/lock') return lockRoute(req, env);
    if (path.startsWith('/decide/') && !publicDecide(path)) {
      const ask = asksOpening(req);
      if (!(await unlocked(req, env))) {
        // 등록한 기기: WS 화면은 오프닝을 덮어서, 스크립트·그림(개인 데이터 없음)은 그대로 준다. 데이터는 /api/* 가 계속 막는다
        const shell = await lockedShell(req, env);
        if (shell) return shell;
        if (path === '/decide/ws' || !(await knownDevice(req, env))) return lockedResponse(req, env);
      } else if (ask === 'open') {
        // 하루 쿠키가 있어도 WS는 열 때마다 오프닝부터(2026-12-26 사용자 결정)
        const shell = await lockedShell(req, env);
        if (shell) return shell;
      }
      const res = await env.ASSETS.fetch(req);
      const r = new Response(res.body, res);
      r.headers.set('Cache-Control', 'private, no-cache');
      if (ask === 'once') r.headers.append('Set-Cookie', clearOnce());
      return r;
    }
    // 음악은 별도 앱 T/L/L로 옮겼다(2026-11-13). /music/ 화면은 기록을 담아 넘기는 페이지(public/music/index.html)
    // 친구 링크(/deck/…)와 그 밖의 /music/… 파일은 새 주소로 보낸다(#jam 같은 꼬리는 브라우저가 붙여 간다)
    if (path === '/deck' || path.startsWith('/deck/')) return Response.redirect(TLL + path.replace(/^\/deck\/?/, 'deck/') + new URL(req.url).search, 301);
    if (path.startsWith('/music/') && path !== '/music/' && path !== '/music/index.html') return Response.redirect(TLL + path.slice(7), 301);
    if (path.startsWith('/api/music')) return json({ error: '음악은 ' + TLL + ' 로 옮겼습니다' }, 410);
    if (!path.startsWith('/api/')) return env.ASSETS.fetch(req);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    return withCors(await api(req, env, path));
  },

  // 1분마다 실행: 일정 시작 전 알림, 아침 요약, 전날 저녁 마감 알림, 반복 알림, 한 번짜리 리마인더
  async scheduled(_event, env) {
    await tick(env);
  },
};

async function api(req, env, path) {
  // 푸시 공개 키는 누구나 읽어도 된다(구독할 때 브라우저가 쓴다)
  if (path === '/api/vapid') return json({ key: env.VAPID_PUBLIC || '' });

  // 지금 배포된 버전. 화면이 업데이트가 나왔는지 확인할 때 쓴다(토큰 없이, 캐시 안 함)
  if (path === '/api/version') {
    const v = env.CF_VERSION || {};
    return json({ id: v.id || 'dev', tag: v.tag || '', at: v.timestamp || '' });
  }

  // 그 밖의 /api/* 는 잠겨 있다: Bearer API_TOKEN(OpenClaw 등) 또는 잠금 쿠키(/lock 에서 코드 입력, 같은 주소의 화면들).
  // WS_CODE·API_TOKEN 둘 다 없으면 예전처럼 열려 있다. 단 브리프(/api/today·week·news·film)는 항상 잠근다
  const brief = path === '/api/today' || path === '/api/week' || path === '/api/news' || path === '/api/film' || path === '/api/box' || path === '/api/tasks';
  const tokenOn = !!(env.API_TOKEN || '').trim();
  if (tokenOn || lockReady(env) || brief) {
    const ok = (tokenOn && authorized(req, env)) || (await unlocked(req, env));
    if (!ok) {
      const res = json({ error: lockReady(env) ? '잠겨 있습니다. /lock 에서 코드를 넣으세요' : '잠금 코드(WS_CODE)가 아직 없어 닫아 두었습니다', lock: '/lock' }, lockReady(env) || tokenOn ? 401 : 503);
      res.headers.set('X-Sabathia-Lock', '1');
      return res;
    }
  }
  try {
    await ensureTables(env);
  } catch (err) {
    return json({ error: err.message || String(err) }, 500);
  }
  if (path === '/api/news') return newsApi(req, env);
  if (path === '/api/film') return filmApi(req, env);
  if (path === '/api/box') return boxApi(req, env);
  if (path === '/api/tasks') return tasksApi(req, env);
  if (brief) return briefApi(req, env, path);
  if (path === '/api/events' || path.startsWith('/api/events/')) return eventsApi(req, env, path);
  if (path === '/api/projects' || path.startsWith('/api/projects/')) return projectsApi(req, env, path);
  if (path === '/api/exam' || path.startsWith('/api/exam/')) return examApi(req, env, path);
  return notifyApi(req, env, path);
}

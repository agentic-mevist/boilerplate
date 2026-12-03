// Password gate for the whole site (Cloudflare Pages Functions).
// The password lives in the SITE_PASSWORD secret; a successful login sets a
// cookie with a hash of it, so changing the secret logs everyone out.

const COOKIE = 'zima_auth';
const NOINDEX = 'noindex, nofollow, noarchive, nosnippet';

async function tokenFor(password) {
  const data = new TextEncoder().encode('zima-v1|' + password);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function loginPage(error) {
  const flakes = Array.from({ length: 28 }, (_, i) => {
    const left = (i * 37) % 100, dur = 9 + (i * 7) % 11, delay = -((i * 13) % 17), size = 4 + (i * 5) % 7;
    return `<i style="left:${left}%;width:${size}px;height:${size}px;animation-duration:${dur}s;animation-delay:${delay}s"></i>`;
  }).join('');
  const html = `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="${NOINDEX}">
<title>Зимняя классика · подготовка</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700;800&family=Manrope:wght@400;600;800&display=swap" rel="stylesheet">
<style>
  :root{--ink:#0d1b2e;--ice:#2b6fd6;--frost:#e8f1fb;--mandarin:#ff7a1a}
  *{box-sizing:border-box}
  body{margin:0;min-height:100vh;color:var(--ink);font:16px/1.5 Manrope,system-ui,sans-serif;display:flex;flex-direction:column;
    background:linear-gradient(180deg,#0d1b2e 0%,#17325a 46%,#dfeaf7 46.1%,#f6f9fd 100%);overflow-x:hidden}
  .snow{position:fixed;inset:0;pointer-events:none;overflow:hidden}
  .snow i{position:absolute;top:-12px;border-radius:50%;background:#fff;opacity:.85;animation:fall linear infinite}
  @keyframes fall{to{transform:translate3d(30px,105vh,0)}}
  @media (prefers-reduced-motion:reduce){.snow{display:none}}
  main{flex:1;display:grid;place-items:center;padding:28px 18px;position:relative}
  .wrap{width:min(440px,100%);text-align:center;background:#fff;border-radius:22px;padding:34px 26px 28px;box-shadow:0 24px 60px rgba(13,27,46,.28)}
  .flake{font-size:46px;line-height:1;color:var(--ice)}
  .kicker{color:var(--ice);font:800 12px/1 Manrope,sans-serif;letter-spacing:.2em;text-transform:uppercase;margin-top:12px}
  h1{font:800 clamp(30px,8.5vw,44px)/1.08 Unbounded,system-ui,sans-serif;letter-spacing:-.02em;margin:12px 0 10px}
  h1 span{color:var(--mandarin)}
  .sub{color:#4a5a70;margin:0 0 24px}
  form{display:flex;flex-direction:column;gap:10px}
  input{padding:14px 16px;border:2px solid #c9d8ea;border-radius:12px;font:600 17px Manrope,sans-serif;text-align:center;outline:none}
  input:focus{border-color:var(--ice)}
  button{padding:15px;border:0;border-radius:12px;background:var(--mandarin);color:#fff;font:800 14px Manrope,sans-serif;letter-spacing:.14em;text-transform:uppercase;cursor:pointer}
  button:hover{background:var(--ink)}
  .err{color:#d12c2c;font-weight:700;margin-top:4px}
  .foot{font:600 11px Manrope,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#7a8ba3;padding:16px;text-align:center;position:relative}
</style></head><body>
<div class="snow" aria-hidden="true">${flakes}</div>
<main><div class="wrap">
  <div class="flake" aria-hidden="true">❄</div>
  <div class="kicker">Мозгобойня · Бали</div>
  <h1>Зимняя <span>классика</span></h1>
  <p class="sub">Закрытый тренажёр к квизу: вопросы, музыка, картины, шпаргалка</p>
  <form method="POST" action="/__login">
    <input type="password" name="password" placeholder="Пароль" autocomplete="current-password" autofocus required>
    <button type="submit">Войти</button>
    ${error ? '<div class="err">Неверный пароль</div>' : ''}
  </form>
</div></main>
<div class="foot">Неофициальный учебный проект</div>
</body></html>`;
  return new Response(html, {
    status: 401,
    headers: { 'content-type': 'text/html; charset=utf-8', 'x-robots-tag': NOINDEX, 'cache-control': 'no-store' },
  });
}

export async function onRequest({ request, env, next }) {
  const url = new URL(request.url);
  const password = env.SITE_PASSWORD;
  if (!password) return new Response('Site password is not configured', { status: 503 });

  if (url.pathname === '/robots.txt') {
    return new Response('User-agent: *\nDisallow: /\n', { headers: { 'content-type': 'text/plain', 'x-robots-tag': NOINDEX } });
  }

  const token = await tokenFor(password);

  if (url.pathname === '/__login' && request.method === 'POST') {
    const form = await request.formData();
    if ((form.get('password') || '').toString().trim() === password) {
      return new Response(null, {
        status: 303,
        headers: {
          location: '/',
          'set-cookie': `${COOKIE}=${token}; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax`,
          'x-robots-tag': NOINDEX,
        },
      });
    }
    return loginPage(true);
  }

  const cookies = request.headers.get('cookie') || '';
  const ok = cookies.split(/;\s*/).some(c => c === `${COOKIE}=${token}`);
  if (!ok) return loginPage(false);

  const resp = await next();
  const out = new Response(resp.body, resp);
  out.headers.set('x-robots-tag', NOINDEX);
  return out;
}

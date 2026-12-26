// Cloudflare Worker independente. Nunca importe este módulo no navegador.
const clientId = '34fc868b44ef44d987dba4e0dd85e00c';
function base64url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}
const scope = 'user-read-currently-playing';
let access, expires = 0, next = 0, snapshot;

async function authorize(env, params) {
  const response = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    body: new URLSearchParams({ client_id: clientId, ...params })
  });
  if (!response.ok) throw Error();
  const data = await response.json();
  if (!data.access_token || (params.code && !data.refresh_token)) throw Error();
  if (data.refresh_token && data.refresh_token !== params.refresh_token) {
    await env.SPOTIFY.put('refresh', data.refresh_token);
  }
  access = data.access_token;
  expires = Date.now() + (data.expires_in - 90) * 1000;
}

async function current(env, retry = true) {
  if (!access || expires < Date.now()) {
    const refresh_token = await env.SPOTIFY.get('refresh');
    if (!refresh_token) throw Error();
    await authorize(env, { grant_type: 'refresh_token', refresh_token });
  }
  const response = await fetch('https://api.spotify.com/v1/me/player/currently-playing', {
    headers: { Authorization: 'Bearer ' + access }
  });
  if (response.status === 401 && retry) {
    expires = 0;
    return current(env, false);
  }
  if (response.status === 429) {
    next = Date.now() + Math.max(10, Number(response.headers.get('Retry-After')) || 60) * 1000;
    return null;
  }
  if (response.status === 204) return { playing: false };
  if (!response.ok) throw Error();
  const { item, is_playing, currently_playing_type, progress_ms } = await response.json();
  if (!is_playing || currently_playing_type !== 'track' || item?.is_local ||
      !/^[a-zA-Z0-9]{22}$/.test(item?.id)) return { playing: false };
  const images = item.album?.images || [];
  const cover = images.find(image => image.width >= 128 && image.width <= 320) || images[0];
  return {
    playing: true, id: item.id, title: item.name, artists: item.artists.map(a => a.name).join(', '),
    cover: cover?.url || null, duration_ms: item.duration_ms, progress_ms, sampled_at: Date.now()
  };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const headers = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' };
    if (request.method !== 'GET' && !(request.method === 'POST' && url.pathname === '/connect')) return new Response(null, { status: 405 });
    if (url.pathname === '/now') {
      const origin = request.headers.get('Origin');
      const local = /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin);
      if (!env.SITE_ORIGIN || (origin && origin !== env.SITE_ORIGIN && !local))
        return new Response(null, { status: 403 });
      headers['Access-Control-Allow-Origin'] = local ? origin : env.SITE_ORIGIN;
      headers['Access-Control-Expose-Headers'] = 'Retry-After';
      headers.Vary = 'Origin';
      // Cache curto por instância, sem histórico de faixas.
      if (Date.now() >= next) {
        next = Date.now() + 8000;
        snapshot = null;
        try { snapshot = await current(env); }
        catch { next = Date.now() + 60000; }
      }
      if (!snapshot) {
        headers['Retry-After'] = String(Math.max(1, Math.ceil((next - Date.now()) / 1000)));
        return new Response(null, { status: 503, headers });
      }
      return Response.json({ ...snapshot, ...(snapshot.playing && { served_at: Date.now() }) }, { headers });
    }
    if (!['/connect', '/callback'].includes(url.pathname)) return new Response(null, { status: 404 });
    if (!env.ADMIN_KEY || env.ADMIN_KEY.length < 32 || !env.SPOTIFY)
      return new Response('Configuração incompleta.', { status: 503, headers });
    const encoder = new TextEncoder();
    const signingKey = await crypto.subtle.importKey('raw', encoder.encode(env.ADMIN_KEY),
      { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const sign = async value => base64url(new Uint8Array(await crypto.subtle.sign('HMAC', signingKey, encoder.encode(value))));
    const redirect_uri = url.origin + '/callback';
    const cookie = '__Host-oauth=';
    const flags = '; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=';
    if (url.pathname === '/connect') {
      if (request.method === 'GET') {
        headers['Referrer-Policy'] = 'same-origin';
        headers['Content-Type'] = 'text/html; charset=utf-8';
        headers['Content-Security-Policy'] = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'";
        return new Response('<html lang="pt-BR"><title>João Luiz · Spotify</title><h1>Conectar Spotify</h1><form method="post"><label>Chave de configuração <input type="password" name="key" required autocomplete="off"></label> <button>Autorizar no Spotify</button></form></html>', { headers });
      }
      if (request.headers.get('Origin') !== url.origin ||
          (await request.formData()).get('key') !== env.ADMIN_KEY)
        return new Response('Acesso negado.', { status: 403, headers });
      const state = crypto.randomUUID();
      const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
      headers['Set-Cookie'] = cookie + state + '.' + verifier + '.' + await sign(state + '.' + verifier) + flags + '600';
      headers.Location = 'https://accounts.spotify.com/authorize?' + new URLSearchParams({
        code_challenge_method: 'S256', code_challenge: base64url(new Uint8Array(digest)),
        client_id: clientId, response_type: 'code', redirect_uri, scope, state, show_dialog: 'true'
      });
      return new Response(null, { status: 303, headers });
    }
    const state = url.searchParams.get('state');
    const code = url.searchParams.get('code');
    headers['Set-Cookie'] = cookie + flags + '0';
    const session = (request.headers.get('Cookie') || '').split('; ').find(value => value.startsWith(cookie));
    const [expected, code_verifier, signature] = (session || '').slice(cookie.length).split('.');
    if (!state || !code || state !== expected || !/^[A-Za-z0-9_-]{43}$/.test(code_verifier || '') ||
        signature !== await sign(state + '.' + code_verifier))
      return new Response('Autorização inválida.', { status: 400, headers });
    try {
      await authorize(env, { grant_type: 'authorization_code', code, redirect_uri, code_verifier });
      next = 0;
      return new Response('Spotify conectado. Pode fechar esta janela.', { headers });
    } catch {
      return new Response('Falha na autorização. Confira o aplicativo e o KV.', { status: 502, headers });
    }
  }
};

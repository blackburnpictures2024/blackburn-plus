// BLACKBURN+ secure playback service. No private API key or service-role key.
const SUPABASE = 'https://pgnacyvwcrimnwwaawbk.supabase.co';
const PUBLIC_KEY = 'sb_publishable_gObJnh12mK9xxciWT8PYqA_gDWE075i';
const STREAM_ORIGIN = 'https://customer-3i7s1ri7gs1vb7n1.cloudflarestream.com';
const TOKEN_LIFETIME_MS = 4 * 60 * 60 * 1000;
const JWT = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
function json(body, status=200) {
  return Response.json(body, {status, headers: {'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff'}});
}
async function supabase(path, authorization) {
  return fetch(SUPABASE + path, {headers: {apikey:PUBLIC_KEY, Authorization:authorization, Accept:'application/json'}, redirect:'error', signal:AbortSignal.timeout(10000)});
}
export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === '/health' && request.method === 'GET') {
      const ready = typeof env.STREAM?.video === 'function';
      return json({ready, service:'blackburn-plus-playback', version:1}, ready ? 200 : 503);
    }
    if (path !== '/playback') return json({error:'Not found'},404);
    if (request.method !== 'POST') return json({error:'Method not allowed'},405);
    const authorization = request.headers.get('Authorization') || '';
    if (authorization.length > 8192 || !authorization.startsWith('Bearer ') || !JWT.test(authorization.slice(7))) return json({error:'Sign in to watch'},401);
    if (!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json')) return json({error:'JSON required'},415);
    let slug;
    try {
      const body = await request.text();
      if (body.length > 1024) return json({error:'Invalid request'},400);
      slug = JSON.parse(body).slug;
      if (typeof slug !== 'string' || !/^[a-z0-9][a-z0-9-]{0,127}$/.test(slug)) return json({error:'Invalid film'},400);
    } catch { return json({error:'Invalid request'},400); }
    try {
      const auth = await supabase('/auth/v1/user', authorization);
      if (auth.status === 401 || auth.status === 403) return json({error:'Sign in to watch'},401);
      if (!auth.ok) return json({error:'Account service temporarily unavailable'},503);
      const user = await auth.json();
      if (!user.id || user.is_anonymous || !user.email_confirmed_at) return json({error:'Verify your BLACKBURN+ account'},403);
      // Both lookups use the viewer's JWT and the existing database RLS.
      const filters = '&slug=eq.' + encodeURIComponent(slug) + '&limit=1';
      const title = await supabase('/rest/v1/bb_titles?select=slug,status,is_free&status=eq.published&is_free=eq.true' + filters, authorization);
      if (!title.ok) return json({error:'Catalogue temporarily unavailable'},503);
      const titles = await title.json();
      if (!Array.isArray(titles) || titles.length !== 1 || titles[0].status !== 'published' || titles[0].is_free !== true) return json({error:'Film unavailable'},404);
      const playback = await supabase('/rest/v1/bb_playback?select=stream_url' + filters, authorization);
      if (!playback.ok) return json({error:'Playback temporarily unavailable'},503);
      const rows = await playback.json();
      if (!Array.isArray(rows) || rows.length !== 1 || typeof rows[0].stream_url !== 'string') return json({error:'Film unavailable'},404);
      const raw = rows[0].stream_url;
      if (!raw.startsWith(STREAM_ORIGIN + '/') || !/^[a-f0-9]{32}\/iframe$/.test(raw.slice(STREAM_ORIGIN.length+1))) return json({error:'Film unavailable'},404);
      const uid = raw.slice(STREAM_ORIGIN.length+1, STREAM_ORIGIN.length+33);
      const expiresAt = new Date(Date.now() + TOKEN_LIFETIME_MS);
      const token = await env.STREAM.video(uid).generateToken({expiresAt, downloadable:false});
      if (typeof token !== 'string' || !JWT.test(token)) return json({error:'Playback temporarily unavailable'},503);
      return json({url:STREAM_ORIGIN+'/'+token+'/iframe', expiresAt:expiresAt.toISOString()});
    } catch { return json({error:'Playback temporarily unavailable'},503); }
  }
};

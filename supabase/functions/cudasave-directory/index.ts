const json = (data: unknown, status = 200) => Response.json(data, {status, headers: {'Cache-Control': 'no-store'}});
const url = Deno.env.get('SUPABASE_URL');
const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
async function db(path: string, body: unknown) {
  if (!url || !key) throw new Error('Missing backend configuration');
  const res = await fetch(url + '/rest/v1/' + path, {
    method: 'POST', headers: {apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', ...(path === 'click_logs' ? {Prefer: 'return=minimal'} : {})},
    body: JSON.stringify(body), signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error('Data API HTTP ' + res.status);
  return res.status === 204 || res.status === 201 ? null : await res.json();
}
Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return json({error: 'Method not allowed'}, 405);
  try {
    const p = await req.json();
    if (!p || typeof p !== 'object') return json({error: 'Invalid input'}, 400);
    if (p.action === 'search') {
      let q = null, lat = null, lng = null, radius = null;
      if (typeof p.q === 'string' && p.q.trim()) {
        if (p.q.length > 100) return json({error: 'Invalid search'}, 400);
        q = p.q.toLowerCase().replace(/[,\s]+/g, ' ').trim().replace(/^(\d{5})-\d{4}$/, '$1');
        if (/^\d{5}$/.test(q)) {
          radius = p.radius ?? 25;
          if (typeof radius !== 'number' || !Number.isFinite(radius) || radius<1 || radius>100) return json({error:'Invalid search radius'},400);
        }
      } else {
        ({lat, lng, radius} = p);
        if (![lat,lng,radius].every(v => typeof v === 'number' && Number.isFinite(v)) || Math.abs(lat)>90 || Math.abs(lng)>180 || radius<1 || radius>100) return json({error: 'Invalid coordinates'},400);
      }
      return json(await db('rpc/cudasave_search', {p_q:q,p_lat:lat,p_lng:lng,p_radius:radius}));
    }
    if (p.action === 'resolve') {
      if (typeof p.slug !== 'string' || !/^[a-zA-Z0-9_-]{1,120}$/.test(p.slug) || typeof p.route !== 'string' || !/^[a-zA-Z0-9_-]{1,40}$/.test(p.route)) return json({error:'Invalid route'},400);
      const rows = await db('rpc/cudasave_resolve', {p_slug:p.slug,p_route:p.route});
      if (!rows?.length) return json([]);
      const row = rows[0];
      let target: URL;
      try { target = new URL(row.target_url); } catch { return json({error:'Invalid destination'},502); }
      if (!['http:','https:'].includes(target.protocol) || target.username || target.password) return json({error:'Invalid destination'},502);
      try { await db('click_logs', {cu_id:row.id,route_type:row.resolved_route}); }
      catch { console.error('Click log failed'); }
      return json([{target_url:target.href}]);
    }
    return json({error:'Unknown action'},400);
  } catch (err) {
    console.error('Directory request failed', err instanceof Error ? err.message : 'unknown');
    return json({error:'Directory temporarily unavailable'},503);
  }
});

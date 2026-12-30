import {query, serviceError} from '../lib/db.js';
export function createHandler(runQuery = query) {
  return async function fetch(request) {
    if (request.method !== 'GET') return new Response('Method not allowed', {status:405, headers:{Allow:'GET'}});
    const p = new URL(request.url).searchParams;
    const slug = p.get('slug');
    const route = p.get('route_type') ?? 'home';
    if (!slug || !/^[a-zA-Z0-9_-]{1,120}$/.test(slug) || !/^[a-zA-Z0-9_-]{1,40}$/.test(route)) {
      return new Response('Invalid credit union or route.', {status:400});
    }
    try {
      const {rows} = await runQuery(`SELECT cu.id,
        COALESCE(r.destination_url, cu.destination_url) AS target_url,
        COALESCE(r.route_type, 'home') AS resolved_route
        FROM credit_unions cu LEFT JOIN credit_union_routes r ON r.cu_id = cu.id
        AND r.route_type = $2 AND r.is_active = TRUE
        WHERE cu.slug = $1 AND cu.is_active = TRUE`, [slug, route]);
      if (!rows.length) return new Response('Credit union not found.', {status:404});
      const row = rows[0];
      let target;
      try { target = new URL(row.target_url); } catch { return new Response('Invalid destination.', {status:502}); }
      if (!['http:', 'https:'].includes(target.protocol) || target.username || target.password) {
        return new Response('Invalid destination.', {status:502});
      }
      // Count outbound clicks without retaining visitors' IP addresses or headers.
      try { await runQuery('INSERT INTO click_logs (cu_id, route_type) VALUES ($1, $2)', [row.id, row.resolved_route]); }
      catch (err) { console.error('Click log failed:', err.code || err.name); }
      return new Response(null, {status:302, headers:{Location:target.href, 'Cache-Control':'no-store'}});
    } catch (err) { return serviceError(err); }
  };
}
export default {fetch:createHandler()};

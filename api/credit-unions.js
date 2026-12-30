import {query, serviceError} from '../lib/db.js';
export function createHandler(runQuery = query) {
  return async function fetch(request) {
    if (request.method !== 'GET') return new Response('Method not allowed', {status:405, headers:{Allow:'GET'}});
    const p = new URL(request.url).searchParams;
    const term = p.get('q')?.trim();
    const availableRoutes = "ARRAY(SELECT route_type FROM credit_union_routes r WHERE r.cu_id = credit_unions.id AND r.is_active = TRUE) AS available_routes";
    if (term) {
      if (term.length > 100) return Response.json({error:'Enter a city, ZIP code or credit union name up to 100 characters.'}, {status:400});
      const cleaned = term.toLowerCase().replace(/[,\s]+/g, ' ').trim();
      try {
        const result = await runQuery(`SELECT slug, name, address, city, state, online_join, promo_text,
          NULL::numeric AS distance_miles, ${availableRoutes}
          FROM credit_unions WHERE is_active = TRUE
          AND (lower(zip_code) = $1 OR lower(city) = $1 OR lower(state) = $1
            OR lower(concat_ws(' ', city, state)) = $1
            OR lower(concat_ws(' ', city, state, zip_code)) = $1
            OR strpos(lower(name), $1) > 0)
          ORDER BY name LIMIT 50`, [cleaned]);
        return Response.json(result.rows, {headers:{'Cache-Control':'no-store'}});
      } catch (err) { return serviceError(err); }
    }
    const lat = Number(p.get('lat'));
    const lng = Number(p.get('lng'));
    const radius = Number(p.get('radius_miles') ?? 25);
    if (!p.get('lat')?.trim() || !p.get('lng')?.trim() ||
        !Number.isFinite(lat) || Math.abs(lat) > 90 ||
        !Number.isFinite(lng) || Math.abs(lng) > 180 ||
        !Number.isFinite(radius) || radius < 1 || radius > 100) {
      return Response.json({error:'Valid latitude, longitude and radius (1–100 miles) are required.'}, {status:400});
    }
    try {
      const result = await runQuery(`SELECT slug, name, address, city, state, online_join, promo_text,
        ROUND((ST_Distance(location, ST_SetSRID(ST_MakePoint($1, $2),4326)::geography) / 1609.34)::numeric, 1) AS distance_miles, ${availableRoutes}
        FROM credit_unions WHERE is_active = TRUE
        AND ST_DWithin(location, ST_SetSRID(ST_MakePoint($1, $2),4326)::geography, $3)
        ORDER BY distance_miles ASC LIMIT 30`, [lng, lat, radius * 1609.34]);
      return Response.json(result.rows, {headers:{'Cache-Control':'no-store'}});
    } catch (err) { return serviceError(err); }
  };
}
export default {fetch:createHandler()};

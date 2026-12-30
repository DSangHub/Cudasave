import {directory} from '../lib/directory.js';
import {serviceError} from '../lib/db.js';
export function createHandler(call = directory) {
  return async function fetch(request) {
    if (request.method !== 'GET') return new Response('Method not allowed', {status:405, headers:{Allow:'GET'}});
    const p = new URL(request.url).searchParams;
    const term = p.get('q')?.trim();
    let payload;
    if (term) {
      if (term.length > 100) return Response.json({error:'Enter a city, ZIP code or credit union name up to 100 characters.'}, {status:400});
      const q = term.toLowerCase().replace(/[,\s]+/g, ' ').trim().replace(/^(\d{5})-\d{4}$/, '$1');
      if (!q) return Response.json({error:'Enter a city, ZIP code or credit union name.'},{status:400});
      if (/^\d{5}$/.test(q)) {
        const radius = Number(p.get('radius_miles') ?? 25);
        if (!Number.isFinite(radius) || radius < 1 || radius > 100) return Response.json({error:'Valid search radius (1–100 miles) is required.'},{status:400});
        payload = {action:'search',q,radius};
      } else payload = {action:'search',q};
    } else {
      const lat = Number(p.get('lat'));
      const lng = Number(p.get('lng'));
      const radius = Number(p.get('radius_miles') ?? 25);
      if (!p.get('lat')?.trim() || !p.get('lng')?.trim() ||
        !Number.isFinite(lat) || Math.abs(lat) > 90 ||
        !Number.isFinite(lng) || Math.abs(lng) > 180 ||
        !Number.isFinite(radius) || radius < 1 || radius > 100) {
        return Response.json({error:'Valid latitude, longitude and radius (1–100 miles) are required.'}, {status:400});
      }
      payload = {action:'search',lat,lng,radius};
    }
    try { return Response.json(await call(payload), {headers:{'Cache-Control':'no-store'}}); }
    catch (err) { return serviceError(err); }
  };
}
export default {fetch:createHandler()};

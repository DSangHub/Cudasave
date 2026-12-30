import {directory} from '../lib/directory.js';
import {serviceError} from '../lib/db.js';
export function createHandler(call = directory) {
  return async function fetch(request) {
    if (request.method !== 'GET') return new Response('Method not allowed', {status:405, headers:{Allow:'GET'}});
    const p = new URL(request.url).searchParams;
    const slug = p.get('slug');
    const route = p.get('route_type') ?? 'home';
    if (!slug || !/^[a-zA-Z0-9_-]{1,120}$/.test(slug) || !/^[a-zA-Z0-9_-]{1,40}$/.test(route)) {
      return new Response('Invalid credit union or route.', {status:400});
    }
    try {
      const rows = await call({action:'resolve',slug,route});
      if (!rows.length) return new Response('Credit union not found.', {status:404});
      let target;
      try { target = new URL(rows[0].target_url); } catch { return new Response('Invalid destination.', {status:502}); }
      if (!['http:', 'https:'].includes(target.protocol) || target.username || target.password) {
        return new Response('Invalid destination.', {status:502});
      }
      return new Response(null, {status:302,headers:{Location:target.href,'Cache-Control':'no-store'}});
    } catch(err) {
      if(err.code==='DIRECTORY_HTTP_502') return new Response('Invalid destination.',{status:502});
      return serviceError(err);
    }
  };
}
export default {fetch:createHandler()};

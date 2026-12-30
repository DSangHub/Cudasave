import {timingSafeEqual} from 'node:crypto';
import {query, serviceError} from '../lib/db.js';
function same(a,b){const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);}
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
function safeUrl(s){try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null;}catch{return null;}}
export function createHandler(runQuery=query,secret=()=>process.env.ADMIN_TOKEN){
  return async function fetch(req){
    const key=secret();
    if(!key||key.length<32)return json({error:'Directory administration is not configured.'},503);
    if(!same(req.headers.get('authorization')||'', 'Bearer '+key))return json({error:'Unauthorized.'},401);
    try{
      if(req.method==='GET'){
        const {rows}=await runQuery(`SELECT c.slug,c.name,c.address,c.city,c.state,c.zip_code,c.destination_url,c.online_join,c.promo_text,
          ST_Y(c.location::geometry) AS lat,ST_X(c.location::geometry) AS lng,c.is_active,
          (SELECT destination_url FROM credit_union_routes r WHERE r.cu_id=c.id AND r.route_type='loans' AND r.is_active) AS loans_url,
          (SELECT count(*)::int FROM click_logs l WHERE l.cu_id=c.id) AS clicks
          FROM credit_unions c ORDER BY c.name LIMIT 500`);
        return json(rows);
      }
      if(req.method!=='POST')return json({error:'Method not allowed.'},405);
      let p;try{p=await req.json();}catch{return json({error:'Invalid request.'},400);}
      if(!p||typeof p!=='object')return json({error:'Invalid request.'},400);
      const clean=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
      const slug=clean(p.slug,120),name=clean(p.name,200),address=clean(p.address,400),city=clean(p.city,100),state=clean(p.state,2).toUpperCase(),zip=clean(p.zip_code,15),promo=clean(p.promo_text,255),home=safeUrl(p.destination_url),loans=p.loans_url?safeUrl(p.loans_url):null;
      const lat=p.lat==null||p.lat===''?null:Number(p.lat),lng=p.lng==null||p.lng===''?null:Number(p.lng);
      if(!/^[a-z0-9_-]{1,120}$/.test(slug)||!name||!home||(p.loans_url&&!loans)||!city||! /^[A-Z]{2}$/.test(state)||! /^\d{5}(-\d{4})?$/.test(zip)||((lat===null)!==(lng===null))||(lat!==null&&(!Number.isFinite(lat)||Math.abs(lat)>90||!Number.isFinite(lng)||Math.abs(lng)>180)))return json({error:'Provide a valid slug, name, city, state, ZIP, secure website and optional valid coordinates.'},400);
      await runQuery(`WITH saved AS (
        INSERT INTO credit_unions(slug,name,address,city,state,zip_code,destination_url,online_join,promo_text,location,is_active)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,CASE WHEN $10::float8 IS NULL THEN NULL ELSE ST_SetSRID(ST_MakePoint($11::float8,$10::float8),4326)::geography END,$12)
        ON CONFLICT(slug) DO UPDATE SET name=EXCLUDED.name,address=EXCLUDED.address,city=EXCLUDED.city,state=EXCLUDED.state,zip_code=EXCLUDED.zip_code,destination_url=EXCLUDED.destination_url,online_join=EXCLUDED.online_join,promo_text=EXCLUDED.promo_text,location=EXCLUDED.location,is_active=EXCLUDED.is_active,updated_at=NOW() RETURNING id
      ), changed AS (
        INSERT INTO credit_union_routes(cu_id,route_type,destination_url,is_active)
        SELECT id,'loans',COALESCE($13::text,$7),$13 IS NOT NULL FROM saved
        ON CONFLICT(cu_id,route_type) DO UPDATE SET destination_url=EXCLUDED.destination_url,is_active=EXCLUDED.is_active RETURNING cu_id
      ) SELECT id FROM saved`,[slug,name,address,city,state,zip,home,p.online_join===true,promo||null,lat,lng,p.is_active!==false,loans]);
      return json({saved:true,slug});
    }catch(err){return serviceError(err);}
  };
}
export default {fetch:createHandler()};

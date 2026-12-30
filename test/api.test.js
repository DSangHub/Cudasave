import test from 'node:test';
import assert from 'node:assert/strict';
import {createHandler as search} from '../api/credit-unions.js';
import {createHandler as redirect} from '../api/go.js';
import {directory} from '../lib/directory.js';
const req = (path, method='GET') => new Request('https://cudasave.com'+path, {method});
test('search validates coordinates and method', async () => {
  const handler = search(() => {throw Error('should not query')});
  assert.equal((await handler(req('/api/credit-unions?lat=91&lng=0'))).status,400);
  assert.equal((await handler(req('/api/credit-unions?lat=0&lng=0&radius_miles=101'))).status,400);
  assert.equal((await handler(req('/api/credit-unions'))).status,400);
  assert.equal((await handler(req('/api/credit-unions','POST'))).status,405);
});
test('GPS search passes validated coordinates and returns records', async () => {
  const row = {slug:'example',name:'Example CU',distance_miles:3.2};
  const handler = search(async (payload) => {
    assert.deepEqual(payload,{action:'search',lat:36.7378,lng:-119.7871,radius:25});
    return [row];
  });
  const res = await handler(req('/api/credit-unions?lat=36.7378&lng=-119.7871'));
  assert.equal(res.status,200);
  assert.deepEqual(await res.json(),[row]);
});
test('directory outage is a controlled 503', async () => {
  const handler = search(async () => {throw new Error('upstream failed')});
  assert.equal((await handler(req('/api/credit-unions?lat=0&lng=0'))).status,503);
});
test('redirect delegates lookup and click tracking to HTTPS service', async () => {
  const handler = redirect(async payload => {
    assert.deepEqual(payload,{action:'resolve',slug:'example',route:'loans'});
    return [{target_url:'https://example.com/loans'}];
  });
  const res=await handler(req('/api/go?slug=example&route_type=loans'));
  assert.equal(res.status,302);
  assert.equal(res.headers.get('location'),'https://example.com/loans');
});
test('redirect returns 404 or rejects unsafe destination', async () => {
  assert.equal((await redirect(async()=>[])(req('/api/go?slug=example'))).status,404);
  assert.equal((await redirect(async()=>[{target_url:'javascript:alert(1)'}])(req('/api/go?slug=example'))).status,502);
});
test('typed search normalizes city or ZIP matching', async () => {
  const handler=search(async(payload)=>{assert.deepEqual(payload,{action:'search',q:'fresno ca'});return [];});
  const res=await handler(req('/api/credit-unions?q=Fresno%2C%20CA'));
  assert.equal(res.status,200);assert.deepEqual(await res.json(),[]);
});
test('HTTPS directory uses only public gateway credential and rejects upstream errors', async () => {
  const p={action:'search',q:'93721'};
  const result=await directory(p,async (url,options)=>{
    assert.equal(new URL(url).protocol,'https:');
    assert.equal(new URL(url).pathname,'/functions/v1/cudasave-directory');
    assert.equal(options.method,'POST');
    assert.deepEqual(JSON.parse(options.body),p);
    assert.equal(options.headers.Authorization,'Bearer '+options.headers.apikey);
    const claims=JSON.parse(Buffer.from(options.headers.apikey.split('.')[1],'base64url'));
    assert.equal(claims.role,'anon');
    return Response.json([]);
  });
  assert.deepEqual(result,[]);
  await assert.rejects(directory(p,async()=>Response.json({}, {status:503})),/503/);
});
test('ZIP+4 search matches the five-digit imported ZIP',async()=>{
  const result=await search(async payload=>{
    assert.deepEqual(payload,{action:'search',q:'93721',radius:25});
    return [];
  })(req('/api/credit-unions?q=93721-2269'));
  assert.equal(result.status,200);
});

test('ZIP search passes the selected radius and rejects out-of-range radius',async()=>{
  const handler=search(async payload=>{
    assert.deepEqual(payload,{action:'search',q:'95370',radius:50});
    return [{slug:'nearby'}];
  });
  const r=await handler(req('/api/credit-unions?q=95370&radius_miles=50'));
  assert.equal(r.status,200);
  assert.deepEqual(await r.json(),[{slug:'nearby'}]);
  assert.equal((await handler(req('/api/credit-unions?q=95370&radius_miles=101'))).status,400);
});

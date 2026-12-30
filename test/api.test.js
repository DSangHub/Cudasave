import test from 'node:test';
import assert from 'node:assert/strict';
import {createHandler as search} from '../api/credit-unions.js';
import {createHandler as redirect} from '../api/go.js';
const req = (path, method='GET') => new Request('https://cudasave.com'+path, {method});
test('search validates coordinates and method', async () => {
  const handler = search(() => {throw Error('should not query')});
  assert.equal((await handler(req('/api/credit-unions?lat=91&lng=0'))).status,400);
  assert.equal((await handler(req('/api/credit-unions?lat=0&lng=0&radius_miles=101'))).status,400);
  assert.equal((await handler(req('/api/credit-unions'))).status,400);
  assert.equal((await handler(req('/api/credit-unions','POST'))).status,405);
});
test('search passes coordinates in PostGIS order and returns records', async () => {
  const row = {slug:'example',name:'Example CU',distance_miles:'3.2'};
  const handler = search(async (sql, args) => {
    assert.deepEqual(args, [-119.7871,36.7378,25*1609.34]);
    assert.match(sql,/ST_DWithin/);
    return {rows:[row]};
  });
  const res = await handler(req('/api/credit-unions?lat=36.7378&lng=-119.7871'));
  assert.equal(res.status,200);
  assert.deepEqual(await res.json(),[row]);
});
test('missing database is a controlled 503', async () => {
  const handler = search(async () => {throw Object.assign(new Error('missing'), {code:'DATABASE_NOT_CONFIGURED'})});
  assert.equal((await handler(req('/api/credit-unions?lat=0&lng=0'))).status,503);
});
test('redirect counts a click and returns approved destination', async () => {
  const calls=[];
  const handler = redirect(async (sql,args) => {calls.push(args);return {rows:[{id:1,target_url:'https://example.com/loans',resolved_route:'loans'}]}});
  const res=await handler(req('/api/go?slug=example&route_type=loans'));
  assert.equal(res.status,302);
  assert.equal(res.headers.get('location'),'https://example.com/loans');
  assert.deepEqual(calls,[['example','loans'],[1,'loans']]);
});
test('redirect returns 404 or rejects unsafe destination', async () => {
  assert.equal((await redirect(async()=>({rows:[]}))(req('/api/go?slug=example'))).status,404);
  assert.equal((await redirect(async()=>({rows:[{target_url:'javascript:alert(1)'}]}))(req('/api/go?slug=example'))).status,502);
});
test('typed search uses parameterized city or ZIP matching', async () => {
  const handler=search(async(sql,args)=>{assert.match(sql,/strpos/);assert.deepEqual(args,['fresno ca']);return {rows:[]};});
  const res=await handler(req('/api/credit-unions?q=Fresno%2C%20CA'));
  assert.equal(res.status,200);assert.deepEqual(await res.json(),[]);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {createHandler} from '../api/admin.js';
const secret='test-only-token-that-is-long-enough';
const req=(token,body)=>new Request('https://cudasave.com/api/admin',{method:body?'POST':'GET',headers:{authorization:'Bearer '+token,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
test('admin requires a strong configured token',async()=>{
  assert.equal((await createHandler(()=>{throw Error('unexpected query')},()=>undefined)(req(secret))).status,503);
  assert.equal((await createHandler(()=>{throw Error('unexpected query')},()=>secret)(req('wrong'))).status,401);
});
test('admin lists records only after authorization',async()=>{
  const res=await createHandler(async()=>({rows:[{slug:'a',clicks:0}]}),()=>secret)(req(secret));
  assert.equal(res.status,200);assert.deepEqual(await res.json(),[{slug:'a',clicks:0}]);
});
test('admin rejects unsafe destinations and saves valid listings',async()=>{
  const handler=createHandler(async(sql,args)=>{assert.match(sql,/ON CONFLICT/);assert.equal(args[6],'https://example.com/');return {rows:[{id:1}]};},()=>secret);
  const record={slug:'example',name:'Example',city:'Fresno',state:'CA',zip_code:'93721',destination_url:'javascript:alert(1)'};
  assert.equal((await handler(req(secret,record))).status,400);
  assert.equal((await handler(req(secret,{...record,destination_url:'https://example.com/'}))).status,200);
});

import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
for(const [page,script] of [['index.html','site.js'],['admin.html','admin.js']]){
  const html=readFileSync(new URL('../public/'+page,import.meta.url),'utf8');
  if(!html.includes('<title>')||!html.includes('/'+script))throw new Error('Page missing: '+page);
  new Script(readFileSync(new URL('../public/'+script,import.meta.url),'utf8'));
}
await import('../api/credit-unions.js');
await import('../api/go.js');
await import('../api/admin.js');
console.log('Public site, admin page and serverless entry points validated.');

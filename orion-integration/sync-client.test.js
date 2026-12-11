'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createServer}=require('./api-server.js'),{createClient}=require('./assets/sync-client.js');
const {createAdapter}=require('./integration-tasks.js'),data=require('./assets/data.js');
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'orion-sync-test-')),token=crypto.randomBytes(32).toString('hex'),app=createServer({token,dbPath:path.join(dir,'test.sqlite')});
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};let checks=0;
 try{
 await new Promise(r=>app.server.listen(0,'127.0.0.1',r));const baseUrl='http://127.0.0.1:'+app.server.address().port,options={baseUrl,token,storage,allowLoopback:true};
 const tasks=createAdapter(data,['loja']).fromFixture(require('./plan.fixture.json'));
 let client=createClient({...options,fetchImpl:async()=>{throw Error('offline');}});client.create(tasks);assert.equal((await client.flush()).pending,1);assert.equal((await fetch(baseUrl+'/v1/tasks',{headers:{Authorization:'Bearer '+token}})).status,200);checks++;
 client=createClient(options);assert.equal(client.status().pending,1);assert.equal((await client.flush()).sent,1);assert.equal((await client.list()).tasks.length,32);checks++;
 assert.ok(!JSON.stringify([...map.values()]).includes(token));checks++;
 let lost=true;client=createClient({...options,fetchImpl:async(...args)=>{const r=await fetch(...args);if(lost){lost=false;throw Error('reply lost');}return r;}});
 const id=client.complete(tasks[0].id,1);assert.equal((await client.flush()).pending,1);assert.equal((await client.list()).tasks.find(r=>r.task.id===tasks[0].id).version,2);checks++;
 client=createClient(options);assert.equal((await client.flush()).pending,0);assert.equal((await client.list()).tasks.find(r=>r.task.id===tasks[0].id).version,2);assert.equal(client.status().receipts.at(-1).id,id);checks++;
 client.edit(tasks[0].id,{title:'old version'},1);assert.equal((await client.flush()).status,'conflict');assert.equal(client.status().pending,1);assert.equal((await client.list()).tasks.find(r=>r.task.id===tasks[0].id).task.title,tasks[0].title);checks++;
 const isolatedMap=new Map(),otherStorage={getItem:k=>isolatedMap.get(k)??null,setItem:(k,v)=>isolatedMap.set(k,v)};
 let invalid=createClient({...options,storage:otherStorage,fetchImpl:async()=>({ok:true,json:async()=>({})})});invalid.create(tasks);assert.equal((await invalid.flush()).pending,1);checks++;
 const failureMap=new Map(),failureStorage={getItem:k=>failureMap.get(k)??null,setItem:(k,v)=>failureMap.set(k,v)};let calls=0,release;
 const gated=createClient({...options,storage:failureStorage,fetchImpl:async(...args)=>{calls++;await new Promise(r=>release=r);return fetch(...args);}});gated.create(tasks);const first=gated.flush(),second=gated.flush();assert.equal(first,second);await new Promise(r=>setImmediate(r));release();await first;assert.equal(calls,1);checks++;
 assert.throws(()=>createClient({...options,baseUrl:'http://example.com',allowLoopback:false}));checks++;
 const keys=[...map.values()].join('');assert.ok(keys.includes('conflict'));assert.ok(!keys.includes(token));checks++;
 console.log(JSON.stringify({passed:checks,tests:'offline, persisted queue restart, lost acknowledgement replay, conflict, malformed receipt, concurrent flush, token not persisted, HTTPS requirement',deviceTested:false}));
 }finally{await app.close();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});

'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createServer}=require('./api-server.js');const {createAdapter}=require('./integration-tasks.js'),data=require('./assets/data.js');
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'orion-api-test-')),dbPath=path.join(dir,'test.sqlite'),token=crypto.randomBytes(32).toString('hex');let app,base,checks=0;
 const start=async()=>{app=createServer({token,dbPath});await new Promise(r=>app.server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+app.server.address().port;};
 const request=async(method,route,body,extra={})=>{const r=await fetch(base+route,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json',...extra},body:body===undefined?undefined:JSON.stringify(body)});return {status:r.status,body:await r.json()};};
 const tasks=createAdapter(data,['loja']).fromFixture(require('./plan.fixture.json'));
 try{
 await start();
 const no=await fetch(base+'/v1/tasks');assert.equal(no.status,401);checks++;
 const key=crypto.randomUUID(),first=await request('POST','/v1/tasks',{tasks},{'Idempotency-Key':key});assert.equal(first.status,200);assert.equal(first.body.created,32);assert.equal(first.body.saved,true);checks++;
 assert.deepEqual((await request('POST','/v1/tasks',{tasks},{'Idempotency-Key':key})).body,first.body);checks++;
 assert.equal((await request('POST','/v1/tasks',{tasks},{'Idempotency-Key':crypto.randomUUID()})).body.created,0);checks++;
 assert.equal((await request('GET','/v1/tasks')).body.tasks.length,32);checks++;
 const route='/v1/tasks/'+tasks[0].id;
 const edited=await request('PATCH',route,{title:'Revisado no teste'},{'If-Match':'1','Idempotency-Key':crypto.randomUUID()});assert.equal(edited.body.version,2);checks++;
 assert.equal((await request('PATCH',route,{done:true},{'If-Match':'1','Idempotency-Key':crypto.randomUUID()})).status,409);checks++;
 const completed=await request('PATCH',route,{done:true},{'If-Match':'2','Idempotency-Key':crypto.randomUUID()});assert.equal(completed.body.task.done,true);assert.equal(completed.body.version,3);checks++;
 const privateTask={...tasks[1],id:'forbidden',area:'pessoal'};assert.equal((await request('POST','/v1/tasks',{tasks:[privateTask]},{'Idempotency-Key':crypto.randomUUID()})).status,403);checks++;
 const fresh={...tasks[1],id:'must-rollback'};assert.equal((await request('POST','/v1/tasks',{tasks:[fresh,{...tasks[2],id:'invalid',due:'2026-02-31'}]},{'Idempotency-Key':crypto.randomUUID()})).status,400);assert.equal((await request('GET','/v1/tasks')).body.tasks.length,32);checks++;
 assert.equal((await request('POST','/v1/tasks',{tasks:[fresh]},{'Idempotency-Key':key})).status,409);checks++;
 assert.equal((await request('POST','/v1/tasks',{tasks:[fresh]})).status,400);checks++;
 assert.equal((await request('GET','/v1/tasks',undefined,{Origin:'https://untrusted.example'})).status,403);checks++;
 await app.close();app=null;await start();
 const persisted=(await request('GET','/v1/tasks')).body.tasks;assert.equal(persisted.length,32);assert.equal(persisted.find(r=>r.task.id===tasks[0].id).task.done,true);checks++;
 assert.deepEqual((await request('POST','/v1/tasks',{tasks},{'Idempotency-Key':key})).body,first.body);assert.equal((await request('GET','/v1/tasks')).body.tasks.find(r=>r.task.id===tasks[0].id).version,3);checks++;
 console.log(JSON.stringify({passed:checks,tasks:32,transport:'HTTP loopback',database:'temporary SQLite',deviceTested:false,chatgptConnected:false}));
 }finally{if(app)await app.close();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});

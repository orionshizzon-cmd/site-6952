'use strict';
// Private, single-owner prototype. Deploy behind HTTPS; not a ChatGPT connector.
const http=require('node:http'),crypto=require('node:crypto');
const {DatabaseSync}=require('node:sqlite');
require('./assets/finance.js');require('./assets/recurrence.js');
const data=require('./assets/data.js');
function createServer({token,dbPath='orion-api.sqlite',allowedAreas=['loja'],allowedOrigins=[]}){
 if(typeof token!=='string'||Buffer.byteLength(token)<32)throw Error('Configure um token de pelo menos 32 bytes.');
 if(!allowedAreas.length||allowedAreas.some(a=>!['loja','pessoal','correios'].includes(a)))throw Error('Escopo inválido.');
 const scope=new Set(allowedAreas),db=new DatabaseSync(dbPath);
 db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS tasks(id TEXT PRIMARY KEY,area TEXT NOT NULL,version INTEGER NOT NULL,body TEXT NOT NULL); CREATE TABLE IF NOT EXISTS operations(key TEXT PRIMARY KEY,digest TEXT NOT NULL,response TEXT NOT NULL); CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY,action TEXT NOT NULL,affected INTEGER NOT NULL,at TEXT NOT NULL);');
 const permitted=new Set(['id','title','area','done','due','repeat','reminderTime','priority','skipped','createdAt']);
 const editable=new Set(['title','done','due','repeat','reminderTime','priority']);
 function fail(status,message){const e=Error(message);e.status=status;throw e;}
 function clean(t){
  if(!t||typeof t!=='object'||Array.isArray(t)||Object.keys(t).some(k=>!permitted.has(k)))fail(400,'Campos inválidos.');
  if(!scope.has(t.area))fail(403,'Área fora do escopo.');
  if(!['alta','normal'].includes(t.priority))fail(400,'Prioridade inválida.');
  try{return data.cleanTasks([t])[0];}catch{fail(400,'Tarefa inválida.');}
 }
 const expected=crypto.createHash('sha256').update(token).digest();
 function authenticated(req){const value=req.headers.authorization;if(typeof value!=='string'||!value.startsWith('Bearer '))return false;return crypto.timingSafeEqual(crypto.createHash('sha256').update(value.slice(7)).digest(),expected);}
 const send=(res,status,obj)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(obj));};
 async function readBody(req){
  if((req.headers['content-type']||'').split(';')[0].trim()!=='application/json')fail(415,'Use JSON.');
  let size=0,chunks=[];for await(const chunk of req){size+=chunk.length;if(size>2000000)fail(413,'Limite de 2 MB excedido.');chunks.push(chunk);}
  const raw=Buffer.concat(chunks).toString('utf8');try{return {raw,body:JSON.parse(raw)};}catch{fail(400,'JSON inválido.');}
 }
 function mutation(req,raw,run){
  const key=req.headers['idempotency-key'];if(typeof key!=='string'||key.length<16||key.length>160)fail(400,'Chave de idempotência obrigatória, de 16 a 160 caracteres.');
  const digest=crypto.createHash('sha256').update(req.method+' '+req.url+' '+(req.headers['if-match']||'')+' '+raw).digest('hex');
  db.exec('BEGIN IMMEDIATE');try{
   const prior=db.prepare('SELECT digest,response FROM operations WHERE key=?').get(key);
   if(prior){if(prior.digest!==digest)fail(409,'Chave já usada para outra operação.');db.exec('COMMIT');return JSON.parse(prior.response);}
   const result=run();db.prepare('INSERT INTO operations VALUES(?,?,?)').run(key,digest,JSON.stringify(result));db.prepare('INSERT INTO audit(action,affected,at) VALUES(?,?,?)').run(req.method,result.affected,new Date().toISOString());db.exec('COMMIT');return result;
  }catch(e){db.exec('ROLLBACK');throw e;}
 }
 const server=http.createServer(async(req,res)=>{
  try{
   const origin=req.headers.origin;
   if(origin){if(!allowedOrigins.includes(origin))fail(403,'Origem não autorizada.');res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');}
   if(req.method==='OPTIONS'){res.setHeader('Access-Control-Allow-Methods','GET, POST, PATCH, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type, Idempotency-Key, If-Match');res.writeHead(204);res.end();return;}
   if(req.url==='/health'&&req.method==='GET'){send(res,200,{status:'ok'});return;}
   if(!authenticated(req)){send(res,401,{error:'Autenticação necessária.'});return;}
   if(req.url==='/v1/tasks'&&req.method==='GET'){
    const tasks=db.prepare('SELECT body,version,area FROM tasks ORDER BY id').all().filter(r=>scope.has(r.area)).map(r=>({task:JSON.parse(r.body),version:r.version}));send(res,200,{tasks});return;
   }
   if(req.url==='/v1/tasks'&&req.method==='POST'){
    const {raw,body}=await readBody(req);
    if(!body||!Array.isArray(body.tasks)||!body.tasks.length||body.tasks.length>100||Object.keys(body).some(k=>k!=='tasks'))fail(400,'Envie entre 1 e 100 tarefas.');
    const result=mutation(req,raw,()=>{
     const tasks=body.tasks.map(clean),ids=new Set();let created=0,existing=0;const records=[];
     for(const task of tasks){if(ids.has(task.id))fail(400,'ID duplicado no lote.');ids.add(task.id);const old=db.prepare('SELECT body,version,area FROM tasks WHERE id=?').get(task.id);
      if(old){if(!scope.has(old.area))fail(403,'Área fora do escopo.');if(old.body!==JSON.stringify(task))fail(409,'ID já existe com outro conteúdo.');existing++;records.push({task,version:old.version});}
      else{db.prepare('INSERT INTO tasks VALUES(?,?,1,?)').run(task.id,task.area,JSON.stringify(task));created++;records.push({task,version:1});}
     }
     return {saved:true,created,existing,affected:created,tasks:records};
    });send(res,200,result);return;
   }
   const match=req.url?.match(/^\/v1\/tasks\/([^/?]+)$/);
   if(match&&req.method==='PATCH'){
    let id;try{id=decodeURIComponent(match[1]);}catch{fail(400,'ID inválido.');}
    const versionText=req.headers['if-match'];if(typeof versionText!=='string'||!/^\d+$/.test(versionText)||!Number.isSafeInteger(Number(versionText))||Number(versionText)<1)fail(428,'Versão atual obrigatória em If-Match.');
    const {raw,body}=await readBody(req);
    if(!body||typeof body!=='object'||Array.isArray(body)||!Object.keys(body).length||Object.keys(body).some(k=>!editable.has(k)))fail(400,'Alteração inválida.');
    const result=mutation(req,raw,()=>{const old=db.prepare('SELECT body,version,area FROM tasks WHERE id=?').get(id);if(!old)fail(404,'Tarefa não encontrada.');if(!scope.has(old.area))fail(403,'Área fora do escopo.');if(old.version!==Number(versionText))fail(409,'A tarefa mudou. Consulte a versão atual antes de editar.');const task=clean({...JSON.parse(old.body),...body});const nextVersion=old.version+1;db.prepare('UPDATE tasks SET body=?,version=? WHERE id=?').run(JSON.stringify(task),nextVersion,id);return {saved:true,affected:1,task,version:nextVersion};});send(res,200,result);return;
   }
   send(res,404,{error:'Rota não encontrada.'});
  }catch(e){if(!res.headersSent)send(res,e.status||500,{error:e.status?e.message:'Falha interna. Nenhuma confirmação de gravação foi emitida.'});else res.end();}
 });
 server.requestTimeout=15000;server.headersTimeout=10000;
 return {server,close:async()=>{if(server.listening)await new Promise(r=>server.close(r));db.close();}};
}
if(require.main===module){
 const host=process.env.ORION_BIND||'127.0.0.1';if(!['127.0.0.1','::1'].includes(host)&&process.env.ORION_BEHIND_HTTPS!=='1')throw Error('Exposição externa requer um proxy HTTPS configurado.');
 const app=createServer({token:process.env.ORION_API_TOKEN,dbPath:process.env.ORION_DB_PATH||'orion-api.sqlite',allowedOrigins:(process.env.ORION_ALLOWED_ORIGINS||'').split(',').filter(Boolean)});
 app.server.listen(Number(process.env.PORT)||8787,host,()=>console.log('Orion API iniciada. Conector ChatGPT não configurado.'));
 for(const sig of ['SIGTERM','SIGINT'])process.on(sig,()=>app.close().then(()=>process.exit(0)));
}
module.exports={createServer};

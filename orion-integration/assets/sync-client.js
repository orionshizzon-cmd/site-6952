(function(root){
'use strict';
function createClient({baseUrl,token,storage,fetchImpl=root.fetch,allowLoopback=false,timeoutMs=10000}){
 const url=new URL(baseUrl);
 if(url.username||url.password||url.search||url.hash||url.pathname!=='/'||!(url.protocol==='https:'||(allowLoopback&&url.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(url.hostname))))throw Error('Endereço de API inválido.');
 if(typeof token!=='string'||token.length<32)throw Error('Token inválido.');
 const base=url.origin,key='orion.sync.v1:'+base;let inFlight=null;
 const clone=v=>JSON.parse(JSON.stringify(v));
 function load(){const raw=storage.getItem(key);if(raw===null)return {version:1,queue:[],receipts:[],status:'idle'};const state=JSON.parse(raw);if(state.version!==1||!Array.isArray(state.queue)||!Array.isArray(state.receipts))throw Error('Fila inválida; preserve os dados para recuperação.');return state;}
 function save(state){const raw=JSON.stringify(state);if(raw.length>2000000)throw Error('Fila excede 2 MB.');storage.setItem(key,raw);}
 function enqueue(method,path,body,version){
  if(!root.crypto?.randomUUID)throw Error('Gerador seguro de identificadores indisponível.');
  const state=load();if(state.queue.length>=500)throw Error('Fila cheia.');
  const item={id:root.crypto.randomUUID(),method,path,body:clone(body)};if(version!==undefined)item.expectedVersion=version;
  state.queue.push(item);state.status='pending';save(state);return item.id;
 }
 function create(tasks){if(!Array.isArray(tasks)||!tasks.length||tasks.length>100)throw Error('Lote inválido.');return enqueue('POST','/v1/tasks',{tasks});}
 function edit(id,changes,version){if(typeof id!=='string'||!id||!Number.isSafeInteger(version)||version<1)throw Error('Tarefa ou versão inválida.');return enqueue('PATCH','/v1/tasks/'+encodeURIComponent(id),changes,version);}
 function status(){const s=load();return {pending:s.queue.length,status:s.status,receipts:clone(s.receipts)};}
 async function flushInternal(){
  let sent=0;
  while(sent<100){
   const state=load(),item=state.queue[0];if(!item)return {sent,pending:0,status:'idle'};
   if(['conflict','unauthorized','rejected'].includes(state.status))return {sent,pending:state.queue.length,status:state.status};
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);let response,result;
   try{
    response=await fetchImpl(base+item.path,{method:item.method,redirect:'error',signal:controller.signal,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json','Idempotency-Key':item.id,...(item.expectedVersion?{'If-Match':String(item.expectedVersion)}:{})},body:JSON.stringify(item.body)});
    result=await response.json();
   }catch{const latest=load();latest.status='pending';save(latest);return {sent,pending:latest.queue.length,status:'pending'};}finally{clearTimeout(timer);}
   const latest=load();if(latest.queue[0]?.id!==item.id)throw Error('A fila foi alterada por outra sessão.');
   if(!response.ok){latest.status=response.status===409?'conflict':[401,403].includes(response.status)?'unauthorized':response.status>=500?'pending':'rejected';save(latest);return {sent,pending:latest.queue.length,status:latest.status};}
   if(result?.saved!==true||(item.method==='POST'?!Array.isArray(result.tasks):!result.task||!Number.isSafeInteger(result.version))){latest.status='pending';save(latest);return {sent,pending:latest.queue.length,status:'pending'};}
   latest.queue.shift();latest.receipts.push({id:item.id,result});latest.receipts=latest.receipts.slice(-100);latest.status=latest.queue.length?'pending':'idle';save(latest);sent++;
  }
  return {sent,...status()};
 }
 function flush(){if(!inFlight)inFlight=flushInternal().finally(()=>{inFlight=null;});return inFlight;}
 function retryAuthorization(){const state=load();if(state.status!=='unauthorized')throw Error('A fila não está bloqueada por autenticação.');state.status='pending';save(state);}
 async function list(){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);try{const r=await fetchImpl(base+'/v1/tasks',{redirect:'error',signal:controller.signal,headers:{Authorization:'Bearer '+token}});if(!r.ok)throw Error('Consulta recusada.');return await r.json();}finally{clearTimeout(timer);}}
 return {create,edit,complete:(id,version)=>edit(id,{done:true},version),flush,status,list,retryAuthorization};
}
const api={createClient};root.OrionSync=api;if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);

(function(root){
'use strict';
function reconcile(data,state,records,bases={}){
 data.backup(state);if(!Array.isArray(records))throw Error('Lista remota inválida.');
 const clone=v=>JSON.parse(JSON.stringify(v)),equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b),next=clone(state),updated=Object.assign(Object.create(null),clone(bases)),conflicts=[],creates=[],patches=[],seen=new Set();
 const normalized=data.cleanTasks(next.tasks),local=new Map(normalized.map((t,i)=>[t.id,{task:t,index:i}]));
 for(const record of records){
  if(!record||!Number.isSafeInteger(record.version)||record.version<1)throw Error('Versão remota inválida.');
  const remote=data.cleanTasks([record.task])[0];if(remote.area!=='loja'||seen.has(remote.id))throw Error('Resposta remota fora do escopo ou duplicada.');seen.add(remote.id);
  const entry=local.get(remote.id),base=Object.hasOwn(bases,remote.id)?bases[remote.id]:null;
  if(entry&&entry.task.area!=='loja'){conflicts.push({id:remote.id,reason:'area'});continue;}
  if(!entry){if(base){conflicts.push({id:remote.id,reason:'local_missing'});continue;}next.tasks.push(remote);updated[remote.id]={task:remote,version:record.version};continue;}
  const current=entry.task;
  if(equal(current,remote)){updated[remote.id]={task:remote,version:record.version};continue;}
  if(!base){conflicts.push({id:remote.id,reason:'untracked'});continue;}
  const prior=data.cleanTasks([base.task])[0];
  if(equal(current,prior)){next.tasks[entry.index]=remote;updated[remote.id]={task:remote,version:record.version};continue;}
  if(equal(remote,prior)){
   const changes={};for(const key of ['title','done','due','repeat','reminderTime','priority'])if(!equal(current[key],remote[key]))changes[key]=current[key];
   if(current.skipped!==remote.skipped||current.createdAt!==remote.createdAt){conflicts.push({id:remote.id,reason:'unsupported_change'});continue;}
   if(Object.keys(changes).length)patches.push({id:remote.id,changes,version:record.version});
   continue;
  }
  conflicts.push({id:remote.id,reason:'both_changed'});
 }
 for(const task of normalized){if(task.area!=='loja'||seen.has(task.id))continue;if(Object.hasOwn(bases,task.id))conflicts.push({id:task.id,reason:'remote_missing'});else creates.push(task);}
 data.backup(next);return {state:next,bases:updated,conflicts,creates,patches};
}
const api={reconcile};root.OrionSyncMerge=api;if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);

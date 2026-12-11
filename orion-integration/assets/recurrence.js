(function(root){
'use strict';
function parts(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;const [y,m,d]=value.split('-').map(Number);if(y<1900||m<1||m>12||d<1||d>new Date(y,m,0).getDate())return null;return {y,m,d};}
function dateString(date){return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;}
function valid(rule){return !!(rule&&['daily','weekly','monthly'].includes(rule.frequency)&&Number.isSafeInteger(rule.interval)&&rule.interval>=1&&rule.interval<=365&&parts(rule.anchor)&&typeof rule.seriesId==='string'&&rule.seriesId&&Number.isSafeInteger(rule.index)&&rule.index>=0);}
function occurrence(rule,index){if(!valid(rule)||!Number.isSafeInteger(index)||index<0)return null;const p=parts(rule.anchor);let date;
 if(rule.frequency==='monthly'){const offset=(p.m-1)+index*rule.interval,y=p.y+Math.floor(offset/12),m=offset%12;date=new Date(y,m,Math.min(p.d,new Date(y,m+1,0).getDate()),12);}
 else date=new Date(p.y,p.m-1,p.d+index*rule.interval*(rule.frequency==='weekly'?7:1),12);
 return date.getFullYear()<=9999?dateString(date):null;
}
function label(rule){if(!valid(rule))return '';const units={daily:['dia','dias'],weekly:['semana','semanas'],monthly:['mês','meses']};return 'A cada '+rule.interval+' '+units[rule.frequency][rule.interval===1?0:1];}
function reconcile(tasks,today,limit=1000){if(!parts(today))throw Error('Data de referência inválida.');const result=tasks.slice(),groups=new Map();let added=0,capped=false;
 for(const t of tasks)if(valid(t.repeat)&&parts(t.due)){const group=groups.get(t.repeat.seriesId);if(!group||t.repeat.index>group.repeat.index)groups.set(t.repeat.seriesId,t);}
 for(let latest of groups.values()){
  while(latest.due<today||latest.done){
   if(added>=limit){capped=true;break;}
   const index=latest.repeat.index+1,due=occurrence(latest.repeat,index);if(!due||due<=latest.due)break;
   const existing=result.find(t=>t.repeat?.seriesId===latest.repeat.seriesId&&t.repeat.index===index);
   if(existing){latest=existing;continue;}
   const next={...latest,id:latest.repeat.seriesId+':'+index,due,done:false,skipped:false,repeat:{...latest.repeat,index},createdAt:new Date().toISOString()};result.push(next);latest=next;added++;
  }
 }
 return {tasks:result,added,capped};
}
function parseSpeech(value){const n=String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();let frequency=null,interval=1;
 const m=n.match(/a cada (\d+) (dias?|semanas?|mes(?:es)?)/);if(m){interval=Number(m[1]);frequency=m[2].startsWith('dia')?'daily':m[2].startsWith('semana')?'weekly':'monthly';}
 else if(/todos os dias|todo dia|diariamente/.test(n))frequency='daily';else if(/toda semana|semanalmente/.test(n))frequency='weekly';else if(/todo mes|mensalmente/.test(n))frequency='monthly';
 return frequency&&interval>=1&&interval<=12?{frequency,interval}:null;
}
const api={valid,occurrence,label,reconcile,parseSpeech};root.OrionRecurrence=api;if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);

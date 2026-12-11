'use strict';
const assert=require('node:assert/strict');require('./assets/finance.js');require('./assets/recurrence.js');const data=require('./assets/data.js'),{reconcile}=require('./assets/sync-merge.js');
const base=data.cleanTasks([{id:'t1',title:'Original',area:'loja',done:false,due:'2026-12-14',priority:'normal'}])[0],personal={...base,id:'personal',area:'pessoal'},state={...data.empty(),tasks:[base,personal]},bases={t1:{task:base,version:1}};let count=0;
function test(name,fn){fn();count++;console.log('PASS '+name);}
test('remote-only change updates local and preserves personal task',()=>{const before=JSON.stringify(state);const r=reconcile(data,state,[{task:{...base,title:'Servidor'},version:2}],bases);assert.equal(r.state.tasks[0].title,'Servidor');assert.deepEqual(r.state.tasks[1],personal);assert.equal(JSON.stringify(state),before);});
test('local-only change creates versioned patch',()=>{const r=reconcile(data,{...state,tasks:[{...base,done:true},personal]},[{task:base,version:1}],bases);assert.deepEqual(r.patches,[{id:'t1',changes:{done:true},version:1}]);});
test('simultaneous edits remain conflict and preserve local',()=>{const r=reconcile(data,{...state,tasks:[{...base,title:'Local'},personal]},[{task:{...base,title:'Remoto'},version:2}],bases);assert.equal(r.conflicts[0].reason,'both_changed');assert.equal(r.state.tasks[0].title,'Local');assert.equal(r.patches.length,0);});
test('untracked mismatch is never overwritten',()=>assert.equal(reconcile(data,state,[{task:{...base,title:'Other'},version:1}]).conflicts[0].reason,'untracked'));
test('new remote task is added and tracked',()=>{const r=reconcile(data,data.empty(),[{task:base,version:1}]);assert.equal(r.state.tasks.length,1);assert.equal(r.bases.t1.version,1);});
test('new local tasks are selected only from loja',()=>{const r=reconcile(data,state,[]);assert.deepEqual(r.creates,[base]);});
test('local deletion preserved as conflict',()=>{const r=reconcile(data,data.empty(),[{task:base,version:1}],bases);assert.equal(r.state.tasks.length,0);assert.equal(r.conflicts[0].reason,'local_missing');});
test('missing remote tracked task not silently recreated',()=>{const r=reconcile(data,state,[],bases);assert.equal(r.creates.length,0);assert.equal(r.conflicts[0].reason,'remote_missing');});
test('remote task cannot replace personal task sharing an id',()=>{const s={...data.empty(),tasks:[{...base,area:'pessoal'}]};const r=reconcile(data,s,[{task:base,version:1}]);assert.equal(r.conflicts[0].reason,'area');assert.equal(r.state.tasks[0].area,'pessoal');});
test('duplicate remote IDs and invalid version rejected',()=>{assert.throws(()=>reconcile(data,state,[{task:base,version:1},{task:base,version:1}]));assert.throws(()=>reconcile(data,state,[{task:base,version:0}]));});
test('acknowledged matching state advances base without further patch',()=>{const completed={...base,done:true},r=reconcile(data,{...state,tasks:[completed,personal]},[{task:completed,version:2}],bases);assert.equal(r.bases.t1.version,2);assert.equal(r.patches.length,0);assert.equal(r.conflicts.length,0);});
test('special string IDs remain own entries',()=>{const t={...base,id:'__proto__'},r=reconcile(data,data.empty(),[{task:t,version:1}]);assert.ok(Object.hasOwn(r.bases,'__proto__'));});
console.log(JSON.stringify({passed:count,deviceTested:false}));

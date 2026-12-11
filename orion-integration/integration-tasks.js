(function(root){
'use strict';
// Local task adapter only. No network, authentication, or device installation.
function createAdapter(data, allowedAreas){
  if(!Array.isArray(allowedAreas)||!allowedAreas.length||allowedAreas.some(a=>!['loja','pessoal','correios'].includes(a)))throw Error('Escopo inválido.');
  const scope=new Set(allowedAreas);
  const fields=new Set(['title','due','priority','reminderTime','repeat']);
  const clone=v=>JSON.parse(JSON.stringify(v));
  function check(task){if(!scope.has(task.area))throw Error('Área fora do escopo.');return task;}
  function validateState(state){data.backup(state);}
  function list(state){validateState(state);return clone(state.tasks.filter(t=>scope.has(t.area)));}
  function createMany(state,input){
    validateState(state);
    const incoming=data.cleanTasks(clone(input));incoming.forEach(check);
    const next=clone(state),byId=new Map(next.tasks.map(t=>[t.id,t]));let created=0,existing=0;
    for(const task of incoming){
      const old=byId.get(task.id);
      if(old){check(old);if(JSON.stringify(data.cleanTasks([old])[0])!==JSON.stringify(task))throw Error('ID existente com conteúdo diferente; use edição explícita.');existing++;}
      else{next.tasks.push(task);byId.set(task.id,task);created++;}
    }
    validateState(next);return {state:next,created,existing};
  }
  function change(state,id,patch){
    validateState(state);const current=state.tasks.find(t=>t.id===id);
    if(!current)throw Error('Tarefa não encontrada.');check(current);
    const next=clone(state),index=next.tasks.findIndex(t=>t.id===id);
    next.tasks[index]=data.cleanTasks([{...next.tasks[index],...clone(patch)}])[0];
    validateState(next);return {state:next,task:clone(next.tasks[index])};
  }
  function edit(state,id,patch){
    if(!patch||typeof patch!=='object'||Array.isArray(patch)||Object.keys(patch).some(k=>!fields.has(k)))throw Error('Campo de edição inválido.');
    if(Object.hasOwn(patch,'priority')&&!['alta','normal'].includes(patch.priority))throw Error('Prioridade inválida.');
    return change(state,id,patch);
  }
  function complete(state,id){return change(state,id,{done:true});}
  function fromFixture(fixture){
    if(fixture.schema!=='orion.integration.fixture.v1')throw Error('Plano de teste não reconhecido.');
    const tasks=fixture.tasks.map(t=>{
      if(t.category!=='Rafa Laser'||t.status!=='pendente'||!['alta','média'].includes(t.priority))throw Error('Tarefa do plano inválida.');
      return {id:t.external_id,title:t.title,area:'loja',done:false,due:t.due_date,repeat:null,reminderTime:'',priority:t.priority==='alta'?'alta':'normal',skipped:false,createdAt:''};
    });
    return data.cleanTasks(tasks).map(check);
  }
  return {list,createMany,edit,complete,fromFixture};
}
const api={createAdapter};root.OrionIntegrationTasks=api;if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);

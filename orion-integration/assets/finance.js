(function(root){'use strict';
const LIMIT=100000000000,AREAS=['pessoal','loja'];
const fail=s=>{throw Error(s);};
const str=(s,n=120)=>typeof s==='string'&&s.trim()&&s.length<=n?s.trim():fail('Preencha os textos financeiros corretamente.');
const money=(n,signed=false)=>Number.isSafeInteger(n)&&n>=(signed?-LIMIT:0)&&n<=LIMIT?n:fail('Valor financeiro inválido.');
function date(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const [y,m,d]=s.split('-').map(Number);return y>=1900&&y<=9999&&m>0&&m<13&&d>0&&d<=new Date(y,m,0).getDate();}
function month(s){return typeof s==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(s)&&Number(s.slice(0,4))>=1900;}
function cents(value,signed=false){const s=String(value).trim().replace(',','.');if(!(signed?/^-?\d+(\.\d{1,2})?$/:/^\d+(\.\d{1,2})?$/).test(s))fail('Use um valor como 125,50, sem separador de milhar.');const negative=s.startsWith('-'),[a,b='']=s.replace('-','').split('.');return money((negative?-1:1)*(Number(a)*100+Number(b.padEnd(2,'0'))),signed);}
function empty(){return {accounts:[],entries:[],plans:[]};}
function clean(raw){
 if(raw==null)return empty();if(!raw||!Array.isArray(raw.accounts)||!Array.isArray(raw.entries)||!Array.isArray(raw.plans)||raw.accounts.length>100||raw.entries.length>10000||raw.plans.length>1200)fail('Dados financeiros inválidos ou limite excedido.');
 const seen=new Set(),accounts=raw.accounts.map(a=>{const id=str(a.id,160);if(seen.has(id)||!AREAS.includes(a.area)||!date(a.openingDate))fail('Conta financeira inválida ou repetida.');seen.add(id);return {id,name:str(a.name,80),area:a.area,opening:money(a.opening,true),openingDate:a.openingDate};});
 const map=new Map(accounts.map(a=>[a.id,a]));seen.clear();
 const entries=raw.entries.map(e=>{const id=str(e.id,160),account=map.get(e.accountId);if(seen.has(id)||!account||!['income','expense','transfer'].includes(e.type)||!month(e.month)||!date(e.due)||!['paid','pending'].includes(e.status)||!Number.isSafeInteger(e.amount)||e.amount<=0||e.amount>LIMIT||typeof e.voided!=='boolean')fail('Lançamento financeiro inválido.');seen.add(id);
 if(e.status==='paid'&&(!date(e.paidOn)||e.paidOn<account.openingDate)||e.status==='pending'&&e.paidOn!=='')fail('A data de pagamento deve ser válida e não anterior ao saldo inicial.');
 let toAccountId='',classification=e.classification;
 if(e.type==='transfer'){const target=map.get(e.toAccountId);if(!target||target.id===account.id||e.status!=='paid'||e.paidOn<target.openingDate)fail('Transferência deve ser paga entre duas contas diferentes, após seus saldos iniciais.');toAccountId=target.id;classification='transfer';}
 else if(!(e.type==='income'?['sale','other','financing']:['fixed','variable','investment','debt','other']).includes(classification))fail('Classifique o lançamento.');
 return {id,accountId:account.id,toAccountId,type:e.type,classification,description:str(e.description,180),category:str(e.category,60),amount:money(e.amount),month:e.month,due:e.due,status:e.status,paidOn:e.paidOn,voided:e.voided};});
 seen.clear();const plans=raw.plans.map(p=>{if(!AREAS.includes(p.area)||!month(p.month))fail('Meta inválida.');const id=p.area+':'+p.month;if(seen.has(id))fail('Meta mensal repetida.');seen.add(id);const marginBps=p.marginBps==null?null:p.marginBps;if(marginBps!==null&&(!Number.isSafeInteger(marginBps)||marginBps<1||marginBps>10000))fail('A margem deve ficar acima de 0% e até 100%.');return {area:p.area,month:p.month,incomeTarget:money(p.incomeTarget),profitTarget:money(p.profitTarget),fixedPlan:money(p.fixedPlan),marginBps};});
 return {accounts,entries,plans};
}
function endOfMonth(m){if(!month(m))fail('Mês inválido.');const [y,n]=m.split('-').map(Number);return m+'-'+new Date(y,n,0).getDate();}
function plan(f,m,area){return f.plans.find(p=>p.month===m&&p.area===area)||{area,month:m,incomeTarget:0,profitTarget:0,fixedPlan:0,marginBps:null};}
function summary(f,m,scope,today){
 if(!month(m)||!date(today)||!['pessoal','loja','all'].includes(scope))fail('Filtro financeiro inválido.');
 const end=endOfMonth(m),asOf=today<end?today:end,accounts=f.accounts.filter(a=>scope==='all'||a.area===scope),ids=new Set(accounts.map(a=>a.id)),active=f.entries.filter(e=>!e.voided),start=m+'-01';
 const balances=accounts.map(a=>{if(a.openingDate>asOf)return {...a,balance:null};let balance=a.opening;for(const e of active)if(e.status==='paid'&&e.paidOn<=asOf){if(e.accountId===a.id)balance+=e.type==='income'?e.amount:-e.amount;if(e.type==='transfer'&&e.toAccountId===a.id)balance+=e.amount;}return {...a,balance};});
 let income=0,expense=0,payable=0,receivable=0,overdue=0,transferIn=0,transferOut=0,referenceIncome=0,referenceExpense=0;const categories=new Map(),due=[];
 for(const e of active){const from=ids.has(e.accountId),to=ids.has(e.toAccountId);if(e.type==='transfer'){if(e.paidOn>=start&&e.paidOn<=asOf){if(from&&!to)transferOut+=e.amount;if(to&&!from)transferIn+=e.amount;}continue;}if(!from)continue;
 if(e.month===m){if(e.type==='income'){if(e.classification!=='financing')referenceIncome+=e.amount;}else referenceExpense+=e.amount;}
 if(e.status==='paid'&&e.paidOn>=start&&e.paidOn<=asOf){if(e.type==='income')income+=e.amount;else{expense+=e.amount;categories.set(e.category,(categories.get(e.category)||0)+e.amount);}}
 if((e.status==='pending'||e.paidOn>asOf)&&e.due<=end){if(e.type==='income')receivable+=e.amount;else payable+=e.amount;if(e.type==='expense'&&e.due<asOf)overdue+=e.amount;due.push(e);}
 }
 const balance=balances.reduce((n,a)=>n+(a.balance??0),0),target=f.plans.filter(p=>p.month===m&&(scope==='all'||p.area===scope)).reduce((n,p)=>n+p.incomeTarget,0);
 return {asOf,balances,balance,income,expense,net:income-expense,transferIn,transferOut,payable,receivable,overdue,projected:balance+receivable-payable,referenceIncome,referenceExpense,target,gap:Math.max(0,target-referenceIncome),categories:[...categories].sort((a,b)=>b[1]-a[1]),due:due.sort((a,b)=>a.due.localeCompare(b.due))};
}
function business(f,m){const ids=new Set(f.accounts.filter(a=>a.area==='loja').map(a=>a.id)),entries=f.entries.filter(e=>!e.voided&&ids.has(e.accountId)&&e.month===m&&e.type!=='transfer');let sales=0,fixed=0,variable=0,excluded=0;for(const e of entries){if(e.type==='income'&&e.classification==='sale')sales+=e.amount;else if(e.type==='expense'&&e.classification==='fixed')fixed+=e.amount;else if(e.type==='expense'&&e.classification==='variable')variable+=e.amount;else excluded+=e.amount;}
 const p=plan(f,m,'loja'),fixedBase=Math.max(fixed,p.fixedPlan),breakEven=p.marginBps===null?null:Math.ceil(fixedBase*10000/p.marginBps),profitRevenue=p.marginBps===null?null:Math.ceil((fixedBase+p.profitTarget)*10000/p.marginBps);
 return {sales,fixed,variable,contribution:sales-variable,result:sales-fixed-variable,excluded,fixedBase,marginBps:p.marginBps,breakEven,profitRevenue,profitTarget:p.profitTarget,gap:breakEven===null?null:Math.max(0,breakEven-sales),profitGap:profitRevenue===null?null:Math.max(0,profitRevenue-sales),estimated:p.marginBps===null?null:Math.round(sales*p.marginBps/10000)-fixedBase};
}
const api={empty,clean,cents,date,month,endOfMonth,plan,summary,business};root.OrionFinance=api;if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);

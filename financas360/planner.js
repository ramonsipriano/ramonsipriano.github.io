import {today,addDays,addMonths,metrics,available,remaining,reserveFor,debtBalance,spending} from './core.js?v=111';
const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0);
export function allocationPlan(s,month=today().slice(0,7)){
 const m=metrics(s,month),rate=s.rate,needPct=Math.min(50,100-rate),wantPct=100-needPct-rate,ev=s.events.filter(e=>e.date.startsWith(month));const expenseKinds=['expense','debtpay'];
 const value=e=> expenseKinds.includes(e.kind)?e.amount:e.kind==='reverse'&&expenseKinds.includes(s.events.find(x=>x.id===e.original)?.kind)?-e.amount:0;
 // Mandatory payments on existing debt count with essential obligations, not a leisure budget.
 const essential=sum(ev,e=>e.essential||e.kind==='debtpay'||e.kind==='reverse'&&s.events.find(x=>x.id===e.original)?.kind==='debtpay'?value(e):0);
 const discretionary=m.expenses-essential;
 const reserved=sum(ev,e=>e.kind==='income'||e.kind==='reverse'&&s.events.find(x=>x.id===e.original)?.kind==='income'?e.reserve:0);
 const base=Math.max(0,m.revenue),target=(p)=>Math.floor(base*p/100);
 return {base,rate,needPct,wantPct,essential,discretionary,reserved,needTarget:target(needPct),wantTarget:target(wantPct),reserveTarget:base-target(needPct)-target(wantPct)}
}
export function dailyLimit(s,asOf=today(),end=addDays(addMonths(asOf.slice(0,7)+'-01',1),-1),includeDebt=false){
 if(end<asOf)throw Error('Prazo anterior a hoje.');const bills=s.bills.filter(b=>b.type!=='income'&&b.due<=end&&remaining(s,b)>0),commitments=sum(bills,b=>remaining(s,b));const separate=includeDebt?sum(s.debts.filter(d=>debtBalance(s,d.id)>0&&d.due<=end),d=>d.installment):0;
 const days=Math.floor((Date.parse(end)-Date.parse(asOf))/86400000)+1,held=commitments+separate,cash=available(s),spendable=Math.max(0,cash-held);
 return {asOf,end,days,commitments,separate,available:cash,held,spendable,daily:Math.floor(spendable/days),shortfall:Math.max(0,held-cash)}
}
export function riskCalendar(s,asOf=today(),days=30,includeDebt=false){
 if(!Number.isInteger(days)||days<1||days>1826)throw Error('Horizonte inválido.');
 const end=addDays(asOf,days-1),byDay=new Map();let balance=available(s),withoutExpected=balance;
 const push=(day,value,label)=>{day=day<asOf?asOf:day;if(day>end)return;if(!byDay.has(day))byDay.set(day,[]);byDay.get(day).push({value,label})};
 for(const b of s.bills){const v=remaining(s,b);if(!v)continue;push(b.due,b.type==='income'?v-reserveFor(v,s.rate):-v,b.title+(b.due<asOf?' (atrasado)':''))}
 if(includeDebt)for(const d of s.debts.filter(d=>debtBalance(s,d.id)>0&&d.installment>0))push(d.due,-d.installment,'Dívida estimada: '+d.name);
 const out=[];for(let i=0;i<days;i++){const date=addDays(asOf,i),mov=byDay.get(date)||[],expenses=sum(mov.filter(x=>x.value<0),x=>x.value),incomes=sum(mov.filter(x=>x.value>0),x=>x.value),low=balance+expenses;balance=low+incomes;withoutExpected+=expenses;out.push({date,balance,low,withoutExpected,incomes,expenses,risk:low<0||balance<0,conservativeRisk:withoutExpected<0,labels:mov.map(m=>m.label)})}return {start:asOf,end,rows:out,firstRisk:out.find(d=>d.risk)||null,firstConservative:out.find(d=>d.conservativeRisk)||null}
}

// Finanças360: all posted amounts and reserve allocations are integer centavos.
export const VERSION=1, TERMS='2026-12-24-v1.1.1', LEGACY_TERMS='2026-12-24-v1', MAX=100000000000, CATEGORIES=['Salário','Uber','99','Vendas','Serviços','Rendimentos','Aluguel','Condomínio','Energia','Água','Internet','Telefonia','Pensão','Combustível','Manutenção','Alimentação','Faculdade','Cursos','Saúde','Lazer','Seguro','Impostos','Outros'];
export const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
export const uid=()=>crypto.randomUUID?.()??Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
export const brl=c=>(c/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
export function cents(value,{zero=false}={}){const s=String(value).trim().replace(',','.');if(!/^\d{1,10}(?:\.\d{1,2})?$/.test(s))throw Error('Informe um valor em reais com até dois centavos (ex.: 12,50).');const [a,b='']=s.split('.');return amt(Number(a)*100+Number((b+'00').slice(0,2)),zero)}
function amt(n,zero=false){if(!Number.isSafeInteger(n)||n<(zero?0:1)||n>MAX)throw Error('Valor monetário inválido.');return n}
function txt(s,max=120){if(typeof s!=='string'||!s.trim()||s.length>max)throw Error('Preencha um texto válido.');return s.trim()}
function opt(s,max=300){if(typeof s!=='string'||s.length>max)throw Error('Texto inválido.');return s.trim()}
function date(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s)throw Error('Data inválida.');return s}
function id(s){if(typeof s!=='string'||!/^[A-Za-z0-9_.:-]{1,100}$/.test(s))throw Error('Identificador inválido.');return s}
function int(n,min,max){if(!Number.isInteger(n)||n<min||n>max)throw Error('Quantidade inválida.');return n}
function rate(n){if(!Number.isFinite(n)||n<0||n>100)throw Error('Taxa inválida.');return n}
const need=(list,k)=>{const x=list.find(e=>e.id===k);if(!x)throw Error('Registro não encontrado.');return x};
const sum=(list,f=x=>x)=>list.reduce((a,x)=>a+f(x),0);
export function addDays(d,n){const x=new Date(date(d)+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)}
export function addMonths(d,n){const x=new Date(date(d)+'T12:00:00Z'),day=x.getUTCDate();x.setUTCDate(1);x.setUTCMonth(x.getUTCMonth()+n);const last=new Date(Date.UTC(x.getUTCFullYear(),x.getUTCMonth()+1,0)).getUTCDate();x.setUTCDate(Math.min(day,last));return x.toISOString().slice(0,10)}
export const reserveFor=(c,p=20)=>Math.floor((amt(c,true)*int(p,0,100)+50)/100);
export const blank=()=>({schema:VERSION,log:[],consent:null,rate:20,accounts:[{id:'carteira',name:'Carteira',type:'Dinheiro',opening:0}],bills:[],events:[],cards:[],debts:[],goals:[],budgets:[],assets:[],categories:[...CATEGORIES],settings:{alertDays:7},audits:[],imports:[],closures:[]});
const moved=(s,k)=>sum(s.events,e=>e.account===k?e.cash:0)+sum(s.events,e=>e.dest===k?e.amount:0);
export const balance=(s,k)=>need(s.accounts,k).opening+moved(s,k);
export const totalCash=s=>sum(s.accounts,a=>balance(s,a.id));
export const saved=s=>sum(s.events,e=>e.reserve);
export const available=s=>totalCash(s)-Math.max(0,saved(s));
export function paid(s,b){return sum(s.events,e=>e.bill===b.id?(e.kind==='reverse'?-e.amount:e.amount):0)}
export const remaining=(s,b)=>b.cancelled?0:b.amount-paid(s,b);
export function status(s,b,asOf=today()){if(b.cancelled)return 'Cancelado';const p=paid(s,b),r=remaining(s,b);if(!r)return b.type==='income'?'Recebido':'Pago';if(p)return b.due<asOf?'Parcial • vencido':'Parcial';return b.due<asOf?'Vencido':'Pendente'}
const allocated=s=>sum(s.goals,g=>g.amount);
export const cardUsed=(s,k)=>sum(s.bills.filter(b=>b.card===k),b=>remaining(s,b));
export const debtBalance=(s,k)=>need(s.debts,k).principal-sum(s.events,e=>e.debt===k?(e.kind==='reverse'?-e.principal:e.principal||0):0);
function checkAggregate(s){for(const x of [...s.accounts.map(a=>balance(s,a.id)),totalCash(s),saved(s),available(s)])if(!Number.isSafeInteger(x)||Math.abs(x)>MAX)throw Error('Limite agregado financeiro excedido.');if(allocated(s)>Math.max(0,saved(s)))throw Error('A poupança alocada não pode exceder a reserva; libere valores dos objetivos primeiro.')}
function newBill(s,cmd,b,index=0){
 const type=b.type;if(!['income','expense','card'].includes(type))throw Error('Tipo inválido.');
 const k=id(index?cmd.id+':'+index:cmd.id);if(s.bills.some(x=>x.id===k))throw Error('Duplicidade de conta.');
 const entry={id:k,type,title:txt(b.title),category:txt(b.category,60),amount:amt(b.amount),due:date(b.due),note:opt(b.note||''),party:opt(b.party||'',120),essential:!!b.essential,priority:['Alta','Normal','Baixa'].includes(b.priority)?b.priority:'Normal',series:b.series||null,card:b.card||null,cancelled:false};
 if(!s.categories.includes(entry.category))s.categories.push(entry.category);if(entry.card)need(s.cards,entry.card);s.bills.push(entry)
}
function event(s,cmd,x){id(cmd.id);if(s.events.some(e=>e.id===cmd.id))throw Error('Identificador de lançamento duplicado.');s.events.push({id:cmd.id,date:date(x.date),kind:x.kind,description:txt(x.description),category:opt(x.category||'Outros',60),account:x.account||null,dest:x.dest||null,amount:amt(x.amount),cash:x.cash||0,reserve:x.reserve||0,bill:x.bill||null,debt:x.debt||null,principal:x.principal||0,original:x.original||null,rate:x.rate??null,essential:!!x.essential});}
const requireAccount=(s,k)=>need(s.accounts,id(k));
export function apply(s,cmd,internal=false){
 if(!cmd||typeof cmd!=='object')throw Error('Operação inválida.');id(cmd.id);date(cmd.date);if(cmd.date>today())throw Error('Movimento efetivo não pode estar no futuro.');const old=internal?null:s.log.find(x=>x.id===cmd.id);
 if(old){if(JSON.stringify(old)!==JSON.stringify(cmd))throw Error('Identificador já usado.');return s}
 if(s.log.length>=5000)throw Error("Limite de 5.000 operações. Exporte o backup antes de iniciar um novo histórico.");const n=internal?s:structuredClone(s),a=cmd.data??{};if(!['consent','revokeConsent'].includes(cmd.type)&&!(n.consent?.version===TERMS||(internal&&n.consent?.version===LEGACY_TERMS)))throw Error('Aceite os termos antes de registrar dados.');
 switch(cmd.type){
 case 'importBatch':{
   if(!Array.isArray(a.rows)||a.rows.length<1||a.rows.length>500||!['OFX','CSV','PDF','Motorista360'].includes(a.format)||a.confirm!==true)throw Error('Confirme um lote válido de 1 a 500 movimentos.');
   if(n.imports.length+a.rows.length>5000)throw Error('Limite de 5.000 movimentos importados. Guarde o backup antes de abrir novo histórico.');requireAccount(n,a.account);const localKeys=new Set();for(let j=0;j<a.rows.length;j++){
     const r=a.rows[j],prefix=cmd.id+':'+j;if(!r||typeof r.key!=='string'||!/^([a-f0-9]{64})$/.test(r.key)||localKeys.has(r.key)||n.imports.some(i=>i.key===r.key))throw Error('Movimento já importado ou chave inválida. Nenhum item foi gravado.');localKeys.add(r.key);
     const when=date(r.date);if(when>today())throw Error('Data futura em lançamento efetivo.');if(!Number.isSafeInteger(r.amount))throw Error('Valor importado inválido.');const v=amt(Math.abs(r.amount)),positive=r.amount>0,description=txt(r.description),category=txt(r.category||'Outros',60);
     let sub=null;const categoryDefault=category;
     if(r.action==='already'){// Explicit acknowledgement of a previously posted matching transaction.
       const orig=need(n.events,r.link);const matches=orig.date===when&&((orig.account===a.account&&orig.cash===r.amount)||(orig.kind==='transfer'&&orig.dest===a.account&&orig.amount===r.amount));if(!matches)throw Error('Lançamento conciliado precisa ter conta, data e valor iguais.');
     }else if(a.format==='Motorista360'){
       if(r.action!=='income'||!positive)throw Error('Informe somente retirada pessoal efetivamente recebida.');sub={type:'direct',data:{kind:'income',amount:v,account:a.account,title:description,category:'Uber/99 — retirada pessoal'}};
     }else if(r.action==='income'||r.action==='expense'){
       if(positive!==(r.action==='income'))throw Error('Classificação incompatível com crédito/débito.');sub={type:'direct',data:{kind:r.action,amount:v,account:a.account,title:description,category:categoryDefault,essential:!!r.essential}};
     }else if(r.action==='settle'){
       const b=need(n.bills,r.link);if(positive!==(b.type==='income'))throw Error('Conta prevista não corresponde ao sinal do extrato.');sub={type:'settle',data:{bill:b.id,amount:v,account:a.account}};
     }else if(r.action==='transfer'){
       requireAccount(n,r.link);if(r.link===a.account)throw Error('Escolha outra conta própria.');sub={type:'transfer',data:{account:positive?r.link:a.account,dest:positive?a.account:r.link,amount:v}};
     }else if(r.action==='reverse'){
       const orig=need(n.events,r.link);if(orig.account!==a.account||positive===(orig.cash>0))throw Error('Estorno deve inverter o sinal de lançamento na mesma conta.');sub={type:'reverse',data:{original:orig.id,amount:v}};
     }else if(r.action==='loan'){
       if(!positive)throw Error('Empréstimo recebido deve ser crédito.');sub={type:'debt',data:{name:description,principal:v,interest:rate(r.interest??0),installment:amt(r.installment??0,true),due:date(r.due||when),loan:true,account:a.account}};
     }else throw Error('Classifique cada movimento selecionado antes de importar.');
     if(sub){apply(n,{id:prefix,date:when,type:sub.type,data:sub.data},true);n.log.pop();n.audits.pop();}
     n.imports.push({key:r.key,account:a.account,date:when,amount:r.amount,format:a.format,action:r.action,event:sub?prefix:r.link});
   }break;
 }
 case 'consent':if(a.terms!==true||a.privacy!==true||(a.version!==TERMS&&!(internal&&a.version===LEGACY_TERMS)))throw Error('Aceites obrigatórios.');n.consent={version:a.version,date:cmd.date,...(a.acceptedAt?{acceptedAt:txt(a.acceptedAt,40)}:{})};break;
 case 'revokeConsent':if(a.confirm!==true||!n.consent)throw Error('Confirme a retirada do aceite.');n.consent=null;break;
 case 'account':n.accounts.push({id:cmd.id,name:txt(a.name),type:txt(a.accountType,60),opening:amt(a.opening,true)});break;
 case 'bill':{const count=int(a.count??1,1,120),period=a.period||'monthly';if(!['daily','weekly','fortnight','monthly','bimonthly','quarterly','halfyear','yearly','custom'].includes(period))throw Error('Recorrência inválida.');
 for(let i=0;i<count;i++){const days={daily:1,weekly:7,fortnight:15,custom:int(a.days??30,1,3650)}[period],months={monthly:1,bimonthly:2,quarterly:3,halfyear:6,yearly:12}[period];newBill(n,cmd,{...a,due:days?addDays(a.due,i*days):addMonths(a.due,i*months),series:count>1?cmd.id:null},i)}break}
 case 'editBill':{const b=need(n.bills,a.bill);if(b.cancelled||b.card)throw Error('Conta cancelada/cartão não editável.');const total=amt(a.amount);if(total<paid(n,b))throw Error('Total abaixo do valor já liquidado.');b.title=txt(a.title);b.amount=total;b.due=date(a.due);b.category=txt(a.category,60);b.note=opt(a.note||'');b.essential=!!a.essential;if(!n.categories.includes(b.category))n.categories.push(b.category);if(a.future&&b.series){for(const x of n.bills.filter(x=>x.id!==b.id&&x.series===b.series&&x.due>b.due&&!x.cancelled&&paid(n,x)===0)){x.title=b.title;x.amount=b.amount;x.category=b.category;x.note=b.note;x.essential=b.essential;}}break}
 case 'cancelBill':{const b=need(n.bills,a.bill);if(paid(n,b)>0||b.cancelled)throw Error('Estorne liquidações antes de cancelar.');b.cancelled=true;break}
 case 'settle':{const b=need(n.bills,a.bill);requireAccount(n,a.account);const v=amt(a.amount);if(b.cancelled||v>remaining(n,b))throw Error('Pagamento ou recebimento excede o saldo pendente.');const income=b.type==='income';event(n,cmd,{kind:income?'income':'expense',date:cmd.date,description:b.title,category:b.category,account:a.account,amount:v,cash:income?v:-v,reserve:income?reserveFor(v,n.rate):0,rate:income?n.rate:null,bill:b.id,essential:b.essential});break}
 case 'settleCard':{const card=need(n.cards,a.card);requireAccount(n,a.account);if(!/^\d{4}-\d{2}$/.test(a.month))throw Error('Fatura inválida.');const bills=n.bills.filter(b=>b.card===card.id&&b.due.startsWith(a.month)&&remaining(n,b)>0).sort((x,y)=>x.due.localeCompare(y.due)||x.id.localeCompare(y.id));let left=amt(a.amount);if(left>sum(bills,b=>remaining(n,b)))throw Error('Pagamento excede saldo da fatura.');for(let i=0;i<bills.length&&left>0;i++){const b=bills[i],v=Math.min(left,remaining(n,b));event(n,{id:cmd.id+':'+i},{kind:'expense',date:cmd.date,description:b.title,category:b.category,account:a.account,amount:v,cash:-v,bill:b.id});left-=v}break}
 case 'direct':{requireAccount(n,a.account);const v=amt(a.amount),income=a.kind==='income';if(!income&&a.kind!=='expense')throw Error('Tipo de lançamento inválido.');const category=txt(a.category,60);if(!n.categories.includes(category))n.categories.push(category);event(n,cmd,{kind:a.kind,date:cmd.date,description:txt(a.title),category,account:a.account,amount:v,cash:income?v:-v,reserve:income?reserveFor(v,n.rate):0,rate:income?n.rate:null,essential:!!a.essential});break}
 case 'transfer':{requireAccount(n,a.account);requireAccount(n,a.dest);if(a.account===a.dest)throw Error('Selecione contas diferentes.');const v=amt(a.amount);if(v>balance(n,a.account))throw Error('Saldo da conta de origem insuficiente.');event(n,cmd,{kind:'transfer',date:cmd.date,description:'Transferência interna',account:a.account,dest:a.dest,amount:v,cash:-v});break}
 case 'reverse':{const orig=need(n.events,a.original);if(!['income','expense','debtpay'].includes(orig.kind))throw Error('Esse movimento não pode ser estornado aqui.');const prior=n.events.filter(e=>e.original===orig.id),done=sum(prior,e=>e.amount),v=amt(a.amount);if(v>orig.amount-done)throw Error('Estorno excede o valor original.');
   const prop=(total,part)=>Number((BigInt(total)*BigInt(part)*2n+BigInt(orig.amount))/(2n*BigInt(orig.amount)));const before=prop(orig.reserve,done),after=prop(orig.reserve,done+v);const principal=prop(orig.principal,done+v)-prop(orig.principal,done);
   event(n,cmd,{kind:'reverse',date:cmd.date,description:'Estorno: '+orig.description.slice(0,110),category:orig.category,account:orig.account,amount:v,cash:orig.cash>0?-v:v,reserve:-(after-before),bill:orig.bill,original:orig.id,debt:orig.debt,principal,essential:orig.essential});break}
 case 'reconcile':{requireAccount(n,a.account);const v=amt(a.value,true),delta=v-balance(n,a.account);if(delta===0)throw Error('O saldo já coincide.');event(n,cmd,{kind:'reconcile',date:cmd.date,description:'Conciliação de saldo existente',account:a.account,amount:Math.abs(delta),cash:delta});break}
 case 'save':{const v=amt(a.amount);if(v>available(n))throw Error('Saldo livre insuficiente.');event(n,cmd,{kind:'save',date:cmd.date,description:'Reserva manual',amount:v,reserve:v});break}
 case 'withdraw':{const v=amt(a.amount);if(v>saved(n)-allocated(n))throw Error('Retirada maior que reserva não alocada.');event(n,cmd,{kind:'withdraw',date:cmd.date,description:'Retirada da reserva',amount:v,reserve:-v});break}
 case 'goal':n.goals.push({id:cmd.id,name:txt(a.name),target:amt(a.target),due:date(a.due),priority:['Alta','Normal','Baixa'].includes(a.priority)?a.priority:'Normal',amount:0});break;
 case 'allocate':{const g=need(n.goals,a.goal),v=amt(a.amount);if(a.mode==='release'){if(v>g.amount)throw Error('Valor maior que a meta acumulada.');g.amount-=v}else{if(v>saved(n)-allocated(n))throw Error('Reserva não alocada insuficiente.');g.amount+=v}break}
 case 'budget':{const category=txt(a.category,60),amount=amt(a.amount);if(!n.categories.includes(category))n.categories.push(category);n.budgets=n.budgets.filter(x=>x.category!==category);n.budgets.push({category,amount});break}
 case 'card':n.cards.push({id:cmd.id,name:txt(a.name),limit:amt(a.limit),closing:int(a.closing,1,28),dueDay:int(a.dueDay,1,28)});break;
 case 'cardPurchase':{const c=need(n.cards,a.card),v=amt(a.amount),count=int(a.count,1,60);if(v>c.limit-cardUsed(n,c.id))throw Error('Limite do cartão insuficiente.');if(v<count)throw Error('Parcelas abaixo de um centavo.');let base=Math.floor(v/count),extra=v%count;for(let i=0;i<count;i++)newBill(n,cmd,{type:'card',title:txt(a.title,100)+' ('+(i+1)+'/'+count+')',category:a.category,amount:base+(i<extra?1:0),due:addMonths(date(a.firstDue),i),card:c.id},i);break}
 case 'debt':{const principal=amt(a.principal),d={id:cmd.id,name:txt(a.name),principal,interest:rate(a.interest),installment:amt(a.installment,true),due:date(a.due)};n.debts.push(d);if(a.loan){requireAccount(n,a.account);event(n,cmd,{kind:'loan',date:cmd.date,description:'Empréstimo: '+d.name.slice(0,100),amount:principal,account:a.account,cash:principal,debt:d.id});}break}
 case 'debtPay':{if(!n.categories.includes('Dívidas'))n.categories.push('Dívidas');const d=need(n.debts,a.debt);requireAccount(n,a.account);const p=amt(a.principal,true),interest=amt(a.interest,true),v=amt(p+interest);if(p>debtBalance(n,d.id))throw Error('Amortização superior ao saldo devedor.');event(n,cmd,{kind:'debtpay',date:cmd.date,description:'Pagamento: '+d.name.slice(0,100),category:'Dívidas',account:a.account,amount:v,cash:-v,principal:p,debt:d.id});break}
 case 'asset':n.assets.push({id:cmd.id,name:txt(a.name),value:amt(a.value,true),type:txt(a.assetType,60)});break;
 case 'updateAsset':need(n.assets,a.asset).value=amt(a.value,true);break;
 case 'rate':if(a.confirm!==true)throw Error('Confirmação obrigatória.');n.rate=int(a.rate,0,100);break;
 case 'closeMonth':{
   if(a.confirm!==true)throw Error('Confirme o fechamento do mês.');
   const m=monthSummary(n,a.month);
   if(m.end>cmd.date)throw Error('O mês ainda não terminou.');
   if(activeClosure(n,a.month))throw Error('Reabra o fechamento existente antes de criar outra versão.');
   if(a.expected!==JSON.stringify(m))throw Error('O resumo mudou. Confira os valores novamente antes de fechar.');
   n.closures.push({id:cmd.id,month:a.month,date:cmd.date,version:n.closures.filter(x=>x.month===a.month).length+1,notes:opt(a.notes||''),summary:m,wealthAtRegistration:{net:metrics(n).net,assets:metrics(n).assets,debts:metrics(n).debts,cards:metrics(n).cards},reopened:null});break;
 }
 case 'reopenMonth':{
   if(a.confirm!==true)throw Error('Confirme a reabertura.');
   const c=activeClosure(n,a.month);if(!c||c.id!==a.closure)throw Error('Fechamento não encontrado ou já reaberto.');
   c.reopened={date:cmd.date,id:cmd.id,notes:opt(a.notes||'')};break;
 }
 case 'alerts':n.settings.alertDays=int(a.days,1,15);if(![1,3,5,7,15].includes(a.days))throw Error('Antecedência inválida.');break;
 default:throw Error('Operação desconhecida.');
 }
 checkAggregate(n);n.log.push(structuredClone(cmd));if(!internal&&new TextEncoder().encode(JSON.stringify(n.log)).length>4500000)throw Error('Limite de armazenamento seguro para backup alcançado. Nenhuma operação foi gravada.');n.audits.push({id:cmd.id,date:cmd.date,action:cmd.type});return n
}
export function replay(log){if(!Array.isArray(log)||log.length>5000)throw Error('Histórico de operações inválido ou acima do limite.');let s=blank();const seen=new Set();for(const c of log){if(seen.has(c?.id))throw Error('Operações duplicadas no backup.');seen.add(c?.id);s=apply(s,c,true)}return s}
export function metrics(s,month=today().slice(0,7),asOf=today()){
 const period=s.events.filter(e=>e.date.slice(0,7)===month),byOriginal=e=>s.events.find(o=>o.id===e.original);
 const revenue=sum(period,e=>e.kind==='income'?e.amount:e.kind==='reverse'&&byOriginal(e)?.kind==='income'?-e.amount:0);
 const expenses=sum(period,e=>['expense','debtpay'].includes(e.kind)?e.amount:e.kind==='reverse'&&['expense','debtpay'].includes(byOriginal(e)?.kind)?-e.amount:0);
 const pending=s.bills.filter(b=>!b.cancelled&&b.due.slice(0,7)===month),futureIn=sum(pending.filter(b=>b.type==='income'),b=>remaining(s,b)),futureOut=sum(pending.filter(b=>b.type!=='income'),b=>remaining(s,b));
 const debts=sum(s.debts,d=>debtBalance(s,d.id)),cards=sum(s.cards,c=>cardUsed(s,c.id)),assets=sum(s.assets,a=>a.value);return {cash:totalCash(s),available:available(s),saved:saved(s),allocated:allocated(s),revenue,expenses,futureIn,futureOut,overdue:sum(s.bills.filter(b=>b.type!=='income'&&b.due<asOf),b=>remaining(s,b)),debts,cards,assets,net:totalCash(s)+assets-debts-cards,projected:available(s)+futureIn-sum(pending.filter(b=>b.type==='income'),b=>reserveFor(remaining(s,b),s.rate))-futureOut,commit:revenue>0?expenses/revenue*100:null}}
export function projection(s,end,asOf=today()){
 date(end);let x=available(s);const out=[{date:asOf,value:x,label:'Saldo disponível de hoje'}];const dues=s.bills.filter(b=>remaining(s,b)>0&&b.due<=end).sort((a,b)=>a.due.localeCompare(b.due)||a.id.localeCompare(b.id));
 for(const b of dues){const v=remaining(s,b);x+=b.type==='income'?v-reserveFor(v,s.rate):-v;out.push({date:b.due<asOf?asOf:b.due,value:x,label:b.title+(b.due<asOf?' (vencido)':'')})}return out}
export function spending(s,category,month=today().slice(0,7)){return sum(s.events.filter(e=>e.category===category&&e.date.startsWith(month)),e=>['expense','debtpay'].includes(e.kind)?e.amount:e.kind==='reverse'&&s.events.find(x=>x.id===e.original)?.cash<0?-e.amount:0)}
export function essentialAverage(s,asOf=today()){const month=asOf.slice(0,7), prev=[1,2,3].map(i=>addMonths(asOf,-i).slice(0,7));const completed=prev.filter(m=>s.events.some(e=>e.date.startsWith(m)));if(!completed.length)return {average:0,months:0};return {average:Math.round(sum(s.events.filter(e=>e.essential&&completed.includes(e.date.slice(0,7))),e=>e.kind==='expense'?e.amount:e.kind==='reverse'&&e.cash>0?-e.amount:0)/completed.length),months:completed.length}}
export function simulateInvestment(initial,monthly,annual,years,inflation,tax){amt(initial,true);amt(monthly,true);int(years,1,50);rate(annual);rate(inflation);rate(tax);let value=initial,paid=initial,r=(1+annual/100)**(1/12)-1;for(let i=0;i<years*12;i++){value=value*(1+r)+monthly;paid+=monthly;}let net=value-Math.max(0,value-paid)*tax/100;return {paid,value:Math.round(value),net:Math.round(net),real:Math.round(net/(1+inflation/100)**years)}}
export function payoffOrder(s,method){const ds=s.debts.filter(d=>debtBalance(s,d.id)>0);return ds.sort((a,b)=>method==='avalanche'?b.interest-a.interest:debtBalance(s,a.id)-debtBalance(s,b.id))}

// Estimated fixed-rate debt payoff. Minimums first, then direct the extra to the selected priority.
export function simulateDebts(s,extra,method){amt(extra,true);if(!['avalanche','snowball'].includes(method))throw Error('Método inválido.');
 const debts=payoffOrder(s,method).map(d=>({balance:debtBalance(s,d.id),rate:d.interest/100,min:d.installment}));
 const budget=extra+sum(debts,d=>d.min);let elapsed=0,interest=0,total=0;
 while(debts.some(d=>d.balance>0)&&elapsed<600){
  elapsed++;let remainingBudget=budget;for(const d of debts){if(!d.balance)continue;const i=Math.round(d.balance*d.rate);d.balance+=i;interest+=i;if(d.balance>MAX||interest>MAX)return {months:null,interest:null,total:null};const pay=Math.min(d.balance,d.min,remainingBudget);d.balance-=pay;remainingBudget-=pay;total+=pay;}
  for(const d of debts){const pay=Math.min(d.balance,remainingBudget);d.balance-=pay;remainingBudget-=pay;total+=pay;}
  if(budget===0)break;
 }
 return {months:debts.some(d=>d.balance>0)?null:elapsed,interest,total};
}

// V1.3.0 — local monthly review, no new monetary entries. Amounts are integer centavos.
// Account opening balances join the ledger on account registration date, not silently as income.
export function monthSummary(s,month=today().slice(0,7)){
 if(typeof month!=='string'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||month<'1000-01'||month>'9998-12')throw Error('Mês inválido.');
 const start=month+'-01',end=addDays(addMonths(start,1),-1);
 const byOriginal=new Map(s.events.map(e=>[e.id,e]));
 const type=e=>e.kind==='reverse'?byOriginal.get(e.original)?.kind:e.kind;
 const sign=e=>e.kind==='reverse'?-1:1;
 const period=s.events.filter(e=>e.date>=start&&e.date<=end);
 const revenue=sum(period,e=>type(e)==='income'?sign(e)*e.amount:0);
 const expenses=sum(period,e=>['expense','debtpay'].includes(type(e))?sign(e)*e.amount:0);
 const autoReserve=sum(period,e=>type(e)==='income'?e.reserve:0);
 const manualReserve=sum(period,e=>['save','withdraw'].includes(e.kind)?e.reserve:0);
 const openingEntries=s.log.filter(c=>c.type==='account');
 const openingBefore=sum(openingEntries.filter(c=>c.date<start),c=>c.data.opening);
 const openingAdded=sum(openingEntries.filter(c=>c.date>=start&&c.date<=end),c=>c.data.opening);
 const cash=e=>e.kind==='transfer'?0:e.cash;
 const initial=openingBefore+sum(s.events.filter(e=>e.date<start),cash);
 const final=initial+openingAdded+sum(period,cash);
 const reserveInitial=sum(s.events.filter(e=>e.date<start),e=>e.reserve),reserveFinal=reserveInitial+sum(period,e=>e.reserve);
 const incomePending=sum(s.bills.filter(b=>b.type==='income'&&b.due.startsWith(month)),b=>remaining(s,b));
 const outgoingPending=sum(s.bills.filter(b=>b.type!=='income'&&b.due.startsWith(month)),b=>remaining(s,b));
 const dueEarlierIn=sum(s.bills.filter(b=>b.type==='income'&&b.due<start),b=>remaining(s,b));
 const dueEarlierOut=sum(s.bills.filter(b=>b.type!=='income'&&b.due<start),b=>remaining(s,b));
 const loans=sum(period.filter(e=>e.kind==='loan'),e=>e.amount);
 const adjustments=sum(period.filter(e=>e.kind==='reconcile'),e=>e.cash);
 const transferred=sum(period.filter(e=>e.kind==='transfer'),e=>e.amount);
 const debtPay=sum(period.filter(e=>type(e)==='debtpay'),e=>sign(e)*e.amount);
 const debtPrincipal=sum(period.filter(e=>type(e)==='debtpay'),e=>sign(e)*e.principal);
 const categories=new Map();
 for(const e of period){if(!['expense','debtpay'].includes(type(e)))continue;
  categories.set(e.category,(categories.get(e.category)||0)+sign(e)*e.amount)}
 return {month,start,end,revenue,expenses,result:revenue-expenses,originFree:initial-Math.max(0,reserveInitial),initial,openingAdded,final,freeFinal:final-Math.max(0,reserveFinal),
 autoReserve,manualReserve,reserveInitial,reserveFinal,incomePending,outgoingPending,dueEarlierIn,dueEarlierOut,loans,adjustments,transferred,debtPay,debtPrincipal,
 categories:[...categories].filter(([,n])=>n!==0).sort(([a],[b])=>a<b?-1:a>b?1:0)};
}
export function compareMonths(s,month=today().slice(0,7)){
 const current=monthSummary(s,month),previous=monthSummary(s,addMonths(current.start,-1).slice(0,7));
 const diff=(now,before)=>({now,before,delta:now-before,percent:before===0?null:((now-before)/Math.abs(before))*100});
 const keys=['revenue','expenses','result','autoReserve','reserveFinal','freeFinal','debtPay'];
 const fields=Object.fromEntries(keys.map(k=>[k,diff(current[k],previous[k])]));
 const p=new Map(previous.categories),c=new Map(current.categories);
 const categories=[...new Set([...p.keys(),...c.keys()])].sort((a,b)=>a<b?-1:a>b?1:0).map(name=>({name,...diff(c.get(name)||0,p.get(name)||0)}));
 return {current,previous,fields,categories};
}
export function activeClosure(s,month){return (s.closures||[]).findLast(x=>x.month===month&&!x.reopened)||null;}

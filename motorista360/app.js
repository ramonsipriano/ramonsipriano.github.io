import {createGuide} from './guide.js?v=portfolio5';
import {newRecordId as id} from './ids.js';
import {cost,autoDepreciation} from './cost.js';
import {fuelRecommendation,budget,financing} from './planning.js?v=portfolio4';
import {openDB,load,save,empty} from './db.js';
import {n,positive,cents,brl,ride,close,tank} from './finance.js?v=portfolio1';
import {csvCell,validate} from './backup.js?v=portfolio1';
import {protect,restoreBackup,MAX_BACKUP_BYTES} from './protected-backup.js?v=portfolio1';
const demoStorage=Object.freeze({getItem:k=>localStorage.getItem('m360.portfolio.'+k),setItem:(k,v)=>localStorage.setItem('m360.portfolio.'+k,v),removeItem:k=>localStorage.removeItem('m360.portfolio.'+k)});
const $=id=>document.getElementById(id),main=$('main');let db,state,page='Início',detailId=null,busy=false;
const prior=[],formBaselines=new WeakMap();
const LEGAL_VERSION='2026-12-24-v1';
const legalKey='legalConsent';
const guide = createGuide({dialog:$('guideDialog'),opener:$('guideOpen'),title:$('guideTitle'),description:$('guideDescription'),route:$('guideRoute'),steps:$('guideSteps'),progress:$('guideProgress'),counter:$('guideCounter'),back:$('guideBack'),next:$('guideNext'),skip:$('guideSkip'),storage:demoStorage,doc:document,allowed:()=>started&&!!state&&!!legalConsent()&&!$('appShell').hidden});
let started=false;
function legalConsent(){
 try{
  const value=JSON.parse(demoStorage.getItem(legalKey)||'null');
  if(value?.version===LEGAL_VERSION&&value.terms===true&&value.privacy===true&&typeof value.acceptedAt==='string'&&Number.isFinite(Date.parse(value.acceptedAt)))return value;
 }catch{}
 return null;
}
function refreshAcceptButton(){
 $('acceptLegal').disabled=!$('agreeTerms').checked||!$('readPrivacy').checked;
}
function rejectLegal(){
 $('agreeTerms').checked=false;$('readPrivacy').checked=false;refreshAcceptButton();
 $('consentStatus').textContent='O acesso permanece bloqueado. Se mudar de ideia, leia os documentos e marque as duas confirmações. Nenhum registro anterior foi apagado.';
}
function revokeLegal(){
 if(!confirm('Retirar o aceite e bloquear o acesso? Os registros já salvos serão mantidos. Para apagá-los, use Backup antes de retirar o aceite.'))return;
 demoStorage.removeItem(legalKey);location.reload();
}
function legalPage(){
 main.append($('legalDocuments').cloneNode(true));
 main.lastElementChild.removeAttribute('id');
 const accepted=legalConsent();
 el('p',accepted?'Aceite registrado neste navegador em '+new Date(accepted.acceptedAt).toLocaleString('pt-BR')+'.':'Aceite não localizado.');
 el('p','Retirar o aceite bloqueia o acesso; não apaga os registros. Para exportar ou remover o histórico, acesse Backup antes.');
 button('Retirar aceite',revokeLegal);
}
function showLegalGate(){
 $('appShell').hidden=true;$('appShell').inert=true;$('appShell').setAttribute('aria-hidden','true');$('consentGate').hidden=false;
 refreshAcceptButton();$('consentTitle').focus({preventScroll:true});
}
function bootLegal(){
 $('agreeTerms').checked=false;$('readPrivacy').checked=false;refreshAcceptButton();
 $('agreeTerms').addEventListener('change',refreshAcceptButton);$('readPrivacy').addEventListener('change',refreshAcceptButton);
 $('declineLegal').addEventListener('click',rejectLegal);
 $('acceptLegal').addEventListener('click',()=>{
  if(!$('agreeTerms').checked||!$('readPrivacy').checked)return;
  try{
   demoStorage.setItem(legalKey,JSON.stringify({version:LEGAL_VERSION,terms:true,privacy:true,acceptedAt:new Date().toISOString()}));
   if(!legalConsent())throw Error('Aceite indisponível');
  }catch{
   $('consentStatus').textContent='Não foi possível salvar o aceite neste navegador. Permita o armazenamento do site e tente novamente. Nenhum registro foi apagado.';return;
  }
  startAccepted();
 });
 window.addEventListener('storage',event=>{
  if(event.key==='m360.portfolio.'+legalKey&&started&&!legalConsent())location.reload();
 });
 if(legalConsent())startAccepted();else showLegalGate();
}
function startAccepted(){
 if(started||!legalConsent())return;started=true;
 $('consentGate').hidden=true;$('appShell').hidden=false;$('appShell').inert=false;$('appShell').removeAttribute('aria-hidden');
 init().then(()=>{main.focus({preventScroll:true});guide.start()}).catch(e=>{
  status('Falha ao iniciar: '+e.message,true);main.replaceChildren();el('h2','Não foi possível iniciar');el('p','Nenhum dado foi apagado. Use HTTP local ou HTTPS. Se houver incompatibilidade no banco, exporte uma cópia para recuperação.');if(state)button('Exportar dados brutos para recuperação',()=>download('motorista360-recuperacao.json',JSON.stringify(state,null,2),'application/json'));
 });
}

const el=(tag,text,parent=main)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;parent.append(e);return e};
const status=(t,error=false)=>{const e=$('status');e.textContent=t;e.classList.toggle('error',error)};
const button=(text,fn,parent=main)=>{const b=el('button',text,parent);b.type='button';b.addEventListener('click',()=>run(fn));return b};
async function run(fn){if(!legalConsent()){location.reload();return;}if(busy)return;busy=true;status('');try{await fn()}catch(e){console.error(e);status(e.message||'Não foi possível concluir a operação.',true)}finally{busy=false}}
// Navegação interna: a tela muda sem gravar, encerrar ou apagar registros.
const formValues=f=>JSON.stringify([...new FormData(f).entries()]);
function hasDraft(){
 return [...main.querySelectorAll('form')].some(f=>formBaselines.has(f)&&formBaselines.get(f)!==formValues(f))
  || [...main.querySelectorAll('input[type=password]')].some(i=>i.value!=='')
  || [...main.querySelectorAll('input[type=file]')].some(i=>i.files?.length);
}
function canLeave(){return !hasDraft()||confirm('Você preencheu campos que ainda não foram salvos. Voltar sem salvar? Os registros já salvos serão mantidos.');}
function showRoute(route){
 page=route.page;detailId=route.detailId??null;render();
 if(compactMenu.matches)setMenu(false,true);
 main.focus({preventScroll:true});window.scrollTo({top:0,behavior:'instant'});
}
function navigate(name,detail=null){
 if(page===name&&detailId===detail){if(compactMenu.matches)setMenu(false,true);return;}
 if(!canLeave())return;
 if(name==='Início'&&!detail){prior.length=0;}
 else{prior.push({page,detailId});if(prior.length>50)prior.shift();}
 showRoute({page:name,detailId:detail});
}
function goBack(){
 if(!prior.length&&page==='Início'&&!detailId)return;
 if(!canLeave())return;
 showRoute(prior.pop()||{page:'Início',detailId:null});
}
function updateNav(){
 $('back').disabled=page==='Início'&&!detailId&&!prior.length;
 $('home').disabled=page==='Início'&&!detailId;
 $('locationLabel').textContent=detailId?'Jornada / Fechamento':page;
}
let installPrompt=null,installing=false,installedThisSession=false;
const standalone=matchMedia('(display-mode: standalone)');
function showInstallState(){
 const installed=installedThisSession||standalone.matches||navigator.standalone===true;
 $('install').hidden=installed;
 $('installed').hidden=!installed;
}
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;showInstallState();});
window.addEventListener('appinstalled',()=>{installedThisSession=true;installPrompt=null;showInstallState();$('installHelp').hidden=true;status('Motorista360 instalado. Abra pelo ícone na tela inicial.');});
standalone.addEventListener?.('change',showInstallState);
function initInstall(){
 showInstallState();
 $('install').onclick=async()=>{
  if(installing)return;
  if(!installPrompt){$('installHelp').hidden=false;$('installHelp').focus();return;}
  installing=true;const prompt=installPrompt;installPrompt=null;
  try{await prompt.prompt();const choice=await prompt.userChoice;
   if(choice.outcome==='accepted'){status('Solicitação de instalação aceita. Confira o ícone na tela inicial.');}
   else{status('Instalação cancelada. Você pode tentar novamente pelo menu do navegador.');}
  }catch{ $('installHelp').hidden=false;$('installHelp').focus(); }
  finally{installing=false;showInstallState();}
 };
 $('closeInstallHelp').onclick=()=>{$('installHelp').hidden=true;$('install').focus();};
}
$('back').onclick=()=>run(goBack);
$('home').onclick=()=>run(()=>navigate('Início'));
initInstall();
$('footerPrivacy').onclick=()=>run(()=>navigate('Privacidade'));
const now=()=>new Date().toISOString();
async function change(fn, action=page){const next=structuredClone(state);fn(next);next.audit.push({id:id(),date:now(),action});next.revision++;validate(next);await save(db,next,state.revision);state=next;render();status('Dados salvos.');}
const dataEvents=typeof BroadcastChannel==='function'?new BroadcastChannel('motorista360-portfolio-dados-v1'):null;
if(dataEvents)dataEvents.onmessage=e=>{if(e.data==='removed')location.reload()};
const compactMenu=matchMedia('(max-width: 720px)');
const menuKey=()=>compactMenu.matches?'m360.menu.mobile':'m360.menu.desktop';
function setMenu(open,remember=false){
 const nav=$('nav'),toggle=$('menuToggle');
 if(remember)demoStorage.setItem(menuKey(),open?'open':'closed');
 nav.hidden=!open;
 document.body.classList.toggle('menu-open',open);
 toggle.setAttribute('aria-expanded',String(open));
 toggle.textContent=open?'Recolher menu':'Abrir menu';
}
function restoreMenu(){
 const mode=compactMenu.matches?'mobile':'desktop';
 if(document.body.dataset.menuMode===mode)return;
 document.body.dataset.menuMode=mode;
 const saved=demoStorage.getItem(menuKey());
 setMenu(saved===null?!compactMenu.matches:saved==='open');
}
function initMenu(){
 const toggle=$('menuToggle');
 toggle.onclick=()=>{restoreMenu();setMenu($('nav').hidden,true)};
 compactMenu.addEventListener('change',restoreMenu);
 document.addEventListener('keydown',event=>{
   if(event.key==='Escape'&&!$('guideDialog').open&&!$('nav').hidden&&(compactMenu.matches||$('nav').contains(document.activeElement))){
     setMenu(false,true);
     toggle.focus();
   }
 });
 restoreMenu();
 toggle.disabled=false;
}
const rates=()=>state.costProfile?cost(state.costProfile):null;
const active=()=>state.journeys.find(j=>!j.end);
const vehicle=id=>state.vehicles.find(v=>v.id===id);
const opts=rows=>rows.map(r=>[r.id,r.name]);
const field=(name,label,type='number',value='',options)=>({name,label,type,value,options});
function form(title,fields,submit,label='Salvar',parent=main){el('h2',title,parent);const f=el('form',undefined,parent);for(const x of fields){const l=el('label',x.label,f),i=el(x.options?'select':'input',undefined,l);i.name=x.name;i.required=!x.optional;if(x.options){for(const [v,t] of x.options){const o=el('option',t,i);o.value=v}}else{i.type=x.type;if(x.type==='number'){i.min='0';i.max='1000000000';i.step='any';i.inputMode='decimal'}else i.maxLength=500}if(x.value!=='')i.value=x.value}const b=el('button',label,f);b.type='submit';f.addEventListener('invalid',()=>status('Confira os campos destacados antes de continuar.',true),true);button('Cancelar e voltar',goBack,f).classList.add('secondary');formBaselines.set(f,formValues(f));f.addEventListener('submit',e=>{e.preventDefault();run(async()=>{await submit(Object.fromEntries(new FormData(f)));if(f.isConnected)formBaselines.set(f,formValues(f));})});return f}
function record(text,parent=main){return el('div',text,parent).classList.add('record'),parent.lastElementChild}
function metric(label,value,parent){const d=el('div',undefined,parent);d.className='metric';el('span',label,d);el('strong',value,d)}
function download(name,text,type){const u=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
function listForm(key,title,fields,transform,describe){form(title,fields,x=>change(s=>s[key].push({id:id(),...transform(x)})));for(const r of state[key]){const d=record(describe(r));button('Excluir',()=>{if(confirm('Excluir registro?'))return change(s=>{s[key]=s[key].filter(x=>x.id!==r.id)})},d)}}
const hasSampleData=()=>state.costProfile||['vehicles','platforms','journeys','entries','fuel','maintenance','goals','reserves'].some(k=>state[k].length);
async function seedSample(){
 if(hasSampleData())throw Error('Já existem registros na demonstração. Nenhum dado foi substituído.');
 await change(s=>{
  const v={id:id(),name:'Veículo fictício',ownership:'Próprio',energyCost:0.60,maintenanceRate:0.09,depreciationRate:0.15,fixedMonthly:300,monthlyKm:5000};
  const start='2025-01-15T12:00:00.000Z',end='2025-01-15T18:00:00.000Z';
  const j={id:id(),vehicle:v.id,startKm:1000,endKm:1350,personal:0,paid:245,dailyGoal:20000,start,end,pauseMs:0,paused:null,manualFuel:null,vehicleSnapshot:structuredClone(v)};
  const entries=[{id:id(),journey:j.id,kind:'revenue',amount:55000,description:'Receita de exemplo',date:end},{id:id(),journey:j.id,kind:'expense',amount:2500,description:'Despesa de exemplo',date:end}];
  j.result=close(j,v,entries);
  s.vehicles.push(v);s.journeys.push(j);s.entries.push(...entries);s.goals.push({id:id(),name:'Meta fictícia',amount:400000,days:20});
 },'Demonstração: carregar cenário fictício');
 status('Exemplo fictício carregado. Abra Jornada para conferir o fechamento.');
}
function renderDetails(a){el('h2','Fechamento');const labels={total:'KM totais',professional:'KM profissionais',unpaid:'KM não remunerados',efficiency:'Eficiência (%)',hours:'Horas ativas',revenue:'Receita gerada',received:'Recebimentos',purchase:'Combustível comprado',expense:'Despesas avulsas (inclui alimentação e passe)',maintenance:'Manutenção paga',consumed:'Combustível consumido',provision:'Provisão manutenção',dep:'Depreciação',fixed:'Fixos rateados',operating:'Resultado operacional',economic:'Resultado econômico',cash:'Fluxo de caixa',interest:'Juros',principal:'Principal da prestação',personal:'Retiradas pessoais'};record('Data: '+new Date(a.end).toLocaleDateString('pt-BR'));record('Veículo: '+vehicle(a.vehicle).name);record('Hodômetro inicial: '+a.startKm+' | final: '+a.endKm);record('KM remunerados: '+a.paid);record('Combustível: '+(a.manualFuel==null?'Estimativa':'Valor manual de consumo'));for(const [k,v] of Object.entries(a.result))record(`${labels[k]||k}: ${['total','professional','unpaid','efficiency','hours'].includes(k)?(v===null?'Não disponível':Number(v).toLocaleString('pt-BR',{maximumFractionDigits:2})):brl(v)}`);if(a.result.professional)record('Custo econômico por KM: '+brl((a.result.revenue-a.result.economic)/a.result.professional));if(a.dailyGoal!=null)record('Meta: '+brl(a.dailyGoal)+' — '+(a.result.economic>=a.dailyGoal?'Atingida':'Não atingida'));el('p','________________________________');el('p','Assinatura do motorista');button('Voltar à jornada',goBack);button('Imprimir / PDF',()=>window.print());}
function render(){main.replaceChildren();for(const b of $('nav').children)b.setAttribute('aria-current',String(b.textContent===page));if(detailId){const a=state.journeys.find(x=>x.id===detailId&&x.end);if(a){updateNav();renderDetails(a);return;}detailId=null;}updateNav();el('h2',page);switch(page){
case 'Início':{if(!hasSampleData())button('Carregar exemplo fictício',seedSample);const rows=state.journeys.filter(j=>j.end).map(j=>j.result),g=el('div');g.className='grid';for(const [label,k] of [['Receita gerada','revenue'],['Resultado econômico estimado','economic'],['Fluxo de caixa registrado','cash']])metric(label,brl(rows.reduce((a,r)=>a+r[k],0)),g);metric('KM profissionais',String(rows.reduce((a,r)=>a+r.professional,0)),g);const totalKm=rows.reduce((a,r)=>a+r.professional,0);metric('Custo econômico por KM (histórico)',totalKm?brl(rows.reduce((a,r)=>a+r.revenue-r.economic,0)/totalKm):'Sem dados',g);if(state.costProfile)metric('Custo financeiro por KM (planejado)',brl(rates().financial*100),g);el('p','Totais de jornadas encerradas. Valores econômicos são estimativas.');const quick=el('div');quick.className='quick';for(const name of ['Jornada','Calculadora','Combustíveis','Financeiro','Custo por KM'])button(name,()=>navigate(name),quick);if(!state.vehicles.length){el('p','Comece cadastrando seu veículo e os custos estimados.');button('Cadastrar meu veículo',()=>navigate('Veículos'))}if(active())el('p','Jornada aberta recuperada.');for(const j of state.journeys.filter(j=>j.end).slice(-7).reverse())record(`${j.end.slice(0,10)} — ${brl(j.result.economic)}`);break}
case 'Veículos':listForm('vehicles','Cadastrar veículo',[field('name','Marca e modelo','text'),field('ownership','Propriedade','text','Próprio',[['Próprio','Próprio'],['Financiado','Financiado'],['Alugado','Alugado']]),field('energyCost','Energia estimada R$/km','number','0.60'),field('maintenanceRate','Provisão manutenção R$/km','number','0.08'),field('marketValue','Valor atual do veículo (FIPE ou avaliação) R$','number','0'),field('annualRate','Taxa anual estimada (%)','number','20'),field('fixedMonthly','Fixos mensais R$','number','0'),field('monthlyKm','KM profissionais mensais','number','5000')],x=>({...x,energyCost:n(x.energyCost),maintenanceRate:n(x.maintenanceRate),depreciationRate:autoDepreciation(x.marketValue,x.annualRate,x.monthlyKm,x.ownership),fixedMonthly:n(x.fixedMonthly),monthlyKm:positive(x.monthlyKm)}),r=>`${r.name} — energia R$ ${r.energyCost}/km`);break;
case 'Plataformas':listForm('platforms','Cadastrar plataforma',[field('name','Nome','text')],x=>x,r=>r.name);break;
case 'Jornada':{const j=active();if(!j){if(!state.vehicles.length){el('p','Cadastre um veículo primeiro.');break}form('Iniciar jornada',[field('vehicle','Veículo','text',state.vehicles[0].id,opts(state.vehicles)),field('startKm','Hodômetro inicial'),field('dailyGoal','Meta econômica da jornada (R$)','number','250')],x=>change(s=>{if(s.journeys.some(j=>!j.end))throw Error('Jornada já aberta');s.journeys.push({id:id(),vehicle:x.vehicle,startKm:n(x.startKm),dailyGoal:cents(n(x.dailyGoal)),start:now(),pauseMs:0,paused:null})}),'Iniciar jornada')}else{el('p',`${vehicle(j.vehicle).name} — início ${new Date(j.start).toLocaleString('pt-BR')} — ${j.paused?'Pausada':'Ativa'}`);button(j.paused?'Retomar':'Pausar',()=>change(s=>{const a=s.journeys.find(x=>x.id===j.id);if(a.paused){a.pauseMs+=Date.now()-Date.parse(a.paused);a.paused=null}else a.paused=now()}));el('p','Hodômetro inicial registrado: '+Number(j.startKm).toLocaleString('pt-BR')+' km');const editStart=el('details');el('summary','Editar hodômetro inicial',editStart);form('Corrigir o início',[field('correctedStartKm','Novo hodômetro inicial','number',String(j.startKm))],x=>{const nextStart=n(x.correctedStartKm);if(nextStart===j.startKm){status('Hodômetro inicial já está nesse valor.');return}return change(s=>{const a=s.journeys.find(x=>x.id===j.id&&!x.end);if(!a)throw Error('A jornada não está aberta.');a.startKm=nextStart},'Jornada: hodômetro inicial corrigido de '+j.startKm+' para '+nextStart+' km')},'Salvar hodômetro inicial',editStart);form('Encerrar jornada',[field('endKm','Hodômetro final'),field('personal','KM particulares','number','0'),field('paid','KM remunerados','number','0'),{...field('manualFuel','Combustível consumido profissional R$ (vazio = estimativa)'),optional:true}],x=>change(s=>{const a=s.journeys.find(x=>x.id===j.id);a.end=now();if(a.paused){a.pauseMs+=Date.parse(a.end)-Date.parse(a.paused);a.paused=null}Object.assign(a,{endKm:n(x.endKm),personal:n(x.personal),paid:n(x.paid),manualFuel:x.manualFuel===''?null:n(x.manualFuel)});a.vehicleSnapshot=structuredClone(vehicle(a.vehicle));a.result=close(a,a.vehicleSnapshot,s.entries.filter(e=>e.journey===a.id))}),'Encerrar jornada')}for(const a of state.journeys.filter(x=>x.end).reverse()){const d=record(`${a.end.slice(0,10)} — ${a.result.professional} km — resultado ${brl(a.result.economic)}`);button('Detalhes',()=>navigate('Jornada',a.id),d)}break}
case 'Calculadora':{button('Comparar combustíveis',()=>navigate('Combustíveis'));const rate=rates();if(!rate)el('p','Custos de exemplo: ajuste os valores ou salve seu perfil em Custo por KM antes de decidir.');form('Avaliar oferta líquida',[field('revenue','Valor oferecido R$'),field('pickup','KM até passageiro','number','0'),field('trip','KM corrida'),field('extra','KM adicionais','number','0'),field('minutes','Minutos totais'),field('costs','Custos adicionais R$','number','0'),field('variable','Custo marginal R$/km','number',String(rate?rate.parts.fuel+rate.parts.maintenance+rate.parts.tires+rate.parts.oil:0.75)),field('economic','Custo econômico R$/km','number',String(rate?.economic??0.95)),field('targetKm','Meta receita R$/km','number','1.5'),field('targetHour','Meta resultado R$/h','number','30')],x=>{document.getElementById('calcResult')?.remove();const r=ride(x);const d=el('section');d.id='calcResult';d.className='panel';if(!r){el('p','Cinza — dados insuficientes',d);return}el('h3',r.classification,d);for(const [label,k] of [['Receita/km','perKm'],['Receita/h','perHour'],['Custo econômico','economic'],['Resultado econômico','result'],['Resultado/h','resultHour'],['Valor mínimo','minimum']])el('p',`${label}: ${brl(r[k])}`,d)},'Calcular');break;}
case 'Financeiro':{const j=active();if(j)form('Lançamento da jornada',[field('kind','Tipo','text','revenue',[['revenue','Receita gerada'],['received','Recebimento (não é nova receita)'],['expense','Despesa operacional avulsa'],['food','Alimentação profissional'],['pass','Passe da plataforma'],['maintenance','Manutenção paga (coberta pela provisão)'],['fixed','Fixo pago'],['principal','Principal financiamento'],['interest','Juros e encargos'],['personal','Retirada pessoal']]),field('amount','Valor R$'),field('description','Descrição','text')],x=>change(s=>s.entries.push({id:id(),journey:j.id,kind:x.kind,amount:cents(n(x.amount)),description:x.description,date:now()})));else el('p','Inicie uma jornada para lançar valores.');for(const e of state.entries.slice().reverse()){const d=record(`${e.kind} — ${e.description} — ${brl(e.amount)}`);if(j?.id===e.journey)button('Excluir',()=>{if(confirm('Excluir lançamento?'))return change(s=>s.entries=s.entries.filter(x=>x.id!==e.id))},d)}break}
case 'Abastecimentos':{button('Comparar combustíveis',()=>navigate('Combustíveis'));if(!state.vehicles.length){el('p','Cadastre veículo.');break}form('Registrar compra de energia',[field('vehicle','Veículo','text',state.vehicles[0].id,opts(state.vehicles)),field('energy','Energia','text','Gasolina',[['Gasolina','Gasolina'],['Etanol','Etanol'],['Diesel','Diesel'],['kWh','kWh']]),field('quantity','Litros ou kWh'),field('price','Preço unitário R$'),field('odometer','Hodômetro'),field('full','Tanque cheio?','text','no',[['no','Não'],['yes','Sim']])],x=>change(s=>{const r={id:id(),vehicle:x.vehicle,energy:x.energy,quantity:positive(x.quantity),price:n(x.price),odometer:n(x.odometer),full:x.full==='yes',date:now()};s.fuel.push(r);const j=s.journeys.find(j=>!j.end&&j.vehicle===r.vehicle);if(j)s.entries.push({id:id(),journey:j.id,kind:'fuel',amount:cents(r.quantity*r.price),description:'Compra de energia',date:now()})}));for(const r of state.fuel)record(`${vehicle(r.vehicle).name} — ${r.quantity} ${r.energy} — ${brl(cents(r.quantity*r.price))}`);for(const v of state.vehicles){const rows=state.fuel.filter(r=>r.vehicle===v.id&&r.energy!=='kWh');try{const c=tank(rows);if(c!==null)record(`${v.name}: consumo medido ${c.toFixed(2)} km/L`)}catch{record('Dados de consumo inconsistentes')}}break}
case 'Manutenções':if(state.vehicles.length)listForm('maintenance','Registrar serviço',[field('vehicle','Veículo','text',state.vehicles[0].id,opts(state.vehicles)),field('name','Serviço','text'),field('odometer','Hodômetro'),field('interval','Intervalo recomendado KM'),field('amount','Valor R$')],x=>({...x,odometer:n(x.odometer),interval:positive(x.interval),amount:cents(n(x.amount))}),r=>`${r.name} — próximo KM ${r.odometer+r.interval} — ${brl(r.amount)}`);else el('p','Cadastre veículo.');break;
case 'Metas':listForm('goals','Meta financeira',[field('name','Objetivo','text'),field('amount','Valor R$'),field('days','Dias planejados')],x=>({...x,amount:cents(n(x.amount)),days:positive(x.days)}),r=>`${r.name}: ${brl(r.amount)} — ${brl(r.amount/r.days)}/dia`);break;
case 'Reservas':listForm('reserves','Reserva (saldo informado, não despesa)',[field('name','Objetivo','text'),field('amount','Saldo R$'),field('target','Alvo R$')],x=>({...x,amount:cents(n(x.amount)),target:cents(n(x.target))}),r=>`${r.name}: ${brl(r.amount)} de ${brl(r.target)}`);break;
case 'Relatórios':button('CSV de fechamentos',()=>{const keys=['Data','KM inicial','KM final','KM profissionais','KM remunerados','Horas ativas','Receita','Combustível consumido','Manutenção provisionada','Fixos','Despesas avulsas','Depreciação','Juros','Custos econômicos','Resultado econômico','Caixa'];const rows=state.journeys.filter(j=>j.end).map(j=>[j.end,j.startKm,j.endKm,j.result.professional,j.paid,j.result.hours,j.result.revenue/100,j.result.consumed/100,j.result.provision/100,j.result.fixed/100,j.result.expense/100,j.result.dep/100,j.result.interest/100,(j.result.revenue-j.result.economic)/100,j.result.economic/100,j.result.cash/100]);download('fechamentos.csv',[keys,...rows].map(r=>r.map(csvCell).join(';')).join('\r\n'),'text/csv;charset=utf-8')});button('Imprimir / PDF',()=>window.print());for(const j of state.journeys.filter(j=>j.end))record(`${j.end.slice(0,10)} — receita ${brl(j.result.revenue)} — econômico ${brl(j.result.economic)} — caixa ${brl(j.result.cash)}`);break;
case 'Backup':{
 const password=(label,newPassword=false)=>{
  const wrap=el('label',label),e=el('input',undefined,wrap);
  e.type='password';e.autocomplete=newPassword?'new-password':'off';e.maxLength=256;
  return e;
 };
 el('h3','1. Salve uma cópia protegida');
 el('p','Use somente backups com dados fictícios. Para testar a exportação e a restauração, invente uma senha exclusiva para esta demonstração. Não use sua senha real.');
 const secret=password('Senha nova do backup',true),repeat=password('Repita a senha do backup',true);
 button('Exportar backup protegido',async()=>{
  const phrase=secret.value,confirmation=repeat.value;secret.value=repeat.value='';sharePanel.replaceChildren();
  if(!globalThis.crypto?.subtle)throw Error('Backup do app indisponível neste endereço HTTP. Use HTTPS ou localhost.');
  if(phrase!==confirmation)throw Error('As duas senhas precisam ser iguais.');
  status('Protegendo o backup…');
  const encrypted=await protect(await load(db),phrase);
  download('motorista360-demo-protegido.json',encrypted,'application/json');
  const file=new File([encrypted],'motorista360-demo-protegido.json',{type:'application/json'});
  sharePanel.replaceChildren();
  if(navigator.share&&navigator.canShare?.({files:[file]})){
   button('Compartilhar arquivo protegido',async()=>{
    try{await navigator.share({files:[file]});status('Confira no destino se o arquivo foi salvo.')}
    catch(e){if(e.name!=='AbortError')throw Error('Não foi possível compartilhar. Confira o arquivo baixado.')}
   },sharePanel);
  }
  status('Download iniciado. Abra a cópia no outro aparelho antes de remover seus dados.');
 });
 const sharePanel=el('div');
 el('p','A interface de compartilhamento depende do aparelho. O aplicativo não conecta nenhuma conta de nuvem nem envia o arquivo automaticamente.');
 el('h3','2. Abra no novo aparelho');
 el('p','Para testar sem risco, selecione um arquivo fictício que você exportou nesta demonstração e informe a senha de teste. Não importe seu histórico real.');
 const f=el('input');f.type='file';f.accept='.json,application/json';f.setAttribute('aria-label','Arquivo de backup');
 const restoreSecret=password('Senha para restaurar (arquivo protegido)');
 button('Restaurar backup',async()=>{
  const file=f.files[0],phrase=restoreSecret.value;restoreSecret.value='';
  const expected=state.revision;
  if(!file||file.size>MAX_BACKUP_BYTES)throw Error('Selecione um arquivo JSON de até 14 MB.');
  status('Verificando o backup…');
  const s=await restoreBackup(await file.text(),phrase);
  if(!confirm(`Este backup tem ${s.vehicles.length} veículo(s), ${s.journeys.length} jornada(s) e ${s.goals.length} meta(s). Substituir todo o histórico deste navegador pelo arquivo?`)){status('Restauração cancelada.');return}
  s.costProfile??=null;s.revision=expected+1;await save(db,s,expected);state=s;
  demoStorage.removeItem('costProfile');render();status('Backup restaurado.');
 });
 el('h3','3. Remova os dados do aparelho antigo');
 el('p','Esta função limpa somente o espaço desta demonstração no navegador. Arquivos baixados e dados de outros aplicativos, origens ou perfis não são removidos.');
 const wrap=el('label');wrap.className='backup-confirm';const confirmed=el('input',undefined,wrap);confirmed.type='checkbox';
 wrap.append(' Já conferi a cópia no outro aparelho ou aceito perder o histórico local.');
 button('Remover dados deste aparelho',async()=>{
  if(!confirmed.checked)throw Error('Marque a confirmação antes de remover os dados.');
  if(!confirm('Remover permanentemente o histórico do Motorista360 deste navegador?')){status('Remoção cancelada.');return}
  const s=empty(),expected=state.revision;s.revision=expected+1;await save(db,s,expected);state=s;
  for(const k of ['costProfile','theme','m360.menu.mobile','m360.menu.desktop'])demoStorage.removeItem(k);
  document.body.classList.remove('light');
  delete document.body.dataset.menuMode;restoreMenu();
  dataEvents?.postMessage('removed');render();status('Dados removidos deste navegador.');
 });
 break;}
case 'Custo por KM':{
const defaults={days:22,km:300,price:6.20,consumption:11,maintenance:250,installment:0,pass:0,food:25,tires:1400,tireKm:42000,oil:220,oilKm:12000,insurance:0,tax:0,internet:0,wash:0,other:0,interest:0,marketValue:0,annualRate:20};
const labels={days:'Dias trabalhados por mês',km:'KM profissionais por dia',price:'Combustível R$/L',consumption:'Consumo km/L',maintenance:'Manutenção mensal (sem pneus e óleo)',installment:'Prestação mensal',pass:'Passe diário',food:'Alimentação profissional diária',tires:'Jogo de pneus R$',tireKm:'Vida útil pneus KM',oil:'Troca de óleo R$',oilKm:'Intervalo óleo KM',insurance:'Seguro mensal',tax:'IPVA + licenciamento anual',internet:'Internet profissional mensal',wash:'Lavagem mensal',other:'Outros custos mensais',interest:'Juros mensais (parte da prestação)',marketValue:'Valor atual do veículo (FIPE ou avaliação) R$',annualRate:'Taxa anual estimada (%)'};
const saved=state.costProfile||{};
el('p','Estimativas editáveis. Use zero para despesas inexistentes. Informe o valor atual do carro. A taxa de 20% é uma hipótese prudencial, não uma previsão FIPE. Para veículo alugado, use taxa zero e valor zero. Não repita despesas.');
form('Configurar custos',Object.keys(defaults).map(k=>field(k,labels[k],'number',String(saved[k]??defaults[k]))),x=>{cost(x);return change(s=>s.costProfile=x)},'Calcular e salvar');if(state.costProfile){const r=cost(state.costProfile);document.getElementById('costResult')?.remove();const d=el('section');d.id='costResult';d.className='panel';const fmt=v=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL',minimumFractionDigits:4,maximumFractionDigits:4}).format(v);for(const [k,v] of Object.entries(r.parts))record(`${({fuel:'Combustível',maintenance:'Manutenção',installment:'Prestação',pass:'Passe',food:'Alimentação',tires:'Pneus',oil:'Óleo',insurance:'Seguro',tax:'Tributos',internet:'Internet',wash:'Lavagem',other:'Outros'})[k]}: ${fmt(v)}/km`,d);record(`Depreciação automática: ${fmt(r.depreciation)}/km | ${brl(cents(r.depreciation*r.monthly))}/mês`,d);for(const [k,v] of [['Operacional planejado',r.operational],['Financeiro com prestação (planejado)',r.financial],['Econômico estimado (sem principal)',r.economic]]){record(`${k}: ${fmt(v)}/km | ${brl(cents(v*r.km))}/dia | ${brl(cents(v*r.monthly))}/mês`,d)}el('p','Perfil salvo no banco local e incluído no backup. O simulador usa custo marginal e econômico; o fechamento usa parâmetros do veículo e despesas efetivas.',d);if(state.vehicles.length){form('Aplicar estimativas a um veículo',[field('vehicle','Veículo','text',state.vehicles[0].id,opts(state.vehicles))],x=>{if(!confirm('Atualizar combustível, manutenção, depreciação, fixos e KM planejados deste veículo? Passe, alimentação e prestação deverão ser lançados separadamente.'))return;return change(s=>{const v=s.vehicles.find(v=>v.id===x.vehicle);if(s.journeys.some(j=>j.vehicle===v.id&&!j.end))throw Error('Encerre a jornada antes de alterar o custo do veículo.');v.energyCost=r.parts.fuel;v.maintenanceRate=r.parts.maintenance+r.parts.tires+r.parts.oil;v.fixedMonthly=(r.parts.insurance+r.parts.tax+r.parts.internet+r.parts.wash+r.parts.other)*r.monthly;v.monthlyKm=r.monthly;v.depreciationRate=v.ownership==='Alugado'?0:r.depreciation})},'Aplicar ao veículo')}}break}
case 'Combustíveis':{
 el('p','Compare gasolina e etanol antes de abastecer, se o seu veículo for flex. Informe os preços por litro. Para uma comparação mais precisa, informe o consumo médio real com cada combustível.');
 const note=el('p','Se deixar os dois consumos em branco, será usada a regra estimada de 70%: o etanol rende 70% da quilometragem da gasolina. O rendimento varia conforme o carro e o trajeto.');
 note.className='panel';
 const optional=x=>({...x,optional:true});
 let f;
 f=form('Qual combustível compensa?',[field('a','Gasolina (R$/L)'),field('c','Etanol (R$/L)'),optional(field('b','Gasolina (km/L) — opcional')),optional(field('d','Etanol (km/L) — opcional')),field('km','Distância a percorrer (km)','number','100')],x=>{
   const r=fuelRecommendation(x),out=el('section');out.id='fuelResult';out.className='panel';out.setAttribute('aria-live','polite');f.after(out);
   const percent=v=>v.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})+'%';
   const money=v=>v.toLocaleString('pt-BR',{style:'currency',currency:'BRL',minimumFractionDigits:3,maximumFractionDigits:4});
   el('h3',r.best==='Empate'?'Empate: os combustíveis têm o mesmo custo estimado.':r.best+' é mais econômico',out);
   const g=el('div',undefined,out);g.className='grid';
   metric('Economia em relação ao combustível mais caro',percent(r.saving),g);
   metric('Preço do etanol em relação à gasolina',percent(r.priceRatio),g);
   record('Limite para compensar o etanol: '+percent(r.threshold)+' do preço da gasolina (até '+money(r.breakEven)+'/L para empate).',out);
   if(r.estimated){el('p','Estimativa pela regra de 70%. Preencha os dois consumos reais para calcular R$/km e a economia em reais na distância informada.',out)}
   else{record('Gasolina: '+money(r.gas)+'/km | '+brl(r.gasTotal)+' em '+r.distance.toLocaleString('pt-BR')+' km',out);
    record('Etanol: '+money(r.ethanol)+'/km | '+brl(r.ethanolTotal)+' em '+r.distance.toLocaleString('pt-BR')+' km',out);
    metric('Economia estimada na distância informada',brl(r.savingTotal),out);
    el('p','Calculado com o rendimento informado. Compare consumos medidos em condições semelhantes.',out)}
   el('p','Simulação de combustível, sem alterar o perfil de custos, abastecimentos ou jornadas já salvos.',out);
 },'Comparar combustíveis');
 for(const i of f.querySelectorAll('input')){i.min='0.000001';i.addEventListener('input',()=>document.getElementById('fuelResult')?.remove())}
 // Recalcular com os mesmos valores também substitui o resultado.
 f.addEventListener('submit',()=>document.getElementById('fuelResult')?.remove(),true);
 break;}
case 'Planejamento':{
const result=(title,rows)=>{document.getElementById('planningResult')?.remove();const d=el('section');d.id='planningResult';el('h3',title,d);for(const [k,v] of rows)record(`${k}: ${v}`,d)};
button('Comparar gasolina e etanol',()=>navigate('Combustíveis'));
form('Faturamento necessário — não repita compromissos',[field('fixed','Fixos mensais R$','number','0'),field('variable','Variáveis R$/km','number','0'),field('km','KM mensais'),field('obligations','Obrigações adicionais R$','number','0'),field('withdrawal','Retirada pessoal R$','number','0'),field('reserve','Reserva adicional R$','number','0'),field('days','Dias trabalhados'),field('hours','Horas por dia')],x=>{const r=budget(x);result('Necessidade de caixa estimada',Object.entries(r).map(([k,v])=>[({total:'Mensal',daily:'Diária',hourly:'Por hora',perKm:'Por km'})[k],brl(v)]))},'Simular');
form('Simular financiamento de parcelas iguais',[field('count','Total de parcelas'),field('paid','Parcelas pagas','number','0'),field('installment','Parcela R$'),field('down','Entrada R$','number','0'),field('days','Dias trabalhados por mês')],x=>{const r=financing(x);result('Projeção (não é saldo devedor contratual)',[['Restantes',r.remaining],['Desembolso projetado',brl(r.projection)],['Desembolso anterior estimado',brl(r.paid)],['Meta diária',brl(r.daily)]])},'Simular');break}
case 'Privacidade':legalPage();break;
}}
async function init(){db=await openDB();state=await load(db);validate(state);for(const name of ['Início','Jornada','Calculadora','Combustíveis','Financeiro','Veículos','Plataformas','Abastecimentos','Manutenções','Metas','Reservas','Relatórios','Custo por KM','Planejamento','Backup','Privacidade'])button(name,()=>navigate(name),$('nav'));initMenu();$('theme').onclick=()=>{document.body.classList.toggle('light');demoStorage.setItem('theme',document.body.classList.contains('light')?'light':'dark')};document.body.classList.toggle('light',demoStorage.getItem('theme')==='light');const connection=()=>$('connection').textContent=navigator.onLine?'Online':'Offline';window.addEventListener('online',connection);window.addEventListener('offline',connection);connection();render();if(!isSecureContext)$('offlineReady').textContent='Offline indisponível neste endereço HTTP';if('serviceWorker'in navigator){navigator.serviceWorker.register('./sw.js').then(reg=>{const update=()=>{if(reg.waiting&&!$('update')){const b=button('Atualizar aplicativo',()=>{reg.waiting?.postMessage('ACTIVATE')},document.querySelector('header'));b.id='update'}};update();reg.addEventListener('updatefound',()=>reg.installing?.addEventListener('statechange',update));navigator.serviceWorker.addEventListener('controllerchange',()=>{if($('update'))location.reload()});navigator.serviceWorker.ready.then(()=>$('offlineReady').textContent='Cache offline preparado')}).catch(e=>status('Offline indisponível: '+e.message,true))}}bootLegal();

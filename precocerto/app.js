import {DATA,accepted,accept,load as readState,save as writeState,record} from './storage.js?v=7.3';
import {line} from './money.js?v=7.3';
import {displayPrice,rawPrice,parseMoneyDraft,editMoney,priceDraftDisplay} from './price-input.js?v=7.6';
import {openScanner} from './scanner.js?v=6';
import {lookupProduct} from './scan-utils.js?v=6';
import {marketKey,marketOptions,dayKey,periodPurchases,comparePurchases} from './comparison.js?v=7.3';
import {createGuide} from './guide.js?v=7.6';
import {comparisonMarkup} from './comparison-view.js?v=7';
import {SECTORS,sectorFor,migrateState,plannedItem,activeSectors,adjustQuantity,validQuantity,addSector,basket,finishPurchase,reusePurchase,fictionalItems,paidPrice,hasPrice} from "./shopping.js?v=7.3";
import {assertBackupState,makeBackup,decodeBackup,summary,replaceWithRecovery,getRecovery,keepUpgradeRecovery,MAX_BYTES} from './backup.js?v=7.3';
import {divergence,purchaseReport,filterHistory,csvReport} from './history-report.js?v=7.3';
(()=>{"use strict";

const state={budget:0,items:[],history:[],lists:[],active:"Principal",store:"",sectors:[...SECTORS]};const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const money=n=>Number(n||0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));
const consent=accepted;
const localId=()=>globalThis.crypto?.randomUUID?.()||String(Date.now()+Math.random());
const parsePrice=raw=>{ const v=String(raw).trim().replace(",","."); if(!/^\d+(?:\.\d{1,2})?$/.test(v))return null; const n=Number(v); return n<=1e9?n:null; };
function toast(m){let t=$("#toast");t.textContent=m;t.classList.add("show");clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove("show"),2400)}
function requireConsent(){if(!consent()){$("#consent").classList.remove("hidden");$("#app").setAttribute("aria-hidden","true");$("#app").inert=true;toast("Aceite os termos para salvar dados.");return false}return true}
function save(){try{validateAmounts();writeState(state);return true}catch(e){toast(e.message);try{Object.assign(state,{lists:[],active:"Principal",store:""},migrateState(readState()));render()}catch{}return false}}
function validateAmounts(){
 const max=100000000000;
 let sum=0;for(const i of state.items){for(const price of [i.market,i.shelf,i.expected])if(hasPrice(price)&&line(i.qty,price)>max)throw Error('Subtotal acima de R$ 1 bilhão.');if(i.checked&&hasPrice(i.market))sum+=line(i.qty,i.market)}
 if(!Number.isSafeInteger(sum)||sum>max)throw Error('Total acima do limite permitido.');
}
function load(){try{Object.assign(state,{lists:[],active:"Principal",store:""},migrateState(readState()));validateAmounts();return true}catch(e){toast(e.message);$('#restorePanel').classList.remove('hidden');$('#blockedStatus').textContent=e.message;return false}}
function retainUpgrade(){try{keepUpgradeRecovery()}catch(e){$('#backupStatus').textContent='Não foi possível guardar cópia automática da atualização. Exporte um backup manual.'}}
function render(){renderWorkspace();renderList();renderMarket();renderHistory();renderCompare();$("#budget").value=state.budget||""}
const openSectors={list:new Set(),market:new Set()},initialized={list:new Set(),market:new Set()};
let editing=null,returnView='list',pendingScan=null;
const expandedProducts=new Set(),priceSessions=new WeakMap();
const productKey=id=>JSON.stringify([state.active,id]);
const qtyText=i=>Number(i.qty).toLocaleString('pt-BR',{maximumFractionDigits:3})+' '+(i.unit||'un');
const priceText=v=>hasPrice(v)?money(v):'Sem preço';
function sectorGroups(target,view,markup){
 target.innerHTML=activeSectors(state.sectors,state.items).map(name=>{
 const items=state.items.filter(i=>i.sector===name);
 if(!initialized[view].has(name)){initialized[view].add(name);if(items.length)openSectors[view].add(name)}
 const count=view==='market'?items.filter(i=>i.checked).length+'/'+items.length:items.length;
 return `<details class="card sectorCard" data-sector="${esc(name)}" ${openSectors[view].has(name)?'open':''}><summary><span>${esc(name)}</span><span class="sectorCount">${count} ${view==='market'?'no carrinho':items.length===1?'produto':'produtos'}</span></summary>${items.map(markup).join('')}</details>`;
 }).join('');
 target.querySelectorAll('details.sectorCard').forEach(d=>d.addEventListener('toggle',()=>{if(d.open)openSectors[view].add(d.dataset.sector);else openSectors[view].delete(d.dataset.sector)}));
}
function renderList(){
 const select=$('#sector'),old=select.value;select.innerHTML=state.sectors.map(n=>'<option>'+esc(n)+'</option>').join('');select.value=state.sectors.includes(old)?old:state.sectors[0];
 $('#empty').classList.toggle('hidden',state.items.length>0);
 sectorGroups($('#items'),'list',i=>{
 const details=[i.qtySpecified!==false&&i.unitSpecified!==false?qtyText(i):i.qtySpecified!==false?String(i.qty).replace('.',','):i.unitSpecified!==false?(i.unit||'un'):'',hasPrice(i.expected)?'Previsto '+money(i.expected):'',i.checked?'No carrinho':''].filter(Boolean);
 return `<article class="item compactItem"><div><b>${esc(i.name)}</b></div><details class="itemMenu"><summary aria-label="Opções de ${esc(i.name)}">⋮</summary><div class="itemMenuPanel">${details.length?'<div class="meta">'+esc(details.join(' • '))+'</div>':''}<div class="actions"><button type="button" data-edit="${esc(i.id)}">Editar</button><button type="button" class="danger" data-del="${esc(i.id)}">Excluir</button></div></div></details></article>`;
 });
}
function refreshMarketTotals(){
 const r=basket(state.items);$('#count').textContent=r.checked+'/'+r.all;$('#total').textContent=money(r.total);$('#missingPrices').textContent=r.unknown?r.unknown+' sem preço • total parcial':'';
 $('#remaining').textContent=state.budget?money(state.budget-r.total)+(r.unknown?'*':''):'Sem orçamento';$('#remaining').className=state.budget&&r.total>state.budget?'positive':'negative';
 if(r.unknown&&state.budget)$('#remaining').title='Estimativa parcial, há produtos sem preço.';else $('#remaining').removeAttribute('title');
}
function renderMarket(){
 refreshMarketTotals();$('#marketEmpty').classList.toggle('hidden',!!state.items.length);
 sectorGroups($('#marketItems'),'market',i=>{const expanded=expandedProducts.has(productKey(i.id));return `<article class="item marketItem ${i.checked?'checked':''}"><div class="marketProduct"><label><input type="checkbox" data-check="${esc(i.id)}" ${i.checked?'checked':''}><span>${esc(i.name)}</span></label><span class="priceBadge ${hasPrice(i.market)?'':'unpriced'}" ${expanded?'':'hidden'}>${priceText(i.market)}${hasPrice(i.market)?' / '+esc(i.unit||'un'):''}</span><button type="button" class="marketToggle" data-toggle-product="${esc(i.id)}" aria-expanded="${expanded}" aria-controls="market-details-${esc(i.id)}" aria-label="${expanded?'Recolher':'Expandir'} ${esc(i.name)}">${expanded?'−':'+'}</button></div>
 <div class="marketDetails" id="market-details-${esc(i.id)}" ${expanded?'':'hidden'}><div class="marketPrimary"><div class="qtyEditor"><label for="qty-${esc(i.id)}">Quantidade</label><div class="qtyStepper"><button type="button" data-step="-1" data-product="${esc(i.id)}" aria-label="Diminuir quantidade de ${esc(i.name)}">−</button><input id="qty-${esc(i.id)}" aria-label="Quantidade de ${esc(i.name)}" data-id="${esc(i.id)}" data-field="qty" type="number" inputmode="decimal" min="0.001" step="0.001" max="100000" value="${i.qty}"><button type="button" data-step="1" data-product="${esc(i.id)}" aria-label="Aumentar quantidade de ${esc(i.name)}">+</button></div><select aria-label="Unidade de ${esc(i.name)}" data-id="${esc(i.id)}" data-field="unit"><option value="un" ${(i.unit||'un')==='un'?'selected':''}>Unidade / pacote</option><option value="kg" ${i.unit==='kg'?'selected':''}>kg</option><option value="L" ${i.unit==='L'?'selected':''}>Litro</option></select></div>
 <label class="priceEditor">Preço unitário (opcional)<input title="Digite apenas os números; os centavos são automáticos." aria-label="Preço de ${esc(i.name)}" data-id="${esc(i.id)}" data-field="market" type="text" inputmode="numeric" autocomplete="off" placeholder="0,00" value="${displayPrice(i.market)}">${hasPrice(i.expected)?'<span class="meta">Previsto: '+esc(money(i.expected))+'</span>':''}<span class="meta itemSubtotal">${hasPrice(i.market)?'Subtotal: '+money(line(i.qty,i.market)/100):'Subtotal: —'}</span></label></div>
 <div class="actions marketItemActions"><button type="button" data-scan-price="price" data-product="${esc(i.id)}">🏷️ Preço</button><button type="button" data-scan-price="label" data-product="${esc(i.id)}">📷 Etiqueta</button><details class="itemMenu"><summary aria-label="Opções de ${esc(i.name)}">⋮</summary><div class="actions"><button type="button" data-edit="${esc(i.id)}">Editar</button><button class="danger" type="button" data-del="${esc(i.id)}">Excluir</button></div></details></div></div></article>`});
}
let reportIndex=null;
function historyResults(){
 return filterHistory(state.history,{query:$('#historySearch').value,start:$('#historyStart').value,end:$('#historyEnd').value,market:$('#historyMarket').value,status:$('#historyStatus').value||'all'});
}
function renderHistory(){
 const marketSelect=$('#historyMarket'),old=marketSelect.value;
 marketSelect.replaceChildren();for(const [value,label] of [['','Todos'],...marketOptions(state.history).map(o=>[o.label,o.label])]){const opt=document.createElement('option');opt.value=value;opt.textContent=label;marketSelect.append(opt)}
 marketSelect.value=marketOptions(state.history).some(o=>o.label===old)?old:'';
 $('#historyNotice').textContent='';let selected=[];
 try{selected=historyResults()}catch(err){$('#historyNotice').textContent=err.message}
 const paid=selected.reduce((a,{p})=>a+Math.round(p.total*100),0),unknown=selected.flatMap(({p})=>p.items).filter(i=>!hasPrice(paidPrice(i))).length;
 const reportTotals=selected.reduce((a,{p})=>{const r=purchaseReport(p);return {above:a.above+r.totals.above,below:a.below+r.totals.below,unknown:a.unknown+r.counts.unknown}},{above:0,below:0,unknown:0});
 $('#metrics').textContent='Total registrado: '+money(paid/100)+' • '+selected.length+' de '+state.history.length+' compras'+(unknown?' • '+unknown+' sem preço (total parcial)':'')+' • A maior: '+money(reportTotals.above/100)+' • A menor: '+money(reportTotals.below/100)+(reportTotals.unknown?' • '+reportTotals.unknown+' não conferidos':'');
 $('#historyEmpty').classList.toggle('hidden',!!state.history.length);
 if(state.history.length&&!selected.length&&!$('#historyNotice').textContent)$('#historyNotice').textContent='Nenhuma compra corresponde aos filtros.';
 $('#historyItems').innerHTML=selected.map(({p,index:idx})=>{
 const r=purchaseReport(p),missing=r.missingPrice;
 return `<article class="history"><div class="historyTop"><b>${esc(p.store||'Mercado não informado')} — ${esc(new Date(p.date).toLocaleString('pt-BR'))}</b><b>${money(p.total)}${missing?' (parcial)':''}</b></div><p class="meta">${p.listName?'Lista: '+esc(p.listName)+' • ':''}${p.items.length} produtos comprados${missing?' • '+missing+' sem preço':''}</p><div class="historyDivergence"><span>Cobrança a maior: <b>${money(r.totals.above/100)}</b> (${r.counts.above})</span><span>Cobrança a menor: <b>${money(r.totals.below/100)}</b> (${r.counts.below})</span><span>Conformes: ${r.counts.matched} • Não conferidos: ${r.counts.unknown}</span></div><details><summary>Produtos comprados e valores</summary>${r.lines.map(l=>{const i=l.item;return '<p><b>'+esc(i.name)+'</b> · '+esc(qtyText(i))+' · Prateleira '+priceText(i.shelf)+' · Caixa '+priceText(l.paid)+' · '+esc(l.status)+(l.cents===null?'':': '+money(l.cents/100))+'</p>'}).join('')}</details>${p.planned?'<details><summary>Lista planejada na finalização</summary>'+p.planned.map(i=>'<p>'+esc(i.name)+' · '+esc(qtyText(i))+(i.checked?' • Comprado':' • Pendente')+'</p>').join('')+'</details>':''}<div class="actions"><button type="button" class="secondary" data-reuse="${idx}">Reutilizar lista</button><button type="button" class="secondary" data-report="${idx}">Relatório</button></div></article>`;
 }).join('');
 const rec=getRecovery();
 $('#rollback').disabled=$('#rollbackBlocked').disabled=!rec;
 if(rec)$('#backupStatus').textContent='Cópia de recuperação disponível: '+new Date(rec.date).toLocaleString('pt-BR')+' ('+rec.reason+').';
}
for(const id of ['historySearch','historyStart','historyEnd','historyStatus','historyMarket'])$('#'+id).addEventListener(id==='historySearch'?'input':'change',renderHistory);
$('#historyClear').onclick=()=>{for(const id of ['historySearch','historyStart','historyEnd','historyMarket'])$('#'+id).value='';$('#historyStatus').value='all';renderHistory()};
function reportMarkup(p){
 const r=purchaseReport(p);
 return '<h3>'+esc(p.store||'Mercado não informado')+'</h3><p>'+esc(new Date(p.date).toLocaleString('pt-BR'))+' • Lista: '+esc(p.listName||'Não informada')+'</p><p><b>Valor registrado: '+money(p.total)+(r.missingPrice?' (parcial)':'')+'</b><br> Cobrança a maior: '+money(r.totals.above/100)+'<br>Cobrança a menor: '+money(r.totals.below/100)+'<br>Conformes: '+r.counts.matched+' • Não conferidos: '+r.counts.unknown+'</p><p>Valores observados e conferidos manualmente. Não são declaração fiscal nem comprovante de restituição.</p>'+r.lines.map(l=>'<div class="reportLine"><b>'+esc(l.item.name)+'</b> · '+esc(qtyText(l.item))+'<br>Prateleira: '+priceText(l.item.shelf)+' / '+esc(l.item.unit||'un')+' • Caixa: '+priceText(l.paid)+' / '+esc(l.item.unit||'un')+'<br>Subtotal cobrado: '+(hasPrice(l.paid)?money(line(l.item.qty,l.paid)/100):'Sem preço')+' • '+esc(l.status)+(l.cents===null?'':': '+money(l.cents/100))+'</div>').join('');
}
function openReport(idx){const p=state.history[idx];if(!p)return;reportIndex=idx;$('#reportBody').innerHTML=reportMarkup(p);$('#reportDialog').showModal();}
$('#closeReport').onclick=()=>$('#reportDialog').close();
$('#printReport').onclick=()=>window.print();
$('#reportCsv').onclick=()=>{if(requireConsent()&&state.history[reportIndex])download(csvReport([state.history[reportIndex]]),'text/csv;charset=utf-8','precocerto-conferencia.csv')};
function fillCompareSelect(id,options,fallback){
 const select=$(id),old=select.value;
 select.replaceChildren();
 if(!options.length){const op=document.createElement("option");op.textContent="Nenhuma opção";op.value="";select.append(op);return;}
 for(const [value,label] of options){const op=document.createElement("option");op.value=value;op.textContent=label;select.append(op)}
 select.value=options.some(([v])=>v===old)?old:options[Math.min(fallback,options.length-1)][0];
}
const purchaseOptions=()=>state.history.map((p,i)=>[p.date+'|'+i,(p.store||"Mercado não informado")+" — "+new Date(p.date).toLocaleString("pt-BR")+" — "+money(p.total)+(p.items.some(i=>!hasPrice(paidPrice(i)))?" (parcial)":"")+" (#"+(i+1)+")"]);
function comparisonMode(){
 const mode=$("#compareMode").value;
 for(const [id,kind] of [["#compareMarketFields","market"],["#comparePeriodFields","period"],["#comparePurchaseFields","purchase"]])$(id).hidden=mode!==kind;
 $("#compareOutput").replaceChildren();
}
function renderCompare(){
 const markets=marketOptions(state.history).map(o=>[o.key,o.label]),purchases=purchaseOptions();
 fillCompareSelect("#compareMarketA",markets,0);fillCompareSelect("#compareMarketB",markets,1);
 fillCompareSelect("#comparePurchaseA",purchases,0);fillCompareSelect("#comparePurchaseB",purchases,1);
 const dates=[...new Set(state.history.map(p=>dayKey(p.date)).filter(Boolean))].sort();
 if(dates.length){
  const a=dates.at(-2)||dates[0],b=dates.at(-1);
  for(const [id,v] of [["#compareStartA",a],["#compareEndA",a],["#compareStartB",b],["#compareEndB",b]])if(!$(id).value)$(id).value=v;
 }
 comparisonMode();
 if(!state.history.length)compareNotice("Nenhuma compra finalizada. Registre compras no Modo Mercado para começar a comparar.");
}
function compareNotice(message){
 const div=document.createElement("div");div.className="card";div.textContent=message;$("#compareOutput").replaceChildren(div);
}
function comparisonData(){
 const mode=$("#compareMode").value;
 if(mode==="market"){
  const a=$("#compareMarketA"),b=$("#compareMarketB");if(!a.value||!b.value||a.value===b.value)throw Error("Finalize compras em pelo menos dois mercados e selecione mercados diferentes.");
  return {labelA:a.selectedOptions[0].textContent,labelB:b.selectedOptions[0].textContent,itemsA:state.history.filter(p=>marketKey(p.store)===a.value),itemsB:state.history.filter(p=>marketKey(p.store)===b.value)};
 }
 if(mode==="period"){
  const a=$("#compareStartA").value,ae=$("#compareEndA").value,b=$("#compareStartB").value,be=$("#compareEndB").value;
  const itemsA=periodPurchases(state.history,a,ae),itemsB=periodPurchases(state.history,b,be);
  if(a<=be&&b<=ae)throw Error("Selecione dois períodos que não se sobreponham.");
  const label=(x,y)=>x===y?x.split("-").reverse().join("/"):x.split("-").reverse().join("/")+" a "+y.split("-").reverse().join("/");
  const withMarket=(date,items)=>{const names=marketOptions(items).map(o=>o.label);return names.length===1?names[0]+" · "+date:names.length>1?date+" · "+names.length+" mercados":date;};
  return {labelA:withMarket(label(a,ae),itemsA),labelB:withMarket(label(b,be),itemsB),itemsA,itemsB};
 }
 const a=$("#comparePurchaseA"),b=$("#comparePurchaseB");
 if(!a.value||!b.value||a.value===b.value)throw Error("Finalize pelo menos duas compras e escolha compras diferentes.");
 const parse=v=>state.history[Number(v.split("|").at(-1))];
 const pa=parse(a.value),pb=parse(b.value);if(!pa||!pb)throw Error("Compra indisponível.");
 const short=(p,v)=>(p.store||"Mercado não informado")+" · "+new Date(p.date).toLocaleDateString("pt-BR")+" · Compra #"+(Number(v.split("|").at(-1))+1);
 return {labelA:short(pa,a.value),labelB:short(pb,b.value),itemsA:[pa],itemsB:[pb]};
}
function showComparison({labelA,labelB,itemsA,itemsB}){
 if(!itemsA.length||!itemsB.length){compareNotice("Uma das opções não tem compras registradas. Escolha outro mercado, período ou compra.");return}
 const r=comparePurchases(itemsA,itemsB);
 $("#compareOutput").innerHTML=comparisonMarkup(r,labelA,labelB);
}
$("#compareMode").addEventListener("change",()=>{comparisonMode();if(!state.history.length)compareNotice("Nenhuma compra finalizada. Registre compras no Modo Mercado para começar a comparar.")});
$("#compareForm").addEventListener("input",e=>{if(e.target.id!=="compareMode")$("#compareOutput").replaceChildren()});
$("#compareForm").addEventListener("submit",e=>{e.preventDefault();if(!requireConsent())return;try{showComparison(comparisonData())}catch(err){compareNotice(err.message)}});
$("#openCompare").onclick=()=>setView("compare");
function clearForm(){editing=null;pendingScan=null;returnView='list';$('#form').reset();$('#homeOptions').open=false;$('#submitItem').textContent='Adicionar produto';$('#cancelEdit').hidden=true;$('#scanDraft').hidden=true;$('#scanDraft').textContent='';}
function openForm(sector,view='list',item=null,scan=null){
 clearForm();returnView=view;editing=item?.id||null;pendingScan=scan;
 setView('list');$('#sector').value=sector||state.sectors[0];if(item){$('#name').value=item.name;$('#qty').value=item.qtySpecified===false?'':item.qty;$('#unit').value=item.unitSpecified===false?'':item.unit||'un';$('#expected').value=hasPrice(item.expected)?item.expected:'';$('#homeOptions').open=true;$('#submitItem').textContent='Salvar alteração';$('#cancelEdit').hidden=false}
 if(scan&&!item){$('#scanDraft').hidden=false;$('#scanDraft').textContent=hasPrice(scan.price)?'Etiqueta lida: '+money(scan.price)+' / '+scan.unit+'. Confira a embalagem antes de salvar.':'Código identificado. Confira o produto.';$('#name').value=scan.name;$('#unit').value=scan.unit||'un';$('#homeOptions').open=true;$('#submitItem').textContent='Adicionar produto e preço';$('#cancelEdit').hidden=false}
 $('#form').scrollIntoView({block:'center'});$('#name').focus();
}
function applyPrice(i,v){i.market=v;i.shelf=v;}
function applyLabel(i,v){if(i.barcode&&v.barcode&&i.barcode!==v.barcode){toast('O código da etiqueta é diferente. Use o leitor de novas etiquetas para incluir outro produto.');return false;}if((i.unit||'un')!==v.unit){toast('A unidade da etiqueta é diferente da lista. Edite a unidade e a quantidade antes de aplicar.');return false;}if(i.name.trim().toLocaleLowerCase('pt-BR')!==v.name.trim().toLocaleLowerCase('pt-BR')&&!confirm('Etiqueta: '+v.name+' • '+money(v.price)+' por '+v.unit+'. Aplicar ao produto '+i.name+' ('+qtyText(i)+')? Confira o tamanho da embalagem.'))return false;applyPrice(i,v.price);if(v.barcode)i.barcode=v.barcode;return true;}
$('#scanBarcode').onclick=()=>{if(!requireConsent())return;openScanner('barcode',code=>{
 const current=state.items.find(i=>i.barcode===code);if(current){openSectors.market.add(current.sector);expandedProducts.add(productKey(current.id));renderMarket();toast('Produto localizado na lista: '+current.name);return;}
 const known=lookupProduct(state,code);openForm(known?.sector||sectorFor(known?.name||''),'market',null,{name:known?.name||'',unit:known?.unit||'un',barcode:code,price:null});toast('Confira o nome e a quantidade antes de adicionar.');
 })};
$('#scanLabel').onclick=()=>{if(requireConsent())openScanner('label',v=>{
 const current=state.items.find(i=>v.barcode&&i.barcode===v.barcode)||state.items.find(i=>i.name.trim().toLocaleLowerCase('pt-BR')===v.name.trim().toLocaleLowerCase('pt-BR'));
 if(current){if(applyLabel(current,v)&&save()){expandedProducts.add(productKey(current.id));renderMarket();toast('Etiqueta aplicada ao produto da lista.');}return;}
 openForm(sectorFor(v.name),'market',null,v);toast('Confira nome, unidade e quantidade. O preço será registrado ao adicionar.');
 })};
$('#goMarket').onclick=()=>setView('market');
$('#addInMarket').onclick=()=>openForm(state.sectors[0],'market');
$('#addSector').onclick=()=>{if(!requireConsent())return;const name=prompt('Nome do novo setor:');if(name===null)return;try{state.sectors=addSector(state.sectors,name);const added=state.sectors.at(-1);if(save()){renderList();$('#sector').value=added;$('#name').focus();toast('Setor criado.')}}catch(e){toast(e.message)}};
$('#cancelEdit').onclick=()=>{const v=returnView;clearForm();setView(v)};
$('#form').addEventListener('invalid',e=>{if(e.target.closest('#homeOptions'))$('#homeOptions').open=true;},true);
$('#form').onsubmit=e=>{
 e.preventDefault();if(!requireConsent())return;const v=returnView;
 try{const item=plannedItem(editing||localId(),$('#name').value,$('#qty').value,$('#unit').value,$('#sector').value,$('#expected').value);
 if(editing){const i=state.items.find(i=>i.id===editing);if(!i)throw Error('Produto não encontrado.');const unitChanged=i.unit!==item.unit;Object.assign(i,{name:item.name,qty:item.qty,unit:item.unit,sector:item.sector,qtySpecified:item.qtySpecified,unitSpecified:item.unitSpecified,expected:item.expected});if(unitChanged){i.shelf=i.market=null;i.barcode='';}}
 else {if(pendingScan){if(hasPrice(pendingScan.price)&&pendingScan.unit===item.unit)applyPrice(item,pendingScan.price);item.barcode=pendingScan.barcode||'';}state.items.push(item);}
 openSectors.list.add(item.sector);openSectors.market.add(item.sector);if(!save())return;clearForm();render();$('#sector').value=item.sector;setView(v);toast('Produto salvo.');
 }catch(err){toast(err.message)}
};
function editOrDelete(e,view){
 if(!requireConsent())return;
 const add=e.target.closest('[data-add-sector]');if(add){openForm(add.dataset.addSector,view);return;}
 const edit=e.target.closest('[data-edit]'),del=e.target.closest('[data-del]');
 if(edit){const i=state.items.find(i=>i.id===edit.dataset.edit);if(i)openForm(i.sector,view,i);}
 else if(del){const i=state.items.find(i=>i.id===del.dataset.del);if(!i)return;if(i.checked&&!confirm('Retirar este produto do carrinho e da lista?'))return;state.items=state.items.filter(i=>i.id!==del.dataset.del);if(save()){render();toast('Produto removido.');}}
}
$('#items').addEventListener('click',e=>editOrDelete(e,'list'));
$('#marketItems').addEventListener('click',e=>{
 const toggle=e.target.closest('[data-toggle-product]');if(toggle){const id=toggle.dataset.toggleProduct,i=state.items.find(x=>x.id===id);if(!i)return;const key=productKey(id),expanded=!expandedProducts.has(key);if(expanded)expandedProducts.add(key);else expandedProducts.delete(key);const row=toggle.closest('.marketItem');const panel=row.querySelector('.marketDetails'),badge=row.querySelector('.priceBadge');panel.hidden=!expanded;badge.hidden=!expanded;toggle.textContent=expanded?'−':'+';toggle.setAttribute('aria-expanded',String(expanded));toggle.setAttribute('aria-label',(expanded?'Recolher ':'Expandir ')+i.name);return;}
 const step=e.target.closest('[data-step]');if(step){if(!requireConsent())return;const i=state.items.find(x=>x.id===step.dataset.product);if(!i)return;i.qty=adjustQuantity(i.qty,i.unit||'un',Number(step.dataset.step));i.qtySpecified=true;if(save())updateMarketItem(step.closest('.marketItem'),i);return;}
 const b=e.target.closest('[data-scan-price]');if(!b){editOrDelete(e,'market');return;}if(!requireConsent())return;
 const id=b.dataset.product,mode=b.dataset.scanPrice;
 openScanner(mode,v=>{const i=state.items.find(x=>x.id===id);if(!i||!requireConsent())return;if(mode==='label'&&!applyLabel(i,v))return;if(mode==='price')applyPrice(i,v);if(save()){renderMarket();toast('Preço confirmado e salvo.')}});
});
$('#marketItems').addEventListener('change',e=>{
 const x=e.target;if(!requireConsent())return;
 if(x.dataset.check){const i=state.items.find(a=>a.id===x.dataset.check);if(i){i.checked=x.checked;if(save())renderMarket();}return;}
 if(!x.dataset.field)return;const i=state.items.find(a=>a.id===x.dataset.id);if(!i)return;
 if(x.dataset.field==='qty'){const v=validQuantity(x.value);if(v===null){x.value=i.qty;toast('Digite uma quantidade maior que zero, com até 3 casas decimais.');return;}i.qty=v;i.qtySpecified=true;if(save())updateMarketItem(x.closest('.marketItem'),i);return;}
 if(x.dataset.field==='unit'){if(!['un','kg','L'].includes(x.value))return;if((i.unit||'un')!==x.value){if([i.market,i.shelf,i.expected].some(hasPrice)&&!confirm('Ao alterar a unidade, os preços registrados deste produto serão limpos. Continuar?')){x.value=i.unit||'un';return;}i.unit=x.value;i.unitSpecified=true;i.market=i.shelf=i.expected=null;i.barcode='';if(save()){renderMarket();toast('Unidade atualizada.');}}return;}
 if(x.dataset.field==='market'&&!priceSessions.has(x)){const parsed=parseMoneyDraft(x.value);if(!parsed){x.value=displayPrice(i.market);toast('Digite um preço válido.');return;}applyMarketDraft(x,i,parsed);}
});
// O preço permanece opcional: 0,00 visual não grava zero sem edição.
function applyMarketDraft(x,i,parsed){
 if(!requireConsent())return false;
 if(i.market===parsed.value&&i.shelf===parsed.value)return true;
 applyPrice(i,parsed.value);if(!save())return false;
 updateMarketItem(x.closest('.marketItem'),i);return true;
}
function priceItem(x){return x.dataset.field==='market'?state.items.find(i=>i.id===x.dataset.id):null}
function beginPrice(x,i){
 const session={raw:rawPrice(i.market),pristine:true,initialClick:true};priceSessions.set(x,session);
 const end=displayPrice(i.market).length;x.setSelectionRange?.(end,end);return session;
}
function applyDraftEdit(x,i,session,result){
 if(!result)return;
 if(!applyMarketDraft(x,i,result))return;
 session.raw=result.raw;session.pristine=false;session.initialClick=false;
 x.value=priceDraftDisplay(result.raw);x.setSelectionRange?.(result.caret,result.caret);
}
const marketRoot=$('#marketItems');
marketRoot.addEventListener('focusin',e=>{const x=e.target,i=priceItem(x);if(i)beginPrice(x,i)});
marketRoot.addEventListener('click',e=>{const x=e.target,i=priceItem(x);if(i){const session=priceSessions.get(x);if(session?.initialClick){session.initialClick=false;const end=x.value.length;x.setSelectionRange?.(end,end)}}});
marketRoot.addEventListener('beforeinput',e=>{
 const x=e.target,i=priceItem(x);if(!i||!e.cancelable||e.isComposing)return;
 const type=e.inputType||'';if(!['deleteContentBackward','deleteContentForward','deleteByCut','insertText','insertReplacementText','insertFromPaste','insertFromDrop'].includes(type)||type.startsWith('insert')&&e.data==null)return;
 const session=priceSessions.get(x)||beginPrice(x,i);const result=editMoney(session.raw,x.selectionStart,x.selectionEnd,type,e.data??'',session.pristine);
 e.preventDefault();applyDraftEdit(x,i,session,result);
});
marketRoot.addEventListener('paste',e=>{
 const x=e.target,i=priceItem(x);if(!i||!e.clipboardData)return;
 const session=priceSessions.get(x)||beginPrice(x,i),result=editMoney(session.raw,x.selectionStart,x.selectionEnd,'insertFromPaste',e.clipboardData.getData('text'),session.pristine);
 e.preventDefault();applyDraftEdit(x,i,session,result);
});
marketRoot.addEventListener('input',e=>{
 const x=e.target,i=priceItem(x);if(!i||e.isComposing)return;
 const session=priceSessions.get(x)||beginPrice(x,i);
 // Alguns teclados Android entregam input não cancelável. Use o dígito fornecido pelo evento
 // em vez de reinterpretar o texto já formatado.
 const type=e.inputType||'',result=type.startsWith('delete')?editMoney(session.raw,0,x.value===''?priceDraftDisplay(session.raw).length:0,type,'',session.pristine):type.startsWith('insert')&&e.data!=null?editMoney(session.raw,0,0,type,e.data,session.pristine):parseMoneyDraft(x.value);
 if(!result){x.value=priceDraftDisplay(session.raw);x.setSelectionRange?.(x.value.length,x.value.length);return;}
 applyDraftEdit(x,i,session,result);
});
marketRoot.addEventListener('focusout',e=>{
 const x=e.target,i=priceItem(x);if(i){x.value=displayPrice(i.market);priceSessions.delete(x)}
});
function updateMarketItem(row,i){
 refreshMarketTotals();if(!row)return;const qty=row.querySelector('[data-field="qty"]');if(qty)qty.value=i.qty;
 const badge=row.querySelector('.priceBadge');if(badge){badge.textContent=priceText(i.market)+(hasPrice(i.market)?' / '+(i.unit||'un'):'');badge.classList.toggle('unpriced',!hasPrice(i.market));}
 const sub=row.querySelector('.itemSubtotal');if(sub)sub.textContent=hasPrice(i.market)?'Subtotal: '+money(line(i.qty,i.market)/100):'Subtotal: —';
 renderList();
}
$('#invoiceCheck').onclick=()=>$('#finish').click();
$('#saveBudget').onclick=()=>{if(!requireConsent())return;const v=$('#budget').value.trim()===''?0:parsePrice($('#budget').value);if(v===null){toast('Digite um orçamento válido.');return;}state.budget=v;if(save()){renderMarket();toast('Orçamento salvo.')}};
$('#clearList').onclick=()=>{if(!requireConsent()||!state.items.length)return;if(confirm('Limpar itens desta lista? Compras anteriores não serão alteradas.')){state.items=[];clearForm();if(save())render()}};
$('#finish').onclick=()=>{
 if(!requireConsent())return;const checked=state.items.filter(i=>i.checked);if(!checked.length){toast('Marque os produtos que colocou no carrinho.');return;}
 const fields=$('#checkoutFields');fields.replaceChildren();$('#checkoutStore').value=state.store||'';
 for(const item of checked){
  const label=document.createElement('label');label.append(document.createTextNode(item.name+' — '+qtyText(item)));
  const desc=document.createElement('small');desc.textContent='Preço encontrado: '+priceText(item.shelf);label.append(desc);
  const input=document.createElement('input');input.type='number';input.inputMode='decimal';input.step='.01';input.min='0';input.max='1000000000';input.placeholder='Sem preço';input.dataset.checkout=item.id;input.value=hasPrice(item.market)?String(item.market):'';label.append(input);const status=document.createElement('small');status.dataset.divergence=item.id;status.className='checkoutLineStatus';label.append(status);
  const b=document.createElement('button');b.type='button';b.textContent='📷 Ler preço do caixa';b.addEventListener('click',()=>{if(requireConsent())openScanner('price',v=>{input.value=v.toFixed(2);updateCheckoutSummary()})});label.append(b);fields.append(label);
 }
 updateCheckoutSummary();$('#checkoutDialog').showModal();
};
function updateCheckoutSummary(){
 const fields=$$('[data-checkout]');let sum=0,missing=0,above=0,below=0,unchecked=0,invalid=false;
 for(const x of fields){
 const i=state.items.find(i=>i.id===x.dataset.checkout),v=x.value.trim()===''?null:parsePrice(x.value);
 if(!i)continue;
 try{
 if(!hasPrice(v))missing++;else {sum+=line(i.qty,v);if(sum>1e11)throw Error('Total acima do limite.');}
 const d=divergence(i,v);if(d.cents===null)unchecked++;else if(d.cents>0)above+=d.cents;else below-=d.cents;
 const out=x.parentElement?.querySelector('.checkoutLineStatus');if(out)out.textContent=d.status+(d.cents===null?'':' • '+money(d.cents/100));
 }catch{invalid=true;}
 }
 $('#checkoutSummary').textContent=invalid?'Confira os valores e quantidades informados.':'Total informado: '+money(sum/100)+(missing?' • '+missing+' sem preço (total parcial)':'');
 $('#checkoutDivergence').textContent='A maior: '+money(above/100)+' • A menor: '+money(below/100)+' • Não conferidos: '+unchecked;
}
$('#checkoutFields').addEventListener('input',updateCheckoutSummary);
$('#cancelCheckout').onclick=()=>$('#checkoutDialog').close();
$('#checkoutForm').onsubmit=e=>{
 e.preventDefault();if(!requireConsent()||!$('#checkoutDialog').open)return;try{
 const prices=new Map();for(const x of $$('[data-checkout]')){const v=parsePrice(x.value);if(x.value.trim()!==''&&v===null)throw Error('Confira os preços informados.');prices.set(x.dataset.checkout,v);}
 const r=finishPurchase({items:state.items,store:$('#checkoutStore').value,listName:state.active,prices,date:new Date().toISOString(),makeId:localId});
 if(r.purchase.total>1e9)throw Error('Total acima do limite de R$ 1 bilhão.');
 state.history.unshift(r.purchase);state.items=r.remaining;state.store=r.purchase.store;state.budget=0;clearForm();
 if(!save())return;$('#checkoutDialog').close();render();setView('history');toast('Compra salva. Itens pendentes continuam na lista.');
 }catch(e){toast(e.message)}
};
$('#loadSample').onclick=()=>{
 if(!requireConsent())return;const name='Exemplo fictício V7';
 if([state.active,...state.lists.map(l=>l.name)].includes(name)){toast('A lista de exemplo já existe.');switchList(name);setView('list');return;}
 state.lists.push({name,budget:0,store:'',items:fictionalItems(localId)});switchList(name);setView('list');
};
$('#historyItems').addEventListener('click',e=>{const report=e.target.closest('[data-report]');if(report){if(requireConsent())openReport(Number(report.dataset.report));return;}const b=e.target.closest('[data-reuse]');if(!b||!requireConsent())return;const p=state.history[Number(b.dataset.reuse)];if(!p)return;
 const base=(p.listName||'Compra anterior').slice(0,60)+' — cópia';let name=base,n=2;while([state.active,...state.lists.map(l=>l.name)].includes(name))name=base+' '+n++;
 state.lists.push({name,budget:0,store:'',items:reusePurchase(p,localId).map(i=>({...i,sector:state.sectors.includes(i.sector)?i.sector:sectorFor(i.name)}))});switchList(name);setView('list');toast('Nova lista criada. O histórico não mudou.');
});
function download(content,type,name){const u=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
$('#export').onclick=async()=>{if(!requireConsent())return;try{const b=await makeBackup(state);download(JSON.stringify(b),'application/json','precocerto-backup-'+new Date().toISOString().slice(0,10)+'.json');toast('Backup com verificação de integridade exportado.')}catch(e){toast('Backup não exportado: '+e.message)}};
function setView(v){$$(".tab").forEach(x=>{const active=x.dataset.view===v;x.classList.toggle("active",active);if(active)x.setAttribute("aria-current","page");else x.removeAttribute("aria-current")});$$(".view").forEach(x=>x.classList.toggle("active",x.id===v));$("#planningControls").hidden=!["list","market"].includes(v);$("#theme").hidden=v!=="list";$('#headerMenu').open=false;if(v==='market')renderMarket();if(v==='list')renderList();}
const guide=createGuide({hasConsent:consent,isReady:()=>!$("#app").inert&&$("#consent").classList.contains("hidden"),setView,getView:()=>$(".tab.active").dataset.view});

$$(".tab").forEach(b=>b.onclick=()=>setView(b.dataset.view));
const legal={terms:"<h3>Termos de Serviço</h3><p>O PreçoCerto é uma ferramenta de apoio ao planejamento e conferência de compras. O usuário deve confirmar os valores no estabelecimento e no documento fiscal.</p><p>Esta versão armazena dados localmente e não garante recuperação caso o armazenamento do navegador seja apagado.</p>",privacy:"<h3>Política de Privacidade</h3><p>Lista, orçamento, histórico e consentimento ficam no armazenamento local do navegador. Nesta versão, esses dados não são enviados a um servidor próprio.</p><p>A câmera é opcional: códigos e etiquetas são analisados no próprio aparelho. As fotos e o texto reconhecido não são enviados nem armazenados pelo aplicativo. Evite inserir informações pessoais desnecessárias. Uma futura versão com nuvem deverá ampliar esta política conforme a LGPD.</p>"};
$$("[data-legal]").forEach(b=>b.onclick=()=>{$("#legalTitle").textContent=b.dataset.legal==="terms"?"Termos de Serviço":"Política de Privacidade";$("#legal").innerHTML=legal[b.dataset.legal];$("#modal").classList.remove("hidden")});
$("#close").onclick=()=>$("#modal").classList.add("hidden");$("#modal").onclick=e=>{if(e.target===$("#modal"))$("#modal").classList.add("hidden")};
const syncConsent=()=>{$("#accept").disabled=!($("#agreeTerms").checked&&$("#readPrivacy").checked)};
$("#agreeTerms").onchange=$("#readPrivacy").onchange=syncConsent;
$("#declineConsent").onclick=()=>{$("#agreeTerms").checked=$("#readPrivacy").checked=false;syncConsent();$("#consentMessage").textContent="O acesso permanece bloqueado. Seus dados locais não foram apagados.";};
syncConsent();
$("#accept").onclick=()=>{if($("#accept").disabled)return;try{accept($("#agreeTerms").checked,$("#readPrivacy").checked)}catch(e){toast("Não foi possível salvar o aceite");return;}$("#consent").classList.add("hidden");$("#app").setAttribute("aria-hidden","false");$("#app").inert=false;retainUpgrade();if(!load()){$("#app").inert=true;return;}render();record("schema",{version:1}).catch(()=>toast("IndexedDB indisponível"));toast("Consentimento registrado.");guide.maybeShow()};
let installPrompt;addEventListener("beforeinstallprompt",e=>{e.preventDefault();installPrompt=e;$("#install").classList.remove("hidden")});$("#install").onclick=async()=>{if(installPrompt){installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;$("#install").classList.add("hidden")}};
$("#theme").onclick=()=>{if(!consent())return;const light=document.body.classList.toggle("light");try{localStorage.setItem("precocerto.portfolio.theme",light?"light":"dark")}catch{toast("Tema não salvo")}};

function renderWorkspace(){const select=$("#lists");select.replaceChildren();for(const name of [state.active,...state.lists.map(l=>l.name)]){const o=document.createElement("option");o.value=name;o.textContent=name;select.append(o)}select.value=state.active;$("#store").value=state.store||""}
function switchList(name){if(!requireConsent()||name===state.active)return;clearForm();const next=state.lists.find(l=>l.name===name)||{name,items:[],budget:0,store:""};state.lists=state.lists.filter(l=>l.name!==name);state.lists.push({name:state.active,items:state.items,budget:state.budget,store:state.store});Object.assign(state,{active:name,items:next.items,budget:next.budget,store:next.store||""});if(save())render()}
$("#lists").onchange=e=>switchList(e.target.value);
$("#newList").onclick=()=>{if(!requireConsent())return;const name=prompt("Nome da nova lista:")?.trim();if(!name||name.length>80||[state.active,...state.lists.map(l=>l.name)].includes(name))return;switchList(name)};
$('#deleteList').onclick=()=>{if(!requireConsent()||!confirm('Excluir esta lista? O histórico de compras será preservado.'))return;clearForm();const next=state.lists.shift();Object.assign(state,{active:next?.name||'Principal',items:next?.items||[],budget:next?.budget||0,store:next?.store||''});if(save()){render();toast('Lista excluída. Histórico preservado.')}};
$('#saveStore').onclick=()=>{if(!requireConsent())return;state.store=$('#store').value.trim();if(save())toast('Mercado salvo')};
let restoring=false;
function reloadAfterRestore(candidate){Object.assign(state,{lists:[],active:'Principal',store:'',sectors:[...SECTORS]},migrateState(candidate));clearForm();$('#restorePanel').classList.add('hidden');$('#app').inert=false;$('#app').setAttribute('aria-hidden','false');render();setView('history');}
async function restoreFile(e){
 const f=e.target.files[0];if(!f||!requireConsent()||restoring)return;
 restoring=true;
 try{
 if(f.size>MAX_BYTES)throw Error('Arquivo muito grande.');
 const b=await decodeBackup(await f.text()),r=summary(b.data);
 if(!confirm('Backup '+(b.verified?'com integridade verificada':'antigo, sem checksum')+': '+r.lists+' listas, '+r.items+' itens pendentes e '+r.purchases+' compras. Substituir os registros locais? A cópia anterior será preservada.'))return;
 if(!replaceWithRecovery(b.data,writeState)){toast('Este backup já está carregado.');return;}
 reloadAfterRestore(b.data);toast('Backup restaurado. Cópia anterior disponível.');
 }catch(err){toast('Backup rejeitado: '+err.message);$('#blockedStatus').textContent='Backup rejeitado: '+err.message}
 finally{restoring=false;e.target.value=''}
}
$('#restore').onchange=$('#restoreBlocked').onchange=restoreFile;
function rollback(){
 if(!requireConsent())return;try{
 const rec=getRecovery();if(!rec)throw Error('Nenhuma cópia anterior disponível.');
 const candidate=assertBackupState(JSON.parse(rec.raw)),r=summary(candidate);
 if(!confirm('Recuperar cópia de '+new Date(rec.date).toLocaleString('pt-BR')+' ('+r.purchases+' compras)? O estado atual será guardado para permitir voltar.'))return;
 if(!replaceWithRecovery(candidate,writeState,'antes da recuperação')){toast('Essa cópia já está carregada.');return;}
 reloadAfterRestore(candidate);toast('Cópia anterior recuperada.');
 }catch(e){toast(e.message);$('#blockedStatus').textContent=e.message}
}
$('#rollback').onclick=$('#rollbackBlocked').onclick=rollback;
$('#exportRaw').onclick=$('#downloadOriginal').onclick=()=>{if(requireConsent()){const raw=localStorage.getItem(DATA);if(raw!==null)download(raw,'application/json','precocerto-dados-originais.json')}};
$('#csv').onclick=()=>{if(!requireConsent())return;try{const rows=historyResults().map(({p})=>p);if(!rows.length)throw Error('Não há compras nos filtros selecionados.');download(csvReport(rows),'text/csv;charset=utf-8','precocerto-historico.csv')}catch(e){toast(e.message)}};
async function prepareOffline(){
 const out=$("#offlineState");const refresh=async()=>{
  try{
   if(!("serviceWorker"in navigator)||!("caches"in window)||!isSecureContext)throw Error();
   await navigator.serviceWorker.register("sw.js");
   const active=await navigator.serviceWorker.ready;
   const cache=await caches.open("precocerto-portfolio-v0.1-r1-"+active.scope);
   const requests=await cache.keys();
   const names=requests.map(r=>new URL(r.url).pathname.split("/").pop());
   const ready=["index.html","app.js","scanner.js","label-reader.js","shopping.js","backup.js","history-report.js","price-input.js","worker.min.js","tesseract-core-lstm.wasm.js","eng.traineddata.gz","storage.js","zxing-browser.min.js"].every(n=>names.includes(n));
   out.textContent=ready?"Offline pronto • "+(navigator.onLine?"online":"sem internet"):"Preparando arquivos offline…";
   $("#prepareOffline").hidden=ready;
  }catch{out.textContent="Offline ainda não preparado";$("#prepareOffline").hidden=false;}
 };
 $("#prepareOffline").onclick=async()=>{out.textContent="Preparando offline. Aguarde com internet…";await refresh()};
 addEventListener("online",refresh);addEventListener("offline",refresh);navigator.serviceWorker?.addEventListener("controllerchange",refresh);refresh();
}
function init(){ $("#app").inert=true;if(consent()){try{document.body.classList.toggle("light",localStorage.getItem("precocerto.portfolio.theme")==="light")}catch{}$("#consent").classList.add("hidden");$("#app").setAttribute("aria-hidden","false");retainUpgrade();if(load()){$("#app").inert=false;render();record("schema",{version:1}).catch(()=>toast("IndexedDB indisponível"));guide.maybeShow()}}else $("#consent").classList.remove("hidden");prepareOffline()}init();
})();
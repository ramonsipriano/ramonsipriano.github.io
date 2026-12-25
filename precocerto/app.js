import {accepted,accept,load as readState,save as writeState,record} from './storage.js?v=5.2';
import {line} from './money.js';
import {openScanner} from './scanner.js?v=6';
import {lookupProduct} from './scan-utils.js?v=6';
import {marketKey,marketOptions,dayKey,periodPurchases,comparePurchases} from './comparison.js?v=3';
import {createGuide} from './guide.js?v=4';
(()=>{"use strict";

const state={budget:0,items:[],history:[],lists:[],active:"Principal",store:""};const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const money=n=>Number(n||0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));
const consent=accepted;
const localId=()=>globalThis.crypto?.randomUUID?.()||String(Date.now()+Math.random());
const parsePrice=raw=>{ const v=String(raw).trim().replace(",","."); if(!/^\d+(?:\.\d{1,2})?$/.test(v))return null; const n=Number(v); return n<=1e9?n:null; };
function toast(m){let t=$("#toast");t.textContent=m;t.classList.add("show");clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove("show"),2400)}
function requireConsent(){if(!consent()){$("#consent").classList.remove("hidden");$("#app").setAttribute("aria-hidden","true");$("#app").inert=true;toast("Aceite os termos para salvar dados.");return false}return true}
function save(){try{writeState(state);return true}catch(e){toast(e.message);try{Object.assign(state,{lists:[],active:"Principal",store:""},readState());render()}catch{}return false}}
function load(){try{Object.assign(state,{lists:[],active:"Principal",store:""},readState());return true}catch(e){toast(e.message);return false}}
function render(){renderWorkspace();renderList();renderMarket();renderHistory();renderCompare();$("#budget").value=state.budget||""}
function renderList(){let c=$("#items");$("#empty").classList.toggle("hidden",state.items.length>0);c.innerHTML=state.items.map(i=>`<article class="item"><div><b>${esc(i.name)}</b><div class="meta">${esc(i.qty)} × ${money(i.expected)}${i.barcode?" • EAN "+esc(i.barcode):""}</div></div><div class="actions"><button data-edit="${esc(i.id)}">Editar</button><button class="danger" data-del="${esc(i.id)}">Excluir</button></div></article>`).join("")}
function renderMarket(){let total=state.items.reduce((s,i)=>s+line(i.qty,i.market),0)/100;$("#count").textContent=state.items.reduce((s,i)=>s+i.qty,0);$("#total").textContent=money(total);let r=state.budget-total;$("#remaining").textContent=money(r);$("#remaining").className=r<0?"positive":"negative";$("#marketEmpty").classList.toggle("hidden",!!state.items.length);$("#marketItems").innerHTML=state.items.map(i=>`<article class="item"><div class="marketRow"><div class="product"><b>${esc(i.name)}</b><div class="meta">${esc(i.qty)} ${esc(i.unit||"un")}</div></div><label>Prateleira<input data-id="${esc(i.id)}" data-field="shelf" type="number" min="0" step=".01" max="1000000000" value="${+i.shelf||0}"><button type="button" data-scan-price="shelf" data-product="${esc(i.id)}">🏷️ Ler etiqueta</button></label><label>Carrinho<input data-id="${esc(i.id)}" data-field="market" type="number" min="0" step=".01" max="1000000000" value="${+i.market||0}"><button type="button" data-scan-price="market" data-product="${esc(i.id)}">📷 Ler preço</button></label></div></article>`).join("")}
function renderHistory(){const paid=state.history.reduce((a,p)=>a+Math.round(p.total*100),0);$("#metrics").textContent="Total histórico: "+money(paid/100)+" • "+state.history.length+" compras";let c=$("#historyItems");$("#historyEmpty").classList.toggle("hidden",!!state.history.length);c.innerHTML=state.history.map(p=>{let d=p.items.reduce((s,i)=>s+(line(i.qty,i.checkout??i.market)-line(i.qty,i.shelf))/100,0);return`<article class="history"><div class="historyTop"><b>${esc(p.store||"Mercado não informado")} — ${esc(new Date(p.date).toLocaleString("pt-BR"))}</b><b>${money(p.total)}</b></div><div class="${d>0?"positive":"negative"}">Divergência prateleira × caixa: <b>${money(d)}</b></div><details><summary>Itens e conferência</summary>${p.items.map(i=>`<p>${esc(i.name)} · ${esc(i.qty)} ${esc(i.unit||"un")} · Prateleira ${money(i.shelf)} · Caixa ${money(i.checkout??i.market)} · Diferença ${money((line(i.qty,i.checkout??i.market)-line(i.qty,i.shelf))/100)}</p>`).join("")}</details></article>`}).join("")}
function fillCompareSelect(id,options,fallback){
 const select=$(id),old=select.value;
 select.replaceChildren();
 if(!options.length){const op=document.createElement("option");op.textContent="Nenhuma opção";op.value="";select.append(op);return;}
 for(const [value,label] of options){const op=document.createElement("option");op.value=value;op.textContent=label;select.append(op)}
 select.value=options.some(([v])=>v===old)?old:options[Math.min(fallback,options.length-1)][0];
}
const purchaseOptions=()=>state.history.map((p,i)=>[p.date+'|'+i,(p.store||"Mercado não informado")+" — "+new Date(p.date).toLocaleString("pt-BR")+" — "+money(p.total)+" (#"+(i+1)+")"]);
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
  return {labelA:label(a,ae),labelB:label(b,be),itemsA,itemsB};
 }
 const a=$("#comparePurchaseA"),b=$("#comparePurchaseB");
 if(!a.value||!b.value||a.value===b.value)throw Error("Finalize pelo menos duas compras e escolha compras diferentes.");
 const parse=v=>state.history[Number(v.split("|").at(-1))];
 const pa=parse(a.value),pb=parse(b.value);if(!pa||!pb)throw Error("Compra indisponível.");
 return {labelA:a.selectedOptions[0].textContent,labelB:b.selectedOptions[0].textContent,itemsA:[pa],itemsB:[pb]};
}
function showComparison({labelA,labelB,itemsA,itemsB}){
 if(!itemsA.length||!itemsB.length){compareNotice("Um dos grupos não possui compras registradas. Escolha outro mercado, período ou compra.");return}
 const r=comparePurchases(itemsA,itemsB),fmt=n=>money(n/100),pct=n=>n.toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2})+"%";
 const totalDelta=r.bTotal-r.aTotal;
 const relative=r.aTotal?Math.abs(totalDelta)/r.aTotal*100:null;
 const trend=totalDelta===0?"Mesmo total gasto":totalDelta>0?"B gastou "+fmt(totalDelta)+" a mais":"B gastou "+fmt(-totalDelta)+" a menos";
 const spending='<article class="card"><h3>Gasto registrado (cestas originais)</h3><div class="compareTotal"><div><small>A</small><p>'+esc(labelA)+'</p><b>'+fmt(r.aTotal)+'</b><span>'+r.aCount+' compra(s)</span></div><div><small>B</small><p>'+esc(labelB)+'</p><b>'+fmt(r.bTotal)+'</b><span>'+r.bCount+' compra(s)</span></div></div><p>'+trend+(relative!==null?' ('+pct(relative)+' em relação a A)':'')+'.</p><p class="compareNote">Os gastos podem ter quantidades e produtos diferentes. Esta diferença não significa que um grupo tenha preços menores.</p></article>';
 if(!r.common.length){$("#compareOutput").innerHTML=spending+'<article class="card"><h3>Não há itens equivalentes</h3><p>Não foi possível determinar economia de preços. Registre os mesmos produtos, com mesmo código de barras (ou mesmo nome quando não houver código) e mesma unidade nos dois grupos.</p></article>';return}
 const winner=r.winner==="a"?labelA:r.winner==="b"?labelB:null;
 const decision=winner?'<strong class="negative">'+esc(winner)+'</strong> teve menor custo na cesta equivalente.':'<strong>Empate na cesta equivalente.</strong>';
 const compare='<article class="card compareResult"><h3>Comparação justa — cesta equivalente</h3><p>'+decision+'</p><div class="compareTotal"><div><small>A</small><b>'+fmt(r.commonA)+'</b></div><div><small>B</small><b>'+fmt(r.commonB)+'</b></div></div><p>Economia: <strong>'+fmt(r.difference)+' ('+pct(r.savingPercent)+')</strong> em relação à cesta mais cara.</p><p class="compareNote">'+r.common.length+' produto(s) equivalente(s). Fora da cesta: '+r.excludedA+' tipo(s) só em A e '+r.excludedB+' só em B. Usa a menor quantidade registrada dos dois lados e o preço médio ponderado pago por unidade. Não inclui produtos sem equivalência nem quantidades excedentes.</p></article>';
 const rows='<article class="card"><h3>Preços por produto</h3><div class="compareRows">'+r.common.map(i=>'<div class="compareRow"><b>'+esc(i.name)+'</b>'+(i.barcode?'<span class="meta">Código: '+esc(i.barcode)+'</span>':'')+'<span class="meta">Qtd. comparada: '+esc(i.qty.toLocaleString("pt-BR"))+' '+esc(i.unit)+'</span><span class="meta">A: média '+fmt(i.unitA)+'/'+esc(i.unit)+' · cesta '+fmt(i.centsA)+'</span><span class="meta">B: média '+fmt(i.unitB)+'/'+esc(i.unit)+' · cesta '+fmt(i.centsB)+'</span><span class="meta">'+(i.centsA===i.centsB?'Empate':(i.centsA<i.centsB?'A':'B')+' mais barato em '+fmt(Math.abs(i.centsA-i.centsB)))+'</span></div>').join("")+'</div></article>';
 $("#compareOutput").innerHTML=compare+spending+rows;
}
$("#compareMode").addEventListener("change",()=>{comparisonMode();if(!state.history.length)compareNotice("Nenhuma compra finalizada. Registre compras no Modo Mercado para começar a comparar.")});
$("#compareForm").addEventListener("input",e=>{if(e.target.id!=="compareMode")$("#compareOutput").replaceChildren()});
$("#compareForm").addEventListener("submit",e=>{e.preventDefault();if(!requireConsent())return;try{showComparison(comparisonData())}catch(err){compareNotice(err.message)}});
$("#openCompare").onclick=()=>setView("compare");
$("#scanBarcode").onclick=()=>{if(!requireConsent())return;openScanner('barcode',code=>{
  $("#barcode").value=code;
  const known=lookupProduct(state,code);
  if(known){if(!$("#name").value.trim())$("#name").value=known.name;if($("#name").value===known.name)$("#unit").value=known.unit||'un';$("#productHint").textContent='Produto conhecido: '+known.name+'. Último preço registrado: '+money(known.checkout??known.shelf)+'. Confira o preço atual na etiqueta.';}
  else $("#productHint").textContent='Código novo: informe o nome e fotografe a etiqueta para preencher o preço.';
});};
$("#scanLabel").onclick=()=>{if(requireConsent())openScanner('label',v=>{$("#name").value=v.name;$("#barcode").value=v.barcode;$("#unit").value=v.unit;$("#expected").value=v.price.toFixed(2);$("#productHint").textContent="Etiqueta preenchida. Confira quantidade e preço; toque em Adicionar produto para salvar."})};
$("#scanExpected").onclick=()=>{if(requireConsent())openScanner('price',v=>{$("#expected").value=v.toFixed(2);$("#productHint").textContent='Preço lido e confirmado. Confira os dados e toque em Adicionar produto.';})};
$("#marketItems").addEventListener('click',e=>{const b=e.target.closest('[data-scan-price]');if(!b||!requireConsent())return;const id=b.dataset.product,field=b.dataset.scanPrice;
  openScanner('price',v=>{const i=state.items.find(x=>x.id===id);if(!i||!requireConsent()||!['market','shelf'].includes(field))return;i[field]=v;if(save()){renderMarket();toast('Preço confirmado e salvo.')}})
});
$("#form").addEventListener("submit",e=>{e.preventDefault();if(!requireConsent())return;let name=$("#name").value.trim();if(!name)return;let qty=Number($("#qty").value),expected=Math.max(0,+$("#expected").value||0);state.items.push({id:localId(),name,qty,expected,unit:$("#unit").value,barcode:$("#barcode").value.trim(),shelf:expected,market:expected});if(!save())return;e.target.reset();$("#productHint").textContent="O código identifica o produto. O preço vem da etiqueta e deve ser conferido.";$("#qty").value=1;render();toast("Produto adicionado.")});
$("#items").addEventListener("click",e=>{if(!requireConsent())return;let del=e.target.closest("[data-del]"),edit=e.target.closest("[data-edit]");if(del){state.items=state.items.filter(i=>i.id!==del.dataset.del);if(!save())return;render();toast("Produto removido.")}else if(edit){let i=state.items.find(x=>x.id===edit.dataset.edit);if(!i)return;let n=prompt("Nome:",i.name);if(n===null)return;let p=prompt("Preço esperado:",i.expected);if(p===null)return;const v=parsePrice(p);const clean=n.trim();if(v===null||clean.length>100){toast("Nome ou preço inválido.");return;}i.name=clean||i.name;if(i.shelf===i.expected)i.shelf=v;if(i.market===i.expected)i.market=v;i.expected=v;if(save())render();}});
$("#marketItems").addEventListener("change",e=>{let x=e.target;if(!x.dataset.field||!requireConsent())return;let i=state.items.find(a=>a.id===x.dataset.id);if(!i)return;const v=parsePrice(x.value);if(v===null){x.value=i[x.dataset.field];toast("Digite um preço válido.");return;}i[x.dataset.field]=v;if(save())renderMarket()});
$("#saveBudget").onclick=()=>{if(!requireConsent())return;const v=parsePrice($("#budget").value);if(v===null){toast("Digite um orçamento válido.");return;}state.budget=v;if(!save())return;renderMarket();toast("Orçamento salvo.")};
$("#clearList").onclick=()=>{if(!requireConsent()||!state.items.length)return;if(confirm("Limpar toda a lista?")){state.items=[];save();render()}};
$("#finish").onclick=()=>{
 if(!requireConsent()||!state.items.length){toast("Adicione produtos primeiro.");return;}
 const fields=$("#checkoutFields");
 fields.replaceChildren();
 for(const item of state.items){
   const label=document.createElement("label");
   label.append(document.createTextNode(item.name+" — "+item.qty+" "+item.unit));
   const input=document.createElement("input");
   input.type="number";input.inputMode="decimal";input.step=".01";input.min="0";input.max="1000000000";input.required=true;
   input.dataset.checkout=item.id;input.value=String(item.market);label.append(input);
   const b=document.createElement('button');b.type='button';b.textContent='📷 Ler preço do caixa';b.addEventListener('click',()=>{if(requireConsent())openScanner('price',v=>{input.value=v.toFixed(2)})});label.append(b);fields.append(label);
 }
 $("#checkoutDialog").showModal();
};
$("#cancelCheckout").onclick=()=>$("#checkoutDialog").close();
$("#checkoutForm").onsubmit=e=>{
 e.preventDefault();if(!requireConsent())return;
 const prices=new Map([...document.querySelectorAll("[data-checkout]")].map(x=>[x.dataset.checkout,parsePrice(x.value)]));
 if(state.items.some(i=>!prices.has(i.id)||prices.get(i.id)===null)){toast("Confira os preços informados.");return;}
 const items=state.items.map(i=>({...i,checkout:prices.get(i.id)}));
 const total=items.reduce((sum,i)=>sum+line(i.qty,i.checkout),0)/100;
 state.history.unshift({store:state.store,date:new Date().toISOString(),total,items});
 state.items=[];state.budget=0;
 if(!save())return;
 $("#checkoutDialog").close();render();setView("history");toast("Compra salva no histórico.");
};
$("#loadSample").onclick=()=>{
 if(!requireConsent())return;
 const name="Exemplo fictício";
 if([state.active,...state.lists.map(l=>l.name)].includes(name)){toast("A lista de exemplo já existe.");return;}
 const sample=[["Arroz 5 kg",1,25.9,27.9,"un"],["Leite integral",2,4.69,4.69,"L"],["Banana",1.25,6.4,6.4,"kg"]];
 state.lists.push({name,budget:55,store:"Mercado fictício",items:sample.map(([description,qty,shelf,market,unit])=>({id:localId(),name:description,qty,shelf,market,expected:shelf,unit,barcode:""}))});
 switchList(name);setView("market");
};
$("#export").onclick=()=>{if(!requireConsent())return;let b=new Blob([JSON.stringify(state,null,2)],{type:"application/json"}),u=URL.createObjectURL(b),a=document.createElement("a");a.href=u;a.download=`precocerto-backup-${new Date().toISOString().slice(0,10)}.json`;a.click();URL.revokeObjectURL(u)};
function setView(v){$$(".tab").forEach(x=>{const active=x.dataset.view===v;x.classList.toggle("active",active);if(active)x.setAttribute("aria-current","page");else x.removeAttribute("aria-current")});$$(".view").forEach(x=>x.classList.toggle("active",x.id===v));$("#planningControls").hidden=!["list","market"].includes(v)}
const guide=createGuide({hasConsent:consent,isReady:()=>!$("#app").inert&&$("#consent").classList.contains("hidden"),setView,getView:()=>$(".tab.active").dataset.view});

$$(".tab").forEach(b=>b.onclick=()=>setView(b.dataset.view));
const legal={terms:"<h3>Termos de Serviço</h3><p>O PreçoCerto é uma ferramenta de apoio ao planejamento e conferência de compras. O usuário deve confirmar os valores no estabelecimento e no documento fiscal.</p><p>Esta versão armazena dados localmente e não garante recuperação caso o armazenamento do navegador seja apagado.</p>",privacy:"<h3>Política de Privacidade</h3><p>Lista, orçamento, histórico e consentimento ficam no armazenamento local do navegador. Nesta versão, esses dados não são enviados a um servidor próprio.</p><p>A câmera é opcional: códigos e etiquetas são analisados no próprio aparelho. As fotos e o texto reconhecido não são enviados nem armazenados pelo aplicativo. Evite inserir informações pessoais desnecessárias. Uma futura versão com nuvem deverá ampliar esta política conforme a LGPD.</p>"};
$$("[data-legal]").forEach(b=>b.onclick=()=>{$("#legalTitle").textContent=b.dataset.legal==="terms"?"Termos de Serviço":"Política de Privacidade";$("#legal").innerHTML=legal[b.dataset.legal];$("#modal").classList.remove("hidden")});
$("#close").onclick=()=>$("#modal").classList.add("hidden");$("#modal").onclick=e=>{if(e.target===$("#modal"))$("#modal").classList.add("hidden")};
const syncConsent=()=>{$("#accept").disabled=!($("#agreeTerms").checked&&$("#readPrivacy").checked)};
$("#agreeTerms").onchange=$("#readPrivacy").onchange=syncConsent;
$("#declineConsent").onclick=()=>{$("#agreeTerms").checked=$("#readPrivacy").checked=false;syncConsent();$("#consentMessage").textContent="O acesso permanece bloqueado. Seus dados locais não foram apagados.";};
syncConsent();
$("#accept").onclick=()=>{if($("#accept").disabled)return;try{accept($("#agreeTerms").checked,$("#readPrivacy").checked)}catch(e){toast("Não foi possível salvar o aceite");return;}$("#consent").classList.add("hidden");$("#app").setAttribute("aria-hidden","false");$("#app").inert=false;if(!load()){$("#app").inert=true;return;}render();record("schema",{version:1}).catch(()=>toast("IndexedDB indisponível"));toast("Consentimento registrado.");guide.maybeShow()};
let installPrompt;addEventListener("beforeinstallprompt",e=>{e.preventDefault();installPrompt=e;$("#install").classList.remove("hidden")});$("#install").onclick=async()=>{if(installPrompt){installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;$("#install").classList.add("hidden")}};
$("#theme").onclick=()=>{if(!consent())return;const light=document.body.classList.toggle("light");try{localStorage.setItem("precocerto.portfolio.theme",light?"light":"dark")}catch{toast("Tema não salvo")}};

function renderWorkspace(){const select=$("#lists");select.replaceChildren();for(const name of [state.active,...state.lists.map(l=>l.name)]){const o=document.createElement("option");o.value=name;o.textContent=name;select.append(o)}select.value=state.active;$("#store").value=state.store||""}
function switchList(name){if(!requireConsent()||name===state.active)return;const next=state.lists.find(l=>l.name===name)||{name,items:[],budget:0,store:""};state.lists=state.lists.filter(l=>l.name!==name);state.lists.push({name:state.active,items:state.items,budget:state.budget,store:state.store});Object.assign(state,{active:name,items:next.items,budget:next.budget,store:next.store||""});if(save())render()}
$("#lists").onchange=e=>switchList(e.target.value);
$("#newList").onclick=()=>{if(!requireConsent())return;const name=prompt("Nome da nova lista:")?.trim();if(!name||name.length>80||[state.active,...state.lists.map(l=>l.name)].includes(name))return;switchList(name)};
$("#saveStore").onclick=()=>{if(!requireConsent())return;state.store=$("#store").value.trim();if(save())toast("Mercado salvo")};
$("#restore").onchange=async e=>{const f=e.target.files[0];if(!f||!requireConsent())return;try{if(f.size>5000000)throw Error("Arquivo muito grande");const candidate=JSON.parse(await f.text());if(!confirm("Substituir dados atuais pelo backup?"))return;writeState(candidate);Object.assign(state,{lists:[],active:"Principal",store:""},Object.fromEntries(Object.entries(candidate).filter(([k])=>["budget","items","history","lists","active","store"].includes(k))));render();toast("Backup restaurado")}catch(err){toast("Backup rejeitado: "+err.message)}finally{e.target.value=""}};
$("#csv").onclick=()=>{if(!requireConsent())return;const quote=v=>'"'+String(v).replace(/^[\s]*[=+@-]/,"'$&").replaceAll('"','""')+'"';const rows=[["Data","Mercado","Produto","Quantidade","Unidade","Prateleira","Caixa","Total cobrado"],...state.history.flatMap(p=>p.items.map(i=>[p.date,p.store||"",i.name,i.qty,i.unit||"un",i.shelf,i.checkout??i.market,line(i.qty,i.checkout??i.market)/100]))];const u=URL.createObjectURL(new Blob(["\ufeff"+rows.map(r=>r.map(quote).join(";")).join("\r\n")],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=u;a.download="precocerto.csv";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};

async function prepareOffline(){
 const out=$("#offlineState");const refresh=async()=>{
  try{
   if(!("serviceWorker"in navigator)||!("caches"in window)||!isSecureContext)throw Error();
   await navigator.serviceWorker.register("sw.js");
   const active=await navigator.serviceWorker.ready;
   const cache=await caches.open("precocerto-portfolio-v6-"+active.scope);
   const requests=await cache.keys();
   const names=requests.map(r=>new URL(r.url).pathname.split("/").pop());
   const ready=["index.html","app.js","scanner.js","label-reader.js","worker.min.js","tesseract-core-lstm.wasm.js","eng.traineddata.gz","storage.js","zxing-browser.min.js"].every(n=>names.includes(n));
   out.textContent=ready?"Offline pronto • "+(navigator.onLine?"online":"sem internet"):"Preparando arquivos offline…";
   $("#prepareOffline").hidden=ready;
  }catch{out.textContent="Offline ainda não preparado";$("#prepareOffline").hidden=false;}
 };
 $("#prepareOffline").onclick=async()=>{out.textContent="Preparando offline. Aguarde com internet…";await refresh()};
 addEventListener("online",refresh);addEventListener("offline",refresh);navigator.serviceWorker?.addEventListener("controllerchange",refresh);refresh();
}
function init(){ $("#app").inert=true;if(consent()){try{document.body.classList.toggle("light",localStorage.getItem("precocerto.portfolio.theme")==="light")}catch{}$("#consent").classList.add("hidden");$("#app").setAttribute("aria-hidden","false");if(load()){$("#app").inert=false;render();record("schema",{version:1}).catch(()=>toast("IndexedDB indisponível"));guide.maybeShow()}}else $("#consent").classList.remove("hidden");prepareOffline()}init();
})();
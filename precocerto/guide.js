// Tour apenas de navegação. Nunca chama ações de cadastro, câmera, checkout ou gravação de compra.
export const GUIDE_KEY='precocerto.portfolio.guide.v4';
export const STEPS=Object.freeze([
 {view:'list',target:'#form',title:'1. Monte sua lista de compras',text:'Escolha um setor e escreva o produto. Quantidade, unidade e preço previsto são opcionais dentro de Mais opções. Só os setores usados aparecem.',where:'Onde encontrar: aba Lista, em Minha lista.'},
 {view:'market',target:'#market .summary',title:'2. Acompanhe os preços no mercado',text:'No Modo Mercado, marque os produtos colocados no carrinho. Digite apenas os números do preço (ex.: 9223 → 92,23); o total indica quando faltam valores. Use − e + para ajustar a quantidade ou digite o peso. Abra os detalhes de cada produto com +; recolha com −.',where:'Onde encontrar: aba Modo Mercado.'},
 {view:'market',target:'.marketSettings',title:'3. Leia códigos e preços',text:'Abra Mais opções do mercado para escanear códigos, ou use Ler etiqueta completa para usar a câmera ou uma foto. Escolha e confirme o valor. Se a leitura falhar, digite manualmente.',where:'Onde encontrar: aba Modo Mercado, em Mais opções do mercado e nos botões de câmera de cada produto.'},
 {view:'market',target:'#finish',title:'4. Confira o caixa e finalize',text:'Toque em Finalizar compra, informe o mercado e confirme os preços conhecidos. Os demais ficam sem preço. Só os itens marcados entram no histórico; os pendentes continuam na lista.',where:'Onde encontrar: aba Modo Mercado, botão Finalizar compra.'},
 {view:'compare',target:'#compareForm',title:'5. Revise e compare suas compras',text:'O Histórico reúne compras finalizadas e permite exportar uma cópia. Em Comparar, escolha mercados, dias/períodos ou compras específicas; veja diferenças de preços e economia da cesta equivalente.',where:'Onde encontrar: abas Histórico e Comparar.'}
]);

export function createGuide({hasConsent,isReady,setView,getView,doc=document,storage=globalThis.localStorage,win=window}){
 const $=id=>doc.getElementById(id);
 const dialog=$('guideDialog'),help=$('guideHelp'),title=$('guideTitle'),text=$('guideText'),where=$('guideWhere'),count=$('guideCounter'),progress=$('guideProgress'),back=$('guideBack'),next=$('guideNext'),skip=$('guideSkip');
 let step=0,previousView='list',previousScroll=0,highlight=null,active=false;
 const seen=()=>{try{return storage.getItem(GUIDE_KEY)==='seen'}catch{return false}};
 function unhighlight(){highlight?.classList.remove('guideHighlight');highlight=null}
 function draw(){
  const s=STEPS[step];unhighlight();setView(s.view);
  highlight=doc.querySelector(s.target);highlight?.classList.add('guideHighlight');
  count.textContent='Passo '+(step+1)+' de '+STEPS.length;progress.value=step+1;
  title.textContent=s.title;text.textContent=s.text;where.textContent=s.where;
  back.disabled=step===0;next.textContent=step===STEPS.length-1?'Concluir':'Próximo';
  highlight?.scrollIntoView?.({block:'center',behavior:'instant'});
  title.focus?.({preventScroll:true});
 }
 function show(){
  if(active||dialog.open||!hasConsent()||!isReady()||typeof dialog.showModal!=='function')return false;
  previousView=getView();previousScroll=win.scrollY||0;step=0;active=true;
  try{draw();dialog.showModal();title.focus({preventScroll:true});return true}
  catch{active=false;unhighlight();setView(previousView);win.scrollTo?.(0,previousScroll);return false}
 }
 function finalize(){
  if(!active)return;
  active=false;
  try{storage.setItem(GUIDE_KEY,'seen')}catch{}
  unhighlight();setView(previousView);help.focus?.({preventScroll:true});win.scrollTo?.(0,previousScroll);
 }
 function dismiss(){if(dialog.open)dialog.close();finalize()}
 next.addEventListener('click',()=>{if(!active)return;if(step===STEPS.length-1)dismiss();else{step++;draw()}});
 back.addEventListener('click',()=>{if(active&&step>0){step--;draw()}});
 skip.addEventListener('click',dismiss);
 dialog.addEventListener('cancel',event=>{event.preventDefault();dismiss()});
 dialog.addEventListener('close',finalize);
 help.addEventListener('click',show);
 return {maybeShow:()=>seen()?false:show(),show};
}

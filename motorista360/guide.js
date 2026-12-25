// Tutorial local, independente do banco, sem alterar veículos, jornadas ou lançamentos.
export const GUIDE_KEY = 'guide.v1';
export const GUIDE_STEPS = Object.freeze([
 Object.freeze({route:'Veículos + Custo por KM',title:'1. Prepare seu veículo',desc:'Comece cadastrando um veículo fictício. Depois, ajuste os custos para ter uma estimativa mais próxima da realidade.',steps:['Abra o menu Veículos e cadastre marca/modelo e custos estimados.','Abra Custo por KM, informe combustível, consumo, manutenção, despesas e quilômetros mensais; salve o cálculo.','O custo por km ajuda a avaliar corridas e entender se o trabalho compensa.']}),
 Object.freeze({route:'Jornada',title:'2. Controle sua jornada',desc:'Registre quando começa e termina o trabalho para saber quanto rodou e seu resultado.',steps:['Em Jornada, escolha seu veículo, informe o hodômetro inicial e toque em Iniciar jornada.','Se precisar, use Pausar e Retomar. No fim, informe o hodômetro final e os km particulares/remunerados.','Confira o fechamento em Detalhes ou Relatórios.']}),
 Object.freeze({route:'Financeiro',title:'3. Anote receitas e despesas',desc:'Durante a jornada, use o financeiro para acompanhar o dinheiro que entrou e o que saiu.',steps:['Escolha o tipo de lançamento, valor e descrição.','Receita gerada e recebimento são diferentes: não registre a mesma entrada como nova receita.','Ao encerrar a jornada, confira o resultado econômico e fluxo de caixa em Início e Relatórios.']}),
 Object.freeze({route:'Calculadora',title:'4. Avalie uma corrida',desc:'Antes de decidir se uma oferta compensa, faça uma simulação com o veículo estacionado.',steps:['Informe valor oferecido, distância até o passageiro, km da corrida e tempo total.','Ajuste os custos por km e suas metas, se necessário.','Toque em Calcular e veja a previsão de resultado econômico e o valor mínimo.']}),
 Object.freeze({route:'Combustíveis',title:'5. Compare gasolina e etanol',desc:'Descubra qual combustível custa menos para seu veículo flex antes de abastecer.',steps:['Informe os dois preços por litro.','Para maior precisão, informe o rendimento real com cada combustível e a distância planejada. Sem rendimentos, a comparação estima 70%.','Veja a economia percentual e, com consumos informados, a economia em reais. Use Backup para proteger o histórico.']})
]);
export function createGuide({dialog,opener,title,description,route,steps,progress,counter,back,next,skip,storage,doc,allowed}) {
 let index=0,lastFocus=null,seenThisSession=false;
 const canOpen=()=>allowed()&&typeof dialog.showModal==='function';
 const seen=()=>{try{return seenThisSession||storage.getItem(GUIDE_KEY)==='seen'}catch{return seenThisSession}};
 function markSeen(){seenThisSession=true;try{storage.setItem(GUIDE_KEY,'seen')}catch{/* Guia nunca impede o funcionamento da aplicação. */}}
 function render(){
  const item=GUIDE_STEPS[index];title.textContent=item.title;description.textContent=item.desc;route.textContent='Onde encontrar: '+item.route;
  counter.textContent='Passo '+(index+1)+' de '+GUIDE_STEPS.length;progress.value=index+1;progress.max=GUIDE_STEPS.length;
  steps.replaceChildren(...item.steps.map(text=>{const li=doc.createElement('li');li.textContent=text;return li}));
  back.disabled=index===0;next.textContent=index===GUIDE_STEPS.length-1?'Concluir':'Próximo';
  dialog.scrollTop=0;
 }
 function open(){
  if(!canOpen()||dialog.open)return false;
  lastFocus=doc.activeElement;index=0;render();dialog.showModal();title.focus();return true;
 }
 function finish(){if(!dialog.open)return;markSeen();dialog.close()}
 opener.addEventListener('click',open);
 back.addEventListener('click',()=>{if(!dialog.open||!index)return;index--;render();title.focus()});
 next.addEventListener('click',()=>{if(!dialog.open)return;if(index===GUIDE_STEPS.length-1){finish();return}index++;render();title.focus()});
 skip.addEventListener('click',finish);
 // Escape equivale a pular; o botão Guia rápido sempre permite rever.
 dialog.addEventListener('cancel',e=>{e.preventDefault();finish()});
 dialog.addEventListener('close',()=>{if(lastFocus?.isConnected){lastFocus.focus({preventScroll:true})}else if(opener.isConnected){opener.focus({preventScroll:true})}lastFocus=null});
 return Object.freeze({start(){opener.disabled=!canOpen();if(canOpen()&&!seen())return open();return false},open});
}

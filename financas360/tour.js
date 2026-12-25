// A first-use, optional walkthrough. No financial records or profile data are written.
export const TOUR_KEY='f360.tour.v1';
export const STEPS=Object.freeze([
 Object.freeze({view:'accounts',icon:'▤',title:'1. Contas e saldos',description:'Comece cadastrando as contas que você usa: carteira, banco ou conta digital.',instruction:'Em Contas bancárias, informe o saldo inicial. É apenas o dinheiro que você já tinha, não uma receita nova.'}),
 Object.freeze({view:'income',icon:'↑',title:'2. Dinheiro entrando',description:'Registre o que vai receber ou o dinheiro que já entrou.',instruction:'Em Receitas, use Recebimento imediato depois que o dinheiro chegar. Se ainda não recebeu, cadastre uma conta a receber e confirme depois.'}),
 Object.freeze({view:'expense',icon:'↓',title:'3. Dinheiro saindo',description:'Organize o que precisa pagar e o que já pagou.',instruction:'Em Despesas, cadastre a conta com vencimento. Use Pagamento imediato para gastos realizados e Pagar para quitar uma conta prevista.'}),
 Object.freeze({view:'savings',icon:'◇',title:'4. Reserva automática',description:'Acompanhe quanto está reservando para suas metas e imprevistos.',instruction:'A Poupança separa 20% dos recebimentos por padrão, ajustável em Configurações. É uma reserva virtual: o aplicativo não movimenta dinheiro no banco.'}),
 Object.freeze({view:'planner',icon:'◉',title:'5. Planejamento e limite diário',description:'Veja o que pode gastar com segurança e antecipe contas que podem apertar o orçamento.',instruction:'Em Planejamento, acompanhe o limite diário estimado, a divisão 50/30/20 e o calendário de risco. Em Importar extratos, no menu, revise arquivos OFX, CSV e PDF digital antes de registrar.'})
]);
export function bindTour({dialog,progress,title,description,instruction,icon,previous,next,skip,steps=STEPS,read,write,allowed,onFinish=()=>{}}){
 let idx=0,handled=false,seenInSession=false,returnFocus=null;
 function seen(){try{return seenInSession||read(TOUR_KEY)==='seen'}catch{return seenInSession}}
 function paint(){const step=steps[idx];progress.textContent='Passo '+(idx+1)+' de '+steps.length;title.textContent=step.title;description.textContent=step.description;instruction.textContent=step.instruction;icon.textContent=step.icon;previous.disabled=idx===0;next.textContent=idx===steps.length-1?'Concluir':'Próximo →'}
 function close(mark){if(!dialog.open)return;handled=true;if(mark){seenInSession=true;try{write(TOUR_KEY,'seen')}catch{}}dialog.close();if(returnFocus?.isConnected)returnFocus.focus();onFinish(mark)}
 function open(force=false,trigger=null){if(!allowed()||dialog.open||(!force&&seen()))return false;idx=0;handled=false;returnFocus=trigger;paint();dialog.showModal();title.focus();return true}
 previous.addEventListener('click',()=>{if(!dialog.open||!allowed())return;if(idx>0){idx--;paint();title.focus()}});
 next.addEventListener('click',()=>{if(!dialog.open||!allowed())return;if(idx===steps.length-1){close(true);return}idx++;paint();title.focus()});
 skip.addEventListener('click',()=>close(true));
 dialog.addEventListener('cancel',e=>{e.preventDefault();close(true)});
 dialog.addEventListener('close',()=>{if(!handled){onFinish(false)}handled=false});
 return {start:open,interrupt:()=>close(false),isSeen:seen};
}

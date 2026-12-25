// Presentation only: the comparison's calculations stay in comparison.js.
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));
const currency=c=>Number(c/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const percent=n=>Number(n).toLocaleString('pt-BR',{maximumFractionDigits:2})+'%';
const count=n=>Number(n).toLocaleString('pt-BR');
const purchases=n=>count(n)+(n===1?' compra':' compras');
function tile(label,price,detail,lowest=false){
 return '<div class="priceTile'+(lowest?' bestPrice':'')+'"><span class="marketName">'+esc(label)+'</span><strong class="priceAmount">'+currency(price)+'</strong><span class="tileDetail">'+esc(detail)+'</span>'+(lowest?'<span class="bestBadge">✓ Menor preço</span>':'')+'</div>';
}
export function comparisonMarkup(r,first,second){
 const labels=[String(first),String(second)];
 const unknown=(r.unknownA||0)+(r.unknownB||0);
 const note=unknown?'<p class="compareNote">Há '+count(unknown)+' registros sem valor confirmado; eles não entram no cálculo. Os totais registrados são parciais.</p>':'';
 const spending='<details class="card comparisonDetails"><summary>Ver totais das compras registradas</summary><div class="pricePair">'+tile(first,r.aTotal,purchases(r.aCount))+tile(second,r.bTotal,purchases(r.bCount))+'</div><p class="compareNote">Esses totais podem incluir itens e quantidades diferentes. Não indicam, por si só, qual opção vende mais barato.</p>'+note+'</details>';
 if(!r.common.length)return '<article class="card noMatch"><h3>Não há produtos equivalentes</h3><p>Registre os mesmos produtos com preços confirmados, o mesmo código de barras (ou nome quando não houver código) e a mesma unidade para descobrir onde economizar.</p></article>'+spending;
 const winner=r.winner==='a'?first:r.winner==='b'?second:null;
 const summary='<article class="card compareResult comparisonHero"><small>RESULTADO DA CESTA EQUIVALENTE</small><h3>'+ (winner?'Mais econômico: '+esc(winner):'Empate entre as opções')+'</h3>'+
 '<div class="savingHero"><span>'+ (winner?'Economia estimada':'Diferença')+'</span><strong>'+currency(r.difference)+'</strong>'+(winner?'<span class="savingPercent">'+percent(r.savingPercent)+' a menos que a cesta mais cara</span>':'')+'</div>'+
 '<div class="pricePair">'+tile(first,r.commonA,'Total comparável',r.winner==='a')+tile(second,r.commonB,'Total comparável',r.winner==='b')+'</div>'+
 '<p class="compareNote">'+count(r.common.length)+' '+(r.common.length===1?'produto comparável':'produtos comparáveis')+' • mesmas quantidades.</p><details class="methodDetails"><summary>Como o cálculo funciona</summary><p class="compareNote">A comparação usa o preço médio ponderado pago no caixa e a menor quantidade comprada nas duas opções. Itens sem equivalência não entram no cálculo: '+count(r.excludedA)+' apenas em '+esc(first)+'; '+count(r.excludedB)+' apenas em '+esc(second)+'. Quantidades excedentes também são excluídas.</p></details></article>';
 const cards=r.common.map(i=>{
  const pick=i.centsA===i.centsB?null:i.centsA<i.centsB?0:1;
  const saving=Math.abs(i.centsA-i.centsB),max=Math.max(i.centsA,i.centsB),ratio=max?saving/max*100:0;
  const quantity=count(i.qty)+' '+esc(i.unit);
  return '<article class="productCompare"><div class="productCompareHead"><div><h4>'+esc(i.name)+'</h4><span class="compareNote">'+quantity+' em cada opção</span></div><span class="productOutcome'+(pick===null?' tied':'')+'">'+(pick===null?'Mesmo preço':'Economize '+currency(saving))+'</span></div>'+
   '<div class="pricePair">'+tile(first,i.unitA,'por '+i.unit+' • '+currency(i.centsA)+' no total',pick===0)+tile(second,i.unitB,'por '+i.unit+' • '+currency(i.centsB)+' no total',pick===1)+'</div>'+
   '<p class="productVerdict">'+(pick===null?'Nenhuma diferença para esta quantidade.':'<strong>'+esc(labels[pick])+'</strong> • '+percent(ratio)+' mais barato para a quantidade comparada.')+'</p>'+
   (i.barcode?'<p class="compareNote productBarcode">Código: '+esc(i.barcode)+'</p>':'')+'</article>';
 }).join('');
 return summary+'<section class="comparisonProducts"><h3>Qual compensa por produto?</h3><p class="compareNote">O destaque verde indica a opção mais econômica; os valores são do seu histórico.</p>'+cards+'</section>'+spending;
}

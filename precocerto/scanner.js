import {priceCandidates,isGTIN} from './scan-utils.js?v=6';
import {findYellow,regionBoxes,interpretLabel} from './label-reader.js?v=6';
const $=id=>document.getElementById(id);
const dialog=$('scanDialog'),video=$('scanVideo'),file=$('scanFile'),status=$('scanStatus'),result=$('scanResult'),choices=$('scanChoices'),confirm=$('scanConfirm'),camera=$('scanCamera'),capture=$('scanCapture'),raw=$('scanRaw');
const base=new URL('./',import.meta.url);
const frame=$('scanFrame'),preview=$('scanPreview'),whole=$('scanWhole'),region=$('scanRegion'),fields=$('labelFields');
const labelName=$('labelName'),labelCode=$('labelCode'),labelUnit=$('labelUnit'),labelInfo=$('labelInfo');
let mode='barcode',callback=null,stream=null,timer=null,epoch=0,busy=false,photoImage=null,photoURL=null;
let worker=null,workerPending=null,workerVersion=0,idleTimer=null,readingToken=null;
function clearPhoto(){if(photoURL)URL.revokeObjectURL(photoURL);photoURL=null;photoImage=null;preview.removeAttribute('src');preview.hidden=true;whole.hidden=true;region.hidden=true;frame.hidden=true;}
function showFrame(){frame.hidden=false;frame.classList.toggle('price-frame',mode!=='barcode');frame.classList.toggle('label-frame',mode==='label');}
function warmWorker(){
  clearTimeout(idleTimer);
  if(workerPending)return workerPending;
  const version=++workerVersion;
  workerPending=Promise.resolve().then(()=>globalThis.Tesseract.createWorker('eng',1,{
    workerPath:new URL('worker.min.js',base).href,corePath:new URL('tesseract-core-lstm.wasm.js',base).href,langPath:base.href,
    workerBlobURL:false,cacheMethod:'write',cachePath:'precocerto-v6-eng',errorHandler:e=>{if(readingToken===epoch&&dialog.open&&busy)note('Falha no reconhecimento local: '+String(e).slice(0,160));},
    logger:m=>{if(version===workerVersion&&readingToken===epoch&&dialog.open&&busy)note(m.status==='recognizing text'?'Lendo preço… '+Math.round(m.progress*100)+'%':'Preparando leitor local…');}
  })).then(w=>{if(version!==workerVersion){w.terminate().catch(()=>{});throw Error('Leitura cancelada');}worker=w;return w;}).catch(e=>{if(version===workerVersion)workerPending=null;throw e;});
  workerPending.catch(()=>{});return workerPending;
}
function keepWarm(){clearTimeout(idleTimer);idleTimer=setTimeout(stopWorker,120000);}

const reader=()=>new globalThis.ZXingBrowser.BrowserMultiFormatOneDReader();
function note(text){status.textContent=text}
function stopCamera(){clearTimeout(timer);timer=null; if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;video.pause();video.srcObject=null;video.hidden=true;capture.hidden=true;camera.disabled=false;if(!photoImage)frame.hidden=true;}
function stopWorker(){clearTimeout(idleTimer);workerVersion++;readingToken=null;workerPending=null;if(worker){worker.terminate().catch(()=>{});worker=null}}
function reset(){epoch++;$('scanTest').disabled=false;if(busy)stopWorker();else keepWarm();busy=false;readingToken=null;stopCamera();clearPhoto();file.disabled=false;file.value='';result.value='';labelName.value='';labelCode.value='';labelUnit.value='un';labelInfo.textContent='';fields.hidden=true;choices.replaceChildren();raw.textContent='';raw.hidden=true;confirm.disabled=true;result.hidden=true; $('scanResultLabel').hidden=true;}
function showValue(value){ result.hidden=false;$('scanResultLabel').hidden=false;result.value=String(value);if(mode==='label')fields.hidden=false;confirm.disabled=!valid(value); }
function valid(value){if(mode==='barcode')return isGTIN(String(value).trim());if(mode==='label'&&(!labelName.value.trim()||(labelCode.value.trim()&&!isGTIN(labelCode.value.trim()))))return false;return /^\d+(?:[.,]\d{1,2})?$/.test(String(value).trim())&&Number(String(value).replace(',','.'))<=1e9;}
// The central price band corresponds exactly to the visible guide (object-fit: cover).
function canvasFor(source,{crop=false,limit=1200,enhance=false}={}){
  const w=source.videoWidth||source.naturalWidth||source.width,h=source.videoHeight||source.naturalHeight||source.height;
  if(!w||!h)throw Error('Imagem vazia');
  let x=0,y=0,sw=w,sh=h;
  if(crop){
    const aspect=16/9;
    if(w/h>aspect){sw=h*aspect;x=(w-sw)/2;}else{sh=w/aspect;y=(h-sh)/2;}
    x+=sw*.04;y+=sh*.25;sw*=.92;sh*=.50;
  }
  const ratio=Math.min(2,limit/Math.max(sw,sh));const c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(sw*ratio));c.height=Math.max(1,Math.round(sh*ratio));
  const ctx=c.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
  ctx.drawImage(source,x,y,sw,sh,0,0,c.width,c.height);
  if(enhance){
    const image=ctx.getImageData(0,0,c.width,c.height),d=image.data,hist=new Uint32Array(256);
    for(let i=0;i<d.length;i+=4){const v=Math.round(.299*d[i]+.587*d[i+1]+.114*d[i+2]);hist[v]++;d[i]=d[i+1]=d[i+2]=v;}
    const cut=c.width*c.height*.03;let lo=0,hi=255,sum=0;
    while(lo<255&&(sum+=hist[lo])<cut)lo++;sum=0;
    while(hi>0&&(sum+=hist[hi])<cut)hi--;
    if(hi-lo>35){for(let i=0;i<d.length;i+=4){const v=Math.round(Math.max(0,Math.min(255,(d[i]-lo)*255/(hi-lo))));d[i]=d[i+1]=d[i+2]=v;}}
    ctx.putImageData(image,0,0);
  }
  return c;
}
function cropRegion(c,box,angle=0,limit=1400){
 const x=box.x*c.width,y=box.y*c.height,w=box.w*c.width,h=box.h*c.height;
 const k=Math.min(1.8,limit/Math.max(w,h)),r=-angle*Math.PI/180;
 const out=document.createElement('canvas');out.width=Math.ceil((Math.abs(w*Math.cos(r))+Math.abs(h*Math.sin(r)))*k);out.height=Math.ceil((Math.abs(w*Math.sin(r))+Math.abs(h*Math.cos(r)))*k);
 const ctx=out.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#fff';ctx.fillRect(0,0,out.width,out.height);ctx.translate(out.width/2,out.height/2);ctx.rotate(r);ctx.drawImage(c,x,y,w,h,-w*k/2,-h*k/2,w*k,h*k);return out;
}
function locateRegions(c){
 const reduced=canvasFor(c,{limit:200});const ctx=reduced.getContext('2d');const pixels=ctx.getImageData(0,0,reduced.width,reduced.height);
 return regionBoxes(findYellow(pixels.data,reduced.width,reduced.height));
}
function displayLabel(data,text){
 labelName.value=data.name;labelCode.value=data.barcode;labelUnit.value=data.unit;
 labelInfo.textContent=[data.size?'Embalagem identificada: '+data.size:'',data.reference!==null?'Preço de referência: '+data.reference.toLocaleString('pt-BR',{style:'currency',currency:'BRL'})+' por '+(data.referenceUnit||'un'):'',data.barcode?'GTIN válido (confira na etiqueta)':'Código não validado: confira ou deixe em branco.'].filter(Boolean).join(' • ');
 raw.textContent=text?'Texto lido: '+text:'Nenhum texto reconhecido.';raw.hidden=!text;
}
function addChoices(values){
 for(const v of values){const b=document.createElement('button');b.type='button';b.textContent=v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});b.onclick=()=>{showValue(v.toFixed(2));note('Confira o valor da etiqueta antes de confirmar.');};choices.append(b)}
}
function decode(canvas,decoder){try{const r=decoder.decodeFromCanvas(canvas);const code=r.getText();return isGTIN(code)?code:null}catch{return null}}
function found(code){stopCamera();busy=false;note('Código identificado. Confira e confirme.');showValue(code);}
async function startCamera(){
  const token=++epoch;stopCamera();clearPhoto();busy=false;camera.disabled=true;confirm.disabled=true;result.hidden=true;$('scanResultLabel').hidden=true;choices.replaceChildren();raw.hidden=true;
  try{
    if(!navigator.mediaDevices?.getUserMedia)throw Error('Câmera não disponível');
    note('Autorize a câmera, se o navegador solicitar.');
    const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}},audio:false});
    if(token!==epoch||!dialog.open){s.getTracks().forEach(t=>t.stop());return}
    stream=s;video.srcObject=s;video.hidden=false;showFrame();await video.play();
    if(token!==epoch||!dialog.open)return;
    capture.hidden=false;capture.textContent=mode==='price'?'Ler preço na faixa':mode==='label'?'Fotografar etiqueta inteira':'Capturar código';
    note(mode==='price'?'Coloque o preço completo dentro da faixa.':mode==='label'?'Aproxime a câmera até a etiqueta ocupar quase toda a tela, incluindo nome, preço e código.':'Aproxime o código das barras inteiras, sem reflexo. A leitura é automática.');
    if(mode==='barcode'){
      const decoder=reader();
      const loop=()=>{if(token!==epoch||!dialog.open||!stream)return;if(video.readyState>=2){const code=decode(canvasFor(video,{limit:1400}),decoder);if(code){found(code);return}}timer=setTimeout(loop,250)};
      loop();
    }
  }catch(e){if(token===epoch){stopCamera();note('Câmera indisponível ou sem permissão. Use uma foto ou digite manualmente.');}}
}
async function photo(c,token,focused=false){
 stopCamera();clearPhoto();if(token!==epoch||!dialog.open)return;
 if(mode==='barcode'){const code=decode(c,reader());if(code)found(code);else note('Não foi possível ler um EAN/UPC válido. Tente outra foto ou digite o código.');return}
 busy=true;readingToken=token;camera.disabled=true;file.disabled=true;$('scanTest').disabled=true;choices.replaceChildren();raw.hidden=true;result.hidden=true;$('scanResultLabel').hidden=true;confirm.disabled=true;fields.hidden=true;note('Preparando leitor offline…');
 let timeout;
 try{
  const limit=new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Tempo limite')),45000)});
  const own=await Promise.race([warmWorker(),limit]);if(token!==epoch||!dialog.open)return;
  const read=async(psm,canvas,onlyPrice=false)=>{
   await Promise.race([own.setParameters({tessedit_pageseg_mode:String(psm),tessedit_char_whitelist:onlyPrice?'0123456789R$., ':'',preserve_interword_spaces:'1',user_defined_dpi:'150'}),limit]);
   const r=await Promise.race([own.recognize(canvas),limit]);return r.data.text.trim();
  };
  const regions=focused?null:locateRegions(c);
  let text='',highlight='',data=null;
  if(regions){
   // One small fast pass over the highlighted price, followed by the rest of the label.
   highlight=await read(7,cropRegion(c,regions.price,0,920),true);
   if(!priceCandidates(highlight).length)highlight=await read(7,cropRegion(c,regions.price,regions.angle,920),true);
   if(token!==epoch||!dialog.open)return;
  }
  if(mode==='price'&&focused){
   text=await read(7,canvasFor(c,{limit:1000,enhance:true}),true);
   if(!priceCandidates(text).length)text=await read(11,canvasFor(c,{limit:1400}),true);
   data=interpretLabel('',text);
  }else{
   const target=regions?cropRegion(c,regions.label,regions.angle,1500):canvasFor(c,{limit:1500});
   text=await read(11,target,false);
   if(token!==epoch||!dialog.open)return;
   let code=null;
   if(mode==='label'){try{code=decode(target,reader())||decode(c,reader())}catch{}}
   data=interpretLabel(text,highlight,code);
   // Secondary pass only when first one fails to yield an explicit price or meaningful product.
   if((data.price===null&&data.candidates.length===0)||(mode==='label'&&!data.name)){
    const extra=await read(6,target,false);text+='\n'+extra;data=interpretLabel(text,highlight,code);
   }
  }
  if(token!==epoch||!dialog.open)return;
  if(mode==='label')displayLabel(data,text);else{raw.textContent=(data.reference!==null?'Referência por '+data.referenceUnit+': '+data.reference.toLocaleString('pt-BR',{style:'currency',currency:'BRL'})+'\n':'')+(text?'Texto lido: '+text:'');raw.hidden=!text&&data.reference===null;labelInfo.textContent=''}
  addChoices(data.candidates);
  showValue(data.price===null?'':data.price.toFixed(2));
  if(data.price!==null)note(mode==='label'?'Dados sugeridos. Confira nome, código, unidade e preço antes de aplicar.':'Preço sugerido. Confira na etiqueta e confirme ou corrija.');
  else if(data.candidates.length)note('Mais de um preço encontrado. Escolha o valor da compra, não o preço de referência.');
  else note('Preço não identificado. Aproxime a câmera, tente outra foto ou digite o valor.');
 }catch(e){if(token===epoch&&dialog.open){stopWorker();showValue('');note('Leitura não concluída: '+String(e.message||e).slice(0,120)+'. Tente novamente ou digite manualmente.');}}
 finally{clearTimeout(timeout);if(token===epoch&&dialog.open){readingToken=null;busy=false;camera.disabled=false;file.disabled=false;$('scanTest').disabled=false;keepWarm();}}
}
export function openScanner(kind,onConfirm){
  reset(); mode=kind;callback=onConfirm;file.disabled=false;
  $('scanTitle').textContent=kind==='barcode'?'Escanear código de barras':kind==='label'?'Ler etiqueta completa':'Ler preço da etiqueta';
  $('scanHelp').textContent=kind==='barcode'?'Aponte a câmera para o código de barras do produto ou use uma foto.':kind==='label'?'Fotografe a etiqueta inteira, incluindo nome, unidade, código e preço. Confira os campos sugeridos antes de aplicar.':'Fotografe o preço completo ou a etiqueta. Confira se é o preço da embalagem ou por medida.';
  $('scanResultLabel').textContent=kind==='barcode'?'Código identificado':'Preço unitário confirmado (R$)';
  result.inputMode=kind==='barcode'?'numeric':'decimal';result.maxLength=kind==='barcode'?14:16;
  $('scanTest').hidden=kind==='barcode';$('scanTest').disabled=false;note('Escolha abrir a câmera ou selecionar uma foto. Você também pode digitar.');
  dialog.showModal();if(kind!=='barcode'){warmWorker();keepWarm();}
}
camera.onclick=()=>{if(!busy)startCamera()};
capture.onclick=()=>{if(stream&&!busy&&video.readyState>=2){const focused=mode==='price';const c=canvasFor(video,{crop:focused,limit:1400});photo(c,++epoch,focused)}};
file.onchange=async()=>{
  const f=file.files[0];if(!f||busy)return;
  const token=++epoch;stopCamera();clearPhoto();choices.replaceChildren();raw.hidden=true;result.hidden=true;$('scanResultLabel').hidden=true;confirm.disabled=true;
  let url;
  try{
    if(!f.type.startsWith('image/')||f.size>20*1024*1024)throw Error('Foto inválida ou maior que 20 MB');
    url=URL.createObjectURL(f);const img=new Image();img.src=url;await img.decode();
    if(token!==epoch||!dialog.open)return;
    if(mode==='barcode'){await photo(canvasFor(img,{limit:1600}),token);return;}
    // Read the selected photo immediately; no extra tap required.
    await photo(canvasFor(img,{limit:1800}),token,false);
  }catch(e){if(token===epoch)note('Não foi possível abrir essa foto. Tente JPG ou PNG de até 20 MB.');}
  finally{if(url)URL.revokeObjectURL(url);file.value='';}
};
whole.onclick=()=>{if(photoImage&&!busy){const c=canvasFor(photoImage,{limit:1600});photo(c,++epoch,false);}};
region.onclick=()=>{if(photoImage&&!busy){const c=canvasFor(photoImage,{crop:true,limit:1400});photo(c,++epoch,true);}};
$('scanManual').onclick=()=>{reset();file.disabled=false;showValue('');note('Digite e confira antes de confirmar.');result.focus()};
result.oninput=labelName.oninput=labelCode.oninput=()=>{confirm.disabled=!valid(result.value)};
confirm.onclick=()=>{if(!valid(result.value)||!callback)return;const price=Number(result.value.replace(',','.'));const value=mode==='barcode'?result.value.trim():mode==='label'?{name:labelName.value.trim(),barcode:labelCode.value.trim(),unit:labelUnit.value,price}:price;const fn=callback;dialog.close();fn(value)};
$('scanTest').onclick=()=>{
 if(busy||mode==='barcode')return;
 const c=document.createElement('canvas');c.width=1100;c.height=500;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.fillStyle='#161616';g.font='bold 44px Arial';g.fillText('ARROZ FICTÍCIO TIPO 1 5KG',35,75);g.font='bold 29px Arial';g.fillText('PREÇO POR KG: R$ 4,30',35,145);g.fillText('CÓD: 7891234567895',35,205);g.fillStyle='#ffea70';g.fillRect(550,145,520,275);g.fillStyle='#151515';g.font='bold 115px Arial';g.fillText('R$ 21,49',570,315);photo(c,++epoch,false);
};
$('scanClose').onclick=()=>dialog.close();
dialog.addEventListener('close',()=>{reset();callback=null});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&dialog.open){reset();file.disabled=false;note('Leitura interrompida. Abra a câmera ou selecione uma foto novamente.')}});
addEventListener('pagehide',()=>{reset();stopWorker();});

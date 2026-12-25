import {priceCandidates,isGTIN} from './scan-utils.js?v=5';
const $=id=>document.getElementById(id);
const dialog=$('scanDialog'),video=$('scanVideo'),file=$('scanFile'),status=$('scanStatus'),result=$('scanResult'),choices=$('scanChoices'),confirm=$('scanConfirm'),camera=$('scanCamera'),capture=$('scanCapture'),raw=$('scanRaw');
const base=new URL('./',import.meta.url);
const frame=$('scanFrame'),preview=$('scanPreview'),whole=$('scanWhole'),region=$('scanRegion');
let mode='barcode',callback=null,stream=null,timer=null,epoch=0,busy=false,photoImage=null,photoURL=null;
let worker=null,workerPending=null,workerVersion=0,idleTimer=null,readingToken=null;
function clearPhoto(){if(photoURL)URL.revokeObjectURL(photoURL);photoURL=null;photoImage=null;preview.removeAttribute('src');preview.hidden=true;whole.hidden=true;region.hidden=true;frame.hidden=true;}
function showFrame(){frame.hidden=false;frame.classList.toggle('price-frame',mode==='price');}
function warmWorker(){
  clearTimeout(idleTimer);
  if(workerPending)return workerPending;
  const version=++workerVersion;
  workerPending=Promise.resolve().then(()=>globalThis.Tesseract.createWorker('eng',1,{
    workerPath:new URL('worker.min.js',base).href,corePath:new URL('tesseract-core-lstm.wasm.js',base).href,langPath:base.href,
    workerBlobURL:false,cacheMethod:'write',
    logger:m=>{if(version===workerVersion&&readingToken===epoch&&dialog.open&&busy)note(m.status==='recognizing text'?'Lendo preço… '+Math.round(m.progress*100)+'%':'Preparando leitor local…');}
  })).then(w=>{if(version!==workerVersion){w.terminate().catch(()=>{});throw Error('Leitura cancelada');}worker=w;return w;}).catch(e=>{if(version===workerVersion)workerPending=null;throw e;});
  workerPending.catch(()=>{});return workerPending;
}
function keepWarm(){clearTimeout(idleTimer);idleTimer=setTimeout(stopWorker,90000);}

const reader=()=>new globalThis.ZXingBrowser.BrowserMultiFormatOneDReader();
function note(text){status.textContent=text}
function stopCamera(){clearTimeout(timer);timer=null; if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;video.pause();video.srcObject=null;video.hidden=true;capture.hidden=true;camera.disabled=false;if(!photoImage)frame.hidden=true;}
function stopWorker(){clearTimeout(idleTimer);workerVersion++;readingToken=null;workerPending=null;if(worker){worker.terminate().catch(()=>{});worker=null}}
function reset(){epoch++;if(busy)stopWorker();else keepWarm();busy=false;readingToken=null;stopCamera();clearPhoto();file.disabled=false;file.value='';result.value='';choices.replaceChildren();raw.textContent='';raw.hidden=true;confirm.disabled=true;result.hidden=true; $('scanResultLabel').hidden=true;}
function showValue(value){ result.hidden=false;$('scanResultLabel').hidden=false;result.value=String(value);confirm.disabled=!valid(value); }
function valid(value){return mode==='barcode'?isGTIN(String(value).trim()):/^\d+(?:[.,]\d{1,2})?$/.test(String(value).trim())&&Number(String(value).replace(',','.'))<=1e9;}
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
    capture.hidden=false;capture.textContent=mode==='price'?'Ler preço na faixa':'Capturar código';
    note(mode==='price'?'Coloque apenas um preço completo dentro da faixa, incluindo os centavos, e toque em Ler preço na faixa.':'Aproxime o código das barras inteiras, sem reflexo. A leitura é automática.');
    if(mode==='barcode'){
      const decoder=reader();
      const loop=()=>{if(token!==epoch||!dialog.open||!stream)return;if(video.readyState>=2){const code=decode(canvasFor(video,{limit:1400}),decoder);if(code){found(code);return}}timer=setTimeout(loop,250)};
      loop();
    }
  }catch(e){if(token===epoch){stopCamera();note('Câmera indisponível ou sem permissão. Use uma foto ou digite manualmente.');}}
}
async function photo(c,token,focused=false){
  stopCamera();clearPhoto();
  if(token!==epoch||!dialog.open)return;
  if(mode==='barcode'){const code=decode(c,reader());if(code)found(code);else note('Não foi possível ler um EAN/UPC válido. Tente outra foto ou digite o código.');return}
  busy=true;readingToken=token;camera.disabled=true;file.disabled=true;choices.replaceChildren();raw.hidden=true;result.hidden=true;$('scanResultLabel').hidden=true;confirm.disabled=true;note('Lendo etiqueta no aparelho…');
  let timeout;
  try{
    const limit=new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Tempo limite')),25000)});
    const own=await Promise.race([warmWorker(),limit]);
    if(token!==epoch||!dialog.open)return;
    const read=async(psm,canvas)=>{
      await Promise.race([own.setParameters({tessedit_pageseg_mode:String(psm),tessedit_char_whitelist:'0123456789R$.,',preserve_interword_spaces:'1',user_defined_dpi:'150'}),limit]);
      return Promise.race([own.recognize(canvas),limit]);
    };
    // A tight one-price crop gets a fast single-line pass. An entire label uses sparse-text mode.
    const enhanced=canvasFor(c,{limit:1000,enhance:true});
    let r=await read(focused?7:11,enhanced),text=r.data.text.trim(),values=priceCandidates(text);
    if(token!==epoch||!dialog.open)return;
    if(!values.length){
      r=await read(focused?11:6,canvasFor(c,{limit:1400}));
      text=r.data.text.trim();values=priceCandidates(text);
    }
    if(token!==epoch||!dialog.open)return;
    raw.textContent=text?'Texto lido: '+text:'Nenhum texto reconhecido.';raw.hidden=false;
    if(values.length){
      for(const v of values){const b=document.createElement('button');b.type='button';b.textContent=v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});b.onclick=()=>{showValue(v.toFixed(2));note('Confira o valor e a unidade da etiqueta antes de confirmar.');};choices.append(b);}
      if(values.length===1){showValue(values[0].toFixed(2));note('Preço sugerido. Compare com a etiqueta e confirme ou corrija.');}
      else {showValue('');note('Mais de um preço encontrado. Escolha o preço correto.');}
    }else{showValue('');note('Não consegui ler os centavos. Use uma foto mais próxima, enquadre só o preço na faixa ou digite o valor.');}
  }catch(e){if(token===epoch&&dialog.open){stopWorker();showValue('');note('Leitura interrompida ou muito demorada. Tente outra foto ou digite o valor.');}}
  finally{clearTimeout(timeout);if(token===epoch&&dialog.open){readingToken=null;busy=false;camera.disabled=false;file.disabled=false;keepWarm();}}
}
export function openScanner(kind,onConfirm){
  reset(); mode=kind;callback=onConfirm;file.disabled=false;
  $('scanTitle').textContent=kind==='barcode'?'Escanear código de barras':'Ler preço da etiqueta';
  $('scanHelp').textContent=kind==='barcode'?'Aponte a câmera para o código de barras do produto ou use uma foto.':'Fotografe um preço por vez, com todos os dígitos e centavos visíveis. Se houver promoção, confira a condição e a unidade.';
  $('scanResultLabel').textContent=kind==='barcode'?'Código identificado':'Preço unitário confirmado (R$)';
  result.inputMode=kind==='barcode'?'numeric':'decimal';result.maxLength=kind==='barcode'?14:16;
  note('Escolha abrir a câmera ou selecionar uma foto. Você também pode digitar.');
  dialog.showModal();if(kind==='price'){warmWorker();keepWarm();}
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
    photoURL=url;url=null;photoImage=img;preview.src=photoURL;preview.hidden=false;showFrame();whole.hidden=false;region.hidden=false;
    note('Se o preço estiver inteiro na faixa, toque em Ler preço na faixa. Caso contrário, use Ler foto inteira.');
  }catch(e){if(token===epoch)note('Não foi possível abrir essa foto. Tente JPG ou PNG de até 20 MB.');}
  finally{if(url)URL.revokeObjectURL(url);file.value='';}
};
whole.onclick=()=>{if(photoImage&&!busy){const c=canvasFor(photoImage,{limit:1600});photo(c,++epoch,false);}};
region.onclick=()=>{if(photoImage&&!busy){const c=canvasFor(photoImage,{crop:true,limit:1400});photo(c,++epoch,true);}};
$('scanManual').onclick=()=>{reset();file.disabled=false;showValue('');note('Digite e confira antes de confirmar.');result.focus()};
result.oninput=()=>{confirm.disabled=!valid(result.value)};
confirm.onclick=()=>{if(!valid(result.value)||!callback)return;const value=mode==='barcode'?result.value.trim():Number(result.value.replace(',','.'));const fn=callback;dialog.close();fn(value)};
$('scanClose').onclick=()=>dialog.close();
dialog.addEventListener('close',()=>{reset();callback=null});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&dialog.open){reset();file.disabled=false;note('Leitura interrompida. Abra a câmera ou selecione uma foto novamente.')}});
addEventListener('pagehide',()=>{reset();stopWorker();});

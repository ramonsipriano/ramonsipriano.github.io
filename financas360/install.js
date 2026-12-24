// A native installation prompt is offered only when the browser says the app is installable.
export const INSTALL_MODES=['standalone','minimal-ui','fullscreen','window-controls-overlay'];
export function installedMode(win,nav){
 return nav.standalone===true||INSTALL_MODES.some(mode=>win.matchMedia('(display-mode: '+mode+')').matches);
}
export function bindInstall(button,win=globalThis,nav=globalThis.navigator,onError=()=>{}){
 let prompt=null,installing=false,installed=false;
 const sync=()=>{button.hidden=installed||installedMode(win,nav)||!prompt||installing};
 for(const mode of INSTALL_MODES){
   const query=win.matchMedia('(display-mode: '+mode+')');
   if(query.addEventListener)query.addEventListener('change',sync);
   else query.addListener?.(sync);
 }
 win.addEventListener('beforeinstallprompt',event=>{
   event.preventDefault();
   if(!installedMode(win,nav)){installed=false;prompt=event}
   sync();
 });
 win.addEventListener('appinstalled',()=>{installed=true;prompt=null;sync()});
 win.addEventListener('pageshow',sync);
 win.document?.addEventListener('visibilitychange',sync);
 button.addEventListener('click',async()=>{
   if(button.hidden||!prompt||installing||installedMode(win,nav))return;
   const current=prompt;prompt=null;installing=true;sync();
   try{await current.prompt();const choice=await current.userChoice;if(choice?.outcome==='accepted')installed=true}
   catch(error){onError(error)}
   finally{installing=false;sync()}
 });
 sync();
 return {sync};
}

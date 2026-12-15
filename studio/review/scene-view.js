// Location photography is separate from the illustrative AI short and routing engine.
window.HankouSceneView=(()=>{
 const safeHttps=value=>{try{const url=new URL(value);return url.protocol==='https:'?url.href:'';}catch{return ''}};
 const imagePath=value=>/^media\/scenes\/[a-z0-9][a-z0-9._-]*\.(?:jpg|jpeg|webp|png)$/i.test(String(value||''))?value:'';
 function routeBrief(name,stops){
  if(!Array.isArray(stops))return null;
  const spots=stops.filter(s=>s.name===name);
  if(!spots.length)return null;
  return spots.map(s=>[s.when,s.detail].filter(Boolean).join(' · ')).join(' / ');
 }
 function start(dialog,{context=()=>null,point=()=>null,fallbackFocus=()=>null,pause=()=>{},inspectMap=()=>null,filmFor=()=>null,playFilm=()=>{}}={}){
  const select=s=>dialog.querySelector(s);
  const photo=select('.scene-photo'),box=select('.scene-photo-area'),sheet=select('.scene-sheet'),placeholder=select('.scene-placeholder'),closeButton=select('#scene-close');
  const phase=select('#scene-phase'),title=select('#scene-title'),description=select('#scene-description'),caveat=select('#scene-caveat');
  const plan=select('#scene-plan'),photoCaption=select('#scene-photo-caption'),rights=select('#scene-rights'),mapLink=select('#scene-map-link'),sourceLink=select('#scene-source');
  const session=Math.random().toString(36).slice(2);
  let current=null,trigger=null,savedTrigger=null,imageVersion=0,waitingBack=false,clearMap=null;
  const map=select('#scene-map'),mapToggle=select('#scene-map-mode'),photoToggle=select('#scene-photo-mode'),filmButton=select('#scene-film');
  function pick(view){
   const usePhoto=view==='photo';
   box.hidden=!usePhoto;map.hidden=usePhoto;
   mapToggle.setAttribute('aria-pressed',String(!usePhoto));photoToggle.setAttribute('aria-pressed',String(usePhoto));
   phase.hidden=!usePhoto;
  }
  mapToggle.onclick=()=>pick('map');
  photoToggle.onclick=()=>pick('photo');
  function setLink(link,url,label){
   const href=safeHttps(url);
   link.hidden=!href;
   if(href){link.href=href;link.textContent=label;}else link.removeAttribute('href');
  }
  function render(name){
   const item=window.HankouScenes?.[name]||{},p=point(name),brief=context(name);
   title.textContent=name;
   select('.scene-kicker').textContent=item.title||'从地图，到现场';
   description.textContent=item.description||'此处是当前地图的地理参考点。';
   caveat.textContent=item.caveat||p?.remark||'入口、开放时间与现场情况未核实。';
   plan.textContent=brief||'你可以了解这个地点；打开地点不会调整当前行程。';
   setLink(mapLink,p?.osm,'在 OpenStreetMap 查此点 ↗');
   const img=item.image,src=imagePath(img?.src),source=safeHttps(img?.source),license=safeHttps(img?.licenseUrl);
   // Do not show an image if author/license/source verification is incomplete.
   const allowed=Boolean(src&&source&&license&&img.author&&img.license);
   const loading='正在加载地点照片…';
   phase.textContent=allowed?'正在加载照片':'暂无已核实的实照';
   placeholder.textContent=allowed?loading:'此地点暂无已核实、可转载的实照。仍可查看行程与地点资料。';
   photo.hidden=true;placeholder.hidden=false;box.classList.remove('is-photo');
   photoCaption.hidden=true;photoCaption.textContent='';
   rights.hidden=!allowed;
   rights.replaceChildren();
   setLink(sourceLink,allowed?source:item.source,'查看原始资料 ↗');
   const version=++imageVersion;
   photo.onload=photo.onerror=null;photo.removeAttribute('src');
   if(!allowed)return;
   const a=document.createElement('a');a.href=license;a.textContent=img.license;a.target='_blank';a.rel='noopener noreferrer';
   rights.append('摄影：'+img.author+' · ',a);
   rights.append(' · '+(img.changes||'网页自适应显示'));
   photo.alt=img.alt||title.textContent+'实景照片';
   photo.onload=()=>{
    if(version!==imageVersion)return;
    phase.textContent='地点实照 · 静态画面';
    photo.hidden=false;placeholder.hidden=true;box.classList.add('is-photo');
    photoCaption.textContent=[img.caption||'档案照片，不是实时街景',img.date?'拍摄 '+img.date:''].filter(Boolean).join(' · ');photoCaption.hidden=false;
   };
   photo.onerror=()=>{
    if(version!==imageVersion)return;
    phase.textContent='照片未载入';placeholder.textContent='图片暂时无法加载。可查看原始资料及当前行程。';
   };
   photo.src=src;
  }
  function show(name,origin,writeState){
   if(typeof name!=='string'||!point(name))return false;
   if(current)return current===name;
   trigger=origin||savedTrigger;
   if(trigger)savedTrigger=trigger;
   current=name;waitingBack=false;
   pause();render(name);
   pick('map');
   const clip=filmFor(name);
   filmButton.hidden=!clip;filmButton.onclick=()=>playFilm(clip,name);
   dialog.showModal();
   // This second local canvas is independent; the original route map stays untouched.
   clearMap=inspectMap(name,map);
   sheet.scrollTop=0;closeButton.focus({preventScroll:true});
   if(writeState){
    try {
     const state=window.history.state;
     window.history.pushState({...((state&&typeof state==='object')?state:{}),hankouLocation:{session,name}},'');
    }catch{} // Regular close/Escape still works if an embedded host blocks history writes.
   }
   return true;
  }
  function dismiss(){
   if(!current)return;
   current=null;waitingBack=false;
   if(clearMap)clearMap();clearMap=null;
   ++imageVersion;photo.onload=photo.onerror=null;photo.removeAttribute('src');
   dialog.close();
   const target=trigger?.isConnected?trigger:fallbackFocus();
   trigger=null;target?.focus?.({preventScroll:true});
  }
  function close(){
   if(!current||waitingBack)return;
   if(window.history.state?.hankouLocation?.session===session){
    waitingBack=true;window.history.back();
   }else dismiss();
  }
  closeButton.onclick=close;
  dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
  let fromBackdrop=false;
  dialog.addEventListener('pointerdown',e=>{fromBackdrop=e.target===dialog;});
  dialog.addEventListener('click',e=>{if(fromBackdrop&&e.target===dialog)close();fromBackdrop=false;});
  window.addEventListener('popstate',e=>{
   const s=e.state?.hankouLocation;
   if(s?.session===session){
    if(current!==s.name){dismiss();show(s.name,savedTrigger,false);}
   }else dismiss();
  });
  return {open:(name,origin)=>show(name,origin,true),close};
 }
 return {start,routeBrief};
})();


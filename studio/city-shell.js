(function(root){
 const q=id=>document.getElementById(id);
 const city=q('city-page'),walk=q('walk-page'),movie=q('city-movie'),video=q('city-movie-player');
 const films=root.HankouFilms;
 let lastFilmControl=null,candidate=null,requestVersion=0;
 function mode(value){
  const useWalk=value==='walk';
  city.hidden=useWalk;walk.hidden=!useWalk;
  q('mode-city').setAttribute('aria-pressed',String(!useWalk));q('mode-walk').setAttribute('aria-pressed',String(useWalk));
  if(useWalk)root.HankouWalk?.enter();
  else{
   const local=q('film');
   if(local&&typeof local.pause==='function')local.pause();
  }
 }
 function cleanAsset(s,blank){
  const kind=blank?'(?:webp|jpg|jpeg|png)':'mp4';
  return new RegExp('^media/films/[a-z0-9][a-z0-9._/-]*\\.'+kind+'$','i').test(String(s||''))&&!s.includes('..')&&!s.includes('//')?s:'';
 }
 function openFilm(clip,name){
  const source=cleanAsset(clip?.src,false);if(!source)return false;
  if(!movie.open){lastFilmControl=document.activeElement;movie.showModal();}
  q('city-movie-title').textContent=clip.title||name||'沿江看武汉';
  q('city-movie-caption').textContent=clip.caption||clip.label||'武汉地点影像合集。';
  const poster=cleanAsset(clip.poster,true);
  if(poster)video.poster=poster;else video.removeAttribute('poster');
  video.src=source;
  video.load();
  const bar=q('city-movie-links');bar.replaceChildren();
  const a=document.createElement('a');a.href='media/films/README.md';a.target='_blank';a.rel='noopener noreferrer';a.textContent='影像署名';bar.append(a);
  q('city-movie-close').focus({preventScroll:true});return true;
 }
 movie.addEventListener('close',()=>{
  video.pause();video.removeAttribute('src');video.removeAttribute('poster');video.load();
  if(lastFilmControl?.isConnected)lastFilmControl.focus({preventScroll:true});
 });
 q('city-movie-close').onclick=()=>movie.close();
 q('mode-city').onclick=()=>mode('city');q('mode-walk').onclick=()=>mode('walk');
 const master=q('city-master');
 master.hidden=!cleanAsset(films?.master?.src,false);
 master.onclick=()=>openFilm(films?.master,'沿江看武汉');
 root.openWuhanFilm=openFilm;
 const status=q('city-location-state'),use=q('city-location-use'),loc=q('city-locate');
 function end(msg){loc.disabled=false;status.textContent=msg;}
 const errors={unsupported:'此设备不能在网页定位。可手选出发点。',denied:'未允许定位。可手选出发点。',timeout:'定位超时。可重试或手选出发点。',unavailable:'暂时无法取得位置。可手选出发点。'};
 const errorsFit={out:'不在本站步行覆盖内。若尚未到武汉，先选抵达站。',coarse:'定位精度不足。可重试或手选出发点。','no-access':'附近没有可核对的步行路网起点。可手选出发点。','no-graph':'步行路网未加载。可在高德查公共地点路线。',invalid:'位置不完整。可手选出发点。'};
 function locate(){
  const req=++requestVersion;
  candidate=null;use.hidden=true;
  loc.disabled=true;status.textContent='正在请求设备位置…';
  root.WuhanLocation?.request(root.navigator?.geolocation,raw=>{
   if(req!==requestVersion)return;
   const fix=root.WuhanLocation.nearest(root.HankouLocationGraph,raw);
   if(fix.state!=='near'){end(errorsFit[fix.state]||errors.unavailable);return;}
   const options=root.WuhanLocation.connect(root.HankouLocationGraph,fix.id);
   if(!Object.keys(options).length){end(errorsFit['no-access']);return;}
   candidate={fit:fix,options};
   use.hidden=false;end('找到约 '+fix.offset+' 米外的路网参考点。');
  },reason=>{if(req===requestVersion)end(errors[reason]||errors.unavailable);});
 }
 use.onclick=()=>{
  if(!candidate)return;
  const selected=candidate;
  candidate=null;use.hidden=true;status.textContent='';
  mode('walk');
  if(!root.HankouWalk?.useLocation(selected.fit,selected.options)){mode('city');end(errorsFit['no-graph']);return;}
  q('departure-data').scrollIntoView({block:'nearest'});
 };
 root.WuhanAtlas?.makeAtlas(city,{switchWalk:()=>mode('walk'),openFilm,locate});
 q('city-locate').onclick=locate;
})(window);


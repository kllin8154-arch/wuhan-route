(function(root){
 const GRAPH=root.WuhanCity,find=id=>GRAPH?.points.find(p=>p.id===id);
 function routeLink(originId,targetId,mode){
  const a=find(originId),b=find(targetId);
  if(!a?.nav||!b?.nav||a.id===b.id||!['bus','car','walk'].includes(mode))return '';
  const url=new URL('https://uri.amap.com/navigation');
  url.search=new URLSearchParams({from:[...a.nav,a.name].join(','),to:[...b.nav,b.name].join(','),mode,src:'JiangchengLiubai',callnative:'0'}).toString();
  return url.href;
 }
 function makeAtlas(host,{switchWalk,openFilm,locate}){
  const q=id=>host.querySelector('#'+id);
  const sites=GRAPH.points.filter(p=>p.kind==='site'),hubs=GRAPH.points.filter(p=>p.kind==='hub');
  const atlas=q('city-canvas'),labels=q('city-markers'),buttons=q('city-places');
  let dest='tower',origin='hankou';
  function select(p){
   if(p.kind==='hub'){origin=p.id;q('city-origin').value=origin;}
   else dest=p.id;
   update();
  }
  function refresh(){
   const w=atlas.clientWidth,h=atlas.clientHeight;if(!w||!h)return;
   const [west,south,east,north]=GRAPH.bounds,lonCos=.86,scale=Math.min((w-30)/((east-west)*lonCos),(h-33)/(north-south)),cx=(west+east)/2,cy=(south+north)/2;
   const project=([lon,lat])=>[w/2+(lon-cx)*lonCos*scale,h/2+(cy-lat)*scale];
   const ratio=Math.min(root.devicePixelRatio||1,2);
   atlas.width=Math.round(w*ratio);atlas.height=Math.round(h*ratio);
   const c=atlas.getContext('2d');c.setTransform(ratio,0,0,ratio,0,0);
   const gl=c.createRadialGradient(w*.54,h*.56,10,w*.54,h*.56,Math.max(w,h)*.7);
   gl.addColorStop(0,'#263e38');gl.addColorStop(1,'#101a18');c.fillStyle=gl;c.fillRect(0,0,w,h);
   c.fillStyle='#71878052';
   for(let i=16;i<w;i+=16)for(let j=16;j<h;j+=16)c.fillRect(i,j,1,1);
   c.lineJoin=c.lineCap='round';
   for(const g of root.WuhanWater||[]){
    c.beginPath();g.points.forEach((p,i)=>{const [x,y]=project(p);i?c.lineTo(x,y):c.moveTo(x,y);});
    if(g.closed){c.closePath();c.fillStyle='#426e69';c.fill();}
    c.strokeStyle=g.closed?'#77a79f':g.name==='长江'?'#5d9288':'#537d73';
    c.lineWidth=g.closed?.65:g.name==='长江'?Math.max(3,scale*.005):Math.max(1.5,scale*.002);
    c.stroke();
   }
   c.textAlign='center';c.textBaseline='middle';c.font='700 12px system-ui';c.fillStyle='#94ac9c';
   for(const [txt,ll]of [['汉口',[114.236,30.593]],['汉阳',[114.207,30.552]],['武昌',[114.346,30.532]],['长江',[114.331,30.592]]])c.fillText(txt,...project(ll));
   for(const p of GRAPH.points){
    const [x,y]=project(p.ll),b=labels.querySelector('[data-id="'+p.id+'"]');b.style.left=x+'px';b.style.top=y+'px';
   }
  }
  function update(){
   const p=find(dest);if(!p)return;
   for(const b of host.querySelectorAll('[data-id]'))b.setAttribute('aria-pressed',String(b.dataset.id===dest||b.dataset.id===origin&&b.parentElement===labels));
   q('city-name').textContent=p.name;q('city-area').textContent=p.tag;q('city-note').textContent=p.note;
   const href=routeLink(origin,dest,q('city-mode').value);
   q('city-nav').hidden=!href;if(href)q('city-nav').href=href;else q('city-nav').removeAttribute('href');
   q('city-walk').hidden=!p.walk;
   const clips=root.HankouFilms?.attractions||{};
   const clip=clips[p.film]||clips[p.name]||(p.id==='river'?clips['汉口江滩']:null);
   q('city-film').hidden=!clip;q('city-film').onclick=()=>openFilm(clip,p.name);
  }
  for(const [label,items]of [['抵达武汉',hubs],['城中出发',sites]]){
   const group=document.createElement('optgroup');group.label=label;
   for(const p of items)group.append(new Option(p.name,p.id));
   q('city-origin').append(group);
  }
  q('city-origin').value=origin;q('city-origin').onchange=e=>{origin=e.currentTarget.value;update();};
  q('city-mode').onchange=update;
  function button(p,map){
   const b=document.createElement('button');b.type='button';b.dataset.id=p.id;
   if(map){b.className='city-pin '+p.kind;b.setAttribute('aria-label',p.tag+'：'+p.name);b.innerHTML='<i aria-hidden="true"></i><span></span>';b.lastChild.textContent=p.name;}
   else b.textContent=p.name;
   b.onclick=()=>select(p);return b;
  }
  GRAPH.points.forEach(p=>labels.append(button(p,true)));sites.forEach(p=>buttons.append(button(p,false)));
  q('city-walk').onclick=switchWalk;q('city-locate').onclick=locate;
  new ResizeObserver(refresh).observe(atlas);update();refresh();
 }
 root.WuhanAtlas={routeLink,makeAtlas};
})(globalThis);


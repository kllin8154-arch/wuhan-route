// Canvas renderer for a local OpenStreetMap-derived snapshot. No network requests.
window.WuhanFlight=(()=>{
 function mount(host,{onFocus,onOverview,onInspect}={}){
  const data=window.HankouGeodata;
  if(!data?.bounds||!data?.ways?.length){
   host.innerHTML='<p class="scene-fallback">地理数据不可用，不能显示地图或补画路线。</p>';return {setRoute(){},focusStop(){return false;},selectSegment(){return false;}};
  }
  host.innerHTML='<div class="map-shell"><div class="map-top"><span>汉口 · 步行路网</span><div class="map-controls" role="group" aria-label="地图缩放"><button type="button" data-map="out" aria-label="缩小">−</button><button type="button" data-map="in" aria-label="放大">＋</button><button type="button" data-map="fit">全览</button></div></div><canvas tabindex="0" aria-label="汉口步行地图，可点按路线标记查看地点。方向键平移，正负键缩放，Home 回到路线全览"></canvas><div class="map-pins" role="group" aria-label="路线站点"></div><p class="map-place-note" role="status"></p><div class="map-foot"><span class="map-scale" aria-hidden="true"></span><span><a href="https://www.openstreetmap.org/copyright" rel="noopener noreferrer">© OpenStreetMap contributors</a> · <time></time></span></div></div>';
  const q=s=>host.querySelector(s), cv=q('canvas'), c=cv.getContext('2d');
  const pinlist=q('.map-pins');
  q('.map-foot time').textContent=String(data.fetchedAt||'').slice(0,10)||'离线快照';
  const [west,south,east,north]=data.bounds;
  const lonScale=111195*Math.cos((south+north)*Math.PI/360), latScale=111195;
  const project=([lon,lat])=>[(lon-west)*lonScale,(north-lat)*latScale];
  const box=[(east-west)*lonScale,(north-south)*latScale];
  const rawWays=data.ways.filter(w=>w.coordinates?.length>1).map(w=>({...w,points:w.coordinates.map(project)}));
  const water=w=>/bank|river|shore|water|riverbank/.test(w.kind||'');
  const areas=w=>w.kind==='park'||w.kind==='landmark';
  const drawOrder=[rawWays.filter(water),rawWays.filter(areas),rawWays.filter(w=>!water(w)&&!areas(w))];
  const pointers=new Map();
  let w=0,h=0,size=1,cx=box[0]/2,cy=box[1]/2,baseZoom=0.16,zoom=0.16,route=[],names=[],focus='',activeSegment=-1,pinPx=[],frame=0,tap=null;
  const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
  const pxy=([x,y])=>[w/2+(x-cx)*zoom,h/2+(y-cy)*zoom];
  const unxy=([x,y])=>[cx+(x-w/2)/zoom,cy+(y-h/2)/zoom];
  const point=name=>{const p=data.stops?.[name];return p?project(p.anchor||[p.lon,p.lat]):null;};
  function resize(){
   w=cv.clientWidth;h=cv.clientHeight;if(!w||!h)return;
   const dpr=Math.min(window.devicePixelRatio||1,2);
   cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);
   c.setTransform(dpr,0,0,dpr,0,0);
   if(size===1||Math.abs(w-size)>30)fit();
   size=w;repaint();
  }
  function fit(){
   if(!w||!h)return;
   const pts=activeSegment>=0&&route[activeSegment]?.length?route[activeSegment]:[...route.flat(),...names.map(point).filter(Boolean)];
   let xx=[0,box[0]],yy=[0,box[1]];
   if(pts.length>1){xx=pts.map(p=>p[0]);yy=pts.map(p=>p[1]);}
   const spanX=Math.max(350,Math.max(...xx)-Math.min(...xx)),spanY=Math.max(350,Math.max(...yy)-Math.min(...yy));
   cx=(Math.min(...xx)+Math.max(...xx))/2;cy=(Math.min(...yy)+Math.max(...yy))/2;
   baseZoom=Math.min((w-94)/spanX,(h-90)/spanY);
   zoom=Math.max(.02,baseZoom);repaint();
  }
  function line(coords,paint,width,fill){
   c.beginPath();coords.forEach((xy,i)=>{const [x,y]=pxy(xy);i?c.lineTo(x,y):c.moveTo(x,y);});
   if(fill){c.closePath();c.fillStyle=fill;c.fill();}
   if(width){c.lineWidth=width;c.strokeStyle=paint;c.stroke();}
  }
  function repaint(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;paint();});}
  function paint(){
   if(!w||!h)return;
   c.clearRect(0,0,w,h);const background=c.createLinearGradient(0,0,w,h);background.addColorStop(0,'#233934');background.addColorStop(1,'#16211e');c.fillStyle=background;c.fillRect(0,0,w,h);c.lineJoin='round';c.lineCap='round';
   drawOrder[0].forEach(f=>{
    const first=f.points[0],last=f.points.at(-1),closed=Math.abs(first[0]-last[0])+Math.abs(first[1]-last[1])<.1;
    line(f.points,'#4eaaa7',closed?1:2,closed?'#447971':null);
   });
   drawOrder[1].forEach(f=>line(f.points,'#5c7461',.7,f.kind==='park'?'#304f3e':'#425349'));
   drawOrder[2].forEach(f=>{
    const major=/primary|secondary|tertiary|trunk/.test(f.kind||'');
    const minor=/residential|unclassified|living/.test(f.kind||'');
    line(f.points,major?'#8c9180':minor?'#63736b':'#50635a',major?2.8:minor?1.55:0.9);
   });
   route.forEach((seg,i)=>{if(seg.length>1&&i!==activeSegment){line(seg,'#23332e',8);line(seg,activeSegment===-1?'#f3bd79':'#829388',activeSegment===-1?4:3);}});
   if(activeSegment>=0&&route[activeSegment]?.length>1){line(route[activeSegment],'#23332e',10);line(route[activeSegment],'#f3bd79',6);}
   const printed=new Set(),labels=[],markers=names.map(point).filter(Boolean).map(pxy);
   c.font='11px system-ui';c.textAlign='center';c.textBaseline='middle';
   for(const f of [...drawOrder[2],...drawOrder[0]]){
    if(!f.name||printed.has(f.name)||labels.length>=12)continue;
    const [x,y]=pxy(f.points[Math.floor(f.points.length/2)]);
    const s=c.measureText(f.name).width/2+6;
    if(x<s||x>w-s||y<17||y>h-17||markers.some(([u,v])=>Math.abs(x-u)<s+48&&Math.abs(y-v)<37)||
       labels.some(([u,v,r])=>Math.abs(x-u)<s+r&&Math.abs(y-v)<19))continue;
    printed.add(f.name);labels.push([x,y,s]);
    c.strokeStyle='#263731';c.lineWidth=2.8;c.strokeText(f.name,x,y);
    c.fillStyle='#b9bda9';c.fillText(f.name,x,y);
   }
   pinPx=[];
   [...new Set(names)].forEach((name,i)=>{
    const loc=point(name);if(!loc)return;
    const [x,y]=pxy(loc);
    c.beginPath();c.arc(x,y,focus===name?10:7,0,Math.PI*2);c.fillStyle=focus===name?'#f1bd7d':'#c6784e';c.fill();c.lineWidth=2;c.strokeStyle='#fff4dd';c.stroke();
    c.font='600 12px system-ui';c.textAlign='center'; c.textBaseline='middle';
    const text=data.stops[name].approximate?name+'（参考点）':name;
    const tw=c.measureText(text).width+12;
    const tx=clamp(x,tw/2+3,w-tw/2-3),ty=y+(i%2?22:-21);
    pinPx.push([x,y,name,tx-tw/2,ty-9,tw]);
    c.fillStyle='#20312c';c.fillRect(tx-tw/2,ty-9,tw,18);c.fillStyle='#f6e9d1';c.fillText(text,tx,ty);
   });
   const step=zoom*100>=27?100:zoom*250>=35?250:500, scale=q('.map-scale');
   scale.textContent=step+' m';scale.style.width=Math.round(step*zoom)+'px';
  }
  function factor(f,x=w/2,y=h/2){
   const anchor=unxy([x,y]);zoom=clamp(zoom*f,Math.max(.035,baseZoom/4),Math.min(Math.max(baseZoom*8,.25),6));
   cx=anchor[0]-(x-w/2)/zoom;cy=anchor[1]-(y-h/2)/zoom;repaint();
  }
  function move(dx,dy){cx-=dx/zoom;cy-=dy/zoom;repaint();}
  const local=e=>{const r=cv.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
  const center=pts=>pts.length===2?[(pts[0][0]+pts[1][0])/2,(pts[0][1]+pts[1][1])/2]:pts[0];
  const separation=pts=>pts.length===2?Math.hypot(pts[1][0]-pts[0][0],pts[1][1]-pts[0][1]):0;
  cv.addEventListener('pointerdown',e=>{
   if(pointers.size>=2)return;
   const at=local(e);pointers.set(e.pointerId,at);tap=pointers.size===1?at:null;cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove',e=>{
   if(!pointers.has(e.pointerId))return;
   const before=[...pointers.values()],at=local(e);pointers.set(e.pointerId,at);
   if(tap){
    if(Math.hypot(at[0]-tap[0],at[1]-tap[1])<=6)return;
    tap=null;
   }
   const after=[...pointers.values()],a=center(before),b=center(after),old=separation(before),now=separation(after);
   if(old>5&&now>5)factor(now/old,...a);
   move(b[0]-a[0],b[1]-a[1]);
  });
  function release(e,select){
   if(select&&tap&&pointers.size===1&&pointers.has(e.pointerId)){
    const [x,y]=local(e), hit=pinPx.find(([px,py,,l,t,w])=>Math.hypot(x-px,y-py)<20||(x>=l&&x<=l+w&&y>=t&&y<=t+18));
    if(hit){if(onInspect)onInspect(hit[2],cv);else focusStop(hit[2]);}
   }
   tap=null;pointers.delete(e.pointerId);
  }
  cv.addEventListener('pointerup',e=>release(e,true));cv.addEventListener('pointercancel',e=>release(e,false));
  cv.addEventListener('wheel',e=>{if(e.ctrlKey){e.preventDefault();factor(Math.exp(-e.deltaY*.004),...local(e));}},{passive:false});
  cv.addEventListener('keydown',e=>{
   const actions={'+':()=>factor(1.35),'=':()=>factor(1.35),'-':()=>factor(1/1.35),Home:overview,ArrowLeft:()=>move(46,0),ArrowRight:()=>move(-46,0),ArrowUp:()=>move(0,46),ArrowDown:()=>move(0,-46)};
   if(actions[e.key]){e.preventDefault();actions[e.key]();}
  });
  q('[data-map="in"]').onclick=()=>factor(1.35);
  q('[data-map="out"]').onclick=()=>factor(1/1.35);
  function overview(){selectSegment(-1);onOverview?.();}
  q('[data-map="fit"]').onclick=overview;
  function focusStop(name){
   const loc=point(name);if(!loc||!names.includes(name))return false;
   focus=name;[cx,cy]=loc;
   const stop=data.stops[name];q('.map-place-note').textContent=stop.remark?'参考点：'+stop.remark:'';
   for(const b of pinlist.children)b.setAttribute('aria-pressed',String(b.dataset.pin===focus));
   repaint();onFocus?.(name);return true;
  }
  function selectSegment(index){
   if(index!==-1&&!route[index]?.length)return false;
   activeSegment=index;fit();return true;
  }
  function setRoute(newNames,paths=[]){
   const sameRoute=JSON.stringify(newNames)===JSON.stringify(names);
   names=newNames;route=paths.map(p=>p.coordinates.map(project));activeSegment=-1;
   if(sameRoute){fit();return;}
   focus='';pinlist.replaceChildren();q('.map-place-note').textContent='';
   [...new Set(names)].forEach((name,i)=>{
    if(!point(name))return;
    const b=document.createElement('button');b.type='button';b.dataset.pin=name;
    b.textContent=String(i+1).padStart(2,'0')+' '+name+(data.stops[name].approximate?' · 参考点':'');
    b.setAttribute('aria-pressed','false');
    if(onInspect){b.setAttribute('aria-haspopup','dialog');b.setAttribute('aria-label','查看地点：'+name);}
    b.onclick=()=>{if(onInspect)onInspect(name,b);else focusStop(name);};pinlist.append(b);
   });
   fit();
  }
  const ro=new ResizeObserver(resize);ro.observe(cv);resize();
  return {setRoute,focusStop,selectSegment,destroy(){ro.disconnect();cancelAnimationFrame(frame);host.replaceChildren();}};
 }
 return {mount};
})();


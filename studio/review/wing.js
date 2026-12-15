/* Original illustrated Hankou, in arbitrary scene units; no geographic data. */
window.WuhanFlight = (() => {
  const stops = {'江汉路站':[-202,69],'大智路站':[102,115],'平和打包厂':[217,35],
    '黎黄陂路':[89,-45],'兰陵路':[11,-18],'江汉关大楼':[-184,-76],'汉口江滩':[185,-105],'吉庆街':[-57,77]};
  const mix = (a,b,t)=>a+(b-a)*t, ease = t=>t*t*(3-2*t);
  const duration = 12;
  function mount(host, options={}){
    host.innerHTML='<style>'+
    '.wf{background:#142935;color:#fff5df;overflow:hidden;border-radius:16px;line-height:1.4;font:14px system-ui,sans-serif;isolation:isolate;min-width:0}.wf-frame{position:relative;height:clamp(330px,42vw,505px)}.wf canvas{width:100%;height:100%;display:block;cursor:pointer}.wf-bar,.wf-play,.wf-list{display:flex;align-items:center;gap:6px}.wf-bar{position:absolute;top:14px;left:14px;background:#102938dc;border-radius:28px;padding:3px;gap:1px}.wf button{background:none;border:0;color:inherit;font:600 13px system-ui;padding:0 13px;min-height:40px;border-radius:24px;white-space:nowrap;cursor:pointer}.wf button[aria-pressed=true],.wf .wf-go{background:#fff3da;color:#152c36}.wf .wf-go{min-width:58px}.wf-list{flex-wrap:wrap;padding:7px 10px 0}.wf-list button{padding:0 7px;font-size:12px}.wf-list button[aria-pressed=true]{background:#324855;color:#ffd69a}.wf-play{padding:9px 13px;gap:10px}.wf input{flex:1;min-width:34px;margin:0;padding:0;border:0;accent-color:#fb9267;height:38px}.wf time{font:12px monospace;color:#eee3cc}.wf .wf-save{border:1px solid #98a5a7;padding:0 10px}.wf button:disabled{opacity:.52;cursor:default}.wf-note{padding:0 15px 13px;font:12px/1.6 system-ui;color:#c3cecd}.wf :focus-visible{outline:2px solid #ff9c73;outline-offset:-2px}</style>'+
    '<div class="wf"><div class="wf-frame"><canvas role="img" aria-label="汉口虚拟航拍，点选站点或用下方按钮切换"></canvas><div class="wf-bar"><button type="button" aria-pressed="true">航拍</button><button type="button" aria-pressed="false">俯瞰</button></div></div><div class="wf-list"></div><div class="wf-play"><button class="wf-go" type="button">播放</button><input aria-label="短片进度" type="range" min="0" max="1200" value="0"><time>00:00</time><button class="wf-save" type="button">导出视频</button></div><div class="wf-note" role="status"></div></div>';
    const el=s=>host.querySelector(s), canvas=el('canvas'), c=canvas.getContext('2d',{alpha:false});
    const [air,map]=host.querySelectorAll('.wf-bar button'), play=el('.wf-go'), seek=el('input'), save=el('.wf-save'), note=el('.wf-note'), list=el('.wf-list'), clock=el('time');
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    let names=[], route=[], pins=[], t=0, tilt=1, target=1, playing=false, last=0, raf=0, recording=null;
    const mime=window.MediaRecorder && MediaRecorder.isTypeSupported && canvas.captureStream && ['video/webm;codecs=vp8','video/webm'].find(m=>MediaRecorder.isTypeSupported(m));
    const info='手绘模拟 · 非实景，不能用于导航'+(mime?' · 12 秒无声 WebM':' · 当前浏览器仅支持预览');
    note.textContent=info;
    save.hidden=!mime;
    function resize(){
      if(recording) return;
      const ratio=Math.min(devicePixelRatio||1,2,1600/Math.max(canvas.clientWidth,1));
      canvas.width=Math.max(2,2*Math.round(canvas.clientWidth*ratio/2));
      canvas.height=Math.max(2,2*Math.round(canvas.clientHeight*ratio/2));
      paint();
    }
    const rnd=i=>{const n=Math.sin(i*31.517+19)*49231;return n-Math.floor(n)};
    function paint(){
      if(!route.length || canvas.clientWidth<2) return;
      const w=canvas.clientWidth,h=canvas.clientHeight, at=t*(route.length-1), seg=Math.max(0,Math.floor(at)), a=route[seg], b=route[seg+1]||a;
      const pos=a.map((v,i)=>mix(v,b[i],ease(at-seg)));
      const drift=tilt*(reduced.matches?0:Math.sin(Math.PI*t));
      const sx=Math.min(w/560,h/390)*(1+drift*.75), sy=(h/450)*(1-tilt*.24)*(1+drift*.44);
      const ox=w/2-sx*pos[0]*drift*.84, oy=h*(.5+tilt*.151)-sy*pos[1]*drift*.7;
      const skew=tilt*(.23+.11*drift), rise=tilt*Math.min(1.38,h/380);
      const P=(x,y,z=0)=>[ox+sx*(x+skew*y),oy+sy*y-rise*z];
      const Y=y=>P(0,y)[1];
      c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
      function poly(pts,color,line=0){
        c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
        if(line){c.strokeStyle=color;c.lineWidth=line;c.stroke()}else{c.fillStyle=color;c.fill()}
      }
      function box(x,y,u,v,color){c.fillStyle=color;c.fillRect(x,y,u,v)}
      function dot(x,y,r,color){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill()}
      function gradient(y1,y2,...colors){const g=c.createLinearGradient(0,y1,0,y2);colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));return g}
      const bank=Y(-128), far=bank-h*(.28+.28*(1-tilt));
      box(0,0,w,h,gradient(0,Math.max(1,far),'#efa580','#ffe2af'));
      const sun=w*.73-drift*38;
      dot(sun,far-30,h*.072,'#fff3bf');
      for(let i=-3;i<w/12+4;i++){
        const x=i*12-drift*25,bh=6+rnd(i)*29+(i%9===0?30:0);
        box(x,far-bh,13,bh+1,'#ac8680');
        box(x+4,far-bh*.67,16,bh*.67+1,'#6d6970');
      }
      box(0,far,w,bank-far+1,gradient(far,bank,'#eab891','#67989a','#266678'));
      for(let i=0;i<210;i++){
        const x=rnd(i)*w,y=rnd(i+358);
        box(x,mix(far,bank,y),3+rnd(i+204)*18,1,Math.abs(x-sun)<(15+y*60)?'#ffe2a0bb':'#ffeacd48');
      }
      const deck=far+14;
      for(const x of [w*.18-drift*40,w*.48-drift*40]){
        for(let k=-6;k<=6;k++) poly([[x,deck-39],[x+k*w*.023,deck]],'#f6d3a9',.8);
        box(x-2,deck-45,4,55,'#424a59');
      }
      box(0,deck,w,3,'#3b505e');
      for(let i=0;i<2;i++){
        const x=w*(i?.68:.22)+(i?-1:1)*drift*30,y=mix(far,bank,i?.72:.48);
        box(x-8,y-5,17,6,'#ffeed2');box(x-4,y-8,7,3,'#ba5438');
        poly([[x-17,y],[x+17,y],[x+11,y+5],[x-13,y+5]],'#173749');
        poly([[x-13,y+4],[x-48,y+6],[x-21,y+2]],'#f7deb176');
      }
      box(0,bank,w,h-bank,'#d1bc93');box(0,bank,w,Y(-86)-bank,'#748e66');
      box(0,bank,w,4,'#ffe2b5');box(0,Y(-116),w,4,'#eed1a5');
      for(let i=-23;i<24;i++){
        const [x,y]=P(27*i,-93-rnd(i)*15);dot(x,y,8,'#395e51');dot(x-2,y-3,6,'#91a363');
      }
      c.lineJoin='round';c.lineCap='round';
      for(let i=-10;i<=10;i++)poly([P(i*70,-88),P(i*70,390)],'#f7dfb7',6);
      for(let j=0;j<7;j++){
        const y=-83+j*58;
        box(0,Y(y),w,5,'#ffe6ba');
        for(let i=-10;i<10;i++){
          const x=i*70,seed=i*18+j;
          if(P(x+70,y+58)[0]<0||P(x,y)[0]>w)continue;
          for(let k=0;k<2;k++){
            const l=x+6+k*31,r=l+27,n=y+9,m=y+48-rnd(seed+k)*11;
            const z=8+20*rnd(seed+45*k)+(j>2&&i%4===0?22:0);
            poly([P(l,m),P(r,m),P(r+8,m+5),P(l+9,m+5)],'#88634e61');
            poly([P(l,m),P(l,m,z),P(r,m,z),P(r,m)],'#e8b680');
            poly([P(l,n),P(l,n,z),P(l,m,z),P(l,m)],'#816252');
            if(tilt>.3)for(let f=0;f<3;f++)poly([P(l+4+f*8,m,z*.65),P(l+4+f*8,m,z*.32)],'#795957',2);
            const roof=rnd(seed-k)>.5?'#b46446':'#7d7f78';
            poly([P(l,n,z),P(r,n,z),P(r,m,z),P(l,m,z)],roof);
            poly([P(l,n,z),P(r,n,z),P(r,(m+n)/2,z+3),P(l,(m+n)/2,z+3)],'#ffdb9e66');
          }
          const [tx,ty]=P(x+1,y+35);dot(tx,ty,5,'#496a54');dot(tx-1,ty-2,3,'#94a161');
        }
      }
      const [cx,cy]=P(-183,-65);const z=rise*58;
      if(z>1){
        box(cx-9,cy-z,18,z,'#ffe1a7');box(cx-9,cy-z,5,z,'#b88461');
        box(cx-11,cy-z,22,4,'#67473d');poly([[cx-9,cy-z],[cx,cy-z-15],[cx+9,cy-z]],'#33545b');
        dot(cx+1,cy-z+12,6,'#543b39');dot(cx+1,cy-z+12,5,'#ffefc9');
        poly([[cx-2,cy-z+12],[cx+1,cy-z+12],[cx+1,cy-z+9]],'#483333',1.2);
      }
      box(0,0,w,h,gradient(0,h,'#11213219','#11213204','#1027336e'));
      pins=route.map(p=>P(...p));
      const track=[...pins.slice(0,seg+1),P(...pos)];
      poly(pins,'#283944',7);poly(pins,'#fff4ce',4);poly(track,'#e74421',4);
      const active=Math.round(at);
      const used=[];
      c.font='bold 12px system-ui,sans-serif';c.textBaseline='middle';c.textAlign='center';
      pins.forEach(([x,y],i)=>{
        dot(x,y,8,'#193949');dot(x,y,5,i===active?'#ff6940':'#ffefc7');
        const width=c.measureText(names[i]).width+21,left=Math.max(5,Math.min(w-width-5,x-width/2));
        let top=[y-41,y+14,y-73,y+46].find(v=>v>60&&v<h-29&&!used.some(([a,b,d])=>left<a+d+2&&left+width>a-2&&Math.abs(v-b)<29));
        if(top==null) return;
        used.push([left,top,width]);pins[i].push(left,top,width);
        c.beginPath();if(c.roundRect)c.roundRect(left,top,width,26,8);else c.rect(left,top,width,26);
        c.fillStyle=i===active?'#a63521':'#122f3df2';c.fill();c.fillStyle='#fff4dd';c.fillText(names[i],left+width/2,top+13);
      });
      const [x,y]=P(...pos);dot(x,y,13,'#ff6a3955');dot(x,y,8,'#fff4d6');dot(x,y,5,'#e44b24');
      box(0,h-55,w,55,gradient(h-55,h,'#13273400','#132734e8'));
      const caption=active===0?'我从'+names[0]+'出发':active===names.length-1?'我到了，'+names[active]:'我在'+names[active]+'停一站';
      c.textAlign='left';c.fillStyle='#fff4de';c.font='bold 14px system-ui';c.fillText(caption,14,h-18,Math.max(60,w-125));
      c.textAlign='right';c.font='bold 11px system-ui';c.fillText(target?'汉口  /  模拟航拍':'汉口  /  示意图',w-13,h-18);
      seek.value=Math.round(t*1200);clock.textContent='00:'+String(Math.floor(t*duration)).padStart(2,'0');
      Array.from(list.children).forEach((item,i)=>item.setAttribute('aria-pressed',String(i===active)));
      play.textContent=playing?'暂停':t===1?'重播':'播放';
    }
    function frame(now){
      raf=0;
      const dt=Math.min(100,Math.max(0,now-last));last=now;
      if(playing)t=Math.min(1,t+dt/(duration*1000));
      if(t>=1)playing=false;
      tilt=reduced.matches?target:mix(tilt,target,1-Math.exp(-dt/120));
      if(Math.abs(target-tilt)<.002)tilt=target;
      paint();
      if(recording&&t===1){recording.stop();return}
      if(playing||tilt!==target)request();
    }
    function request(){if(!raf)raf=requestAnimationFrame(frame)}
    function jump(progress){if(recording)return;playing=false;t=progress;paint()}
    function view(mode){
      target=mode;air.setAttribute('aria-pressed',String(!!mode));map.setAttribute('aria-pressed',String(!mode));
      last=performance.now();request();
    }
    air.onclick=()=>view(1);map.onclick=()=>view(0);
    play.onclick=()=>{if(t>=1)t=0;playing=!playing;last=performance.now();paint();request()};
    seek.oninput=()=>jump(+seek.value/1200);
    canvas.onclick=e=>{
      const {left,top}=canvas.getBoundingClientRect(),x=e.clientX-left,y=e.clientY-top;
      const i=pins.findIndex(([u,v,l,m,b])=>Math.hypot(x-u,y-v)<20||(x>=l&&x<=l+b&&y>=m&&y<=m+26));
      if(i>=0)selectStop(i);
    };
    function lock(value){[air,map,play,seek,...list.children].forEach(b=>b.disabled=value);save.textContent=value?'取消':'导出视频'}
    function cancel(){if(!recording)return;const r=recording;recording=null;playing=false;if(r.state!=='inactive')r.stop();lock(false);note.textContent=info;resize()}
    save.onclick=()=>{
      if(recording){cancel();return}
      let stream;
      try{
        stream=canvas.captureStream(25);
        const rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:4500000}),parts=[];
        rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};
        rec.onstop=()=>{
          stream.getTracks().forEach(s=>s.stop());
          if(recording!==rec)return;
          recording=null;lock(false);resize();
          if(!parts.length){note.textContent='未生成视频，请换浏览器重试';return}
          const url=URL.createObjectURL(new Blob(parts,{type:mime})),link=document.createElement('a');
          link.href=url;link.download='汉口-'+names.join('-')+'.webm';link.textContent='保存视频';link.style.color='#ffdda9';
          note.textContent='模拟短片已生成 · ';note.append(link);link.click();
          setTimeout(()=>{URL.revokeObjectURL(url);if(link.isConnected)note.textContent=info},120000);
        };
        rec.onerror=()=>{cancel();note.textContent='录制失败，可继续预览'};
        t=0;tilt=target;paint();rec.start();recording=rec;lock(true);playing=true;last=performance.now();request();
        note.textContent='正在本机录制当前视角，请保持页面在前台';
      }catch(e){stream?.getTracks().forEach(s=>s.stop());cancel();note.textContent='此浏览器无法录制，可继续预览'}
    };
    function selectStop(i){
      if(i<0||i>=names.length)return false;
      jump(i/Math.max(1,names.length-1));
      options.onFocus?.(names[i]);return true;
    }
    const observer=new ResizeObserver(resize);observer.observe(canvas);resize();
    return {setRoute(values){
      if(names.length&&JSON.stringify(values)===JSON.stringify(names))return;
      cancel();playing=false;t=0;names=values.filter(Boolean);route=names.map((s,i)=>stops[s]||[-180+i*180,0]);
      list.replaceChildren();note.textContent=info;
      names.forEach((s,i)=>{const b=document.createElement('button');b.type='button';b.textContent='0'+(i+1)+' '+s;b.onclick=()=>selectStop(i);list.append(b)});
      el('.wf').hidden=!names.length;if(names.length)resize();
      paint();
    },focusStop(name){return selectStop(names.indexOf(name));},destroy(){cancel();observer.disconnect();cancelAnimationFrame(raf);host.replaceChildren()}};
  }
  return {mount};
})();

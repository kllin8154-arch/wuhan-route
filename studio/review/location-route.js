(function(root){
 // Browser fixes enter memory only. This module never calls a network or storage API.
 const distance=(a,b)=>{
  const r=Math.PI/180, u=a[1]*r,v=b[1]*r;
  return 12742000*Math.asin(Math.min(1,Math.sqrt(Math.sin((v-u)/2)**2+Math.cos(u)*Math.cos(v)*Math.sin((b[0]-a[0])*r/2)**2)));
 };
 function nearest(graph,fix){
  if(!fix||![fix.longitude,fix.latitude,fix.accuracy].every(Number.isFinite)||fix.accuracy<=0||Math.abs(fix.longitude)>180||Math.abs(fix.latitude)>90)return {state:'invalid'};
  if(!graph?.bounds)return {state:'no-graph'};
  const {longitude:x,latitude:y,accuracy}=fix,[w,s,e,n]=graph.bounds;
  if(x<w||x>e||y<s||y>n)return {state:'out'};
  if(accuracy>45)return {state:'coarse'};
  let by=Infinity,id=-1;
  // Use actual mapped nodes only, never draw a connector from the received device fix.
  graph.nodes.forEach((p,i)=>{
   if(p[0]<w||p[0]>e||p[1]<s||p[1]>n)return;
   const d=distance([x,y],p);if(d<by){by=d;id=i;}
  });
  return id>=0&&by<=28?{state:'near',id,snap:graph.nodes[id],offset:Math.round(by),accuracy:Math.ceil(accuracy)}:{state:'no-access'};
 }
 const makeHeap=()=>{
  const a=[];
  return {push(item){let i=a.push(item)-1;while(i){const p=(i-1)>>1;if(a[p][0]<=item[0])break;a[i]=a[p];i=p;}a[i]=item;},
   pop(){if(!a.length)return null;const t=a[0],x=a.pop();if(a.length){let i=0;while(2*i+1<a.length){let k=2*i+1;if(k+1<a.length&&a[k+1][0]<a[k][0])k++;if(a[k][0]>=x[0])break;a[i]=a[k];i=k;}a[i]=x;}return t;}};
 };
 function connect(graph,id){
  if(!graph?.nodes?.[id])return {};
  const adjacency=Array.from({length:graph.nodes.length},()=>[]);
  graph.edges.forEach(([a,b,weight,length])=>adjacency[a].push([b,weight,length]));
  const dist=new Float64Array(adjacency.length).fill(Infinity),back=new Int32Array(adjacency.length).fill(-1),heap=makeHeap();
  dist[id]=0;heap.push([0,id]);
  let item;
  while((item=heap.pop())){
   const [cost,u]=item;if(dist[u]!==cost)continue;
   for(const [v,w]of adjacency[u])if(cost+w<dist[v]){dist[v]=cost+w;back[v]=u;heap.push([cost+w,v]);}
  }
  const routes={};
  for(const [name,n]of Object.entries(graph.anchors)){
   if(!Number.isFinite(dist[n]))continue;
   const ids=[n];let i=n;while(i!==id){i=back[i];if(i<0)break;ids.push(i);}
   if(i!==id)continue;
   const coordinates=ids.reverse().map(i=>graph.nodes[i]);
   // Consistent with named-point ETA: measured using the displayed vertex sequence.
   const meters=coordinates.slice(1).reduce((sum,p,j)=>sum+distance(coordinates[j],p),0);
   routes[name]={coordinates:meters?coordinates:[],meters,minutes:Math.ceil(meters/72)};
  }
  return routes;
 }
 function request(geolocation,onFix,onError){
  if(!geolocation?.getCurrentPosition){onError('unsupported');return false;}
  try {
   geolocation.getCurrentPosition(p=>onFix(p.coords),e=>onError(e?.code===1?'denied':e?.code===3?'timeout':'unavailable'),
    {enableHighAccuracy:false,maximumAge:0,timeout:10000});
   return true;
  } catch {onError('unavailable');return false;}
 }
 root.WuhanLocation={nearest,connect,request};
})(globalThis);


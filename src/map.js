/* ===== Roadmap geometry (UI Stage 3, revision 4). Pure functions: levels, positions and unobstructed connector routes, all from the tree in use. No I/O, no records. ===== */
function depthMap(model){
 const memo=new Map(),active=new Set(),parents=new Map(model.nodes.map(n=>[n.id,[]]));
 model.edges.forEach(e=>parents.get(e.to)?.push(e.from));
 function depth(id){if(memo.has(id))return memo.get(id);if(active.has(id))return 0;active.add(id);const d=Math.max(0,...(parents.get(id)||[]).map(x=>depth(x)+1));active.delete(id);memo.set(id,d);return d;}
 model.nodes.forEach(n=>depth(n.id));return memo;
}
function layoutMap(model){
 const d=depthMap(model),columns=[];
 model.nodes.forEach(n=>{const k=d.get(n.id)||0;(columns[k]??=[]).push(n);});
 columns.forEach(col=>col.sort((a,b)=>a.order-b.order||a.id.localeCompare(b.id)));
 const W=214,Ht=82,GX=58,GY=10,PAD=16,top=34,pos=new Map();
 // Stable columns by longest prerequisite chain; align tops to reduce blank space and keep root nodes discoverable.
 const rows=Math.max(1,...columns.map(c=>c.length)),maxHeight=rows*(Ht+GY)-GY;
 columns.forEach((col,k)=>{col.forEach((n,i)=>pos.set(n.id,{x:PAD+k*(W+GX),y:top+i*(Ht+GY),w:W,h:Ht}));});
 const layout={pos,columns,width:Math.max(1,columns.length)*(W+GX)-GX+2*PAD,height:top+maxHeight+PAD};
 // Plan safe corridors before assigning x coordinates. Only busy gutters
 // reserve additional tracks; ordinary card sizes and row/column spacing stay.
 layout.routing=planTopicRoutes(model,layout);
 let offset=0;columns.forEach((col,k)=>{if(k)offset+=layout.routing.gaps[k-1].width-GX;col.forEach(n=>{pos.get(n.id).x+=offset;});});layout.width+=offset;
 return layout;
}
// Deterministic, obstacle-aware, left-to-right orthogonal routing. Only the authored
// edge list is routed. Node positions, level order and stage dimensions stay fixed.
function planTopicRoutes(model,layout){
 const edges=model.edges,positions=layout.pos,cols=layout.columns,level=new Map();
 cols.forEach((col,j)=>col.forEach(n=>level.set(n.id,j)));
 const key=e=>e.from+'>'+e.to,order=ids=>ids.slice().sort((a,b)=>positions.get(a).y-positions.get(b).y||level.get(a)-level.get(b)||a.localeCompare(b));
 const inPorts=new Map(),outPorts=new Map(),bridgeUses=cols.map(()=>[]),gaps=cols.slice(1).map(()=>({width:58,transitions:[]}));
 const clearance=3;
 for(const n of model.nodes){
  const r=positions.get(n.id);
  const assign=(ids,ports,makeKey,offset)=>{
   const ordered=order(ids),slots=[];for(let y=r.y+offset;y<=r.y+r.h-8;y+=6)slots.push(y);
   ordered.forEach((id,i)=>ports.set(makeKey(id),ordered.length<=slots.length?slots[Math.round((i+.5)*slots.length/ordered.length-.5)]:Math.round(r.y+8+(r.h-16)*(i+.5)/ordered.length)));
  };
  assign(edges.filter(e=>e.from===n.id).map(e=>e.to),outPorts,id=>n.id+'>'+id,9);
  assign(edges.filter(e=>e.to===n.id).map(e=>e.from),inPorts,id=>id+'>'+n.id,12);
 }
 const rectCols=cols.map(col=>col.map(n=>positions.get(n.id)));
 // Safe lanes in inter-row gaps, and empty rows in shorter columns. The top
 // is reserved for level captions. Bottom padding is also available.
 const maxY=layout.height-clearance;
 const crossingLanes=rectCols.map(rs=>{
  const ys=[];for(let i=0;i<rs.length;i++){const begin=rs[i].y+rs[i].h+clearance,stop=i+1<rs.length?rs[i+1].y-clearance:maxY;for(let y=begin;y<=stop;y+=4)ys.push(y);}return ys;
 });
 const plans=[];
 const safe=(j,y)=>rectCols[j].every(r=>y<=r.y-clearance||y>=r.y+r.h+clearance);
 const outY=cols.map((_,j)=>edges.filter(e=>level.get(e.from)===j).map(e=>[key(e),outPorts.get(key(e))]));
 const inY=cols.map((_,j)=>edges.filter(e=>level.get(e.to)===j).map(e=>[key(e),inPorts.get(key(e))]));
 const near=(ys,y,weight)=>ys.reduce((v,w)=>v+(Math.abs(w-y)<3?weight*(w===y?1:.25):0),0);
 const trackCost=(j,y,id)=>near(bridgeUses[j],y,50000)+near(bridgeUses[j-1]||[],y,4500)+near(bridgeUses[j+1]||[],y,4500)+near((outY[j-1]||[]).filter(x=>x[0]!==id).map(x=>x[1]),y,600)+near((inY[j+1]||[]).filter(x=>x[0]!==id).map(x=>x[1]),y,600);
 // Route local dependencies first, so a short dependency can take a nearby lane. Preserve original edge ordering after routing.
 const sequence=edges.slice().sort((a,b)=>(level.get(a.to)-level.get(a.from))-(level.get(b.to)-level.get(b.from))||level.get(a.from)-level.get(b.from)||positions.get(a.from).y-positions.get(b.from).y||key(a).localeCompare(key(b)));
 for(const e of sequence){
  const id=key(e),start=level.get(e.from),end=level.get(e.to),sy=outPorts.get(id),ey=inPorts.get(id);
  if(!(end>start))throw Error('Roadmap cannot route non-forward prerequisite '+id);
  // Dynamic programming chooses a safe horizontal crossing for every intervening
  // column; cost favors short paths, fewer bends and unused horizontal lanes.
  const levels=[{ys:[sy],cost:[0],prev:[]}];
  for(let j=start+1;j<=end;j++){
   const ys=j===end?[ey]:[...new Set([...crossingLanes[j],...([sy,ey].filter(y=>safe(j,y)))])].sort((x,y)=>x-y);
   if(!ys.length)throw Error('No safe roadmap corridor '+id);
   const last=levels.at(-1),cost=[],prev=[],suffix=[];
   // Sorted lanes: the min of priorCost+|priorY-y| is found in one
   // sweep using left-prefix/right-suffix minima. Same-y transitions add no bend.
   let ri=-1;for(let k=last.ys.length-1;k>=0;k--){if(ri<0||last.cost[k]+last.ys[k]<=last.cost[ri]+last.ys[ri])ri=k;suffix[k]=ri;}
   let at=0,li=-1;
   for(const y of ys){
    while(at<last.ys.length&&last.ys[at]<y){if(li<0||last.cost[at]-last.ys[at]<last.cost[li]-last.ys[li])li=at;at++;}
    const eq=at<last.ys.length&&last.ys[at]===y?at:-1,right=suffix[eq>=0?at+1:at]??-1;
    let best=Infinity,bi=-1;
    for(const k of [li,eq,right])if(k>=0){const d=Math.abs(last.ys[k]-y),score=last.cost[k]+d+(d?22:0);if(score<best||score===best&&k<bi){best=score;bi=k;}}
    cost.push(best+(j===end?0:trackCost(j,y,id)));prev.push(bi);
   }
   levels.push({ys,cost,prev});
  }
  const ys=[];let i=0;for(let j=levels.length-1;j>=0;j--){ys[j]=levels[j].ys[i];i=levels[j].prev[i];}
  for(let j=start+1;j<end;j++)bridgeUses[j].push(ys[j-start]);
  plans.push({edge:e,id,start,end,ys});
  for(let j=start;j<end;j++){const u=ys[j-start],v=ys[j-start+1];gaps[j].transitions.push({id,u,v,low:Math.min(u,v),high:Math.max(u,v),last:j===end-1});}
 }
 // Interval coloring gives the necessary number of vertical lanes without
 // coincident trunks. Allow a 2px end separation so touching turns stay distinct.
 for(const g of gaps){
  const vertical=g.transitions.filter(t=>t.u!==t.v).sort((a,b)=>a.low-b.low||a.high-b.high||a.id.localeCompare(b.id)),end=[];
  for(const t of vertical){const i=end.findIndex(y=>y+2<=t.low);if(i<0)end.push(t.high);else end[i]=t.high;}
  g.width=Math.max(58,8+4*Math.max(0,end.length-1)+12);
 }
 return {plans,gaps};
}
function routeTopicConnectors(model,layout){
 const {plans,gaps}=layout.routing||planTopicRoutes(model,layout),positions=layout.pos,cols=layout.columns,routeMap=new Map();
 const overlap=(a,b,c,d)=>Math.max(0,Math.min(Math.max(a,b),Math.max(c,d))-Math.max(Math.min(a,b),Math.min(c,d)));
 const tidy=pts=>{
  const out=[];for(const p of pts){const last=out.at(-1);if(last&&last[0]===p[0]&&last[1]===p[1])continue;const prev=out.at(-2);if(prev&&last&&(prev[0]===last[0]&&last[0]===p[0]||prev[1]===last[1]&&last[1]===p[1]))out.pop();out.push(p);}return out;
 };
 for(let j=0;j<gaps.length;j++){
  const g=gaps[j],a=positions.get(cols[j][0].id),b=positions.get(cols[j+1][0].id),left=a.x+a.w,right=b.x;
  const tracks=[];for(let x=left+8;x<=right-12;x+=4)tracks.push({x,end:-Infinity});
  const horiz=g.transitions.filter(t=>t.u===t.v).map(t=>[left,t.u,t.last?right-2:right]);
  for(const t of g.transitions.filter(t=>t.u!==t.v).sort((a,b)=>a.low-b.low||a.high-b.high||a.id.localeCompare(b.id))){
   const endX=t.last?right-2:right;
   const score=x=>horiz.reduce((cost,s)=>cost+(s[1]===t.u?overlap(left,x,s[0],s[2])*25:0)+(s[1]===t.v?overlap(x,endX,s[0],s[2])*25:0),Math.abs(x-(left+right)/2)*.05);
   const free=tracks.filter(v=>v.end+2<=t.low).sort((a,b)=>score(a.x)-score(b.x)||a.x-b.x);
   if(!free.length)throw Error('Roadmap track allocation failed: '+t.id);
   t.x=free[0].x;free[0].end=t.high;horiz.push([left,t.u,t.x],[t.x,t.v,endX]);
  }
  for(const t of g.transitions)t.right=t.last?right-2:right;
 }
 for(const p of plans){
  const a=positions.get(p.edge.from),points=[[a.x+a.w,p.ys[0]]];
  for(let j=p.start;j<p.end;j++){
   const t=gaps[j].transitions.find(t=>t.id===p.id);
   if(t.u!==t.v)points.push([t.x,t.u],[t.x,t.v]);points.push([t.right,t.v]);
   if(j<p.end-1){const r=positions.get(cols[j+1][0].id);points.push([r.x+r.w,t.v]);}
  }
  routeMap.set(p.id,tidy(points));
 }
 return model.edges.map(e=>({edge:e,points:routeMap.get(e.from+'>'+e.to)}));
}
function connectorPath(points){return points.map(([x,y],i)=>(i?'L':'M')+x+' '+y).join(' ');}
const RMAP = { depthMap, layoutMap, planTopicRoutes, routeTopicConnectors, connectorPath };
if (typeof module !== 'undefined') module.exports = RMAP;

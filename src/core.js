/* Mosaic Maker core: pattern generators + kit geometry + Bambu 3MF writer.
   Needs globals: ClipperLib, d3 (d3-delaunay), earcut. Units: mm, y up. */
const MM = (() => {
const CL = ClipperLib, SC = 1000;
// ---------- RNG ----------
function rng(seed){let a=seed>>>0||1;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
// ---------- clipper helpers (paths = int clipper paths) ----------
const toP = pts => pts.map(p=>({X:Math.round(p[0]*SC),Y:Math.round(p[1]*SC)}));
const fromP = p => p.map(q=>[q.X/SC,q.Y/SC]);
function op(a,b,type){const c=new CL.Clipper();c.StrictlySimple=true;c.AddPaths(a,CL.PolyType.ptSubject,true);if(b&&b.length)c.AddPaths(b,CL.PolyType.ptClip,true);const s=new CL.Paths();c.Execute(type,s,CL.PolyFillType.pftNonZero,CL.PolyFillType.pftNonZero);return s}
const union=(a,b)=>op(a,b||[],CL.ClipType.ctUnion), diff=(a,b)=>op(a,b,CL.ClipType.ctDifference), inter=(a,b)=>op(a,b,CL.ClipType.ctIntersection);
function offset(a,d,round){const o=new CL.ClipperOffset(2,0.05*SC);o.AddPaths(a,round?CL.JoinType.jtRound:CL.JoinType.jtMiter,CL.EndType.etClosedPolygon);const s=new CL.Paths();o.Execute(s,d*SC);return s}
function strokes(lines,r){const o=new CL.ClipperOffset(2,0.02*SC);o.AddPaths(lines.map(toP),CL.JoinType.jtRound,CL.EndType.etOpenRound);const s=new CL.Paths();o.Execute(s,r*SC);return s}
const area=a=>a.reduce((s,p)=>s+CL.Clipper.Area(p),0)/SC/SC;
const clean=a=>CL.Clipper.CleanPolygons(a,0.01*SC).filter(p=>p.length>2);
// split paths into [{outer, holes}] islands
function islands(a){
  const outs=[],holes=[];for(const p of a){(CL.Clipper.Area(p)>0?outs:holes).push(p)}
  const isl=outs.map(o=>({outer:o,holes:[]}));
  for(const h of holes){const f=isl.find(i=>CL.Clipper.PointInPolygon(h[0],i.outer)!==0)||isl[0];if(f)f.holes.push(h)}
  return isl;
}
const islPaths=i=>[i.outer,...i.holes];
function bbox(a){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const p of a)for(const q of p){x0=Math.min(x0,q.X);y0=Math.min(y0,q.Y);x1=Math.max(x1,q.X);y1=Math.max(y1,q.Y)}return[x0/SC,y0/SC,x1/SC,y1/SC]}
function xform(a,f){return a.map(p=>p.map(q=>{const r=f(q.X/SC,q.Y/SC);return{X:Math.round(r[0]*SC),Y:Math.round(r[1]*SC)}}))}
// ---------- polylabel (pole of inaccessibility) ----------
function segD2(px,py,a,b){let x=a[0],y=a[1],dx=b[0]-x,dy=b[1]-y;if(dx||dy){const t=((px-x)*dx+(py-y)*dy)/(dx*dx+dy*dy);if(t>1){x=b[0];y=b[1]}else if(t>0){x+=dx*t;y+=dy*t}}dx=px-x;dy=py-y;return dx*dx+dy*dy}
function sdist(x,y,rings){let inside=false,m=Infinity;for(const r of rings){for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;m=Math.min(m,segD2(x,y,a,b))}}return(inside?1:-1)*Math.sqrt(m)}
function polylabel(rings,prec=0.1){
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const p of rings[0]){x0=Math.min(x0,p[0]);y0=Math.min(y0,p[1]);x1=Math.max(x1,p[0]);y1=Math.max(y1,p[1])}
  const w=x1-x0,h=y1-y0,cs=Math.min(w,h);if(!cs)return{x:x0,y:y0,r:0};
  const cell=(x,y,h)=>{const d=sdist(x,y,rings);return{x,y,h,d,max:d+h*Math.SQRT2}};
  let q=[],hh=cs/2;for(let x=x0;x<x1;x+=cs)for(let y=y0;y<y1;y+=cs)q.push(cell(x+hh,y+hh,hh));
  let best=cell(x0+w/2,y0+h/2,0);
  let it=0;while(q.length&&it++<4000){q.sort((a,b)=>a.max-b.max);const c=q.pop();if(c.d>best.d)best=c;if(c.max-best.d<=prec)continue;const n=c.h/2;q.push(cell(c.x-n,c.y-n,n),cell(c.x+n,c.y-n,n),cell(c.x-n,c.y+n,n),cell(c.x+n,c.y+n,n))}
  return{x:best.x,y:best.y,r:best.d};
}
function pcaAngle(pts){let mx=0,my=0;for(const p of pts){mx+=p[0];my+=p[1]}mx/=pts.length;my/=pts.length;let a=0,b=0,c=0;for(const p of pts){const x=p[0]-mx,y=p[1]-my;a+=x*x;b+=x*y;c+=y*y}let ang=0.5*Math.atan2(2*b,a-c)*180/Math.PI;if(ang>90)ang-=180;if(ang<=-90)ang+=180;return ang}
// ---------- stroke font (4 wide x 6 tall grid) ----------
const G={
'0':[[[1,0],[3,0],[4,1],[4,5],[3,6],[1,6],[0,5],[0,1],[1,0]]],'1':[[[1,5],[2,6],[2,0]],[[1,0],[3,0]]],
'2':[[[0,5],[1,6],[3,6],[4,5],[4,4],[0,0],[4,0]]],'3':[[[0,5],[1,6],[3,6],[4,5],[4,4],[3,3],[2,3]],[[3,3],[4,2],[4,1],[3,0],[1,0],[0,1]]],
'4':[[[3,0],[3,6],[0,2],[4,2]]],'5':[[[4,6],[0,6],[0,3],[3,3],[4,2],[4,1],[3,0],[0,0]]],
'6':[[[4,5],[3,6],[1,6],[0,5],[0,1],[1,0],[3,0],[4,1],[4,2],[3,3],[0,3]]],'7':[[[0,6],[4,6],[1,0]]],
'8':[[[1,3],[0,4],[0,5],[1,6],[3,6],[4,5],[4,4],[3,3],[1,3],[0,2],[0,1],[1,0],[3,0],[4,1],[4,2],[3,3]]],
'9':[[[4,3],[1,3],[0,4],[0,5],[1,6],[3,6],[4,5],[4,1],[3,0],[1,0],[0,1]]],
A:[[[0,0],[0,4],[2,6],[4,4],[4,0]],[[0,2],[4,2]]],B:[[[0,0],[0,6],[3,6],[4,5],[4,4],[3,3],[0,3]],[[3,3],[4,2],[4,1],[3,0],[0,0]]],
C:[[[4,5],[3,6],[1,6],[0,5],[0,1],[1,0],[3,0],[4,1]]],D:[[[0,0],[0,6],[2,6],[4,4],[4,2],[2,0],[0,0]]],
E:[[[4,6],[0,6],[0,0],[4,0]],[[0,3],[3,3]]],F:[[[4,6],[0,6],[0,0]],[[0,3],[3,3]]],
G:[[[4,5],[3,6],[1,6],[0,5],[0,1],[1,0],[3,0],[4,1],[4,3],[2,3]]],H:[[[0,0],[0,6]],[[4,0],[4,6]],[[0,3],[4,3]]],
J:[[[4,6],[4,1],[3,0],[1,0],[0,1]]],K:[[[0,0],[0,6]],[[4,6],[0,2]],[[1,3],[4,0]]],L:[[[0,6],[0,0],[4,0]]],
M:[[[0,0],[0,6],[2,3],[4,6],[4,0]]],N:[[[0,0],[0,6],[4,0],[4,6]]],P:[[[0,0],[0,6],[3,6],[4,5],[4,4],[3,3],[0,3]]],
R:[[[0,0],[0,6],[3,6],[4,5],[4,4],[3,3],[0,3]],[[2,3],[4,0]]],T:[[[0,6],[4,6]],[[2,6],[2,0]]]};
const LETTERS='ABCDEFGHJKLMNPRT';
// text polylines in glyph units, centred; returns {lines,w,h}
function textLines(str,stacked){
  const line=s=>{const L=[];[...s].forEach((ch,i)=>(G[ch]||[]).forEach(pl=>L.push(pl.map(p=>[p[0]+i*5.6,p[1]]))));return{L,w:s.length*5.6-1.6}};
  let lines=[],w,h;
  if(stacked&&str.length>1){const a=line(str[0]),b=line(str.slice(1));w=Math.max(a.w,b.w);h=13.6;
    lines=[...b.L.map(pl=>pl.map(p=>[p[0]-b.w/2,p[1]-h/2])),...a.L.map(pl=>pl.map(p=>[p[0]-a.w/2,p[1]+7.6-h/2]))];}
  else{const a=line(str);w=a.w;h=6;lines=a.L.map(pl=>pl.map(p=>[p[0]-a.w/2,p[1]-3]))}
  return{lines,w,h};
}
// text as clipper paths: height hMM (cap height of one line), rotated ang, at cx,cy
function textPaths(T,hMM,ang,cx,cy,strokeMM){const s=hMM/6,ca=Math.cos(ang*Math.PI/180),sa=Math.sin(ang*Math.PI/180);
  const L=T.lines.map(pl=>pl.map(p=>{const x=p[0]*s,y=p[1]*s;return[cx+x*ca-y*sa,cy+x*sa+y*ca]}));
  return union(strokes(L,strokeMM/2));}
// fit an ID inside a region (clipper paths); returns {paths,h} or null
function fitLabel(region,id,o){
  const safe=offset(region,-o.labelMargin);if(!safe.length)return null;
  const rings=safe.map(fromP);const isl=islands(safe);if(!isl.length)return null;
  const big=isl.reduce((a,b)=>CL.Clipper.Area(a.outer)>CL.Clipper.Area(b.outer)?a:b);
  const pr=islPaths(big).map(fromP);const pl=polylabel(pr,0.05);const ang=pcaAngle(pr[0]);
  let best=null;
  for(const stacked of [false,true]){const T=textLines(id,stacked);
    for(const a of [0,ang]){
      const diag=Math.hypot(T.w,T.h)/6;let lo=0,hi=Math.min(o.maxH,2*pl.r/diag*1.6);
      const ok=h=>{const sw=Math.max(o.stroke,h*0.16);const tp=textPaths(T,h,a,pl.x,pl.y,sw);return area(diff(tp,safe))<0.002};
      if(hi<o.minH||!ok(o.minH))continue;lo=o.minH;
      for(let k=0;k<9;k++){const m=(lo+hi)/2;if(ok(m))lo=m;else hi=m}
      const score=lo*(stacked?0.85:1)*(a===0?1.08:1);
      if(!best||score>best.score)best={score,h:lo,T,a,x:pl.x,y:pl.y};
    }}
  if(!best)return null;const sw=Math.max(o.stroke,best.h*0.16);
  return{paths:textPaths(best.T,best.h,best.a,best.x,best.y,sw),h:best.h};
}
// ---------- frames ----------
function arc(cx,cy,r,a0,a1,n){const p=[];for(let i=0;i<=n;i++){const a=a0+(a1-a0)*i/n;p.push([cx+r*Math.cos(a),cy+r*Math.sin(a)])}return p}
function frame(shape,W,H){
  const D=Math.PI/180;
  switch(shape){
    case'gothic':{const ys=Math.max(H*0.25,H-W*0.866);return[[0,0],[W,0],[W,ys],...arc(0,ys,W,0,Math.min(60*D,Math.asin((H-ys)/W)),40).slice(1).filter(p=>p[0]>=W/2-1e-6),...arc(W,ys,W,Math.PI-Math.min(60*D,Math.asin((H-ys)/W)),Math.PI,40).filter(p=>p[0]<=W/2+1e-6),[0,ys]]}
    case'round':{const r=W/2,ys=Math.max(0,H-r);return[[0,0],[W,0],...arc(r,ys,r,0,Math.PI,80)]}
    case'oval':{const p=[];for(let i=0;i<160;i++){const a=i/160*2*Math.PI;p.push([W/2+W/2*Math.cos(a),H/2+H/2*Math.sin(a)])}return p}
    case'hexagon':return[[W/4,0],[3*W/4,0],[W,H/2],[3*W/4,H],[W/4,H],[0,H/2]];
    case'shield':{const k=H*0.45,L=[];for(let i=0;i<=40;i++){const t=i/40;L.push([W/2*Math.sin(t*Math.PI/2),k*Math.cos(t*Math.PI/2)])}return[[0,H],[0,k],...L.slice(1),...L.slice(0,-1).reverse().map(q=>[W-q[0],q[1]]),[W,H]]}
    default:return[[0,0],[W,0],[W,H],[0,H]];
  }
}
// ---------- generators: return [{pts, role}] covering the frame ----------
function voronoiCells(pts,F,b){const vor=d3.Delaunay.from(pts).voronoi(b);const out=[];for(let i=0;i<pts.length;i++){const c=vor.cellPolygon(i);if(c)out.push(c.slice(0,-1))}return out}
function relax(pts,Fp,b,it){for(let k=0;k<it;k++){const vor=d3.Delaunay.from(pts).voronoi(b);pts=pts.map((p,i)=>{const c=vor.cellPolygon(i);if(!c)return p;const s=inter([toP(c.slice(0,-1))],Fp);if(!s.length)return p;let ax=0,ay=0,A=0;for(const path of s){const q=fromP(path);for(let j=0,n=q.length;j<n;j++){const a=q[j],bb=q[(j+1)%n],cr=a[0]*bb[1]-bb[0]*a[1];A+=cr;ax+=(a[0]+bb[0])*cr;ay+=(a[1]+bb[1])*cr}}return A?[ax/(3*A),ay/(3*A)]:p})}return pts}
function inFrame(Fp,x,y){return CL.Clipper.PointInPolygon({X:Math.round(x*SC),Y:Math.round(y*SC)},Fp[0])!==0}
function scatter(R,Fp,W,H,n){const p=[];let g=0;while(p.length<n&&g++<n*50){const x=R()*W,y=R()*H;if(inFrame(Fp,x,y))p.push([x,y])}return p}
const GEN={
glass:{name:'Stained glass',roles:['glass'],params:[['count','Pieces',20,400,120,1],['relax','Smoothness',0,8,2,1],['style','Leading',['random','sunburst','radial','grid']]],
  make(P,W,H,Fp,R){const b=[-1,-1,W+1,H+1];let pts=[];
    if(P.style==='sunburst'){const fx=W/2,fy=H*0.18;const spokes=Math.max(6,Math.round(Math.sqrt(P.count)*1.6));for(let r=W*0.06,k=0;pts.length<P.count*1.6&&k<80;k++,r*=1.18){const off=(k%2)*0.5;for(let s=0;s<spokes;s++){const a=(s+off+R()*0.2)/spokes*Math.PI*2;const x=fx+r*Math.cos(a),y=fy+r*Math.sin(a);if(inFrame(Fp,x,y))pts.push([x,y])}}}
    else if(P.style==='radial'){const cx=W/2,cy=H/2;const ringN=Math.max(3,Math.round(Math.sqrt(P.count/3)));const Rm=Math.hypot(W,H)/2;for(let k=1;k<=ringN*1.6;k++){const r=Rm*k/(ringN*1.6);const n=Math.max(4,Math.round(2*Math.PI*r/(Rm/ringN)));for(let s=0;s<n;s++){const a=(s+(k%2)*0.5)/n*2*Math.PI;const x=cx+r*Math.cos(a),y=cy+r*Math.sin(a);if(inFrame(Fp,x,y))pts.push([x,y])}}pts.push([cx,cy])}
    else if(P.style==='grid'){const s=Math.sqrt(W*H/P.count);for(let y=s/2;y<H;y+=s)for(let x=s/2;x<W;x+=s){const q=[x+(R()-0.5)*s*0.5,y+(R()-0.5)*s*0.5];if(inFrame(Fp,...q))pts.push(q)}}
    else pts=scatter(R,Fp,W,H,P.count);
    if(P.style==='random'||P.style==='grid')pts=relax(pts,Fp,b,P.relax);
    return voronoiCells(pts,Fp,b).map(c=>({pts:c,role:'glass'}))}},
rose:{name:'Rose window',roles:['center','ring 1','ring 2','ring 3','ring 4','ring 5','corners'],params:[['rings','Rings',2,5,4,1],['petals','Petals',5,16,8,1],['depth','Petal depth',0,0.5,0.25,0.01],['corner','Corner pieces',4,80,24,1]],
  make(P,W,H,Fp,R){const cx=W/2,cy=Math.min(H/2,H-W/2);const Rm=Math.min(W/2,cy,H-cy)*0.97;const N=P.rings;const out=[];
    const lobes=k=>k<=1?P.petals:(k%2?P.petals:P.petals*2);const phase=k=>(k%2)?0:Math.PI/lobes(k);
    const rb=(k,t)=>{if(k===0)return Rm*0.16;const rk=Rm*(0.16+0.84*Math.pow(k/N,0.85));const n=lobes(k);return k===N?rk:rk*(1-P.depth+P.depth*Math.abs(Math.cos(n*(t-phase(k))/2)))};
    const ctr=[];for(let i=0;i<48;i++){const t=i/48*2*Math.PI;ctr.push([cx+rb(0,t)*Math.cos(t),cy+rb(0,t)*Math.sin(t)])}out.push({pts:ctr,role:'center'});
    for(let k=1;k<=N;k++){const n=lobes(k),ph=phase(k);for(let j=0;j<n;j++){const t0=ph+(j-0.5)/n*2*Math.PI,t1=ph+(j+0.5)/n*2*Math.PI;const pts=[];const S=24;for(let i=0;i<=S;i++){const t=t0+(t1-t0)*i/S;const r=rb(k,t);pts.push([cx+r*Math.cos(t),cy+r*Math.sin(t)])}for(let i=S;i>=0;i--){const t=t0+(t1-t0)*i/S;const r=rb(k-1,t);pts.push([cx+r*Math.cos(t),cy+r*Math.sin(t)])}out.push({pts,role:'ring '+k})}}
    const disk=[];for(let i=0;i<120;i++){const t=i/120*2*Math.PI;disk.push([cx+Rm*Math.cos(t),cy+Rm*Math.sin(t)])}
    const rest=diff(Fp,[toP(disk)]);if(area(rest)>1){const b=[-1,-1,W+1,H+1];const rp=[];let g=0;while(rp.length<P.corner&&g++<P.corner*200){const x=R()*W,y=R()*H;if(rest.some(p=>CL.Clipper.PointInPolygon({X:Math.round(x*SC),Y:Math.round(y*SC)},p)===1)&&Math.hypot(x-cx,y-cy)>Rm)rp.push([x,y])}
      if(rp.length>2)for(const c of voronoiCells(rp,Fp,b)){for(const isl of islands(inter([toP(c)],rest)))out.push({paths:islPaths(isl),role:'corners'})}else out.push({paths:rest,role:'corners'})}
    return out}},
floral:{name:'Floral garden',roles:['petals','petals 2','centers','leaves','background'],params:[['flowers','Flowers',1,40,9,1],['size','Flower size',0.1,0.6,0.28,0.01],['petalsN','Petals',4,12,6,1],['leaves','Leaves per flower',0,4,2,1],['bg','Background pieces',10,300,70,1]],
  make(P,W,H,Fp,R){const out=[];let used=[];const S=Math.min(W,H)*P.size;
    const fr=[];let g=0;while(fr.length<P.flowers&&g++<4000){const r=S*(0.55+R()*0.45)/2;const x=r+R()*(W-2*r),y=r+R()*(H-2*r);if(!inFrame(Fp,x,y))continue;if(fr.some(f=>Math.hypot(f.x-x,f.y-y)<f.r+r+S*0.12))continue;const ring=[];for(let i=0;i<40;i++){const t=i/40*2*Math.PI;ring.push([x+r*Math.cos(t),y+r*Math.sin(t)])}if(area(diff([toP(ring)],Fp))>0.5)continue;fr.push({x,y,r})}
    fr.forEach((f,fi)=>{const n=P.petalsN,rot=R()*Math.PI,r0=f.r*0.3,tone=R()<0.5?'petals':'petals 2';const c=[];for(let i=0;i<40;i++){const t=i/40*2*Math.PI;c.push([f.x+r0*Math.cos(t),f.y+r0*Math.sin(t)])}const cP=[toP(c)];out.push({paths:cP,role:'centers'});
      for(let j=0;j<n;j++){const a=rot+j/n*2*Math.PI,m=(r0+f.r)/2,ha=(f.r-r0)/2*1.08,hb=m*Math.sin(Math.PI/n)*0.98;const pts=[];for(let i=0;i<36;i++){const t=i/36*2*Math.PI;const u=ha*Math.cos(t),v=hb*Math.sin(t)*(1-0.25*Math.cos(t));pts.push([f.x+(m+u)*Math.cos(a)-v*Math.sin(a),f.y+(m+u)*Math.sin(a)+v*Math.cos(a)])}const pp=diff([toP(pts)],cP);if(pp.length)out.push({paths:pp,role:tone})}
      used.push(toP(c.map((_,i)=>{const t=i/40*2*Math.PI;return[f.x+f.r*1.06*Math.cos(t),f.y+f.r*1.06*Math.sin(t)]})))});
    let occ=union(used);
    fr.forEach(f=>{for(let l=0;l<P.leaves;l++){const a=R()*2*Math.PI,L=f.r*(0.8+R()*0.5),w=L*0.32,bx=f.x+f.r*0.9*Math.cos(a),by=f.y+f.r*0.9*Math.sin(a);const pts=[];for(let i=0;i<=20;i++){const t=i/20;pts.push([t*L,w*Math.sin(Math.PI*t)])}for(let i=19;i>0;i--){const t=i/20;pts.push([t*L,-w*Math.sin(Math.PI*t)*0.85])}const lp=pts.map(p=>[bx+p[0]*Math.cos(a)-p[1]*Math.sin(a),by+p[0]*Math.sin(a)+p[1]*Math.cos(a)]);let q=inter(diff([toP(lp)],occ),Fp);const isl=islands(q).sort((x,y)=>CL.Clipper.Area(y.outer)-CL.Clipper.Area(x.outer))[0];if(isl&&CL.Clipper.Area(isl.outer)/SC/SC>L*w*0.5){out.push({paths:islPaths(isl),role:'leaves'});occ=union(occ,offset(islPaths(isl),0.01))}}});
    // gaps around flowers become background
    const motifs=union(out.map(o=>o.paths).flat());const rest=diff(Fp,motifs);const b=[-1,-1,W+1,H+1];
    const rp=scatter(R,[Fp[0]],W,H,P.bg*2).filter(p=>rest.some(r=>CL.Clipper.PointInPolygon({X:Math.round(p[0]*SC),Y:Math.round(p[1]*SC)},r)===1)).slice(0,P.bg);
    for(const c of voronoiCells(relax(rp,Fp,b,1),Fp,b))for(const isl of islands(inter([toP(c)],rest)))out.push({paths:islPaths(isl),role:'background'});
    return out}},
geometric:{name:'Geometric tiles',roles:['tiles','accent'],params:[['tile','Tile',['hexagon','triangle','square','diamond','brick']],['size','Tile size (mm)',6,60,18,0.5],['jitter','Wobble',0,0.4,0.08,0.01],['accent','Accent share',0,0.5,0.15,0.01]],
  make(P,W,H,Fp,R){const s=P.size,c=[];const j=()=> (R()-0.5)*s*P.jitter;const J=new Map();const jp=(x,y)=>{const k=Math.round(x*100)+','+Math.round(y*100);if(!J.has(k))J.set(k,[x+j(),y+j()]);return J.get(k)};
    const add=pts=>c.push(pts.map(p=>jp(p[0],p[1])));
    if(P.tile==='hexagon'){const h=s*Math.sqrt(3)/2;for(let col=-1;col*s*1.5<W+s;col++)for(let row=-1;row*h*2<H+2*h;row++){const cx=col*s*1.5,cy=row*h*2+(col%2?h:0);add([0,1,2,3,4,5].map(i=>[cx+s*Math.cos(i*Math.PI/3),cy+s*Math.sin(i*Math.PI/3)]))}}
    else if(P.tile==='triangle'){const h=s*Math.sqrt(3)/2;for(let r=-1;r*h<H+h;r++)for(let k=-2;k*s/2<W+s;k++){const x=k*s/2,y=r*h;const up=(k+r)%2===0;add(up?[[x-s/2,y],[x+s/2,y],[x,y+h]]:[[x-s/2,y+h],[x,y],[x+s/2,y+h]])}}
    else if(P.tile==='diamond'){for(let y=-s;y<H+s;y+=s/2)for(let x=-s;x<W+s;x+=s){const ox=(Math.round(y/(s/2))%2)?s/2:0;const cx=x+ox;add([[cx,y-s/2],[cx+s/2,y],[cx,y+s/2],[cx-s/2,y]])}}
    else if(P.tile==='brick'){const h=s*0.6;for(let r=0;r*h<H;r++){const o=(r%2)*s/2;for(let x=-s+o;x<W;x+=s)add([[x,r*h],[x+s,r*h],[x+s,r*h+h],[x,r*h+h]])}}
    else{for(let y=0;y<H;y+=s)for(let x=0;x<W;x+=s)add([[x,y],[x+s,y],[x+s,y+s],[x,y+s]])}
    return c.map(p=>({pts:p,role:R()<P.accent?'accent':'tiles'}))}}
};
// ---------- pipeline: regions -> pockets/pieces ----------
// Smallest printable piece: widest inscribed circle (mm) and top area (mm2). 14 mm3 is the Bambu Studio rescale guard.
const minPieceArea=cfg=>Math.max(cfg.minArea||0,1.25*cfg.minWidth*cfg.minWidth,14/(cfg.piece||2.4));
// the pocket(s) a region leaves once the lead lines are taken off, each marked ok if its finished piece is big enough
function insets(paths,cfg){const clr=cfg.clr||0;return islands(clean(offset(paths,-cfg.lead/2))).map(isl=>{const q=islPaths(isl);const pl=polylabel(q.map(fromP),0.1);
  return{paths:q,cx:pl.x,cy:pl.y,r:pl.r,ok:(pl.r-clr)*2>=cfg.minWidth&&area(offset(q,-clr))>=minPieceArea(cfg)}})}
// Join every too-small region to the neighbour it shares the longest edge with, so it takes that neighbour's colour
// and the base pocket grows to match. Edits `regions` in place; returns how many were joined.
function mergeSmall(regions,cfg){
  const D=0.05,box=r=>r.box||(r.box=bbox(r.paths)),near=(a,b)=>{const p=box(a),q=box(b);return p[0]<=q[2]+1&&q[0]<=p[2]+1&&p[1]<=q[3]+1&&q[1]<=p[3]+1};
  const join=(a,b)=>clean(offset(union(offset(a,0.02),offset(b,0.02)),-0.02));
  // a lead line can pinch a region into a good part plus scraps: cut the scraps loose so they get joined too
  const split=r=>{const ins=insets(r.paths,cfg);if(!ins.some(q=>q.ok)){r.small=true;return}
    for(const q of ins)if(!q.ok){const g=inter(offset(q.paths,cfg.lead/2+0.02),r.paths);const rest=diff(r.paths,g);if(!rest.length)continue;r.paths=rest;r.box=null;regions.push({paths:g,role:r.role,src:r.src,small:true,from:r})}};
  [...regions].forEach(split);
  let n=0;const todo=()=>regions.filter(r=>r.small&&!r.stuck).sort((a,b)=>area(a.paths)-area(b.paths))[0];
  for(let s;s=todo();){const grown=offset(s.paths,D);
    // same part of the pattern counts triple, so background scraps go to background rather than squaring off a petal
    const nb=regions.filter(r=>r!==s&&r!==s.from&&near(r,s)).map(r=>({r,edge:area(inter(grown,r.paths))/D})).filter(x=>x.edge>0.2).sort((a,b)=>b.edge*(b.r.role===s.role?3:1)-a.edge*(a.r.role===s.role?3:1));
    let pick=null,gain=0.5;
    for(const{r}of nb){const u=join(r.paths,s.paths);if(islands(u).length>1)continue;const ins=insets(u,cfg);
      // best: the join is one solid piece (two small ones may join up and keep growing)
      if(ins.length<2||ins.every(q=>q.ok)){pick={r,u,ins};break}
      // otherwise remember the neighbour that wins back the most printable area
      const good=l=>l.reduce((t,q)=>t+(q.ok?area(q.paths):0),0),g=good(ins)-good(insets(r.paths,cfg));if(g>gain){gain=g;pick={r,u,ins}}}
    if(pick){const{r,u,ins}=pick;r.paths=u;r.box=null;r.small=!ins.some(q=>q.ok);regions.splice(regions.indexOf(s),1);n++;for(const q of regions)if(q.stuck&&near(q,r))q.stuck=false}
    else s.stuck=true}
  return n;
}
function layout(cfg){
  const F=frame(cfg.shape,cfg.W,cfg.H),Fp=[toP(F)];
  const gen=GEN[cfg.gen];const R=rng(cfg.seed);
  const raw=gen.make(cfg.params,cfg.W,cfg.H,Fp,R);
  const regions=[];raw.forEach((r,ri)=>{for(const isl of islands(inter(r.paths||[toP(r.pts)],Fp)))regions.push({paths:islPaths(isl),role:r.role,src:ri})});
  const merged=mergeSmall(regions,cfg);
  const pockets=[];
  for(const r of regions)for(const q of insets(r.paths,cfg))if(q.ok)pockets.push({paths:q.paths,role:r.role,area:area(q.paths),cx:q.cx,cy:q.cy,r:q.r,src:r.src});
  return{F,Fp,pockets,merged};
}
// colour assignment
function assignColors(L,cfg){const R=rng(cfg.seed*7+3);const W=cfg.W,H=cfg.H;
  for(const p of L.pockets){const rc=cfg.roles[p.role]||{colors:[0],mode:'random'};const cs=rc.colors.length?rc.colors:[0];let t;
    if(rc.mode==='vertical')t=p.cy/H;else if(rc.mode==='radial')t=Math.min(1,Math.hypot(p.cx-W/2,p.cy-H/2)/(Math.hypot(W,H)/2)*1.3);else if(rc.mode==='horizontal')t=p.cx/W;else t=R();
    if(rc.mode!=='random')t=Math.min(0.999,Math.max(0,t+(R()-0.5)*0.25));
    p.color=cs[Math.floor(t*cs.length)%cs.length];
    const ov=cfg.overrides&&cfg.overrides[p.src+':'+Math.round(p.cx)+':'+Math.round(p.cy)];if(ov!=null)p.color=ov;}
}
function assignIds(L){const by={};for(const p of L.pockets)(by[p.color]=by[p.color]||[]).push(p);
  for(const c in by){const band=12;by[c].sort((a,b)=>(Math.round(-a.cy/band)-Math.round(-b.cy/band))||(a.cx-b.cx));by[c].forEach((p,i)=>p.id=LETTERS[c%LETTERS.length]+(i+1))}}
// ---------- mesh building ----------
function extrude(paths,z0,z1,M){ // append prism of paths into mesh M {v:[],f:[]}
  for(const isl of islands(clean(union(paths)))){const rings=islPaths(isl).map(fromP);const flat=[],holes=[];let n=0;
    rings.forEach((r,i)=>{if(i)holes.push(n);for(const p of r){flat.push(p[0],p[1]);n++}});
    const base=M.v.length/3;for(let i=0;i<n;i++)M.v.push(flat[2*i],flat[2*i+1],z0);for(let i=0;i<n;i++)M.v.push(flat[2*i],flat[2*i+1],z1);
    const tri=earcut(flat,holes);for(let k=0;k<tri.length;k+=3){let a=tri[k],b=tri[k+1],c=tri[k+2];const cr=(flat[2*b]-flat[2*a])*(flat[2*c+1]-flat[2*a+1])-(flat[2*b+1]-flat[2*a+1])*(flat[2*c]-flat[2*a]);if(cr<0){const t=b;b=c;c=t}M.f.push(base+n+a,base+n+b,base+n+c,base+a,base+c,base+b)}
    let off=0;rings.forEach(r=>{const m=r.length;for(let i=0;i<m;i++){const a=off+i,b=off+(i+1)%m;M.f.push(base+a,base+b,base+n+b,base+a,base+n+b,base+n+a)}off+=m});}
  return M;
}
const mesh=()=>({v:[],f:[]});
// ---------- kit ----------
function kit(L,cfg,progress){
  const o={labelMargin:0.35,minH:cfg.minH,maxH:cfg.maxH,stroke:0.42};
  const Fp=L.Fp,B=cfg.back,WL=cfg.wall,INL=cfg.inlay,T=cfg.piece,CLR=cfg.clr;
  const all=L.pockets.map(p=>p.paths).flat();const walls=diff(Fp,union(all));
  // labels
  const pocketLabels=[],pieces=[];let i=0;
  for(const p of L.pockets){i++;if(progress&&i%10===0)progress(i/L.pockets.length);
    const piece=offset(p.paths,-CLR);if(!piece.length)continue;
    let pl=null,bl=null;
    if(cfg.idsBase){const f=fitLabel(p.paths,p.id,o);if(f){pocketLabels.push(...f.paths);bl=f.h}}
    if(cfg.idsPiece){const mir=xform(piece,(x,y)=>[-x,y]);const f=fitLabel(mir,p.id,o);if(f)pl=xform(f.paths,(x,y)=>[-x,y])}
    pieces.push({id:p.id,color:p.color,paths:piece,label:pl,baseLabel:bl!=null});}
  // keyholes
  let K0=[],K1=[];if(cfg.keyholes>0){const bb=bbox(Fp);const xs=cfg.keyholes===1?[(bb[0]+bb[2])/2]:[bb[0]+(bb[2]-bb[0])*0.25,bb[0]+(bb[2]-bb[0])*0.75];
    for(const x of xs){let top=bb[3];while(top>bb[1]&&!inFrame(Fp,x,top-0.5))top-=0.5;const ky=top-cfg.keyTop-12;
      const circ=(cx,cy,r)=>{const q=[];for(let k=0;k<48;k++){const t=k/48*2*Math.PI;q.push([cx+r*Math.cos(t),cy+r*Math.sin(t)])}return toP(q)};
      const slot=union([circ(x,ky,2.25),circ(x,ky+12,2.25),toP([[x-2.25,ky],[x+2.25,ky],[x+2.25,ky+12],[x-2.25,ky+12]])]);
      const ch=union([circ(x,ky,4.6),circ(x,ky+12,4.6),toP([[x-4.6,ky],[x+4.6,ky],[x+4.6,ky+12],[x-4.6,ky+12]])]);
      K0.push(...union(slot,[circ(x,ky,4.6)]));K1.push(...ch)}}
  const lab=union(pocketLabels);
  const base=mesh(),baseNum=mesh();
  if(cfg.keyholes>0){extrude(diff(Fp,K0),0,1.2,base);extrude(diff(Fp,K1),1.2,3.0,base);extrude(Fp,3.0,B-INL,base)}else extrude(Fp,0,B-INL,base);
  extrude(Fp,B-INL,B,base);extrude(walls,B,B+WL,base);
  if(lab.length)extrude(lab,B-INL,B-0.02,baseNum);
  const out=[];for(const pc of pieces){const body=mesh(),num=mesh();
    extrude(pc.paths,0,T,body);if(pc.label)extrude(inter(pc.label,offset(pc.paths,-0.05)),0.02,INL,num);
    out.push({...pc,body,num})}
  return{base,baseNum,pieces:out,walls,labels:lab};
}
// ---------- pack per colour ----------
const TOWER=70; // top band kept free for the prime tower on colour plates
function pack(pieces,bed){const plates=[[]];let x=0,y=0,rowh=0;const gap=3,UW=bed.ux1-bed.ux0,UH=bed.uy1-bed.uy0-TOWER;
  const items=pieces.map(p=>{const pts=p.paths.map(fromP).flat();const a=-pcaAngle(pts);const c=Math.cos(a*Math.PI/180),s=Math.sin(a*Math.PI/180);const rot=(x,y)=>[x*c-y*s,x*s+y*c];const rp=xform(p.paths,rot);const b=bbox(rp);return{p,rot,b,w:b[2]-b[0],h:b[3]-b[1]}}).sort((a,b)=>b.h-a.h);
  for(const it of items){if(x+it.w>UW){x=0;y+=rowh+gap;rowh=0}if(y+it.h>UH){plates.push([]);x=y=rowh=0}plates[plates.length-1].push({...it,tx:bed.ux0+x-it.b[0],ty:bed.uy0+y-it.b[1]});x+=it.w+gap;rowh=Math.max(rowh,it.h)}
  return plates}
function moveMesh(M,rot,tx,ty){const v=M.v.slice();for(let i=0;i<v.length;i+=3){const r=rot?rot(v[i],v[i+1]):[v[i],v[i+1]];v[i]=r[0]+tx;v[i+1]=r[1]+ty}return{v,f:M.f}}
// ---------- Bambu 3MF ----------
function uuid(){return'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==='x'?r:(r&3|8)).toString(16)})}
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
function build3mf(plates,bed,title,tpl,appVer){ // plates: [{name, objects:[{name, x,y, parts:[{name,mesh,slot}]}]}]
  const n=plates.length,v=Math.sqrt(n),r=Math.round(v),cols=v>r?r+1:r,STX=bed.w*1.2,STY=bed.d*1.2;
  const meshes=[],tops=[],items=[],cfg=['<?xml version="1.0" encoding="UTF-8"?>','<config>'],pl=[];let mid=1,oid=100000,ident=100;
  plates.forEach((P,pi)=>{const ox=(pi%cols)*STX,oy=-Math.floor(pi/cols)*STY;const inst=[];
    for(const O of P.objects){oid++;const comps=[],pc=[];
      for(const pt of O.parts){if(!pt.mesh.f.length)continue;const V=pt.mesh.v,Fc=pt.mesh.f;const vs=[],ts=[];for(let i=0;i<V.length;i+=3)vs.push(`<vertex x="${V[i].toFixed(3)}" y="${V[i+1].toFixed(3)}" z="${V[i+2].toFixed(3)}"/>`);for(let i=0;i<Fc.length;i+=3)ts.push(`<triangle v1="${Fc[i]}" v2="${Fc[i+1]}" v3="${Fc[i+2]}"/>`);
        meshes.push(`<object id="${mid}" p:UUID="${uuid()}" type="model"><mesh><vertices>${vs.join('')}</vertices><triangles>${ts.join('')}</triangles></mesh></object>`);
        comps.push(`<component p:path="/3D/Objects/object_1.model" objectid="${mid}" p:UUID="${uuid()}" transform="1 0 0 0 1 0 0 0 1 0 0 0"/>`);
        pc.push(`    <part id="${mid}" subtype="${pt.modifier?'modifier_part':'normal_part'}">\n      <metadata key="name" value="${esc(pt.name)}"/>\n      <metadata key="matrix" value="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1"/>\n      <metadata key="extruder" value="${pt.slot}"/>\n    </part>`);mid++}
      if(!comps.length)continue;
      tops.push(`<object id="${oid}" p:UUID="${uuid()}" type="model"><components>${comps.join('')}</components></object>`);
      items.push(`<item objectid="${oid}" p:UUID="${uuid()}" transform="1 0 0 0 1 0 0 0 1 ${(ox+O.x).toFixed(3)} ${(oy+O.y).toFixed(3)} 0" printable="1"/>`);
      cfg.push(`  <object id="${oid}">\n    <metadata key="name" value="${esc(O.name)}"/>\n    <metadata key="extruder" value="${O.parts[0].slot}"/>\n${pc.join('\n')}\n  </object>`);
      ident++;inst.push(`    <model_instance>\n      <metadata key="object_id" value="${oid}"/>\n      <metadata key="instance_id" value="0"/>\n      <metadata key="identify_id" value="${ident}"/>\n    </model_instance>`)}
    pl.push(`  <plate>\n    <metadata key="plater_id" value="${pi+1}"/>\n    <metadata key="plater_name" value="${esc(P.name)}"/>\n    <metadata key="locked" value="false"/>\n${inst.join('\n')}\n  </plate>`)});
  cfg.push(...pl,'</config>');
  const NS='xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021" xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06" requiredextensions="p"';
  const files={
    '[Content_Types].xml':'<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">\n <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>\n <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>\n <Default Extension="png" ContentType="image/png"/>\n</Types>\n',
    '_rels/.rels':'<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n <Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>\n</Relationships>\n',
    '3D/_rels/3dmodel.model.rels':'<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n <Relationship Target="/3D/Objects/object_1.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>\n</Relationships>\n',
    '3D/Objects/object_1.model':`<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" ${NS}>\n <metadata name="BambuStudio:3mfVersion">1</metadata>\n <resources>\n${meshes.join('\n')}\n </resources>\n <build/>\n</model>\n`,
    '3D/3dmodel.model':`<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" ${NS}>\n <metadata name="Application">BambuStudio-${appVer||'02.00.00.00'}</metadata>\n <metadata name="BambuStudio:3mfVersion">1</metadata>\n <metadata name="Title">${esc(title)}</metadata>\n <resources>\n${tops.join('\n')}\n </resources>\n <build p:UUID="${uuid()}">\n${items.join('\n')}\n </build>\n</model>\n`,
    'Metadata/model_settings.config':cfg.join('\n')+'\n'};
  if(tpl)files['Metadata/project_settings.config']=tpl;
  return files;
}
const PRINTERS={
 'Bambu H2C':{w:330,d:320,ux0:27,ux1:323,uy0:6,uy1:314},'Bambu H2D':{w:350,d:320,ux0:27,ux1:323,uy0:6,uy1:314},'Bambu H2S':{w:340,d:320,ux0:6,ux1:334,uy0:6,uy1:314},
 'Bambu X1 / P1 / P2S':{w:256,d:256,ux0:6,ux1:250,uy0:6,uy1:250},'Bambu A1':{w:256,d:256,ux0:6,ux1:250,uy0:6,uy1:250},'Bambu A1 mini':{w:180,d:180,ux0:5,ux1:175,uy0:5,uy1:175}};
return{TOWER,rng,minPieceArea,layout,assignColors,assignIds,kit,pack,moveMesh,build3mf,GEN,PRINTERS,frame,fromP,toP,islands,islPaths,bbox,LETTERS,extrude,mesh,offset,union,diff,area};
})();
if(typeof module!=='undefined')module.exports=MM;

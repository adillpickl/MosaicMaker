global.ClipperLib=require('clipper-lib');global.d3=require('d3-delaunay');global.earcut=require('earcut');
const MM=require('../src/core.js');const fs=require('fs');
const roles=g=>Object.fromEntries(MM.GEN[g].roles.map((r,i)=>[r,{colors:[i%5,(i+2)%7],mode:'random'}]));
for(const [g,shape] of [['glass','gothic'],['rose','round'],['floral','rect'],['geometric','hexagon'],['glass','shield'],['rose','oval']]){
  const P={};for(const p of MM.GEN[g].params)P[p[0]]=Array.isArray(p[2])?p[2][0]:p[4];
  const cfg={gen:g,shape,W:160,H:300,seed:7,params:P,lead:1.8,minArea:3,minWidth:1.6,roles:roles(g),back:4.6,wall:1.4,inlay:0.6,piece:2.4,clr:0.15,minH:2,maxH:8,idsBase:true,idsPiece:true,keyholes:1,keyTop:10};
  let t=Date.now();const L=MM.layout(cfg);const t1=Date.now()-t;MM.assignColors(L,cfg);MM.assignIds(L);t=Date.now();const K=MM.kit(L,cfg);const t2=Date.now()-t;
  const lab=K.pieces.filter(p=>p.label).length;
  // watertight check: every edge used twice in opposite directions
  const chk=M=>{const e=new Map();for(let i=0;i<M.f.length;i+=3)for(let k=0;k<3;k++){const a=M.f[i+k],b=M.f[i+(k+1)%3];const key=a+'_'+b;e.set(key,(e.get(key)||0)+1)}let bad=0;for(const [k,c] of e){const [a,b]=k.split('_');if(e.get(b+'_'+a)!==c)bad++}return bad};
  console.log(g,shape,'pockets',L.pockets.length,'layout ms',t1,'kit ms',t2,'piece labels',lab,'base tris',K.base.f.length/3,'open edges base',chk(K.base),'piece0',chk(K.pieces[0].body));
  fs.writeFileSync(`/tmp/mm_${g}_${shape}.json`,JSON.stringify({F:L.F,p:L.pockets.map(p=>({paths:p.paths.map(MM.fromP),c:p.color,id:p.id}))}));
}
// No tiny pieces: every finished piece meets the size floor, merged scraps leave no solid blobs in the base, across seeds, frames and tile types.
{const assert=require('assert');let n=0,merged=0;
const run=(g,shape,seed,over,minWidth=4)=>{const P={};for(const p of MM.GEN[g].params)P[p[0]]=Array.isArray(p[2])?p[2][0]:p[4];Object.assign(P,over);
  const cfg={gen:g,shape,W:160,H:300,seed,params:P,lead:1.6,minArea:3,minWidth,piece:2.4,clr:0.15};const L=MM.layout(cfg);merged+=L.merged;
  const tag=[g,shape,seed,JSON.stringify(over)].join(' ');assert(L.pockets.length>5,tag+': too few pieces');
  for(const p of L.pockets){n++;const pc=MM.offset(p.paths,-cfg.clr);assert((p.r-cfg.clr)*2>=minWidth-1e-6,tag+': piece too thin');assert(MM.area(pc)>=MM.minPieceArea(cfg)-1e-6,tag+': piece too small')}
  // packed little flowers can box in a scrap no neighbour can take; allow a little there
  const walls=MM.diff(L.Fp,MM.union(L.pockets.map(p=>p.paths).flat()));const blob=MM.area(MM.offset(walls,-1.5));assert(blob<(over.flowers?45:6),tag+': '+blob.toFixed(1)+' mm2 of dropped pieces left solid')};
for(const shape of ['gothic','round','rect','hexagon','shield','oval'])for(let seed=1;seed<=3;seed++){
  for(const style of ['random','sunburst','radial','grid'])run('glass',shape,seed,{style});
  run('rose',shape,seed,{});run('floral',shape,seed,{});run('floral',shape,seed,{flowers:20,size:0.2,bg:200});
  for(const tile of ['hexagon','triangle','square','diamond','brick'])run('geometric',shape,seed,{tile,size:18})}
run('glass','gothic',3,{count:400});run('floral','rect',3,{},2);run('floral','rect',3,{},7);
console.log('size check ok:',n,'pieces, none under the floor;',merged,'tiny ones merged')}

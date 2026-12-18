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

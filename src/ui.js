{
const $=id=>document.getElementById(id);
const PAL0=[['Black','#17161c'],['White','#f7f4ec'],['Ruby','#d6244f'],['Rose pink','#f28bb3'],['Amber','#f2b134'],['Lemon','#f6e27a'],['Emerald','#13a05f'],['Leaf','#7cc46a'],['Sky','#5ccbe6'],['Cobalt','#2d5fc4'],['Violet','#7d4fc0'],['Peach','#f6c4a3']];
const ROLES0={glass:{glass:{colors:[8,9,10,6],mode:'random'}},
 rose:{center:{colors:[4],mode:'random'},'ring 1':{colors:[2],mode:'random'},'ring 2':{colors:[8],mode:'random'},'ring 3':{colors:[4,5],mode:'random'},'ring 4':{colors:[10],mode:'random'},'ring 5':{colors:[6],mode:'random'},corners:{colors:[9,8],mode:'random'}},
 floral:{petals:{colors:[2],mode:'random'},'petals 2':{colors:[3,10],mode:'random'},centers:{colors:[4],mode:'random'},leaves:{colors:[6,7],mode:'random'},background:{colors:[8,9],mode:'vertical'}},
 geometric:{tiles:{colors:[8,9,6],mode:'random'},accent:{colors:[4,2],mode:'random'}}};
const FIT=[['lead','Lead line width (mm)',0.8,4,1.6,0.1],['clr','Press-fit clearance per side (mm)',0,0.4,0.15,0.01],['back','Base backing (mm)',3,8,4.6,0.1],['wall','Wall height above backing (mm)',0.6,4,1.4,0.1],['piece','Piece thickness (mm)',1.2,5,2.4,0.1],['inlay','ID inlay depth (mm)',0.2,1.2,0.6,0.1],['minWidth','Smallest piece (mm across)',2,10,4,0.1]];
const IDS=[['minH','Smallest ID text (mm)',1.5,4,2,0.1],['maxH','Largest ID text (mm)',4,14,8,0.5],['keyTop','Keyhole distance from top (mm)',4,40,10,1]];
let S;
function defaults(){const params={};for(const g in MM.GEN){params[g]={};for(const p of MM.GEN[g].params)params[g][p[0]]=Array.isArray(p[2])?p[2][0]:p[4]}
  const fit={};FIT.forEach(f=>fit[f[0]]=f[4]);const ids={idsBase:true,idsPiece:true,keyholes:1};IDS.forEach(f=>ids[f[0]]=f[4]);
  return{gen:'glass',shape:'gothic',W:160,H:300,seed:42,printer:'Bambu H2C',params,palette:PAL0.map(([name,hex])=>({name,hex})),baseC:0,numC:1,roles:JSON.parse(JSON.stringify(ROLES0)),fit,ids,overrides:{},paint:2,showIds:true}}
let L=null,layoutKey='',down=null,tab='2d',dirty3d=true;
const cfg=()=>({gen:S.gen,shape:S.shape,W:+S.W,H:+S.H,seed:+S.seed,params:S.params[S.gen],lead:S.fit.lead,minArea:3,minWidth:S.fit.minWidth,roles:S.roles[S.gen]||{},overrides:S.overrides,
  back:S.ids.keyholes>0?Math.max(S.fit.back,3+S.fit.inlay+0.4):S.fit.back,wall:S.fit.wall,inlay:S.fit.inlay,piece:S.fit.piece,clr:S.fit.clr,minH:S.ids.minH,maxH:S.ids.maxH,idsBase:S.ids.idsBase,idsPiece:S.ids.idsPiece,keyholes:+S.ids.keyholes,keyTop:S.ids.keyTop});
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const slider=(grp,[k,label,mn,mx,,st])=>`<label class="f">${label} <span class="v" id="v_${grp}_${k}">${S[grp][k]}</span><input type="range" id="${grp}_${k}" min="${mn}" max="${mx}" step="${st}" value="${S[grp][k]}"></label>`;
// ---------- panel builders ----------
function buildPattern(){$('gen').innerHTML=Object.entries(MM.GEN).map(([k,g])=>`<option value="${k}">${g.name}</option>`).join('');$('gen').value=S.gen;
  const P=S.params[S.gen];$('params').innerHTML=MM.GEN[S.gen].params.map(p=>Array.isArray(p[2])?`<label class="f">${p[1]}<select id="pp_${p[0]}">${p[2].map(o=>`<option${o===P[p[0]]?' selected':''}>${o}</option>`).join('')}</select></label>`:`<label class="f">${p[1]} <span class="v" id="vp_${p[0]}">${P[p[0]]}</span><input type="range" id="pp_${p[0]}" min="${p[2]}" max="${p[3]}" step="${p[5]}" value="${P[p[0]]}"></label>`).join('');
  $('seed').value=S.seed}
function buildFrame(){$('shape').value=S.shape;$('W').value=S.W;$('H').value=S.H;$('printer').innerHTML=Object.keys(MM.PRINTERS).map(k=>`<option${k===S.printer?' selected':''}>${k}</option>`).join('')}
function buildColors(){
  $('pal').innerHTML=S.palette.map((c,i)=>`<div class="pc"><b title="Slot ${i+1}">${MM.LETTERS[i]}</b><input type="color" id="pcol_${i}" value="${c.hex}" aria-label="Color ${i+1}"><input type="text" id="pname_${i}" value="${esc(c.name)}" aria-label="Name of color ${i+1}"><button data-del="${i}" title="Remove color" aria-label="Remove ${esc(c.name)}"${S.palette.length<3?' disabled':''}>×</button></div>`).join('');
  const opts=sel=>S.palette.map((c,i)=>`<option value="${i}"${i===sel?' selected':''}>${MM.LETTERS[i]} · ${esc(c.name)}</option>`).join('');
  $('baseC').innerHTML=opts(S.baseC);$('numC').innerHTML=opts(S.numC);
  const R=S.roles[S.gen]=S.roles[S.gen]||{};
  $('roles').innerHTML=MM.GEN[S.gen].roles.filter(r=>!(S.gen==='rose'&&/^ring (\d)/.test(r)&&+r.slice(5)>S.params.rose.rings)).map(r=>{R[r]=R[r]||{colors:[2],mode:'random'};return`<div class="role"><h3>${esc(r[0].toUpperCase()+r.slice(1))}</h3><div class="chips">${S.palette.map((c,i)=>`<button class="chip${R[r].colors.includes(i)?' on':''}" data-role="${esc(r)}" data-c="${i}" style="background:${c.hex}" title="${esc(c.name)}" aria-pressed="${R[r].colors.includes(i)}"></button>`).join('')}</div>${R[r].colors.length>1?`<select data-mode="${esc(r)}" aria-label="Color spread">${[['random','Mixed at random'],['vertical','Fade bottom to top'],['horizontal','Fade left to right'],['radial','Fade from center']].map(([v,t])=>`<option value="${v}"${R[r].mode===v?' selected':''}>${t}</option>`).join('')}</select>`:''}</div>`}).join('');
  $('paint').style.background=S.palette[S.paint]?.hex||'#000';}
function buildFit(){$('fitsec').innerHTML=FIT.map(f=>slider('fit',f)).join('')+'<p class="hint">Clearance is the gap on each side of a piece. Print one plate first to test the fit. Anything under the smallest piece size joins the neighbor it shares the longest edge with.</p>';
  $('idsec').innerHTML=`<label class="f">Numbers<select id="idmode">${[['both','On the base and the pieces'],['base','On the base only'],['piece','On the pieces only'],['none','No numbers']].map(([v,t])=>`<option value="${v}"${idMode()===v?' selected':''}>${t}</option>`).join('')}</select></label>`+IDS.slice(0,2).map(f=>slider('ids',f)).join('')+`<label class="f">Keyholes<select id="ids_keyholes">${[0,1,2].map(n=>`<option value="${n}"${+S.ids.keyholes===n?' selected':''}>${['None','One, centered','Two, side by side'][n]}</option>`).join('')}</select></label>`+slider('ids',IDS[2])+'<p class="hint">Numbers are modifiers in the ID color, set into the base and the pieces. Pieces too small for readable text get no number; the key shows them.</p>';const off=idMode()==='none';['ids_minH','ids_maxH'].forEach(i=>{$(i).disabled=off;$(i).closest('label').style.opacity=off?0.45:1})}
const idMode=()=>S.ids.idsBase&&S.ids.idsPiece?'both':S.ids.idsBase?'base':S.ids.idsPiece?'piece':'none';
function buildAll(){buildPattern();buildFrame();buildColors();buildFit()}
// ---------- compute + draw ----------
function geomKey(){const c=cfg();return JSON.stringify([c.gen,c.shape,c.W,c.H,c.seed,c.params,c.lead,c.minWidth,c.clr,c.piece])}
function compute(){const k=geomKey();if(k!==layoutKey){L=MM.layout(cfg());layoutKey=k}MM.assignColors(L,cfg());MM.assignIds(L);dirty3d=true}
const lum=h=>{const n=parseInt(h.slice(1),16);return(0.299*(n>>16)+0.587*(n>>8&255)+0.114*(n&255))/255};
function drawDesign(cv,ppmm,withIds,legend){const c=cfg();const pad=legend?40:6;const lh=legend?90:0;cv.width=Math.round(c.W*ppmm+pad*2);cv.height=Math.round(c.H*ppmm+pad*2+lh+(legend?50:0));
  const x=cv.getContext('2d');x.fillStyle=legend?'#fff':'rgba(0,0,0,0)';x.clearRect(0,0,cv.width,cv.height);if(legend)x.fillRect(0,0,cv.width,cv.height);
  const top=legend?50:0;const tx=p=>pad+p[0]*ppmm,ty=p=>top+pad+(c.H-p[1])*ppmm;
  const path=rings=>{const P=new Path2D();for(const r of rings){r.forEach((p,i)=>i?P.lineTo(tx(p),ty(p)):P.moveTo(tx(p),ty(p)));P.closePath()}return P};
  if(legend){x.fillStyle='#17161c';x.font=`700 ${Math.round(28)}px Sora, sans-serif`;x.fillText(withIds?'Mosaic kit · piece ID key':'Mosaic kit · color key',pad,40)}
  x.fillStyle=S.palette[S.baseC].hex;x.fill(path([L.F]));
  L.paths2d=[];for(const p of L.pockets){const P=path(p.paths.map(MM.fromP));x.fillStyle=S.palette[p.color]?.hex||'#888';x.fill(P,'evenodd');L.paths2d.push(P)}
  if(withIds){x.textAlign='center';x.textBaseline='middle';for(const p of L.pockets){const fs=Math.min(p.r*ppmm*0.75,14*ppmm/4);if(fs<5)continue;x.font=`700 ${fs}px Figtree, sans-serif`;x.fillStyle=lum(S.palette[p.color]?.hex||'#888')>0.55?'#17161c':'#ffffff';x.fillText(p.id,tx([p.cx,0]),ty([0,p.cy]))}}
  if(legend){const used=[...new Set(L.pockets.map(p=>p.color))].sort((a,b)=>a-b);const y0=top+pad*2+c.H*ppmm;x.font='600 18px Figtree, sans-serif';x.textAlign='left';x.textBaseline='middle';
    used.forEach((ci,i)=>{const col=i%3,row=Math.floor(i/3);const X=pad+col*(cv.width-2*pad)/3,Y=y0+row*30;x.fillStyle=S.palette[ci].hex;x.fillRect(X,Y-10,22,22);x.strokeStyle='#999';x.strokeRect(X,Y-10,22,22);x.fillStyle='#17161c';x.fillText(`${withIds?MM.LETTERS[ci]+' = ':''}${S.palette[ci].name} (slot ${ci+1}, ${L.pockets.filter(p=>p.color===ci).length} pcs)`,X+30,Y+1)});}
}
function draw(){const cv=$('cv');const box=$('view').getBoundingClientRect();const c=cfg();const dpr=Math.min(2,devicePixelRatio||1);const ppmm=Math.max(1,Math.min((box.width-24)/c.W,(innerHeight-230)/c.H))*dpr;drawDesign(cv,ppmm,S.showIds,false);cv.style.width=cv.width/dpr+'px';stats()}
function stats(){const c=cfg();const used=new Set(L.pockets.map(p=>p.color));const bed=MM.PRINTERS[S.printer];let plates=1;
  for(const ci of used){const ps=L.pockets.filter(p=>p.color===ci).map(p=>({paths:MM.offset(p.paths,-c.clr)})).filter(p=>p.paths.length);plates+=MM.pack(ps,bed).length}
  const fits=c.W<=bed.ux1-bed.ux0&&c.H<=bed.uy1-bed.uy0||c.H<=bed.ux1-bed.ux0&&c.W<=bed.uy1-bed.uy0;
  $('stats').innerHTML=[['Size',`${c.W} × ${c.H} mm`],['Pieces',L.pockets.length],['Tiny pieces merged',L.merged],['Colors',used.size],['Print plates',plates],['Total height',`${(c.back+c.wall).toFixed(1)} + ${(c.piece-c.wall).toFixed(1)} mm`]].map(([k,v])=>`<div>${k}<b>${v}</b></div>`).join('');
  $('msg').textContent=fits?'':`The base is larger than the ${S.printer} bed. Lower the size or use "Fit height to printer bed".`}
function refresh(){compute();if(tab==='2d')draw();else if(tab==='3d'){stats();show3d()}else{stats();showPlates()}}
let deb;const later=()=>{clearTimeout(deb);deb=setTimeout(()=>{try{refresh()}catch(e){console.error(e);$('msg').textContent='Something went wrong building that layout: '+e.message}},120)};
// ---------- 3D ----------
let R3=null;
function geo(M){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(M.v,3));g.setIndex(M.f);const n=g.toNonIndexed();n.computeVertexNormals();return n}
function show3d(){if(!window.THREE){$('msg').textContent='3D preview library did not load.';return}
  const host=$('three');if(!R3){const r=new THREE.WebGLRenderer({antialias:true,alpha:true});host.appendChild(r.domElement);const sc=new THREE.Scene();const cam=new THREE.PerspectiveCamera(35,1,1,5000);sc.add(new THREE.HemisphereLight(0xffffff,0x444455,0.9));const d=new THREE.DirectionalLight(0xffffff,0.7);d.position.set(-1,-2,3);sc.add(d);const ctl=new THREE.OrbitControls(cam,r.domElement);R3={r,sc,cam,ctl,grp:null};const loop=()=>{if(tab==='3d'){ctl.update();r.render(sc,cam)}requestAnimationFrame(loop)};loop();new ResizeObserver(sz3).observe(host)}
  sz3();if(!dirty3d)return;dirty3d=false;const c={...cfg(),idsBase:false,idsPiece:false};const K=MM.kit(L,c);
  if(R3.grp)R3.sc.remove(R3.grp);const grp=new THREE.Group();const mat=h=>new THREE.MeshStandardMaterial({color:h,roughness:0.55,metalness:0.05});
  grp.add(new THREE.Mesh(geo(K.base),mat(S.palette[S.baseC].hex)));
  for(const p of K.pieces){const m=new THREE.Mesh(geo(p.body),mat(S.palette[p.color].hex));m.position.z=c.back;grp.add(m)}
  grp.position.set(-c.W/2,-c.H/2,0);R3.sc.add(grp);R3.grp=grp;const D=Math.max(c.W,c.H)*1.9;R3.cam.position.set(c.W*0.35,-D*0.55,D*0.85);R3.cam.up.set(0,0,1);R3.ctl.target.set(0,0,0);R3.ctl.update()}
function sz3(){if(!R3)return;const b=$('three').getBoundingClientRect();R3.r.setPixelRatio(Math.min(2,devicePixelRatio||1));R3.r.setSize(b.width,b.height);R3.cam.aspect=b.width/Math.max(1,b.height);R3.cam.updateProjectionMatrix()}
// ---------- plates ----------
function platesData(K,c){const bed=MM.PRINTERS[S.printer];const out=[];const bx=(bed.ux0+bed.ux1)/2-c.W/2,by=(bed.uy0+bed.uy1)/2-c.H/2;
  out.push({name:'Base',color:S.baseC,items:[{paths:L.Fp,tx:bx,ty:by,rot:null,p:{id:'Base'}}],base:true});
  const used=[...new Set(K.pieces.map(p=>p.color))].sort((a,b)=>a-b);
  for(const ci of used){MM.pack(K.pieces.filter(p=>p.color===ci),bed).forEach((pl,k,arr)=>out.push({name:`${MM.LETTERS[ci]} ${S.palette[ci].name}${arr.length>1?' '+(k+1):''}`,color:ci,items:pl}))}
  return{bed,plates:out,bx,by}}
function showPlates(){const c={...cfg(),idsBase:false,idsPiece:false};const pieces=L.pockets.map(p=>({id:p.id,color:p.color,paths:MM.offset(p.paths,-c.clr)})).filter(p=>p.paths.length);
  const {bed,plates}=platesData({pieces},c);const host=$('plates');host.innerHTML=plates.map((p,i)=>`<div class="plate"><h3>Plate ${i+1} · ${esc(p.name)}</h3><canvas id="pl${i}" width="400" height="${Math.round(400*bed.d/bed.w)}"></canvas></div>`).join('');
  plates.forEach((p,i)=>{const cv=$('pl'+i),x=cv.getContext('2d'),s=cv.width/bed.w;x.fillStyle='#3a3842';x.fillRect(0,0,cv.width,cv.height);x.strokeStyle='#6b6878';x.setLineDash([4,4]);x.strokeRect(bed.ux0*s,(bed.d-bed.uy1)*s,(bed.ux1-bed.ux0)*s,(bed.uy1-bed.uy0)*s);x.fillStyle=S.palette[p.color].hex;
    for(const it of p.items){const P=new Path2D();for(const r of (it.paths||it.p.paths).map(MM.fromP)){r.forEach((q,j)=>{const v=it.rot?it.rot(q[0],q[1]):q;const X=(v[0]+it.tx)*s,Y=(bed.d-(v[1]+it.ty))*s;j?P.lineTo(X,Y):P.moveTo(X,Y)});P.closePath()}x.fill(P,'evenodd')}})}
// ---------- export ----------
let TPL=null;
$('tpl').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;try{const z=await JSZip.loadAsync(f);const c=z.file('Metadata/project_settings.config');if(!c)throw new Error('no project settings inside');const txt=await c.async('string');const j=JSON.parse(txt);TPL=j;const n=(j.filament_colour||[]).length;$('tplmsg').textContent=`Using ${f.name}: ${j.printer_settings_id||'printer'} with ${n} filaments.`+(n<S.palette.length?` Your palette has ${S.palette.length} colors, so add filaments in Bambu Studio up to slot ${S.palette.length} and save the template again.`:'')}catch(err){TPL=null;$('tplmsg').textContent='That file is not a Bambu Studio project ('+err.message+').'}});
function tplText(np,bed,bx,W){if(!TPL)return null;const j=JSON.parse(JSON.stringify(TPL));
  const tw=+(j.prime_tower_width||35);let x0=bx+W+8;if(x0+tw>bed.ux1)x0=bx-tw-8;if(x0<bed.ux0)x0=+((j.wipe_tower_x||['165'])[0]);
  const cx=String(Math.round(bed.ux0+(bed.ux1-bed.ux0-tw)/2)),cy=String(Math.round(bed.uy1-MM.TOWER+8));
  j.wipe_tower_x=[String(Math.round(x0)),...Array(np-1).fill(cx)];j.wipe_tower_y=[String(bed.uy0+20),...Array(np-1).fill(cy)];if(Array.isArray(j.filament_colour))S.palette.forEach((c,i)=>{if(i<j.filament_colour.length)j.filament_colour[i]=c.hex.toUpperCase()});return JSON.stringify(j,null,4)}
let DL=null;(async()=>{try{DL=await window.claude?.use?.('downloads')}catch(e){DL=null}if(!DL){['exp3mf','expKey'].forEach(i=>$(i).title='Downloads are not available in this view')}})();
const busy=t=>{const b=$('busy');b.textContent=t||'';b.style.display=t?'block':'none'};
async function save(name,data){if(!DL){$('msg').textContent='Downloads are not available in this view. Open the artifact on claude.ai to download files.';return}
  try{await DL.save({filename:name,data});$('msg').textContent=''}catch(e){$('msg').textContent=e.code==='declined'?'Download cancelled.':'Could not save the file ('+(e.code||e.message)+').'}}
$('exp3mf').onclick=()=>{busy('Building kit with IDs…');setTimeout(async()=>{try{compute();const c=cfg();const K=MM.kit(L,c);const {bed,plates,bx,by}=platesData(K,c);const slot=i=>i+1;
  const P3=plates.map(p=>({name:p.name,objects:p.base?[{name:'Base',x:bx,y:by,parts:[{name:'Base',mesh:K.base,slot:slot(S.baseC)},{name:'Base IDs',mesh:K.baseNum,slot:slot(S.numC),modifier:true}]}]:p.items.map(it=>({name:it.p.id,x:it.tx,y:it.ty,parts:[{name:it.p.id,mesh:MM.moveMesh(it.p.body,it.rot,0,0),slot:slot(it.p.color)},{name:'ID '+it.p.id,mesh:MM.moveMesh(it.p.num,it.rot,0,0),slot:slot(it.p.color===S.numC?S.baseC:S.numC),modifier:true}]}))}));
  const files=MM.build3mf(P3,bed,'Mosaic kit',tplText(P3.length,bed,bx,c.W),TPL&&TPL.version);const z=new JSZip();for(const k in files)z.file(k,files[k]);busy('Zipping…');const blob=await z.generateAsync({type:'blob',compression:'DEFLATE'});busy('');
  const missing=c.idsPiece?K.pieces.filter(p=>!p.label).length:0;$('msg').textContent='';await save(`Mosaic kit ${S.gen} ${c.W}x${c.H} seed ${c.seed}.3mf`,blob);
  if(missing&&!$('msg').textContent)$('msg').textContent=`${missing} pieces were too small for an ID on the back; use the ID key for those.`}catch(e){busy('');console.error(e);$('msg').textContent='Export failed: '+e.message}},30)};
$('expKey').onclick=()=>{compute();const cv=document.createElement('canvas');drawDesign(cv,Math.min(8,2400/Math.max(+S.W,+S.H)),idMode()!=='none',true);cv.toBlob(b=>save(`Mosaic kit key seed ${S.seed}.png`,b),'image/png')};
// ---------- events ----------
const panel=$('panel');
panel.addEventListener('input',e=>{const t=e.target,id=t.id;let m;
  if(id==='gen'){S.gen=t.value;S.overrides={};buildPattern();buildColors()}
  else if(m=id.match(/^pp_(.+)$/)){const v=t.type==='range'?+t.value:t.value;S.params[S.gen][m[1]]=v;const s=$('vp_'+m[1]);if(s)s.textContent=v;S.overrides={};if(S.gen==='rose'&&m[1]==='rings')buildColors()}
  else if(id==='seed'){S.seed=Math.max(1,+t.value|0);S.overrides={}}
  else if(['shape','W','H','printer'].includes(id)){S[id]=t.type==='number'?+t.value:t.value;if(id!=='printer')S.overrides={}}
  else if(m=id.match(/^pcol_(\d+)$/)){S.palette[+m[1]].hex=t.value;buildColorsKeep()}
  else if(m=id.match(/^pname_(\d+)$/)){S.palette[+m[1]].name=t.value;return}
  else if(id==='idmode'){const v=t.value;S.ids.idsBase=v==='both'||v==='base';S.ids.idsPiece=v==='both'||v==='piece';if(v==='none'){S.showIds=false;$('showIds').checked=false}buildFit()}
  else if(id==='baseC'||id==='numC'){S[id]=+t.value}
  else if(m=id.match(/^(fit|ids)_(.+)$/)){S[m[1]][m[2]]=t.type==='checkbox'?t.checked:(t.type==='range'?+t.value:+t.value);const s=$(`v_${m[1]}_${m[2]}`);if(s)s.textContent=t.value}
  else if(t.dataset.mode){S.roles[S.gen][t.dataset.mode].mode=t.value}
  later()});
function buildColorsKeep(){const r=$('roles');r.querySelectorAll('.chip').forEach(b=>b.style.background=S.palette[+b.dataset.c].hex);$('paint').style.background=S.palette[S.paint].hex}
panel.addEventListener('change',e=>{if(/^pname_/.test(e.target.id)){buildColors();later()}});
panel.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.role){const r=S.roles[S.gen][b.dataset.role],c=+b.dataset.c;const i=r.colors.indexOf(c);if(i>=0){if(r.colors.length>1)r.colors.splice(i,1)}else r.colors.push(c);S.paint=c;buildColors();later()}
  else if(b.dataset.del){const d=+b.dataset.del;S.palette.splice(d,1);const fix=i=>i===d?0:i>d?i-1:i;S.baseC=fix(S.baseC);S.numC=fix(S.numC);S.paint=fix(S.paint);for(const g in S.roles)for(const r in S.roles[g]){S.roles[g][r].colors=[...new Set(S.roles[g][r].colors.map(fix))]}for(const k in S.overrides)S.overrides[k]=fix(S.overrides[k]);buildColors();later()}});

// ---------- palette library (original sets) + harmony generator ----------
const PALS=[
['Pastel','Sorbet stand',['#ffc8dd','#bde0fe','#cdeac0','#fff1a8']],['Pastel','Cotton candy',['#f9c6d0','#c8b6ff','#b8f2e6','#ffe5b4']],['Pastel','Morning mint',['#c7f0db','#a8d8ea','#f6dfeb','#fdf3c4']],['Pastel','Lavender field',['#d8c8f0','#f3d1e6','#c9e4de','#f8edc8']],['Pastel','Sea glass',['#b7e4d7','#cfe8f7','#e8d7f1','#fbe3c2']],
['Vintage','Old postcard',['#c8553d','#f2d0a4','#588b8b','#93b7be']],['Vintage','Library',['#7b2d26','#c9a66b','#3f5e5a','#e3d5b8']],['Vintage','Faded quilt',['#b56576','#e8c39e','#6d8a96','#a3b18a']],['Vintage','Tea tin',['#2f5d50','#c48d3f','#a23e48','#e6d3a3']],['Vintage','Darkroom',['#8c5e58','#d9b48f','#5b7065','#c4cdc1']],
['Retro','Diner booth',['#e63946','#f4a261','#2a9d8f','#264653']],['Retro','Seventies den',['#d9832e','#e8b23a','#7a9a3a','#8c4a2f']],['Retro','Arcade cabinet',['#ff5e5b','#ffed66','#00cecb','#2b2d42']],['Retro','Pool party',['#ff7aa2','#ffd166','#06d6a0','#118ab2']],['Retro','Record sleeve',['#f28f3b','#c8553d','#2d3047','#93b7be']],
['Neon','Night market',['#ff2e88','#00f0ff','#b6ff00','#7a00ff']],['Neon','Laser show',['#ff3864','#2de2e6','#f6019d','#ffd319']],['Neon','Glow stick',['#39ff14','#ff073a','#00e5ff','#ffea00']],['Neon','Synth city',['#f72585','#7209b7','#4cc9f0','#fee440']],
['Jewel','Treasure box',['#9b1d48','#1f6f8b','#2d6a4f','#e0a100']],['Jewel','Cathedral',['#b5172f','#1d3fa1','#f2a900','#146b3a']],['Jewel','Gem tray',['#7b2cbf','#0096c7','#d00000','#2a9134']],['Jewel','Peacock',['#005f73','#0a9396','#ee9b00','#9b2226']],['Jewel','Velvet',['#6a0572','#ab83a1','#1b998b','#e8c547']],
['Earthy','Canyon',['#a44a3f','#d4a373','#6b705c','#ccd5ae']],['Earthy','Forest floor',['#606c38','#283618','#dda15e','#bc6c25']],['Earthy','Terracotta',['#c0603b','#e6b89c','#7d8f69','#4a4e3a']],['Earthy','Clay studio',['#b07156','#e9c46a','#8a9a5b','#d8c3a5']],['Earthy','Desert bloom',['#d17a5a','#f0c987','#88a07f','#c58a9a']],
['Ocean','Tide pool',['#03045e','#0077b6','#00b4d8','#90e0ef']],['Ocean','Reef',['#0b7a75','#19b8a6','#f28482','#f6bd60']],['Ocean','Harbor',['#1d3557','#457b9d','#a8dadc','#e63946']],['Ocean','Lagoon',['#2ec4b6','#cbf3f0','#ff9f1c','#3a86ff']],['Ocean','Deep water',['#0d3b66','#3e7cb1','#81a4cd','#dbe4ee']],
['Floral','Rose garden',['#c9184a','#ff758f','#2d6a4f','#95d5b2']],['Floral','Tulip row',['#ef476f','#ffd166','#7bc950','#9d4edd']],['Floral','Wildflowers',['#f77f00','#fcbf49','#7b2cbf','#52b788']],['Floral','Peony',['#e5989b','#b5838d','#6d6875','#a3c4a8']],['Floral','Sunflower',['#f9c80e','#8b5a2b','#3a7d44','#5dade2']],
['Sunset','Golden hour',['#ff9f1c','#ffbf69','#cb997e','#6d597a']],['Sunset','Dusk',['#355070','#6d597a','#b56576','#eaac8b']],['Sunset','Ember',['#9d0208','#dc2f02','#f48c06','#ffba08']],['Sunset','Afterglow',['#f8961e','#f9844a','#ff6f91','#5a4fcf']]];
const hsl2hex=(h,s,l)=>{s/=100;l/=100;const k=n=>(n+h/30)%12,a=s*Math.min(l,1-l),f=n=>l-a*Math.max(-1,Math.min(k(n)-3,9-k(n),1));return'#'+[f(0),f(8),f(4)].map(x=>Math.round(x*255).toString(16).padStart(2,'0')).join('')};
const hex2hsl=hex=>{const n=parseInt(hex.slice(1),16);let r=(n>>16)/255,g=(n>>8&255)/255,b=(n&255)/255;const mx=Math.max(r,g,b),mn=Math.min(r,g,b);let h=0,s=0,l=(mx+mn)/2;if(mx!==mn){const d=mx-mn;s=l>0.5?d/(2-mx-mn):d/(mx+mn);h=mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4;h*=60}return[h,s*100,l*100]};
const HUES=[[15,'Red'],[35,'Orange'],[50,'Gold'],[65,'Yellow'],[90,'Lime'],[150,'Green'],[175,'Teal'],[200,'Sky'],[230,'Blue'],[265,'Indigo'],[290,'Violet'],[320,'Magenta'],[345,'Pink'],[361,'Red']];
function colorName(hex){const[h,s,l]=hex2hsl(hex);if(s<12)return l>85?'White':l<18?'Black':l>60?'Light gray':'Gray';const base=HUES.find(x=>h<x[0])[1];return(l>78?'Pale ':l>62?'Light ':l<30?'Deep ':'')+base}
function harmony(){const h=Math.random()*360,type=['analogous','triad','complement','split'][Math.floor(Math.random()*4)];const hs=type==='analogous'?[h,h+28,h+56,h-28]:type==='triad'?[h,h+120,h+240,h+12]:type==='complement'?[h,h+180,h+15,h+195]:[h,h+150,h+210,h+20];const s=55+Math.random()*30;return{name:`${type[0].toUpperCase()+type.slice(1)} harmony`,cols:hs.map((x,i)=>hsl2hex((x+360)%360,s-(i%2)*10,[50,62,40,72][i]))}}
const shade=(hex,dl)=>{const[h,s,l]=hex2hsl(hex);return hsl2hex(h,s,Math.max(8,Math.min(92,l+dl)))};
function randomPalette(){const mood=$('mood').value;let pick;
  if(mood==='harmony')pick=harmony();else{const pool=PALS.filter(p=>mood==='any'||p[0]===mood);const p=pool[Math.floor(Math.random()*pool.length)];pick={name:`${p[1]} (${p[0].toLowerCase()})`,cols:[...p[2]].sort(()=>Math.random()-0.5)}}
  const main=pick.cols,extra=main.map(c=>shade(c,hex2hsl(c)[2]>60?-18:16));
  S.palette=[{name:'Black',hex:'#17161c'},{name:'White',hex:'#f7f4ec'},...main.map(h=>({name:colorName(h),hex:h})),...extra.map(h=>({name:colorName(h)+' 2',hex:h}))];
  const seen={};S.palette.forEach(c=>{seen[c.name]=(seen[c.name]||0)+1;if(seen[c.name]>1)c.name+=' '+seen[c.name]});
  S.baseC=0;S.numC=1;S.paint=2;S.overrides={};
  const M=[2,3,4,5],X=[6,7,8,9];
  for(const g in MM.GEN){const R=S.roles[g]={};MM.GEN[g].roles.forEach((r,i)=>{const multi=/glass|tiles|background|corners/.test(r);R[r]={colors:multi?(r==='glass'||r==='tiles'?[...M]:[M[i%4],X[i%4]]):[M[i%4]],mode:r==='background'?'vertical':'random'}});
    if(g==='floral'){R.leaves={colors:[M[2],X[2]],mode:'random'};R.background={colors:[M[3],X[3]],mode:'vertical'};R.petals={colors:[M[0]],mode:'random'};R['petals 2']={colors:[M[1],X[0]],mode:'random'};R.centers={colors:[X[1]],mode:'random'}}
    if(g==='geometric'){R.tiles={colors:[M[0],M[1],X[0],X[1]],mode:'random'};R.accent={colors:[M[2],M[3]],mode:'random'}}}
  $('palname').textContent='Palette: '+pick.name;buildColors();later()}
$('randpal').onclick=randomPalette;
$('addc').onclick=()=>{if(S.palette.length>=16){$('msg').textContent='16 colors is the most this kit supports.';return}S.palette.push({name:'New color',hex:'#'+Math.floor(Math.random()*0xffffff).toString(16).padStart(6,'0')});buildColors();later()};
$('shuffle').onclick=()=>{S.seed=1+Math.floor(Math.random()*99999);S.overrides={};$('seed').value=S.seed;later()};
$('fitbed').onclick=()=>{const bed=MM.PRINTERS[S.printer];const uw=bed.ux1-bed.ux0-4,uh=bed.uy1-bed.uy0-4;const k=Math.min(uw/S.W,uh/S.H);S.W=Math.floor(S.W*k);S.H=Math.floor(S.H*k);buildFrame();$('fitmsg').textContent=`Sized to ${S.W} × ${S.H} mm for the ${S.printer}.`;S.overrides={};later()};
$('showIds').onchange=e=>{S.showIds=e.target.checked;draw()};
$('clearPaint').onclick=()=>{S.overrides={};later()};
$('cv').addEventListener('click',e=>{if(!L||!L.paths2d)return;const cv=$('cv'),r=cv.getBoundingClientRect();const x=(e.clientX-r.left)*cv.width/r.width,y=(e.clientY-r.top)*cv.height/r.height;const ctx=cv.getContext('2d');
  for(let i=L.pockets.length-1;i>=0;i--){if(ctx.isPointInPath(L.paths2d[i],x,y,'evenodd')){const p=L.pockets[i];S.overrides[p.src+':'+Math.round(p.cx)+':'+Math.round(p.cy)]=S.paint;refresh();return}}});
$('roles').addEventListener('dblclick',()=>{});
const setTab=t=>{tab=t;[['2d','t2d','cv'],['3d','t3d','three'],['pl','tpl','plates']].forEach(([k,b,v])=>{$(b).setAttribute('aria-selected',k===t);$(v).hidden=k!==t});refresh()};
$('t2d').onclick=()=>setTab('2d');$('t3d').onclick=()=>setTab('3d');$('tpl').onclick=()=>setTab('pl');
// paint swatch picks from palette: clicking a palette letter selects paint color
$('pal').addEventListener('click',e=>{const b=e.target.closest('b');if(!b)return;S.paint=[...$('pal').children].indexOf(b.parentElement);$('paint').style.background=S.palette[S.paint].hex});
new ResizeObserver(()=>{if(L&&tab==='2d')draw()}).observe($('view'));
// ---------- boot ----------
function start(d){S=Object.assign(defaults(),d&&d.S?d.S:{});$('showIds').checked=S.showIds;buildAll();refresh()}
window.claude?.hot?.snapshot?.(()=>({S}));
if(window.claude?.hot?.ready)window.claude.hot.ready(start);else start(window.claude?.hot?.data??{});
}

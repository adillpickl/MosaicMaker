{
const $=id=>document.getElementById(id);
const PAL0=[['Black','#17161c'],['White','#f7f4ec'],['Ruby','#d6244f'],['Rose pink','#f28bb3'],['Amber','#f2b134'],['Lemon','#f6e27a'],['Emerald','#13a05f'],['Leaf','#7cc46a'],['Sky','#5ccbe6'],['Cobalt','#2d5fc4'],['Violet','#7d4fc0'],['Peach','#f6c4a3']];
const ROLES0={glass:{glass:{colors:[8,9,10,6],mode:'random'}},
 rose:{center:{colors:[4],mode:'random'},'ring 1':{colors:[2],mode:'random'},'ring 2':{colors:[8],mode:'random'},'ring 3':{colors:[4,5],mode:'random'},'ring 4':{colors:[10],mode:'random'},'ring 5':{colors:[6],mode:'random'},corners:{colors:[9,8],mode:'random'}},
 floral:{petals:{colors:[2],mode:'random'},'petals 2':{colors:[3,10],mode:'random'},centers:{colors:[4],mode:'random'},leaves:{colors:[6,7],mode:'random'},background:{colors:[8,9],mode:'vertical'}},
 geometric:{tiles:{colors:[8,9,6],mode:'random'},accent:{colors:[4,2],mode:'random'}}};
const FIT=[['lead','Lead line width (mm)',0.8,4,1.6,0.1],['clr','Press-fit clearance per side (mm)',0,0.4,0.15,0.01],['back','Base backing (mm)',3,8,4.6,0.1],['wall','Wall height above backing (mm)',0.6,4,1.4,0.1],['piece','Piece thickness (mm)',1.2,5,2.4,0.1],['inlay','ID inlay depth (mm)',0.2,1.2,0.6,0.1],['minWidth','Smallest piece kept (mm)',1,8,2,0.1]];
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
function buildFit(){$('fitsec').innerHTML=FIT.map(f=>slider('fit',f)).join('')+'<p class="hint">Clearance is the gap on each side of a piece. Print one plate first to test the fit.</p>';
  $('idsec').innerHTML=`<label class="f">Numbers<select id="idmode">${[['both','On the base and the pieces'],['base','On the base only'],['piece','On the pieces only'],['none','No numbers']].map(([v,t])=>`<option value="${v}"${idMode()===v?' selected':''}>${t}</option>`).join('')}</select></label>`+IDS.slice(0,2).map(f=>slider('ids',f)).join('')+`<label class="f">Keyholes<select id="ids_keyholes">${[0,1,2].map(n=>`<option value="${n}"${+S.ids.keyholes===n?' selected':''}>${['None','One, centered','Two, side by side'][n]}</option>`).join('')}</select></label>`+slider('ids',IDS[2])+'<p class="hint">Numbers are modifiers in the ID color, set into the base and the pieces. Pieces too small for readable text get no number; the key shows them.</p>';const off=idMode()==='none';['ids_minH','ids_maxH'].forEach(i=>{$(i).disabled=off;$(i).closest('label').style.opacity=off?0.45:1})}
const idMode=()=>S.ids.idsBase&&S.ids.idsPiece?'both':S.ids.idsBase?'base':S.ids.idsPiece?'piece':'none';
function buildAll(){buildPattern();buildFrame();buildColors();buildFit()}
// ---------- compute + draw ----------
function geomKey(){const c=cfg();return JSON.stringify([c.gen,c.shape,c.W,c.H,c.seed,c.params,c.lead,c.minWidth])}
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
  $('stats').innerHTML=[['Size',`${c.W} × ${c.H} mm`],['Pieces',L.pockets.length],['Colors',used.size],['Print plates',plates],['Total height',`${(c.back+c.wall).toFixed(1)} + ${(c.piece-c.wall).toFixed(1)} mm`]].map(([k,v])=>`<div>${k}<b>${v}</b></div>`).join('');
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
function tplText(){if(!TPL)return null;const j=JSON.parse(JSON.stringify(TPL));if(Array.isArray(j.filament_colour))S.palette.forEach((c,i)=>{if(i<j.filament_colour.length)j.filament_colour[i]=c.hex.toUpperCase()});return JSON.stringify(j,null,4)}
let DL=null;(async()=>{try{DL=await window.claude?.use?.('downloads')}catch(e){DL=null}if(!DL){['exp3mf','expKey'].forEach(i=>$(i).title='Downloads are not available in this view')}})();
const busy=t=>{const b=$('busy');b.textContent=t||'';b.style.display=t?'block':'none'};
async function save(name,data){if(!DL){$('msg').textContent='Downloads are not available in this view. Open the artifact on claude.ai to download files.';return}
  try{await DL.save({filename:name,data});$('msg').textContent=''}catch(e){$('msg').textContent=e.code==='declined'?'Download cancelled.':'Could not save the file ('+(e.code||e.message)+').'}}
$('exp3mf').onclick=()=>{busy('Building kit with IDs…');setTimeout(async()=>{try{compute();const c=cfg();const K=MM.kit(L,c);const {bed,plates,bx,by}=platesData(K,c);const slot=i=>i+1;
  const P3=plates.map(p=>({name:p.name,objects:p.base?[{name:'Base',x:bx,y:by,parts:[{name:'Base',mesh:K.base,slot:slot(S.baseC)},{name:'Base IDs',mesh:K.baseNum,slot:slot(S.numC),modifier:true}]}]:p.items.map(it=>({name:it.p.id,x:it.tx,y:it.ty,parts:[{name:it.p.id,mesh:MM.moveMesh(it.p.body,it.rot,0,0),slot:slot(it.p.color)},{name:'ID '+it.p.id,mesh:MM.moveMesh(it.p.num,it.rot,0,0),slot:slot(it.p.color===S.numC?S.baseC:S.numC),modifier:true}]}))}));
  const files=MM.build3mf(P3,bed,'Mosaic kit',tplText());const z=new JSZip();for(const k in files)z.file(k,files[k]);busy('Zipping…');const blob=await z.generateAsync({type:'blob',compression:'DEFLATE'});busy('');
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

/* Seam and pop checks for the rig. Moving pieces of the traced artwork must
 * never tear apart where they meet, and no layer may switch on suddenly.
 * CORC_SOURCE_DIR checks another copy of the rig folder instead. */
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {load}=require('./svg-dom');
const source=process.env.CORC_SOURCE_DIR?path.resolve(process.env.CORC_SOURCE_DIR):path.join(__dirname,'../rig');
const svg=load(path.join(source,'corc-vector.svg'));
const context={window:{},console};vm.createContext(context);
for(const file of ['corc-arm-3d.js','corc-renderer.js','corc-animations.js'])vm.runInContext(fs.readFileSync(path.join(source,file),'utf8'),context,{filename:file});
const renderer=new context.window.CorcRenderer(svg),defs=context.window.CorcAnimationDefinitions;
const failures=[],check=(ok,message)=>{if(!ok)failures.push(message)};
const NUMBER=/[-+]?(?:\d*\.)?\d+(?:e[-+]?\d+)?/gi;
const parent=new Map(),elements=[];
const visit=e=>{for(const c of e.children)if(c&&typeof c==='object'){parent.set(c,e);elements.push(c);visit(c)}};visit(svg);
const ancestors=e=>{const chain=[];for(let a=e;a&&a!==svg;a=parent.get(a))chain.unshift(a);return chain};
const inDefs=e=>ancestors(e).some(a=>a.tagName==='defs');
const part=id=>svg.querySelector('#'+id);

// 2D affine transforms as [a,b,c,d,e,f], composed root-first.
const multiply=(m,n)=>[m[0]*n[0]+m[2]*n[1],m[1]*n[0]+m[3]*n[1],m[0]*n[2]+m[2]*n[3],m[1]*n[2]+m[3]*n[3],m[0]*n[4]+m[2]*n[5]+m[4],m[1]*n[4]+m[3]*n[5]+m[5]];
function parseTransform(text){
 let m=[1,0,0,1,0,0];
 for(const [,name,args] of (text||'').matchAll(/(\w+)\(([^)]*)\)/g)){
  const v=(args.match(NUMBER)||[]).map(Number);let t;
  if(name==='translate')t=[1,0,0,1,v[0],v[1]||0];
  else if(name==='scale')t=[v[0],0,0,v[1]??v[0],0,0];
  else if(name==='matrix')t=v;
  else if(name==='rotate'){const a=v[0]*Math.PI/180,c=Math.cos(a),s=Math.sin(a),[x,y]=[v[1]||0,v[2]||0];t=[c,s,-s,c,x-c*x+s*y,y-s*x-c*y]}
  else throw new Error(`Unsupported transform ${name}`);
  m=multiply(m,t);
 }
 return m;
}
// Where every vertex of a rendered path lands on screen.
function screenPoints(path){
 const d=path.getAttribute('d')||'';if(/[HVhv]/.test(d))return null;
 const m=ancestors(path).reduce((acc,e)=>multiply(acc,parseTransform(e.getAttribute('transform'))),[1,0,0,1,0,0]);
 const n=(d.match(NUMBER)||[]).map(Number),out=[];
 for(let i=0;i<n.length;i+=2)out.push([m[0]*n[i]+m[2]*n[i+1]+m[4],m[1]*n[i]+m[3]*n[i+1]+m[5]]);
 return out;
}

// 1. Bends: vertices shared by a moving piece and its neighbour at rest must
//    stay together in every tilt. A rigid cut-out tears them apart.
const renderedPaths=elements.filter(e=>e.tagName==='path'&&!inDefs(e));
function sharedAcross(groupId){
 const key=([x,y])=>`${x.toFixed(2)},${y.toFixed(2)}`,inside=new Map(),outside=new Map();
 for(const p of renderedPaths){
  const pts=screenPoints(p);if(!pts)continue;
  const target=ancestors(p).some(a=>a.id===groupId)?inside:outside;
  pts.forEach((pt,i)=>{const k=key(pt);if(!target.has(k))target.set(k,[]);target.get(k).push([p,i])});
 }
 return [...inside.keys()].filter(k=>outside.has(k)).map(k=>[...inside.get(k),...outside.get(k)]);
}
for(const [groupId,poseKey,minimum] of [['upper-body','headTilt',150],['antenna-motion','antenna',1]]){
 const groups=sharedAcross(groupId);
 check(groups.length>=minimum,`${groupId}: expected shared vertices across the cut, found ${groups.length}`);
 for(const angle of [-3.5,-1.2,1.6,3.5]){
  renderer.render({[poseKey]:angle});
  const cache=new Map(),at=(p,i)=>{if(!cache.has(p))cache.set(p,screenPoints(p));return cache.get(p)[i]};
  let worst=0;
  for(const members of groups){const [x0,y0]=at(...members[0]);for(const m of members.slice(1)){const [x,y]=at(...m);worst=Math.max(worst,Math.hypot(x-x0,y-y0))}}
  check(worst<.05,`${poseKey} ${angle}: pieces that meet at rest separate by ${worst.toFixed(2)}px`);
 }
 renderer.reset();
}
//    Every rendered vertex must also land exactly where the bend field puts
//    it, whichever group draws it; this covers cuts with few shared vertices.
const bends=context.window.CorcRenderer.BENDS;
check(!!bends,'Renderer exposes its bend fields');
if(bends){
 const rest=new Map(renderedPaths.map(p=>[p,screenPoints(p)]));
 for(const [poseKey,bend] of [['headTilt',bends.head],['antenna',bends.antenna]])for(const angle of [-3.5,2.4]){
  renderer.render({[poseKey]:angle});
  const a=angle*Math.PI/180,[cx,cy]=bend.pivot;let worst=0,moved=0;
  for(const [p,before] of rest){
   if(!before)continue;const after=screenPoints(p);
   before.forEach(([x,y],i)=>{
    const r=a*bend.weight(x,y),c=Math.cos(r),s=Math.sin(r),ex=cx+(x-cx)*c-(y-cy)*s,ey=cy+(x-cx)*s+(y-cy)*c;
    worst=Math.max(worst,Math.hypot(after[i][0]-ex,after[i][1]-ey));if(r)moved++;
   });
  }
  check(worst<.01,`${poseKey} ${angle}: a vertex is ${worst.toFixed(3)}px from its bend field`);
  check(moved>500,`${poseKey} ${angle}: only ${moved} vertices are inside the bend`);
 }
 renderer.reset();
}

//    The bend itself must be smooth: a jump in its weight cuts the drawing
//    in two, even when every path follows the same field.
if(bends)for(const [name,{weight}] of Object.entries(bends)){
 let steepest=0;
 for(let x=-176;x<1488;x++)for(let y=0;y<1199;y++){
  const w=weight(x,y);
  steepest=Math.max(steepest,Math.abs(weight(x+1,y)-w),Math.abs(weight(x,y+1)-w));
 }
 check(steepest<.2,`${name}: the bend jumps by ${steepest.toFixed(2)} within one pixel`);
}

// 2. Eye: a static outline sits above the moving iris and eyelids, so gaze
//    and blinks cannot thin or break it.
const eye=part('organic-eye'),ring=part('eye-outline-ring');
check(!!ring,'Organic eye has a static outline ring');
if(ring){
 const kids=eye.children.filter(c=>c&&typeof c==='object'),ringD=ring.getAttribute('d');
 check(kids.at(-1)===ring,'The outline ring is the top layer of the organic eye');
 for(const pose of [{eyeX:-13,eyeY:3},{eyeX:12,eyeY:-16,eyeClose:.24},{irisScale:.87},{eyeClose:1}]){
  renderer.render(pose);
  check(ring.getAttribute('d')===ringD&&ring.getAttribute('opacity')===null&&ring.getAttribute('transform')===null,`${JSON.stringify(pose)}: outline ring stays still`);
  check(part('iris-gaze-clip').getAttribute('clip-path')==='url(#eye-interior-clip)',`${JSON.stringify(pose)}: iris stays inside the outline`);
 }
 renderer.reset();
}

// 3. Bearing: the rear shoulder cap must not appear edge-on as a floating
//    lens. Arm Stretch never turns it toward the viewer; Wave does.
const opacity=v=>v===null?1:Number(v);
for(const [name,from,to,expected] of [['arm-stretch',0,defs['arm-stretch'].duration,0],['wave',650,1750,1]])
 for(let t=from;t<=to;t+=25){
  renderer.render(defs[name].render(t,0));
  const raw=part('shoulder-bearing-back').getAttribute('opacity'),moving=renderer.dirty.has(part('shoulder-bearing-back'));
  const value=moving?opacity(raw):0;
  if(Math.abs(value-expected)>1e-6){check(false,`${name} ${t}ms: rear bearing cap opacity ${value}, expected ${expected}`);break}
 }
renderer.reset();

if(failures.length){console.error('FAIL:\n'+failures.join('\n'));process.exit(1)}
console.log('PASS: bent pieces stay joined at every tilt, the eye outline stays on top and still, and the rear bearing never floats edge-on.');

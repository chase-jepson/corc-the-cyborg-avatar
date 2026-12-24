const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {load}=require('./svg-dom');
const {buildPage}=require('../demo/build');
const root=path.join(__dirname,'..'),rig=path.join(root,'rig'),source=fs.readFileSync(path.join(rig,'corc-vector.svg'),'utf8');
assert.doesNotMatch(source,/<image\b|\.png\b|mask=/i,'Master must be vector-only');
for(const m of source.matchAll(/(?:href|xlink:href)="([^"]+)"/g))assert.ok(m[1].startsWith('#'),'Only internal vector references allowed');
const svg=load(path.join(rig,'corc-vector.svg')),baseline=svg.serialize();
const ids=svg.querySelectorAll('[id]').map(e=>e.id);assert.equal(new Set(ids).size,ids.length,'Unique rig IDs');
for(const match of source.matchAll(/url\(#([^\)]+)\)/g))assert.ok(ids.includes(match[1]),`Resolved SVG reference ${match[1]}`);
let now=0,nextId=1;const frames=new Map();
const context={window:{},console,requestAnimationFrame:fn=>{const id=nextId++;frames.set(id,fn);return id},cancelAnimationFrame:id=>frames.delete(id)};
vm.createContext(context);
for(const file of ['corc-arm-3d.js','corc-renderer.js','corc-animations.js','corc-controller.js'])vm.runInContext(fs.readFileSync(path.join(rig,file),'utf8'),context,{filename:file});
const controller=new context.window.CorcAnimationController(svg),defs=context.window.CorcAnimationDefinitions;
const names=Object.keys(defs).filter(n=>defs[n].enabled);
assert.deepEqual(names.sort(),['arm-stretch','blink','confused','happy','idle','inflate-throat','listening','notification','processing','reading-lens','settle','sleep','surprised','talking','thinking','tiny-hop','wave','yawn']);
assert.equal(Object.keys(defs).length,18,'All eighteen animations integrated');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
assert.ok(html.includes(source.replace('<svg ','<svg class="avatar" ')),'Playground embeds the current master, not an older rig');
assert.equal(html,buildPage(),'index.html is up to date: run npm run build');
const enabledButtons=[...html.matchAll(/<button\b[^>]*data-animation="([^"]+)"[^>]*>/g)].filter(m=>!m[0].includes(' disabled')).map(m=>m[1]).sort();
assert.deepEqual(enabledButtons,names,'UI and controller availability agree');
const part=id=>svg.querySelector('#'+id),attr=(id,key)=>part(id).getAttribute(key);
function advance(ms){now+=ms;const due=[...frames.values()];frames.clear();for(const fn of due)fn(now)}
function neutral(){assert.equal(svg.serialize(),baseline,'Every geometry, transform, clip and opacity restored exactly')}
neutral();assert.equal(controller.playbackMode,'replay');assert.equal(controller.activeName,null);assert.equal(frames.size,0);
controller.setPlaybackMode('reset');controller.setPlaybackMode('replay');assert.equal(frames.size,0,'Mode selection does not start playback');
const rest=attr('throat-trace-0003','d');
controller.playAnimation('inflate-throat');neutral();advance(16);neutral();advance(500);assert.notEqual(attr('throat-trace-0003','d'),rest);
assert.equal(attr('belly','transform'),null);assert.equal(attr('head','transform'),null);
controller.pause();assert.equal(frames.size,0);const frozen=svg.serialize();advance(900);assert.equal(svg.serialize(),frozen);
controller.seek(0);neutral();controller.seek(700);assert.notEqual(attr('throat-trace-0003','d'),rest);
controller.resume();advance(16);advance(800);neutral();assert.equal(controller.activeName,'inflate-throat');
advance(249);neutral();advance(2);assert.equal(controller.activeName,'inflate-throat');assert.ok(controller.position<10,'250ms neutral replay hold');
controller.setPlaybackMode('reset');controller.playAnimation('blink');advance(16);advance(195);
assert.equal(attr('natural-eyelid','opacity'),'1');assert.equal(attr('eye-lens','opacity'),null);assert.equal(attr('iris-motion','transform'),null,'Blink uses eyelids, not eyeball scaling');
advance(700);assert.equal(controller.activeName,null);neutral();assert.equal(frames.size,0);
controller.playAnimation('talking');advance(16);advance(150);assert.equal(attr('mouth-opening','opacity'),'1');assert.notEqual(attr('throat-trace-0003','d'),rest);
assert.equal(attr('mouth-cavity','d'),attr('mouth-clip-geometry','d'),'Tongue uses the exact moving cavity clip');
assert.equal(attr('mouth-tongue','clip-path'),'url(#mouth-cavity-clip)');assert.ok(Number(attr('mouth-tongue','opacity'))>0);
for(const size of [64,100,150,200,300,400]){controller.setAvatarSize(size);assert.equal(svg.style.height,`${size}px`);assert.equal(controller.activeName,'talking');assert.equal(controller.playbackMode,'reset')}
controller.setAnimationSpeed(1.75);assert.equal(controller.speed,1.75);controller.pause();controller.seek(500);assert.equal(controller.state.position,500);controller.resume();advance(5000);assert.equal(controller.position,500,'Resume does not catch up paused time');advance(100);assert.equal(controller.position,675);
controller.setPlaybackMode('replay');controller.pause();controller.seek(2850);neutral();controller.stopAnimation();
const renderer=controller.renderer;
let lastOpacity=0;
for(let i=1;i<=100;i++){renderer.render({mouth:i/100});const opacity=Number(attr('mouth-tongue','opacity'));assert.ok(opacity>=lastOpacity&&opacity-lastOpacity<.013,'Continuous tongue opacity without threshold popping');lastOpacity=opacity;assert.equal(attr('mouth-cavity','d'),attr('mouth-clip-geometry','d'))}
renderer.reset();neutral();assert.throws(()=>renderer.render({mouth:NaN}),/Invalid pose/);renderer.reset();neutral();
controller.playAnimation('reading-lens');controller.pause();controller.seek(1300);
assert.match(attr('lens-focus-motion','transform'),/translate/);assert.equal(attr('eye-housing','transform'),null);assert.equal(attr('scan-highlight','clip-path'),'url(#lens-animation-clip)');
controller.stopAnimation();neutral();
for(const name of names){
 controller.setPlaybackMode('replay');controller.setAnimationSpeed(1);
 controller.playAnimation(name);neutral();assert.equal(frames.size,1);advance(16);neutral();advance(360);assert.equal(frames.size,1);
 controller.pause();for(const t of [0,defs[name].duration*.25,defs[name].duration*.5,defs[name].duration*.75,defs[name].duration]){
  controller.seek(t);
  for(const el of svg.querySelectorAll('[id]'))for(const key of ['d','transform','opacity','r'])assert.doesNotMatch(el.getAttribute(key)||'',/NaN|Infinity|undefined/);
 }
 if(defs[name].loopStart){
  const loopEnd=svg.serialize();controller.seek(defs[name].loopStart);
  assert.equal(svg.serialize(),loopEnd,`${name}: entry settles into a seamless loop`);
 }else neutral();
 controller.stopAnimation();neutral();assert.equal(frames.size,0);
}
for(const name of Object.keys(defs).filter(n=>!defs[n].enabled))assert.throws(()=>controller.playAnimation(name),/awaiting traced-rig/);
assert.throws(()=>controller.playAnimation('unknown'),/Unknown animation/);assert.throws(()=>controller.setAvatarSize(250),/Unsupported/);
assert.throws(()=>controller.setPlaybackMode('loop'),/Unknown playback/);
for(let i=0;i<100;i++){controller.playAnimation(names[i%names.length]);neutral();assert.equal(frames.size,1);advance(16);advance(120)}
const stale=[...frames.values()][0];controller.playAnimation('blink');const currentId=controller.rafId;stale(now+10);assert.equal(controller.rafId,currentId,'Stale callback cannot erase the new frame handle');
controller.stopAnimation();neutral();assert.equal(frames.size,0);
// Genuine forward kinematics: independent shoulder, elbow, wrist and digits.
const arm=context.window.CorcArm3D;
assert.equal(context.window.CorcWave2D,undefined,'2D wave module is not loaded');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} ≈ ${b}`);
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const body=part('head').serialize(),samples=[];
let previous=null;
for(let t=0;t<=defs.wave.duration;t+=2){
 const p=defs.wave.render(t),rig=arm.pose(p);
 near(distance(rig.shoulder,rig.elbow),Math.hypot(58,35));
 near(distance(rig.elbow,rig.wrist),Math.hypot(-29,105));
 for(const [a,b] of [[arm.project(rig.upper,1195,779),rig.fore.position],[arm.project(rig.fore,1166,884),rig.hand.position]])near(distance(a,b),0);
 for(const j of Object.values(rig.fingers))near(distance(arm.project(rig.hand,...j.pivot),j.position),0);
 assert.ok(p.elbowFlex>=0&&p.elbowFlex<24,'Elbow hinge bends forward');
 assert.ok(rig.hand.r[2][2]>.65,'Palm remains readable through foreshortening');
 if(previous){assert.ok(distance(previous.wrist,rig.wrist)<2,'No wrist position jumps');assert.ok(distance(previous.elbow,rig.elbow)<.4,'No elbow jumps')}
 if(t>=650&&t<=1750){near(p.shoulderTurn,100);near(p.elbowFlex,10);assert.ok(rig.wrist[1]<680&&rig.wrist[0]>1240,'Hand raised beside the face');}
 if(t%50===0){renderer.render(p);assert.equal(part('head').serialize(),body,'Protected body unchanged');}
 samples.push({t,...p,shoulder:rig.shoulder,elbow:rig.elbow,wrist:rig.wrist,hand:arm.project(rig.hand,1120,936),facing:rig.hand.r[2][2]});previous=rig;
}
renderer.reset();neutral();
const left=arm.pose(defs.wave.render(1050)),right=arm.pose(defs.wave.render(1250));
near(distance(left.elbow,right.elbow),0);near(distance(left.wrist,right.wrist),0);
assert.ok(distance(arm.project(left.hand,1104,980),arm.project(right.hand,1104,980))>15,'Wrist wave changes finger positions while elbow stays fixed');
// The greeting must read at desktop scale: an open palm and a visible lateral
// sweep, with no shoulder/elbow motion providing the apparent wave.
const greetingSamples=samples.filter(s=>s.t>=750&&s.t<=1650);
assert.ok(greetingSamples.every(s=>s.facing>.95),'Raised palm stays nearly front-facing');
const fingertips=greetingSamples.map(s=>arm.project(arm.pose(defs.wave.render(s.t))['finger-one'],1080,980));
const tipX=fingertips.map(p=>p[0]);
assert.ok((Math.max(...tipX)-Math.min(...tipX))*100/1199>4,'Finger sweep exceeds four pixels at 100px');
let direction=0,turns=0;
for(let i=1;i<greetingSamples.length;i++){
 const s=greetingSamples[i];
 near(distance(s.elbow,greetingSamples[0].elbow),0);
 near(distance(s.wrist,greetingSamples[0].wrist),0);
 // Pose samples store the wrist anchor; sample the local angle separately.
 const delta=defs.wave.render(s.t).wrist-defs.wave.render(greetingSamples[i-1].t).wrist;
 if(Math.abs(delta)>1e-8){const next=Math.sign(delta);if(direction&&next!==direction)turns++;direction=next;}
}
assert.equal(turns,4,'Exactly two wrist waves, without a trailing partial flick');
for(const key of ['shoulderLift','shoulderYaw','shoulderPitch','shoulderTurn','elbowFlex','wrist','handTwist','handFlex','fingerCurl','fingerSpread']){
 const p={[key]:12};renderer.render(p);assert.notEqual(svg.serialize(),baseline,`${key} is independently supported`);renderer.reset();neutral();
}
for(const mode of ['reset','replay']){
 controller.setPlaybackMode(mode);controller.setAnimationSpeed(1);controller.playAnimation('wave');advance(16);advance(defs.wave.duration);neutral();
 if(mode==='reset'){assert.equal(controller.activeName,null);assert.equal(frames.size,0)}
 else{advance(249);neutral();advance(2);assert.equal(controller.activeName,'wave');assert.equal(controller.position,1)}
 controller.stopAnimation();neutral();
}
// The first five animations keep the poses of the version in fixtures/.
const prior={window:{}};vm.createContext(prior);
vm.runInContext(fs.readFileSync(path.join(__dirname,'fixtures/first-animations.js'),'utf8'),prior);
for(const name of ['talking','blink','inflate-throat','reading-lens','wave'])for(let t=0;t<=defs[name].duration;t+=17){
 assert.equal(JSON.stringify(defs[name].render(t)),JSON.stringify(prior.window.CorcAnimationDefinitions[name].render(t)),`${name}: original animation timing and pose values preserved`);
}
controller.playAnimation('sleep');advance(16);advance(defs.sleep.duration+100);
assert.equal(controller.position,defs.sleep.loopStart+100,'Sleep repeats its breathing section, not its entry');
assert.equal(attr('natural-eyelid','opacity'),'1');controller.stopAnimation();neutral();
let stretchPrevious=null,stretchDepth=0;
for(let t=0;t<=defs['arm-stretch'].duration;t+=2){
 const rig=arm.pose(defs['arm-stretch'].render(t));
 near(distance(rig.shoulder,rig.elbow),Math.hypot(58,35));
 near(distance(rig.elbow,rig.wrist),Math.hypot(-29,105));
 near(distance(arm.project(rig.fore,1166,884),rig.hand.position),0);
 for(const j of Object.values(rig.fingers))near(distance(arm.project(rig.hand,...j.pivot),j.position),0);
 assert.ok(rig.hand.r[2][2]>.75,'Stretch palm remains readable');
 if(stretchPrevious)assert.ok(distance(stretchPrevious.wrist,rig.wrist)<2,'Smooth stretch reach');
 stretchPrevious=rig;stretchDepth=Math.max(stretchDepth,Math.abs(rig.wrist[2]));
}
assert.ok(stretchDepth>90,'Stretch reaches forward in 3D');
for(const name of names){
 const def=defs[name];for(let t=0;t<=def.duration;t+=2)
  for(const value of Object.values(def.render(t)))assert.ok(Number.isFinite(value),`${name}: finite pose at ${t}`);
}
console.log('PASS: all 18 animations, exact resets and loop boundaries, protected five definitions, playback modes, neutral replay hold, pause/seek/speed/sizes, two wrist waves, 3D wave/stretch joints, dense finite poses and 100 rapid switches.');

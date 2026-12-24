/* Playground controls are an adapter around the reusable controller. */
(() => {
 const svg=document.querySelector('.avatar');if(!svg)return;
 const controls=[...document.querySelectorAll('[data-animation]')];
 const sizes=[...document.querySelectorAll('[data-size]')];
 const modeInputs=[...document.querySelectorAll('input[name="playback-mode"]')];
 const timeline=document.querySelector('#timeline');
 const format=ms=>`${(ms/1000).toFixed(2)}s`;
 const nameLabel=name=>controls.find(b=>b.dataset.animation===name)?.textContent||'Neutral';
 const controller=new CorcAnimationController(svg,state=>{
  document.querySelector('#active-name').textContent=nameLabel(state.activeName);
  controls.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.animation===state.activeName)));
  sizes.forEach(button=>button.setAttribute('aria-pressed',String(Number(button.dataset.size)===state.size)));
  modeInputs.forEach(input=>{input.checked=input.value===state.playbackMode});
  document.querySelector('#pause').textContent=state.paused?'Resume':'Pause';
  document.querySelector('#pause').disabled=!state.activeName;
  timeline.disabled=!state.activeName;
  timeline.max=String(state.duration||1);timeline.value=String(Math.round(state.position));
  document.querySelector('#time-readout').textContent=`${format(state.position)} / ${format(state.duration)}`;
  document.querySelector('#speed-value').textContent=`${state.speed.toFixed(2)}×`;
 });
 controls.forEach(button=>button.addEventListener('click',()=>controller.activeName===button.dataset.animation?controller.stopAnimation():controller.playAnimation(button.dataset.animation)));
 sizes.forEach(button=>button.addEventListener('click',()=>controller.setAvatarSize(Number(button.dataset.size))));
 modeInputs.forEach(input=>input.addEventListener('change',()=>{if(input.checked)controller.setPlaybackMode(input.value)}));
 document.querySelector('#stop').addEventListener('click',()=>controller.stopAnimation());
 document.querySelector('#pause').addEventListener('click',()=>controller.paused?controller.resume():controller.pause());
 document.querySelector('#speed').addEventListener('input',e=>controller.setAnimationSpeed(e.target.value));
 timeline.addEventListener('pointerdown',()=>controller.pause());
 timeline.addEventListener('input',e=>{controller.pause();controller.seek(e.target.value)});
 document.querySelector('#capture-frame').addEventListener('click',async()=>{
  controller.pause();const state=controller.state,status=document.querySelector('#capture-status');
  try {const png=await CorcCapture.png(svg,state.size);CorcCapture.download(png,`corc-${state.activeName||'neutral'}-${Math.round(state.position)}ms-${state.size}px.png`);status.textContent='Frame saved.'}
  catch(error){status.textContent=`Capture failed: ${error.message}`}
 });
 controller.setAvatarSize(300);
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)controller.playAnimation('wave');
 window.corcAnimations=controller;
})();

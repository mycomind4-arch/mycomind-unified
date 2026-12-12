(() => {
 const $=id=>document.getElementById(id), windows=[...document.querySelectorAll('.window')];
 let z=10;
 const toast=(message)=>{const t=$('toast');t.textContent=message;t.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.remove('show'),2100)};
 function raise(win){win.style.zIndex=++z}
 windows.forEach(win=>{
  const head=win.querySelector('.window-head');head.addEventListener('pointerdown',e=>{
   if(e.target.closest('button'))return;raise(win);
   const r=win.getBoundingClientRect(),sx=e.clientX,sy=e.clientY;
   const move=ev=>{win.style.left=(r.left+ev.clientX-sx)+'px';win.style.top=(r.top+ev.clientY-sy)+'px';win.style.right='auto';win.style.bottom='auto'};
   const up=()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up)};
   window.addEventListener('pointermove',move);window.addEventListener('pointerup',up);
  });
  win.addEventListener('pointerdown',()=>raise(win));
  win.querySelector('.win-min').onclick=()=>{win.classList.toggle('minimized');raise(win)};
  win.querySelector('.win-close').onclick=()=>{win.hidden=true;toast('Window closed · restore it from the left rail')};
 });
 document.querySelectorAll('[data-open]').forEach(btn=>btn.onclick=()=>{const w=$(btn.dataset.open);if(w){w.hidden=false;w.classList.remove('minimized');raise(w)}});
 $('layoutReset').onclick=()=>{const positions={agents:['7.5%','15%','290px','290px','4'],api:['auto','17%','310px','300px','5'],build:['27%','auto','340px','205px','3'],activity:['auto','auto','300px','185px','2']};windows.forEach(w=>{const p=positions[w.id];w.hidden=false;w.classList.remove('minimized');w.style.left=p[0];w.style.top=p[1];w.style.width=p[2];w.style.height=p[3];w.style.right=w.id==='api'||w.id==='activity'?'5%':'auto';w.style.bottom=w.id==='build'||w.id==='activity'?'11%':'auto';w.style.zIndex=p[4]});toast('Window layout reset')};
 const clock=()=>{$('clock').textContent=new Date().toLocaleTimeString('en-US',{hour12:false})};clock();setInterval(clock,1000);
 const submit=()=>{const v=$('command').value.trim();if(v){toast('Preview only · connect this dock to /api/chat in the integration phase');$('command').value=''}};
 $('commandBtn').onclick=submit;$('command').addEventListener('keydown',e=>{if(e.key==='Enter')submit()});
 // Lightweight ambient star field; no WebGL or external rendering dependency.
 const canvas=$('field'),ctx=canvas.getContext('2d');let stars=[];
 function resize(){const d=Math.min(devicePixelRatio||1,1.5);canvas.width=innerWidth*d;canvas.height=innerHeight*d;ctx.setTransform(d,0,0,d,0,0);stars=Array.from({length:Math.min(180,Math.floor(innerWidth*innerHeight/6500))},()=>({x:Math.random()*innerWidth,y:Math.random()*innerHeight,r:Math.random()*1.2+.2,a:Math.random()*.4+.08}))}
 function draw(){ctx.clearRect(0,0,innerWidth,innerHeight);for(const s of stars){ctx.beginPath();ctx.fillStyle='rgba(126,210,235,'+s.a+')';ctx.arc(s.x,s.y,s.r,0,Math.PI*2);ctx.fill()}requestAnimationFrame(draw)}
 addEventListener('resize',resize);resize();draw();
})();
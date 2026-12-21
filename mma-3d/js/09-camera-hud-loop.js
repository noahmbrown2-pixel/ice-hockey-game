const camPos = new T.Vector3(0,4,-9), camLook = new T.Vector3(0,1,0);
function updateCamera(dt){
  let desired, look;
  if (ground){
    // broadcast ground shot: high cage-side angle, square to the fighters' bodies
    const g=ground, u={x:Math.sin(g.phi), z:Math.cos(g.phi)};
    let s={x:u.z, z:-u.x};
    const mx=g.cx-u.x*0.25, mz=g.cz-u.z*0.25;
    if (g.pos==='side') s={x:-s.x, z:-s.z};   // side control: shoot from the far side so you see the top fighter's face, not his back
    else if (Math.hypot(mx+s.x*3, mz+s.z*3) > Math.hypot(mx-s.x*3, mz-s.z*3)) s={x:-s.x, z:-s.z};   // shoot from the roomier side
    let cx=mx+s.x*4.0-u.x*0.6, cz=mz+s.z*4.0-u.z*0.6;
    const cr=Math.hypot(cx,cz), maxR=R-0.35; if (cr>maxR){ cx*=maxR/cr; cz*=maxR/cr; }
    desired = new T.Vector3(cx, 2.6, cz);
    look = new T.Vector3(mx, 0.45, mz);
    camera.fov += (40 - camera.fov) * (1-Math.exp(-4*dt)); camera.updateProjectionMatrix();
  } else {
    // FACE-TO-FACE side view: camera sits perpendicular to the line between the
    // two fighters, framing both in profile (player always on the left).
    const ax = cpu.x - player.x, az = cpu.z - player.z;
    const sep = Math.hypot(ax, az) || 1;
    const axis = { x: ax/sep, z: az/sep };
    const perp = { x: axis.z, z: -axis.x };   // perpendicular → keeps player on screen-left
    const mid = new T.Vector3((player.x+cpu.x)/2, 1.0, (player.z+cpu.z)/2);
    // long-lens broadcast cam: cage-side, slightly above the fence rail
    const camDist = Math.min(10, Math.max(5.4, 4.2 + sep*1.15));
    let cx = mid.x + perp.x*camDist, cz = mid.z + perp.z*camDist;
    const cr = Math.hypot(cx, cz), maxR = R - 0.35;     // stay inside the fence: clean shot, no mesh in front
    if (cr > maxR){ cx *= maxR/cr; cz *= maxR/cr; }
    desired = new T.Vector3(cx, 1.62, cz);
    look = new T.Vector3(mid.x, 0.92, mid.z);
    // when the wall forces the camera in, widen the lens to keep both fighters framed
    const realDist = Math.hypot(cx-mid.x, cz-mid.z);
    const wantFov = Math.min(58, Math.max(30, 30 * camDist / Math.max(1, realDist)));
    camera.fov += (wantFov - camera.fov) * (1-Math.exp(-4*dt)); camera.updateProjectionMatrix();
  }
  const k = 1-Math.exp(-6*dt);
  camPos.lerp(desired, k); camLook.lerp(look, k);
  let ox=0, oy=0;
  if (shake>0){ ox=(Math.random()-0.5)*shake; oy=(Math.random()-0.5)*shake; }
  camera.position.set(camPos.x+ox, camPos.y+oy, camPos.z);
  camera.lookAt(camLook);
}

// ─────────────────────────────────────────────
//  HUD update + burst projection
// ─────────────────────────────────────────────
const $ = id => document.getElementById(id);
function buildPips(id, n){ const c=$(id); c.innerHTML=''; for(let i=0;i<MAX_KD;i++){const d=document.createElement('div');d.className='pip'+(i<n?' on':'');c.appendChild(d);} }
function updateHud(){
  $('phpf').style.width=Math.max(0,player.hp/player.maxHp*100)+'%';
  $('chpf').style.width=Math.max(0,cpu.hp/cpu.maxHp*100)+'%';
  $('pstf').style.width=player.stamina+'%';
  $('cstf').style.width=cpu.stamina+'%';
  $('plgf').style.width=Math.min(100,player.legDmg)+'%';
  $('clgf').style.width=Math.min(100,cpu.legDmg)+'%';
  buildPips('ppips', player.knockdowns); buildPips('cpips', cpu.knockdowns);
  $('rnd').textContent='R'+round;
  const m=Math.floor(roundClock/60), s=Math.floor(roundClock%60);
  const clk=$('clk'); clk.textContent=m+':'+(s<10?'0':'')+s; clk.className='clk'+(roundClock<10?' danger':'');
  $('scr').textContent=scoreP+' - '+scoreC;
  // ground position + controls
  groundHud();
  // banner
  const bn=$('banner');
  if (state==='roundover'){ bn.style.display='block';
    bn.textContent = finishBanner || (player.hp<=0?'YOU GOT FINISHED':cpu.hp<=0?'FINISH!':'END OF ROUND '+round); }
  else bn.style.display='none';
}
function updateBursts(dt){
  for (let i=bursts.length-1;i>=0;i--){ const b=bursts[i]; b.t+=dt; b.y+=b.vy*dt; b.vy-=2*dt;
    const a=1-b.t/b.life;
    if (a<=0){ b.el.remove(); bursts.splice(i,1); continue; }
    const v=new T.Vector3(b.x,b.y,b.z).project(camera);
    b.el.style.left=((v.x*0.5+0.5)*window.innerWidth)+'px';
    b.el.style.top=((-v.y*0.5+0.5)*window.innerHeight)+'px';
    b.el.style.opacity=a; b.el.style.transform='translate(-50%,-50%) scale('+(1+(1-a)*0.6)+')';
  }
}

// ─────────────────────────────────────────────
//  Main loop
// ─────────────────────────────────────────────
let last = performance.now();
function loop(now){
  requestAnimationFrame(loop);
  let dt=(now-last)/1000; last=now; if(dt>0.1)dt=0.1;
  if (slowmo>0){ slowmo-=dt; dt*=0.32; }

  if (state==='fight') update(dt);
  else if (state==='ground') updateGround(dt);

  if (player&&cpu){
    if (ground){ poseGround(ground, dt); }
    else { applyPose(player, dt); applyPose(cpu, dt); }
  }
  updateCamera(dt);
  updateBursts(dt);
  if (flashT>0){ flashT=Math.max(0,flashT-dt*1.5); $('flash').style.opacity=flashT; } else $('flash').style.opacity=0;
  if (shake>0) shake=Math.max(0,shake-dt*1.8);
  updateHud();
  renderer.render(scene, camera);
}

// dummy fighters for the title screen
setupRound(); state='title';
$('fightBtn').onclick = ()=>{ ensureAudio(); resetMatch(); };
$('rematchBtn').onclick = ()=>{ resetMatch(); };
document.querySelectorAll('#stanceSel .stbtn').forEach(b=>{
  b.addEventListener('click', ()=>{
    document.querySelectorAll('#stanceSel .stbtn').forEach(x=>x.classList.remove('active'));
    b.classList.add('active');
    playerStance = b.dataset.st;
    if (player) player.stance = playerStance;   // live-update the title-screen preview fighter
  });
});
// start after every module (incl. the ground game) has loaded
window.addEventListener('load', ()=>requestAnimationFrame(loop));

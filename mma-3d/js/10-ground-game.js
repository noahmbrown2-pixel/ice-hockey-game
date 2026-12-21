// ─────────────────────────────────────────────
//  Real MMA ground game
//  Positions (top's view, worst -> best): full guard, half guard,
//  side control, full mount, back control.
//  Top:    strike, pass/advance, submit, stand up.
//  Bottom: get up, escape, sweep, triangle, punch from guard.
// ─────────────────────────────────────────────
const GPOS = { guard:'FULL GUARD', half:'HALF GUARD', side:'SIDE CONTROL', mount:'FULL MOUNT', back:'BACK CONTROL' };
const G_ADV = { guard:'half', half:'side', side:'mount', mount:'back' };          // top advances
const G_ADV_TXT = { half:'GUARD PASS', side:'SIDE CONTROL', mount:'MOUNT!', back:'BACK TAKEN' };
const G_ESC = { back:'guard*', mount:'half', side:'half', half:'guard' };        // bottom escapes (* = ends up on top)
const G_DMG = { guard:0.6, half:0.8, side:1.0, mount:1.3, back:1.15 };            // ground-and-pound power by position
const G_GUARDED = { guard:0.45, half:0.35, side:0.25, mount:0.18, back:0.22 };    // chance a shot gets blocked
const G_GETUP = { guard:1, half:0.8, side:0.45, mount:0, back:0 };                // how fast the bottom can stand
const G_SUB = { side:['KIMURA',0.14], mount:['ARM-TRIANGLE',0.17], back:['REAR-NAKED CHOKE',0.22] };
const G_SUB_FAIL = { side:'half', mount:'half', back:'side' };                   // where a failed top sub leaves you
const G_TRIANGLE = ['TRIANGLE CHOKE', 0.13];                                      // bottom sub from full guard
const gPrev = {};

// ---------- entering / leaving the ground ----------
function startGround(top, bottom, pos, fromKD, label){
  const phi = faceTo(top, bottom);
  let cx = bottom.x + Math.sin(phi)*0.3, cz = bottom.z + Math.cos(phi)*0.3;
  const r = Math.hypot(cx, cz), lim = R - 1.5;
  if (r > lim){ cx *= lim/r; cz *= lim/r; }
  ground = { top, bottom, pos, phi, cx, cz, fromKD: !!fromKD, done:false,
    tAction:'idle', tT:0, tDur:0, tHitDone:false, poundSide:0, cooldown:0.6,
    bAction:'idle', bT:0, bDur:0, bHitDone:false, bCooldown:0.6,
    att:null, sub:null, getUp:0, aiTimer:0.8, aiTimerB:1.2, enterT:0, pDefend:false, t:0 };
  top.action='mount'; bottom.action='downed'; top.actionT=0; bottom.actionT=0;
  initGroundPose(top); initGroundPose(bottom);
  state='ground';
  if (label) burst(bottom, label, '#ffd23b', 0.9);
}
function groundStandUp(){
  const g=ground, b=g.bottom;
  if (g.fromKD){   // less recovery health each subsequent knockdown
    const recover = Math.max(12, Math.round(b.maxHp*0.20) - (Math.max(1,b.knockdowns)-1)*Math.round(b.maxHp*0.08));
    b.hp=Math.max(b.hp,recover);
  }
  const u={ x:Math.sin(g.phi), z:Math.cos(g.phi) };
  g.top.x=g.cx-u.x*0.9; g.top.z=g.cz-u.z*0.9; b.x=g.cx+u.x*0.9; b.z=g.cz+u.z*0.9;
  for (const f of [g.top, b]){ f.action='idle'; f.actionT=0; f.flinch=0; f.jumpY=0; clampToCage(f); }
  burst(b,'BACK UP','#44ff88',1.2);
  ground=null; state='fight';
}
function groundFinish(winner, how, banner){
  const g=ground; g.done=true; state='roundover';
  finishBanner = banner;
  endTitle = winner.isPlayer?'VICTORY!':'DEFEAT';
  endSub = 'Round '+round+' · '+(winner.isPlayer?'You win':winner.name+' wins')+' by '+how;
  setTimeout(()=>finishMatch(winner.isPlayer?'player':'cpu', true), 1700);
}
function swapRoles(g, pos){
  const t=g.top; g.top=g.bottom; g.bottom=t;
  g.phi += Math.PI; g.pos=pos; g.getUp=0; g.fromKD=false;
  g.top.action='mount'; g.bottom.action='downed';
  g.tAction='idle'; g.bAction='idle'; g.cooldown=0.4; g.bCooldown=0.4;
}

// ---------- actions ----------
function startGroundStrike(g, kind){
  const cost = kind==='elbow'?7:5; if (g.top.stamina<cost) return;
  g.poundSide = g.poundSide ? 0 : 1;   // alternate fists for a visible flurry
  g.top.stamina=Math.max(0,g.top.stamina-cost); g.tAction=kind; g.tT=0; g.tDur=kind==='elbow'?0.34:0.28; g.tHitDone=false; g.cooldown=0.06;
}
function groundLand(g){
  const kind=g.tAction, b=g.bottom;
  const block = G_GUARDED[g.pos] + (b.isPlayer ? (g.pDefend?0.35:0) : 0.25*b.aiRct);
  const guarded = Math.random() < block;
  const dmg = (kind==='elbow'?11:7) * G_DMG[g.pos] * (guarded?0.3:1);
  b.hp-=dmg; g.getUp=Math.max(0,g.getUp-(kind==='elbow'?0.10:0.06)); b.flinch=0.2;
  playHit(kind==='elbow'?'elbow':'jab'); shake=Math.max(shake,kind==='elbow'?0.45:0.3);
  if (g.top.isPlayer && !guarded) flashT=Math.max(flashT,0.08);
  burst(b, guarded?'BLOCKED':(kind==='elbow'?'ELBOW':'POUND'), guarded?'#9fdcff':(kind==='elbow'?'#ff2b2b':'#ffd23b'), 0.5);
}
function startBottomPunch(g){
  const b=g.bottom; if (b.stamina<3) return;
  b.stamina-=3; g.bAction='punch'; g.bT=0; g.bDur=0.32; g.bHitDone=false; g.bCooldown=0.18;
}
function cpuDefChance(d){
  return (0.28 + d.aiRct*0.35) * (0.45 + 0.55*d.hp/d.maxHp) * (d.stamina>15 ? 1 : 0.4);
}
function startAttempt(g, who, kind){
  const a = who==='top'?g.top:g.bottom, d = who==='top'?g.bottom:g.top;
  if (a.stamina<10) return;
  a.stamina-=10;
  g.att = { who, kind, t:0, dur:0.6, cpuDef: !d.isPlayer && Math.random()<cpuDefChance(d), pDef:false };
}
function resolveAttempt(g){
  const at=g.att; g.att=null;
  const a = at.who==='top'?g.top:g.bottom, d = at.who==='top'?g.bottom:g.top;
  if (d.isPlayer ? at.pDef : at.cpuDef){
    a.stamina=Math.max(0,a.stamina-6);
    burst(d, at.kind==='adv'?'PASS STOPPED':'SHUT DOWN', '#9fdcff', 0.6); playBlock();
    if (at.who==='top') g.cooldown=0.5; else g.bCooldown=0.5;
    return;
  }
  playHit('knee'); shake=Math.max(shake,0.25);
  if (at.kind==='adv'){ g.pos=G_ADV[g.pos]; burst(a, G_ADV_TXT[g.pos], '#ffd23b', 0.8); }
  else if (at.kind==='esc'){
    const e=G_ESC[g.pos];
    if (e==='guard*') swapRoles(g,'guard'); else g.pos=e;
    burst(a,'ESCAPE!','#44ff88',0.8);
  } else if (at.kind==='sweep'){ swapRoles(g,'half'); burst(a,'SWEEP!','#44ff88',0.8); }
}
function startSub(g, att, def, name, base){
  if (att.stamina<15) return;
  att.stamina-=15;
  g.sub = { att, def, name, base, prog:0.3, t:0, attTop: att===g.top };
  burst(def, name+'!', '#ff4fa0', 0.9);
}
function updateSub(g, dt, mash){
  const s=g.sub, a=s.att, d=s.def; s.t+=dt;
  const hpF = 0.5 + 0.5*d.hp/d.maxHp;
  let rate = s.base*(0.5+0.5*a.stamina/a.maxStam) - 0.08*(0.4+0.6*d.hp/d.maxHp);
  if (a.isPlayer){ if (mash) s.prog+=0.05; } else rate += 0.05*(4+3*a.aiRct);
  if (d.isPlayer){ if (mash) s.prog-=0.06*hpF; } else rate -= 0.075*(4+3*d.aiRct)*hpF;
  s.prog = Math.min(1, s.prog + rate*dt);
  a.stamina=Math.max(0,a.stamina-7*dt);
  if (s.prog>=1){ g.sub=null; burst(d,'TAP!','#ff2b2b',0.7); playBell(); groundFinish(a, 'submission ('+s.name.toLowerCase()+')', 'TAP OUT!'); return; }
  if (s.prog<=0 || s.t>7){
    g.sub=null; burst(d,'ESCAPED!','#44ff88',0.8);
    if (s.attTop) g.pos = G_SUB_FAIL[g.pos]; else g.pos='half';   // failed triangle -> top passes
  }
}

// ---------- per-frame update ----------
function updateGround(dt){
  const g=ground; if (!g || g.done) return;
  g.enterT+=dt; g.t+=dt;
  const pr={};
  for (const k of ['w','q','e','s','a','d']){ pr[k]=!!keys[k] && !gPrev[k]; gPrev[k]=!!keys[k]; }
  const mash = pr.a || pr.d;

  roundClock -= dt;
  if (roundClock<=0){ roundClock=0; g.done=true; state='roundover'; setTimeout(roundEnd,900); return; }

  for (const f of [g.top,g.bottom]){
    if (f.flinch>0) f.flinch=Math.max(0,f.flinch-dt);
    if (!g.sub) f.stamina=Math.min(f.maxStam, f.stamina+6*dt);
  }
  if (g.cooldown>0) g.cooldown-=dt;
  if (g.bCooldown>0) g.bCooldown-=dt;
  const pf = g.top.isPlayer ? g.top : g.bottom;
  g.pDefend = !!keys[' '] && pf.stamina>8 && !g.sub;
  if (g.pDefend) pf.stamina=Math.max(0,pf.stamina-12*dt);

  if (g.sub){ updateSub(g, dt, mash); return; }

  // strikes in flight
  if (g.tAction!=='idle'){
    g.tT+=dt;
    if (!g.tHitDone && g.tT>=g.tDur*0.72){ g.tHitDone=true; groundLand(g); }
    if (g.tT>=g.tDur){ g.tAction='idle'; g.tT=0; }
  }
  if (g.bAction!=='idle'){
    g.bT+=dt;
    if (!g.bHitDone && g.bT>=g.bDur*0.55){ g.bHitDone=true;
      const blocked = Math.random() < (g.top.isPlayer ? (g.pDefend?0.7:0.25) : 0.3);
      g.top.hp -= blocked ? 1 : 3.5; playHit('jab'); burst(g.top, blocked?'BLOCKED':'POP', blocked?'#9fdcff':'#ffd23b', 0.9); }
    if (g.bT>=g.bDur){ g.bAction='idle'; g.bT=0; }
  }
  // position attempts (pass / escape / sweep)
  if (g.att){
    g.att.t+=dt;
    const d = g.att.who==='top'?g.bottom:g.top;
    if (d.isPlayer && g.pDefend) g.att.pDef=true;
    if (g.att.t>=g.att.dur) resolveAttempt(g);
  }
  if (g.sub) return;

  const ready = g.enterT>0.5 && !g.att;
  // ----- top -----
  if (ready && g.tAction==='idle' && g.cooldown<=0){
    const t=g.top, b=g.bottom;
    if (t.isPlayer){
      if (pr.s && G_GETUP[g.pos]>0){ burst(t,'STANDS UP','#9fdcff',1.2); groundStandUp(); return; }
      if (pr.w && G_ADV[g.pos]) startAttempt(g,'top','adv');
      else if (pr.q && G_SUB[g.pos]) startSub(g, t, b, ...G_SUB[g.pos]);
      else if (keys['j']) startGroundStrike(g,'punch');
      else if (keys['e']) startGroundStrike(g,'elbow');
    } else {
      g.aiTimer-=dt;
      if (g.aiTimer<=0){
        g.aiTimer=0.45+Math.random()*0.4;
        const hurt=1-b.hp/b.maxHp, r=Math.random();
        if (g.pos==='guard' && t.stamina<20 && r<0.25){ burst(t,'STANDS UP','#9fdcff',1.2); groundStandUp(); return; }
        if (G_SUB[g.pos] && t.stamina>25 && r<0.05+hurt*0.25) startSub(g, t, b, ...G_SUB[g.pos]);
        else if (G_ADV[g.pos] && t.stamina>20 && r<0.34 && (g.pos!=='mount' || Math.random()<0.4)) startAttempt(g,'top','adv');
        else startGroundStrike(g, Math.random()<0.62?'punch':'elbow');
      }
    }
  }
  if (!ground || g.att || g.sub) return;
  // ----- bottom -----
  if (ready && g.bAction==='idle' && g.bCooldown<=0){
    const b=g.bottom, t=g.top;
    const canSweep = g.pos==='guard' || g.pos==='half';
    if (b.isPlayer){
      if (pr.w && G_ESC[g.pos]) startAttempt(g,'bottom','esc');
      else if (pr.q && canSweep) startAttempt(g,'bottom','sweep');
      else if (pr.e && g.pos==='guard') startSub(g, b, t, ...G_TRIANGLE);
      else if (keys['j'] && canSweep) startBottomPunch(g);
    } else {
      g.aiTimerB-=dt;
      if (g.aiTimerB<=0){
        g.aiTimerB=0.8+Math.random()*0.9;
        const r=Math.random(), topHurt=1-t.hp/t.maxHp;
        if (!canSweep && G_ESC[g.pos] && r<0.45) startAttempt(g,'bottom','esc');
        else if (canSweep && r<0.16) startAttempt(g,'bottom','sweep');
        else if (g.pos==='guard' && r<0.24 && topHurt>0.3) startSub(g, b, t, ...G_TRIANGLE);
        else if (canSweep && r<0.55) startBottomPunch(g);
      }
    }
  }
  if (g.sub) return;

  // get-up meter: harder every knockdown, impossible from mount / back
  const b=g.bottom, kd=Math.max(1,b.knockdowns), diff=g.fromKD ? 1+(kd-1)*1.15 : 1.3;
  const pf2 = G_GETUP[g.pos];
  let fill = (0.10*dt)/diff;
  if (b.isPlayer){ if (mash) fill += 0.06/diff; }
  else fill += ((0.10+b.aiRct*0.15)*dt)/diff;
  g.getUp = Math.min(1, g.getUp + fill*pf2);

  if (g.bottom.hp<=0){ g.bottom.hp=0; flashT=0.25; slowmo=1.2; groundFinish(g.top, 'TKO (ground & pound)', 'STOPPAGE!'); return; }
  if (g.top.hp<=0){ g.top.hp=0; groundFinish(g.bottom, 'TKO (strikes from the bottom)', 'STOPPAGE!'); return; }
  if (g.getUp>=1 && g.enterT>0.6) groundStandUp();
}

// ---------- posing ----------
const GJ = ['torsoX','torsoY','torsoZ','shLx','shLz','elL','shRx','shRz','elR','hipLx','hipLz','knL','hipRx','hipRz','knR'];
function hipOffset(th, psi){ const h=0.94; return { x:h*Math.sin(th)*Math.sin(psi), y:h*Math.cos(th), z:h*Math.sin(th)*Math.cos(psi) }; }
function initGroundPose(f){
  f.root.rotation.order='YXZ';
  f.gp = { hx:f.root.position.x, hy:f.root.position.y+0.94, hz:f.root.position.z, th:0, psi:f.yaw };
  for (const k of GJ) f.gp[k] = f.cur[k] ?? 0;
}
function driveGroundPose(f, tgt, dt){
  const k = 1-Math.exp(-9*dt), gp=f.gp;
  for (const key in tgt){
    if (key==='psi'){ const d=((tgt.psi-gp.psi)%(Math.PI*2)+Math.PI*3)%(Math.PI*2)-Math.PI; gp.psi+=d*k; }
    else if (gp[key]!==undefined) gp[key] += (tgt[key]-gp[key])*k;
  }
  const o=hipOffset(gp.th, gp.psi);
  f.root.rotation.order='YXZ';
  f.root.rotation.set(gp.th, gp.psi, 0);
  f.root.position.set(gp.hx-o.x, gp.hy-o.y, gp.hz-o.z);
  f.x=gp.hx; f.z=gp.hz;
  const P=f.parts;
  P.torso.rotation.set(gp.torsoX, gp.torsoY, gp.torsoZ);
  P.shL.rotation.set(gp.shLx,0,gp.shLz); P.elL.rotation.x=gp.elL;
  P.shR.rotation.set(gp.shRx,0,gp.shRz); P.elR.rotation.x=gp.elR;
  P.hipL.rotation.set(gp.hipLx,0,gp.hipLz); P.knL.rotation.x=gp.knL;
  P.hipR.rotation.set(gp.hipRx,0,gp.hipRz); P.knR.rotation.x=gp.knR;
  P.footL.rotation.set(0,0,0); P.footR.rotation.set(0,0,0);
}
// symmetric joint helper: arms (sx, sz, el) and legs (hx, hz, kn), mirrored left/right
function J(o){ return {
  torsoX:o.tx||0, torsoY:o.ty||0, torsoZ:o.tz||0,
  shLx:o.sx, shLz:o.sz, elL:o.el, shRx:o.sx, shRz:-o.sz, elR:o.el,
  hipLx:o.hx, hipLz:-o.hz, knL:o.kn, hipRx:o.hx, hipRz:o.hz, knR:o.kn }; }

function poseGround(g, dt){
  dt = dt || 1/60;
  const u={ x:Math.sin(g.phi), z:Math.cos(g.phi) }, s={ x:u.z, z:-u.x };
  const at = (a, b, y) => ({ hx:g.cx+u.x*a+s.x*b, hy:y, hz:g.cz+u.z*a+s.z*b });
  const lying = { th:-Math.PI/2, psi:g.phi+Math.PI }, prone = { th:Math.PI/2, psi:g.phi };
  const sideYaw = Math.atan2(-s.x, -s.z);
  let B, T;
  switch (g.pos){
    case 'guard':   // top kneels in the guard, bottom's legs wrapped round his waist
      B = { ...lying, ...at(0,0,0.22), ...J({ sx:-1.3, sz:0.25, el:-1.3, hx:-1.0, hz:0.62, kn:1.85 }) };
      T = { th:0, psi:g.phi, ...at(-0.55,0,0.62), ...J({ tx:0.5, sx:-0.9, sz:0.35, el:-1.6, hx:-0.3, hz:0.25, kn:1.8 }) };
      break;
    case 'half':    // one leg trapped, top heavy on the chest
      B = { ...lying, ...at(0,0,0.22), ...J({ sx:-1.2, sz:0.3, el:-1.2, hx:-0.2, hz:0.15, kn:0.5 }), hipLx:-0.65, hipLz:-0.3, knL:1.4, shLx:-1.6, elL:-0.8 };
      T = { th:0, psi:g.phi, ...at(-0.36,0.16,0.55), ...J({ tx:0.85, tz:-0.12, sx:-1.2, sz:0.3, el:-1.2, hx:-0.5, hz:0.3, kn:1.9 }) };
      break;
    case 'side':    // top chest-to-chest across the body
      B = { ...lying, ...at(0,0,0.22), ...J({ sx:-1.1, sz:0.5, el:-1.7, hx:-0.55, hz:0.15, kn:1.0 }) };
      T = { th:0, psi:sideYaw, ...at(0.3,0.6,0.36), ...J({ tx:1.2, sx:-1.6, sz:0.45, el:-0.8, hx:-0.95, hz:0.35, kn:2.35 }) };
      break;
    case 'mount':   // sitting on the belly, knees beside the ribs
      B = { ...lying, ...at(0,0,0.2), ...J({ sx:-1.5, sz:0.3, el:-0.7, hx:-0.2, hz:0.15, kn:0.5 }) };
      T = { th:0, psi:g.phi, ...at(0.12,0,0.56), ...J({ tx:0.2, sx:-0.9, sz:0.3, el:-1.7, hx:-1.1, hz:0.75, kn:2.1 }) };
      break;
    case 'back':    // bottom flattened face-down, top on his back, arms at the neck
      B = { ...prone, ...at(0,0,0.24), ...J({ sx:-2.5, sz:0.4, el:-2.2, hx:0.05, hz:0.1, kn:0.15 }) };
      T = { th:0, psi:g.phi, ...at(-0.12,0,0.55), ...J({ tx:1.2, sx:-2.0, sz:0.5, el:-1.5, hx:-0.6, hz:0.55, kn:2.1 }) };
      break;
  }
  // ground-and-pound: rear the fist back, hammer down, alternate hands
  if (g.tAction!=='idle'){
    const pr=g.tT/g.tDur, raise=Math.min(1,pr/0.4), slam=pr<0.4?0:Math.min(1,(pr-0.4)/0.45), elbow=g.tAction==='elbow';
    const sx=-1.2-raise*1.5+slam*2.6, el=elbow?(-2.3+slam*0.4):(-1.7+slam*1.7);
    if (g.poundSide){ T.shRx=sx; T.elR=el; T.shRz=-0.2; } else { T.shLx=sx; T.elL=el; T.shLz=0.2; }
    T.torsoX += slam*0.3;
  }
  // bottom punch up from guard
  if (g.bAction==='punch'){
    const pr=g.bT/g.bDur, e=pr<0.5?pr/0.5:1-(pr-0.5)/0.5;
    B.shRx=-1.0-e*0.7; B.elR=-1.6+e*1.5;
  }
  // scramble while a pass / escape / sweep is fought over
  if (g.att){ const w=Math.sin(g.t*28)*0.12; T.torsoZ+=w; B.torsoZ-=w; B.hipLx+=w; T.hipRx+=w; }
  // submissions
  if (g.sub){
    const f=Math.sin(g.t*12)*0.35;
    if (g.sub.attTop){
      Object.assign(T, { shLx:-2.1, shLz:0.8, elL:-2.3, shRx:-2.0, shRz:-0.8, elR:-2.2 }); T.torsoX += 0.25;
      Object.assign(B, { shLx:-2.0+f, elL:-1.0, shRx:-2.4-f, elR:-0.6 });
    } else {   // triangle from guard: legs locked round the head, top pulled down
      Object.assign(B, { hipLx:-1.8, hipLz:0.35, knL:1.3, hipRx:-1.8, hipRz:-0.35, knR:1.3, shLx:-1.9, elL:-1.6, shRx:-1.9, elR:-1.6 });
      T.torsoX = 1.25; T.hy = 0.5; Object.assign(T, { shLx:-0.4+f, elL:-0.4, shRx:-0.6-f, elR:-0.5 });
    }
  }
  if (g.bottom.flinch>0) B.torsoZ += Math.sin(g.t*40)*0.1;
  driveGroundPose(g.bottom, B, dt);
  driveGroundPose(g.top, T, dt);
}

// ---------- HUD ----------
function groundHud(){
  const g=ground, pr=$('prompt'), gu=$('getup'), gf=$('getupf');
  if (!g || g.done){ pr.style.display='none'; gu.style.display='none'; return; }
  const top=g.top.isPlayer;
  let txt;
  if (g.sub) txt = g.sub.att.isPlayer ? 'SINK IT IN — mash <b>A</b> / <b>D</b>' : 'FIGHT THE HANDS — mash <b>A</b> / <b>D</b>';
  else if (top){
    txt = '<b>J</b> punch · <b>E</b> elbow';
    if (G_ADV[g.pos]) txt += ' · <b>W</b> '+(g.pos==='mount'?'take back':g.pos==='side'?'mount':'pass');
    if (G_SUB[g.pos]) txt += ' · <b>Q</b> '+G_SUB[g.pos][0].toLowerCase();
    if (G_GETUP[g.pos]>0) txt += ' · <b>S</b> stand up';
    txt += ' · <b>SPACE</b> hold position';
  } else {
    const parts=[];
    if (G_GETUP[g.pos]>0) parts.push('mash <b>A</b>/<b>D</b> get up');
    if (G_ESC[g.pos]) parts.push('<b>W</b> '+(g.pos==='back'?'turn in':g.pos==='half'?'recover guard':'escape'));
    if (g.pos==='guard'||g.pos==='half') parts.push('<b>Q</b> sweep', '<b>J</b> punch');
    if (g.pos==='guard') parts.push('<b>E</b> triangle');
    parts.push('<b>SPACE</b> defend');
    txt = parts.join(' · ');
  }
  pr.innerHTML = '<div class="gpos">'+GPOS[g.pos]+'<span>'+(top?'YOU ON TOP':'YOU ON BOTTOM')+'</span></div><div class="gkeys">'+txt+'</div>';
  pr.style.display='block';
  if (g.sub){ gu.style.display='block'; gf.style.width=(g.sub.prog*100)+'%'; gf.style.background=g.sub.att.isPlayer?'#44ff88':'#ff3838'; }
  else if (!top && G_GETUP[g.pos]>0){ gu.style.display='block'; gf.style.width=(g.getUp*100)+'%'; gf.style.background='#44ff88'; }
  else gu.style.display='none';
}

// ---------- takedowns from the feet ----------
function startShoot(b){
  if (b.hp<=0 || (b.action!=='idle' && b.action!=='block')) return;
  if (b.stamina<18) return;
  b.stamina-=18; b.action='shoot'; b.actionT=0; b.actionDur=0.62; b.hitDone=false;
}
function checkShoot(a, d){
  if (a.action!=='shoot' || a.hitDone || a.actionT<0.3 || state!=='fight') return;
  a.hitDone=true;
  if (dist2(a,d)>1.8 || d.action==='ko'){ burst(a,'MISSED','#9fdcff',1.2); return; }
  const ds=STRIKES[d.action];
  if (ds && ds.type==='knee' && d.actionT<ds.windup+ds.active+0.1){ burst(a,'KNEE COUNTER!','#ff2b2b',1.6); takeHit(a,d,d.action); return; }
  let sprawl = d.action==='block' || d.action==='dodge';
  if (!d.isPlayer && !sprawl) sprawl = Math.random() < (0.22+d.aiRct*0.35)*(0.4+0.6*d.stamina/d.maxStam);
  if (sprawl){
    d.stamina=Math.max(0,d.stamina-6);
    a.action='hit'; a.actionT=0; a.actionDur=0.45; a.flinch=0.3;
    burst(d,'SPRAWL!','#9fdcff',1.4); playBlock(); return;
  }
  playHit('knee'); shake=Math.max(shake,0.45);
  startGround(a, d, 'guard', false, 'TAKEDOWN!');
}

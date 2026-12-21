'use strict';
const T = THREE;

// ─────────────────────────────────────────────
//  Renderer / scene / camera  (TV-broadcast look)
// ─────────────────────────────────────────────
const canvas = document.getElementById('scene');
const renderer = new T.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
renderer.outputColorSpace = T.SRGBColorSpace;

const scene = new T.Scene();
scene.background = new T.Color(0x060709);
scene.fog = new T.Fog(0x060709, 12, 38);

// long-lens broadcast camera
const camera = new T.PerspectiveCamera(32, 1, 0.1, 200);
camera.position.set(0, 2.4, -8);

function resize(){
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize); resize();

function canvasTex(w, h, draw){
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}

// ─────────────────────────────────────────────
//  Lights — hot overhead rig, everything else falls to black
// ─────────────────────────────────────────────
scene.add(new T.HemisphereLight(0xb8c2d0, 0x9a948c, 0.55));   // canvas bounce from below
const key = new T.DirectionalLight(0xfff6ea, 2.0);
key.position.set(1.5, 16, 2);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.near = 4; key.shadow.camera.far = 30;
key.shadow.camera.left = -8; key.shadow.camera.right = 8;
key.shadow.camera.top = 8; key.shadow.camera.bottom = -8;
key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
scene.add(key);
// ring of arena fills at 45 deg so every side of a fighter catches light, like a real broadcast rig
for (let i = 0; i < 6; i++){ const a = i/6*Math.PI*2, f = new T.DirectionalLight(i%2 ? 0xfff0dd : 0xe6eeff, 0.42);
  f.position.set(Math.cos(a)*10, 9, Math.sin(a)*10); scene.add(f); }
const spot = new T.SpotLight(0xffffff, 3.2, 0, Math.PI/4.2, 0.55, 0);
spot.position.set(0, 15, 0); spot.target.position.set(0, 0, 0);
scene.add(spot); scene.add(spot.target);

// ─────────────────────────────────────────────
//  Octagon cage
// ─────────────────────────────────────────────
const R = 6.2;            // octagon radius
const FENCE_H = 1.95;     // real fence sits about head height
function octVerts(r){
  const v = [];
  for (let i = 0; i < 8; i++){
    const a = Math.PI/8 + i * Math.PI/4;
    v.push(new T.Vector3(Math.cos(a)*r, 0, Math.sin(a)*r));
  }
  return v;
}

// white canvas mat with scuffs, center logo and painted sponsor decals (all made-up brands)
function makeMatTexture(){
  return canvasTex(2048, 2048, (g, W) => {
    g.fillStyle = '#d3d8de'; g.fillRect(0,0,W,W);
    // canvas weave + grime
    for (let i = 0; i < 26000; i++){
      const v = 200 + Math.random()*40|0;
      g.fillStyle = `rgba(${v-12},${v-8},${v},${Math.random()*0.18})`;
      g.fillRect(Math.random()*W, Math.random()*W, 2+Math.random()*3, 2+Math.random()*3);
    }
    for (let i = 0; i < 90; i++){      // scuffs / footwork marks
      g.strokeStyle = `rgba(90,90,95,${0.04+Math.random()*0.07})`;
      g.lineWidth = 6 + Math.random()*22;
      const x = 300 + Math.random()*1450, y = 300 + Math.random()*1450;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x+Math.random()*120-60, y+Math.random()*120-60, x+Math.random()*200-100, y+Math.random()*200-100); g.stroke();
    }
    for (let i = 0; i < 6; i++){       // faint dried blood spots
      g.fillStyle = `rgba(120,20,20,${0.08+Math.random()*0.12})`;
      g.beginPath(); g.ellipse(500+Math.random()*1000, 500+Math.random()*1000, 4+Math.random()*10, 3+Math.random()*8, Math.random()*3, 0, 7); g.fill();
    }
    const C = W/2;
    g.save(); g.translate(C, C);
    // dark painted border band along the fence
    g.strokeStyle = 'rgba(25,28,34,0.92)'; g.lineWidth = 70;
    g.beginPath(); for (let i=0;i<8;i++){ const a=Math.PI/8+i*Math.PI/4, r=C*0.965; i?g.lineTo(Math.cos(a)*r,Math.sin(a)*r):g.moveTo(Math.cos(a)*r,Math.sin(a)*r);} g.closePath(); g.stroke();
    // center logo
    g.fillStyle = 'rgba(25,25,30,0.80)'; g.font = '900 210px "Arial Black", Arial'; g.textAlign='center'; g.textBaseline='middle';
    g.fillText('CF', 0, -40);
    g.fillStyle = 'rgba(200,20,30,0.85)'; g.fillRect(-250, 80, 500, 16);
    g.fillStyle = 'rgba(25,25,30,0.75)'; g.font = '800 60px Arial'; g.fillText('CAGE FURY', 0, 150);
    // sponsor decals round the mat
    const decals = [
      ['#1d4fb8', '#fff', 'SUMMIT ICE'], ['#121418', '#f3c623', 'NORTHSTAR'],
      ['#c8102e', '#fff', 'KINETIC'],      ['#f3c623', '#111', 'IRONCLAD'],
      ['#1d4fb8', '#fff', 'CF+ LIVE'],     ['#121418', '#fff', 'VOLTEX'],
      ['#0f7a3d', '#fff', 'GRIPWELL'],     ['#121418', '#e03', 'REDLINE'],
    ];
    for (let i = 0; i < 8; i++){
      const a = i*Math.PI/4;
      g.save(); g.rotate(a); g.translate(0, -C*0.70);
      const [bg, fg, txt] = decals[i];
      g.fillStyle = bg; g.globalAlpha = 0.9;
      g.beginPath(); g.moveTo(-300, -70); g.lineTo(300, -70); g.lineTo(330, 70); g.lineTo(-330, 70); g.closePath(); g.fill();
      g.globalAlpha = 1; g.fillStyle = fg; g.font = 'italic 900 74px Arial'; g.fillText(txt, 0, 4);
      g.restore();
    }
    g.restore();
  });
}

// black vinyl chain-link (dark diamonds with a faint specular edge)
function makeChainTexture(){
  const t = canvasTex(256, 256, (g) => {
    g.clearRect(0,0,256,256);
    const draw = (style, w) => { g.strokeStyle = style; g.lineWidth = w;
      for (let i=-256;i<512;i+=32){ g.beginPath(); g.moveTo(i,0); g.lineTo(i+256,256); g.stroke();
        g.beginPath(); g.moveTo(i,256); g.lineTo(i+256,0); g.stroke(); } };
    draw('rgba(8,8,10,0.92)', 4.2);
    draw('rgba(120,125,135,0.22)', 1);
  });
  t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}

function makeRailTexture(){
  const t = canvasTex(1024, 64, (g, W, H) => {
    g.fillStyle = '#1846a8'; g.fillRect(0,0,W,H);
    g.fillStyle = '#0b2a6b'; g.fillRect(0,H-8,W,8);
    g.fillStyle = '#fff'; g.font = 'italic 900 40px Arial'; g.textBaseline='middle';
    g.fillText('CAGE FURY  |  FIGHT NIGHT', 40, H/2);
    g.fillText('SUMMIT ICE', 680, H/2);
  });
  return t;
}

function makePadTexture(bg, fg, txt){
  return canvasTex(128, 512, (g, W, H) => {
    g.fillStyle = bg; g.fillRect(0,0,W,H);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0,0,8,H); g.fillRect(W-8,0,8,H);
    g.save(); g.translate(W/2, H/2); g.rotate(Math.PI/2);
    g.fillStyle = fg; g.font = '900 54px "Arial Black", Arial'; g.textAlign='center'; g.textBaseline='middle';
    g.fillText(txt, 0, 4); g.restore();
  });
}

// dim crowd: rows of heads/shoulders, a few lit faces, phone screens
function makeCrowdTexture(){
  const t = canvasTex(2048, 1024, (g, W, H) => {
    g.fillStyle = '#07080a'; g.fillRect(0,0,W,H);
    g.filter = 'blur(2.5px)';                 // shallow depth of field: crowd sits soft behind the action
    for (let row = 0; row < 18; row++){
      const y = H - row*56 - 20;
      for (let x = Math.random()*20; x < W; x += 22 + Math.random()*14){
        const lit = Math.random();
        const b = lit > 0.92 ? 70 + Math.random()*60 : 14 + Math.random()*26;
        const tint = Math.random();
        g.fillStyle = `rgb(${b*(0.9+tint*0.3)|0},${b|0},${b*(0.9+(1-tint)*0.3)|0})`;
        g.beginPath(); g.ellipse(x, y-26, 8, 10, 0, 0, 7); g.fill();          // head
        g.fillRect(x-13, y-16, 26, 30);                                       // shoulders
        if (Math.random() < 0.025){ g.fillStyle = 'rgba(230,240,255,0.9)'; g.fillRect(x-3, y-40, 5, 8); } // phone
      }
    }
  });
  t.wrapS = T.RepeatWrapping; t.repeat.set(6, 1);
  return t;
}

function makeGlowTexture(){
  return canvasTex(128, 128, (g) => {
    const gr = g.createRadialGradient(64,64,0,64,64,64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,248,230,0.85)');
    gr.addColorStop(0.45, 'rgba(255,240,210,0.18)'); gr.addColorStop(1, 'rgba(255,240,210,0)');
    g.fillStyle = gr; g.fillRect(0,0,128,128);
  });
}

function buildCage(){
  const cage = new T.Group();

  // raised platform + mat
  const platform = new T.Mesh(new T.CylinderGeometry(R + 1.3, R + 1.5, 0.9, 8),
    new T.MeshStandardMaterial({ color: 0x0c0d10, roughness: 0.8 }));
  platform.rotation.y = Math.PI/8; platform.position.y = -0.46; cage.add(platform);
  const mat = new T.Mesh(new T.CircleGeometry(R + 0.6, 8),
    new T.MeshStandardMaterial({ map: makeMatTexture(), roughness: 0.92, metalness: 0 }));
  mat.rotation.x = -Math.PI/2; mat.rotation.z = Math.PI/8; mat.position.y = 0.001; mat.receiveShadow = true;
  cage.add(mat);

  const verts = octVerts(R);
  const chainTex = makeChainTexture();
  const railTex = makeRailTexture();
  const padTex = [makePadTexture('#f3c623', '#111', 'NORTHSTAR'), makePadTexture('#111317', '#fff', 'CAGE FURY')];
  const postMat = new T.MeshStandardMaterial({ color: 0x0a0a0b, roughness: 0.55, metalness: 0.3 });
  const railPad = new T.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.45 });
  const skirtMat = new T.MeshStandardMaterial({ color: 0x0d0e11, roughness: 0.7 });
  for (let i = 0; i < 8; i++){
    const a = verts[i], b = verts[(i+1)%8];
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const len = a.distanceTo(b);
    const ang = Math.atan2(b.x - a.x, b.z - a.z) + Math.PI/2;
    // chain-link panel
    const tex = chainTex.clone(); tex.needsUpdate = true; tex.repeat.set(len*1.6, FENCE_H*1.6);
    const panel = new T.Mesh(new T.PlaneGeometry(len, FENCE_H - 0.3),
      new T.MeshStandardMaterial({ map: tex, transparent: true, side: T.DoubleSide, depthWrite: false, roughness: 0.5, metalness: 0.4 }));
    panel.position.set(mid.x, 0.3 + (FENCE_H-0.3)/2, mid.z); panel.rotation.y = ang; cage.add(panel);
    // padded black skirt at the base
    const skirt = new T.Mesh(new T.BoxGeometry(len, 0.3, 0.12), skirtMat);
    skirt.position.set(mid.x, 0.15, mid.z); skirt.rotation.y = ang; skirt.receiveShadow = true; cage.add(skirt);
    // thick padded top rail with a blue sponsor wrap on both faces
    const rail = new T.Mesh(new T.CylinderGeometry(0.11, 0.11, len, 14), railPad);
    rail.rotation.z = Math.PI/2; const rg = new T.Group(); rg.add(rail);
    for (const s of [-1, 1]){
      const wrap = new T.Mesh(new T.PlaneGeometry(len*0.94, 0.15), new T.MeshStandardMaterial({ map: railTex, roughness: 0.5 }));
      wrap.position.z = 0.112*s; if (s < 0) wrap.rotation.y = Math.PI; rg.add(wrap);
    }
    rg.position.set(mid.x, FENCE_H, mid.z); rg.rotation.y = ang; cage.add(rg);
    // post + tall foam pad
    const post = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, FENCE_H + 0.15, 10), postMat);
    post.position.set(a.x, (FENCE_H+0.15)/2, a.z); cage.add(post);
    const pad = new T.Mesh(new T.BoxGeometry(0.30, FENCE_H + 0.1, 0.30),
      new T.MeshStandardMaterial({ map: padTex[i%2], roughness: 0.6 }));
    pad.position.set(a.x*0.985, (FENCE_H+0.1)/2, a.z*0.985);
    pad.rotation.y = Math.atan2(a.x, a.z); cage.add(pad);
  }

  // cageside: dark arena floor, press tables with laptop glow
  const out = new T.Mesh(new T.CircleGeometry(40, 48), new T.MeshStandardMaterial({ color: 0x050506, roughness: 1 }));
  out.rotation.x = -Math.PI/2; out.position.y = -0.9; cage.add(out);
  const tableMat = new T.MeshStandardMaterial({ color: 0x111215, roughness: 0.8 });
  const screenMat = new T.MeshBasicMaterial({ color: 0x6f8fb8 });
  for (let i = 0; i < 16; i++){
    const a = i/16*Math.PI*2 + 0.1;
    const tb = new T.Mesh(new T.BoxGeometry(2.4, 0.08, 0.8), tableMat);
    tb.position.set(Math.cos(a)*9.2, -0.1, Math.sin(a)*9.2); tb.rotation.y = -a + Math.PI/2; cage.add(tb);
    const sc = new T.Mesh(new T.PlaneGeometry(0.34, 0.22), screenMat);
    sc.position.set(Math.cos(a)*9.35, 0.05, Math.sin(a)*9.35); sc.lookAt(0, 0.05, 0); cage.add(sc);
  }

  // raked crowd bowl
  const crowd = new T.Mesh(new T.CylinderGeometry(30, 12, 13, 64, 1, true),
    new T.MeshBasicMaterial({ map: makeCrowdTexture(), side: T.BackSide, fog: true, color: 0xa8adb5 }));
  crowd.position.y = 5.5; cage.add(crowd);

  // lighting truss + glare
  const glow = makeGlowTexture();
  const trussMat = new T.MeshStandardMaterial({ color: 0x15161a, roughness: 0.6, metalness: 0.5 });
  for (let i = 0; i < 8; i++){
    const a = i*Math.PI/4, b = (i+1)*Math.PI/4, r = 8.5;
    const p = new T.Vector3(Math.cos(a)*r, 14, Math.sin(a)*r), q = new T.Vector3(Math.cos(b)*r, 14, Math.sin(b)*r);
    const bar = new T.Mesh(new T.BoxGeometry(p.distanceTo(q), 0.35, 0.35), trussMat);
    bar.position.copy(p).add(q).multiplyScalar(0.5); bar.rotation.y = -Math.atan2(q.z-p.z, q.x-p.x); cage.add(bar);
    for (let k = 0; k < 3; k++){
      const t = (k+0.5)/3;
      const s = new T.Sprite(new T.SpriteMaterial({ map: glow, color: 0xfff2dc, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
      s.position.lerpVectors(p, q, t); s.position.y -= 0.3; s.scale.set(2.2, 2.2, 1); cage.add(s);
    }
  }
  // scattered arena lights in the stands (exit signs, screens, phones)
  const tints = [0xff3030, 0xffffff, 0x5aa0ff, 0xffc060, 0xff3030];
  for (let i = 0; i < 26; i++){
    const a = Math.random()*Math.PI*2, r = 16 + Math.random()*10;
    const s = new T.Sprite(new T.SpriteMaterial({ map: glow, color: tints[i%tints.length], blending: T.AdditiveBlending, depthWrite: false, opacity: 0.35 + Math.random()*0.4 }));
    s.position.set(Math.cos(a)*r, 1 + Math.random()*8, Math.sin(a)*r); const sz = 0.6 + Math.random()*1.4; s.scale.set(sz, sz, 1); cage.add(s);
  }
  // big screens hung over the bowl
  const jumbo = canvasTex(512, 256, (g, W, H) => {
    g.fillStyle = '#0a1020'; g.fillRect(0,0,W,H);
    g.fillStyle = '#c8102e'; g.fillRect(0, H-40, W, 40);
    g.fillStyle = '#fff'; g.font = '900 64px "Arial Black", Arial'; g.textAlign='center'; g.fillText('CAGE FURY', W/2, H/2);
    g.font = '700 24px Arial'; g.fillText('FIGHT NIGHT  |  LIVE', W/2, H-13);
  });
  for (let i = 0; i < 4; i++){
    const a = i*Math.PI/2 + Math.PI/4;
    const j = new T.Mesh(new T.PlaneGeometry(5, 2.5), new T.MeshBasicMaterial({ map: jumbo, color: 0x8a8a8a }));
    j.position.set(Math.cos(a)*19, 9, Math.sin(a)*19); j.lookAt(0, 9, 0); cage.add(j);
  }

  scene.add(cage);
}
buildCage();

// ─────────────────────────────────────────────
//  Fighter rig (muscular, capsule limbs)
// ─────────────────────────────────────────────

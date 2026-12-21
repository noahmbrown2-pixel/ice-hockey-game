// ─────────────────────────────────────────────
//  Fighter rig — realistic shirtless fighter, 4oz gloves, fight shorts.
//  Pivot groups (hips/torso/head/shX/elX/hipX/knX/footX) keep the same
//  positions as before so every pose and animation still lines up.
// ─────────────────────────────────────────────
function makeLimb(radius, length, mat){
  const g = new T.Group();
  const m = new T.Mesh(new T.CapsuleGeometry(radius, length, 8, 16), mat);
  m.position.y = -length/2 - radius*0.2;
  m.castShadow = true;
  g.add(m);
  return g;
}
function blob(r, sx, sy, sz, mat, x, y, z){
  const m = new T.Mesh(new T.SphereGeometry(r, 18, 14), mat);
  m.scale.set(sx, sy, sz); m.position.set(x||0, y||0, z||0); m.castShadow = true;
  return m;
}

// fight-shorts print (made-up designs)
const _shortsTex = {};
function shortsTexture(style, base, trim){
  const id = style + base + trim;
  if (_shortsTex[id]) return _shortsTex[id];
  const hex = n => '#' + n.toString(16).padStart(6, '0');
  const t = canvasTex(512, 512, (g, W, H) => {
    g.fillStyle = hex(base); g.fillRect(0,0,W,H);
    if (style === 'tribal'){
      const cols = ['#e8b423', '#d8262e', '#2a9d4b', '#1f6fd1', '#f2f2f2', '#111'];
      for (let i = 0; i < 160; i++){
        g.fillStyle = cols[i % cols.length];
        const x = Math.random()*W, y = Math.random()*H, s = 14 + Math.random()*40;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x+s, y+s*0.6); g.lineTo(x-s*0.3, y+s); g.closePath(); g.fill();
      }
    } else {
      g.strokeStyle = 'rgba(255,255,255,0.10)'; g.lineWidth = 3;
      for (let y = -20; y < H+20; y += 14){
        g.beginPath(); for (let x = 0; x <= W; x += 8) g.lineTo(x, y + Math.sin(x/38 + y/50)*7); g.stroke();
      }
    }
    g.fillStyle = hex(trim); g.fillRect(0, 0, W, 40);                  // waistband
    g.fillStyle = 'rgba(0,0,0,0.35)';
    for (let x = 6; x < W; x += 14) for (let y = 6; y < 36; y += 12) g.fillRect(x, y, 6, 5);
    g.fillStyle = '#fff'; g.font = '900 34px Arial'; g.fillText('CF', 30, 92);
  });
  _shortsTex[id] = t;
  return t;
}

// subtle skin detail (pores, blotches, sweat highlights) so bodies don't read as plastic
let _skinTex = null;
function skinTexture(){
  if (_skinTex) return _skinTex;
  _skinTex = canvasTex(512, 512, (g, W, H) => {
    g.fillStyle = '#f4f4f4'; g.fillRect(0,0,W,H);
    for (let i = 0; i < 9000; i++){
      const v = 215 + Math.random()*40|0;
      g.fillStyle = `rgba(${v},${v-18},${v-24},0.35)`; g.fillRect(Math.random()*W, Math.random()*H, 2, 2);
    }
    for (let i = 0; i < 40; i++){
      g.fillStyle = `rgba(200,120,110,${Math.random()*0.10})`;
      g.beginPath(); g.arc(Math.random()*W, Math.random()*H, 10+Math.random()*40, 0, 7); g.fill();
    }
  });
  _skinTex.wrapS = _skinTex.wrapT = T.RepeatWrapping; _skinTex.repeat.set(2, 2);
  return _skinTex;
}

function makeFighter(cfg){
  const skin = cfg.skin, hair = cfg.hair;
  const cuff = cfg.cuff ?? cfg.glove;
  const root = new T.Group();          // sits on the mat, forward = +Z
  root.rotation.order = 'YXZ';         // yaw, then tilt: falls and ground positions tilt along the fighter's own axis
  const parts = {};

  const skinMat = new T.MeshPhysicalMaterial({ color: skin, map: skinTexture(), roughness: 0.48, clearcoat: 0.35, clearcoatRoughness: 0.35, sheen: 0.4, sheenColor: new T.Color(0xffd9c0) });
  const shortsMat = new T.MeshStandardMaterial({ map: shortsTexture(cfg.shorts || 'wave', cfg.trunks, cuff), roughness: 0.75 });
  const gloveMat = new T.MeshStandardMaterial({ color: 0x111113, roughness: 0.35, metalness: 0.05 });
  const cuffMat = new T.MeshStandardMaterial({ color: cuff, roughness: 0.4 });
  const tapeMat = new T.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.9 });
  const hairMat = new T.MeshStandardMaterial({ color: hair, roughness: 0.95 });

  // hips — fight shorts
  const hips = new T.Group(); hips.position.y = 0.94; root.add(hips); parts.hips = hips;
  const pelvis = new T.Mesh(new T.LatheGeometry([
      new T.Vector2(0.02, -0.24), new T.Vector2(0.27, -0.21), new T.Vector2(0.31, -0.08),
      new T.Vector2(0.30, 0.10), new T.Vector2(0.285, 0.20), new T.Vector2(0.02, 0.21)], 28), shortsMat);
  pelvis.scale.set(1.22, 1, 0.86); pelvis.castShadow = true; hips.add(pelvis);

  // torso — bare, V-taper, overhead light picks out the muscle shapes
  const torso = new T.Group(); torso.position.y = 0.14; hips.add(torso); parts.torso = torso;
  const prof = [
    new T.Vector2(0.03, -0.02), new T.Vector2(0.28, 0.02), new T.Vector2(0.30, 0.10),
    new T.Vector2(0.285, 0.20), new T.Vector2(0.32, 0.32), new T.Vector2(0.345, 0.44),
    new T.Vector2(0.35, 0.52), new T.Vector2(0.30, 0.59), new T.Vector2(0.18, 0.64), new T.Vector2(0.03, 0.66),
  ];
  const chest = new T.Mesh(new T.LatheGeometry(prof, 36), skinMat);
  chest.scale.set(1.14, 1, 0.74); chest.castShadow = true; chest.receiveShadow = true; torso.add(chest);
  torso.add(blob(0.15, 1.05, 0.7, 0.4, skinMat, -0.13, 0.44, 0.2));   // pecs
  torso.add(blob(0.15, 1.05, 0.7, 0.4, skinMat,  0.13, 0.44, 0.2));
      torso.add(blob(0.2, 1.2, 0.5, 0.7, skinMat, 0, 0.60, -0.03));      // traps

  // neck + head
  const neck = new T.Mesh(new T.CylinderGeometry(0.105, 0.135, 0.2, 14), skinMat);
  neck.position.y = 0.70; neck.castShadow = true; torso.add(neck);
  const head = new T.Group(); head.position.y = 0.82; torso.add(head); parts.head = head;
  head.add(blob(0.135, 0.95, 1.12, 1.05, skinMat, 0, 0.04, 0));           // cranium
  head.add(blob(0.105, 1.0, 0.75, 0.95, skinMat, 0, -0.07, 0.04));       // jaw
  head.add(blob(0.04, 2.6, 0.55, 0.7, skinMat, 0, 0.065, 0.125));        // brow ridge
  const nose = blob(0.03, 0.8, 1.3, 1.0, skinMat, 0, 0.005, 0.15); head.add(nose);
  head.add(blob(0.035, 0.45, 1.0, 0.75, skinMat, -0.13, 0.02, 0));       // ears
  head.add(blob(0.035, 0.45, 1.0, 0.75, skinMat,  0.13, 0.02, 0));
  const eyeMat = new T.MeshStandardMaterial({ color: 0x0c0a09, roughness: 0.2 });
  head.add(blob(0.016, 1.2, 0.7, 0.6, eyeMat, -0.05, 0.035, 0.128));
  head.add(blob(0.016, 1.2, 0.7, 0.6, eyeMat,  0.05, 0.035, 0.128));
  const lipMat = new T.MeshStandardMaterial({ color: new T.Color(skin).multiplyScalar(0.7), roughness: 0.6 });
  head.add(blob(0.03, 1.4, 0.35, 0.5, lipMat, 0, -0.06, 0.13));
  // short buzz cut
  const cap = new T.Mesh(new T.SphereGeometry(0.14, 22, 14, 0, Math.PI*2, 0, Math.PI*0.42), hairMat);
  cap.scale.set(0.95, 1.12, 1.07); cap.position.set(0, 0.045, -0.01); cap.rotation.x = -0.25; head.add(cap);

  // arms
  function arm(side){ // side -1 left, +1 right
    const sh = new T.Group(); sh.position.set(0.44*side, 0.48, 0); torso.add(sh);
    sh.add(blob(0.13, 1.0, 1.05, 1.0, skinMat));                          // delt
    const upper = makeLimb(0.1, 0.28, skinMat); sh.add(upper);
    upper.add(blob(0.1, 0.95, 1.7, 1.0, skinMat, 0, -0.17, 0.025));       // bicep
    upper.add(blob(0.1, 0.95, 1.8, 1.0, skinMat, 0, -0.14, -0.03));       // tricep
    const el = new T.Group(); el.position.y = -0.36; upper.add(el);
    el.add(blob(0.085, 1, 1, 1, skinMat));
    const lower = makeLimb(0.08, 0.26, skinMat); el.add(lower);
    lower.add(blob(0.09, 1.0, 1.8, 1.0, skinMat, 0, -0.07, 0));            // forearm
    // 4oz MMA glove: tape, coloured wrist cuff, black knuckle pad, open fingers
    const tape = new T.Mesh(new T.CylinderGeometry(0.078, 0.082, 0.05, 14), tapeMat); tape.position.y = -0.235; lower.add(tape);
    const cf = new T.Mesh(new T.CylinderGeometry(0.094, 0.094, 0.085, 16), cuffMat); cf.position.y = -0.29; cf.castShadow = true; lower.add(cf);
    const gl = blob(0.088, 1.0, 1.05, 1.15, gloveMat, 0, -0.37, 0.012); lower.add(gl);
    lower.add(blob(0.045, 1.6, 0.6, 1.2, gloveMat, 0, -0.43, 0.03));       // knuckle roll
    return { sh, el };
  }
  const aL = arm(-1), aR = arm(1);
  parts.shL = aL.sh; parts.elL = aL.el; parts.shR = aR.sh; parts.elR = aR.el;

  // legs — shorts to mid-thigh, bare feet
  function leg(side){
    const hip = new T.Group(); hip.position.set(0.2*side, -0.15, 0); hips.add(hip);
    hip.add(blob(0.17, 1, 1, 1, shortsMat));
    const thigh = makeLimb(0.135, 0.34, skinMat); hip.add(thigh);
    thigh.add(blob(0.135, 1.0, 1.8, 1.0, skinMat, 0, -0.22, 0.025));      // quad
    const leg = new T.Mesh(new T.CylinderGeometry(0.175, 0.16, 0.26, 18, 1, true), shortsMat);
    leg.position.y = -0.1; leg.castShadow = true; thigh.add(leg);
    const kn = new T.Group(); kn.position.y = -0.44; thigh.add(kn);
    kn.add(blob(0.095, 1, 1, 1, skinMat));
    const shin = makeLimb(0.085, 0.32, skinMat); kn.add(shin);
    shin.add(blob(0.095, 0.9, 1.9, 0.95, skinMat, 0, -0.13, -0.035));        // calf
    const foot = new T.Group(); foot.position.set(0, -0.42, 0.09); shin.add(foot);
    foot.add(blob(0.1, 0.85, 0.5, 1.6, skinMat, 0, -0.005, 0));
    return { hip, kn, foot };
  }
  const lL = leg(-1), lR = leg(1);
  parts.hipL = lL.hip; parts.knL = lL.kn; parts.hipR = lR.hip; parts.knR = lR.kn;
  parts.footL = lL.foot; parts.footR = lR.foot;

  scene.add(root);
  return { root, parts };
}

// ─────────────────────────────────────────────
//  Strike table  (range now in world units)
// ─────────────────────────────────────────────

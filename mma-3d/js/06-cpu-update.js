function tickCpu(c, dt){
  c.yaw = faceTo(c, player);
  c.aiTimer -= dt;
  const d = dist2(c, player);
  const ps = STRIKES[player.action];
  const incoming = ps && player.actionT < ps.windup+ps.active;
  const heavy = incoming && (ps.crit>=0.2||ps.type==='kick'||ps.type==='knee');
  if (heavy && d<2.4 && Math.random()<c.aiRct*dt*55){
    if (c.dodgeCD<=0 && ps.height!=='low' && Math.random()<0.5) startDodge(c);
    else if (c.action==='idle') startBlock(c);
  } else if (incoming && ps.type==='punch' && d<1.7 && Math.random()<c.aiRct*dt*35){
    if (c.dodgeCD<=0 && Math.random()<0.3) startDodge(c);
  } else if (c.action==='block' && (!incoming||d>2.4)) endAction(c);

  if (c.action==='idle' && c.aiTimer<=0){
    c.aiTimer = 0.28+Math.random()*0.55;
    if (d>4) c.aiState='advance';
    else if (d>2.3) c.aiState = (Math.random()<c.aiAgg)?(Math.random()<0.5?'advance':'pick'):'bob';
    else { if (c.stamina<22) c.aiState='retreat';
      else { const r=Math.random(); c.aiState = r<c.aiAgg*0.62?'strike':r<0.85?'sidestep':'guard'; } }
  }
  // positioning is automatic (maintainPosition keeps the pocket) — AI only decides strikes/guard
  if (c.action==='idle'){
    if (c.aiState==='pick'){ if(d<2.2) startStrike(c, Math.random()<0.6?'jab':'legkick'); }
    else if (c.aiState==='strike' && d<1.7 && Math.random()<0.14) startShoot(c);   // level change for the takedown
    else if (c.aiState==='strike'){
      const r=Math.random(); let pick;
      if (d<1.25) pick = r<0.4?'knee':r<0.7?'uppercut':'elbow';
      else if (d<1.65) pick = r<0.3?'cross':r<0.55?'hook':r<0.8?'bodykick':'uppercut';
      else pick = r<0.35?'legkick':r<0.6?'bodykick':r<0.82?'headkick':'flyingknee';
      startStrike(c, pick);
    } else if (c.aiState==='guard') startBlock(c);
  }
  tickAction(c, dt);
}

function update(dt){
  roundClock -= dt;
  tickPlayer(player, dt);
  tickCpu(cpu, dt);
  maintainPosition(player, cpu, dt);
  maintainPosition(cpu, player, dt);
  separate(player, cpu);
  clampToCage(player); clampToCage(cpu);
  checkHit(player, cpu); checkHit(cpu, player);
  checkShoot(player, cpu); checkShoot(cpu, player);
  if (state==='ground') return;
  if (player.hp<=0||cpu.hp<=0){ state='roundover'; setTimeout(roundEnd,1500); }
  else if (roundClock<=0){ roundClock=0; state='roundover'; setTimeout(roundEnd,800); }
}

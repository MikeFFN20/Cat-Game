export function drawPip(x, y){
  const G = runtime.G, p = G.p;
  const stretch = clamp(Math.abs(p.vy) / 4200, 0, .16);
  const sx = clamp(1 + p.squash - stretch * .6, .7, 1.4), sy = clamp(1 - p.squash + stretch, .65, 1.35);
  const skin = skinById(p.skin || save.skin);
  const { line, fur, patch: ginger, eye } = skin;

  if (skin.ultraRare) {
    ctx.save();
    ctx.strokeStyle = '#ff5fd0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y - 20, 37, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(p.hit ? p.spin : p.vx / MAXVX * .14);
  ctx.scale(sx, sy);
  if (p.fly > 0) for (const k of [-1, 1]) drawButterfly(k * 25, -28, G.time * 22, 1.25);
  if (skin.extra === 'bee') for (const k of [-1, 1]) {
    ctx.fillStyle = 'rgba(220,245,255,.85)'; ctx.strokeStyle = line; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(k * 27, -26 + Math.sin(G.time * 30) * 2, 13, 9, k * -.5, 0, 7); ctx.fill(); ctx.stroke();
  }

  const side = -p.face, wag = Math.sin(G.time * 7) * 4;
  ctx.lineCap = 'round';
  for (const [c, lw] of [[line, 10], [skin.tail || ginger, 6]]) {
    ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(side * 12, -8);
    ctx.quadraticCurveTo(side * 31, -5, side * 27 + wag, -24 - clamp(p.vy / 100, -6, 6)); ctx.stroke();
  }

  ctx.lineJoin = 'round';
  for (const k of [-1, 1]) {
    ctx.fillStyle = skin.ears || (skin.cap || k < 0 ? ginger : skin.patch2 || fur); ctx.strokeStyle = line; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(k * 21, -27); ctx.lineTo(k * 18, -49); ctx.lineTo(k * 4, -38); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff8fbb'; ctx.beginPath(); ctx.moveTo(k * 17, -32); ctx.lineTo(k * 16, -43); ctx.lineTo(k * 9, -37); ctx.closePath(); ctx.fill();
  }

  ctx.fillStyle = fur; ctx.strokeStyle = line; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(0, -21, 23, 19, 0, 0, 7); ctx.fill(); ctx.stroke();
  if (!skin.extra) { ctx.fillStyle = ginger; ctx.beginPath(); ctx.ellipse(-10, -34, 10, 4.5, -.4, 0, 7); ctx.fill(); }
  drawCoat(skin);
  if (skin.patch2) { ctx.fillStyle = skin.patch2; ctx.beginPath(); ctx.ellipse(12, -31, 8, 5, .5, 0, 7); ctx.fill(); }
  if (skin.cap) {
    ctx.beginPath(); ctx.ellipse(0, -21, 22, 18, 0, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = fur; ctx.beginPath(); ctx.moveTo(-8, -20); ctx.lineTo(0, -38); ctx.lineTo(8, -20); ctx.fill();
  }

  const look = p.face * 2.5, ly = clamp(p.vy / 400, -1.5, 1.5);
  const blink = G.time % 3.4 > 3.28;
  for (const k of [-1, 1]) {
    const ex = k * 9 + look;
    if (skin.extra === 'panda') { ctx.fillStyle = ginger; ctx.beginPath(); ctx.ellipse(ex + k, -23, 8.5, 10, k * -.5, 0, 7); ctx.fill(); circle(ex, -24 + ly, 6.2, '#fff'); }
    ctx.strokeStyle = skin.extra === 'panda' && (p.hit || blink || p.fly > 0) ? '#fff' : line; ctx.lineWidth = 2;
    if (p.hit) { ctx.beginPath(); ctx.moveTo(ex - 3, -27); ctx.lineTo(ex + 3, -21); ctx.moveTo(ex + 3, -27); ctx.lineTo(ex - 3, -21); ctx.stroke(); }
    else if (blink || p.fly > 0) { ctx.beginPath(); ctx.arc(ex, -22, 4, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
    else { ctx.fillStyle = eye; ctx.beginPath(); ctx.ellipse(ex, -24 + ly, 4.6, 6, 0, 0, 7); ctx.fill(); circle(ex + 1.6, -26.5 + ly, 1.9, '#fff'); circle(ex - 1.6, -21.5 + ly, .9, '#fff'); }
    circle(k * 15 + look, -15, 3.8, 'rgba(255,95,160,.55)');
    ctx.strokeStyle = line; ctx.lineWidth = 1.3; ctx.beginPath();
    ctx.moveTo(k * 17 + look, -18); ctx.lineTo(k * 32, -21); ctx.moveTo(k * 17 + look, -14); ctx.lineTo(k * 31, -12); ctx.stroke();
  }

  ctx.fillStyle = '#ff5f9e'; ctx.beginPath(); ctx.moveTo(look - 3, -18); ctx.lineTo(look + 3, -18); ctx.lineTo(look, -14.5); ctx.fill();
  ctx.strokeStyle = line; ctx.lineWidth = 1.6; ctx.beginPath();
  if (p.hit) ctx.arc(look, -10, 2.8, 0, 7);
  else { ctx.arc(look - 3, -14, 3, 0, Math.PI * .9); ctx.moveTo(look + 5.85, -13.1); ctx.arc(look + 3, -14, 3, Math.PI * .1, Math.PI); }
  ctx.stroke();

  const tuck = p.vy < 0 ? -2 : 2;
  for (const k of [-1, 1]) { ctx.fillStyle = fur; ctx.strokeStyle = line; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(k * 10, -3 + tuck, 7, 5, 0, 0, 7); ctx.fill(); ctx.stroke(); }
  drawOutfit(skin);
  if (skin.helmet) {
    circle(0, -25, 33, 'rgba(200,230,255,.2)');
    ctx.strokeStyle = '#e8f2ff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, -25, 33, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -25, 27, Math.PI * 1.15, Math.PI * 1.4); ctx.stroke();
  }
  ctx.restore();
  if (p.shield) drawBubble(x, y - 24, 36);
  if (p.shield > 1) drawBubble(x, y - 24, 42);
}

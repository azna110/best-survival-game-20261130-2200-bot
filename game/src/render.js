// Everything the player sees: the island, the light of day and night,
// the creatures, and a HUD drawn in the same art as the world.
import { VIEW_W, VIEW_H, WORLD_W, WORLD_H } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function camera(player) {
    return {
      x: clamp(player.x - VIEW_W / 2, 0, WORLD_W - VIEW_W),
      y: clamp(player.y - VIEW_H / 2, 0, WORLD_H - VIEW_H),
    };
  }

  function drawGround(cam, time, isNight) {
    // Grass, tinted by the hour: gold at noon, blue at night.
    const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    if (isNight) { g.addColorStop(0, '#1d2f45'); g.addColorStop(1, '#16283a'); }
    else { g.addColorStop(0, '#7fae56'); g.addColorStop(1, '#6a9a48'); }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Mown patches and dirt, placed by a fixed hash so they never move.
    for (let i = 0; i < 90; i += 1) {
      const hx = ((i * 137.5) % WORLD_W) - cam.x;
      const hy = ((i * 89.3) % WORLD_H) - cam.y;
      if (hx < -60 || hx > VIEW_W + 60 || hy < -60 || hy > VIEW_H + 60) continue;
      ctx.fillStyle = i % 3 === 0
        ? (isNight ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)')
        : (isNight ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.06)');
      ctx.beginPath();
      ctx.ellipse(hx, hy, 34 + (i % 5) * 9, 20 + (i % 4) * 6, (i % 7) * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPond(world, cam, time, isNight) {
    const p = world.pond;
    const x = p.x - cam.x;
    const y = p.y - cam.y;
    ctx.fillStyle = isNight ? '#1b3a55' : '#4fa8c9';
    ctx.beginPath();
    ctx.ellipse(x, y, p.r, p.r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isNight ? 'rgba(180,220,255,0.25)' : 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, y, p.r - 12, p.r * 0.72 - 10, 0, 0.3 + Math.sin(time) * 0.05, 2.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x, y, p.r - 42, p.r * 0.72 - 34, 0, 2.6, 4.6);
    ctx.stroke();
  }

  function drawTree(t, cam, time) {
    const x = t.x - cam.x;
    const y = t.y - cam.y;
    if (x < -70 || x > VIEW_W + 70 || y < -90 || y > VIEW_H + 70) return;
    const sway = Math.sin(time * 0.9 + t.sway) * 2;
    const s = t.size;
    ctx.fillStyle = '#6b4a2b';
    ctx.fillRect(x - 5 * s, y - 6, 10 * s, 22);
    if (t.pine) {
      ctx.fillStyle = t.hits > 0 ? '#2e6b34' : '#4a5a3a';
      for (let i = 0; i < 3; i += 1) {
        const w = (44 - i * 11) * s;
        const ty = y - 12 - i * 20 * s;
        ctx.beginPath();
        ctx.moveTo(x + sway * (i + 1) * 0.3 - w / 2, ty);
        ctx.lineTo(x + sway * (i + 1) * 0.3, ty - 30 * s);
        ctx.lineTo(x + sway * (i + 1) * 0.3 + w / 2, ty);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      ctx.fillStyle = t.hits > 0 ? '#3f7d3a' : '#5a6b42';
      ctx.beginPath();
      ctx.arc(x + sway, y - 34 * s, 30 * s, 0, Math.PI * 2);
      ctx.arc(x - 20 * s + sway, y - 16 * s, 20 * s, 0, Math.PI * 2);
      ctx.arc(x + 20 * s + sway, y - 16 * s, 20 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    if (t.hits > 0 && t.hits < 3) {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${'✕'.repeat(3 - t.hits)}`, x, y - 62 * s);
    }
  }

  function drawRock(r, cam) {
    const x = r.x - cam.x;
    const y = r.y - cam.y;
    if (x < -60 || x > VIEW_W + 60 || y < -60 || y > VIEW_H + 60) return;
    ctx.fillStyle = ['#8d99a8', '#7d8a99', '#9aa5b1'][r.tone];
    ctx.beginPath();
    ctx.ellipse(x, y, 26 * r.size, 19 * r.size, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.ellipse(x - 7 * r.size, y - 6 * r.size, 10 * r.size, 6 * r.size, 0.2, 0, Math.PI * 2);
    ctx.fill();
    if (r.hits > 0 && r.hits < 3) {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${'✕'.repeat(3 - r.hits)}`, x, y - 26 * r.size);
    }
  }

  function drawBush(b, cam, time) {
    const x = b.x - cam.x;
    const y = b.y - cam.y;
    if (x < -60 || x > VIEW_W + 60 || y < -60 || y > VIEW_H + 60) return;
    ctx.fillStyle = '#2f6b2e';
    ctx.beginPath();
    ctx.arc(x, y - 8, 22 * b.size, 0, Math.PI * 2);
    ctx.arc(x - 14, y, 14 * b.size, 0, Math.PI * 2);
    ctx.arc(x + 14, y, 14 * b.size, 0, Math.PI * 2);
    ctx.fill();
    if (b.berries > 0) {
      for (let i = 0; i < b.berries; i += 1) {
        const a = -0.4 + i * 0.7 + Math.sin(time + i) * 0.05;
        ctx.fillStyle = '#ff5d7e';
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * 13, y - 8 + Math.sin(a) * 10, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawGrassTuft(g, cam, time) {
    const x = g.x - cam.x;
    const y = g.y - cam.y;
    if (x < -30 || x > VIEW_W + 30 || y < -30 || y > VIEW_H + 30) return;
    const sway = Math.sin(time * 1.4 + g.sway) * 3;
    ctx.strokeStyle = '#a8d97e';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = -1; i <= 1; i += 1) {
      ctx.moveTo(x + i * 6, y);
      ctx.quadraticCurveTo(x + i * 6 + sway, y - 10, x + i * 8 + sway * 1.6, y - 16);
    }
    ctx.stroke();
  }

  function drawStructures(world, cam, time) {
    for (const f of world.campfires) {
      const x = f.x - cam.x;
      const y = f.y - cam.y;
      ctx.fillStyle = '#5a5a5a';
      ctx.beginPath();
      ctx.ellipse(x, y + 6, 30, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7a5230';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x - 18, y + 2); ctx.lineTo(x + 18, y + 8);
      ctx.moveTo(x + 18, y + 2); ctx.lineTo(x - 18, y + 8);
      ctx.stroke();
      const fl = 1 + Math.sin(time * 9 + f.x) * 0.18;
      ctx.fillStyle = '#ff9d2e';
      ctx.beginPath();
      ctx.moveTo(x - 12, y);
      ctx.quadraticCurveTo(x - 8, y - 34 * fl, x, y - 44 * fl);
      ctx.quadraticCurveTo(x + 8, y - 34 * fl, x + 12, y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffe08a';
      ctx.beginPath();
      ctx.moveTo(x - 6, y);
      ctx.quadraticCurveTo(x - 3, y - 18 * fl, x, y - 26 * fl);
      ctx.quadraticCurveTo(x + 3, y - 18 * fl, x + 6, y);
      ctx.closePath();
      ctx.fill();
    }
    for (const s of world.shelters) {
      const x = s.x - cam.x;
      const y = s.y - cam.y;
      ctx.fillStyle = '#8a6a42';
      ctx.beginPath();
      ctx.moveTo(x - 42, y + 14);
      ctx.lineTo(x, y - 38);
      ctx.lineTo(x + 42, y + 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5d4426';
      ctx.beginPath();
      ctx.moveTo(x - 14, y + 14);
      ctx.lineTo(x, y - 12);
      ctx.lineTo(x + 14, y + 14);
      ctx.closePath();
      ctx.fill();
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      const label = 'SHELTER — E to sleep';
      const lw = ctx.measureText(label).width + 16;
      ctx.fillStyle = 'rgba(10,16,28,0.65)';
      roundRect(ctx, x - lw / 2, y + 20, lw, 18, 8);
      ctx.fill();
      ctx.fillStyle = '#ffe9b8';
      ctx.fillText(label, x, y + 33);
    }
  }

  function drawPlayer(player, cam, time, isNight) {
    const x = player.x - cam.x;
    const y = player.y - cam.y;
    const bob = player.moving ? Math.sin(time * 11) * 2 : Math.sin(time * 2) * 1;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(x, y + 16, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body: hooded castaway in a teal cloak, axe over the shoulder.
    ctx.fillStyle = player.hurtFlash > 0 ? '#ff6b6b' : '#2e8b8b';
    ctx.beginPath();
    ctx.arc(x, y + bob * 0.4, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath();
    ctx.arc(x, y - 16 + bob * 0.4, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1f6f6f';
    ctx.beginPath();
    ctx.arc(x, y - 19 + bob * 0.4, 11, Math.PI, 0);
    ctx.fill();
    // Eyes look where the player faces.
    const ex = Math.cos(player.facing) * 4;
    const ey = Math.sin(player.facing) * 3;
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(x - 4 + ex, y - 16 + ey + bob * 0.4, 1.8, 0, Math.PI * 2);
    ctx.arc(x + 4 + ex, y - 16 + ey + bob * 0.4, 1.8, 0, Math.PI * 2);
    ctx.fill();
    // Axe swing arc.
    if (player.swing > 0) {
      const prog = 1 - player.swing / 0.38;
      const a0 = player.swingAngle - 1.1 + prog * 2.2;
      ctx.strokeStyle = `rgba(255,255,255,${0.9 * (1 - prog)})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(x, y, 52, a0 - 0.5, a0 + 0.5);
      ctx.stroke();
      const hx = x + Math.cos(a0) * 52;
      const hy = y + Math.sin(a0) * 52;
      ctx.fillStyle = '#d7dee8';
      ctx.beginPath();
      ctx.arc(hx, hy, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    // Torch glow in hand at night.
    if (player.torchLit) {
      ctx.fillStyle = '#ff9d2e';
      ctx.beginPath();
      ctx.arc(x + 20, y - 6, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (isNight) {
      // A small lantern ring so the player is never lost in the dark.
      ctx.strokeStyle = 'rgba(255,220,140,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 26, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawWolf(wolf, cam, time, isNight) {
    const x = wolf.x - cam.x;
    const y = wolf.y - cam.y;
    if (x < -60 || x > VIEW_W + 60 || y < -60 || y > VIEW_H + 60) return;
    const bob = Math.sin(time * 9 + wolf.x * 0.05) * 1.5;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(x, y + 13, 17, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = wolf.flash > 0 ? '#ff8a8a' : '#6b7280';
    ctx.beginPath();
    ctx.ellipse(x, y + bob * 0.3, 20, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    // Head, snout and ears, facing the player is implied by the hunt.
    ctx.beginPath();
    ctx.arc(x + 18, y - 4 + bob * 0.3, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 12, y - 12); ctx.lineTo(x + 16, y - 22); ctx.lineTo(x + 20, y - 11);
    ctx.moveTo(x + 20, y - 12); ctx.lineTo(x + 24, y - 22); ctx.lineTo(x + 27, y - 10);
    ctx.fill();
    ctx.fillStyle = '#4b5563';
    ctx.beginPath();
    ctx.ellipse(x + 26, y - 2 + bob * 0.3, 6, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Tail.
    ctx.strokeStyle = '#6b7280';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x - 19, y - 2);
    ctx.quadraticCurveTo(x - 30, y - 8 + bob, x - 28, y + 4);
    ctx.stroke();
    // Eyes glow at night; the threat reads before the wolf arrives.
    ctx.fillStyle = isNight ? '#ffd23e' : '#ffb020';
    ctx.beginPath();
    ctx.arc(x + 20, y - 7 + bob * 0.3, 2.4, 0, Math.PI * 2);
    ctx.arc(x + 14, y - 7 + bob * 0.3, 2.4, 0, Math.PI * 2);
    ctx.fill();
    if (wolf.hp < 2) {
      ctx.fillStyle = '#ff5d5d';
      ctx.fillRect(x - 14, y - 30, 28 * (wolf.hp / 2), 4);
    }
  }

  function drawParticles(particles, cam) {
    for (const e of particles.embers) {
      ctx.fillStyle = 'rgba(255,150,60,0.85)';
      ctx.beginPath();
      ctx.arc(e.x - cam.x, e.y - cam.y, e.size, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const s of particles.sparks) {
      ctx.globalAlpha = Math.max(0, s.life * 2.4);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x - cam.x, s.y - cam.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    for (const f of particles.floaters) {
      ctx.globalAlpha = Math.min(1, f.life);
      ctx.fillStyle = f.color;
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.lineWidth = 3;
      ctx.strokeText(f.text, f.x - cam.x, f.y - cam.y);
      ctx.fillText(f.text, f.x - cam.x, f.y - cam.y);
    }
    ctx.globalAlpha = 1;
  }

  const nightCanvas = document.createElement('canvas');
  nightCanvas.width = VIEW_W;
  nightCanvas.height = VIEW_H;
  const nightCtx = nightCanvas.getContext('2d');

  function drawNight(world, player, cam, isNight, darkness) {
    if (!isNight || darkness <= 0.02) return;
    nightCtx.clearRect(0, 0, VIEW_W, VIEW_H);
    nightCtx.fillStyle = `rgba(8,12,34,${0.55 * darkness})`;
    nightCtx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Punch holes of warm light around every fire and the player's torch.
    nightCtx.save();
    nightCtx.globalCompositeOperation = 'destination-out';
    const lights = [];
    for (const f of world.campfires) lights.push({ x: f.x - cam.x, y: f.y - cam.y, r: 250 });
    if (player.torchLit) lights.push({ x: player.x - cam.x, y: player.y - cam.y, r: 140 });
    lights.push({ x: player.x - cam.x, y: player.y - cam.y, r: 70 });
    for (const l of lights) {
      const g = nightCtx.createRadialGradient(l.x, l.y, 10, l.x, l.y, l.r);
      g.addColorStop(0, 'rgba(0,0,0,0.95)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      nightCtx.fillStyle = g;
      nightCtx.beginPath();
      nightCtx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
      nightCtx.fill();
    }
    nightCtx.restore();
    ctx.drawImage(nightCanvas, 0, 0);
  }

  function drawSkyDial(day, timeOfDay, isNight) {
    // Top-centre day clock: a sun/moon arc over the horizon line.
    const cx = VIEW_W / 2;
    const cy = 46;
    ctx.fillStyle = 'rgba(10,16,28,0.55)';
    roundRect(ctx, cx - 150, 14, 300, 64, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 120, cy + 12);
    ctx.quadraticCurveTo(cx, cy - 26, cx + 120, cy + 12);
    ctx.stroke();
    const t = timeOfDay / 120;
    const ang = Math.PI * (1 - t);
    const sx = cx + Math.cos(ang) * 120;
    const sy = cy + 12 - Math.sin(ang) * 34;
    if (isNight) {
      ctx.fillStyle = '#f4f1de';
      ctx.beginPath();
      ctx.arc(sx, sy, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(10,16,28,0.8)';
      ctx.beginPath();
      ctx.arc(sx + 5, sy - 3, 9, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      ctx.arc(sx, sy, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(sx + Math.cos(a) * 15, sy + Math.sin(a) * 15);
        ctx.lineTo(sx + Math.cos(a) * 20, sy + Math.sin(a) * 20);
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`DAY ${day}  ·  ${isNight ? 'NIGHT' : 'DAY'}`, cx, 71);
  }

  function drawBars(player) {
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(10,16,28,0.55)';
    roundRect(ctx, 14, 14, 250, 78, 12);
    ctx.fill();
    bar(28, 26, 222, 16, player.hp / 100, '#e5484d', 'HP');
    bar(28, 56, 222, 16, player.hunger / 100, '#f5a524', 'FOOD');
    function bar(x, y, w, h, frac, color, label) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      roundRect(ctx, x, y, w, h, 6);
      ctx.fill();
      ctx.fillStyle = color;
      if (frac > 0.02) {
        roundRect(ctx, x + 2, y + 2, (w - 4) * frac, h - 4, 4);
        ctx.fill();
      }
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText(label, x + 6, y + 12);
      ctx.textAlign = 'right';
      ctx.fillText(`${Math.ceil(frac * 100)}`, x + w - 6, y + 12);
      ctx.textAlign = 'left';
    }
  }

  function drawInventory(player) {
    const items = [
      ['🪵', 'Wood', player.inventory.wood],
      ['🪨', 'Stone', player.inventory.stone],
      ['🫐', 'Berry', player.inventory.berry],
      ['🌿', 'Fiber', player.inventory.fiber],
    ];
    const x0 = VIEW_W - 14 - items.length * 92;
    ctx.fillStyle = 'rgba(10,16,28,0.55)';
    roundRect(ctx, x0 - 8, 14, items.length * 92 + 16, 64, 12);
    ctx.fill();
    items.forEach(([icon, name, count], i) => {
      const x = x0 + i * 92;
      ctx.font = '22px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(icon, x + 40, 42);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(`${count}`, x + 40, 64);
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.font = '10px sans-serif';
      ctx.fillText(name.toUpperCase(), x + 40, 74 - 4);
    });
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '11px sans-serif';
    ctx.fillText('INVENTORY', x0, 12);
  }

  function drawHints(lines) {
    if (lines.length === 0) return;
    ctx.textAlign = 'center';
    lines.forEach((line, i) => {
      const y = VIEW_H - 24 - (lines.length - 1 - i) * 20;
      ctx.font = 'bold 14px sans-serif';
      const w = ctx.measureText(line).width + 20;
      ctx.fillStyle = 'rgba(10,16,28,0.6)';
      roundRect(ctx, VIEW_W / 2 - w / 2, y - 15, w, 20, 8);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillText(line, VIEW_W / 2, y);
    });
  }

  function drawThreatWarnings(wolves, player, cam) {
    // Red edge arrows point at wolves off screen, so danger is seen early.
    let shown = 0;
    for (const w of wolves) {
      const sx = w.x - cam.x;
      const sy = w.y - cam.y;
      const onScreen = sx > -20 && sx < VIEW_W + 20 && sy > -20 && sy < VIEW_H + 20;
      if (onScreen) continue;
      if (shown >= 3) break;
      shown += 1;
      const cx = clamp(sx, 30, VIEW_W - 30);
      const cy = clamp(sy, 60, VIEW_H - 30);
      const ang = Math.atan2(sy - cy, sx - cx);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.fillStyle = '#ff3b30';
      ctx.beginPath();
      ctx.moveTo(14, 0); ctx.lineTo(-8, -9); ctx.lineTo(-8, 9);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    const near = wolves.some((w) => Math.hypot(w.x - player.x, w.y - player.y) < 420);
    if (near) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff5d5d';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('⚠  WOLVES NEAR  ⚠', VIEW_W / 2, 108);
    }
  }

  function drawTitle(bestDays) {
    ctx.fillStyle = '#0e1a24';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // A painted dusk sky behind the title.
    const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, '#2b3a55');
    g.addColorStop(0.55, '#c96f3f');
    g.addColorStop(1, '#1d2f45');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.arc(VIEW_W - 220, 150, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d2f45';
    ctx.beginPath();
    ctx.moveTo(0, VIEW_H);
    ctx.lineTo(0, 560);
    ctx.quadraticCurveTo(320, 470, 640, 560);
    ctx.quadraticCurveTo(960, 650, VIEW_W, 540);
    ctx.lineTo(VIEW_W, VIEW_H);
    ctx.closePath();
    ctx.fill();
    // Campfire on the title hill.
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.moveTo(600, 640);
    ctx.quadraticCurveTo(600, 590, 640, 570);
    ctx.quadraticCurveTo(680, 590, 680, 640);
    ctx.closePath();
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText('EMBERFALL ISLE', VIEW_W / 2, 210);
    ctx.fillStyle = '#ffd9a0';
    ctx.font = '22px sans-serif';
    ctx.fillText('A castaway survival game — gather, build, and outlast the night.', VIEW_W / 2, 252);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('Survive 5 days. Dawn of day 6 is yours.', VIEW_W / 2, 300);
    ctx.font = '17px sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText('WASD / arrows — move      Click / Space — chop, mine & fight', VIEW_W / 2, 360);
    ctx.fillText('F — eat a berry      1 — campfire      2 — shelter      3 — torch      E — sleep in shelter', VIEW_W / 2, 388);
    ctx.fillText('Wolves hunt at night. Firelight keeps them back.', VIEW_W / 2, 416);
    if (bestDays > 0) {
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText(`Best run so far: survived ${bestDays} day${bestDays === 1 ? '' : 's'}`, VIEW_W / 2, 462);
    }
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('—  Press Enter or click to begin  —', VIEW_W / 2, 520);
    ctx.font = '13px sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillText('An original game. No network, no accounts, just you and the island.', VIEW_W / 2, 760);
  }

  function drawEnd(title, lines, accent) {
    ctx.fillStyle = 'rgba(8,12,20,0.82)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = 'bold 52px sans-serif';
    ctx.fillText(title, VIEW_W / 2, 300);
    ctx.fillStyle = '#fff';
    ctx.font = '20px sans-serif';
    lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 350 + i * 32));
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('Press Enter to play again', VIEW_W / 2, 350 + lines.length * 32 + 30);
  }

  return {
    camera,
    render(state) {
      const { world, player, wolves, particles, time, day, timeOfDay, isNight, screen, hints, bestDays } = state;
      ctx.clearRect(0, 0, VIEW_W, VIEW_H);
      if (screen === SCREEN_TITLE) {
        drawTitle(bestDays);
        return;
      }
      const cam = camera(player);
      const darkness = isNight ? 1 : 0;
      drawGround(cam, time, isNight);
      drawPond(world, cam, time, isNight);
      for (const f of world.flowers) {
        const x = f.x - cam.x;
        const y = f.y - cam.y;
        if (x < -10 || x > VIEW_W + 10 || y < -10 || y > VIEW_H + 10) continue;
        ctx.fillStyle = f.hue;
        ctx.beginPath();
        ctx.arc(x, y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      const drawables = [];
      world.trees.forEach((t) => drawables.push({ y: t.y, fn: () => drawTree(t, cam, time) }));
      world.rocks.forEach((r) => drawables.push({ y: r.y, fn: () => drawRock(r, cam) }));
      world.bushes.forEach((b) => drawables.push({ y: b.y, fn: () => drawBush(b, cam, time) }));
      world.grass.forEach((gr) => drawables.push({ y: gr.y, fn: () => drawGrassTuft(gr, cam, time) }));
      drawStructures(world, cam, time);
      wolves.forEach((w) => drawables.push({ y: w.y, fn: () => drawWolf(w, cam, time, isNight) }));
      drawables.push({ y: player.y, fn: () => drawPlayer(player, cam, time, isNight) });
      drawables.sort((a, b) => a.y - b.y);
      drawables.forEach((d) => d.fn());
      drawParticles(particles, cam);
      drawNight(world, player, cam, isNight, darkness);
      if (screen === SCREEN_PLAY) {
        drawBars(player);
        drawSkyDial(day, timeOfDay, isNight);
        drawInventory(player);
        drawThreatWarnings(wolves, player, cam);
        drawHints(hints);
      } else if (screen === SCREEN_OVER) {
        drawBars(player);
        drawSkyDial(day, timeOfDay, isNight);
        drawEnd('THE ISLE CLAIMS YOU', [
          `You survived ${day - 1} day${day - 1 === 1 ? '' : 's'} — gathered ${player.gathered} resources, felled ${player.kills} wolves.`,
          'The embers keep falling. The island waits for your next run.',
        ], '#ff6b6b');
      } else if (screen === SCREEN_WIN) {
        drawBars(player);
        drawSkyDial(day, timeOfDay, isNight);
        drawEnd('YOU SURVIVED EMBERFALL', [
          `Five days and five nights — gathered ${player.gathered} resources, felled ${player.kills} wolves.`,
          'At dawn the rescue sail appears on the horizon. You go home.',
        ], '#ffd23e');
      }
    },
  };
}

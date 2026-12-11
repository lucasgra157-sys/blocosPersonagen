import * as THREE from 'three';
import type { DecalType, FaceExpression, GarmentStyleConfig, TexturePattern } from '../types/studio';
import { BOTTOM_ITEMS, HAIR_ITEMS, SHOE_ITEMS, TOP_ITEMS } from './catalog';

export function makeCanvas(w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx, w, h);
  return c;
}

export function makeTexture(c: HTMLCanvasElement, nearest = false, maxAniso = 4): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  if (nearest) {
    t.magFilter = THREE.NearestFilter;
  }
  t.needsUpdate = true;
  return t;
}

function seededRand(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function adjustHex(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  if (Number.isNaN(num)) return hex;
  const r = Math.max(0, Math.min(255, ((num >> 16) & 0xff) + amount));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 0xff) + amount));
  const b = Math.max(0, Math.min(255, (num & 0xff) + amount));
  return `rgb(${r}, ${g}, ${b})`;
}

function drawStarShape(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 ? r * 0.44 : r;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function drawHeartShape(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, color: string) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(size / 28, size / 28);
  ctx.beginPath();
  ctx.moveTo(0, 14);
  ctx.bezierCurveTo(-22, -2, -16, -22, 0, -9);
  ctx.bezierCurveTo(16, -22, 22, -2, 0, 14);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

export function paintPattern(
  ctx: CanvasRenderingContext2D,
  pattern: TexturePattern,
  primary: string,
  secondary: string,
  w = 256,
  h = 256
) {
  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, w, h);

  // Subtle fabric weave
  const rng = seededRand(42);
  ctx.fillStyle = adjustHex(primary, -20);
  for (let i = 0; i < 110; i++) {
    ctx.globalAlpha = 0.08 + rng() * 0.1;
    ctx.fillRect(Math.floor(rng() * 32) * 8, Math.floor(rng() * 32) * 8, 8, 8);
  }
  ctx.globalAlpha = 1;

  if (pattern === 'stripes') {
    ctx.fillStyle = secondary;
    for (let y = 0; y < h; y += 32) {
      ctx.fillRect(0, y, w, 14);
    }
  } else if (pattern === 'checker') {
    for (let gy = 0; gy < 8; gy++) {
      for (let gx = 0; gx < 8; gx++) {
        if ((gx + gy) % 2 === 0) {
          ctx.fillStyle = secondary;
          ctx.fillRect(gx * (w / 8), gy * (h / 8), w / 8, h / 8);
        }
      }
    }
  } else if (pattern === 'stars') {
    for (let gy = 0; gy < 5; gy++) {
      for (let gx = 0; gx < 5; gx++) {
        const ox = gx * 52 + (gy % 2 ? 26 : 12);
        const oy = gy * 52 + 24;
        drawStarShape(ctx, ox, oy, 13, secondary);
      }
    }
  } else if (pattern === 'hearts') {
    for (let gy = 0; gy < 5; gy++) {
      for (let gx = 0; gx < 5; gx++) {
        const ox = gx * 52 + (gy % 2 ? 26 : 12);
        const oy = gy * 52 + 24;
        drawHeartShape(ctx, ox, oy, 18, secondary);
      }
    }
  } else if (pattern === 'tiedye') {
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, w * 0.72);
    grad.addColorStop(0, '#fde047');
    grad.addColorStop(0.28, primary);
    grad.addColorStop(0.56, secondary);
    grad.addColorStop(0.82, '#a855f7');
    grad.addColorStop(1, '#34d399');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 8;
    for (let r = 24; r < 180; r += 34) {
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (pattern === 'camo') {
    const crng = seededRand(108);
    const colors = [adjustHex(primary, -36), secondary, adjustHex(primary, 24)];
    for (let i = 0; i < 24; i++) {
      ctx.fillStyle = colors[i % colors.length];
      ctx.beginPath();
      ctx.ellipse(crng() * w, crng() * h, 22 + crng() * 28, 14 + crng() * 20, crng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (pattern === 'polka') {
    ctx.fillStyle = secondary;
    for (let gy = 0; gy < 6; gy++) {
      for (let gx = 0; gx < 6; gx++) {
        ctx.beginPath();
        ctx.arc(gx * 46 + (gy % 2 ? 23 : 10), gy * 46 + 18, 10, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (pattern === 'cybergrid') {
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 3;
    for (let i = 0; i <= 8; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 32, 0);
      ctx.lineTo(i * 32, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * 32);
      ctx.lineTo(w, i * 32);
      ctx.stroke();
    }
    ctx.fillStyle = secondary;
    ctx.globalAlpha = 0.22;
    ctx.fillRect(0, 0, w, 18);
    ctx.fillRect(0, h - 18, w, 18);
    ctx.globalAlpha = 1;
  } else if (pattern === 'animal') {
    const arng = seededRand(333);
    for (let i = 0; i < 28; i++) {
      const x = arng() * w;
      const y = arng() * h;
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.arc(x, y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawDecal(ctx: CanvasRenderingContext2D, decal: DecalType, accentColor: string) {
  if (decal === 'none') return;
  if (decal === 'noob') {
    ctx.fillStyle = '#ffcf3f';
    ctx.beginPath();
    ctx.arc(128, 118, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#12143a';
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.fillStyle = '#12143a';
    ctx.beginPath();
    ctx.arc(108, 104, 7, 0, Math.PI * 2);
    ctx.arc(148, 104, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(128, 122, 28, Math.PI * 0.18, Math.PI * 0.82);
    ctx.stroke();
    ctx.fillStyle = '#ffcf3f';
    ctx.font = '900 38px Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NOOB', 128, 218);
  } else if (decal === 'star') {
    drawStarShape(ctx, 128, 126, 56, '#12143a');
    drawStarShape(ctx, 128, 126, 46, accentColor || '#ffcf3f');
  } else if (decal === 'heart') {
    drawHeartShape(ctx, 128, 130, 86, '#12143a');
    drawHeartShape(ctx, 128, 130, 72, '#ff4d94');
  } else if (decal === 'bolt') {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(142, 54);
    ctx.lineTo(88, 136);
    ctx.lineTo(124, 136);
    ctx.lineTo(108, 206);
    ctx.lineTo(170, 118);
    ctx.lineTo(132, 118);
    ctx.closePath();
    ctx.fillStyle = '#fde047';
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#12143a';
    ctx.stroke();
    ctx.restore();
  } else if (decal === 'crown') {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(64, 174);
    ctx.lineTo(64, 96);
    ctx.lineTo(98, 128);
    ctx.lineTo(128, 76);
    ctx.lineTo(158, 128);
    ctx.lineTo(192, 96);
    ctx.lineTo(192, 174);
    ctx.closePath();
    ctx.fillStyle = '#ffcf3f';
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#12143a';
    ctx.stroke();
    ctx.restore();
  } else if (decal === 'robux') {
    ctx.fillStyle = '#ffcf3f';
    ctx.beginPath();
    ctx.arc(128, 128, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#12143a';
    ctx.stroke();
    ctx.fillStyle = '#12143a';
    ctx.font = '900 54px Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('R$', 128, 132);
  }
}

export function buildGarmentCanvas(
  slot: 'top' | 'bottom',
  itemId: string,
  style: GarmentStyleConfig,
  front: boolean
): HTMLCanvasElement {
  return makeCanvas(256, 256, (ctx) => {
    paintPattern(ctx, style.pattern, style.primaryColor, style.secondaryColor, 256, 256);

    if (slot === 'top') {
      // Collar trim
      ctx.fillStyle = style.secondaryColor;
      ctx.fillRect(0, 0, 256, 12);

      if (front) {
        if (itemId === 'topHoodie') {
          ctx.fillStyle = style.secondaryColor;
          ctx.fillRect(104, 18, 8, 66);
          ctx.fillRect(144, 18, 8, 66);
          ctx.beginPath();
          ctx.arc(108, 88, 7, 0, Math.PI * 2);
          ctx.arc(148, 88, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = style.secondaryColor;
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(58, 172);
          ctx.lineTo(86, 212);
          ctx.lineTo(170, 212);
          ctx.lineTo(198, 172);
          ctx.stroke();
        } else if (itemId === 'topDenim' || itemId === 'topVarsity') {
          ctx.fillStyle = style.secondaryColor;
          ctx.fillRect(122, 12, 12, 244);
          ctx.fillStyle = '#ffffff';
          for (let i = 0; i < 5; i++) {
            ctx.beginPath();
            ctx.arc(128, 42 + i * 46, 6, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.strokeStyle = style.secondaryColor;
          ctx.lineWidth = 4;
          ctx.strokeRect(36, 64, 58, 50);
          ctx.strokeRect(162, 64, 58, 50);
        } else if (itemId === 'topTrack') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(124, 12, 8, 244);
          ctx.fillRect(0, 128, 256, 16);
        }
        drawDecal(ctx, style.decal, style.secondaryColor);
      }

      ctx.strokeStyle = adjustHex(style.secondaryColor, -20);
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 8]);
      ctx.strokeRect(10, 10, 236, 236);
      ctx.setLineDash([]);
    } else {
      // Bottom waistband & details
      ctx.fillStyle = adjustHex(style.primaryColor, -28);
      ctx.fillRect(0, 0, 256, 28);
      if (front) {
        if (itemId === 'botShorts') {
          ctx.fillStyle = '#1c1c24';
          ctx.fillRect(0, 0, 256, 36);
          ctx.fillStyle = style.secondaryColor;
          ctx.fillRect(104, 4, 48, 28);
        } else if (itemId === 'botCargo') {
          ctx.fillStyle = adjustHex(style.primaryColor, -18);
          ctx.fillRect(58, 98, 140, 92);
          ctx.strokeStyle = style.secondaryColor;
          ctx.lineWidth = 4;
          ctx.strokeRect(58, 98, 140, 92);
        } else if (itemId === 'botJeans') {
          ctx.strokeStyle = style.secondaryColor;
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(20, 38);
          ctx.quadraticCurveTo(68, 88, 30, 126);
          ctx.moveTo(236, 38);
          ctx.quadraticCurveTo(188, 88, 226, 126);
          ctx.stroke();
        } else if (itemId === 'botSweat' || itemId === 'botJoggers') {
          ctx.strokeStyle = style.secondaryColor;
          ctx.lineWidth = 6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(114, 28);
          ctx.lineTo(106, 78);
          ctx.moveTo(142, 28);
          ctx.lineTo(150, 78);
          ctx.stroke();
        }
      }
      ctx.strokeStyle = style.secondaryColor;
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]);
      ctx.strokeRect(8, 8, 240, 240);
      ctx.setLineDash([]);
    }
  });
}

export function buildSleeveCanvas(style: GarmentStyleConfig): HTMLCanvasElement {
  return makeCanvas(256, 256, (ctx) => {
    paintPattern(ctx, style.pattern, style.primaryColor, style.secondaryColor, 256, 256);
    ctx.fillStyle = style.secondaryColor;
    ctx.fillRect(0, 232, 256, 24);
  });
}

export function buildFaceCanvas(kind: FaceExpression, skinColor: string): HTMLCanvasElement {
  return makeCanvas(256, 256, (ctx) => {
    ctx.fillStyle = skinColor;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#12143a';
    ctx.strokeStyle = '#12143a';
    ctx.lineCap = 'round';
    const eyeY = 104;

    if (kind === 'stars') {
      drawStarShape(ctx, 84, eyeY, 22, '#ffcf3f');
      drawStarShape(ctx, 172, eyeY, 22, '#ffcf3f');
      ctx.fillStyle = '#12143a';
      ctx.beginPath();
      ctx.arc(128, 158, 34, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = '#ff6b81';
      ctx.beginPath();
      ctx.arc(128, 184, 15, Math.PI, 0);
      ctx.fill();
      return;
    }

    if (kind === 'happy') {
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.arc(84, eyeY + 10, 22, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(172, eyeY + 10, 22, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(128, 158, 38, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = '#ff6b81';
      ctx.beginPath();
      ctx.arc(128, 186, 16, Math.PI, 0);
      ctx.fill();
    } else if (kind === 'wink') {
      ctx.beginPath();
      ctx.arc(84, eyeY, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(152, eyeY);
      ctx.lineTo(192, eyeY);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(78, eyeY - 6, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#12143a';
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.arc(128, 142, 44, Math.PI * 0.16, Math.PI * 0.84);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(84, eyeY, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(172, eyeY, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(78, eyeY - 6, 5, 0, Math.PI * 2);
      ctx.arc(166, eyeY - 6, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.arc(128, 142, 46, Math.PI * 0.16, Math.PI * 0.84);
      ctx.stroke();
    }
  });
}

export function drawWardrobeItemIcon(canvas: HTMLCanvasElement, id: string) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, 88, 88);
  ctx.save();
  ctx.scale(88 / 256, 88 / 256);
  ctx.lineJoin = 'round';
  ctx.lineWidth = 11;
  ctx.strokeStyle = '#0e1030';

  const rr = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };

  const topItem = TOP_ITEMS.find((t) => t.id === id);
  const botItem = BOTTOM_ITEMS.find((b) => b.id === id);
  const shoeItem = SHOE_ITEMS.find((s) => s.id === id);
  const hairItem = HAIR_ITEMS.find((h) => h.id === id);

  if (topItem && topItem.defaultStyle) {
    const texCanvas = buildGarmentCanvas('top', id, topItem.defaultStyle, true);
    const pat = ctx.createPattern(texCanvas, 'repeat')!;
    ctx.beginPath();
    ctx.moveTo(56, 62);
    ctx.lineTo(96, 40);
    ctx.quadraticCurveTo(128, 60, 160, 40);
    ctx.lineTo(200, 62);
    ctx.lineTo(232, 112);
    ctx.lineTo(192, 134);
    ctx.lineTo(192, 218);
    ctx.lineTo(64, 218);
    ctx.lineTo(64, 134);
    ctx.lineTo(24, 112);
    ctx.closePath();
    ctx.fillStyle = pat;
    ctx.fill();
    ctx.stroke();
  } else if (botItem && botItem.defaultStyle) {
    const texCanvas = buildGarmentCanvas('bottom', id, botItem.defaultStyle, true);
    const pat = ctx.createPattern(texCanvas, 'repeat')!;
    ctx.beginPath();
    if (botItem.defaultStyle.cut === 'skirt_pleated' || botItem.defaultStyle.cut === 'skirt_tutu') {
      ctx.moveTo(74, 54);
      ctx.lineTo(182, 54);
      ctx.lineTo(212, 186);
      ctx.lineTo(44, 186);
      ctx.closePath();
    } else {
      const end = botItem.defaultStyle.cut === 'shorts' ? 156 : 222;
      ctx.moveTo(66, 42);
      ctx.lineTo(190, 42);
      ctx.lineTo(190, 78);
      ctx.lineTo(180, end);
      ctx.lineTo(142, end);
      ctx.lineTo(128, 128);
      ctx.lineTo(114, end);
      ctx.lineTo(76, end);
      ctx.lineTo(66, 78);
      ctx.closePath();
    }
    ctx.fillStyle = pat;
    ctx.fill();
    ctx.stroke();
  } else if (shoeItem) {
    const col = shoeItem.defaultColor || '#ffffff';
    const acc = shoeItem.defaultAccent || '#ff4757';
    if (id === 'shoeSandal') {
      rr(34, 168, 196, 34, 16);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 14;
      ctx.strokeStyle = acc;
      ctx.beginPath();
      ctx.moveTo(60, 168);
      ctx.lineTo(128, 118);
      ctx.lineTo(196, 168);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(36, 158);
      ctx.quadraticCurveTo(36, 108, 84, 108);
      ctx.lineTo(150, 108);
      ctx.quadraticCurveTo(172, 108, 188, 134);
      ctx.lineTo(220, 156);
      ctx.quadraticCurveTo(230, 164, 230, 180);
      ctx.lineTo(230, 196);
      ctx.lineTo(36, 196);
      ctx.closePath();
      ctx.fillStyle = col;
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = acc;
      rr(30, 196, 206, 26, 10);
      ctx.fill();
      ctx.stroke();
      if (id === 'shoeRoller') {
        ctx.fillStyle = acc;
        [64, 112, 158, 202].forEach((wx) => {
          ctx.beginPath();
          ctx.arc(wx, 232, 15, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
      }
    }
  } else if (hairItem) {
    ctx.fillStyle = '#f5cd30';
    rr(88, 110, 80, 84, 16);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = hairItem.defaultColor || '#171923';
    if (id === 'hairSpiky') {
      ctx.beginPath();
      ctx.moveTo(76, 122);
      ctx.lineTo(64, 58);
      ctx.lineTo(96, 92);
      ctx.lineTo(110, 42);
      ctx.lineTo(128, 88);
      ctx.lineTo(148, 40);
      ctx.lineTo(162, 92);
      ctx.lineTo(192, 56);
      ctx.lineTo(180, 122);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (id === 'hairSpaceBuns') {
      ctx.beginPath();
      ctx.arc(72, 74, 34, 0, Math.PI * 2);
      ctx.arc(184, 74, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      rr(80, 84, 96, 38, 14);
      ctx.fill();
      ctx.stroke();
    } else if (id === 'hairCurly') {
      [
        [84, 86, 30],
        [128, 70, 34],
        [172, 86, 30],
        [72, 120, 26],
        [184, 120, 26],
      ].forEach(([cx, cy, r]) => {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
    } else {
      rr(70, 62, 116, 52, 20);
      ctx.fill();
      ctx.stroke();
      rr(62, 92, 30, 122, 12);
      ctx.fill();
      ctx.stroke();
      rr(164, 92, 30, 122, 12);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

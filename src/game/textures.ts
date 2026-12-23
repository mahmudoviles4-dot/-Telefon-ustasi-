import * as THREE from 'three';

function applyTextureQuality(tex: THREE.CanvasTexture, anisotropy = 8, isColor = true) {
  tex.anisotropy = anisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createWalnutDeskTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#3a2a1e');
  grad.addColorStop(0.5, '#423022');
  grad.addColorStop(1, '#312318');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Organic wood grain planks
  for (let p = 0; p < 6; p++) {
    const py = (p / 6) * h;
    ctx.fillStyle = `rgba(${10 + (p % 3) * 8}, ${6 + (p % 2) * 5}, 4, 0.2)`;
    ctx.fillRect(0, py, w, h / 6);
    ctx.fillStyle = 'rgba(10, 6, 3, 0.45)';
    ctx.fillRect(0, py, w, 2);
  }

  for (let i = 0; i < 420; i++) {
    const y = Math.random() * h;
    const thickness = 0.7 + Math.random() * 2.2;
    const dark = Math.random() > 0.35;
    ctx.strokeStyle = dark
      ? `rgba(22, 14, 9, ${0.08 + Math.random() * 0.16})`
      : `rgba(110, 78, 52, ${0.05 + Math.random() * 0.12})`;
    ctx.lineWidth = thickness;
    ctx.beginPath();
    ctx.moveTo(0, y);
    const wave = (Math.random() - 0.5) * 14;
    ctx.bezierCurveTo(w * 0.33, y + wave, w * 0.66, y - wave, w, y + (Math.random() - 0.5) * 6);
    ctx.stroke();
  }

  const bump = document.createElement('canvas');
  bump.width = 512;
  bump.height = 256;
  const bctx = bump.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 240; i++) {
    const y = Math.random() * 256;
    bctx.strokeStyle = Math.random() > 0.5 ? 'rgba(200,200,200,0.2)' : 'rgba(40,40,40,0.22)';
    bctx.lineWidth = 1;
    bctx.beginPath();
    bctx.moveTo(0, y);
    bctx.lineTo(512, y + (Math.random() - 0.5) * 4);
    bctx.stroke();
  }

  const map = applyTextureQuality(new THREE.CanvasTexture(canvas), maxAniso, true);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const bumpMap = applyTextureQuality(new THREE.CanvasTexture(bump), maxAniso, false);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  return { map, bumpMap };
}

export function createEsdMatTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 680;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Matte anti-static blue-slate silicone
  ctx.fillStyle = '#1b3f57';
  ctx.fillRect(0, 0, w, h);

  // Micro speckle for rubber grain
  for (let i = 0; i < 9000; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Outer recessed border groove
  ctx.strokeStyle = '#0e2534';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, w - 28, h - 28);
  ctx.strokeStyle = 'rgba(120, 195, 230, 0.22)';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, w - 48, h - 48);

  // Top numbered magnetic screw trays
  const trayCols = 8;
  const trayStartX = 46;
  const trayW = 68;
  const trayH = 54;
  const trayGap = 10;
  ctx.font = '600 13px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  for (let i = 0; i < trayCols; i++) {
    const x = trayStartX + i * (trayW + trayGap);
    ctx.fillStyle = '#143144';
    ctx.fillRect(x, 42, trayW, trayH);
    ctx.strokeStyle = 'rgba(130, 200, 235, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, 42, trayW, trayH);
    ctx.fillStyle = 'rgba(190, 228, 245, 0.72)';
    ctx.fillText(`S${i + 1}`, x + trayW / 2, 62);
  }

  // Parts parking bay (right side)
  ctx.fillStyle = '#143144';
  ctx.fillRect(w - 300, 42, 256, 200);
  ctx.strokeStyle = 'rgba(130, 200, 235, 0.32)';
  ctx.strokeRect(w - 300, 42, 256, 200);
  ctx.fillStyle = 'rgba(180, 220, 240, 0.5)';
  ctx.font = '600 12px "IBM Plex Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('EKRAN VA QISMLAR', w - 286, 66);

  // Center ESD grid lines
  ctx.strokeStyle = 'rgba(120, 195, 235, 0.1)';
  ctx.lineWidth = 1;
  for (let gx = 48; gx < w - 320; gx += 32) {
    ctx.beginPath();
    ctx.moveTo(gx, 128);
    ctx.lineTo(gx, h - 88);
    ctx.stroke();
  }
  for (let gy = 128; gy < h - 80; gy += 32) {
    ctx.beginPath();
    ctx.moveTo(48, gy);
    ctx.lineTo(w - 320, gy);
    ctx.stroke();
  }

  // Center subtle crosshairs for phone alignment
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([8, 6]);
  ctx.strokeRect(210, 165, 290, 390);
  ctx.setLineDash([]);

  // Bottom millimeter ruler scale
  const rulerY = h - 62;
  ctx.strokeStyle = 'rgba(210, 238, 252, 0.55)';
  ctx.fillStyle = 'rgba(210, 238, 252, 0.65)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(48, rulerY);
  ctx.lineTo(w - 48, rulerY);
  ctx.stroke();
  ctx.font = '500 11px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  for (let mm = 0; mm <= 300; mm += 5) {
    const rx = 48 + (mm / 300) * (w - 96);
    const tickH = mm % 50 === 0 ? 18 : mm % 10 === 0 ? 12 : 7;
    ctx.beginPath();
    ctx.moveTo(rx, rulerY);
    ctx.lineTo(rx, rulerY - tickH);
    ctx.stroke();
    if (mm % 50 === 0) {
      ctx.fillText(`${mm}`, rx, rulerY + 18);
    }
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(180, 220, 240, 0.45)';
  ctx.fillText('ESD SAFE · 500°C SILICONE', w - 48, h - 28);

  return applyTextureQuality(new THREE.CanvasTexture(canvas), maxAniso, true);
}

export function createPegboardTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#20262f';
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal brushed steel lines
  for (let y = 0; y < h; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.015)' : 'rgba(0,0,0,0.04)';
    ctx.fillRect(0, y, w, 1);
  }

  // Peg holes
  const spacing = 32;
  for (let y = spacing / 2; y < h; y += spacing) {
    for (let x = spacing / 2; x < w; x += spacing) {
      ctx.fillStyle = '#0c0f14';
      ctx.beginPath();
      ctx.arc(x, y, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, y, 4.8, 0.2, Math.PI * 0.9);
      ctx.stroke();
    }
  }

  const tex = applyTextureQuality(new THREE.CanvasTexture(canvas), maxAniso, true);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  return tex;
}

export function createMotherboardTexture(maxAniso: number, darkVariant = false): THREE.CanvasTexture {
  const w = 512;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = darkVariant ? '#111a18' : '#0f3f2f';
  ctx.fillRect(0, 0, w, h);

  // Copper trace buses
  ctx.strokeStyle = darkVariant ? 'rgba(42, 82, 70, 0.65)' : 'rgba(38, 128, 86, 0.68)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 65; i++) {
    const x1 = 24 + Math.random() * (w - 48);
    const y1 = 40 + Math.random() * (h - 80);
    const len = 40 + Math.random() * 140;
    const horiz = Math.random() > 0.45;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    if (horiz) {
      ctx.lineTo(x1 + len, y1);
      ctx.lineTo(x1 + len + 18, y1 + 18);
    } else {
      ctx.lineTo(x1, y1 + len);
      ctx.lineTo(x1 + 16, y1 + len + 16);
    }
    ctx.stroke();
  }

  // Gold test vias
  for (let i = 0; i < 240; i++) {
    const x = 18 + Math.random() * (w - 36);
    const y = 18 + Math.random() * (h - 36);
    ctx.fillStyle = '#c9a148';
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#182420';
    ctx.beginPath();
    ctx.arc(x, y, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Silkscreen reference markings
  ctx.fillStyle = 'rgba(235, 244, 240, 0.72)';
  ctx.font = '600 13px "IBM Plex Mono", monospace';
  ctx.fillText('RPRS-MAIN REV 4.2', 24, 42);
  ctx.fillText('J_BAT', 320, 480);
  ctx.fillText('J_DISP', 62, 610);
  ctx.fillText('U4200 CHG_IC', 220, 740);
  ctx.fillText('C2810 VDD_MAIN', 72, 340);

  // SMD capacitors & resistors
  for (let i = 0; i < 160; i++) {
    const x = 22 + Math.random() * (w - 44);
    const y = 60 + Math.random() * (h - 120);
    const isCap = Math.random() > 0.42;
    ctx.fillStyle = isCap ? '#966c3a' : '#25282c';
    ctx.fillRect(x, y, 10, 5);
    ctx.fillStyle = '#d4d8dc';
    ctx.fillRect(x, y, 2, 5);
    ctx.fillRect(x + 8, y, 2, 5);
  }

  // Ground gold edge pads
  ctx.fillStyle = '#c9a24b';
  for (let y = 80; y < h - 80; y += 36) {
    ctx.fillRect(4, y, 10, 18);
    ctx.fillRect(w - 14, y, 10, 18);
  }

  return applyTextureQuality(new THREE.CanvasTexture(canvas), maxAniso, true);
}

export function createBatteryTexture(
  maxAniso: number,
  brand: string,
  mah: number,
  swollen: boolean
): THREE.CanvasTexture {
  const w = 512;
  const h = 768;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = swollen ? '#2a2626' : '#1b1d22';
  ctx.fillRect(0, 0, w, h);

  // Foil sheen
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, 'rgba(255,255,255,0.08)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.0)');
  g.addColorStop(1, 'rgba(255,255,255,0.06)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, w - 40, h - 40);

  ctx.fillStyle = '#e5e9f0';
  ctx.font = '700 32px "Outfit", sans-serif';
  ctx.fillText(brand.toUpperCase(), 48, 98);
  ctx.fillStyle = '#9aa4b2';
  ctx.font = '500 20px "IBM Plex Mono", monospace';
  ctx.fillText('Li-ion Polymer Battery', 48, 134);
  ctx.fillText(`Nominal Voltage: 3.88V`, 48, 186);
  ctx.fillText(`Capacity: ${mah} mAh`, 48, 222);
  ctx.fillText(`Energy: ${(mah * 0.00388).toFixed(2)} Wh`, 48, 258);

  if (swollen) {
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(44, 300, w - 88, 72);
    ctx.fillStyle = '#181411';
    ctx.font = '700 24px "IBM Plex Mono", monospace';
    ctx.fillText('⚠ BATAREYA SHISHGAN', 62, 344);
  }

  // Safety icon row
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 3;
  ctx.strokeRect(48, 560, 68, 68);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 28px "IBM Plex Mono", monospace';
  ctx.fillText('CE', 62, 604);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 15px "IBM Plex Mono", monospace';
  ctx.fillText('DO NOT PUNCTURE · DO NOT DISASSEMBLE', 48, 672);
  ctx.fillText('MAX CHARGE VOLTAGE: 4.45V', 48, 700);

  return applyTextureQuality(new THREE.CanvasTexture(canvas), maxAniso, true);
}

export function drawPhoneScreenCanvas(
  canvas: HTMLCanvasElement,
  options: {
    brand: string;
    modelName: string;
    mode: 'off' | 'boot' | 'home' | 'bootloop' | 'black' | 'touch_glitch';
    cracked: boolean;
    notch: 'island' | 'punch' | 'bezel' | 'fold';
    batteryPct?: number;
  }
) {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Base bezel
  ctx.fillStyle = '#07090d';
  ctx.fillRect(0, 0, w, h);

  const bezelTop = options.notch === 'bezel' ? 76 : 16;
  const bezelBottom = options.notch === 'bezel' ? 84 : 16;
  const sx = 14;
  const sy = bezelTop;
  const sw = w - 28;
  const sh = h - bezelTop - bezelBottom;

  if (options.mode === 'off' || options.mode === 'black') {
    const offGrad = ctx.createLinearGradient(0, 0, w, h);
    offGrad.addColorStop(0, '#10141c');
    offGrad.addColorStop(0.5, '#07090d');
    offGrad.addColorStop(1, '#121822');
    ctx.fillStyle = offGrad;
    ctx.fillRect(sx, sy, sw, sh);
  } else if (options.mode === 'boot' || options.mode === 'bootloop') {
    ctx.fillStyle = '#05070a';
    ctx.fillRect(sx, sy, sw, sh);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 44px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(options.brand.toUpperCase(), w / 2, h / 2);
    ctx.fillStyle = options.mode === 'bootloop' ? '#ef4444' : '#38bdf8';
    ctx.font = '500 18px "IBM Plex Mono", monospace';
    ctx.fillText(
      options.mode === 'bootloop' ? 'QAYTA YONMOQDA...' : 'TIZIM YUKLANMOQDA',
      w / 2,
      h / 2 + 44
    );
    ctx.fillRect(w / 2 - 70, h / 2 + 72, 140, 5);
    ctx.textAlign = 'left';
  } else {
    // Rich dark glass wallpaper
    const wall = ctx.createLinearGradient(sx, sy, sx + sw, sy + sh);
    wall.addColorStop(0, '#0f2940');
    wall.addColorStop(0.45, '#194964');
    wall.addColorStop(1, '#0b1622');
    ctx.fillStyle = wall;
    ctx.fillRect(sx, sy, sw, sh);

    // Subtle organic horizon arc
    ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
    ctx.beginPath();
    ctx.arc(w * 0.72, h * 0.34, 150, 0, Math.PI * 2);
    ctx.fill();

    // Status bar
    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 20px "IBM Plex Mono", monospace';
    ctx.fillText('09:41', sx + 22, sy + 42);
    ctx.textAlign = 'right';
    ctx.fillText(`${options.batteryPct ?? 84}%`, sx + sw - 22, sy + 42);
    ctx.textAlign = 'left';

    // Lockscreen / Home clock
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 108px "Outfit", sans-serif';
    ctx.fillText('09:41', w / 2, sy + 215);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
    ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(options.modelName, w / 2, sy + 258);
    ctx.textAlign = 'left';

    // Minimal app icons grid
    const iconColors = ['#3b82f6', '#10b981', '#f59e0b', '#6366f1', '#ec4899', '#14b8a6', '#64748b', '#0ea5e9'];
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 4; c++) {
        const ix = sx + 48 + c * 102;
        const iy = sy + 430 + r * 110;
        ctx.fillStyle = iconColors[(r * 4 + c) % iconColors.length];
        ctx.beginPath();
        ctx.roundRect(ix, iy, 72, 72, 16);
        ctx.fill();
      }
    }

    // Touch glitch artifact lines
    if (options.mode === 'touch_glitch') {
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(52, 211, 153, 0.55)' : 'rgba(244, 63, 94, 0.55)';
        ctx.fillRect(sx, sy + 240 + i * 82, sw, 6 + (i % 3) * 4);
      }
      ctx.fillStyle = 'rgba(10, 12, 16, 0.72)';
      ctx.fillRect(sx + 24, sy + sh - 170, sw - 48, 56);
      ctx.fillStyle = '#fca5a5';
      ctx.textAlign = 'center';
      ctx.font = '600 18px "IBM Plex Mono", monospace';
      ctx.fillText('SENSOR XATO ZONASI', w / 2, sy + sh - 135);
      ctx.textAlign = 'left';
    }

    // Bottom dock bar
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.roundRect(sx + 32, sy + sh - 92, sw - 64, 66, 20);
    ctx.fill();
  }

  // Camera cutout / notch
  ctx.fillStyle = '#030406';
  if (options.notch === 'island') {
    ctx.beginPath();
    ctx.roundRect(w / 2 - 64, sy + 18, 128, 32, 16);
    ctx.fill();
  } else if (options.notch === 'punch') {
    ctx.beginPath();
    ctx.arc(w / 2, sy + 26, 12, 0, Math.PI * 2);
    ctx.fill();
  } else if (options.notch === 'fold') {
    ctx.beginPath();
    ctx.arc(w * 0.75, sy + 26, 11, 0, Math.PI * 2);
    ctx.fill();
    // Subtle fold crease line down middle
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w / 2, sy);
    ctx.lineTo(w / 2, sy + sh);
    ctx.stroke();
  }

  // Realistic spiderweb glass crack overlay
  if (options.cracked) {
    const cx = w * 0.68;
    const cy = h * 0.36;
    ctx.save();
    // Impact white core
    const rad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 90);
    rad.addColorStop(0, 'rgba(255,255,255,0.88)');
    rad.addColorStop(0.2, 'rgba(220,235,245,0.35)');
    rad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rad;
    ctx.beginPath();
    ctx.arc(cx, cy, 90, 0, Math.PI * 2);
    ctx.fill();

    // Jagged radial fractures
    const rays = 14;
    for (let i = 0; i < rays; i++) {
      const ang = (i / rays) * Math.PI * 2 + (Math.sin(i * 4.3) * 0.16);
      ctx.strokeStyle = 'rgba(235, 245, 255, 0.85)';
      ctx.lineWidth = i % 3 === 0 ? 2.8 : 1.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      let r = 0;
      for (let s = 0; s < 6; s++) {
        r += 48 + (s % 2) * 32;
        const jx = cx + Math.cos(ang + Math.sin(s * 2.1 + i) * 0.08) * r;
        const jy = cy + Math.sin(ang + Math.cos(s * 1.9 + i) * 0.08) * r;
        ctx.lineTo(jx, jy);
      }
      ctx.stroke();
    }

    // Concentric fracture rings
    [45, 95, 165].forEach((radius, idx) => {
      ctx.strokeStyle = `rgba(225, 238, 250, ${0.62 - idx * 0.14})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let a = 0; a <= Math.PI * 2 + 0.3; a += 0.35) {
        const rr = radius + Math.sin(a * 5 + idx) * 14;
        const px = cx + Math.cos(a) * rr;
        const py = cy + Math.sin(a) * rr;
        if (a === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    });

    // Green OLED fracture line artifact if powered
    if (options.mode === 'home') {
      ctx.strokeStyle = 'rgba(34, 211, 136, 0.78)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, sy);
      ctx.lineTo(cx, sy + sh);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawMultimeterLcd(
  canvas: HTMLCanvasElement,
  valueText: string,
  unitText: string,
  label: string,
  status: 'normal' | 'fault' | 'short' = 'normal'
) {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = status === 'short' ? '#7b8a6b' : '#8ea07b';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(20, 26, 18, 0.25)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  ctx.fillStyle = '#182015';
  ctx.font = '600 18px "IBM Plex Mono", monospace';
  ctx.fillText(label.slice(0, 14), 14, 28);

  ctx.textAlign = 'right';
  ctx.fillText(status.toUpperCase(), w - 14, 28);
  ctx.font = '700 62px "IBM Plex Mono", monospace';
  ctx.fillText(valueText, w - 64, 96);
  ctx.font = '700 24px "IBM Plex Mono", monospace';
  ctx.fillText(unitText, w - 14, 94);
  ctx.textAlign = 'left';
}

export function drawPcMonitorCanvas(
  canvas: HTMLCanvasElement,
  customerName: string,
  phoneName: string,
  orderId: string,
  cash: number,
  jobs: number
) {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = '#11161e';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#1a2330';
  ctx.fillRect(0, 0, w, 46);
  ctx.fillStyle = '#f59e0b';
  ctx.font = '700 18px "IBM Plex Mono", monospace';
  ctx.fillText('USTAXONA BUYURTMALARI', 20, 29);

  ctx.fillStyle = '#cbd5e1';
  ctx.textAlign = 'right';
  ctx.fillText(`$${cash}  |  ${jobs} TAYYOR`, w - 20, 29);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#64748b';
  ctx.font = '500 14px "IBM Plex Mono", monospace';
  ctx.fillText(`BUYURTMA ${orderId}`, 22, 82);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 28px "Outfit", sans-serif';
  ctx.fillText(phoneName, 22, 118);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`Mijoz: ${customerName}`, 22, 150);

  ctx.strokeStyle = 'rgba(148,163,184,0.22)';
  ctx.beginPath();
  ctx.moveTo(22, 174);
  ctx.lineTo(w - 22, 174);
  ctx.stroke();

  const steps = ['1. Diagnostika', '2. Qismlarga ajratish', '3. Tuzatish / Payka', '4. Test va topshirish'];
  ctx.fillStyle = '#38bdf8';
  ctx.font = '600 15px "IBM Plex Mono", monospace';
  steps.forEach((s, i) => ctx.fillText(s, 22, 206 + i * 28));
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 12, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0,0,0,0.58)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function drawBackGlassCanvas(
  canvas: HTMLCanvasElement,
  opts: {
    baseColor: string;
    brand: string;
    modelName: string;
    cracked: boolean;
    isLaptop?: boolean;
  }
) {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Subtle metallic/glass vertical gradient for realism
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, opts.baseColor);
  grad.addColorStop(0.5, '#000000');
  grad.addColorStop(1, opts.baseColor);
  ctx.fillStyle = opts.baseColor;
  ctx.fillRect(0, 0, w, h);

  ctx.globalAlpha = 0.16;
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = 1;

  // Fine frosted micro-grain or brushed aluminum streaks
  if (opts.isLaptop) {
    for (let y = 0; y < h; y += 2) {
      ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.035)';
      ctx.fillRect(0, y, w, 1);
    }
    // Air vent slots near top hinge edge
    ctx.fillStyle = '#0c1016';
    for (let vx = w * 0.18; vx < w * 0.82; vx += 18) {
      ctx.fillRect(vx, 34, 10, 42);
    }
    // Rubber feet decals in corners
    ctx.fillStyle = '#111317';
    [
      [44, 44],
      [w - 86, 44],
      [44, h - 86],
      [w - 86, h - 86],
    ].forEach(([fx, fy]) => {
      ctx.beginPath();
      ctx.roundRect(fx, fy, 42, 42, 21);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 2;
      ctx.stroke();
    });
    // Etched spec text at bottom center
    ctx.fillStyle = 'rgba(220,230,245,0.42)';
    ctx.font = '600 18px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${opts.brand.toUpperCase()} · ${opts.modelName}`, w / 2, h - 108);
    ctx.font = '500 13px "IBM Plex Mono", monospace';
    ctx.fillText('CE · FCC · 14.8V Li-Polymer · Model A2918', w / 2, h - 82);
  } else {
    for (let i = 0; i < 4500; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.04)';
      ctx.fillRect(x, y, 2, 2);
    }

    // Subtle glass sheen diagonal highlight
    const sheen = ctx.createLinearGradient(0, 0, w, h * 0.65);
    sheen.addColorStop(0, 'rgba(255,255,255,0.16)');
    sheen.addColorStop(0.42, 'rgba(255,255,255,0.03)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, w, h);

    // Subtle MagSafe / wireless charging silhouette for flagship glass backs
    if (opts.brand === 'Apple') {
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(w / 2, h * 0.5, w * 0.24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(w / 2, h * 0.77);
      ctx.lineTo(w / 2, h * 0.82);
      ctx.stroke();
    }

    // Minimal clean rear brand mark
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.textAlign = 'center';
    if (opts.brand === 'Apple') {
      ctx.beginPath();
      ctx.arc(w / 2, h * 0.5, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = opts.baseColor;
      ctx.beginPath();
      ctx.arc(w / 2 + 24, h * 0.49, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.24)';
      ctx.beginPath();
      ctx.ellipse(w / 2 + 6, h * 0.445, 7, 13, 0.55, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.font = '700 32px "Outfit", sans-serif';
      ctx.fillText(opts.brand.toUpperCase(), w / 2, h * 0.78);
    }

    // Fine regulatory text at lower edge
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.font = '500 12px "IBM Plex Mono", monospace';
    ctx.fillText(opts.modelName, w / 2, h - 42);
  }

  // Dramatic realistic spiderweb shatter cracks (phone glass OR dented laptop cover)
  if (opts.cracked) {
    const cx = w * (opts.isLaptop ? 0.58 : 0.46);
    const cy = h * (opts.isLaptop ? 0.52 : 0.58);

    // Impact crushed core
    const crush = ctx.createRadialGradient(cx, cy, 4, cx, cy, opts.isLaptop ? 65 : 88);
    crush.addColorStop(0, 'rgba(255,255,255,0.68)');
    crush.addColorStop(0.28, 'rgba(180,210,235,0.25)');
    crush.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = crush;
    ctx.beginPath();
    ctx.arc(cx, cy, opts.isLaptop ? 75 : 105, 0, Math.PI * 2);
    ctx.fill();

    // Jagged dark-underlay + white-glint fracture rays
    const rayCount = opts.isLaptop ? 9 : 18;
    for (let i = 0; i < rayCount; i++) {
      const ang = (i / rayCount) * Math.PI * 2 + Math.sin(i * 3.1) * 0.14;
      let px = cx;
      let py = cy;
      ctx.beginPath();
      ctx.moveTo(px, py);
      const segs = opts.isLaptop ? 5 : 9;
      for (let s = 1; s <= segs; s++) {
        const dist = s * (opts.isLaptop ? 48 : 66);
        const jitter = (Math.sin(i * 7.2 + s * 4.5) * 26);
        px = cx + Math.cos(ang) * dist + Math.sin(ang) * jitter;
        py = cy + Math.sin(ang) * dist - Math.cos(ang) * jitter;
        ctx.lineTo(px, py);
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.58)';
      ctx.lineWidth = i % 3 === 0 ? 4.2 : 2.6;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(240,248,255,0.92)';
      ctx.lineWidth = i % 3 === 0 ? 1.8 : 1.1;
      ctx.stroke();
    }

    // Concentric glass spiderweb rings
    if (!opts.isLaptop) {
      [54, 118, 195, 280].forEach((rad, ri) => {
        ctx.beginPath();
        for (let i = 0; i <= 20; i++) {
          const a = (i / 20) * Math.PI * 2;
          const rr = rad + Math.sin(i * 5 + ri) * 14;
          const rx = cx + Math.cos(a) * rr;
          const ry = cy + Math.sin(a) * rr;
          if (i === 0) ctx.moveTo(rx, ry);
          else ctx.lineTo(rx, ry);
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.68)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      });

      // Tiny exposed dark backing triangles near impact
      ctx.fillStyle = 'rgba(15,20,28,0.65)';
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy - 4);
      ctx.lineTo(cx + 22, cy - 18);
      ctx.lineTo(cx + 12, cy + 16);
      ctx.closePath();
      ctx.fill();
    }
  }
}

export function createWirelessCoilTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Dark anodized inner back midplate
  ctx.fillStyle = '#14181f';
  ctx.fillRect(0, 0, size, size);

  // Subtle thermal graphite pad texture
  ctx.fillStyle = '#1b2029';
  ctx.fillRect(48, 36, size - 96, size - 72);

  // MagSafe outer white-silver magnet ring segments
  const cx = size / 2;
  const cy = size / 2 + 12;
  ctx.strokeStyle = '#d1d5db';
  ctx.lineWidth = 16;
  ctx.setLineDash([28, 12]);
  ctx.beginPath();
  ctx.arc(cx, cy, 148, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Bottom alignment magnet bar
  ctx.fillStyle = '#d1d5db';
  ctx.fillRect(cx - 10, cy + 168, 20, 48);

  // Copper wireless Qi charging coil spiral
  for (let r = 56; r <= 122; r += 6) {
    ctx.strokeStyle = r % 12 === 0 ? '#c47b43' : '#9c5a2c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Coil FPC ribbon strip connecting toward motherboard
  ctx.fillStyle = '#c47b43';
  ctx.fillRect(cx - 135, cy - 16, 80, 22);
  ctx.fillStyle = '#20242c';
  ctx.fillRect(cx - 138, cy - 22, 18, 34);

  return applyTextureQuality(new THREE.CanvasTexture(canvas), maxAniso, true);
}

export function createLaptopKeyboardTexture(maxAniso: number, brand: string): THREE.CanvasTexture {
  const w = 1024;
  const h = 680;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const isSilver = brand === 'Dell';
  ctx.fillStyle = isSilver ? '#1e2228' : '#252b36';
  ctx.fillRect(0, 0, w, h);

  // Speaker grille perforations left & right of keyboard
  ctx.fillStyle = 'rgba(0,0,0,0.52)';
  for (const gx of [36, w - 98]) {
    for (let y = 76; y < 370; y += 11) {
      for (let x = gx; x < gx + 62; x += 9) {
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Recessed keyboard well
  const kbX = 114;
  const kbY = 58;
  const kbW = w - 228;
  const kbH = 328;
  ctx.fillStyle = '#11141a';
  ctx.beginPath();
  ctx.roundRect(kbX, kbY, kbW, kbH, 12);
  ctx.fill();

  const rows = [
    ['Esc', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12', '⏻'],
    ['~', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', '⌫'],
    ['⇥', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '[', ']', '\\'],
    ['⇪', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';', "'", '↵'],
    ['⇧', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', '/', '⇧'],
  ];

  const rowH = 50;
  const gap = 8;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  rows.forEach((row, r) => {
    const y = kbY + 12 + r * (rowH + gap);
    const totalW = kbW - 24;
    const kw = (totalW - (row.length - 1) * gap) / row.length;
    row.forEach((label, c) => {
      const x = kbX + 12 + c * (kw + gap);
      // Key backlight halo
      ctx.fillStyle = 'rgba(210, 232, 255, 0.08)';
      ctx.beginPath();
      ctx.roundRect(x - 1, y - 1, kw + 2, rowH + 2, 6);
      ctx.fill();

      // Keycap surface
      ctx.fillStyle = '#1b1f27';
      ctx.beginPath();
      ctx.roundRect(x, y, kw, rowH, 5);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = 'rgba(235, 242, 252, 0.85)';
      ctx.font = r === 0 ? '600 12px "IBM Plex Mono", monospace' : '600 15px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(label, x + kw / 2, y + rowH / 2);
    });
  });

  // Spacebar row
  const spY = kbY + 12 + 5 * (rowH + gap);
  const spaceW = kbW * 0.44;
  const spaceX = kbX + (kbW - spaceW) / 2;
  ctx.fillStyle = '#1b1f27';
  ctx.beginPath();
  ctx.roundRect(spaceX, spY, spaceW, 42, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.stroke();

  // Left & right modifier keys
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = '#1b1f27';
    ctx.beginPath();
    ctx.roundRect(kbX + 12 + i * 68, spY, 60, 42, 5);
    ctx.fill();
  }
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = '#1b1f27';
    ctx.beginPath();
    ctx.roundRect(kbX + kbW - 12 - (i + 1) * 68 + 8, spY, 60, 42, 5);
    ctx.fill();
  }

  // Iconic red TrackPoint dot for Lenovo ThinkPad!
  if (brand === 'Lenovo') {
    ctx.fillStyle = '#e11d48';
    ctx.beginPath();
    ctx.arc(kbX + kbW * 0.48, kbY + 196, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fda4af';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Large precision glass Force Touch trackpad
  const tpW = 356;
  const tpH = 216;
  const tpX = (w - tpW) / 2;
  const tpY = 420;
  ctx.fillStyle = isSilver ? '#2a303a' : '#1b2029';
  ctx.beginPath();
  ctx.roundRect(tpX, tpY, tpW, tpH, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(180, 200, 225, 0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();

  return applyTextureQuality(new THREE.CanvasTexture(canvas), maxAniso, true);
}

export function drawLaptopScreenCanvas(
  canvas: HTMLCanvasElement,
  opts: {
    brand: string;
    modelName: string;
    mode: 'off' | 'boot' | 'home' | 'bootloop' | 'black' | 'touch_glitch';
    cracked: boolean;
    batteryPct?: number;
  }
) {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;

  ctx.fillStyle = '#07090d';
  ctx.fillRect(0, 0, w, h);

  if (opts.mode === 'off' || opts.mode === 'black') {
    const sheen = ctx.createLinearGradient(0, 0, w, h);
    sheen.addColorStop(0, 'rgba(255,255,255,0.06)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
    sheen.addColorStop(1, 'rgba(120,160,220,0.05)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, w, h);
  } else if (opts.mode === 'boot' || opts.mode === 'bootloop') {
    ctx.fillStyle = '#090b10';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 42px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(opts.brand.toUpperCase(), w / 2, h / 2 - 20);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(w / 2 - 140, h / 2 + 24, 280, 10);
    ctx.fillStyle = opts.mode === 'bootloop' ? '#ef4444' : '#f8fafc';
    ctx.fillRect(w / 2 - 140, h / 2 + 24, opts.mode === 'bootloop' ? 92 : 210, 10);
    if (opts.mode === 'bootloop') {
      ctx.fillStyle = '#fca5a5';
      ctx.font = '600 18px "IBM Plex Mono", monospace';
      ctx.fillText('QAYTA YONISH XATOSI (BOOT LOOP)', w / 2, h / 2 + 76);
    }
  } else {
    // Rich modern desktop wallpaper
    const bg = ctx.createLinearGradient(0, 0, w, h);
    if (opts.brand === 'Apple') {
      bg.addColorStop(0, '#0c2340');
      bg.addColorStop(0.5, '#1d4f78');
      bg.addColorStop(1, '#3b1e54');
    } else {
      bg.addColorStop(0, '#0a1f3a');
      bg.addColorStop(0.55, '#164e63');
      bg.addColorStop(1, '#0f172a');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle glowing curves
    const glow = ctx.createRadialGradient(w * 0.7, h * 0.35, 20, w * 0.7, h * 0.35, 340);
    glow.addColorStop(0, 'rgba(56, 189, 248, 0.35)');
    glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Top menu bar
    ctx.fillStyle = 'rgba(12, 16, 24, 0.65)';
    ctx.fillRect(0, 0, w, 34);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 15px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${opts.brand}  ·  ${opts.modelName}`, 20, 22);
    ctx.textAlign = 'right';
    ctx.font = '500 14px "IBM Plex Mono", monospace';
    ctx.fillText(`Wi-Fi   ${opts.batteryPct ?? 72}%   14:20`, w - 20, 22);

    // Diagnostic window on screen
    ctx.fillStyle = 'rgba(16, 22, 32, 0.88)';
    ctx.beginPath();
    ctx.roundRect(w / 2 - 230, h / 2 - 115, 460, 230, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f59e0b';
    ctx.font = '700 18px "IBM Plex Mono", monospace';
    ctx.fillText('TIZIM DIAGNOSTIKASI', w / 2 - 198, h / 2 - 70);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '500 16px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`Model: ${opts.modelName}`, w / 2 - 198, h / 2 - 30);
    ctx.fillText(`Batareya: ${opts.batteryPct ?? 72}%`, w / 2 - 198, h / 2 + 4);
    ctx.fillText('Displey: Faol · Ventilyator: Normal', w / 2 - 198, h / 2 + 38);
    ctx.fillStyle = '#34d399';
    ctx.fillText('● Uskuna ishga tayyor', w / 2 - 198, h / 2 + 78);

    // Bottom Dock / Taskbar
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.beginPath();
    ctx.roundRect(w / 2 - 190, h - 66, 380, 48, 14);
    ctx.fill();
    const icons = ['#38bdf8', '#f59e0b', '#10b981', '#8b5cf6', '#f43f5e', '#e2e8f0'];
    icons.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.roundRect(w / 2 - 166 + i * 60, h - 56, 36, 28, 8);
      ctx.fill();
    });
  }

  // Cracked LCD fracture lines
  if (opts.cracked) {
    const cx = w * 0.62;
    const cy = h * 0.44;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * 420, cy + Math.sin(a) * 280);
      ctx.strokeStyle = 'rgba(255,255,255,0.88)';
      ctx.lineWidth = i % 3 === 0 ? 3 : 1.5;
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(180,20,255,0.22)';
    ctx.fillRect(cx + 40, 0, 12, h);
    ctx.fillStyle = 'rgba(0,255,200,0.22)';
    ctx.fillRect(cx + 68, 0, 6, h);
  }
}


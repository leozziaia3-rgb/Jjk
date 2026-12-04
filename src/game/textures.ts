import * as THREE from 'three';

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createToonGradientMap(steps = 4): THREE.DataTexture {
  const data = new Uint8Array(steps * 4);
  for (let i = 0; i < steps; i++) {
    const shade = Math.round(95 + (160 * i) / (steps - 1));
    data[i * 4] = shade;
    data[i * 4 + 1] = shade;
    data[i * 4 + 2] = shade;
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, steps, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

export function createRoadTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 512;
  const [canvas, ctx] = makeCanvas(w, h);
  const [bumpCanvas, bCtx] = makeCanvas(w, h);

  // Warm sun-baked asphalt base
  ctx.fillStyle = '#3b373a';
  ctx.fillRect(0, 0, w, h);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  // Sandy shoulder borders (left/right 9% of road)
  const shoulder = 44;
  ctx.fillStyle = '#d98a4e';
  ctx.fillRect(0, 0, shoulder, h);
  ctx.fillRect(w - shoulder, 0, shoulder, h);

  // Subtle shoulder transition grit
  ctx.fillStyle = '#6c5a52';
  ctx.fillRect(shoulder - 6, 0, 12, h);
  ctx.fillRect(w - shoulder - 6, 0, 12, h);

  // Tire wear tracks & longitudinal skid marks on the 3 lanes
  const laneCenters = [122, 256, 390];
  for (const cx of laneCenters) {
    ctx.fillStyle = 'rgba(20, 16, 18, 0.34)';
    ctx.fillRect(cx - 30, 0, 16, h);
    ctx.fillRect(cx + 14, 0, 16, h);

    // Subtle dusty lightened tire polish & skid streaks
    ctx.fillStyle = 'rgba(225, 198, 165, 0.1)';
    ctx.fillRect(cx - 18, 0, 6, h);
    ctx.fillRect(cx + 12, 0, 6, h);
  }

  // Tar-sealed asphalt cracks & weathered wear patches
  ctx.strokeStyle = 'rgba(18, 12, 14, 0.65)';
  bCtx.strokeStyle = 'rgba(25, 25, 25, 0.75)';
  for (let c = 0; c < 14; c++) {
    let cx = shoulder + 20 + Math.random() * (w - shoulder * 2 - 40);
    let cy = Math.random() * h;
    ctx.lineWidth = 1.5 + Math.random() * 1.5;
    bCtx.lineWidth = 2.5;
    ctx.beginPath();
    bCtx.beginPath();
    ctx.moveTo(cx, cy);
    bCtx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (Math.random() - 0.5) * 34;
      cy += 12 + Math.random() * 22;
      ctx.lineTo(cx, cy);
      bCtx.lineTo(cx, cy);
    }
    ctx.stroke();
    bCtx.stroke();
  }

  // Asphalt aggregate & sand-blown grit
  for (let i = 0; i < 4800; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const sz = 1 + Math.random() * 2.5;
    const bright = Math.random() > 0.5;
    ctx.fillStyle = bright ? 'rgba(255,240,210,0.11)' : 'rgba(15,10,12,0.22)';
    ctx.fillRect(x, y, sz, sz);

    bCtx.fillStyle = bright ? 'rgba(220,220,220,0.4)' : 'rgba(35,35,35,0.4)';
    bCtx.fillRect(x, y, sz, sz);
  }

  // Crisp white outer road lines
  ctx.fillStyle = '#f8f3e4';
  ctx.fillRect(shoulder + 10, 0, 10, h);
  ctx.fillRect(w - shoulder - 20, 0, 10, h);

  // Dashed yellow lane dividers separating the 3 lanes
  const div1 = 189;
  const div2 = 323;
  ctx.fillStyle = '#ffc928';
  for (let y = 16; y < h; y += 128) {
    ctx.fillRect(div1 - 5, y, 10, 74);
    ctx.fillRect(div2 - 5, y, 10, 74);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.ClampToEdgeWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAniso;

  return { map, bumpMap };
}

export function createDesertSandTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  const [bumpCanvas, bCtx] = makeCanvas(size, size);

  ctx.fillStyle = '#e58e49';
  ctx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Wind-carved desert ripples
  for (let y = 0; y < size; y += 24) {
    ctx.strokeStyle = 'rgba(255, 200, 130, 0.25)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= size; x += 32) {
      ctx.lineTo(x, y + Math.sin((x / size) * Math.PI * 2 + y * 0.05) * 6);
    }
    ctx.stroke();

    bCtx.strokeStyle = 'rgba(210, 210, 210, 0.28)';
    bCtx.lineWidth = 6;
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    for (let x = 0; x <= size; x += 32) {
      bCtx.lineTo(x, y + Math.sin((x / size) * Math.PI * 2 + y * 0.05) * 6);
    }
    bCtx.stroke();
  }

  // Dry desert earth cracks (mud/clay fissures)
  ctx.strokeStyle = 'rgba(116, 44, 16, 0.45)';
  bCtx.strokeStyle = 'rgba(28, 28, 28, 0.6)';
  for (let i = 0; i < 28; i++) {
    let cx = Math.random() * size;
    let cy = Math.random() * size;
    ctx.lineWidth = 2.0;
    bCtx.lineWidth = 3.0;
    ctx.beginPath();
    bCtx.beginPath();
    ctx.moveTo(cx, cy);
    bCtx.moveTo(cx, cy);
    for (let seg = 0; seg < 4; seg++) {
      cx += (Math.random() - 0.5) * 44;
      cy += (Math.random() - 0.5) * 44;
      ctx.lineTo(cx, cy);
      bCtx.lineTo(cx, cy);
    }
    ctx.stroke();
    bCtx.stroke();
  }

  // Small desert pebbles & stones with tiny cartoon shadows
  for (let i = 0; i < 110; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const rx = 2.5 + Math.random() * 4.5;
    const ry = 2 + Math.random() * 3.5;

    ctx.fillStyle = 'rgba(72, 26, 12, 0.38)';
    ctx.beginPath();
    ctx.ellipse(x + 1.5, y + 1.5, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = Math.random() > 0.5 ? '#b35c32' : '#d2844c';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    bCtx.fillStyle = 'rgba(245, 245, 245, 0.5)';
    bCtx.beginPath();
    bCtx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Warm sand pebbles & terracotta flecks
  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 1 + Math.random() * 2.5;
    ctx.fillStyle =
      Math.random() > 0.45
        ? 'rgba(182, 78, 34, 0.22)'
        : 'rgba(255, 224, 168, 0.22)';
    ctx.fillRect(x, y, r, r);

    bCtx.fillStyle =
      Math.random() > 0.5 ? 'rgba(230,230,230,0.3)' : 'rgba(50,50,50,0.3)';
    bCtx.fillRect(x, y, r, r);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(14, 14);
  map.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(14, 14);

  return { map, bumpMap };
}

export function createMesaRockTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  const [bumpCanvas, bCtx] = makeCanvas(size, size);

  const bands = [
    '#c64427',
    '#d95b2b',
    '#b5381f',
    '#e37a3b',
    '#a3301c',
    '#ce5128',
    '#df8c4b',
    '#b83b21',
  ];

  const bandH = size / bands.length;
  bands.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(0, i * bandH, size, bandH + 2);

    const lum = 90 + (i % 3) * 40;
    bCtx.fillStyle = `rgb(${lum},${lum},${lum})`;
    bCtx.fillRect(0, i * bandH, size, bandH + 2);
  });

  // Vertical rock fissures & cartoon texture grit
  for (let i = 0; i < 65; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const h = 16 + Math.random() * 48;
    ctx.fillStyle = 'rgba(60, 14, 8, 0.22)';
    ctx.fillRect(x, y, 2, h);
    bCtx.fillStyle = 'rgba(20, 20, 20, 0.45)';
    bCtx.fillRect(x, y, 2, h);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap };
}

export function createTntTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);

  // Rich pine crate wood planks with warm grain
  ctx.fillStyle = '#c8823c';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 42; i++) {
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(126, 72, 25, 0.25)' : 'rgba(245, 200, 140, 0.2)';
    ctx.lineWidth = 2 + (i % 3);
    const y = (i * size) / 42;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(size * 0.33, y + ((i % 5) - 2) * 3, size * 0.66, y - ((i % 4) - 2) * 3, size, y);
    ctx.stroke();
  }

  // Plank grooves
  ctx.fillStyle = '#6c3812';
  for (let y = 0; y < size; y += 64) {
    ctx.fillRect(0, y, size, 5);
  }

  // Crate border frame + iron nail heads
  ctx.strokeStyle = '#5c2d0c';
  ctx.lineWidth = 20;
  ctx.strokeRect(10, 10, size - 20, size - 20);

  const nailPts = [22, size - 22];
  for (const nx of nailPts) {
    for (const ny of [22, 64, 192, size - 22]) {
      ctx.fillStyle = '#292524';
      ctx.beginPath();
      ctx.arc(nx, ny, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a8a29e';
      ctx.beginPath();
      ctx.arc(nx - 1, ny - 1, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Bright red central TNT band with hazard trim
  ctx.fillStyle = '#e0231b';
  ctx.fillRect(16, 76, size - 32, 104);
  ctx.fillStyle = '#ffd426';
  ctx.fillRect(16, 76, size - 32, 10);
  ctx.fillRect(16, 170, size - 32, 10);
  ctx.strokeStyle = '#1d120c';
  ctx.lineWidth = 6;
  ctx.strokeRect(16, 76, size - 32, 104);

  // Bold TNT stencil typography
  ctx.fillStyle = '#fff5d6';
  ctx.font = '900 72px Impact, Arial Black, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#1d120c';
  ctx.strokeText('TNT', size / 2, size / 2 + 5);
  ctx.fillText('TNT', size / 2, size / 2 + 5);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createAcmeLabelTexture(
  text: string,
  bgColor: string,
  textColor: string,
  maxAniso: number,
): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const [canvas, ctx] = makeCanvas(w, h);

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#ffc928';
  ctx.fillRect(0, 0, w, 14);
  ctx.fillRect(0, h - 14, w, 14);

  ctx.strokeStyle = '#1d120c';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, w - 6, h - 6);

  ctx.fillStyle = textColor;
  ctx.font = '900 62px Impact, Arial Black, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = '#1d120c';
  ctx.lineWidth = 7;
  ctx.strokeText(text, w / 2, h / 2 + 3);
  ctx.fillText(text, w / 2, h / 2 + 3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createTunnelSignTexture(
  mode: 'duck' | 'jump',
  maxAniso: number,
): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const [canvas, ctx] = makeCanvas(w, h);

  // Bright cartoon hazard yellow & black chevron sign
  ctx.fillStyle = '#ffd229';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#1d120c';
  for (let x = -32; x < w + 32; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 22, 0);
    ctx.lineTo(x + 6, 22);
    ctx.lineTo(x - 16, 22);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(x, h);
    ctx.lineTo(x + 22, h);
    ctx.lineTo(x + 38, h - 22);
    ctx.lineTo(x + 16, h - 22);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = '#1d120c';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  const label = mode === 'duck' ? '↓ AGÁCHATE ↓' : '↑ ¡SALTA! ↑';
  ctx.fillStyle = '#1d120c';
  ctx.font = '900 34px Impact, Arial Black, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, w / 2, h / 2 + 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = makeCanvas(size, size);
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.48,
  );
  grad.addColorStop(0, 'rgba(20, 10, 6, 0.72)');
  grad.addColorStop(0.65, 'rgba(20, 10, 6, 0.35)');
  grad.addColorStop(1, 'rgba(20, 10, 6, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWarningRingTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  const c = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Outer crimson ring
  ctx.strokeStyle = '#ff2a1f';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(c, c, 106, 0, Math.PI * 2);
  ctx.stroke();

  // Inner golden warning ring
  ctx.strokeStyle = '#ffd426';
  ctx.lineWidth = 12;
  ctx.setLineDash([24, 16]);
  ctx.beginPath();
  ctx.arc(c, c, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Center fill
  ctx.fillStyle = 'rgba(255, 42, 31, 0.28)';
  ctx.beginPath();
  ctx.arc(c, c, 100, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPaintedFakeTunnelMuralTexture(
  maxAniso: number,
): THREE.CanvasTexture {
  const w = 256;
  const h = 320;
  const [canvas, ctx] = makeCanvas(w, h);

  // Sandstone rock wall frame
  ctx.fillStyle = '#c84b28';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#e07a3b';
  ctx.fillRect(0, 48, w, 34);
  ctx.fillRect(0, 145, w, 28);
  ctx.fillRect(0, 235, w, 32);

  // Painted false sky & canyon silhouette inside the arch
  ctx.save();
  ctx.beginPath();
  ctx.arc(w / 2, 130, 88, Math.PI, 0, false);
  ctx.lineTo(w / 2 + 88, h);
  ctx.lineTo(w / 2 - 88, h);
  ctx.closePath();
  ctx.clip();

  // Deep painted desert sky & canyon perspective illusion inside tunnel arch
  const skyGrad = ctx.createLinearGradient(0, 42, 0, 196);
  skyGrad.addColorStop(0, '#0c0814');
  skyGrad.addColorStop(0.55, '#1e1b4b');
  skyGrad.addColorStop(1, '#3b2d54');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, 200);

  // Faux painted distant canyon silhouettes inside the illusion
  ctx.fillStyle = '#4c1d18';
  ctx.beginPath();
  ctx.moveTo(w / 2 - 88, 195);
  ctx.lineTo(w / 2 - 58, 132);
  ctx.lineTo(w / 2 - 22, 148);
  ctx.lineTo(w / 2 - 12, 195);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(w / 2 + 12, 195);
  ctx.lineTo(w / 2 + 34, 124);
  ctx.lineTo(w / 2 + 72, 142);
  ctx.lineTo(w / 2 + 88, 195);
  ctx.closePath();
  ctx.fill();

  // Painted sandy ground & receding road vanishing into fake horizon
  ctx.fillStyle = '#9a5228';
  ctx.fillRect(0, 192, w, h - 192);

  ctx.fillStyle = '#4a4548';
  ctx.beginPath();
  ctx.moveTo(w / 2 - 12, 192);
  ctx.lineTo(w / 2 + 12, 192);
  ctx.lineTo(w / 2 + 86, h);
  ctx.lineTo(w / 2 - 86, h);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#ffc928';
  ctx.lineWidth = 5;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.moveTo(w / 2, 196);
  ctx.lineTo(w / 2, h);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Wet black paint drips & heavy brush stroke border around painted arch
  ctx.fillStyle = '#140c09';
  for (const [dx, dy, len] of [
    [w / 2 - 74, 155, 28],
    [w / 2 + 68, 178, 34],
    [w / 2 - 18, 46, 22],
    [w / 2 + 28, 55, 19],
  ]) {
    ctx.beginPath();
    ctx.roundRect(dx - 3, dy, 6, len, 3);
    ctx.fill();
  }

  ctx.strokeStyle = '#1d120c';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(w / 2, 130, 88, Math.PI, 0, false);
  ctx.lineTo(w / 2 + 88, h);
  ctx.moveTo(w / 2 - 88, 130);
  ctx.lineTo(w / 2 - 88, h);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createHighwaySignTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 256;
  const h = 192;
  const [canvas, ctx] = makeCanvas(w, h);

  // Sun-bleached highway yellow diamond/shield background
  ctx.fillStyle = '#ffd426';
  ctx.fillRect(0, 0, w, h);

  // Subtle desert dust weathering speckles
  for (let i = 0; i < 180; i++) {
    ctx.fillStyle =
      Math.random() > 0.5 ? 'rgba(180, 90, 25, 0.16)' : 'rgba(255, 248, 220, 0.25)';
    ctx.fillRect(Math.random() * w, Math.random() * h, 3, 3);
  }

  // Thick cartoon ink border
  ctx.strokeStyle = '#1d120c';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, w - 10, h - 10);

  // Red ACME top ribbon
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(12, 12, w - 24, 46);
  ctx.strokeStyle = '#1d120c';
  ctx.lineWidth = 4;
  ctx.strokeRect(12, 12, w - 24, 46);

  ctx.fillStyle = '#fff8dc';
  ctx.font = '900 30px Impact, Arial Black, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('RUTA ACME', w / 2, 36);

  // Bold route number
  ctx.fillStyle = '#1d120c';
  ctx.font = '900 76px Impact, Arial Black, sans-serif';
  ctx.fillText('66', w / 2, 108);

  // Bottom directional hint
  ctx.fillStyle = '#8c4314';
  ctx.font = '900 22px Impact, Arial Black, sans-serif';
  ctx.fillText('¡CUIDADO CON EL YUNQUE!', w / 2, 162);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createFreeSeedSignTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 160;
  const h = 80;
  const [canvas, ctx] = makeCanvas(w, h);

  ctx.fillStyle = '#fff3c4';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#1d120c';
  ctx.lineWidth = 7;
  ctx.strokeRect(3, 3, w - 6, h - 6);

  ctx.fillStyle = '#d9480f';
  ctx.font = '900 34px Impact, Arial Black, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ALPISTE', w / 2, h / 2 + 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createShockwaveTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  const c = size / 2;

  ctx.clearRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(c, c, 45, c, c, 122);
  grad.addColorStop(0, 'rgba(255, 240, 180, 0)');
  grad.addColorStop(0.55, 'rgba(255, 224, 130, 0.85)');
  grad.addColorStop(0.8, 'rgba(249, 115, 22, 0.72)');
  grad.addColorStop(1, 'rgba(249, 115, 22, 0)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(c, c, 122, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createForgedIronTexture(maxAniso: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  const [bumpCanvas, bCtx] = makeCanvas(size, size);

  ctx.fillStyle = '#3c4250';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 420; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 2 + Math.random() * 6;
    const light = Math.random() > 0.5;
    ctx.fillStyle = light ? 'rgba(130, 145, 170, 0.14)' : 'rgba(18, 22, 28, 0.25)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    bCtx.fillStyle = light ? 'rgba(210,210,210,0.35)' : 'rgba(40,40,40,0.4)';
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  for (let i = 0; i < 48; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.strokeStyle = 'rgba(215, 228, 250, 0.18)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 12 + Math.random() * 24, y + (Math.random() - 0.5) * 6);
    ctx.stroke();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAniso;

  return { map, bumpMap };
}

export function createHazardStripeTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const [canvas, ctx] = makeCanvas(w, h);

  ctx.fillStyle = '#ffd426';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#1d120c';
  for (let x = -128; x < w + 128; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 24, 0);
    ctx.lineTo(x + 24 + h * 0.75, h);
    ctx.lineTo(x + h * 0.75, h);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = '#1d120c';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createRocketHullTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const [canvas, ctx] = makeCanvas(w, h);

  ctx.fillStyle = '#e11d48';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(30, 10, 18, 0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 18, w - 4, h - 36);
  ctx.beginPath();
  ctx.moveTo(0, h * 0.34);
  ctx.lineTo(w, h * 0.34);
  ctx.moveTo(0, h * 0.68);
  ctx.lineTo(w, h * 0.68);
  ctx.stroke();

  const sq = 16;
  for (let r = 0; r < 2; r++) {
    for (let x = 0; x < w; x += sq) {
      ctx.fillStyle = (Math.floor(x / sq) + r) % 2 === 0 ? '#18181b' : '#fff8dc';
      ctx.fillRect(x, h - 42 + r * sq, sq, sq);
    }
  }

  ctx.fillStyle = '#fef08a';
  ctx.fillRect(0, 88, w, 80);
  ctx.fillStyle = '#1d120c';
  ctx.fillRect(0, 88, w, 6);
  ctx.fillRect(0, 162, w, 6);

  for (let x = 12; x < w; x += 24) {
    ctx.fillStyle = '#fecdd3';
    ctx.beginPath();
    ctx.arc(x, 26, 2.2, 0, Math.PI * 2);
    ctx.arc(x, 78, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#dc2626';
  ctx.font = '900 40px Impact, Arial Black, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = '#1d120c';
  ctx.lineWidth = 5;
  for (const cx of [w * 0.25, w * 0.75]) {
    ctx.strokeText('ACME', cx, 128);
    ctx.fillText('ACME', cx, 128);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createRoadrunnerPlumageTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#60a5fa');
  grad.addColorStop(0.28, '#2563eb');
  grad.addColorStop(0.72, '#1d4ed8');
  grad.addColorStop(1, '#1e3a8a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Staggered multi-layer feather scallop plumes
  const rows = 12;
  const cols = 10;
  const rowH = size / rows;
  const colW = size / cols;
  for (let r = 0; r <= rows; r++) {
    const offsetX = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const cx = c * colW + offsetX;
      const cy = r * rowH;

      // Soft upper feather fill variation
      ctx.fillStyle = (r + c) % 2 === 0 ? 'rgba(59, 130, 246, 0.28)' : 'rgba(30, 64, 175, 0.22)';
      ctx.beginPath();
      ctx.arc(cx, cy - rowH * 0.1, colW * 0.54, 0.08 * Math.PI, 0.92 * Math.PI);
      ctx.fill();

      // Deep indigo lower rim
      ctx.strokeStyle = 'rgba(23, 37, 84, 0.42)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(cx, cy, colW * 0.54, 0.14 * Math.PI, 0.86 * Math.PI);
      ctx.stroke();

      // Crisp sky-cyan inner highlight rim
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.34)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(cx, cy - 3, colW * 0.43, 0.22 * Math.PI, 0.78 * Math.PI);
      ctx.stroke();
    }
  }

  // Fine directional feather barb striations
  ctx.strokeStyle = 'rgba(219, 234, 254, 0.16)';
  ctx.lineWidth = 1.3;
  for (let i = 0; i < 180; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 6, y + 14 + Math.random() * 20);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createRoadrunnerPlumeTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const [canvas, ctx] = makeCanvas(w, h);

  // Longitudinal plume gradient (indigo base -> royal blue -> electric cyan -> cream/white tip accent)
  const grad = ctx.createLinearGradient(0, h, 0, 0);
  grad.addColorStop(0, '#312e81');
  grad.addColorStop(0.35, '#4338ca');
  grad.addColorStop(0.68, '#2563eb');
  grad.addColorStop(0.88, '#38bdf8');
  grad.addColorStop(0.95, '#e0f2fe');
  grad.addColorStop(1, '#fef9c3');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Diagonal feather barb lines fanning outward from central shaft
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.25)';
  ctx.lineWidth = 2;
  for (let y = 16; y < h - 8; y += 10) {
    ctx.beginPath();
    ctx.moveTo(w * 0.5, y);
    ctx.lineTo(12, y - 16);
    ctx.moveTo(w * 0.5, y);
    ctx.lineTo(w - 12, y - 16);
    ctx.stroke();
  }

  // Central rachis quill rib
  ctx.strokeStyle = 'rgba(191, 219, 254, 0.55)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h);
  ctx.lineTo(w * 0.5, 10);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createCoyoteFurTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);

  // Warm desert russet-chestnut pelt gradient
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#b86c3b');
  grad.addColorStop(0.45, '#a4572c');
  grad.addColorStop(1, '#7c3c1b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Layered directional fur tufts & cartoon coat shading
  const rows = 16;
  const cols = 12;
  const rowH = size / rows;
  const colW = size / cols;
  for (let r = 0; r <= rows; r++) {
    const offsetX = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const cx = c * colW + offsetX;
      const cy = r * rowH;

      // Warm ochre-tan fur tuft stroke
      ctx.fillStyle = (r + c) % 2 === 0 ? 'rgba(224, 152, 92, 0.22)' : 'rgba(110, 48, 20, 0.2)';
      ctx.beginPath();
      ctx.moveTo(cx - colW * 0.36, cy);
      ctx.quadraticCurveTo(cx, cy + rowH * 0.85, cx + colW * 0.36, cy);
      ctx.quadraticCurveTo(cx, cy + rowH * 0.38, cx - colW * 0.36, cy);
      ctx.fill();
    }
  }

  // Fine bristly desert coyote hairlines
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const len = 10 + Math.random() * 18;
    ctx.strokeStyle =
      Math.random() > 0.45
        ? 'rgba(245, 194, 138, 0.18)'
        : 'rgba(66, 26, 10, 0.24)';
    ctx.lineWidth = 1.4 + Math.random() * 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 6, y + len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createCoyoteTailTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const [canvas, ctx] = makeCanvas(w, h);

  // Base russet fur transitioning cleanly to iconic dark-brown/black coyote brush tip
  ctx.fillStyle = '#a4572c';
  ctx.fillRect(0, 0, w, h);

  // Jagged cartoon fur zigzag boundary near tip (v near 1 / y near 0)
  ctx.fillStyle = '#361c10';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w, 0);
  ctx.lineTo(w, h * 0.36);
  const teeth = 10;
  for (let i = teeth; i >= 0; i--) {
    const tx = (i / teeth) * w;
    const ty = i % 2 === 0 ? h * 0.27 : h * 0.43;
    ctx.lineTo(tx, ty);
  }
  ctx.closePath();
  ctx.fill();

  // Soft cream-tan underbelly highlight along lower side of tail
  ctx.fillStyle = 'rgba(246, 222, 182, 0.28)';
  ctx.fillRect(0, h * 0.58, w, h * 0.42);

  // Fur striations
  for (let i = 0; i < 160; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    ctx.strokeStyle =
      y < h * 0.35 ? 'rgba(90, 48, 28, 0.45)' : 'rgba(245, 200, 150, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 8, y - 16);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createAcmePackTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const [canvas, ctx] = makeCanvas(w, h);

  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, w, h);

  // Steel panel seam lines & rivets
  ctx.strokeStyle = 'rgba(29, 18, 12, 0.55)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 14, w - 4, h - 28);

  // Yellow & black ACME label band around back of jetpack (visible from behind!)
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(0, 74, w, 92);
  ctx.fillStyle = '#1d120c';
  ctx.fillRect(0, 72, w, 7);
  ctx.fillRect(0, 162, w, 7);

  // Caution stripe along bottom edge
  const sq = 16;
  for (let x = 0; x < w; x += sq) {
    ctx.fillStyle = (Math.floor(x / sq)) % 2 === 0 ? '#ffd426' : '#1d120c';
    ctx.fillRect(x, h - 30, sq, 16);
  }

  ctx.fillStyle = '#dc2626';
  ctx.font = '900 44px Impact, Arial Black, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = '#1d120c';
  ctx.lineWidth = 5;
  for (const cx of [w * 0.25, w * 0.75]) {
    ctx.strokeText('ACME', cx, 120);
    ctx.fillText('ACME', cx, 120);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}



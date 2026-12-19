import * as THREE from 'three';

const textureCache = new Map<string, THREE.CanvasTexture>();

function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  key: string,
  canvas: HTMLCanvasElement,
  repeat = true,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Helper to draw a seamless wrapped element across tile boundaries (size x size).
 */
function drawWrapped(
  size: number,
  x: number,
  y: number,
  margin: number,
  drawFn: (ox: number, oy: number) => void
): void {
  const xs = [0];
  const ys = [0];
  if (x < margin) xs.push(size);
  else if (x > size - margin) xs.push(-size);
  if (y < margin) ys.push(size);
  else if (y > size - margin) ys.push(-size);

  for (const dx of xs) {
    for (const dy of ys) {
      drawFn(x + dx, y + dy);
    }
  }
}

/**
 * High-res 512x512 rich multi-tone natural lawn texture with overlapping grass blades,
 * dappled sunlight mottling, earthy undertones, and delicate clover specks.
 */
export function grassTexture(): THREE.CanvasTexture {
  const key = 'grass_stylized';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const S = 512;
  const [canvas, ctx] = createCanvas(S, S);
  const rand = seededRand(101);

  // Rich natural meadow base (warm deep lawn green, never plastic)
  ctx.fillStyle = '#437e32';
  ctx.fillRect(0, 0, S, S);

  // Soft seamless earthy undertones & dappled sunlight patches
  for (let i = 0; i < 65; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const r = 28 + rand() * 72;
    const roll = rand();
    let innerColor: string;
    if (roll < 0.38) {
      // Sunlit warm yellow-green mottle
      innerColor = 'rgba(126, 178, 62, 0.24)';
    } else if (roll < 0.75) {
      // Deep shaded cool forest patch
      innerColor = 'rgba(34, 82, 28, 0.26)';
    } else {
      // Subtle earthy soil/thatch undertone
      innerColor = 'rgba(84, 72, 42, 0.18)';
    }

    drawWrapped(S, x, y, r, (ox, oy) => {
      const grad = ctx.createRadialGradient(ox, oy, 2, ox, oy, r);
      grad.addColorStop(0, innerColor);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ox, oy, r, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // Fine earthy soil & thatch micro-grain beneath the blades
  for (let i = 0; i < 2200; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const v = rand();
    ctx.fillStyle =
      v < 0.35
        ? 'rgba(54, 44, 24, 0.22)'
        : v < 0.7
          ? 'rgba(30, 68, 22, 0.25)'
          : 'rgba(138, 176, 68, 0.16)';
    ctx.fillRect(x, y, 1.5 + rand() * 1.5, 1.5 + rand() * 1.5);
  }

  // Hundreds of fine overlapping curved grass blades in natural multi-tone greens
  const bladeColors = [
    '#2a5c22',
    '#346e28',
    '#428231',
    '#52943a',
    '#66a844',
    '#7db84e',
    '#94c458',
    '#5c8c38',
  ];

  for (let i = 0; i < 1500; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const len = 7 + rand() * 14;
    const lean = (rand() - 0.5) * 11;
    const curve = (rand() - 0.5) * 6;
    const width = 0.9 + rand() * 1.5;
    const color = bladeColors[Math.floor(rand() * bladeColors.length)];

    drawWrapped(S, x, y, 22, (ox, oy) => {
      // Soft dark base shadow for depth
      ctx.strokeStyle = 'rgba(18, 42, 14, 0.28)';
      ctx.lineWidth = width + 0.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ox + 1, oy + 1);
      ctx.quadraticCurveTo(ox + lean * 0.45 + curve + 1, oy - len * 0.5 + 1, ox + lean + 1, oy - len + 1);
      ctx.stroke();

      // Main grass blade
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.quadraticCurveTo(ox + lean * 0.45 + curve, oy - len * 0.5, ox + lean, oy - len);
      ctx.stroke();
    });
  }

  // Delicate 3-leaf clover clusters
  for (let i = 0; i < 38; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const baseAngle = rand() * Math.PI * 2;
    const leafR = 2.0 + rand() * 1.4;
    const cloverColor = rand() > 0.5 ? '#5ea642' : '#4a8f34';
    drawWrapped(S, x, y, 8, (ox, oy) => {
      ctx.fillStyle = cloverColor;
      for (let k = 0; k < 3; k++) {
        const a = baseAngle + (k * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(ox + Math.cos(a) * (leafR * 0.95), oy + Math.sin(a) * (leafR * 0.95), leafR, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  // Subtle wildflower / tiny white & pale-yellow clover blossom specks
  for (let i = 0; i < 22; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const r = 1.4 + rand() * 1.2;
    ctx.fillStyle = rand() > 0.4 ? 'rgba(255, 252, 232, 0.85)' : 'rgba(255, 236, 138, 0.82)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(key, canvas, true, 1, 1);
}

/**
 * High-res 512x512 realistic dark-slate asphalt with fine mineral aggregate speckle,
 * subtle tire-track wear, crisp double-yellow centerlines, and white shoulder edge lines.
 */
export function roadTexture(): THREE.CanvasTexture {
  const key = 'road_asphalt';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const S = 512;
  const [canvas, ctx] = createCanvas(S, S);
  const rand = seededRand(202);

  // Dark slate asphalt base
  ctx.fillStyle = '#2b2f37';
  ctx.fillRect(0, 0, S, S);

  // Subtle longitudinal paving variation & darker tire-track wear paths
  const laneTracks = [110, 182, 330, 402];
  for (const tx of laneTracks) {
    const grad = ctx.createLinearGradient(tx - 38, 0, tx + 38, 0);
    grad.addColorStop(0, 'rgba(16, 18, 22, 0)');
    grad.addColorStop(0.5, 'rgba(14, 16, 20, 0.24)');
    grad.addColorStop(1, 'rgba(16, 18, 22, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(tx - 38, 0, 76, S);
  }

  // Slight lighter crown along road center & edges
  const centerDust = ctx.createLinearGradient(210, 0, 302, 0);
  centerDust.addColorStop(0, 'rgba(160, 168, 180, 0)');
  centerDust.addColorStop(0.5, 'rgba(160, 168, 180, 0.06)');
  centerDust.addColorStop(1, 'rgba(160, 168, 180, 0)');
  ctx.fillStyle = centerDust;
  ctx.fillRect(210, 0, 92, S);

  // Fine mineral aggregate speckle (dark basalt, mid gray, warm quartz flecks)
  for (let i = 0; i < 9000; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const v = rand();
    if (v < 0.42) {
      ctx.fillStyle = 'rgba(10, 12, 16, 0.36)';
    } else if (v < 0.78) {
      ctx.fillStyle = 'rgba(185, 192, 204, 0.13)';
    } else if (v < 0.93) {
      ctx.fillStyle = 'rgba(225, 222, 212, 0.14)';
    } else {
      ctx.fillStyle = 'rgba(140, 128, 112, 0.15)';
    }
    const sz = rand() > 0.8 ? 2 : 1.25;
    ctx.fillRect(x, y, sz, sz);
  }

  // Faint road grain streaks (vertical micro-texture from roller & traffic)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.025)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 80; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const h = 18 + rand() * 55;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 2, y + h);
    ctx.stroke();
  }

  // Subtle asphalt seam / hairline tar crack
  ctx.strokeStyle = 'rgba(12, 14, 18, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(92, 0);
  ctx.bezierCurveTo(96, 170, 86, 340, 92, S);
  ctx.stroke();

  // Crisp white shoulder edge lines (left & right)
  ctx.fillStyle = 'rgba(244, 246, 250, 0.9)';
  ctx.fillRect(20, 0, 10, S);
  ctx.fillRect(S - 30, 0, 10, S);

  // Crisp double-yellow centerlines (authentic highway/city road markings)
  const yellowGrad = ctx.createLinearGradient(242, 0, 270, 0);
  yellowGrad.addColorStop(0, '#eab308');
  yellowGrad.addColorStop(0.5, '#facc15');
  yellowGrad.addColorStop(1, '#eab308');
  ctx.fillStyle = yellowGrad;
  ctx.fillRect(243, 0, 9, S);
  ctx.fillRect(260, 0, 9, S);

  // Very subtle asphalt grit peeking through painted lines so they feel painted on road
  for (let i = 0; i < 420; i++) {
    const y = rand() * S;
    const band = rand();
    let x: number;
    if (band < 0.25) x = 20 + rand() * 10;
    else if (band < 0.5) x = S - 30 + rand() * 10;
    else if (band < 0.75) x = 243 + rand() * 9;
    else x = 260 + rand() * 9;
    ctx.fillStyle = 'rgba(43, 47, 55, 0.34)';
    ctx.fillRect(x, y, 1.6, 1.6);
  }

  return finalizeTexture(key, canvas, true, 1, 1);
}

/**
 * High-res 512x512 realistic brushed concrete sidewalk slabs with expansion joints,
 * subtle weathering, and crisp bevel seams.
 */
export function sidewalkTexture(): THREE.CanvasTexture {
  const key = 'sidewalk_tiles';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const S = 512;
  const [canvas, ctx] = createCanvas(S, S);
  const rand = seededRand(303);

  // Expansion joint base color
  ctx.fillStyle = '#8b939e';
  ctx.fillRect(0, 0, S, S);

  const cols = 4;
  const tile = S / cols; // 128px slabs

  for (let gx = 0; gx < cols; gx++) {
    for (let gy = 0; gy < cols; gy++) {
      const tx = gx * tile;
      const ty = gy * tile;
      const shade = 204 + Math.floor(rand() * 18);
      const warm = Math.floor(rand() * 5);

      // Slab body
      ctx.fillStyle = `rgb(${shade + warm}, ${shade + warm + 1}, ${shade + 4})`;
      ctx.fillRect(tx + 3, ty + 3, tile - 6, tile - 6);

      // Subtle weathering gradient across each concrete slab
      const grad = ctx.createLinearGradient(tx, ty, tx + tile, ty + tile);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
      grad.addColorStop(0.55, 'rgba(255, 255, 255, 0)');
      grad.addColorStop(1, 'rgba(70, 78, 88, 0.12)');
      ctx.fillStyle = grad;
      ctx.fillRect(tx + 3, ty + 3, tile - 6, tile - 6);

      // Subtle broom-brushed horizontal concrete micro-lines
      ctx.strokeStyle = 'rgba(110, 118, 128, 0.08)';
      ctx.lineWidth = 1;
      for (let b = 0; b < 18; b++) {
        const by = ty + 6 + rand() * (tile - 12);
        ctx.beginPath();
        ctx.moveTo(tx + 5, by);
        ctx.lineTo(tx + tile - 5, by);
        ctx.stroke();
      }

      // Crisp top & left sunlit bevel edge
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.fillRect(tx + 3, ty + 3, tile - 6, 3);
      ctx.fillRect(tx + 3, ty + 3, 3, tile - 6);

      // Crisp bottom & right recessed bevel shadow
      ctx.fillStyle = 'rgba(65, 72, 84, 0.32)';
      ctx.fillRect(tx + 3, ty + tile - 6, tile - 6, 3);
      ctx.fillRect(tx + tile - 6, ty + 3, 3, tile - 6);
    }
  }

  // Fine mineral concrete speckles & subtle weathering
  for (let i = 0; i < 4200; i++) {
    const x = rand() * S;
    const y = rand() * S;
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(255, 255, 255, 0.16)' : 'rgba(75, 82, 92, 0.16)';
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  // Deep expansion joint lines
  ctx.strokeStyle = '#6f7782';
  ctx.lineWidth = 4;
  for (let i = 0; i <= cols; i++) {
    ctx.beginPath();
    ctx.moveTo(i * tile, 0);
    ctx.lineTo(i * tile, S);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i * tile);
    ctx.lineTo(S, i * tile);
    ctx.stroke();
  }

  return finalizeTexture(key, canvas, true, 1, 1);
}

/**
 * High-res 512x512 rich wooden planks with layered wood grain, knots, bevel seams, and nails.
 */
export function woodPlankTexture(baseColor = '#a86939'): THREE.CanvasTexture {
  const key = `wood_plank_${baseColor}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const S = 512;
  const [canvas, ctx] = createCanvas(S, S);
  const rand = seededRand(404 + hashString(baseColor));

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, S, S);

  const rows = 8;
  const plankH = S / rows; // 64px per plank

  for (let row = 0; row < rows; row++) {
    const y = row * plankH;

    // Natural per-plank tonal variation
    const toneShift = (rand() - 0.5) * 0.24;
    ctx.fillStyle =
      toneShift > 0
        ? `rgba(255, 224, 178, ${toneShift})`
        : `rgba(38, 16, 4, ${-toneShift})`;
    ctx.fillRect(0, y, S, plankH);

    // Subtle vertical shading across plank thickness
    const plankGrad = ctx.createLinearGradient(0, y, 0, y + plankH);
    plankGrad.addColorStop(0, 'rgba(255, 238, 210, 0.14)');
    plankGrad.addColorStop(0.18, 'rgba(255, 255, 255, 0)');
    plankGrad.addColorStop(0.84, 'rgba(30, 12, 2, 0.08)');
    plankGrad.addColorStop(1, 'rgba(24, 10, 2, 0.28)');
    ctx.fillStyle = plankGrad;
    ctx.fillRect(0, y, S, plankH);

    // Fine wood fiber grain lines
    for (let g = 0; g < 14; g++) {
      const gy = y + 4 + rand() * (plankH - 8);
      const dark = rand() > 0.3;
      ctx.strokeStyle = dark
        ? `rgba(48, 20, 6, ${0.12 + rand() * 0.18})`
        : `rgba(255, 225, 185, ${0.08 + rand() * 0.1})`;
      ctx.lineWidth = 0.8 + rand() * 1.8;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(
        S * 0.33,
        gy + (rand() - 0.5) * 10,
        S * 0.66,
        gy + (rand() - 0.5) * 10,
        S,
        gy
      );
      ctx.stroke();
    }

    // Occasional organic wood knot
    if (rand() > 0.45) {
      const kx = 48 + rand() * (S - 96);
      const ky = y + 14 + rand() * (plankH - 28);
      const krx = 8 + rand() * 10;
      const kry = 4 + rand() * 4;
      for (let ring = 3; ring >= 1; ring--) {
        ctx.strokeStyle = `rgba(42, 18, 6, ${0.18 + (4 - ring) * 0.12})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(kx, ky, (krx * ring) / 3, (kry * ring) / 3, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(35, 14, 4, 0.5)';
      ctx.beginPath();
      ctx.ellipse(kx, ky, 3, 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Recessed plank horizontal seam + top highlight edge
    ctx.fillStyle = 'rgba(24, 10, 2, 0.72)';
    ctx.fillRect(0, y, S, 3);
    ctx.fillStyle = 'rgba(255, 232, 198, 0.18)';
    ctx.fillRect(0, y + 3, S, 2);

    // Staggered vertical plank butt-joint + recessed metallic nail heads
    const jointX = ((row * 193 + 84) % (S - 80)) + 40;
    ctx.fillStyle = 'rgba(24, 10, 2, 0.65)';
    ctx.fillRect(jointX, y, 3, plankH);
    ctx.fillStyle = 'rgba(255, 232, 198, 0.14)';
    ctx.fillRect(jointX + 3, y, 1.5, plankH);

    const nails = [
      [jointX - 12, y + 14],
      [jointX - 12, y + plankH - 14],
      [jointX + 15, y + 14],
      [jointX + 15, y + plankH - 14],
    ];
    for (const [nx, ny] of nails) {
      ctx.fillStyle = 'rgba(18, 10, 5, 0.65)';
      ctx.beginPath();
      ctx.arc(nx, ny, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(120, 128, 138, 0.75)';
      ctx.beginPath();
      ctx.arc(nx - 0.6, ny - 0.6, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return finalizeTexture(key, canvas, true, 1, 1);
}

/**
 * High-res 512x512 realistic bricks with recessed sandy mortar, kiln tonal variation, and surface grain.
 */
export function brickTexture(color = '#c9563c'): THREE.CanvasTexture {
  const key = `brick_${color}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const S = 512;
  const [canvas, ctx] = createCanvas(S, S);
  const rand = seededRand(505 + hashString(color));

  // Textured sandy mortar bed
  ctx.fillStyle = '#c8bfb4';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 2000; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(80,72,64,0.18)';
    ctx.fillRect(rand() * S, rand() * S, 2, 2);
  }

  const brickW = 128;
  const brickH = 64;
  const mortar = 7;

  for (let row = 0; row < 8; row++) {
    const offset = (row % 2) * (brickW / 2);
    for (let col = -1; col < 5; col++) {
      const bx = col * brickW + offset + mortar / 2;
      const by = row * brickH + mortar / 2;
      const bw = brickW - mortar;
      const bh = brickH - mortar;

      // Cast mortar shadow underneath and right of brick
      ctx.fillStyle = 'rgba(32, 24, 18, 0.38)';
      ctx.fillRect(bx + 2, by + 3, bw, bh);

      // Brick base
      ctx.fillStyle = color;
      ctx.fillRect(bx, by, bw, bh);

      // Kiln-fired shade variation per brick
      const alpha = (rand() - 0.5) * 0.28;
      ctx.fillStyle = alpha > 0 ? `rgba(255, 224, 190, ${alpha})` : `rgba(28, 10, 6, ${-alpha})`;
      ctx.fillRect(bx, by, bw, bh);

      // Subtle brick vertical curvature gradient
      const bGrad = ctx.createLinearGradient(bx, by, bx, by + bh);
      bGrad.addColorStop(0, 'rgba(255, 245, 232, 0.22)');
      bGrad.addColorStop(0.2, 'rgba(255, 255, 255, 0)');
      bGrad.addColorStop(0.82, 'rgba(25, 10, 5, 0.08)');
      bGrad.addColorStop(1, 'rgba(20, 8, 4, 0.28)');
      ctx.fillStyle = bGrad;
      ctx.fillRect(bx, by, bw, bh);

      // Fine clay surface pits & mineral speckles inside each brick
      for (let p = 0; p < 28; p++) {
        const px = bx + 3 + rand() * (bw - 6);
        const py = by + 3 + rand() * (bh - 6);
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255, 230, 200, 0.14)' : 'rgba(30, 12, 8, 0.22)';
        ctx.fillRect(px, py, 2 + rand() * 3, 1.5 + rand() * 2);
      }

      // Crisp sunlit top highlight lip
      ctx.fillStyle = 'rgba(255, 245, 235, 0.24)';
      ctx.fillRect(bx, by, bw, 3);
    }
  }

  return finalizeTexture(key, canvas, true, 1, 1);
}

/**
 * High-res 512x512 architectural skyscraper curtain-wall glass with metallic mullions,
 * sky reflections, spandrel bands, and warm interior office depth.
 */
export function skyscraperGlassTexture(tint = '#1c8db8'): THREE.CanvasTexture {
  const key = `skyscraper_glass_${tint}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const S = 512;
  const [canvas, ctx] = createCanvas(S, S);
  const rand = seededRand(606 + hashString(tint));

  // Brushed dark anodized aluminum curtain-wall frame
  ctx.fillStyle = '#151e2b';
  ctx.fillRect(0, 0, S, S);

  const cols = 4;
  const rows = 4;
  const cellW = S / cols;
  const cellH = S / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const fx = c * cellW;
      const fy = r * cellH;
      const x = fx + 8;
      const y = fy + 8;
      const w = cellW - 16;
      const h = cellH - 16;

      // Metallic frame bevel highlight
      ctx.strokeStyle = 'rgba(165, 195, 225, 0.28)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 2, y - 2, w + 4, h + 4);

      // Deep reflective architectural glass gradient
      const grad = ctx.createLinearGradient(x, y, x + w * 0.4, y + h);
      grad.addColorStop(0, '#9beeff');
      grad.addColorStop(0.28, tint);
      grad.addColorStop(0.72, '#104163');
      grad.addColorStop(1, '#092338');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, w, h);

      // Subtle dark spandrel band at bottom of floor slab
      ctx.fillStyle = 'rgba(10, 22, 36, 0.45)';
      ctx.fillRect(x, y + h * 0.78, w, h * 0.22);

      // Warm lit interior office windows with ceiling light strips
      const litRoll = (r * 7 + c * 3 + Math.floor(rand() * 3)) % 5;
      if (litRoll === 0 || litRoll === 3) {
        const officeGrad = ctx.createLinearGradient(x, y + h * 0.15, x, y + h * 0.78);
        officeGrad.addColorStop(0, 'rgba(255, 240, 185, 0.42)');
        officeGrad.addColorStop(1, 'rgba(255, 200, 110, 0.18)');
        ctx.fillStyle = officeGrad;
        ctx.fillRect(x + 2, y + h * 0.14, w - 4, h * 0.64);

        // Ceiling fluorescent strip glow
        ctx.fillStyle = 'rgba(255, 250, 225, 0.65)';
        ctx.fillRect(x + 12, y + h * 0.18, w - 24, 4);
      }

      // Subtle Venetian blind horizontal lines on upper third
      if ((r + c) % 2 === 0) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
        for (let b = 0; b < 5; b++) {
          ctx.fillRect(x + 2, y + 6 + b * 6, w - 4, 2);
        }
      }

      // Glossy diagonal sky/cloud reflection streaks
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.beginPath();
      ctx.moveTo(x + 8, y);
      ctx.lineTo(x + 42, y);
      ctx.lineTo(x, y + 48);
      ctx.lineTo(x, y + 18);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.beginPath();
      ctx.moveTo(x + 56, y);
      ctx.lineTo(x + 74, y);
      ctx.lineTo(x, y + 84);
      ctx.lineTo(x, y + 66);
      ctx.closePath();
      ctx.fill();
    }
  }

  return finalizeTexture(key, canvas, true, 1, 1);
}

/**
 * Bold readable stylized neon signs for every building & interior.
 */
export function neonSignTexture(
  text: string,
  bgColor: string,
  textColor: string,
  accentColor = '#ffe600'
): THREE.CanvasTexture {
  const key = `neon_sign_${text}_${bgColor}_${textColor}_${accentColor}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = createCanvas(512, 160);

  // Outer backing
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 160);

  // Subtle vertical sheen
  const grad = ctx.createLinearGradient(0, 0, 0, 160);
  grad.addColorStop(0, 'rgba(255,255,255,0.18)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.25)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 160);

  // Stylized neon border frame
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 140);

  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, 472, 120);

  // Auto-fit bold text
  let fontSize = 58;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  while (fontSize > 22) {
    ctx.font = `900 ${fontSize}px "Arial Black", Impact, system-ui, sans-serif`;
    if (ctx.measureText(text).width <= 448) break;
    fontSize -= 3;
  }

  // Neon glow + crisp dark outline
  ctx.save();
  ctx.shadowColor = accentColor;
  ctx.shadowBlur = 16;
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(0,0,0,0.65)';
  ctx.strokeText(text, 256, 82);
  ctx.fillStyle = textColor;
  ctx.fillText(text, 256, 82);
  ctx.restore();

  return finalizeTexture(key, canvas, false);
}

/**
 * Colorful abstract paintings for the Art Studio interior.
 */
export function paintCanvasTexture(seed: number): THREE.CanvasTexture {
  const key = `paint_canvas_${seed}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = createCanvas(256, 256);
  const rand = seededRand(seed * 997 + 13);

  const palettes = [
    ['#ff5e7e', '#ffbe0b', '#3a86ff', '#8338ec', '#06d6a0'],
    ['#ff4d6d', '#00f5d4', '#fee440', '#9b5de5', '#f15bb5'],
    ['#ff9f1c', '#2ec4b6', '#e71d36', '#011627', '#fdfffc'],
    ['#4cc9f0', '#4361ee', '#7209b7', '#f72585', '#ffd166'],
  ];
  const pal = palettes[Math.abs(seed) % palettes.length];

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, pal[0]);
  grad.addColorStop(1, pal[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Abstract geometric & organic shapes
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = pal[Math.floor(rand() * pal.length)];
    ctx.globalAlpha = 0.72 + rand() * 0.28;
    const shapeType = Math.floor(rand() * 3);
    const x = rand() * 256;
    const y = rand() * 256;
    const size = 24 + rand() * 74;

    if (shapeType === 0) {
      ctx.beginPath();
      ctx.arc(x, y, size * 0.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (shapeType === 1) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rand() * Math.PI);
      ctx.fillRect(-size / 2, -size / 3, size, size * 0.66);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.moveTo(x, y - size * 0.5);
      ctx.lineTo(x + size * 0.5, y + size * 0.5);
      ctx.lineTo(x - size * 0.5, y + size * 0.5);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Bold expressive brush swooshes
  ctx.globalAlpha = 0.92;
  for (let i = 0; i < 6; i++) {
    ctx.strokeStyle = pal[Math.floor(rand() * pal.length)];
    ctx.lineWidth = 6 + rand() * 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(rand() * 256, rand() * 256);
    ctx.quadraticCurveTo(rand() * 256, rand() * 256, rand() * 256, rand() * 256);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  return finalizeTexture(key, canvas, false);
}

/**
 * High-res 512x512 crisp checkered interior flooring for diners, shops, and lobbies.
 */
export function checkerFloorTexture(c1 = '#ffffff', c2 = '#23272f'): THREE.CanvasTexture {
  const key = `checker_${c1}_${c2}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const S = 512;
  const [canvas, ctx] = createCanvas(S, S);
  const rand = seededRand(707 + hashString(c1 + c2));
  const size = S / 4; // 128px tiles

  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      const tx = x * size;
      const ty = y * size;
      ctx.fillStyle = (x + y) % 2 === 0 ? c1 : c2;
      ctx.fillRect(tx, ty, size, size);

      // Subtle glossy diagonal sheen
      const sheen = ctx.createLinearGradient(tx, ty, tx + size, ty + size);
      sheen.addColorStop(0, 'rgba(255, 255, 255, 0.12)');
      sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
      sheen.addColorStop(1, 'rgba(0, 0, 0, 0.08)');
      ctx.fillStyle = sheen;
      ctx.fillRect(tx + 2, ty + 2, size - 4, size - 4);

      // Subtle mineral/terrazzo micro-flecks
      for (let m = 0; m < 18; m++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
        ctx.fillRect(tx + 4 + rand() * (size - 8), ty + 4 + rand() * (size - 8), 3, 2);
      }

      // Crisp tile seam bevel
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
      ctx.lineWidth = 2;
      ctx.strokeRect(tx + 1, ty + 1, size - 2, size - 2);
    }
  }

  return finalizeTexture(key, canvas, true, 1, 1);
}

/**
 * Bold yellow/black hazard sign for the World Edge Cliff!
 */
export function warningSignTexture(text: string): THREE.CanvasTexture {
  const key = `warning_sign_${text}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = createCanvas(512, 224);

  // Vivid hazard yellow background
  ctx.fillStyle = '#ffd500';
  ctx.fillRect(0, 0, 512, 224);

  // Top & bottom black diagonal hazard stripes
  ctx.fillStyle = '#111111';
  const drawStripes = (yStart: number, height: number) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, yStart, 512, height);
    ctx.clip();
    for (let x = -60; x < 580; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, yStart);
      ctx.lineTo(x + 24, yStart);
      ctx.lineTo(x + 4, yStart + height);
      ctx.lineTo(x - 20, yStart + height);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };
  drawStripes(0, 32);
  drawStripes(192, 32);

  // Thick black border
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 504, 216);

  // Wrap text into up to 2 lines cleanly
  ctx.fillStyle = '#111111';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';
  ctx.font = '900 32px "Arial Black", Impact, system-ui, sans-serif';
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > 450 && current) {
      lines.push(current);
      current = w;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  const lineHeight = 40;
  const startY = 112 - ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((line, idx) => {
    ctx.fillText(line, 256, startY + idx * lineHeight);
  });

  return finalizeTexture(key, canvas, false);
}

/**
 * Crisp floating NPC / landmark nameplate sprite texture.
 */
export function nameplateTexture(
  title: string,
  subtitle = '',
  badgeColor = '#ffbe0b'
): THREE.CanvasTexture {
  const key = `nameplate_${title}_${subtitle}_${badgeColor}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = createCanvas(512, 128);
  ctx.clearRect(0, 0, 512, 128);

  // Rounded pill background
  const r = 24;
  ctx.fillStyle = 'rgba(14, 20, 36, 0.86)';
  ctx.beginPath();
  ctx.moveTo(r + 8, 12);
  ctx.lineTo(504 - r, 12);
  ctx.quadraticCurveTo(504, 12, 504, 12 + r);
  ctx.lineTo(504, 116 - r);
  ctx.quadraticCurveTo(504, 116, 504 - r, 116);
  ctx.lineTo(r + 8, 116);
  ctx.quadraticCurveTo(8, 116, 8, 116 - r);
  ctx.lineTo(8, 12 + r);
  ctx.quadraticCurveTo(8, 12, r + 8, 12);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = badgeColor;
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 34px "Arial Black", system-ui, sans-serif';
  ctx.fillText(title, 256, subtitle ? 48 : 64);

  if (subtitle) {
    ctx.fillStyle = badgeColor;
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText(subtitle, 256, 88);
  }

  return finalizeTexture(key, canvas, false);
}

/**
 * High-res 512x512 overlapping architectural roof shingles with mineral grit & shadow depth.
 */
export function roofShingleTexture(color = '#4a3f3a'): THREE.CanvasTexture {
  const key = `roof_shingle_${color}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const S = 512;
  const [canvas, ctx] = createCanvas(S, S);
  const rand = seededRand(808 + hashString(color));

  ctx.fillStyle = color;
  ctx.fillRect(0, 0, S, S);

  const rows = 8;
  const cols = 6;
  const rowH = S / rows;
  const tabW = S / cols;

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const offset = (r % 2) * (tabW * 0.5);

    for (let c = -1; c <= cols; c++) {
      const x = c * tabW + offset;

      // Base shingle tab
      ctx.fillStyle = color;
      ctx.fillRect(x, y, tabW, rowH);

      // Architectural shingle multi-tone variation
      const delta = (rand() - 0.5) * 0.28;
      ctx.fillStyle =
        delta > 0 ? `rgba(255, 250, 240, ${delta})` : `rgba(10, 10, 14, ${-delta})`;
      ctx.fillRect(x, y, tabW, rowH);

      // Vertical shadow gradient (darker under upper shingle lap)
      const grad = ctx.createLinearGradient(x, y, x, y + rowH);
      grad.addColorStop(0, 'rgba(0, 0, 0, 0.42)');
      grad.addColorStop(0.24, 'rgba(0, 0, 0, 0.08)');
      grad.addColorStop(0.86, 'rgba(255, 255, 255, 0.06)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0.32)');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, tabW, rowH);

      // Crisp shingle tab vertical cutout gap
      ctx.fillStyle = 'rgba(12, 10, 10, 0.65)';
      ctx.fillRect(x, y + 6, 3, rowH - 6);
    }

    // Deep horizontal shadow lip below each shingle course
    ctx.fillStyle = 'rgba(8, 8, 12, 0.62)';
    ctx.fillRect(0, y + rowH - 4, S, 4);
  }

  // Asphalt shingle mineral granule texture
  for (let i = 0; i < 4800; i++) {
    const x = rand() * S;
    const y = rand() * S;
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(255, 255, 255, 0.11)' : 'rgba(0, 0, 0, 0.2)';
    ctx.fillRect(x, y, 1.8, 1.8);
  }

  return finalizeTexture(key, canvas, true, 1, 1);
}

/**
 * High-res 512x512 realistic suburban horizontal lap siding with cast shadows and subtle grain.
 */
export function sidingTexture(color = '#e6e2d8'): THREE.CanvasTexture {
  const key = `siding_${color}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const S = 512;
  const [canvas, ctx] = createCanvas(S, S);
  const rand = seededRand(909 + hashString(color));

  ctx.fillStyle = color;
  ctx.fillRect(0, 0, S, S);

  const boards = 10;
  const boardH = S / boards;

  for (let i = 0; i < boards; i++) {
    const y = i * boardH;

    // Slight tonal variation per clapboard course
    const tint = (rand() - 0.5) * 0.08;
    ctx.fillStyle = tint > 0 ? `rgba(255,255,255,${tint})` : `rgba(20,24,30,${-tint})`;
    ctx.fillRect(0, y, S, boardH);

    // Realistic angled lap-siding lighting gradient
    const grad = ctx.createLinearGradient(0, y, 0, y + boardH);
    grad.addColorStop(0, 'rgba(20, 26, 34, 0.24)'); // cast shadow from board above
    grad.addColorStop(0.14, 'rgba(20, 26, 34, 0.04)');
    grad.addColorStop(0.78, 'rgba(255, 255, 255, 0.12)');
    grad.addColorStop(0.93, 'rgba(255, 255, 255, 0.24)'); // sunlit bottom lip
    grad.addColorStop(1, 'rgba(18, 22, 28, 0.42)'); // sharp under-edge lip
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, S, boardH);

    // Subtle horizontal brushed vinyl / painted wood grain
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.035)';
    ctx.lineWidth = 1;
    for (let g = 0; g < 6; g++) {
      const gy = y + 5 + rand() * (boardH - 10);
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(S, gy);
      ctx.stroke();
    }

    // Subtle staggered vertical board lap joint
    const seamX = ((i * 173 + 64) % (S - 60)) + 30;
    ctx.fillStyle = 'rgba(20, 25, 32, 0.22)';
    ctx.fillRect(seamX, y, 2, boardH);
  }

  return finalizeTexture(key, canvas, true, 1, 1);
}

/**
 * Crisp 512x512 fabric awning stripes with subtle canvas weave & fold shading for stands.
 */
export function awningStripeTexture(c1: string, c2: string): THREE.CanvasTexture {
  const key = `awning_stripe_${c1}_${c2}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const S = 512;
  const [canvas, ctx] = createCanvas(S, S);
  const stripes = 8;
  const stripeW = S / stripes;

  for (let i = 0; i < stripes; i++) {
    const x = i * stripeW;
    ctx.fillStyle = i % 2 === 0 ? c1 : c2;
    ctx.fillRect(x, 0, stripeW, S);

    // Soft fabric tension / rib shading along each stripe
    const grad = ctx.createLinearGradient(x, 0, x + stripeW, 0);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.12)');
    grad.addColorStop(0.25, 'rgba(255, 255, 255, 0.08)');
    grad.addColorStop(0.75, 'rgba(255, 255, 255, 0.04)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0.14)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, stripeW, S);
  }

  // Subtle woven canvas cross-hatch texture
  ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
  for (let y = 0; y < S; y += 4) {
    ctx.fillRect(0, y, S, 1);
  }
  ctx.fillStyle = 'rgba(0, 0, 0, 0.045)';
  for (let x = 0; x < S; x += 4) {
    ctx.fillRect(x, 0, 1, S);
  }

  // Soft vertical sun-fade & valance edge shadow
  const vGrad = ctx.createLinearGradient(0, 0, 0, S);
  vGrad.addColorStop(0, 'rgba(255, 255, 255, 0.1)');
  vGrad.addColorStop(0.85, 'rgba(0, 0, 0, 0)');
  vGrad.addColorStop(1, 'rgba(0, 0, 0, 0.22)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, S, S);

  return finalizeTexture(key, canvas, true, 1, 1);
}

/**
 * Dark slate chalkboard menu with warm hand-drawn chalk lettering & dusty slate texture.
 */
export function chalkboardMenuTexture(title: string, subtitle: string): THREE.CanvasTexture {
  const key = `chalkboard_menu_${title}_${subtitle}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const W = 512;
  const H = 256;
  const [canvas, ctx] = createCanvas(W, H);
  const rand = seededRand(1010 + hashString(title + subtitle));

  // Warm wooden chalkboard frame
  ctx.fillStyle = '#6f4526';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#4a2b14';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, W - 6, H - 6);

  // Dark slate board surface
  const pad = 16;
  ctx.fillStyle = '#1d2428';
  ctx.fillRect(pad, pad, W - pad * 2, H - pad * 2);

  // Soft erased chalk dust smudges across slate
  for (let i = 0; i < 24; i++) {
    const x = pad + rand() * (W - pad * 2);
    const y = pad + rand() * (H - pad * 2);
    const r = 24 + rand() * 58;
    const dust = ctx.createRadialGradient(x, y, 2, x, y, r);
    dust.addColorStop(0, 'rgba(220, 232, 230, 0.065)');
    dust.addColorStop(1, 'rgba(220, 232, 230, 0)');
    ctx.fillStyle = dust;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hand-drawn double chalk inner border
  ctx.strokeStyle = 'rgba(248, 244, 228, 0.72)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([10, 4]);
  ctx.strokeRect(pad + 10, pad + 10, W - (pad + 10) * 2, H - (pad + 10) * 2);
  ctx.setLineDash([]);

  // Corner chalk flourishes
  const corners = [
    [pad + 20, pad + 20],
    [W - pad - 20, pad + 20],
    [pad + 20, H - pad - 20],
    [W - pad - 20, H - pad - 20],
  ];
  ctx.fillStyle = '#ffd97d';
  for (const [cx, cy] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Auto-fit warm hand-drawn chalk title
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let titleSize = 46;
  while (titleSize > 22) {
    ctx.font = `italic 800 ${titleSize}px "Chalkboard SE", "Comic Sans MS", Georgia, serif`;
    if (ctx.measureText(title).width <= W - 88) break;
    titleSize -= 2;
  }

  ctx.save();
  ctx.shadowColor = 'rgba(255, 248, 220, 0.35)';
  ctx.shadowBlur = 4;
  ctx.fillStyle = '#fffaf0';
  ctx.fillText(title, W / 2, subtitle ? 96 : H / 2);
  ctx.restore();

  // Decorative chalk divider line
  if (subtitle) {
    ctx.strokeStyle = 'rgba(255, 217, 125, 0.75)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(W * 0.24, 134);
    ctx.lineTo(W * 0.76, 134);
    ctx.stroke();

    // Subtitle in warm pastel chalk gold
    let subSize = 28;
    while (subSize > 16) {
      ctx.font = `700 ${subSize}px "Chalkboard SE", "Comic Sans MS", Georgia, serif`;
      if (ctx.measureText(subtitle).width <= W - 92) break;
      subSize -= 2;
    }
    ctx.fillStyle = '#ffe18d';
    ctx.fillText(subtitle, W / 2, 174);
  }

  // Subtle chalk speckle over letters for authentic chalkboard grain
  for (let i = 0; i < 450; i++) {
    const x = pad + rand() * (W - pad * 2);
    const y = pad + rand() * (H - pad * 2);
    ctx.fillStyle = rand() > 0.5 ? 'rgba(29, 36, 40, 0.25)' : 'rgba(255, 250, 240, 0.14)';
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  return finalizeTexture(key, canvas, false);
}

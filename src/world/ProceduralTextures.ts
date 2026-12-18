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
  tex.anisotropy = 4;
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

/**
 * Lush Fortnite-style stylized bright green grass with subtle sunlit patches and tufts/blades.
 */
export function grassTexture(): THREE.CanvasTexture {
  const key = 'grass_stylized';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = createCanvas(256, 256);
  const rand = seededRand(101);

  // Vibrant stylized base green
  ctx.fillStyle = '#49c64f';
  ctx.fillRect(0, 0, 256, 256);

  // Soft sunlit & shaded organic blobs
  for (let i = 0; i < 36; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 18 + rand() * 34;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(116, 230, 82, 0.25)' : 'rgba(46, 158, 63, 0.22)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stylized grass tufts / blades
  for (let i = 0; i < 160; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const h = 6 + rand() * 9;
    const lean = (rand() - 0.5) * 6;
    ctx.strokeStyle = rand() > 0.45 ? '#6ee65f' : '#35a542';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + lean, y - h);
    ctx.stroke();
  }

  // Tiny cheerful clover / wildflower specks
  for (let i = 0; i < 12; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    ctx.fillStyle = rand() > 0.5 ? '#fff394' : '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(key, canvas, true, 1, 1);
}

/**
 * Clean dark asphalt with crisp white dashed lane markings.
 */
export function roadTexture(): THREE.CanvasTexture {
  const key = 'road_asphalt';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = createCanvas(256, 256);
  const rand = seededRand(202);

  // Clean stylized dark asphalt
  ctx.fillStyle = '#2f3542';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle asphalt grain
  for (let i = 0; i < 600; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Crisp light side edge lines
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.fillRect(10, 0, 5, 256);
  ctx.fillRect(241, 0, 5, 256);

  // Crisp white dashed center lane marking
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(123, 18, 10, 88);
  ctx.fillRect(123, 146, 10, 88);

  return finalizeTexture(key, canvas, true, 1, 1);
}

/**
 * Stylized light stone tiles for sidewalks and plazas.
 */
export function sidewalkTexture(): THREE.CanvasTexture {
  const key = 'sidewalk_tiles';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = createCanvas(256, 256);
  const rand = seededRand(303);

  ctx.fillStyle = '#dfe6ee';
  ctx.fillRect(0, 0, 256, 256);

  const tile = 64;
  for (let gx = 0; gx < 4; gx++) {
    for (let gy = 0; gy < 4; gy++) {
      const shade = 216 + Math.floor(rand() * 20);
      ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 10})`;
      ctx.fillRect(gx * tile + 2, gy * tile + 2, tile - 4, tile - 4);

      // Subtle bevel highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.fillRect(gx * tile + 2, gy * tile + 2, tile - 4, 3);
      ctx.fillRect(gx * tile + 2, gy * tile + 2, 3, tile - 4);
    }
  }

  // Grout lines
  ctx.strokeStyle = '#aab5c4';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 4; i++) {
    ctx.beginPath();
    ctx.moveTo(i * tile, 0);
    ctx.lineTo(i * tile, 256);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i * tile);
    ctx.lineTo(256, i * tile);
    ctx.stroke();
  }

  return finalizeTexture(key, canvas, true, 1, 1);
}

/**
 * Warm stylized wooden planks for the starting Shed & Lumber mill.
 */
export function woodPlankTexture(baseColor = '#a86939'): THREE.CanvasTexture {
  const key = `wood_plank_${baseColor}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = createCanvas(256, 256);
  const rand = seededRand(404 + baseColor.length * 17);

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 256);

  const plankH = 32;
  for (let row = 0; row < 8; row++) {
    const y = row * plankH;
    // Slight per-plank warm variation
    ctx.fillStyle = row % 2 === 0 ? 'rgba(255, 224, 180, 0.12)' : 'rgba(40, 18, 5, 0.12)';
    ctx.fillRect(0, y, 256, plankH);

    // Stylized wood grain streaks
    ctx.strokeStyle = 'rgba(55, 25, 8, 0.22)';
    ctx.lineWidth = 1.5;
    for (let g = 0; g < 4; g++) {
      const gy = y + 5 + rand() * (plankH - 10);
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(85, gy + (rand() - 0.5) * 6, 170, gy + (rand() - 0.5) * 6, 256, gy);
      ctx.stroke();
    }

    // Plank horizontal seam
    ctx.fillStyle = 'rgba(35, 16, 4, 0.55)';
    ctx.fillRect(0, y, 256, 2);

    // Staggered vertical plank joints + nail heads
    const jointX = ((row * 97 + 40) % 216) + 20;
    ctx.fillRect(jointX, y, 2, plankH);

    ctx.fillStyle = 'rgba(30, 18, 10, 0.55)';
    ctx.beginPath();
    ctx.arc(jointX - 6, y + 8, 2, 0, Math.PI * 2);
    ctx.arc(jointX - 6, y + plankH - 8, 2, 0, Math.PI * 2);
    ctx.arc(jointX + 8, y + 8, 2, 0, Math.PI * 2);
    ctx.arc(jointX + 8, y + plankH - 8, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(key, canvas, true, 1, 1);
}

/**
 * Stylized warm bricks with crisp mortar lines.
 */
export function brickTexture(color = '#c9563c'): THREE.CanvasTexture {
  const key = `brick_${color}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = createCanvas(256, 256);
  const rand = seededRand(505 + color.length * 13);

  // Mortar background
  ctx.fillStyle = '#d9cfc5';
  ctx.fillRect(0, 0, 256, 256);

  const brickW = 64;
  const brickH = 32;
  const mortar = 4;

  for (let row = 0; row < 8; row++) {
    const offset = (row % 2) * (brickW / 2);
    for (let col = -1; col < 5; col++) {
      const x = col * brickW + offset;
      const y = row * brickH;
      ctx.fillStyle = color;
      ctx.fillRect(x + mortar / 2, y + mortar / 2, brickW - mortar, brickH - mortar);

      // Stylized shade variation
      const alpha = (rand() - 0.5) * 0.22;
      ctx.fillStyle = alpha > 0 ? `rgba(255,235,210,${alpha})` : `rgba(30,10,5,${-alpha})`;
      ctx.fillRect(x + mortar / 2, y + mortar / 2, brickW - mortar, brickH - mortar);

      // Top highlight lip
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.fillRect(x + mortar / 2, y + mortar / 2, brickW - mortar, 3);
    }
  }

  return finalizeTexture(key, canvas, true, 1, 1);
}

/**
 * Glossy reflective-looking teal/blue corporate glass windows.
 */
export function skyscraperGlassTexture(tint = '#1c8db8'): THREE.CanvasTexture {
  const key = `skyscraper_glass_${tint}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = createCanvas(256, 256);

  // Dark metallic mullion frame
  ctx.fillStyle = '#182433';
  ctx.fillRect(0, 0, 256, 256);

  const cols = 4;
  const rows = 4;
  const cellW = 256 / cols;
  const cellH = 256 / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cellW + 5;
      const y = r * cellH + 5;
      const w = cellW - 10;
      const h = cellH - 10;

      // Glass gradient
      const grad = ctx.createLinearGradient(x, y, x + w, y + h);
      grad.addColorStop(0, '#7ce8ff');
      grad.addColorStop(0.35, tint);
      grad.addColorStop(1, '#0e3c5c');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, w, h);

      // Diagonal glossy reflection streak
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.beginPath();
      ctx.moveTo(x + 4, y);
      ctx.lineTo(x + 22, y);
      ctx.lineTo(x, y + 26);
      ctx.lineTo(x, y + 10);
      ctx.closePath();
      ctx.fill();

      // Occasional warm lit interior office window
      if ((r * 7 + c * 3) % 5 === 0) {
        ctx.fillStyle = 'rgba(255, 232, 145, 0.35)';
        ctx.fillRect(x + 2, y + h * 0.5, w - 4, h * 0.45);
      }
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
  grad.addColorStop(0, 'rgba(255,255,255,0.16)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 160);

  // Stylized neon border frame
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 140);

  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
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
 * Crisp checkered interior flooring for diners, shops, and lobbies.
 */
export function checkerFloorTexture(c1 = '#ffffff', c2 = '#23272f'): THREE.CanvasTexture {
  const key = `checker_${c1}_${c2}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = createCanvas(256, 256);
  const size = 64;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? c1 : c2;
      ctx.fillRect(x * size, y * size, size, size);
      // Subtle tile sheen
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(x * size + 2, y * size + 2, size - 4, 6);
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

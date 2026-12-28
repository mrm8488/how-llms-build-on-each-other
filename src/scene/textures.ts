import * as THREE from 'three';
import type { ArchModuleKind } from '../data/architectureModules';
import type { Region } from '../data/llmLineageData';

/**
 * Generates a tileable subtle brushed-stone / micro-machined slate bump texture.
 */
export function createBrushedBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const lum = 122 + ((Math.sin(y * 1.7) * 7 + Math.cos(y * 0.43) * 5) | 0);
    ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
    ctx.fillRect(0, y, size, 1);
  }
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 1600; i++) {
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    const v = 110 + Math.floor(rand() * 36);
    ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    ctx.fillRect(x, y, 2, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 10);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates an architectural blueprint / museum plinth floor grid texture.
 */
export function createDeckGridTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0c1220';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
  ctx.lineWidth = 1;
  const minor = size / 8;
  for (let i = 0; i <= 8; i++) {
    const p = i * minor + 0.5;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(0.75, 0.75, size - 1.5, size - 1.5);

  ctx.strokeStyle = 'rgba(203, 213, 225, 0.25)';
  ctx.lineWidth = 1.5;
  const c = 8;
  ctx.beginPath();
  ctx.moveTo(0, c);
  ctx.lineTo(0, 0);
  ctx.lineTo(c, 0);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 14);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates a soft rectangular-tinted radial contact shadow for grounding 3D model racks.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.5,
  );
  grad.addColorStop(0, 'rgba(2, 4, 10, 0.8)');
  grad.addColorStop(0.58, 'rgba(2, 4, 10, 0.36)');
  grad.addColorStop(1, 'rgba(2, 4, 10, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Creates a crisp architectural year plaque texture inlaid along the central spine.
 */
export function createYearPlaqueTexture(
  year: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#101829';
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = 'rgba(217, 179, 114, 0.55)';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, width - 20, height - 20);

  ctx.fillStyle = 'rgba(217, 179, 114, 0.75)';
  ctx.fillRect(28, height / 2 - 2, 34, 4);
  ctx.fillRect(width - 62, height / 2 - 2, 34, 4);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '600 108px "Outfit", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(year), width / 2, height / 2 + 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Creates a wide engraved terrace nameplate texture for the U.S. & Chinese ridges.
 */
export function createTerraceBannerTexture(
  title: string,
  subtitle: string,
  accentHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const width = 1024;
  const height = 192;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, width, height);

  ctx.fillStyle = accentHex;
  ctx.fillRect(40, 32, 88, 6);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 58px "Outfit", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 40, 96);

  ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
  ctx.font = '500 30px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(subtitle, 40, 152);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Functional architectural color palette for ML layer schematics (matte textbook palette).
 */
export const ARCH_DIAGRAM_COLORS: Record<
  ArchModuleKind,
  { bg: string; header: string; accent: string; line: string; bodyHex: number; accentHex: number }
> = {
  rope: {
    bg: '#141c2c',
    header: '#b47b2b',
    accent: '#f6c453',
    line: '#eab308',
    bodyHex: 0x263248,
    accentHex: 0xdca03c,
  },
  'dense-ffn': {
    bg: '#141d2c',
    header: '#475569',
    accent: '#cbd5e1',
    line: '#94a3b8',
    bodyHex: 0x283548,
    accentHex: 0x8da0b8,
  },
  gqa: {
    bg: '#101d32',
    header: '#2563a8',
    accent: '#7cc4fa',
    line: '#38bdf8',
    bodyHex: 0x1e3a5f,
    accentHex: 0x52a8eb,
  },
  mla: {
    bg: '#231624',
    header: '#a83c54',
    accent: '#fda4af',
    line: '#f43f5e',
    bodyHex: 0x4b2434,
    accentHex: 0xe2687e,
  },
  'sparse-attn': {
    bg: '#221520',
    header: '#b8324c',
    accent: '#fda4af',
    line: '#fb7185',
    bodyHex: 0x4d202d,
    accentHex: 0xe65c72,
  },
  sinks: {
    bg: '#121f36',
    header: '#2b5ca8',
    accent: '#93c5fd',
    line: '#60a5fa',
    bodyHex: 0x1f3961,
    accentHex: 0x67a6f2,
  },
  'output-gate': {
    bg: '#241a16',
    header: '#b85c24',
    accent: '#fdba74',
    line: '#fb923c',
    bodyHex: 0x4a2c1c,
    accentHex: 0xe88b48,
  },
  'ssm-mamba': {
    bg: '#0f2226',
    header: '#197978',
    accent: '#5eead4',
    line: '#2dd4bf',
    bodyHex: 0x17444a,
    accentHex: 0x3ec2b2,
  },
  'gated-deltanet': {
    bg: '#0e212b',
    header: '#157696',
    accent: '#67e8f9',
    line: '#22d3ee',
    bodyHex: 0x164154,
    accentHex: 0x3cc4dc,
  },
  kda: {
    bg: '#251a17',
    header: '#b85828',
    accent: '#fdba74',
    line: '#f97316',
    bodyHex: 0x4d2c1e,
    accentHex: 0xe8864b,
  },
  'moe-fine': {
    bg: '#23151d',
    header: '#a6344b',
    accent: '#fda4af',
    line: '#f43f5e',
    bodyHex: 0x4a202d,
    accentHex: 0xe05870,
  },
  'latent-moe': {
    bg: '#121c33',
    header: '#2b57ad',
    accent: '#93c5fd',
    line: '#60a5fa',
    bodyHex: 0x1e3562,
    accentHex: 0x5d9bf0,
  },
  'routing-bias': {
    bg: '#211c14',
    header: '#a87d1c',
    accent: '#fde047',
    line: '#eab308',
    bodyHex: 0x42351a,
    accentHex: 0xe0b636,
  },
  'quantile-router': {
    bg: '#24161e',
    header: '#a83450',
    accent: '#fda4af',
    line: '#fb7185',
    bodyHex: 0x4a2030,
    accentHex: 0xe66580,
  },
  'block-attnres': {
    bg: '#211626',
    header: '#8f3d7a',
    accent: '#f0abfc',
    line: '#e879f9',
    bodyHex: 0x402145,
    accentHex: 0xd678e8,
  },
  mtp: {
    bg: '#112130',
    header: '#1f709c',
    accent: '#7dd3fc',
    line: '#38bdf8',
    bodyHex: 0x1b3f57,
    accentHex: 0x56b6e8,
  },
};

function drawSchematicDiagram(
  ctx: CanvasRenderingContext2D,
  kind: ArchModuleKind,
  accent: string,
  line: string,
): void {
  // Diagram drawing zone: x = 22..490, y = 96..234
  const dx = 24;
  const dy = 96;
  const dw = 464;
  const dh = 136;

  // Recessed schematic panel background
  ctx.fillStyle = 'rgba(7, 11, 20, 0.72)';
  ctx.fillRect(dx, dy, dw, dh);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
  ctx.lineWidth = 2;
  ctx.strokeRect(dx, dy, dw, dh);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (kind) {
    case 'gqa': {
      // 8 Query heads converging into 2 shared KV heads
      ctx.font = '600 18px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < 8; i++) {
        const bx = dx + 22 + i * 32;
        ctx.fillStyle = accent;
        ctx.fillRect(bx, dy + 16, 22, 42);
        const kvIdx = i < 4 ? 0 : 1;
        const targetX = dx + 318 + kvIdx * 66 + 26;
        ctx.strokeStyle = 'rgba(124, 196, 250, 0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bx + 11, dy + 58);
        ctx.lineTo(bx + 11, dy + 80);
        ctx.lineTo(targetX, dy + 80);
        ctx.lineTo(targetX, dy + 58);
        ctx.stroke();
      }
      // Shared K / V blocks
      for (let k = 0; k < 2; k++) {
        const kx = dx + 318 + k * 66;
        ctx.fillStyle = '#0f2847';
        ctx.fillRect(kx, dy + 16, 52, 42);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(kx, dy + 16, 52, 42);
        ctx.fillStyle = '#e0f2fe';
        ctx.fillText(k === 0 ? 'K' : 'V', kx + 26, dy + 38);
      }
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '500 18px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('Q HEADS (GROUPED)', dx + 22, dy + 112);
      ctx.textAlign = 'right';
      ctx.fillStyle = accent;
      ctx.fillText('SHARED KV', dx + dw - 18, dy + 112);
      break;
    }

    case 'mla': {
      // Low-rank KV bottleneck compression trapezoid diagram: h -> W_DKV -> c_KV -> W_UK/V
      const cy = dy + dh * 0.5;
      ctx.fillStyle = 'rgba(244, 63, 94, 0.16)';
      ctx.strokeStyle = line;
      ctx.lineWidth = 2.5;
      // Left down-projection trapezoid
      ctx.beginPath();
      ctx.moveTo(dx + 32, cy - 44);
      ctx.lineTo(dx + 166, cy - 20);
      ctx.lineTo(dx + 166, cy + 20);
      ctx.lineTo(dx + 32, cy + 44);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Center compressed latent KV cache bar
      ctx.fillStyle = accent;
      ctx.fillRect(dx + 186, cy - 22, 92, 44);
      ctx.fillStyle = '#1f0b13';
      ctx.font = '700 22px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('c_KV', dx + 232, cy + 1);

      // Right up-projection trapezoid
      ctx.fillStyle = 'rgba(244, 63, 94, 0.16)';
      ctx.beginPath();
      ctx.moveTo(dx + 298, cy - 20);
      ctx.lineTo(dx + 432, cy - 44);
      ctx.lineTo(dx + 432, cy + 44);
      ctx.lineTo(dx + 298, cy + 20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = '600 17px "JetBrains Mono", monospace';
      ctx.fillText('W_DKV', dx + 98, cy);
      ctx.fillText('W_UK,V', dx + 364, cy);
      break;
    }

    case 'sparse-attn': {
      // 8x8 Causal Sparse Attention Matrix Grid (top-k highlighted tokens)
      const cell = 13;
      const gx = dx + 36;
      const gy = dy + 16;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          if (c > r) {
            ctx.fillStyle = 'rgba(30, 41, 59, 0.35)';
          } else if (c === r || c === 0 || (r + c * 3) % 4 === 0) {
            ctx.fillStyle = accent;
          } else {
            ctx.fillStyle = 'rgba(100, 116, 139, 0.28)';
          }
          ctx.fillRect(gx + c * (cell + 2), gy + r * (cell + 1), cell, cell - 1);
        }
      }
      ctx.fillStyle = '#f8fafc';
      ctx.font = '600 20px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('TOP-K SPARSE MASK', dx + 190, dy + 44);
      ctx.fillStyle = accent;
      ctx.font = '500 18px "JetBrains Mono", monospace';
      ctx.fillText('INDEXER -> SELECTED KV', dx + 190, dy + 82);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 16px "JetBrains Mono", monospace';
      ctx.fillText('O(L · k) LONG CONTEXT', dx + 190, dy + 112);
      break;
    }

    case 'sinks': {
      // Sliding Window Diagonal Band + Column-0 Attention Sink strip
      const cell = 13;
      const gx = dx + 36;
      const gy = dy + 16;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          if (c > r) {
            ctx.fillStyle = 'rgba(30, 41, 59, 0.32)';
          } else if (c === 0) {
            ctx.fillStyle = '#fbbf24'; // bright sink token column
          } else if (r - c <= 2) {
            ctx.fillStyle = accent; // local sliding window band
          } else {
            ctx.fillStyle = 'rgba(71, 85, 105, 0.25)';
          }
          ctx.fillRect(gx + c * (cell + 2), gy + r * (cell + 1), cell, cell - 1);
        }
      }
      ctx.fillStyle = '#fbbf24';
      ctx.font = '600 19px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('COL-0 LEARNED SINK', dx + 190, dy + 42);
      ctx.fillStyle = accent;
      ctx.fillText('128-TOK LOCAL WINDOW', dx + 190, dy + 80);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 16px "JetBrains Mono", monospace';
      ctx.fillText('BOUNDED KV FOOTPRINT', dx + 190, dy + 112);
      break;
    }

    case 'output-gate': {
      const cy = dy + dh * 0.5;
      ctx.strokeStyle = line;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(dx + 28, cy);
      ctx.lineTo(dx + 216, cy);
      ctx.moveTo(dx + 264, cy);
      ctx.lineTo(dx + 436, cy);
      ctx.stroke();

      // Attention box
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(dx + 34, cy - 28, 128, 56);
      ctx.strokeStyle = '#94a3b8';
      ctx.strokeRect(dx + 34, cy - 28, 128, 56);

      // Gate sigmoid multiplier circle (X)
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(dx + 240, cy, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1f1008';
      ctx.font = '700 28px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('×', dx + 240, cy + 1);

      // Output box
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(dx + 304, cy - 28, 128, 56);
      ctx.strokeStyle = accent;
      ctx.strokeRect(dx + 304, cy - 28, 128, 56);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '600 18px "JetBrains Mono", monospace';
      ctx.fillText('ATTN OUT', dx + 98, cy);
      ctx.fillText('σ(W_g·x)', dx + 368, cy);
      break;
    }

    case 'ssm-mamba': {
      // Structured State-Space recurrence box: x_t -> B -> [ h_t ↺ A ] -> C -> y_t
      const cy = dy + dh * 0.52;
      ctx.strokeStyle = line;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(dx + 26, cy);
      ctx.lineTo(dx + 436, cy);
      ctx.stroke();

      // Feedback loop over state matrix
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(dx + 286, cy - 28);
      ctx.lineTo(dx + 286, dy + 16);
      ctx.lineTo(dx + 174, dy + 16);
      ctx.lineTo(dx + 174, cy - 28);
      ctx.stroke();

      const boxes = [
        { x: dx + 42, w: 68, t: 'B(x)' },
        { x: dx + 150, w: 162, t: 'STATE h_t' },
        { x: dx + 350, w: 68, t: 'C(x)' },
      ];
      ctx.font = '700 20px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      boxes.forEach((b, i) => {
        ctx.fillStyle = i === 1 ? '#113a40' : '#162534';
        ctx.fillRect(b.x, cy - 28, b.w, 56);
        ctx.strokeStyle = i === 1 ? accent : line;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(b.x, cy - 28, b.w, 56);
        ctx.fillStyle = i === 1 ? accent : '#f8fafc';
        ctx.fillText(b.t, b.x + b.w / 2, cy);
      });
      ctx.fillStyle = accent;
      ctx.font = '600 16px "JetBrains Mono", monospace';
      ctx.fillText('A · h_{t-1}  (SSD RECURRENCE)', dx + 231, dy + 114);
      break;
    }

    case 'gated-deltanet':
    case 'kda': {
      // Fast-Weight State Matrix + Forget Gate alpha rail
      const gx = dx + 30;
      const gy = dy + 20;
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? accent : 'rgba(148, 163, 184, 0.3)';
          ctx.fillRect(gx + c * 24, gy + r * 22, 18, 16);
        }
      }
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 20px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        kind === 'kda' ? 'CHANNEL-GATED KDA' : 'GATED DELTA RULE',
        dx + 154,
        dy + 38,
      );
      ctx.fillStyle = accent;
      ctx.font = '600 18px "JetBrains Mono", monospace';
      ctx.fillText('S_t = α·S_{t-1} + β·k(v-Sk)', dx + 154, dy + 78);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 16px "JetBrains Mono", monospace';
      ctx.fillText('O(1) LINEAR RECURRENT STATE', dx + 154, dy + 112);
      break;
    }

    case 'dense-ffn': {
      // SwiGLU FFN: parallel Gate + Up -> multiply -> Down
      ctx.font = '600 18px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const drawBox = (x: number, y: number, w: number, h: number, label: string, hi = false) => {
        ctx.fillStyle = hi ? '#263850' : '#182436';
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = hi ? accent : '#64748b';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(x, y, w, h);
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(label, x + w / 2, y + h / 2);
      };

      drawBox(dx + 28, dy + 16, 132, 42, 'W_gate (SiLU)');
      drawBox(dx + 28, dy + 76, 132, 42, 'W_up');
      drawBox(dx + 214, dy + 42, 64, 50, '⊙', true);
      drawBox(dx + 324, dy + 36, 114, 62, 'W_down', true);

      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(dx + 160, dy + 37);
      ctx.lineTo(dx + 214, dy + 58);
      ctx.moveTo(dx + 160, dy + 97);
      ctx.lineTo(dx + 214, dy + 76);
      ctx.moveTo(dx + 278, dy + 67);
      ctx.lineTo(dx + 324, dy + 67);
      ctx.stroke();
      break;
    }

    case 'moe-fine': {
      // Router Gate -> Shared Expert + Parallel Routed Expert Blades (active vs inactive)
      ctx.fillStyle = '#1b263b';
      ctx.fillRect(dx + 22, dy + 92, 420, 28);
      ctx.strokeStyle = '#eab308';
      ctx.lineWidth = 2;
      ctx.strokeRect(dx + 22, dy + 92, 420, 28);
      ctx.fillStyle = '#fde68a';
      ctx.font = '700 17px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('TOP-K ROUTER GATE', dx + 232, dy + 106);

      // Shared Expert blade (wider, bright)
      ctx.fillStyle = accent;
      ctx.fillRect(dx + 26, dy + 16, 74, 60);
      ctx.fillStyle = '#240b12';
      ctx.font = '700 16px "JetBrains Mono", monospace';
      ctx.fillText('SHARED', dx + 63, dy + 46);

      // 8 parallel routed expert blades (3 active highlighted, 5 dark recessed)
      const activeIdx = new Set([1, 4, 6]);
      for (let i = 0; i < 8; i++) {
        const ex = dx + 118 + i * 40;
        const isAct = activeIdx.has(i);
        ctx.fillStyle = isAct ? line : '#1e293b';
        ctx.fillRect(ex, dy + 16, 28, 60);
        ctx.strokeStyle = isAct ? accent : '#475569';
        ctx.lineWidth = 2;
        ctx.strokeRect(ex, dy + 16, 28, 60);
      }
      break;
    }

    case 'latent-moe': {
      // Down-projection (4096->1024) -> Compact Latent Experts -> Up-projection (1024->4096)
      ctx.font = '700 16px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // Bottom & top projection bars
      ctx.fillStyle = '#1d3254';
      ctx.fillRect(dx + 24, dy + 94, 416, 26);
      ctx.fillRect(dx + 24, dy + 14, 416, 26);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.strokeRect(dx + 24, dy + 94, 416, 26);
      ctx.strokeRect(dx + 24, dy + 14, 416, 26);
      ctx.fillStyle = '#dbeafe';
      ctx.fillText('DOWN PROJ  4096 → 1024', dx + 232, dy + 107);
      ctx.fillText('UP PROJ    1024 → 4096', dx + 232, dy + 27);

      // Compact central latent expert blades
      for (let i = 0; i < 6; i++) {
        const ex = dx + 98 + i * 46;
        const active = i === 1 || i === 3 || i === 4;
        ctx.fillStyle = active ? accent : '#1e293b';
        ctx.fillRect(ex, dy + 48, 34, 38);
      }
      break;
    }

    case 'routing-bias':
    case 'quantile-router': {
      // Equalized Expert Load Bar Chart + Balance Threshold Line
      const heights = kind === 'routing-bias' ? [56, 62, 58, 60, 57, 61, 59, 60] : [54, 54, 54, 54, 54, 54, 54, 54];
      for (let i = 0; i < 8; i++) {
        const bx = dx + 38 + i * 49;
        const bh = heights[i];
        ctx.fillStyle = accent;
        ctx.fillRect(bx, dy + 92 - bh, 32, bh);
      }
      // Target balance threshold line
      ctx.strokeStyle = '#f8fafc';
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(dx + 26, dy + 34);
      ctx.lineTo(dx + dw - 26, dy + 34);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 17px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        kind === 'routing-bias' ? 'EXPERT LOAD + DYNAMIC BIAS' : 'QUANTILE SCORE BINNING',
        dx + dw / 2,
        dy + 114,
      );
      break;
    }

    case 'block-attnres': {
      // Cross-block weighted residual mixer arcs into Σ α_i H_i
      const cy = dy + 82;
      const blocks = ['H_1', 'H_2', 'H_3', 'H_4'];
      ctx.font = '700 18px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      blocks.forEach((b, i) => {
        const bx = dx + 32 + i * 74;
        ctx.fillStyle = '#2c1836';
        ctx.fillRect(bx, cy - 22, 54, 44);
        ctx.strokeStyle = line;
        ctx.lineWidth = 2;
        ctx.strokeRect(bx, cy - 22, 54, 44);
        ctx.fillStyle = '#f5d0fe';
        ctx.fillText(b, bx + 27, cy);

        // Residual arc to mixer
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(bx + 27, cy - 22);
        ctx.quadraticCurveTo((bx + 27 + dx + 386) / 2, dy + 6 + i * 4, dx + 386, cy - 26);
        ctx.stroke();
      });

      // Output Mixer node
      ctx.fillStyle = accent;
      ctx.fillRect(dx + 342, cy - 26, 92, 52);
      ctx.fillStyle = '#1f0b24';
      ctx.fillText('Σ α·H', dx + 388, cy);
      break;
    }

    case 'mtp': {
      // 3 stepped lookahead prediction heads (t+1, t+2, t+3)
      const heads = ['HEAD t+1', 'MTP t+2', 'MTP t+3'];
      ctx.font = '700 18px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      heads.forEach((h, i) => {
        const bx = dx + 34 + i * 138;
        const by = dy + 24;
        ctx.fillStyle = i === 0 ? '#1e3a5f' : '#122b42';
        ctx.fillRect(bx, by, 118, 56);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(bx, by, 118, 56);
        ctx.fillStyle = i === 0 ? '#ffffff' : accent;
        ctx.fillText(h, bx + 59, by + 28);
      });

      ctx.strokeStyle = line;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(dx + 93, dy + 80);
      ctx.lineTo(dx + 93, dy + 106);
      ctx.lineTo(dx + 369, dy + 106);
      ctx.lineTo(dx + 369, dy + 80);
      ctx.moveTo(dx + 231, dy + 80);
      ctx.lineTo(dx + 231, dy + 106);
      ctx.stroke();

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '600 16px "JetBrains Mono", monospace';
      ctx.fillText('PARALLEL FUTURE-TOKEN PREDICTION', dx + dw / 2, dy + 122);
      break;
    }

    case 'rope': {
      // Rotary Phase Pair blocks: R_θ(m) · Q, K
      const cy = dy + dh * 0.5;
      ctx.strokeStyle = line;
      ctx.lineWidth = 2.5;
      // Clean sine/cosine phase wave inside right panel
      ctx.beginPath();
      for (let x = 0; x <= 210; x += 6) {
        const px = dx + 228 + x;
        const py = cy + Math.sin((x / 210) * Math.PI * 4) * 34;
        if (x === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      ctx.fillStyle = '#241e12';
      ctx.fillRect(dx + 26, dy + 22, 180, 90);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(dx + 26, dy + 22, 180, 90);
      ctx.fillStyle = accent;
      ctx.font = '700 20px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('cos θ  -sin θ', dx + 116, dy + 50);
      ctx.fillText('sin θ   cos θ', dx + 116, dy + 84);
      break;
    }
  }
  ctx.restore();
}

/**
 * Generates a crisp textbook-style ML architecture faceplate CanvasTexture for a 3D neural layer block.
 */
export function createArchFaceplateTexture(
  kind: ArchModuleKind,
  shortTag: string,
  isAdopted: boolean,
  originRegion: Region,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const palette = ARCH_DIAGRAM_COLORS[kind];

  // Matte dark architectural panel fill
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, width, height);

  // Colored functional header bar
  ctx.fillStyle = palette.header;
  ctx.fillRect(0, 0, width, 74);

  // Subtle bottom rule under header
  ctx.fillStyle = palette.accent;
  ctx.fillRect(0, 74, width, 4);

  // Crisp outer engineering border (amber highlight border if adopted from another model!)
  ctx.strokeStyle = isAdopted ? '#fbbf24' : 'rgba(203, 213, 225, 0.35)';
  ctx.lineWidth = isAdopted ? 8 : 4;
  ctx.strokeRect(4, 4, width - 8, height - 8);

  // Origin region indicator square at left of header
  ctx.fillStyle = originRegion === 'us' ? '#60a5fa' : '#f87171';
  ctx.fillRect(22, 24, 14, 26);

  // Crisp module title text directly readable on the 3D model
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 34px "Outfit", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const titleText = shortTag.toUpperCase();
  ctx.fillText(titleText, 48, 39, isAdopted ? 348 : 440);

  // Compact "+ ADOPTED" engineering stamp if incorporated from another lab/model
  if (isAdopted) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.fillRect(width - 118, 18, 98, 38);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(width - 118, 18, 98, 38);
    ctx.fillStyle = '#fde68a';
    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('+ GRAFT', width - 69, 38);
  }

  // Authentic neural architecture vector schematic inside lower panel
  drawSchematicDiagram(ctx, kind, palette.accent, palette.line);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates a crisp "⊕" Residual Stream Add/Norm badge texture for Transformer skip connections.
 */
export function createResidualAddTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 42, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(size / 2 - 24, size / 2);
  ctx.lineTo(size / 2 + 24, size / 2);
  ctx.moveTo(size / 2, size / 2 - 24);
  ctx.lineTo(size / 2, size / 2 + 24);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates an architectural baseplate label texture ("TOKEN EMBEDDING" or "TECH MODULE").
 */
export function createBaseInputPlateTexture(
  label: string,
  region: Region,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const width = 512;
  const height = 128;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = region === 'us' ? '#3b82f6' : '#ef4444';
  ctx.fillRect(0, 0, width, 16);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 38px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, width / 2, 74);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

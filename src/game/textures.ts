import Phaser from 'phaser';

function drawPixelGrid(
  scene: Phaser.Scene,
  key: string,
  grid: string[],
  palette: Record<string, string>,
  scale = 3
) {
  if (scene.textures.exists(key)) return;
  const h = grid.length;
  const w = grid[0].length;
  const canvasTex = scene.textures.createCanvas(key, w * scale, h * scale);
  if (!canvasTex) return;
  const ctx = canvasTex.getContext();
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = grid[y][x];
      if (ch === '.' || !palette[ch]) continue;
      ctx.fillStyle = palette[ch];
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  canvasTex.refresh();
}

export function generateAllTextures(scene: Phaser.Scene) {
  // 1. Hero (Ranger/Mage hybrid) 12x12
  drawPixelGrid(
    scene,
    'hero',
    [
      '....GGGG....',
      '...GGGGGG...',
      '...YYSSYY...',
      '...SSKKSS...',
      '..BBBBBBBB..',
      '.BBGGGGGGGB.',
      '.SSGGGGGGSS.',
      '...BBBBBB...',
      '...BB..BB...',
      '..DD....DD..',
    ],
    {
      G: '#34d399', // emerald cloak
      Y: '#fbbf24', // hair/crown
      S: '#fde68a', // skin
      K: '#111827', // eyes
      B: '#1e3a8a', // armor
      D: '#78350f', // boots
    },
    3
  );

  // 2. Slime Enemy 10x8
  drawPixelGrid(
    scene,
    'slime',
    [
      '...RRRR...',
      '..RRRRRR..',
      '.RRWRRWRR.',
      '.RRKRRKRR.',
      'RRRRRRRRRR',
      'RRRRRRRRRR',
      '.RRRRRRRR.',
      '..DDDDDD..',
    ],
    {
      R: '#f43f5e',
      W: '#ffffff',
      K: '#111827',
      D: '#be123c',
    },
    3
  );

  // 3. Goblin Archer 10x10
  drawPixelGrid(
    scene,
    'goblin',
    [
      '..GGGGGG..',
      '.GGGGGGGG.',
      '.GGKGGKGG.',
      '..GGGGGG..',
      '.BBBBBBBB.',
      'BBGGGGGGGB',
      '..BBBBBB..',
      '..BB..BB..',
      '.DD....DD.',
    ],
    {
      G: '#84cc16',
      K: '#ef4444',
      B: '#713f12',
      D: '#422006',
    },
    3
  );

  // 4. Dark Mage 10x10
  drawPixelGrid(
    scene,
    'mage_enemy',
    [
      '....PP....',
      '...PPPP...',
      '..PPPPPP..',
      '..PPKKPP..',
      '.PPPPPPPP.',
      '.PPPPPPPP.',
      '..PPPPPP..',
      '..DD..DD..',
    ],
    {
      P: '#9333ea',
      K: '#fde047',
      D: '#3b0764',
    },
    3
  );

  // 5. Boss: Abyssal Demon Lord 16x16
  drawPixelGrid(
    scene,
    'boss',
    [
      '.YY..........YY.',
      '..YY..RRRR..YY..',
      '...YRRRRRRRRY...',
      '..RRRRRRRRRRRR..',
      '..RRWWRRRRWWRR..',
      '..RRKKRRRRKKRR..',
      '..RRRRRRRRRRRR..',
      '...RRRRYYRRRR...',
      '.DDRRRRRRRRRRDD.',
      'DDDRRRRRRRRRRDDD',
      'DD..RRRRRRRR..DD',
      '....RRRRRRRR....',
      '...RRR....RRR...',
      '..DDD......DDD..',
    ],
    {
      Y: '#f59e0b',
      R: '#dc2626',
      W: '#fef08a',
      K: '#000000',
      D: '#450a0a',
    },
    4
  );

  // 6. Bullets & Orbs
  drawPixelGrid(scene, 'bullet_player', ['..CC..', '.CWWC.', '.CWWC.', '..CC..'], { C: '#38bdf8', W: '#e0f2fe' }, 3);
  drawPixelGrid(scene, 'bullet_enemy', ['..RR..', '.RYYR.', '.RYYR.', '..RR..'], { R: '#ef4444', Y: '#fef08a' }, 3);
  drawPixelGrid(scene, 'bullet_boss', ['.PP.', 'PWWP', 'PWWP', '.PP.'], { P: '#e879f9', W: '#ffffff' }, 4);
  drawPixelGrid(scene, 'skill_orb', ['.GG.', 'GWWG', 'GWWG', '.GG.'], { G: '#34d399', W: '#ffffff' }, 4);

  // 7. Coin & Heart & Chest & Portal
  drawPixelGrid(scene, 'coin', ['.YY.', 'YWWY', 'YWWY', '.YY.'], { Y: '#facc15', W: '#fef9c3' }, 3);
  drawPixelGrid(
    scene,
    'heart',
    ['.RR..RR.', 'RRRRRRRR', 'RRRRRRRR', '.RRRRRR.', '..RRRR..', '...RR...'],
    { R: '#fb7185' },
    3
  );
  drawPixelGrid(
    scene,
    'chest',
    ['YYYYYYYY', 'YBBBBBBY', 'YYYYYYYY', 'YBBYYBBY', 'YBBBBBBY', 'YYYYYYYY'],
    { Y: '#f59e0b', B: '#78350f' },
    4
  );
  drawPixelGrid(
    scene,
    'portal',
    ['..CCCC..', '.CWWWWC.', 'CWPPPPWC', 'CWPPPPWC', '.CWWWWC.', '..CCCC..'],
    { C: '#22d3ee', W: '#cffafe', P: '#a855f7' },
    6
  );

  // 8. Floor & Wall tiles (32x32)
  if (!scene.textures.exists('floor_tile')) {
    const f = scene.textures.createCanvas('floor_tile', 32, 32);
    if (f) {
      const ctx = f.getContext();
      ctx.fillStyle = '#1e1b2e';
      ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = '#26223a';
      ctx.fillRect(1, 1, 30, 30);
      ctx.fillStyle = '#2d2846';
      ctx.fillRect(4, 4, 4, 4);
      ctx.fillRect(20, 18, 4, 4);
      f.refresh();
    }
  }
  if (!scene.textures.exists('wall_tile')) {
    const w = scene.textures.createCanvas('wall_tile', 32, 32);
    if (w) {
      const ctx = w.getContext();
      ctx.fillStyle = '#0f0d1a';
      ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = '#3b3355';
      ctx.fillRect(2, 2, 28, 24);
      ctx.fillStyle = '#4c426e';
      ctx.fillRect(2, 2, 28, 6);
      w.refresh();
    }
  }
}

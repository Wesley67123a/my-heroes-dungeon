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
    const row = grid[y];
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      if (!ch || ch === '.' || !palette[ch]) continue;
      ctx.fillStyle = palette[ch];
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  canvasTex.refresh();
}

export function generateAllTextures(scene: Phaser.Scene) {
  // 1. Hero (14x14, 2 frames) - outlined emerald cloak, golden crown/goggles, shading
  const heroPalette = {
    O: '#0b0f19', // outline
    G: '#10b981', // cloak mid
    L: '#6ee7b7', // cloak highlight
    C: '#047857', // cloak shadow
    Y: '#fbbf24', // crown/hair
    H: '#fef08a', // crown highlight
    S: '#fde68a', // skin
    K: '#111827', // eyes
    B: '#2563eb', // armor
    N: '#1e3a8a', // armor shadow
    D: '#92400e', // boots
  };

  drawPixelGrid(
    scene,
    'hero_0',
    [
      '....OOOOOO....',
      '...OLLLLLLO...',
      '..OLGGGGGGGO..',
      '..OGYYHHYYGO..',
      '..OGSSKKSSGO..',
      '.OOCBBBBBBCOO.',
      '.OBBLGGGGLBBO.',
      '.OSSGGGGGGSSO.',
      '..OCNNNNNNCO..',
      '..OOBBBBBBOO..',
      '...OBB..BBO...',
      '...ODD..DDO...',
      '..OODDO.ODDO..',
      '..OOOO..OOOO..',
    ],
    heroPalette,
    3
  );

  drawPixelGrid(
    scene,
    'hero_1',
    [
      '..............',
      '....OOOOOO....',
      '...OLLLLLLO...',
      '..OLGGGGGGGO..',
      '..OGYYHHYYGO..',
      '..OGSSKKSSGO..',
      '.OOCBBBBBBCOO.',
      '.OBBLGGGGLBBO.',
      '.OSSGGGGGGSSO.',
      '..OCNNNNNNCO..',
      '..OOBBBBBBOO..',
      '..ODD....DDO..',
      '.OODDO..ODDO..',
      '.OOOO....OOOO.',
    ],
    heroPalette,
    3
  );

  // 2. Slime (12x10, 2 frames) - glossy jelly with specular highlight
  const slimePalette = {
    O: '#3b0718',
    R: '#f43f5e',
    H: '#fda4af',
    W: '#ffffff',
    K: '#111827',
    D: '#be123c',
  };

  drawPixelGrid(
    scene,
    'slime_0',
    [
      '...OOOOOO...',
      '..OHHRRRRO..',
      '.OHWRRRRRRO.',
      '.ORRWWRRWRO.',
      'ORRRWKRRWKRO',
      'ORRRRRRRRRRO',
      'ORRRRRRRRRRO',
      'ODDDDDDDDDDO',
      '.ODDDDDDDDO.',
      '..OOOOOOOO..',
    ],
    slimePalette,
    3
  );

  drawPixelGrid(
    scene,
    'slime_1',
    [
      '............',
      '..OOOOOOOO..',
      '.OHHRRRRRRO.',
      'OHWRRRRRRRRO',
      'ORRWWRRRWWRO',
      'ORRRWKRRWKRO',
      'ORRRRRRRRRRO',
      'ODDDDDDDDDDO',
      'ODDDDDDDDDDO',
      '.OOOOOOOOOO.',
    ],
    slimePalette,
    3
  );

  // 3. Goblin Archer (12x12, 2 frames)
  const goblinPalette = {
    O: '#142608',
    G: '#84cc16',
    L: '#bef264',
    C: '#4d7c0f',
    K: '#ef4444',
    W: '#fef08a',
    B: '#92400e',
    D: '#451a03',
    S: '#cbd5e1', // bow/metal
  };

  drawPixelGrid(
    scene,
    'goblin_0',
    [
      '..OOOOOOOO..',
      '.OLGGGGGGCO.',
      'OOGGKWGGKGOO',
      '.OOGGGGGGOO.',
      '..OCCBBCCO..',
      '.OBBGGGGGBS.',
      '.OBBGGGGGBS.',
      '..OBBBBBBS..',
      '...OB..BO...',
      '...OD..DO...',
      '..OOD..DOO..',
      '..OOO..OOO..',
    ],
    goblinPalette,
    3
  );

  drawPixelGrid(
    scene,
    'goblin_1',
    [
      '............',
      '..OOOOOOOO..',
      '.OLGGGGGGCO.',
      'OOGGKWGGKGOO',
      '.OOGGGGGGOO.',
      '..OCCBBCCO..',
      '.OBBGGGGGBS.',
      '.OBBGGGGGBS.',
      '..OBBBBBBS..',
      '..OD....DO..',
      '.OOD....DOO.',
      '.OOO....OOO.',
    ],
    goblinPalette,
    3
  );

  // 4. Dark Mage (12x12, 2 frames) - pointed wizard hat, glowing eyes, floating robe
  const magePalette = {
    O: '#1e0638',
    P: '#9333ea',
    L: '#c084fc',
    D: '#4c1d95',
    K: '#fde047',
    W: '#ffffff',
  };

  drawPixelGrid(
    scene,
    'mage_enemy_0',
    [
      '.....OO.....',
      '....OLPO....',
      '...OPLPPO...',
      '..OPLPPPPO..',
      '.OOOPPPPOOO.',
      '..OOPKKPOO..',
      '..OPWKWPPO..',
      '.ODPPPPPPDO.',
      '.ODPPPPPPDO.',
      '..ODDDDDDO..',
      '..ODD..DDO..',
      '...OO..OO...',
    ],
    magePalette,
    3
  );

  drawPixelGrid(
    scene,
    'mage_enemy_1',
    [
      '....OO......',
      '...OLPO.....',
      '...OPLPPO...',
      '..OPLPPPPO..',
      '.OOOPPPPOOO.',
      '..OOPKKPOO..',
      '..OPWKWPPO..',
      '.ODPPPPPPDO.',
      '.ODDPPPPDDDO',
      '..ODDDDDDO..',
      '...ODD.DDO..',
      '....OO.OO...',
    ],
    magePalette,
    3
  );

  // 5. Boss: Abyssal Demon Lord (18x18, 2 frames, scale 4 -> 72x72)
  const bossPalette = {
    O: '#1a0308',
    Y: '#f59e0b',
    H: '#fef08a',
    R: '#dc2626',
    L: '#f87171',
    D: '#7f1d1d',
    W: '#ffffff',
    K: '#000000',
    P: '#c026d3', // chest core
  };

  drawPixelGrid(
    scene,
    'boss_0',
    [
      '.OO............OO.',
      '.OYYO........OYYO.',
      '..OYYO..OO..OYYO..',
      '...OYHORRRROHYO...',
      '..OORRRRRRRRRROO..',
      '..ORRLRRRRRRLRRO..',
      '..ORWWKRRRRKWWRO..',
      '..ORRRRRRRRRRRRO..',
      '...ORRRRYHYRRRRO..',
      '.OODRRRRPPPRRRRDOO',
      'ODDRRRRRPWPRRRRRDO',
      'ODDRRRRRPPPRRRRRDO',
      'OD..ORRRRRRRRO..DO',
      '....ORRRDDDRRO....',
      '...ORRRROORRRRO...',
      '...ODDD....DDDO...',
      '..OODDO....ODDOO..',
      '..OOOO......OOOO..',
    ],
    bossPalette,
    4
  );

  drawPixelGrid(
    scene,
    'boss_1',
    [
      '.OO............OO.',
      '.OHYO........OYHO.',
      '..OYYO.OOOO.OYYO..',
      '...OYHORRRROHYO...',
      '..OORRRRRRRRRROO..',
      '..ORRLRRRRRRLRRO..',
      '..ORWWKRRRRKWWRO..',
      '..ORRRRRRRRRRRRO..',
      '...ORRRRYHYRRRRO..',
      'OODDRRRRWPRRRRRDOO',
      'ODDRRRRRPPPRRRRRDO',
      'ODDRRRRRWPRRRRRDDO',
      'OD..ORRRRRRRRO..DO',
      '....ORRRDDDRRO....',
      '...ORRRROORRRRO...',
      '..ODDD......DDDO..',
      '.OODDO......ODDOO.',
      '.OOOO........OOOO.',
    ],
    bossPalette,
    4
  );

  // 6. High-Contrast Directional & Glowing Danmaku Bullets
  // Player arrow (pointing right by default, rotated in-game)
  drawPixelGrid(
    scene,
    'bullet_player',
    [
      '....CCC...',
      '.CCWWWWCC.',
      'CWWWWWWWWC',
      '.CCWWWWCC.',
      '....CCC...',
    ],
    { C: '#0ea5e9', W: '#e0f2fe' },
    3
  );

  drawPixelGrid(
    scene,
    'bullet_player_crit',
    [
      '....OOO...',
      '.OOYYYYOO.',
      'OYYWWWWYYO',
      '.OOYYYYOO.',
      '....OOO...',
    ],
    { O: '#f97316', Y: '#facc15', W: '#ffffff' },
    3
  );

  // Skill orb (8x8 emerald star)
  drawPixelGrid(
    scene,
    'skill_orb',
    [
      '...GG...',
      '..GWWG..',
      '.GWWWWG.',
      'GWWSSWWG',
      'GWWSSWWG',
      '.GWWWWG.',
      '..GWWG..',
      '...GG...',
    ],
    { G: '#10b981', W: '#a7f3d0', S: '#ffffff' },
    3
  );

  // Enemy directional kunai/firebolt (pointing right)
  drawPixelGrid(
    scene,
    'bullet_enemy',
    [
      '...RRR...',
      '.RRYYYR..',
      'RYYWWWWR.',
      '.RRYYYR..',
      '...RRR...',
    ],
    { R: '#ef4444', Y: '#fbbf24', W: '#ffffff' },
    3
  );

  // Enemy homing purple orb (6x6)
  drawPixelGrid(
    scene,
    'bullet_enemy_orb',
    [
      '.PPPP.',
      'PLWWLP',
      'PWWWWP',
      'PWWWWP',
      'PLWWLP',
      '.PPPP.',
    ],
    { P: '#9333ea', L: '#e879f9', W: '#ffffff' },
    3
  );

  // Boss abyssal orb (7x7)
  drawPixelGrid(
    scene,
    'bullet_boss',
    [
      '..PPP..',
      '.PLWLP.',
      'PLWWWLP',
      'PWWWWWP',
      'PLWWWLP',
      '.PLWLP.',
      '..PPP..',
    ],
    { P: '#c026d3', L: '#f0abfc', W: '#ffffff' },
    3
  );

  // Boss lotus petal (directional 8x5)
  drawPixelGrid(
    scene,
    'bullet_boss_petal',
    [
      '..RRRR..',
      '.RWWWWC.',
      'RWWSSWWR',
      '.RWWWWC.',
      '..RRRR..',
    ],
    { R: '#e11d48', C: '#fb7185', W: '#ffe4e6', S: '#ffffff' },
    3
  );

  // 7. Pickups, Chest & Portal
  drawPixelGrid(
    scene,
    'coin',
    [
      '.OOOO.',
      'OYYYYO',
      'OYWWYO',
      'OYWYYO',
      'OYYYYO',
      '.OOOO.',
    ],
    { O: '#78350f', Y: '#facc15', W: '#fef9c3' },
    3
  );

  drawPixelGrid(
    scene,
    'heart',
    [
      '.OO..OO.',
      'ORROORRO',
      'ORWRRRRO',
      'ORRRRRRO',
      '.ORRRRO.',
      '..ORRO..',
      '...OO...',
    ],
    { O: '#4c0519', R: '#fb7185', W: '#ffe4e6' },
    3
  );

  drawPixelGrid(
    scene,
    'chest',
    [
      '.OOOOOOOO.',
      'OYYYYYYYYO',
      'OYBBBBBBYO',
      'OYYYYYYYYO',
      'OYBBWWBBYO',
      'OYBBBBBBYO',
      'OYYYYYYYYO',
      '.OOOOOOOO.',
    ],
    { O: '#271303', Y: '#f59e0b', B: '#78350f', W: '#fef08a' },
    4
  );

  drawPixelGrid(
    scene,
    'portal',
    [
      '...CCCC...',
      '.CCWWWWCC.',
      '.CWPPPPWC.',
      'CWPPWWPPWC',
      'CWPPWWPPWC',
      '.CWPPPPWC.',
      '.CCWWWWCC.',
      '...CCCC...',
    ],
    { C: '#06b6d4', W: '#cffafe', P: '#9333ea' },
    5
  );

  // 8. Dungeon Torches (8x12, 2 frames)
  const torchPalette = {
    O: '#1c1008',
    B: '#78350f',
    M: '#94a3b8',
    R: '#ef4444',
    Y: '#facc15',
    W: '#fef9c3',
  };
  drawPixelGrid(
    scene,
    'torch_0',
    [
      '...WW...',
      '..YWWY..',
      '..RYYR..',
      '.ORYYRO.',
      '..ORRO..',
      '..OMMO..',
      '...OBO..',
      '...OBO..',
      '...OBO..',
      '...OOO..',
    ],
    torchPalette,
    3
  );
  drawPixelGrid(
    scene,
    'torch_1',
    [
      '..WW....',
      '..YWWY..',
      '.ORYYR..',
      '..RYYRO.',
      '..ORRO..',
      '..OMMO..',
      '...OBO..',
      '...OBO..',
      '...OBO..',
      '...OOO..',
    ],
    torchPalette,
    3
  );

  // 9. Varied Floor Tiles (4 stone variants, 32x32)
  for (let v = 0; v < 4; v++) {
    const key = `floor_tile_${v}`;
    if (scene.textures.exists(key)) continue;
    const f = scene.textures.createCanvas(key, 32, 32);
    if (!f) continue;
    const ctx = f.getContext();
    // Base mortar
    ctx.fillStyle = '#151221';
    ctx.fillRect(0, 0, 32, 32);
    // Stone slab
    ctx.fillStyle = v === 2 ? '#231f36' : '#1f1b30';
    ctx.fillRect(1, 1, 30, 30);
    // Top/left subtle bevel highlight
    ctx.fillStyle = '#2b2642';
    ctx.fillRect(1, 1, 30, 2);
    ctx.fillRect(1, 1, 2, 30);
    // Bottom/right subtle shadow
    ctx.fillStyle = '#171426';
    ctx.fillRect(1, 29, 30, 2);
    ctx.fillRect(29, 1, 2, 30);

    if (v === 1) {
      // Stone crack
      ctx.fillStyle = '#13101e';
      ctx.fillRect(8, 10, 6, 2);
      ctx.fillRect(14, 12, 4, 2);
      ctx.fillRect(18, 14, 2, 4);
    } else if (v === 2) {
      // Subtle moss / rune speck
      ctx.fillStyle = '#2d3a3a';
      ctx.fillRect(4, 22, 4, 4);
      ctx.fillRect(8, 24, 2, 2);
    } else if (v === 3) {
      // Split flagstone
      ctx.fillStyle = '#151221';
      ctx.fillRect(15, 1, 2, 30);
      ctx.fillStyle = '#2a2540';
      ctx.fillRect(17, 1, 2, 30);
    }
    f.refresh();
  }

  // 10. 3D-feel Wall Tile (32x32)
  if (!scene.textures.exists('wall_tile')) {
    const w = scene.textures.createCanvas('wall_tile', 32, 32);
    if (w) {
      const ctx = w.getContext();
      ctx.fillStyle = '#0b0914';
      ctx.fillRect(0, 0, 32, 32);
      // Top cap
      ctx.fillStyle = '#4b416e';
      ctx.fillRect(1, 1, 30, 8);
      ctx.fillStyle = '#62568c';
      ctx.fillRect(1, 1, 30, 2);
      // Brick face
      ctx.fillStyle = '#2e2745';
      ctx.fillRect(1, 9, 30, 20);
      // Mortar lines
      ctx.fillStyle = '#191529';
      ctx.fillRect(1, 18, 30, 2);
      ctx.fillRect(15, 9, 2, 9);
      ctx.fillRect(7, 20, 2, 9);
      ctx.fillRect(23, 20, 2, 9);
      w.refresh();
    }
  }

  // 11. VFX Utility Textures: shadow_oval, pixel_particle, glow_soft
  if (!scene.textures.exists('shadow_oval')) {
    const s = scene.textures.createCanvas('shadow_oval', 28, 12);
    if (s) {
      const ctx = s.getContext();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath();
      ctx.ellipse(14, 6, 12, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      s.refresh();
    }
  }

  if (!scene.textures.exists('pixel_particle')) {
    const p = scene.textures.createCanvas('pixel_particle', 4, 4);
    if (p) {
      const ctx = p.getContext();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 4, 4);
      p.refresh();
    }
  }

  if (!scene.textures.exists('glow_soft')) {
    const g = scene.textures.createCanvas('glow_soft', 64, 64);
    if (g) {
      const ctx = g.getContext();
      const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
      grad.addColorStop(0.4, 'rgba(255, 255, 255, 0.28)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);
      g.refresh();
    }
  }

  // 12. Atmospheric Dungeon Vignette (800x540)
  if (!scene.textures.exists('vignette_overlay')) {
    const v = scene.textures.createCanvas('vignette_overlay', 800, 540);
    if (v) {
      const ctx = v.getContext();
      const grad = ctx.createRadialGradient(400, 270, 170, 400, 270, 480);
      grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      grad.addColorStop(0.7, 'rgba(5, 3, 12, 0.25)');
      grad.addColorStop(1, 'rgba(5, 3, 12, 0.62)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 800, 540);
      v.refresh();
    }
  }
}

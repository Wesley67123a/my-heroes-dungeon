import Phaser from 'phaser';
import { generateAllTextures } from './textures';
import { sfx } from './sound';

interface EnemyData {
  hp: number;
  maxHp: number;
  speed: number;
  type: 'slime' | 'goblin' | 'mage' | 'boss';
  fireTimer: number;
  phase?: number;
  bossAngle?: number;
}

export class DungeonScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite;
  private walls!: Phaser.Physics.Arcade.StaticGroup;
  private enemies!: Phaser.Physics.Arcade.Group;
  private playerBullets!: Phaser.Physics.Arcade.Group;
  private enemyBullets!: Phaser.Physics.Arcade.Group;
  private pickups!: Phaser.Physics.Arcade.Group;
  private portal?: Phaser.Physics.Arcade.Sprite;
  private chest?: Phaser.Physics.Arcade.Sprite;

  // Player stats
  private hp = 100;
  private maxHp = 100;
  private level = 1;
  private xp = 0;
  private xpToNext = 50;
  private atk = 18;
  private coins = 0;
  private speed = 210;
  private isInvuln = false;
  private isDashing = false;
  private overdriveUntil = 0;

  // Room state
  private roomIndex = 1;
  private readonly maxRooms = 5;
  private roomCleared = false;
  private gameOver = false;

  // Cooldowns (ms)
  private lastFire = 0;
  private dashCd = 0;
  private skill1Cd = 0;
  private skill2Cd = 0;
  private skill3Cd = 0;

  // Input state
  private joyVec = new Phaser.Math.Vector2(0, 0);
  private joyPointerId: number | null = null;
  private joyOrigin = new Phaser.Math.Vector2(0, 0);
  private isAttackHeld = false;
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys?: Record<string, Phaser.Input.Keyboard.Key>;

  // UI elements
  private hudHpBar!: Phaser.GameObjects.Graphics;
  private hudXpBar!: Phaser.GameObjects.Graphics;
  private hudText!: Phaser.GameObjects.Text;
  private bossBarBg!: Phaser.GameObjects.Graphics;
  private bossBarFill!: Phaser.GameObjects.Graphics;
  private bossNameText!: Phaser.GameObjects.Text;
  private joyBase!: Phaser.GameObjects.Arc;
  private joyThumb!: Phaser.GameObjects.Arc;
  private cdTexts: Record<string, Phaser.GameObjects.Text> = {};

  private readonly roomW = 800;
  private readonly roomH = 540;

  constructor() {
    super('DungeonScene');
  }

  create() {
    generateAllTextures(this);

    this.physics.world.setBounds(0, 0, this.roomW, this.roomH);
    this.cameras.main.setBackgroundColor('#12101c');

    this.buildRoomFloorAndWalls();

    this.playerBullets = this.physics.add.group({ maxSize: 120 });
    this.enemyBullets = this.physics.add.group({ maxSize: 240 });
    this.enemies = this.physics.add.group();
    this.pickups = this.physics.add.group();

    this.player = this.physics.add.sprite(this.roomW / 2, this.roomH - 90, 'hero');
    this.player.setCollideWorldBounds(true);
    this.player.setDepth(10);
    this.player.setSize(24, 24);

    this.physics.add.collider(this.player, this.walls);
    this.physics.add.collider(this.enemies, this.walls);
    this.physics.add.collider(this.playerBullets, this.walls, (b) => b.destroy());
    this.physics.add.collider(this.enemyBullets, this.walls, (b) => b.destroy());

    this.physics.add.overlap(this.playerBullets, this.enemies, this.onPlayerBulletHitEnemy, undefined, this);
    this.physics.add.overlap(this.player, this.enemyBullets, this.onEnemyBulletHitPlayer, undefined, this);
    this.physics.add.overlap(this.player, this.enemies, this.onPlayerTouchEnemy, undefined, this);
    this.physics.add.overlap(this.player, this.pickups, this.onPickup, undefined, this);

    this.setupKeyboard();
    this.createHUDAndTouchControls();
    this.startRoom(1);
  }

  private buildRoomFloorAndWalls() {
    for (let x = 0; x < this.roomW; x += 32) {
      for (let y = 0; y < this.roomH; y += 32) {
        this.add.image(x + 16, y + 16, 'floor_tile').setDepth(0);
      }
    }
    this.walls = this.physics.add.staticGroup();
    for (let x = 0; x < this.roomW; x += 32) {
      this.walls.create(x + 16, 16, 'wall_tile').setDepth(2).refreshBody();
      this.walls.create(x + 16, this.roomH - 16, 'wall_tile').setDepth(2).refreshBody();
    }
    for (let y = 32; y < this.roomH - 32; y += 32) {
      this.walls.create(16, y + 16, 'wall_tile').setDepth(2).refreshBody();
      this.walls.create(this.roomW - 16, y + 16, 'wall_tile').setDepth(2).refreshBody();
    }
  }

  private setupKeyboard() {
    if (!this.input.keyboard) return;
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = {
      W: this.input.keyboard.addKey('W'),
      A: this.input.keyboard.addKey('A'),
      S: this.input.keyboard.addKey('S'),
      D: this.input.keyboard.addKey('D'),
      SPACE: this.input.keyboard.addKey('SPACE'),
      J: this.input.keyboard.addKey('J'),
      K: this.input.keyboard.addKey('K'),
      L: this.input.keyboard.addKey('L'),
      U: this.input.keyboard.addKey('U'),
    };
    this.keys.SPACE.on('down', () => this.triggerDash());
    this.keys.K.on('down', () => this.triggerSkill1());
    this.keys.L.on('down', () => this.triggerSkill2());
    this.keys.U.on('down', () => this.triggerSkill3());
  }

  private createHUDAndTouchControls() {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.roomW, this.roomH);

    // Top-left HUD
    this.hudHpBar = this.add.graphics().setDepth(100).setScrollFactor(0);
    this.hudXpBar = this.add.graphics().setDepth(100).setScrollFactor(0);
    this.hudText = this.add
      .text(18, 44, '', { fontSize: '13px', color: '#e2e8f0', fontStyle: 'bold', stroke: '#000', strokeThickness: 3 })
      .setDepth(100)
      .setScrollFactor(0);

    // Boss HP Bar (top center, hidden unless Boss)
    this.bossBarBg = this.add.graphics().setDepth(100).setScrollFactor(0).setVisible(false);
    this.bossBarFill = this.add.graphics().setDepth(101).setScrollFactor(0).setVisible(false);
    this.bossNameText = this.add
      .text(this.roomW / 2, 16, '深渊魔王 · 玛尔斯', {
        fontSize: '15px',
        color: '#fca5a5',
        fontStyle: 'bold',
        stroke: '#000',
        strokeThickness: 4,
      })
      .setOrigin(0.5, 0)
      .setDepth(102)
      .setScrollFactor(0)
      .setVisible(false);

    // Virtual Joystick (left side)
    this.joyBase = this.add.circle(100, this.roomH - 100, 48, 0xffffff, 0.12).setDepth(90).setStrokeStyle(2, 0xffffff, 0.3);
    this.joyThumb = this.add.circle(100, this.roomH - 100, 22, 0x38bdf8, 0.55).setDepth(91);

    this.input.addPointer(3);
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.x < this.roomW * 0.5 && this.joyPointerId === null) {
        this.joyPointerId = p.id;
        this.joyOrigin.set(p.x, p.y);
        this.joyBase.setPosition(p.x, p.y).setAlpha(1);
        this.joyThumb.setPosition(p.x, p.y).setAlpha(1);
      }
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.id === this.joyPointerId) {
        const dx = p.x - this.joyOrigin.x;
        const dy = p.y - this.joyOrigin.y;
        const dist = Math.hypot(dx, dy);
        const maxDist = 42;
        if (dist > 0) {
          const clamped = Math.min(dist, maxDist);
          const nx = dx / dist;
          const ny = dy / dist;
          this.joyThumb.setPosition(this.joyOrigin.x + nx * clamped, this.joyOrigin.y + ny * clamped);
          this.joyVec.set(nx * (clamped / maxDist), ny * (clamped / maxDist));
        }
      }
    });
    const resetJoy = (p: Phaser.Input.Pointer) => {
      if (p.id === this.joyPointerId) {
        this.joyPointerId = null;
        this.joyVec.set(0, 0);
        this.joyBase.setPosition(100, this.roomH - 100);
        this.joyThumb.setPosition(100, this.roomH - 100);
      }
    };
    this.input.on('pointerup', resetJoy);
    this.input.on('pointercancel', resetJoy);

    // Right side Action Buttons
    this.createActionButton(this.roomW - 76, this.roomH - 76, 36, 0x38bdf8, '普攻', () => {
      this.isAttackHeld = true;
    }, () => {
      this.isAttackHeld = false;
    });

    this.createActionButton(this.roomW - 154, this.roomH - 58, 25, 0xfbbf24, '冲刺', () => this.triggerDash(), undefined, 'dash');
    this.createActionButton(this.roomW - 144, this.roomH - 122, 24, 0x34d399, '散射', () => this.triggerSkill1(), undefined, 's1');
    this.createActionButton(this.roomW - 88, this.roomH - 154, 24, 0xa855f7, '星爆', () => this.triggerSkill2(), undefined, 's2');
    this.createActionButton(this.roomW - 36, this.roomH - 142, 22, 0xf43f5e, '狂暴', () => this.triggerSkill3(), undefined, 's3');
  }

  private createActionButton(
    x: number,
    y: number,
    radius: number,
    color: number,
    label: string,
    onDown: () => void,
    onUp?: () => void,
    cdKey?: string
  ) {
    const bg = this.add.circle(x, y, radius, color, 0.35).setDepth(90).setStrokeStyle(2, color, 0.85).setInteractive();
    this.add
      .text(x, y, label, { fontSize: '12px', color: '#ffffff', fontStyle: 'bold', stroke: '#000', strokeThickness: 3 })
      .setOrigin(0.5)
      .setDepth(92);
    if (cdKey) {
      this.cdTexts[cdKey] = this.add
        .text(x, y + radius + 10, '', { fontSize: '11px', color: '#fde047', fontStyle: 'bold', stroke: '#000', strokeThickness: 2 })
        .setOrigin(0.5)
        .setDepth(92);
    }
    bg.on('pointerdown', () => {
      bg.setAlpha(0.75);
      onDown();
    });
    const up = () => {
      bg.setAlpha(0.35);
      if (onUp) onUp();
    };
    bg.on('pointerup', up);
    bg.on('pointerout', up);
  }

  private startRoom(idx: number) {
    this.roomIndex = idx;
    this.roomCleared = false;
    if (this.portal) { this.portal.destroy(); this.portal = undefined; }
    if (this.chest) { this.chest.destroy(); this.chest = undefined; }
    this.enemyBullets.clear(true, true);
    this.playerBullets.clear(true, true);
    this.enemies.clear(true, true);
    this.player.setPosition(this.roomW / 2, this.roomH - 80);

    const banner = this.add
      .text(this.roomW / 2, this.roomH / 2 - 40, idx === this.maxRooms ? '⚠ BOSS 房：深渊魔王殿 ⚠' : `第 ${idx} / ${this.maxRooms} 关`, {
        fontSize: '26px',
        color: idx === this.maxRooms ? '#f87171' : '#fde047',
        fontStyle: 'bold',
        stroke: '#000',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(120);
    this.tweens.add({ targets: banner, alpha: 0, y: banner.y - 30, duration: 1800, onComplete: () => banner.destroy() });

    if (idx === 1) {
      this.spawnEnemies('slime', 5);
    } else if (idx === 2) {
      this.spawnEnemies('slime', 4);
      this.spawnEnemies('goblin', 3);
    } else if (idx === 3) {
      // Treasure & Heal room
      this.chest = this.physics.add.sprite(this.roomW / 2, this.roomH / 2, 'chest').setDepth(5);
      this.physics.add.overlap(this.player, this.chest, () => {
        if (!this.chest) return;
        this.chest.destroy();
        this.chest = undefined;
        sfx.levelUp();
        this.hp = Math.min(this.maxHp, this.hp + 40);
        this.coins += 50;
        this.floatText(this.player.x, this.player.y - 24, '宝箱：+40 HP & +50 金币!', '#4ade80');
        this.markRoomCleared();
      });
    } else if (idx === 4) {
      this.spawnEnemies('goblin', 4);
      this.spawnEnemies('mage', 3);
    } else if (idx === 5) {
      sfx.bossWarn();
      this.spawnBoss();
    }
  }

  private spawnEnemies(type: 'slime' | 'goblin' | 'mage', count: number) {
    const tex = type === 'mage' ? 'mage_enemy' : type;
    for (let i = 0; i < count; i++) {
      const x = Phaser.Math.Between(90, this.roomW - 90);
      const y = Phaser.Math.Between(80, this.roomH / 2);
      const e = this.enemies.create(x, y, tex) as Phaser.Physics.Arcade.Sprite;
      e.setDepth(8).setCollideWorldBounds(true);
      const hp = type === 'slime' ? 45 + this.roomIndex * 10 : type === 'goblin' ? 60 + this.roomIndex * 12 : 80 + this.roomIndex * 15;
      const data: EnemyData = {
        hp,
        maxHp: hp,
        speed: type === 'slime' ? 75 : type === 'goblin' ? 95 : 55,
        type,
        fireTimer: Phaser.Math.Between(600, 1500),
      };
      e.setData('info', data);
    }
  }

  private spawnBoss() {
    const boss = this.enemies.create(this.roomW / 2, 130, 'boss') as Phaser.Physics.Arcade.Sprite;
    boss.setDepth(9).setCollideWorldBounds(true).setScale(1.3);
    const data: EnemyData = { hp: 900, maxHp: 900, speed: 65, type: 'boss', fireTimer: 1000, phase: 1, bossAngle: 0 };
    boss.setData('info', data);
    this.bossBarBg.setVisible(true);
    this.bossBarFill.setVisible(true);
    this.bossNameText.setVisible(true);
  }

  update(time: number, delta: number) {
    if (this.gameOver) return;

    // Cooldowns
    this.dashCd = Math.max(0, this.dashCd - delta);
    this.skill1Cd = Math.max(0, this.skill1Cd - delta);
    this.skill2Cd = Math.max(0, this.skill2Cd - delta);
    this.skill3Cd = Math.max(0, this.skill3Cd - delta);

    // Movement
    if (!this.isDashing) {
      let vx = this.joyVec.x;
      let vy = this.joyVec.y;
      if (this.keys) {
        if (this.keys.A.isDown || this.cursors?.left.isDown) vx -= 1;
        if (this.keys.D.isDown || this.cursors?.right.isDown) vx += 1;
        if (this.keys.W.isDown || this.cursors?.up.isDown) vy -= 1;
        if (this.keys.S.isDown || this.cursors?.down.isDown) vy += 1;
      }
      const len = Math.hypot(vx, vy);
      const spd = time < this.overdriveUntil ? this.speed * 1.45 : this.speed;
      if (len > 0) {
        this.player.setVelocity((vx / len) * spd, (vy / len) * spd);
        if (vx < 0) this.player.setFlipX(true);
        else if (vx > 0) this.player.setFlipX(false);
      } else {
        this.player.setVelocity(0, 0);
      }
    }

    // Attack
    const attacking = this.isAttackHeld || this.keys?.J.isDown;
    const fireInterval = time < this.overdriveUntil ? 95 : 185;
    if (attacking && time - this.lastFire > fireInterval) {
      this.lastFire = time;
      this.firePlayerBullet();
    }

    // Enemies AI
    for (const obj of this.enemies.getChildren()) {
      const e = obj as Phaser.Physics.Arcade.Sprite;
      if (!e.active) continue;
      const info = e.getData('info') as EnemyData;
      const angleToPlayer = Phaser.Math.Angle.Between(e.x, e.y, this.player.x, this.player.y);
      const dist = Phaser.Math.Distance.Between(e.x, e.y, this.player.x, this.player.y);

      if (info.type === 'slime') {
        e.setVelocity(Math.cos(angleToPlayer) * info.speed, Math.sin(angleToPlayer) * info.speed);
      } else if (info.type === 'goblin') {
        const moveSpd = dist > 180 ? info.speed : dist < 110 ? -info.speed * 0.7 : 0;
        e.setVelocity(Math.cos(angleToPlayer) * moveSpd, Math.sin(angleToPlayer) * moveSpd);
        info.fireTimer -= delta;
        if (info.fireTimer <= 0) {
          info.fireTimer = 1400;
          this.spawnEnemyBullet(e.x, e.y, angleToPlayer, 220, 'bullet_enemy');
        }
      } else if (info.type === 'mage') {
        e.setVelocity(0, 0);
        info.fireTimer -= delta;
        if (info.fireTimer <= 0) {
          info.fireTimer = 1800;
          for (let k = -1; k <= 1; k++) {
            this.spawnEnemyBullet(e.x, e.y, angleToPlayer + k * 0.25, 190, 'bullet_enemy');
          }
        }
      } else if (info.type === 'boss') {
        e.setVelocity(Math.cos(angleToPlayer) * info.speed, Math.sin(angleToPlayer) * info.speed);
        info.fireTimer -= delta;
        if (info.fireTimer <= 0) {
          const enraged = info.hp < info.maxHp * 0.5;
          info.fireTimer = enraged ? 420 : 650;
          info.bossAngle = (info.bossAngle || 0) + 0.45;
          const count = enraged ? 12 : 8;
          for (let i = 0; i < count; i++) {
            const a = info.bossAngle + (Math.PI * 2 * i) / count;
            this.spawnEnemyBullet(e.x, e.y, a, enraged ? 230 : 185, 'bullet_boss');
          }
        }
      }
    }

    this.updateHUD();
  }

  private getNearestEnemyAngle(): number {
    let bestDist = Infinity;
    let bestAngle = this.player.flipX ? Math.PI : 0;
    for (const obj of this.enemies.getChildren()) {
      const e = obj as Phaser.Physics.Arcade.Sprite;
      if (!e.active) continue;
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, e.x, e.y);
      if (d < bestDist) {
        bestDist = d;
        bestAngle = Phaser.Math.Angle.Between(this.player.x, this.player.y, e.x, e.y);
      }
    }
    return bestAngle;
  }

  private firePlayerBullet() {
    sfx.shoot();
    const angle = this.getNearestEnemyAngle();
    this.spawnPlayerBullet(this.player.x, this.player.y, angle, 520, 'bullet_player', this.atk);
  }

  private spawnPlayerBullet(x: number, y: number, angle: number, speed: number, tex: string, dmg: number) {
    const b = this.playerBullets.create(x, y, tex) as Phaser.Physics.Arcade.Sprite;
    if (!b) return;
    b.setDepth(9);
    b.setData('dmg', dmg);
    b.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
    this.time.delayedCall(1600, () => { if (b.active) b.destroy(); });
  }

  private spawnEnemyBullet(x: number, y: number, angle: number, speed: number, tex: string) {
    const b = this.enemyBullets.create(x, y, tex) as Phaser.Physics.Arcade.Sprite;
    if (!b) return;
    b.setDepth(9);
    b.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
    this.time.delayedCall(3500, () => { if (b.active) b.destroy(); });
  }

  private triggerDash() {
    if (this.dashCd > 0 || this.isDashing || this.gameOver) return;
    this.dashCd = 1400;
    this.isDashing = true;
    this.isInvuln = true;
    sfx.dash();
    const vx = this.joyVec.length() > 0.1 ? this.joyVec.x : this.player.flipX ? -1 : 1;
    const vy = this.joyVec.length() > 0.1 ? this.joyVec.y : 0;
    const len = Math.hypot(vx, vy) || 1;
    this.player.setVelocity((vx / len) * 540, (vy / len) * 540);
    this.player.setAlpha(0.5);
    this.time.delayedCall(180, () => {
      this.isDashing = false;
      this.isInvuln = false;
      this.player.setAlpha(1);
    });
  }

  private triggerSkill1() {
    if (this.skill1Cd > 0 || this.gameOver) return;
    this.skill1Cd = 3000;
    sfx.skill();
    const base = this.getNearestEnemyAngle();
    for (let i = -3; i <= 3; i++) {
      this.spawnPlayerBullet(this.player.x, this.player.y, base + i * 0.14, 480, 'bullet_player', Math.round(this.atk * 1.1));
    }
  }

  private triggerSkill2() {
    if (this.skill2Cd > 0 || this.gameOver) return;
    this.skill2Cd = 6000;
    sfx.skill();
    for (let i = 0; i < 16; i++) {
      const a = (Math.PI * 2 * i) / 16;
      this.spawnPlayerBullet(this.player.x, this.player.y, a, 380, 'skill_orb', Math.round(this.atk * 1.6));
    }
  }

  private triggerSkill3() {
    if (this.skill3Cd > 0 || this.gameOver) return;
    this.skill3Cd = 10000;
    sfx.levelUp();
    this.overdriveUntil = this.time.now + 4000;
    this.floatText(this.player.x, this.player.y - 26, '狂暴领域!', '#f43f5e');
  }

  private onPlayerBulletHitEnemy(bObj: unknown, eObj: unknown) {
    const b = bObj as Phaser.Physics.Arcade.Sprite;
    const e = eObj as Phaser.Physics.Arcade.Sprite;
    if (!b.active || !e.active) return;
    const dmg = (b.getData('dmg') as number) || this.atk;
    b.destroy();

    const info = e.getData('info') as EnemyData;
    info.hp -= dmg;
    sfx.hit();
    e.setTint(0xffffff);
    this.time.delayedCall(70, () => { if (e.active) e.clearTint(); });
    this.floatText(e.x, e.y - 16, `-${dmg}`, '#fde047');

    if (info.hp <= 0) {
      const isBoss = info.type === 'boss';
      this.spawnDrop(e.x, e.y);
      e.destroy();
      this.gainXp(isBoss ? 100 : 20);
      if (isBoss) {
        this.bossBarBg.setVisible(false);
        this.bossBarFill.setVisible(false);
        this.bossNameText.setVisible(false);
        this.triggerVictory();
      } else if (this.enemies.countActive(true) === 0 && !this.roomCleared) {
        this.markRoomCleared();
      }
    }
  }

  private onEnemyBulletHitPlayer(pObj: unknown, bObj: unknown) {
    const b = bObj as Phaser.Physics.Arcade.Sprite;
    if (!b.active || this.isInvuln || this.gameOver) return;
    b.destroy();
    this.damagePlayer(12);
  }

  private onPlayerTouchEnemy() {
    if (this.isInvuln || this.gameOver) return;
    this.damagePlayer(15);
  }

  private damagePlayer(amount: number) {
    this.hp = Math.max(0, this.hp - amount);
    this.isInvuln = true;
    sfx.hit();
    this.cameras.main.shake(120, 0.008);
    this.player.setTint(0xef4444);
    this.floatText(this.player.x, this.player.y - 20, `-${amount}`, '#f87171');
    this.time.delayedCall(550, () => {
      this.isInvuln = false;
      if (this.player.active) this.player.clearTint();
    });
    if (this.hp <= 0) {
      this.triggerGameOver();
    }
  }

  private spawnDrop(x: number, y: number) {
    const key = Math.random() < 0.25 ? 'heart' : 'coin';
    const item = this.pickups.create(x, y, key) as Phaser.Physics.Arcade.Sprite;
    item.setData('kind', key).setDepth(6);
  }

  private onPickup(_p: unknown, itemObj: unknown) {
    const item = itemObj as Phaser.Physics.Arcade.Sprite;
    const kind = item.getData('kind');
    item.destroy();
    sfx.coin();
    if (kind === 'coin') {
      this.coins += 10;
      this.floatText(this.player.x, this.player.y - 20, '+10G', '#facc15');
    } else {
      this.hp = Math.min(this.maxHp, this.hp + 20);
      this.floatText(this.player.x, this.player.y - 20, '+20 HP', '#4ade80');
    }
  }

  private gainXp(amount: number) {
    this.xp += amount;
    while (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level++;
      this.xpToNext = Math.round(this.xpToNext * 1.35);
      this.maxHp += 20;
      this.atk += 4;
      this.hp = Math.min(this.maxHp, this.hp + Math.round(this.maxHp * 0.25));
      sfx.levelUp();
      this.floatText(this.player.x, this.player.y - 32, `LEVEL UP! Lv.${this.level}`, '#38bdf8');
    }
  }

  private markRoomCleared() {
    this.roomCleared = true;
    this.floatText(this.roomW / 2, 120, '房间已清空！进入传送门 →', '#34d399');
    this.portal = this.physics.add.sprite(this.roomW / 2, 76, 'portal').setDepth(5);
    this.tweens.add({ targets: this.portal, angle: 360, duration: 2500, repeat: -1 });
    this.physics.add.overlap(this.player, this.portal, () => {
      if (this.roomCleared && this.roomIndex < this.maxRooms) {
        this.startRoom(this.roomIndex + 1);
      }
    });
  }

  private triggerVictory() {
    this.gameOver = true;
    sfx.victory();
    this.showEndOverlay('🎉 通关成功！深渊魔王已被击败', '#4ade80');
  }

  private triggerGameOver() {
    this.gameOver = true;
    this.player.setVelocity(0, 0);
    this.showEndOverlay('💀 勇者倒下了...', '#f87171');
  }

  private showEndOverlay(title: string, color: string) {
    this.add.rectangle(this.roomW / 2, this.roomH / 2, this.roomW, this.roomH, 0x000000, 0.65).setDepth(150);
    this.add.text(this.roomW / 2, this.roomH / 2 - 40, title, {
      fontSize: '28px', color, fontStyle: 'bold', stroke: '#000', strokeThickness: 5,
    }).setOrigin(0.5).setDepth(151);

    const btn = this.add.text(this.roomW / 2, this.roomH / 2 + 30, '点击重新开始', {
      fontSize: '20px', color: '#ffffff', backgroundColor: '#2563eb', padding: { x: 20, y: 10 },
    }).setOrigin(0.5).setDepth(151).setInteractive();
    btn.on('pointerdown', () => this.scene.restart());
  }

  private floatText(x: number, y: number, msg: string, color: string) {
    const t = this.add.text(x, y, msg, { fontSize: '14px', color, fontStyle: 'bold', stroke: '#000', strokeThickness: 3 })
      .setOrigin(0.5).setDepth(110);
    this.tweens.add({ targets: t, y: y - 28, alpha: 0, duration: 750, onComplete: () => t.destroy() });
  }

  private updateHUD() {
    this.hudHpBar.clear();
    this.hudHpBar.fillStyle(0x1e293b, 0.85).fillRect(16, 14, 180, 14);
    this.hudHpBar.fillStyle(0xef4444, 1).fillRect(18, 16, 176 * (this.hp / this.maxHp), 10);

    this.hudXpBar.clear();
    this.hudXpBar.fillStyle(0x1e293b, 0.85).fillRect(16, 30, 180, 8);
    this.hudXpBar.fillStyle(0x38bdf8, 1).fillRect(17, 31, 178 * (this.xp / this.xpToNext), 6);

    this.hudText.setText(`Lv.${this.level}  HP:${this.hp}/${this.maxHp}  ATK:${this.atk}  金币:${this.coins}  第${this.roomIndex}/${this.maxRooms}关`);

    const setCd = (k: string, ms: number) => {
      if (this.cdTexts[k]) this.cdTexts[k].setText(ms > 0 ? `${(ms / 1000).toFixed(1)}s` : '');
    };
    setCd('dash', this.dashCd);
    setCd('s1', this.skill1Cd);
    setCd('s2', this.skill2Cd);
    setCd('s3', this.skill3Cd);

    // Boss bar
    if (this.bossBarBg.visible) {
      for (const obj of this.enemies.getChildren()) {
        const e = obj as Phaser.Physics.Arcade.Sprite;
        const info = e.getData('info') as EnemyData;
        if (info?.type === 'boss') {
          this.bossBarBg.clear().fillStyle(0x1e293b, 0.9).fillRect(this.roomW / 2 - 160, 38, 320, 14);
          this.bossBarFill.clear().fillStyle(0xdc2626, 1).fillRect(this.roomW / 2 - 158, 40, 316 * Math.max(0, info.hp / info.maxHp), 10);
        }
      }
    }
  }
}

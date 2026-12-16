import Phaser from 'phaser';
import { ROOM_W, ROOM_H, MAX_ROOMS, EnemyData, PlayerStats } from './types';
import { generateAllTextures } from './textures';
import { sfx } from './sound';
import { VfxManager } from './vfx';
import { BulletSystem } from './systems/BulletSystem';
import { EnemySystem } from './systems/EnemySystem';
import { HudAndControls } from './ui/HudAndControls';

import heroSpriteUrl from '../assets/hero_sprite.png';
import slimeSpriteUrl from '../assets/slime_sprite.png';
import goblinSpriteUrl from '../assets/goblin_sprite.png';
import mageSpriteUrl from '../assets/mage_sprite.png';
import bossSpriteUrl from '../assets/boss_sprite.png';
import weaponBowUrl from '../assets/weapon_bow.png';
import weaponBowOverdriveUrl from '../assets/weapon_bow_overdrive.png';
import skillScatterUrl from '../assets/skill_scatter.png';
import skillStarburstUrl from '../assets/skill_starburst.png';
import skillBerserkUrl from '../assets/skill_berserk.png';
import skillDashUrl from '../assets/skill_dash.png';

export class DungeonScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite;
  private playerShadow!: Phaser.GameObjects.Image;
  private weaponSprite!: Phaser.GameObjects.Image;
  private hitboxDot!: Phaser.GameObjects.Arc;
  private auraGfx!: Phaser.GameObjects.Graphics;
  private bossFloorGfx!: Phaser.GameObjects.Graphics;

  private walls!: Phaser.Physics.Arcade.StaticGroup;
  private pickups!: Phaser.Physics.Arcade.Group;
  private portal?: Phaser.Physics.Arcade.Sprite;
  private portalGlow?: Phaser.GameObjects.Image;
  private chest?: Phaser.Physics.Arcade.Sprite;

  private vfx!: VfxManager;
  private bulletSys!: BulletSystem;
  private enemySys!: EnemySystem;
  private hud!: HudAndControls;

  private torches: { sprite: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image; baseScale: number }[] = [];
  private animTimer = 0;
  private animFrame = 0;
  private afterimageTimer = 0;
  private auraBurstTimer = 0;
  private portalParticleTimer = 0;
  private weaponRecoil = 0;
  private wasOverdrive = false;

  private stats!: PlayerStats;
  private isInvuln = false;
  private isDashing = false;
  private overdriveUntil = 0;
  private roomIndex = 1;
  private roomCleared = false;
  private gameOver = false;

  private lastFire = 0;
  private dashCd = 0;
  private skill1Cd = 0;
  private skill2Cd = 0;
  private skill3Cd = 0;

  private isAttackHeld = false;
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys?: Record<string, Phaser.Input.Keyboard.Key>;

  constructor() {
    super('DungeonScene');
  }

  preload() {
    const assets: [string, string][] = [
      ['hero_sprite', heroSpriteUrl],
      ['slime_sprite', slimeSpriteUrl],
      ['goblin_sprite', goblinSpriteUrl],
      ['mage_sprite', mageSpriteUrl],
      ['boss_sprite', bossSpriteUrl],
      ['weapon_bow', weaponBowUrl],
      ['weapon_bow_overdrive', weaponBowOverdriveUrl],
      ['skill_scatter', skillScatterUrl],
      ['skill_starburst', skillStarburstUrl],
      ['skill_berserk', skillBerserkUrl],
      ['skill_dash', skillDashUrl],
    ];
    for (const [key, url] of assets) {
      if (!this.textures.exists(key)) this.load.image(key, url);
    }
  }

  create() {
    this.stats = {
      hp: 100,
      maxHp: 100,
      level: 1,
      xp: 0,
      xpToNext: 50,
      atk: 18,
      coins: 0,
      grazeCount: 0,
      speed: 215,
    };
    this.isInvuln = false;
    this.isDashing = false;
    this.overdriveUntil = 0;
    this.wasOverdrive = false;
    this.weaponRecoil = 0;
    this.roomIndex = 1;
    this.roomCleared = false;
    this.gameOver = false;
    this.dashCd = 0;
    this.skill1Cd = 0;
    this.skill2Cd = 0;
    this.skill3Cd = 0;
    this.torches = [];

    generateAllTextures(this);

    this.physics.world.setBounds(0, 0, ROOM_W, ROOM_H);
    this.cameras.main.setBackgroundColor('#0d0b14');

    this.buildRoomFloorAndWalls();
    this.add.image(ROOM_W / 2, ROOM_H / 2, 'vignette_overlay').setDepth(80).setScrollFactor(0);
    this.bossFloorGfx = this.add.graphics().setDepth(1).setVisible(false);

    this.vfx = new VfxManager(this);

    this.bulletSys = new BulletSystem(this, this.vfx, {
      onGraze: () => {
        this.stats.grazeCount++;
        sfx.graze();
        this.skill1Cd = Math.max(0, this.skill1Cd - 120);
        this.skill2Cd = Math.max(0, this.skill2Cd - 120);
        this.skill3Cd = Math.max(0, this.skill3Cd - 120);
      },
      onLaserHitPlayer: (dmg) => {
        if (!this.isInvuln && !this.gameOver) this.damagePlayer(dmg);
      },
      isGameOver: () => this.gameOver,
    });

    this.enemySys = new EnemySystem(this, this.vfx, this.bulletSys);
    this.pickups = this.physics.add.group();
    this.auraGfx = this.add.graphics().setDepth(5).setBlendMode(Phaser.BlendModes.ADD);

    this.playerShadow = this.add.image(ROOM_W / 2, ROOM_H - 72, 'shadow_oval').setDepth(4).setScale(1.25);
    this.player = this.physics.add.sprite(ROOM_W / 2, ROOM_H - 90, 'hero_sprite');
    this.player.setCollideWorldBounds(true).setDepth(10).setDisplaySize(50, 50);
    this.player.setSize(14, 14).setOffset(25, 28);

    this.weaponSprite = this.add
      .image(this.player.x + 16, this.player.y, 'weapon_bow')
      .setDepth(11)
      .setDisplaySize(30, 30);

    this.hitboxDot = this.add.circle(this.player.x, this.player.y, 3, 0x38bdf8, 0.8).setDepth(12);
    this.hitboxDot.setStrokeStyle(1, 0xffffff, 0.95);

    this.setupCollisions();
    this.setupKeyboard();

    this.hud = new HudAndControls(this, {
      onAttackChange: (held) => { this.isAttackHeld = held; },
      onDash: () => this.triggerDash(),
      onSkill1: () => this.triggerSkill1(),
      onSkill2: () => this.triggerSkill2(),
      onSkill3: () => this.triggerSkill3(),
      onRestart: () => this.scene.restart(),
    });

    this.startRoom(1);
  }

  private buildRoomFloorAndWalls() {
    for (let x = 0; x < ROOM_W; x += 32) {
      for (let y = 0; y < ROOM_H; y += 32) {
        const variant = ((x * 7 + y * 13) >> 5) & 3;
        const tileKey = Math.random() < 0.35 ? `floor_tile_${variant}` : 'floor_tile_0';
        this.add.image(x + 16, y + 16, tileKey).setDepth(0);
      }
    }

    const shadowGfx = this.add.graphics().setDepth(1);
    shadowGfx.fillStyle(0x000000, 0.35);
    shadowGfx.fillRect(32, 32, ROOM_W - 64, 12);
    shadowGfx.fillRect(32, 32, 10, ROOM_H - 64);

    this.walls = this.physics.add.staticGroup();
    for (let x = 0; x < ROOM_W; x += 32) {
      this.walls.create(x + 16, 16, 'wall_tile').setDepth(2).refreshBody();
      this.walls.create(x + 16, ROOM_H - 16, 'wall_tile').setDepth(2).refreshBody();
    }
    for (let y = 32; y < ROOM_H - 32; y += 32) {
      this.walls.create(16, y + 16, 'wall_tile').setDepth(2).refreshBody();
      this.walls.create(ROOM_W - 16, y + 16, 'wall_tile').setDepth(2).refreshBody();
    }

    const torchPositions = [
      { x: 160, y: 24 },
      { x: 400, y: 24 },
      { x: 640, y: 24 },
      { x: 24, y: 180 },
      { x: 24, y: 360 },
      { x: ROOM_W - 24, y: 180 },
      { x: ROOM_W - 24, y: 360 },
    ];
    for (const pos of torchPositions) {
      const sprite = this.add.image(pos.x, pos.y, 'torch_0').setDepth(3);
      // Floor light pool
      this.add
        .image(pos.x, pos.y + 18, 'glow_soft')
        .setDepth(1)
        .setTint(0xf59e0b)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0.16)
        .setScale(2.8);
      const glow = this.add
        .image(pos.x, pos.y + 4, 'glow_soft')
        .setDepth(14)
        .setTint(0xf59e0b)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0.34)
        .setScale(2.2);
      this.torches.push({ sprite, glow, baseScale: 2.2 });
    }
  }

  private drawBossSummoningCircle() {
    this.bossFloorGfx.clear();
    const cx = ROOM_W / 2;
    const cy = ROOM_H / 2 - 20;
    this.bossFloorGfx.lineStyle(2, 0x991b1b, 0.45);
    this.bossFloorGfx.strokeCircle(cx, cy, 125);
    this.bossFloorGfx.lineStyle(1.5, 0xdc2626, 0.35);
    this.bossFloorGfx.strokeCircle(cx, cy, 98);
    for (let i = 0; i < 6; i++) {
      const a1 = (Math.PI * 2 * i) / 6;
      const a2 = a1 + (Math.PI * 2) / 3;
      this.bossFloorGfx.lineBetween(
        cx + Math.cos(a1) * 112,
        cy + Math.sin(a1) * 112,
        cx + Math.cos(a2) * 112,
        cy + Math.sin(a2) * 112
      );
    }
    this.bossFloorGfx.setVisible(true);
  }

  private setupCollisions() {
    this.physics.add.collider(this.player, this.walls);
    this.physics.add.collider(this.enemySys.enemies, this.walls);
    this.physics.add.collider(this.bulletSys.playerBullets, this.walls, (bObj) => {
      const b = bObj as Phaser.Physics.Arcade.Sprite;
      if (!b.active) return;
      this.vfx.burstSparks(b.x, b.y, 0x38bdf8, 4, 0.6);
      b.destroy();
    });
    this.physics.add.collider(this.bulletSys.enemyBullets, this.walls, (bObj) => {
      const b = bObj as Phaser.Physics.Arcade.Sprite;
      if (!b.active) return;
      this.vfx.burstSparks(b.x, b.y, 0xf43f5e, 4, 0.5);
      b.destroy();
    });

    this.physics.add.overlap(this.bulletSys.playerBullets, this.enemySys.enemies, this.onPlayerBulletHitEnemy, undefined, this);
    this.physics.add.overlap(this.player, this.bulletSys.enemyBullets, this.onEnemyBulletHitPlayer, undefined, this);
    this.physics.add.overlap(this.player, this.enemySys.enemies, this.onPlayerTouchEnemy, undefined, this);
    this.physics.add.overlap(this.player, this.pickups, this.onPickup, undefined, this);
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

  private startRoom(idx: number) {
    this.roomIndex = idx;
    this.roomCleared = false;
    this.bossFloorGfx.setVisible(false);
    if (this.portal) { this.portal.destroy(); this.portal = undefined; }
    if (this.portalGlow) { this.portalGlow.destroy(); this.portalGlow = undefined; }
    if (this.chest) { this.chest.destroy(); this.chest = undefined; }

    this.bulletSys.clearAll();
    this.enemySys.clearAll();
    this.player.setPosition(ROOM_W / 2, ROOM_H - 80);

    const banner = this.add
      .text(ROOM_W / 2, ROOM_H / 2 - 40, idx === MAX_ROOMS ? '⚠ BOSS 房：深渊魔王殿 ⚠' : `第 ${idx} / ${MAX_ROOMS} 关`, {
        fontSize: '26px',
        color: idx === MAX_ROOMS ? '#f87171' : '#fde047',
        fontStyle: 'bold',
        stroke: '#000',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(120);
    this.tweens.add({ targets: banner, alpha: 0, y: banner.y - 30, duration: 1800, onComplete: () => banner.destroy() });

    if (idx === 1) {
      this.enemySys.spawnGroup('slime', 5, idx);
    } else if (idx === 2) {
      this.enemySys.spawnGroup('slime', 4, idx);
      this.enemySys.spawnGroup('goblin', 3, idx);
    } else if (idx === 3) {
      this.chest = this.physics.add.sprite(ROOM_W / 2, ROOM_H / 2, 'chest').setDepth(5);
      this.vfx.shockwaveRing(ROOM_W / 2, ROOM_H / 2, 0xfbbf24, 52, 600, 2);
      this.physics.add.overlap(this.player, this.chest, () => {
        if (!this.chest) return;
        const cx = this.chest.x;
        const cy = this.chest.y;
        this.chest.destroy();
        this.chest = undefined;
        sfx.levelUp();
        this.vfx.burstSparks(cx, cy, 0xfacc15, 24, 1.3);
        this.vfx.shockwaveRing(cx, cy, 0x4ade80, 65, 350, 3);
        this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 40);
        this.stats.coins += 50;
        this.floatText(this.player.x, this.player.y - 24, '宝箱：+40 HP & +50 金币!', '#4ade80', 15);
        this.markRoomCleared();
      });
    } else if (idx === 4) {
      this.enemySys.spawnGroup('goblin', 4, idx);
      this.enemySys.spawnGroup('mage', 3, idx);
    } else if (idx === 5) {
      sfx.bossWarn();
      this.cameras.main.shake(260, 0.008);
      this.drawBossSummoningCircle();
      this.enemySys.spawnBoss();
      this.hud.setBossBarVisible(true);
    }
  }

  update(time: number, delta: number) {
    if (this.gameOver) return;

    this.dashCd = Math.max(0, this.dashCd - delta);
    this.skill1Cd = Math.max(0, this.skill1Cd - delta);
    this.skill2Cd = Math.max(0, this.skill2Cd - delta);
    this.skill3Cd = Math.max(0, this.skill3Cd - delta);

    this.updateAnimationsAndTorches(time, delta);
    this.updatePlayerMovement(time, delta);
    this.updateOverdriveAndPortal(time, delta);

    const isOverdrive = time < this.overdriveUntil;
    if (isOverdrive !== this.wasOverdrive) {
      this.wasOverdrive = isOverdrive;
      this.weaponSprite.setTexture(isOverdrive ? 'weapon_bow_overdrive' : 'weapon_bow');
      this.hud.setOverdriveIcon(isOverdrive);
    }

    const aimAngle = this.enemySys.getNearestAngleFrom(this.player.x, this.player.y, this.player.flipX ? Math.PI : 0);
    this.weaponRecoil = Math.max(0, this.weaponRecoil - delta * 0.045);
    const orbitDist = 17 - this.weaponRecoil;
    this.weaponSprite.setPosition(
      this.player.x + Math.cos(aimAngle) * orbitDist,
      this.player.y + 3 + Math.sin(aimAngle) * orbitDist
    );
    this.weaponSprite.setRotation(aimAngle);

    const attacking = this.isAttackHeld || this.keys?.J.isDown;
    if (attacking && time - this.lastFire > (isOverdrive ? 95 : 175)) {
      this.lastFire = time;
      this.weaponRecoil = 6;
      this.bulletSys.firePlayerPrimary(this.player, aimAngle, this.stats.atk, isOverdrive);
    }

    this.bulletSys.updateBullets(time, delta, this.player);
    this.enemySys.update(delta, this.player, this.gameOver, (bx, by) => {
      this.floatText(bx, by - 45, '魔王狂暴化！弹幕觉醒!', '#f43f5e', 17);
    });

    this.hud.update(
      this.stats,
      this.roomIndex,
      { dash: this.dashCd, s1: this.skill1Cd, s2: this.skill2Cd, s3: this.skill3Cd },
      this.enemySys.getBossData()
    );
  }

  private updateAnimationsAndTorches(time: number, delta: number) {
    this.animTimer += delta;
    if (this.animTimer >= 220) {
      this.animTimer = 0;
      this.animFrame = this.animFrame === 0 ? 1 : 0;
      for (const t of this.torches) t.sprite.setTexture(`torch_${this.animFrame}`);
    }
    for (let i = 0; i < this.torches.length; i++) {
      const t = this.torches[i];
      const pulse = Math.sin(time * 0.008 + i * 1.7) * 0.14;
      t.glow.setScale(t.baseScale + pulse);
      t.glow.setAlpha(0.28 + pulse * 0.25);
    }
  }

  private updatePlayerMovement(time: number, delta: number) {
    if (!this.isDashing) {
      let vx = this.hud.joyVec.x;
      let vy = this.hud.joyVec.y;
      if (this.keys) {
        if (this.keys.A.isDown || this.cursors?.left.isDown) vx -= 1;
        if (this.keys.D.isDown || this.cursors?.right.isDown) vx += 1;
        if (this.keys.W.isDown || this.cursors?.up.isDown) vy -= 1;
        if (this.keys.S.isDown || this.cursors?.down.isDown) vy += 1;
      }
      const len = Math.hypot(vx, vy);
      const spd = time < this.overdriveUntil ? this.stats.speed * 1.4 : this.stats.speed;
      if (len > 0) {
        this.player.setVelocity((vx / len) * spd, (vy / len) * spd);
        if (vx < 0) this.player.setFlipX(true);
        else if (vx > 0) this.player.setFlipX(false);
        this.player.setRotation(Math.sin(time * 0.022) * 0.06);
      } else {
        this.player.setVelocity(0, 0);
        this.player.setRotation(0);
      }
    } else {
      this.afterimageTimer += delta;
      if (this.afterimageTimer >= 35) {
        this.afterimageTimer = 0;
        this.vfx.spawnAfterimage(this.player, time < this.overdriveUntil ? 0xf43f5e : 0x38bdf8);
      }
    }

    this.playerShadow.setPosition(this.player.x, this.player.y + 19);
    this.hitboxDot.setPosition(this.player.x, this.player.y + 3);
  }

  private updateOverdriveAndPortal(time: number, delta: number) {
    this.auraGfx.clear();
    if (time < this.overdriveUntil) {
      const rot = time * 0.004;
      this.auraGfx.lineStyle(2, 0xf43f5e, 0.75);
      this.auraGfx.strokeCircle(this.player.x, this.player.y + 4, 30);
      this.auraGfx.lineStyle(1.5, 0xfbbf24, 0.75);
      for (let i = 0; i < 3; i++) {
        const a1 = rot + (i * Math.PI * 2) / 3;
        const a2 = a1 + (Math.PI * 2) / 3;
        this.auraGfx.lineBetween(
          this.player.x + Math.cos(a1) * 28,
          this.player.y + 4 + Math.sin(a1) * 28,
          this.player.x + Math.cos(a2) * 28,
          this.player.y + 4 + Math.sin(a2) * 28
        );
      }
      this.auraBurstTimer += delta;
      if (this.auraBurstTimer > 120) {
        this.auraBurstTimer = 0;
        this.vfx.burstSparks(this.player.x + Phaser.Math.Between(-14, 14), this.player.y + 12, 0xf43f5e, 2, 0.5);
      }
    }

    if (this.portal?.active) {
      this.portalParticleTimer += delta;
      if (this.portalParticleTimer > 140) {
        this.portalParticleTimer = 0;
        this.vfx.burstSparks(
          this.portal.x + Phaser.Math.Between(-16, 16),
          this.portal.y + Phaser.Math.Between(-10, 10),
          Math.random() < 0.5 ? 0x22d3ee : 0xa855f7,
          3,
          0.45
        );
      }
    }
  }

  private triggerDash() {
    if (this.dashCd > 0 || this.isDashing || this.gameOver) return;
    this.dashCd = 1300;
    this.isDashing = true;
    this.isInvuln = true;
    this.afterimageTimer = 0;
    sfx.dash();
    this.vfx.shockwaveRing(this.player.x, this.player.y, 0x38bdf8, 34, 200, 2);
    const vx = this.hud.joyVec.length() > 0.1 ? this.hud.joyVec.x : this.player.flipX ? -1 : 1;
    const vy = this.hud.joyVec.length() > 0.1 ? this.hud.joyVec.y : 0;
    const len = Math.hypot(vx, vy) || 1;
    this.player.setVelocity((vx / len) * 560, (vy / len) * 560);
    this.player.setAlpha(0.65);
    this.time.delayedCall(185, () => {
      this.isDashing = false;
      this.isInvuln = false;
      if (this.player.active) this.player.setAlpha(1);
    });
  }

  private triggerSkill1() {
    if (this.skill1Cd > 0 || this.gameOver) return;
    this.skill1Cd = 3000;
    const base = this.enemySys.getNearestAngleFrom(this.player.x, this.player.y, this.player.flipX ? Math.PI : 0);
    this.weaponRecoil = 8;
    this.bulletSys.fireSkillScatter(this.player, base, this.stats.atk);
  }

  private triggerSkill2() {
    if (this.skill2Cd > 0 || this.gameOver) return;
    this.skill2Cd = 6000;
    this.bulletSys.fireSkillStarburst(this.player, this.stats.atk);
  }

  private triggerSkill3() {
    if (this.skill3Cd > 0 || this.gameOver) return;
    this.skill3Cd = 10000;
    sfx.levelUp();
    this.overdriveUntil = this.time.now + 4500;
    this.vfx.shockwaveRing(this.player.x, this.player.y, 0xf43f5e, 85, 360, 4);
    this.vfx.burstSparks(this.player.x, this.player.y, 0xfbbf24, 24, 1.4);
    this.cameras.main.shake(110, 0.006);
    this.floatText(this.player.x, this.player.y - 28, '狂暴领域!', '#f43f5e', 17);
  }

  private onPlayerBulletHitEnemy(bObj: unknown, eObj: unknown) {
    const b = bObj as Phaser.Physics.Arcade.Sprite;
    const e = eObj as Phaser.Physics.Arcade.Sprite;
    if (!b.active || !e.active) return;

    const dmg = (b.getData('dmg') as number) || this.stats.atk;
    const isCrit = Boolean(b.getData('crit'));
    const bx = b.x;
    const by = b.y;
    b.destroy();

    const info = e.getData('info') as EnemyData;
    info.hp -= dmg;
    if (isCrit) sfx.crit();
    else sfx.hit();

    this.vfx.burstSparks(bx, by, isCrit ? 0xfacc15 : 0x7dd3fc, isCrit ? 9 : 5, 0.9);
    e.setTint(0xffffff);
    this.time.delayedCall(65, () => { if (e.active) e.clearTint(); });
    this.floatText(e.x + Phaser.Math.Between(-8, 8), e.y - 22, isCrit ? `暴击 -${dmg}!` : `-${dmg}`, isCrit ? '#fbbf24' : '#fef08a', isCrit ? 16 : 13);

    if (info.hp <= 0) {
      const isBoss = info.type === 'boss';
      const deathColor =
        info.type === 'slime' ? 0xf43f5e : info.type === 'goblin' ? 0x84cc16 : info.type === 'mage' ? 0xa855f7 : 0xdc2626;
      this.vfx.enemyExplosion(e.x, e.y, deathColor, isBoss);
      info.shadow?.destroy();
      this.spawnDrop(e.x, e.y);
      e.destroy();
      this.gainXp(isBoss ? 100 : 20);
      if (isBoss) {
        this.hud.setBossBarVisible(false);
        this.gameOver = true;
        sfx.victory();
        this.hud.showEndOverlay('🎉 通关成功！深渊魔王已被击败', '#4ade80', this.stats, () => this.scene.restart());
      } else if (this.enemySys.enemies.countActive(true) === 0 && !this.roomCleared) {
        this.markRoomCleared();
      }
    }
  }

  private onEnemyBulletHitPlayer(_pObj: unknown, bObj: unknown) {
    const b = bObj as Phaser.Physics.Arcade.Sprite;
    if (!b.active || this.isInvuln || this.gameOver) return;
    this.vfx.burstSparks(b.x, b.y, 0xf87171, 8, 0.9);
    b.destroy();
    this.damagePlayer(12);
  }

  private onPlayerTouchEnemy() {
    if (this.isInvuln || this.gameOver) return;
    this.damagePlayer(15);
  }

  private damagePlayer(amount: number) {
    this.stats.hp = Math.max(0, this.stats.hp - amount);
    this.isInvuln = true;
    sfx.hit();
    this.cameras.main.shake(130, 0.008);
    this.vfx.flashDamageEdge();
    this.player.setTint(0xef4444);
    this.floatText(this.player.x, this.player.y - 24, `-${amount}`, '#f87171', 15);
    this.time.delayedCall(550, () => {
      this.isInvuln = false;
      if (this.player.active) this.player.clearTint();
    });
    if (this.stats.hp <= 0) {
      this.gameOver = true;
      this.player.setVelocity(0, 0);
      this.vfx.enemyExplosion(this.player.x, this.player.y, 0xef4444, false);
      this.hud.showEndOverlay('💀 勇者倒下了...', '#f87171', this.stats, () => this.scene.restart());
    }
  }

  private spawnDrop(x: number, y: number) {
    const key = Math.random() < 0.25 ? 'heart' : 'coin';
    const item = this.pickups.create(x, y, key) as Phaser.Physics.Arcade.Sprite;
    item.setData('kind', key).setDepth(6);
    this.tweens.add({ targets: item, y: y - 5, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  }

  private onPickup(_p: unknown, itemObj: unknown) {
    const item = itemObj as Phaser.Physics.Arcade.Sprite;
    const kind = item.getData('kind');
    const ix = item.x;
    const iy = item.y;
    item.destroy();
    sfx.coin();
    if (kind === 'coin') {
      this.stats.coins += 10;
      this.vfx.burstSparks(ix, iy, 0xfacc15, 8, 0.8);
      this.floatText(this.player.x, this.player.y - 24, '+10G', '#facc15', 14);
    } else {
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 20);
      this.vfx.burstSparks(ix, iy, 0xfb7185, 8, 0.8);
      this.floatText(this.player.x, this.player.y - 24, '+20 HP', '#4ade80', 14);
    }
  }

  private gainXp(amount: number) {
    this.stats.xp += amount;
    while (this.stats.xp >= this.stats.xpToNext) {
      this.stats.xp -= this.stats.xpToNext;
      this.stats.level++;
      this.stats.xpToNext = Math.round(this.stats.xpToNext * 1.35);
      this.stats.maxHp += 20;
      this.stats.atk += 4;
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + Math.round(this.stats.maxHp * 0.25));
      sfx.levelUp();
      this.vfx.shockwaveRing(this.player.x, this.player.y, 0x38bdf8, 70, 380, 4);
      this.vfx.burstSparks(this.player.x, this.player.y, 0xfacc15, 22, 1.3);
      this.floatText(this.player.x, this.player.y - 36, `LEVEL UP! Lv.${this.stats.level}`, '#38bdf8', 16);
    }
  }

  private markRoomCleared() {
    this.roomCleared = true;
    this.floatText(ROOM_W / 2, 120, '房间已清空！进入传送门 →', '#34d399', 15);
    this.portalGlow = this.add
      .image(ROOM_W / 2, 76, 'glow_soft')
      .setDepth(4)
      .setTint(0x22d3ee)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(1.8)
      .setAlpha(0.6);
    this.portal = this.physics.add.sprite(ROOM_W / 2, 76, 'portal').setDepth(5);
    this.tweens.add({ targets: this.portal, angle: 360, duration: 2400, repeat: -1 });
    this.tweens.add({ targets: this.portalGlow, scale: 2.3, alpha: 0.3, duration: 900, yoyo: true, repeat: -1 });
    this.physics.add.overlap(this.player, this.portal, () => {
      if (this.roomCleared && this.roomIndex < MAX_ROOMS) {
        this.startRoom(this.roomIndex + 1);
      }
    });
  }

  private floatText(x: number, y: number, msg: string, color: string, fontSize = 14) {
    const t = this.add
      .text(x, y, msg, { fontSize: `${fontSize}px`, color, fontStyle: 'bold', stroke: '#000', strokeThickness: 3 })
      .setOrigin(0.5)
      .setDepth(110)
      .setScale(0.75);
    this.tweens.add({ targets: t, scaleX: 1.08, scaleY: 1.08, duration: 110, yoyo: true });
    this.tweens.add({ targets: t, y: y - 30, alpha: 0, duration: 750, onComplete: () => t.destroy() });
  }
}

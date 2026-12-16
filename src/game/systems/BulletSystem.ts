import Phaser from 'phaser';
import { ROOM_W, ROOM_H, EnemyData } from '../types';
import { sfx } from '../sound';
import { VfxManager } from '../vfx';

export interface BulletSystemCallbacks {
  onGraze: () => void;
  onLaserHitPlayer: (damage: number) => void;
  isGameOver: () => boolean;
}

export class BulletSystem {
  public readonly playerBullets: Phaser.Physics.Arcade.Group;
  public readonly enemyBullets: Phaser.Physics.Arcade.Group;

  private scene: Phaser.Scene;
  private vfx: VfxManager;
  private callbacks: BulletSystemCallbacks;
  private trailTimer = 0;

  constructor(scene: Phaser.Scene, vfx: VfxManager, callbacks: BulletSystemCallbacks) {
    this.scene = scene;
    this.vfx = vfx;
    this.callbacks = callbacks;

    this.playerBullets = scene.physics.add.group({ maxSize: 180 });
    this.enemyBullets = scene.physics.add.group({ maxSize: 360 });
  }

  clearAll() {
    this.playerBullets.clear(true, true);
    this.enemyBullets.clear(true, true);
  }

  spawnPlayerBullet(
    x: number,
    y: number,
    angle: number,
    speed: number,
    tex: string,
    dmg: number,
    isCrit = false
  ) {
    const b = this.playerBullets.create(x, y, tex) as Phaser.Physics.Arcade.Sprite;
    if (!b) return;
    b.setDepth(9);
    b.setRotation(angle);
    b.setSize(12, 12);
    b.setData('dmg', dmg);
    b.setData('crit', isCrit);
    b.setData('trailColor', tex === 'skill_orb' ? 0x34d399 : isCrit ? 0xf97316 : 0x38bdf8);
    b.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
    this.scene.time.delayedCall(1500, () => {
      if (b.active) b.destroy();
    });
  }

  spawnEnemyBullet(
    x: number,
    y: number,
    angle: number,
    speed: number,
    tex: string,
    homing = false
  ): Phaser.Physics.Arcade.Sprite | null {
    const b = this.enemyBullets.create(x, y, tex) as Phaser.Physics.Arcade.Sprite;
    if (!b) return null;
    b.setDepth(11);
    b.setRotation(angle);
    b.setSize(10, 10);
    b.setData('homing', homing);
    b.setData('bornAt', this.scene.time.now);
    b.setData('grazed', false);
    b.setData('trailColor', tex.includes('boss') ? 0xe879f9 : tex === 'bullet_enemy_orb' ? 0xa855f7 : 0xf43f5e);
    b.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
    this.scene.time.delayedCall(3600, () => {
      if (b.active) b.destroy();
    });
    return b;
  }

  firePlayerPrimary(player: Phaser.Physics.Arcade.Sprite, angle: number, atk: number, isOverdrive: boolean) {
    sfx.shoot();
    this.vfx.muzzleFlash(
      player.x + Math.cos(angle) * 18,
      player.y + Math.sin(angle) * 18,
      isOverdrive ? 0xf97316 : 0x38bdf8,
      16
    );

    if (isOverdrive) {
      for (let i = -1; i <= 1; i++) {
        const isCrit = Math.random() < 0.35;
        const dmg = isCrit ? Math.round(atk * 1.5) : atk;
        this.spawnPlayerBullet(
          player.x,
          player.y,
          angle + i * 0.12,
          590,
          isCrit ? 'bullet_player_crit' : 'bullet_player',
          dmg,
          isCrit
        );
      }
    } else {
      const perpX = -Math.sin(angle) * 5;
      const perpY = Math.cos(angle) * 5;
      this.spawnPlayerBullet(player.x + perpX, player.y + perpY, angle - 0.02, 540, 'bullet_player', Math.round(atk * 0.65), false);
      this.spawnPlayerBullet(player.x - perpX, player.y - perpY, angle + 0.02, 540, 'bullet_player', Math.round(atk * 0.65), false);
    }
  }

  fireSkillScatter(player: Phaser.Physics.Arcade.Sprite, baseAngle: number, atk: number) {
    sfx.skill();
    this.vfx.slashArc(player.x, player.y, baseAngle, 0x34d399, 64);
    this.vfx.slashArc(player.x, player.y, baseAngle, 0x38bdf8, 46);
    this.vfx.muzzleFlash(player.x, player.y, 0x34d399, 30);
    this.vfx.burstSparks(player.x, player.y, 0x6ee7b7, 14, 1.15);
    for (let i = -3; i <= 3; i++) {
      this.spawnPlayerBullet(player.x, player.y, baseAngle + i * 0.13, 520, 'bullet_player', Math.round(atk * 1.15), false);
    }
  }

  fireSkillStarburst(player: Phaser.Physics.Arcade.Sprite, atk: number) {
    sfx.skill();
    this.vfx.shockwaveRing(player.x, player.y, 0x34d399, 86, 360, 4);
    this.vfx.shockwaveRing(player.x, player.y, 0xa855f7, 56, 280, 3);
    this.vfx.burstSparks(player.x, player.y, 0xa7f3d0, 24, 1.35);
    this.scene.cameras.main.shake(110, 0.005);

    for (let i = 0; i < 16; i++) {
      const a = (Math.PI * 2 * i) / 16;
      this.spawnPlayerBullet(player.x, player.y, a, 400, 'skill_orb', Math.round(atk * 1.6), true);
    }
    this.scene.time.delayedCall(120, () => {
      if (this.callbacks.isGameOver()) return;
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8 + 0.2;
        this.spawnPlayerBullet(player.x, player.y, a, 320, 'skill_orb', Math.round(atk * 1.3), false);
      }
    });
  }

  updateBullets(time: number, delta: number, player: Phaser.Physics.Arcade.Sprite) {
    this.trailTimer += delta;
    const emitTrail = this.trailTimer >= 42;
    if (emitTrail) this.trailTimer = 0;

    if (emitTrail) {
      for (const obj of this.playerBullets.getChildren()) {
        const b = obj as Phaser.Physics.Arcade.Sprite;
        if (!b.active) continue;
        const c = (b.getData('trailColor') as number) || 0x38bdf8;
        this.vfx.bulletTrail(b.x, b.y, c, b.texture.key === 'skill_orb' ? 18 : 11);
      }
    }

    for (const obj of this.enemyBullets.getChildren()) {
      const b = obj as Phaser.Physics.Arcade.Sprite;
      if (!b.active) continue;

      if (emitTrail) {
        const c = (b.getData('trailColor') as number) || 0xf43f5e;
        this.vfx.bulletTrail(b.x, b.y, c, b.texture.key.includes('boss') ? 16 : 10);
      }

      if (b.getData('homing') && time - (b.getData('bornAt') as number) < 950) {
        const body = b.body as Phaser.Physics.Arcade.Body;
        const curAngle = Math.atan2(body.velocity.y, body.velocity.x);
        const targetAngle = Phaser.Math.Angle.Between(b.x, b.y, player.x, player.y);
        const newAngle = Phaser.Math.Angle.RotateTo(curAngle, targetAngle, 0.025);
        const spd = Math.hypot(body.velocity.x, body.velocity.y);
        b.setVelocity(Math.cos(newAngle) * spd, Math.sin(newAngle) * spd);
        b.setRotation(newAngle);
      }

      if (!b.getData('grazed')) {
        const dist = Phaser.Math.Distance.Between(b.x, b.y, player.x, player.y);
        if (dist < 28 && dist > 9) {
          b.setData('grazed', true);
          this.vfx.grazeSpark((b.x + player.x) / 2, (b.y + player.y) / 2);
          this.callbacks.onGraze();
        }
      }
    }
  }

  fireBossPattern(
    boss: Phaser.Physics.Arcade.Sprite,
    info: EnemyData,
    player: Phaser.Physics.Arcade.Sprite,
    angleToPlayer: number,
    enraged: boolean
  ) {
    const pattern = info.bossPattern || 0;
    const ticks = info.bossPatternTicks || 0;

    if (pattern === 0) {
      info.fireTimer = enraged ? 220 : 320;
      info.bossAngle = (info.bossAngle || 0) + (enraged ? 0.38 : 0.32);
      const arms = enraged ? 6 : 4;
      for (let i = 0; i < arms; i++) {
        const a = info.bossAngle + (Math.PI * 2 * i) / arms;
        this.spawnEnemyBullet(boss.x, boss.y, a, enraged ? 215 : 185, 'bullet_boss');
      }
      info.bossPatternTicks = ticks + 1;
      if (info.bossPatternTicks >= 10) {
        info.bossPattern = 1;
        info.bossPatternTicks = 0;
        info.fireTimer = 700;
      }
    } else if (pattern === 1) {
      info.fireTimer = 950;
      const orbCount = enraged ? 8 : 6;
      this.vfx.muzzleFlash(boss.x, boss.y, 0xe11d48, 34);
      for (let i = 0; i < orbCount; i++) {
        const a = angleToPlayer + (Math.PI * 2 * i) / orbCount;
        const orb = this.spawnEnemyBullet(boss.x, boss.y, a, 165, 'bullet_boss');
        if (orb) {
          this.timeCallSplit(orb, a, enraged);
        }
      }
      info.bossPatternTicks = ticks + 1;
      if (info.bossPatternTicks >= 2) {
        info.bossPattern = 2;
        info.bossPatternTicks = 0;
        info.fireTimer = 850;
      }
    } else {
      info.fireTimer = enraged ? 1300 : 1650;
      const laserAngles = enraged ? [angleToPlayer - 0.16, angleToPlayer + 0.16] : [angleToPlayer];
      for (const la of laserAngles) {
        const sx = boss.x;
        const sy = boss.y;
        this.vfx.telegraphLaser(sx, sy, la, 720, 680, () => {
          if (this.callbacks.isGameOver()) return;
          sfx.laser();
          this.checkLaserHitPlayer(player, sx, sy, la, 720, 14);
        });
      }
      const tx = Phaser.Math.Clamp(player.x + Phaser.Math.Between(-30, 30), 60, ROOM_W - 60);
      const ty = Phaser.Math.Clamp(player.y + Phaser.Math.Between(-30, 30), 60, ROOM_H - 60);
      this.vfx.telegraphCircle(tx, ty, 44, 750, () => {
        if (this.callbacks.isGameOver()) return;
        for (let k = 0; k < 8; k++) {
          this.spawnEnemyBullet(tx, ty, (Math.PI * 2 * k) / 8, 175, 'bullet_boss_petal');
        }
      });
      info.bossPattern = 0;
      info.bossPatternTicks = 0;
    }
  }

  private timeCallSplit(orb: Phaser.Physics.Arcade.Sprite, baseAngle: number, enraged: boolean) {
    this.scene.time.delayedCall(620, () => {
      if (!orb.active || this.callbacks.isGameOver()) return;
      const ox = orb.x;
      const oy = orb.y;
      this.vfx.burstSparks(ox, oy, 0xfb7185, 8, 0.9);
      this.vfx.shockwaveRing(ox, oy, 0xe879f9, 22, 180, 2);
      orb.destroy();
      for (let p = 0; p < 5; p++) {
        const pa = baseAngle + (Math.PI * 2 * p) / 5;
        this.spawnEnemyBullet(ox, oy, pa, enraged ? 225 : 190, 'bullet_boss_petal');
      }
    });
  }

  private checkLaserHitPlayer(
    player: Phaser.Physics.Arcade.Sprite,
    x1: number,
    y1: number,
    angle: number,
    length: number,
    halfWidth: number
  ) {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const px = player.x - x1;
    const py = player.y - y1;
    const proj = px * dx + py * dy;
    if (proj < 0 || proj > length) return;
    const perpDist = Math.abs(px * -dy + py * dx);
    if (perpDist <= halfWidth) {
      this.callbacks.onLaserHitPlayer(18);
    }
  }
}

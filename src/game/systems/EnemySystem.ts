import Phaser from 'phaser';
import { ROOM_W, ROOM_H, EnemyData } from '../types';
import { sfx } from '../sound';
import { VfxManager } from '../vfx';
import { BulletSystem } from './BulletSystem';

export class EnemySystem {
  public readonly enemies: Phaser.Physics.Arcade.Group;
  private scene: Phaser.Scene;
  private vfx: VfxManager;
  private bullets: BulletSystem;
  private hpGfx: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, vfx: VfxManager, bullets: BulletSystem) {
    this.scene = scene;
    this.vfx = vfx;
    this.bullets = bullets;
    this.enemies = scene.physics.add.group();
    this.hpGfx = scene.add.graphics().setDepth(30);
  }

  clearAll() {
    for (const obj of this.enemies.getChildren()) {
      const e = obj as Phaser.Physics.Arcade.Sprite;
      const info = e.getData('info') as EnemyData | undefined;
      info?.shadow?.destroy();
    }
    this.enemies.clear(true, true);
    this.hpGfx.clear();
  }

  spawnGroup(type: 'slime' | 'goblin' | 'mage', count: number, roomIndex: number) {
    const tex = type === 'mage' ? 'mage_enemy_0' : `${type}_0`;
    for (let i = 0; i < count; i++) {
      const x = Phaser.Math.Between(90, ROOM_W - 90);
      const y = Phaser.Math.Between(80, ROOM_H / 2);
      const e = this.enemies.create(x, y, tex) as Phaser.Physics.Arcade.Sprite;
      e.setDepth(8).setCollideWorldBounds(true).setSize(24, 24);
      const shadow = this.scene.add.image(x, y + 14, 'shadow_oval').setDepth(4);
      const hp = type === 'slime' ? 45 + roomIndex * 10 : type === 'goblin' ? 60 + roomIndex * 12 : 80 + roomIndex * 15;
      const data: EnemyData = {
        hp,
        maxHp: hp,
        speed: type === 'slime' ? 75 : type === 'goblin' ? 95 : 55,
        type,
        fireTimer: Phaser.Math.Between(600, 1500),
        shadow,
      };
      e.setData('info', data);
      this.vfx.shockwaveRing(x, y, 0xa855f7, 28, 280, 2);
    }
  }

  spawnBoss(): EnemyData {
    const boss = this.enemies.create(ROOM_W / 2, 130, 'boss_0') as Phaser.Physics.Arcade.Sprite;
    boss.setDepth(9).setCollideWorldBounds(true).setScale(1.25).setSize(48, 48);
    const shadow = this.scene.add.image(ROOM_W / 2, 165, 'shadow_oval').setDepth(4).setScale(2.4, 1.5);
    const data: EnemyData = {
      hp: 950,
      maxHp: 950,
      speed: 65,
      type: 'boss',
      fireTimer: 900,
      phase: 1,
      bossAngle: 0,
      bossPattern: 0,
      bossPatternTicks: 0,
      shadow,
    };
    boss.setData('info', data);
    this.vfx.shockwaveRing(ROOM_W / 2, 130, 0xdc2626, 110, 500, 4);
    return data;
  }

  getNearestAngleFrom(x: number, y: number, fallbackAngle: number): number {
    let bestDist = Infinity;
    let bestAngle = fallbackAngle;
    for (const obj of this.enemies.getChildren()) {
      const e = obj as Phaser.Physics.Arcade.Sprite;
      if (!e.active) continue;
      const d = Phaser.Math.Distance.Between(x, y, e.x, e.y);
      if (d < bestDist) {
        bestDist = d;
        bestAngle = Phaser.Math.Angle.Between(x, y, e.x, e.y);
      }
    }
    return bestAngle;
  }

  getBossData(): EnemyData | null {
    for (const obj of this.enemies.getChildren()) {
      const e = obj as Phaser.Physics.Arcade.Sprite;
      const info = e.getData('info') as EnemyData | undefined;
      if (info?.type === 'boss') return info;
    }
    return null;
  }

  update(
    delta: number,
    animFrame: number,
    player: Phaser.Physics.Arcade.Sprite,
    isGameOver: boolean,
    onBossPhase2: (x: number, y: number) => void
  ) {
    this.hpGfx.clear();

    for (const obj of this.enemies.getChildren()) {
      const e = obj as Phaser.Physics.Arcade.Sprite;
      if (!e.active) continue;
      const info = e.getData('info') as EnemyData;

      const baseKey = info.type === 'mage' ? 'mage_enemy' : info.type;
      e.setTexture(`${baseKey}_${animFrame}`);
      if (info.shadow) {
        info.shadow.setPosition(e.x, e.y + (info.type === 'boss' ? 35 : 15));
      }

      if (info.type !== 'boss' && info.hp < info.maxHp) {
        const bw = 28;
        const bx = e.x - bw / 2;
        const by = e.y - 24;
        this.hpGfx.fillStyle(0x0f172a, 0.85).fillRect(bx - 1, by - 1, bw + 2, 6);
        this.hpGfx.fillStyle(0xef4444, 1).fillRect(bx, by, bw * Math.max(0, info.hp / info.maxHp), 4);
      }

      const angleToPlayer = Phaser.Math.Angle.Between(e.x, e.y, player.x, player.y);
      const dist = Phaser.Math.Distance.Between(e.x, e.y, player.x, player.y);
      e.setFlipX(player.x < e.x);

      if (info.type === 'slime') {
        e.setVelocity(Math.cos(angleToPlayer) * info.speed, Math.sin(angleToPlayer) * info.speed);
      } else if (info.type === 'goblin') {
        const moveSpd = dist > 180 ? info.speed : dist < 110 ? -info.speed * 0.7 : 0;
        e.setVelocity(Math.cos(angleToPlayer) * moveSpd, Math.sin(angleToPlayer) * moveSpd);
        info.fireTimer -= delta;
        if (info.fireTimer <= 0) {
          info.fireTimer = 1550;
          this.vfx.muzzleFlash(e.x, e.y, 0xef4444, 14);
          this.bullets.spawnEnemyBullet(e.x, e.y, angleToPlayer, 240, 'bullet_enemy');
          this.scene.time.delayedCall(150, () => {
            if (!e.active || isGameOver) return;
            const a2 = Phaser.Math.Angle.Between(e.x, e.y, player.x, player.y);
            this.bullets.spawnEnemyBullet(e.x, e.y, a2, 255, 'bullet_enemy');
          });
        }
      } else if (info.type === 'mage') {
        e.setVelocity(0, 0);
        info.fireTimer -= delta;
        if (info.fireTimer <= 0) {
          info.fireTimer = 1850;
          this.vfx.muzzleFlash(e.x, e.y, 0xa855f7, 18);
          for (let k = -1; k <= 1; k++) {
            this.bullets.spawnEnemyBullet(e.x, e.y, angleToPlayer + k * 0.3, 185, 'bullet_enemy_orb', k === 0);
          }
        }
      } else if (info.type === 'boss') {
        const enraged = info.hp < info.maxHp * 0.5;
        if (enraged && info.phase === 1) {
          info.phase = 2;
          sfx.bossWarn();
          this.vfx.shockwaveRing(e.x, e.y, 0xf43f5e, 140, 480, 5);
          this.scene.cameras.main.shake(240, 0.01);
          onBossPhase2(e.x, e.y);
        }
        const moveSpd = enraged ? info.speed * 1.2 : info.speed;
        e.setVelocity(Math.cos(angleToPlayer) * moveSpd, Math.sin(angleToPlayer) * moveSpd);
        info.fireTimer -= delta;
        if (info.fireTimer <= 0) {
          this.bullets.fireBossPattern(e, info, player, angleToPlayer, enraged);
        }
      }
    }
  }
}

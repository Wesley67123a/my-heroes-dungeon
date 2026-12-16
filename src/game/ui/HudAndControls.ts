import Phaser from 'phaser';
import { ROOM_W, ROOM_H, MAX_ROOMS, PlayerStats, EnemyData } from '../types';

export interface ControlCallbacks {
  onAttackChange: (held: boolean) => void;
  onDash: () => void;
  onSkill1: () => void;
  onSkill2: () => void;
  onSkill3: () => void;
  onRestart: () => void;
}

interface SkillSlot {
  x: number;
  y: number;
  radius: number;
  maxCd: number;
  prevCd: number;
  color: number;
  frame: Phaser.GameObjects.Arc;
  icon: Phaser.GameObjects.Image;
  sweepGfx: Phaser.GameObjects.Graphics;
  cdText: Phaser.GameObjects.Text;
}

export class HudAndControls {
  private scene: Phaser.Scene;
  private hudFrame: Phaser.GameObjects.Graphics;
  private hudHpBar: Phaser.GameObjects.Graphics;
  private hudXpBar: Phaser.GameObjects.Graphics;
  private hudText: Phaser.GameObjects.Text;
  private bossBarBg: Phaser.GameObjects.Graphics;
  private bossBarFill: Phaser.GameObjects.Graphics;
  private bossNameText: Phaser.GameObjects.Text;

  private joyBase: Phaser.GameObjects.Arc;
  private joyThumb: Phaser.GameObjects.Arc;
  private joyPointerId: number | null = null;
  private joyOrigin = new Phaser.Math.Vector2(0, 0);
  public readonly joyVec = new Phaser.Math.Vector2(0, 0);

  private attackIcon!: Phaser.GameObjects.Image;
  private slots: Record<'dash' | 's1' | 's2' | 's3', SkillSlot>;

  constructor(scene: Phaser.Scene, callbacks: ControlCallbacks) {
    this.scene = scene;
    scene.cameras.main.setBounds(0, 0, ROOM_W, ROOM_H);

    // Top-left RPG HUD Panel
    this.hudFrame = scene.add.graphics().setDepth(99).setScrollFactor(0);
    this.hudFrame.fillStyle(0x090712, 0.72).fillRoundedRect(10, 8, 296, 56, 8);
    this.hudFrame.lineStyle(1.5, 0x475569, 0.75).strokeRoundedRect(10, 8, 296, 56, 8);

    this.hudHpBar = scene.add.graphics().setDepth(100).setScrollFactor(0);
    this.hudXpBar = scene.add.graphics().setDepth(100).setScrollFactor(0);
    this.hudText = scene.add
      .text(18, 44, '', { fontSize: '11px', color: '#e2e8f0', fontStyle: 'bold', stroke: '#000', strokeThickness: 3 })
      .setDepth(100)
      .setScrollFactor(0);

    // Boss HP Bar
    this.bossBarBg = scene.add.graphics().setDepth(100).setScrollFactor(0).setVisible(false);
    this.bossBarFill = scene.add.graphics().setDepth(101).setScrollFactor(0).setVisible(false);
    this.bossNameText = scene.add
      .text(ROOM_W / 2, 12, '深渊魔王 · 玛尔斯', {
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

    // Virtual Joystick
    this.joyBase = scene.add.circle(100, ROOM_H - 100, 48, 0xffffff, 0.08).setDepth(90).setStrokeStyle(2, 0x94a3b8, 0.32);
    this.joyThumb = scene.add.circle(100, ROOM_H - 100, 22, 0x38bdf8, 0.55).setDepth(91).setStrokeStyle(1.5, 0xe0f2fe, 0.7);

    scene.input.addPointer(3);
    scene.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.x < ROOM_W * 0.5 && this.joyPointerId === null) {
        this.joyPointerId = p.id;
        this.joyOrigin.set(p.x, p.y);
        this.joyBase.setPosition(p.x, p.y).setAlpha(1);
        this.joyThumb.setPosition(p.x, p.y).setAlpha(1);
      }
    });
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => {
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
        this.joyBase.setPosition(100, ROOM_H - 100);
        this.joyThumb.setPosition(100, ROOM_H - 100);
      }
    };
    scene.input.on('pointerup', resetJoy);
    scene.input.on('pointercancel', resetJoy);

    // Primary Attack Button with Weapon Icon
    this.createAttackButton(ROOM_W - 72, ROOM_H - 72, 36, callbacks.onAttackChange);

    // 4 RPG Skill Icon Slots arranged in an ergonomic arc
    this.slots = {
      dash: this.createSkillSlot(ROOM_W - 154, ROOM_H - 54, 24, 1300, 0xfbbf24, 'skill_dash', '冲刺', 'SPC', callbacks.onDash),
      s1: this.createSkillSlot(ROOM_W - 146, ROOM_H - 118, 24, 3000, 0x34d399, 'skill_scatter', '散射', 'K', callbacks.onSkill1),
      s2: this.createSkillSlot(ROOM_W - 90, ROOM_H - 152, 24, 6000, 0xa855f7, 'skill_starburst', '星爆', 'L', callbacks.onSkill2),
      s3: this.createSkillSlot(ROOM_W - 34, ROOM_H - 140, 24, 10000, 0xf43f5e, 'skill_berserk', '狂暴', 'U', callbacks.onSkill3),
    };
  }

  private createAttackButton(x: number, y: number, radius: number, onAttackChange: (held: boolean) => void) {
    const outer = this.scene.add.circle(x, y, radius + 3, 0x0ea5e9, 0.18).setDepth(89).setStrokeStyle(2, 0x38bdf8, 0.8);
    const bg = this.scene.add.circle(x, y, radius, 0x0f172a, 0.82).setDepth(90).setInteractive();

    this.attackIcon = this.scene.add
      .image(x, y - 2, 'weapon_bow')
      .setDepth(91)
      .setDisplaySize(44, 44)
      .setRotation(-0.45);

    this.scene.add
      .text(x, y + radius - 6, 'J · 普攻', {
        fontSize: '10px',
        color: '#e0f2fe',
        fontStyle: 'bold',
        stroke: '#000',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(93);

    bg.on('pointerdown', () => {
      outer.setScale(0.94);
      bg.setScale(0.94);
      this.attackIcon.setScale(this.attackIcon.scaleX * 0.92);
      onAttackChange(true);
    });
    const up = () => {
      outer.setScale(1);
      bg.setScale(1);
      this.attackIcon.setDisplaySize(44, 44);
      onAttackChange(false);
    };
    bg.on('pointerup', up);
    bg.on('pointerout', up);
  }

  private createSkillSlot(
    x: number,
    y: number,
    radius: number,
    maxCd: number,
    color: number,
    iconKey: string,
    label: string,
    hotkey: string,
    onPress: () => void
  ): SkillSlot {
    // Dark RPG socket + colored border
    this.scene.add.circle(x, y, radius + 3, 0x090712, 0.85).setDepth(89);
    const frame = this.scene.add
      .circle(x, y, radius + 1, 0x0f172a, 0.9)
      .setDepth(90)
      .setStrokeStyle(2.5, color, 0.95)
      .setInteractive();

    const icon = this.scene.add
      .image(x, y, iconKey)
      .setDepth(91)
      .setDisplaySize(radius * 1.65, radius * 1.65);

    // Circular mask so square pixel icon fits cleanly inside the circular RPG slot
    const maskShape = this.scene.make.graphics({ x: 0, y: 0 });
    maskShape.fillStyle(0xffffff);
    maskShape.fillCircle(x, y, radius - 1);
    icon.setMask(maskShape.createGeometryMask());

    const sweepGfx = this.scene.add.graphics().setDepth(92);

    const cdText = this.scene.add
      .text(x, y, '', { fontSize: '13px', color: '#ffffff', fontStyle: 'bold', stroke: '#000', strokeThickness: 4 })
      .setOrigin(0.5)
      .setDepth(94);

    // Hotkey badge top-right
    this.scene.add
      .text(x + radius - 3, y - radius + 2, hotkey, {
        fontSize: '9px',
        color: '#fef08a',
        backgroundColor: '#0f172a',
        padding: { x: 3, y: 1 },
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setDepth(95);

    // Skill label below slot
    this.scene.add
      .text(x, y + radius + 9, label, {
        fontSize: '10px',
        color: '#e2e8f0',
        fontStyle: 'bold',
        stroke: '#000',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(94);

    frame.on('pointerdown', () => {
      frame.setScale(0.92);
      this.scene.time.delayedCall(90, () => frame.setScale(1));
      onPress();
    });

    return { x, y, radius, maxCd, prevCd: 0, color, frame, icon, sweepGfx, cdText };
  }

  private updateSlot(slot: SkillSlot, cdMs: number) {
    slot.sweepGfx.clear();
    if (cdMs > 0) {
      const ratio = Phaser.Math.Clamp(cdMs / slot.maxCd, 0, 1);
      const startAngle = -Math.PI / 2;
      const endAngle = startAngle + Math.PI * 2 * ratio;
      slot.sweepGfx.fillStyle(0x020617, 0.72);
      slot.sweepGfx.slice(slot.x, slot.y, slot.radius - 1, startAngle, endAngle, false);
      slot.sweepGfx.fillPath();
      slot.icon.setTint(0x64748b);
      slot.frame.setStrokeStyle(2, 0x475569, 0.8);
      slot.cdText.setText(`${(cdMs / 1000).toFixed(1)}`);
    } else {
      slot.icon.clearTint();
      slot.frame.setStrokeStyle(2.5, slot.color, 0.95);
      slot.cdText.setText('');
      if (slot.prevCd > 0) {
        // Ready pulse flash!
        const flash = this.scene.add.circle(slot.x, slot.y, slot.radius, slot.color, 0.55).setDepth(96);
        this.scene.tweens.add({
          targets: flash,
          scale: 1.45,
          alpha: 0,
          duration: 240,
          onComplete: () => flash.destroy(),
        });
      }
    }
    slot.prevCd = cdMs;
  }

  setOverdriveIcon(active: boolean) {
    this.attackIcon.setTexture(active ? 'weapon_bow_overdrive' : 'weapon_bow');
  }

  setBossBarVisible(visible: boolean) {
    this.bossBarBg.setVisible(visible);
    this.bossBarFill.setVisible(visible);
    this.bossNameText.setVisible(visible);
  }

  update(
    stats: PlayerStats,
    roomIndex: number,
    cooldowns: { dash: number; s1: number; s2: number; s3: number },
    bossData: EnemyData | null
  ) {
    this.hudHpBar.clear();
    this.hudHpBar.fillStyle(0x0f172a, 0.92).fillRoundedRect(16, 14, 282, 14, 4);
    this.hudHpBar.fillStyle(0xef4444, 1).fillRoundedRect(18, 16, 278 * (stats.hp / stats.maxHp), 10, 3);
    this.hudHpBar.fillStyle(0xfca5a5, 0.5).fillRect(18, 16, 278 * (stats.hp / stats.maxHp), 3);

    this.hudXpBar.clear();
    this.hudXpBar.fillStyle(0x0f172a, 0.92).fillRoundedRect(16, 31, 282, 8, 3);
    this.hudXpBar.fillStyle(0x38bdf8, 1).fillRoundedRect(17, 32, 280 * (stats.xp / stats.xpToNext), 6, 2);

    this.hudText.setText(
      `Lv.${stats.level}  HP:${stats.hp}/${stats.maxHp}  ATK:${stats.atk}  G:${stats.coins}  擦弹:${stats.grazeCount}  [${roomIndex}/${MAX_ROOMS}]`
    );

    this.updateSlot(this.slots.dash, cooldowns.dash);
    this.updateSlot(this.slots.s1, cooldowns.s1);
    this.updateSlot(this.slots.s2, cooldowns.s2);
    this.updateSlot(this.slots.s3, cooldowns.s3);

    if (this.bossBarBg.visible && bossData) {
      const ratio = Math.max(0, bossData.hp / bossData.maxHp);
      this.bossBarBg.clear().fillStyle(0x0f172a, 0.92).fillRoundedRect(ROOM_W / 2 - 162, 34, 324, 14, 4);
      this.bossBarFill.clear().fillStyle(bossData.phase === 2 ? 0xf43f5e : 0xdc2626, 1).fillRoundedRect(ROOM_W / 2 - 160, 36, 320 * ratio, 10, 3);
      this.bossBarFill.fillStyle(0xfca5a5, 0.45).fillRect(ROOM_W / 2 - 160, 36, 320 * ratio, 3);
    }
  }

  showEndOverlay(title: string, color: string, stats: PlayerStats, onRestart: () => void) {
    this.scene.add.rectangle(ROOM_W / 2, ROOM_H / 2, ROOM_W, ROOM_H, 0x000000, 0.68).setDepth(150);
    this.scene.add
      .text(ROOM_W / 2, ROOM_H / 2 - 48, title, {
        fontSize: '28px',
        color,
        fontStyle: 'bold',
        stroke: '#000',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(151);

    this.scene.add
      .text(ROOM_W / 2, ROOM_H / 2 - 6, `Lv.${stats.level}  ·  金币 ${stats.coins}  ·  擦弹 ${stats.grazeCount}`, {
        fontSize: '15px',
        color: '#cbd5e1',
        fontStyle: 'bold',
        stroke: '#000',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(151);

    const btn = this.scene.add
      .text(ROOM_W / 2, ROOM_H / 2 + 42, '点击重新开始', {
        fontSize: '20px',
        color: '#ffffff',
        backgroundColor: '#2563eb',
        padding: { x: 20, y: 10 },
      })
      .setOrigin(0.5)
      .setDepth(151)
      .setInteractive();
    btn.on('pointerdown', onRestart);
  }
}

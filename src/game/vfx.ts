import Phaser from 'phaser';

export class VfxManager {
  private scene: Phaser.Scene;
  private sparkEmitter: Phaser.GameObjects.Particles.ParticleEmitter;
  private dustEmitter: Phaser.GameObjects.Particles.ParticleEmitter;
  private damageOverlay: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;

    // Reusable burst emitter for sparks, blood/slime splashes, pickups, graze
    this.sparkEmitter = scene.add.particles(0, 0, 'pixel_particle', {
      speed: { min: 50, max: 210 },
      scale: { start: 1.4, end: 0 },
      alpha: { start: 1, end: 0 },
      lifespan: { min: 180, max: 420 },
      blendMode: Phaser.BlendModes.ADD,
      emitting: false,
    });
    this.sparkEmitter.setDepth(60);

    // Subtle floating dungeon dust motes
    this.dustEmitter = scene.add.particles(0, 0, 'pixel_particle', {
      x: { min: 40, max: 760 },
      y: { min: 40, max: 500 },
      speedX: { min: -8, max: 8 },
      speedY: { min: -16, max: -4 },
      scale: { start: 0.7, end: 0.2 },
      alpha: { start: 0.28, end: 0 },
      lifespan: { min: 2500, max: 4500 },
      tint: [0x94a3b8, 0xfbbf24, 0x38bdf8],
      frequency: 160,
      blendMode: Phaser.BlendModes.ADD,
    });
    this.dustEmitter.setDepth(15);

    // Screen-edge red vignette flash when player takes damage
    this.damageOverlay = scene.add.graphics().setDepth(140).setScrollFactor(0).setAlpha(0);
    this.drawDamageBorder();
  }

  private drawDamageBorder() {
    const w = 800;
    const h = 540;
    this.damageOverlay.clear();
    this.damageOverlay.lineStyle(22, 0xef4444, 0.55);
    this.damageOverlay.strokeRect(0, 0, w, h);
    this.damageOverlay.lineStyle(46, 0xdc2626, 0.25);
    this.damageOverlay.strokeRect(0, 0, w, h);
  }

  flashDamageEdge() {
    this.scene.tweens.killTweensOf(this.damageOverlay);
    this.damageOverlay.setAlpha(1);
    this.scene.tweens.add({
      targets: this.damageOverlay,
      alpha: 0,
      duration: 320,
      ease: 'Cubic.Out',
    });
  }

  burstSparks(x: number, y: number, tint: number, count = 8, speedScale = 1) {
    this.sparkEmitter.setParticleTint(tint);
    this.sparkEmitter.setParticleSpeed(50 * speedScale, 200 * speedScale);
    this.sparkEmitter.explode(count, x, y);
  }

  muzzleFlash(x: number, y: number, tint: number, radius = 14) {
    const glow = this.scene.add
      .image(x, y, 'glow_soft')
      .setDepth(25)
      .setTint(tint)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDisplaySize(radius * 2, radius * 2)
      .setAlpha(0.9);
    this.scene.tweens.add({
      targets: glow,
      alpha: 0,
      scaleX: glow.scaleX * 1.5,
      scaleY: glow.scaleY * 1.5,
      duration: 110,
      onComplete: () => glow.destroy(),
    });
  }

  shockwaveRing(x: number, y: number, color: number, maxRadius = 46, duration = 280, lineWidth = 3) {
    const ring = this.scene.add.circle(x, y, 6, color, 0).setDepth(35);
    ring.setStrokeStyle(lineWidth, color, 0.95);
    ring.setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({
      targets: ring,
      radius: maxRadius,
      alpha: 0,
      duration,
      ease: 'Cubic.Out',
      onUpdate: () => {
        ring.setStrokeStyle(Math.max(1, lineWidth * ring.alpha), color, ring.alpha);
      },
      onComplete: () => ring.destroy(),
    });
  }

  slashArc(x: number, y: number, angle: number, color = 0x38bdf8, radius = 54) {
    const g = this.scene.add.graphics().setDepth(36).setPosition(x, y).setRotation(angle);
    g.setBlendMode(Phaser.BlendModes.ADD);
    g.lineStyle(5, color, 0.9);
    g.beginPath();
    g.arc(0, 0, radius, -0.65, 0.65, false);
    g.strokePath();
    g.lineStyle(2, 0xffffff, 0.95);
    g.beginPath();
    g.arc(0, 0, radius - 3, -0.5, 0.5, false);
    g.strokePath();
    this.scene.tweens.add({
      targets: g,
      scaleX: 1.45,
      scaleY: 1.45,
      alpha: 0,
      duration: 200,
      ease: 'Quad.Out',
      onComplete: () => g.destroy(),
    });
  }

  enemyExplosion(x: number, y: number, color: number, isBoss = false) {
    this.burstSparks(x, y, color, isBoss ? 48 : 16, isBoss ? 1.8 : 1.1);
    this.burstSparks(x, y, 0xffffff, isBoss ? 22 : 6, isBoss ? 1.4 : 0.9);
    this.shockwaveRing(x, y, color, isBoss ? 130 : 42, isBoss ? 520 : 260, isBoss ? 5 : 3);
    this.muzzleFlash(x, y, color, isBoss ? 75 : 26);
    if (isBoss) {
      this.scene.cameras.main.shake(380, 0.015);
    }
  }

  grazeSpark(x: number, y: number) {
    this.burstSparks(x, y, 0x7dd3fc, 4, 0.7);
  }

  spawnAfterimage(source: Phaser.GameObjects.Sprite, tint = 0x38bdf8) {
    const ghost = this.scene.add
      .sprite(source.x, source.y, source.texture.key)
      .setDepth(source.depth - 1)
      .setFlipX(source.flipX)
      .setScale(source.scaleX, source.scaleY)
      .setTint(tint)
      .setAlpha(0.55)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({
      targets: ghost,
      alpha: 0,
      scaleX: source.scaleX * 0.82,
      scaleY: source.scaleY * 0.82,
      duration: 200,
      onComplete: () => ghost.destroy(),
    });
  }

  /**
   * Draws a red telegraph line from (x1, y1) at `angle` for `length`, then fires a thick laser beam
   * and invokes `onFire(x1, y1, angle, length)` so the scene can check line-player collision.
   */
  telegraphLaser(
    x1: number,
    y1: number,
    angle: number,
    length: number,
    delayMs: number,
    onFire: () => void
  ) {
    const x2 = x1 + Math.cos(angle) * length;
    const y2 = y1 + Math.sin(angle) * length;

    const guide = this.scene.add.graphics().setDepth(28);
    guide.setBlendMode(Phaser.BlendModes.ADD);

    const tweenState = { t: 0 };
    this.scene.tweens.add({
      targets: tweenState,
      t: 1,
      duration: delayMs,
      onUpdate: () => {
        guide.clear();
        const pulse = 0.35 + 0.45 * Math.abs(Math.sin(tweenState.t * Math.PI * 5));
        const width = Phaser.Math.Linear(10, 2, tweenState.t);
        guide.lineStyle(width, 0xf43f5e, pulse * 0.45);
        guide.lineBetween(x1, y1, x2, y2);
        guide.lineStyle(1.5, 0xfef08a, 0.85);
        guide.lineBetween(x1, y1, x2, y2);
      },
      onComplete: () => {
        guide.destroy();
        // Fire thick beam
        const beam = this.scene.add.graphics().setDepth(40);
        beam.setBlendMode(Phaser.BlendModes.ADD);
        beam.lineStyle(22, 0xc026d3, 0.75);
        beam.lineBetween(x1, y1, x2, y2);
        beam.lineStyle(10, 0xf43f5e, 0.9);
        beam.lineBetween(x1, y1, x2, y2);
        beam.lineStyle(4, 0xffffff, 1);
        beam.lineBetween(x1, y1, x2, y2);

        this.muzzleFlash(x1, y1, 0xe879f9, 34);
        this.scene.cameras.main.shake(140, 0.007);
        onFire();

        this.scene.tweens.add({
          targets: beam,
          alpha: 0,
          duration: 240,
          ease: 'Cubic.Out',
          onComplete: () => beam.destroy(),
        });
      },
    });
  }

  /**
   * Ground circle warning that fills up and triggers an impact burst.
   */
  telegraphCircle(x: number, y: number, radius: number, delayMs: number, onImpact: () => void) {
    const g = this.scene.add.graphics().setDepth(4);
    const state = { p: 0 };
    this.scene.tweens.add({
      targets: state,
      p: 1,
      duration: delayMs,
      onUpdate: () => {
        g.clear();
        g.lineStyle(2, 0xf43f5e, 0.9);
        g.strokeCircle(x, y, radius);
        g.fillStyle(0xf43f5e, 0.22);
        g.fillCircle(x, y, radius * state.p);
      },
      onComplete: () => {
        g.destroy();
        this.shockwaveRing(x, y, 0xf43f5e, radius * 1.25, 240, 3);
        this.burstSparks(x, y, 0xfb7185, 12, 1.1);
        onImpact();
      },
    });
  }

  bulletTrail(x: number, y: number, tint: number, size = 12) {
    const t = this.scene.add
      .image(x, y, 'glow_soft')
      .setDepth(8)
      .setTint(tint)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDisplaySize(size, size)
      .setAlpha(0.65);
    this.scene.tweens.add({
      targets: t,
      alpha: 0,
      scaleX: t.scaleX * 0.4,
      scaleY: t.scaleY * 0.4,
      duration: 130,
      onComplete: () => t.destroy(),
    });
  }

}

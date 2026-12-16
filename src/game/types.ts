import Phaser from 'phaser';

export const ROOM_W = 800;
export const ROOM_H = 540;
export const MAX_ROOMS = 5;

export type EnemyType = 'slime' | 'goblin' | 'mage' | 'boss';

export interface EnemyData {
  hp: number;
  maxHp: number;
  speed: number;
  type: EnemyType;
  fireTimer: number;
  phase?: number;
  bossAngle?: number;
  bossPattern?: number;
  bossPatternTicks?: number;
  shadow?: Phaser.GameObjects.Image;
}

export interface PlayerStats {
  hp: number;
  maxHp: number;
  level: number;
  xp: number;
  xpToNext: number;
  atk: number;
  coins: number;
  grazeCount: number;
  speed: number;
}

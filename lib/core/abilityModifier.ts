// AbilityModifier (SW-04 그림 2-3, FR-08-02): abilities that change how much damage a type deals to the holder.
import type { TypeName } from './types';

export interface AbilityEffect {
  /** Multiplier applied on top of the type chart for each attacking type. */
  multipliers: Partial<Record<TypeName, number>>;
  /** One-line explanation shown next to the adjusted cell (FR-08-02). */
  note: string;
}

export const ABILITY_EFFECTS: Record<string, AbilityEffect> = {
  Levitate: { multipliers: { ground: 0 }, note: '부유: 땅 기술을 받지 않아요' },
  'Earth Eater': { multipliers: { ground: 0 }, note: '흙먹기: 땅 기술을 받지 않아요' },
  'Water Absorb': { multipliers: { water: 0 }, note: '저수: 물 기술을 받지 않아요' },
  'Storm Drain': { multipliers: { water: 0 }, note: '마중물: 물 기술을 받지 않아요' },
  'Dry Skin': { multipliers: { water: 0, fire: 1.25 }, note: '건조피부: 물 기술은 받지 않고 불꽃 기술은 더 아파요' },
  'Volt Absorb': { multipliers: { electric: 0 }, note: '축전: 전기 기술을 받지 않아요' },
  'Lightning Rod': { multipliers: { electric: 0 }, note: '피뢰침: 전기 기술을 받지 않아요' },
  'Motor Drive': { multipliers: { electric: 0 }, note: '전기엔진: 전기 기술을 받지 않아요' },
  'Flash Fire': { multipliers: { fire: 0 }, note: '타오르는불꽃: 불꽃 기술을 받지 않아요' },
  'Well-Baked Body': { multipliers: { fire: 0 }, note: '노릇노릇바디: 불꽃 기술을 받지 않아요' },
  'Sap Sipper': { multipliers: { grass: 0 }, note: '초식: 풀 기술을 받지 않아요' },
  'Thick Fat': { multipliers: { fire: 0.5, ice: 0.5 }, note: '두꺼운지방: 불꽃·얼음 기술을 반만 받아요' },
  Heatproof: { multipliers: { fire: 0.5 }, note: '내열: 불꽃 기술을 반만 받아요' },
  'Water Bubble': { multipliers: { fire: 0.5 }, note: '수포: 불꽃 기술을 반만 받아요' },
  'Purifying Salt': { multipliers: { ghost: 0.5 }, note: '정화의소금: 고스트 기술을 반만 받아요' },
  Fluffy: { multipliers: { fire: 2 }, note: '복슬복슬: 불꽃 기술을 두 배로 받아요' },
};

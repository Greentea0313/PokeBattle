// RoleClassifier (SW-04 그림 2-3, FR-03-07): role and attack style from the rank-1 set.
import type { Dictionary, Pokemon, PokemonSet, Role } from './types';

export type AttackStyle = 'physical' | 'special' | 'mixed' | 'none';

const HAZARDS = new Set(['Stealth Rock', 'Spikes', 'Toxic Spikes', 'Sticky Web']);
const LEAD_TOOLS = new Set(['Fake Out', 'Taunt']);
const SETUP = new Set([
  'Swords Dance', 'Dragon Dance', 'Nasty Plot', 'Calm Mind', 'Bulk Up', 'Quiver Dance', 'Shell Smash',
  'Belly Drum', 'Coil', 'Shift Gear', 'Tidy Up', 'Victory Dance', 'Agility', 'Iron Defense',
]);
const RECOVERY = new Set(['Recover', 'Roost', 'Slack Off', 'Synthesis', 'Moonlight', 'Morning Sun', 'Soft-Boiled', 'Wish', 'Rest', 'Shore Up', 'Strength Sap']);
const BREAKER_ITEMS = new Set(['Choice Band', 'Choice Specs', 'Life Orb', 'Expert Belt']);

export interface RoleResult {
  role: Role;
  style: AttackStyle;
}

export function attackStyle(set: PokemonSet | undefined, dictionary: Dictionary): AttackStyle {
  if (!set) return 'none';
  let physical = 0;
  let special = 0;
  for (const move of set.moves) {
    const category = dictionary.moves[move.name]?.category;
    if (category === 'physical') physical += 1;
    if (category === 'special') special += 1;
  }
  if (physical === 0 && special === 0) return 'none';
  if (physical > 0 && special > 0 && Math.abs(physical - special) <= 1) return 'mixed';
  return physical > special ? 'physical' : 'special';
}

/**
 * Deterministic role rules, checked in order:
 * 선봉(lead) hazards / Fake Out / Focus Sash → 쿠션(cushion) HP + a defense invested or recovery
 * → 서포트(support) two or more non-setup status moves → 돌파(breaker) power items or no speed investment
 * → 에이스(ace) the remaining attackers.
 */
export function classifyRole(pokemon: Pokemon, set: PokemonSet | undefined, dictionary: Dictionary): RoleResult {
  const style = attackStyle(set, dictionary);
  if (!set) {
    // No set data: guess from stats only.
    const bulky = pokemon.stats.hp + pokemon.stats.def + pokemon.stats.spd > 2 * (pokemon.stats.atk + pokemon.stats.spa + pokemon.stats.spe) * 0.75;
    return { role: bulky ? 'cushion' : 'ace', style };
  }
  const moves = set.moves.map((move) => move.name);
  const focus = new Set(set.spread.focus);
  const statusMoves = moves.filter((name) => dictionary.moves[name]?.category === 'status' && !SETUP.has(name));
  if (moves.some((name) => HAZARDS.has(name) || LEAD_TOOLS.has(name)) || set.item.name === 'Focus Sash') {
    return { role: 'lead', style };
  }
  if (focus.has('hp') && (focus.has('def') || focus.has('spd'))) return { role: 'cushion', style };
  if (focus.has('hp') && moves.some((name) => RECOVERY.has(name))) return { role: 'cushion', style };
  if (statusMoves.length >= 2) return { role: 'support', style };
  if (BREAKER_ITEMS.has(set.item.name) || !focus.has('spe')) return { role: 'breaker', style };
  return { role: 'ace', style };
}

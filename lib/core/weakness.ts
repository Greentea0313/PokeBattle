// WeaknessAnalyzer (SW-04 그림 2-3, FR-08-01~06).
import { ABILITY_EFFECTS } from './abilityModifier';
import { typeMultiplier } from './typeChart';
import { TYPES } from './types';
import type { TypeName } from './types';

export interface WeaknessMember {
  id: string;
  types: readonly TypeName[];
  /** The ability of the assigned set (English name); null when unknown. */
  ability: string | null;
}

export interface MemberMultiplier {
  id: string;
  multiplier: number;
  /** True when the ability changed the type-chart value (FR-08-02 small mark). */
  adjusted: boolean;
}

export type Highlight = 'red' | 'yellow' | null;

export interface TypeRow {
  type: TypeName;
  quad: number;
  double: number;
  half: number;
  quarter: number;
  immune: number;
  members: MemberMultiplier[];
  /** Members that take 0.5× or less from this type (FR-08-06). */
  coveredBy: string[];
  highlight: Highlight;
}

export interface WeaknessSummary {
  rows: TypeRow[];
  /** 2~3 most dangerous attacking types (FR-08-04). */
  warnings: TypeName[];
  /** Types the team handles well: nobody weak, two or more resist. */
  solid: TypeName[];
}

export function memberMultiplier(attack: TypeName, member: WeaknessMember): MemberMultiplier {
  const base = typeMultiplier(attack, member.types);
  const effect = member.ability ? ABILITY_EFFECTS[member.ability] : undefined;
  const factor = effect?.multipliers[attack];
  if (factor === undefined) return { id: member.id, multiplier: base, adjusted: false };
  const multiplier = base * factor;
  return { id: member.id, multiplier, adjusted: multiplier !== base };
}

export function analyzeWeakness(members: readonly WeaknessMember[]): WeaknessSummary {
  const rows: TypeRow[] = TYPES.map((type) => {
    const values = members.map((member) => memberMultiplier(type, member));
    const count = (test: (m: number) => boolean) => values.filter((v) => test(v.multiplier)).length;
    const quad = count((m) => m >= 4);
    const double = count((m) => m >= 2 && m < 4);
    const half = count((m) => m > 0.25 && m <= 0.5);
    const quarter = count((m) => m > 0 && m <= 0.25);
    const immune = count((m) => m === 0);
    const weak = quad + double;
    const resist = half + quarter + immune;
    const highlight: Highlight = weak >= 3 && resist === 0 ? 'red' : weak >= 2 ? 'yellow' : null;
    return {
      type,
      quad,
      double,
      half,
      quarter,
      immune,
      members: values,
      coveredBy: values.filter((v) => v.multiplier <= 0.5).map((v) => v.id),
      highlight,
    };
  });
  const severity = (row: TypeRow) => (row.highlight === 'red' ? 2 : row.highlight === 'yellow' ? 1 : 0);
  const danger = (row: TypeRow) => (row.quad * 2 + row.double) * 10 - (row.half + row.quarter + row.immune);
  const warnings = rows
    .filter((row) => row.highlight)
    .sort((a, b) => severity(b) - severity(a) || danger(b) - danger(a) || TYPES.indexOf(a.type) - TYPES.indexOf(b.type))
    .slice(0, 3)
    .map((row) => row.type);
  const solid = rows
    .filter((row) => row.quad + row.double === 0 && row.half + row.quarter + row.immune >= 2)
    .sort((a, b) => b.immune + b.quarter + b.half - (a.immune + a.quarter + a.half) || TYPES.indexOf(a.type) - TYPES.indexOf(b.type))
    .slice(0, 3)
    .map((row) => row.type);
  return { rows, warnings, solid };
}

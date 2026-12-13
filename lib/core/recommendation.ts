// Recommendation API contract (SW-03 표 2-6·2-7, IF-02). Shared by the Pages Function and the browser.
import type { Role, TypeName } from './types';

export interface RecommendRequest {
  /** 1~2 entry ids (Showdown-style, forms are separate ids). */
  pokemon: string[];
  dataVersion: string;
  /** Sent by [다시 시도]: skip the response cache. */
  retry?: boolean;
}

export interface TeamMember {
  id: string;
  isInput: boolean;
  role: Role;
  reason: string;
  /** Rank of the set assigned to this member (1~3), or null when the Pokémon has no set data. */
  setRank: number | null;
  /** Ability of the assigned set, used by the weakness table's ability adjustments (FR-08-02). */
  ability: { name: string; ko: string } | null;
  /** Held item of the assigned set; the set panel checks alternative sets against the others' items (FR-07-06). */
  item: { name: string; ko: string } | null;
  /** Evidence for the 펼치기 area (FR-06-04); absent for input members. */
  evidence?: {
    coOccurrence: number;
    covers: TypeName[];
    sparse: boolean;
  };
}

export interface Tactics {
  threats: { opponent: string; plan: string }[];
  leads: string[];
}

export interface Recommendation {
  status: 'ai' | 'fallback';
  dataVersion: string;
  team: TeamMember[];
  summary: string;
  tactics?: Tactics;
  notice?: string;
}

export interface RecommendError {
  error: 'bad_request' | 'data_version_mismatch' | 'rate_limited' | 'internal';
  message: string;
  retryAfter?: number;
  dataVersion?: string;
}

export const FALLBACK_NOTICE =
  '지금은 AI 상세 설명을 잠시 불러오지 못해, 실제 상위권 데이터로 계산한 추천 팀과 세트를 먼저 보여 드려요.';

export const ROLE_LABELS: Record<Role, { ko: string; description: string }> = {
  lead: { ko: '선봉', description: '먼저 나가서 판을 깔아 주는 역할' },
  cushion: { ko: '쿠션', description: '상대 공격을 받아 주는 역할' },
  ace: { ko: '에이스', description: '빠르게 상대를 쓰러뜨리는 주력 공격수' },
  breaker: { ko: '돌파', description: '강한 공격으로 상대의 방어를 무너뜨리는 역할' },
  support: { ko: '서포트', description: '상태 변화·보조 기술로 팀을 돕는 역할' },
};

export const TYPE_LABELS: Record<TypeName, string> = {
  normal: '노말', fire: '불꽃', water: '물', electric: '전기', grass: '풀', ice: '얼음',
  fighting: '격투', poison: '독', ground: '땅', flying: '비행', psychic: '에스퍼', bug: '벌레',
  rock: '바위', ghost: '고스트', dragon: '드래곤', dark: '악', steel: '강철', fairy: '페어리',
};

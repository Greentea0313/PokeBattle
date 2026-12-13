// Input check for POST /api/recommend (FR-02-01, FR-02-06, HR-03).
import type { RecommendRequest } from '../../lib/core/recommendation';
import type { Snapshot } from './data';

export const MAX_REQUEST_BYTES = 1024;

export type InputResult =
  | { ok: true; request: RecommendRequest; ids: string[] }
  | { ok: false; status: 400 | 409; message: string };

export function checkInput(bodyText: string, snapshot: Snapshot): InputResult {
  if (new TextEncoder().encode(bodyText).length > MAX_REQUEST_BYTES) {
    return { ok: false, status: 400, message: '요청이 너무 커요.' };
  }
  let body: unknown;
  try {
    body = JSON.parse(bodyText);
  } catch {
    return { ok: false, status: 400, message: '요청 형식이 올바르지 않아요.' };
  }
  const { pokemon, dataVersion, retry } = (body ?? {}) as Partial<RecommendRequest>;
  if (!Array.isArray(pokemon) || pokemon.length < 1 || pokemon.length > 2 || !pokemon.every((id) => typeof id === 'string')) {
    return { ok: false, status: 400, message: '포켓몬은 1~2마리를 골라야 해요.' };
  }
  if (new Set(pokemon).size !== pokemon.length) {
    return { ok: false, status: 400, message: '같은 포켓몬을 두 번 고를 수 없어요.' };
  }
  if (!pokemon.every((id) => snapshot.byId.has(id))) {
    return { ok: false, status: 400, message: '레귤레이션 M-C에서 쓸 수 없는 포켓몬이 있어요.' };
  }
  const dex = pokemon.map((id) => snapshot.byId.get(id)!.dex);
  if (new Set(dex).size !== dex.length) {
    return { ok: false, status: 400, message: '같은 종의 다른 모습은 함께 고를 수 없어요.' };
  }
  if (typeof dataVersion !== 'string') return { ok: false, status: 400, message: '데이터 버전이 없어요.' };
  if (retry !== undefined && typeof retry !== 'boolean') return { ok: false, status: 400, message: '요청 형식이 올바르지 않아요.' };
  if (dataVersion !== snapshot.version.dataVersion) {
    return { ok: false, status: 409, message: '새 데이터가 있어요. 새로고침해 주세요.' };
  }
  return { ok: true, request: { pokemon, dataVersion, retry: retry ?? false }, ids: [...pokemon].sort() };
}

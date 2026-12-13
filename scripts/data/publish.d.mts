import type { ClientSetFile, Dictionary, PokemonSets } from '../../lib/core/types';

export declare const TOP_MOVES: number;
export declare const TOP_ITEMS: number;
export declare function clientSets(entry: PokemonSets, dictionary: Dictionary): ClientSetFile;
export declare function computeSwVersion(appVersion: string, dataVersion: string, swSource: string): string;
export declare function syncServiceWorkerVersion(swPath: string, appVersion: string, dataVersion: string): { version: string; changed: boolean };

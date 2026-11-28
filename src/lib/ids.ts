import { v4, v5 } from 'uuid';

/** Fixed namespace for deterministic preset/settings ids. Never change it. */
export const HISAAB_NS = '6f1c2a4e-8b3d-4c5a-9e7f-2d1b0a9c8e75';

export const newId = (): string => v4();
export const presetId = (userId: string, key: string): string => v5(`${userId}:${key}`, HISAAB_NS);

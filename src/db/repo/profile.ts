import { eq } from 'drizzle-orm';
import { isEmail, isName } from '../../lib/profile';
import { nowIso } from '../now';
import { profile, type Profile } from '../schema';
import type { AppDb } from '../types';

export type { Profile };
export type ProfilePatch = Partial<Pick<Profile, 'name' | 'email' | 'phone'>>;

export const getProfile = (db: AppDb, userId: string): Profile | undefined =>
  db.select().from(profile).where(eq(profile.userId, userId)).get();

function check(p: ProfilePatch): void {
  if (p.name !== undefined && (p.name === null || !isName(p.name))) throw new Error('name must be 1-60 characters');
  if (p.email !== undefined && (p.email === null || !isEmail(p.email))) throw new Error('bad email');
  if (p.phone != null && !/^\+91\d{10}$/.test(p.phone)) throw new Error('phone must be +91 and 10 digits');
}

/** Local first; marked dirty so the next sync PATCHes it to the server. */
export function saveProfile(db: AppDb, userId: string, patch: ProfilePatch): void {
  check(patch);
  const p = { ...patch, name: patch.name?.trim(), email: patch.email?.trim() };
  for (const k of ['name', 'email'] as const) if (p[k] === undefined) delete p[k];
  const row = { ...p, updatedAt: nowIso(), dirty: 1 };
  db.insert(profile).values({ userId, ...row }).onConflictDoUpdate({ target: profile.userId, set: row }).run();
}

/** The server's copy (sign-in of an account that already finished onboarding): stored clean. */
export function restoreProfile(db: AppDb, userId: string, p: ProfilePatch): void {
  const row = { name: p.name ?? null, email: p.email ?? null, phone: p.phone ?? null, updatedAt: nowIso(), dirty: 0 };
  db.insert(profile).values({ userId, ...row }).onConflictDoUpdate({ target: profile.userId, set: row }).run();
}

/** Name and email saved: the account part of onboarding is done. */
export const profileComplete = (p: Profile | undefined) => !!p?.name && !!p?.email;

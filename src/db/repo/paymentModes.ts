import { and, asc, eq, isNull } from 'drizzle-orm';
import { paymentModes, type PaymentMode } from '../schema';
import type { AppDb } from '../types';

export type { PaymentMode };

export function listPaymentModes(db: AppDb, opts: { includeHidden?: boolean } = {}): PaymentMode[] {
  return db.select().from(paymentModes)
    .where(and(isNull(paymentModes.deletedAt), opts.includeHidden ? undefined : eq(paymentModes.hidden, 0)))
    .orderBy(asc(paymentModes.sortOrder), asc(paymentModes.name))
    .all();
}

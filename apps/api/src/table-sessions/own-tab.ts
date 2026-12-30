import { schema, type Transaction } from '@smartdine/db';
import { CodedException } from '../common/coded.exception.js';

const { tabs } = schema;

/** The only one that the database shows to this phone. */
export async function ownTab(tx: Transaction, { isLocked = false } = {}) {
  const query = tx.select().from(tabs).limit(1);
  const [tab] = await (isLocked ? query.for('update') : query);
  if (!tab) throw new CodedException(401, 'TABLE_CLOSED');
  return tab;
}

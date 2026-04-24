import { getDb } from '../init';

export interface AvoidPair { id: string; empA: string; empB: string; }

export function getAllAvoidPairs(): AvoidPair[] {
  const db = getDb();
  return db.getAllSync('SELECT * FROM avoid_pairs;') as AvoidPair[];
}

export function insertAvoidPair(pair: AvoidPair): void {
  const db = getDb();
  db.runSync('INSERT OR IGNORE INTO avoid_pairs (id, empA, empB) VALUES (?, ?, ?);', [pair.id, pair.empA, pair.empB]);
}

export function deleteAvoidPair(id: string): void {
  const db = getDb();
  db.runSync('DELETE FROM avoid_pairs WHERE id = ?;', [id]);
}

export interface Stamped {
  id: string;
  updatedAt: string;
}

/** Newer updatedAt wins. Remote-only and local-only records are both kept. */
export function mergeByUpdatedAt<T extends Stamped>(local: T[], remote: T[]): T[] {
  const map = new Map<string, T>();
  for (const row of remote) map.set(row.id, row);
  for (const row of local) {
    const other = map.get(row.id);
    if (!other || row.updatedAt > other.updatedAt) map.set(row.id, row);
  }
  return [...map.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export interface Database {
  query: (sql: string) => Promise<unknown[]>;
}

export function getDb(): Database {
  return { query: async () => [] };
}

export function query(sql: string): Promise<unknown[]> {
  return getDb().query(sql);
}

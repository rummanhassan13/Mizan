import { getTableConfig } from 'drizzle-orm/sqlite-core';
import { createMemoryRepository } from '../memoryRepo';
import { migrate, MIGRATIONS, SCHEMA_VERSION } from '../migrations';
import * as schema from '../schema';
import { createSqliteRepository } from '../sqliteRepo';
import { nodeSqliteAvailable, openNodeSqlite } from './nodeSqliteClient';
import { describeRepositoryContract, populate } from './repositoryContract';

function makeSqliteRepo() {
  const client = openNodeSqlite();
  migrate(client);
  return createSqliteRepository(client);
}

describeRepositoryContract('memory', () => createMemoryRepository());

const describeSqlite = nodeSqliteAvailable ? describe : describe.skip;

describeSqlite('sqlite', () => {
  describeRepositoryContract('sqlite', makeSqliteRepo);

  describe('migrations', () => {
    it('creates every table at the latest user_version and is idempotent', () => {
      const client = openNodeSqlite();
      expect(migrate(client)).toBe(0);
      expect(client.getFirstSync<{ user_version: number }>('PRAGMA user_version')?.user_version).toBe(SCHEMA_VERSION);
      expect(migrate(client)).toBe(SCHEMA_VERSION);
    });

    it('matches the Drizzle schema column for column', () => {
      const client = openNodeSqlite();
      migrate(client);
      const tables = [
        schema.settings,
        schema.categories,
        schema.habits,
        schema.logs,
        schema.jars,
        schema.marbles,
        schema.excusedPeriods,
        schema.scheduledNotifications,
      ];
      for (const table of tables) {
        const config = getTableConfig(table);
        const sqlColumns = client
          .getAllSync<{ name: string; notnull: number }>(`PRAGMA table_info(${config.name})`)
          .map((c) => `${c.name}:${c.notnull}`)
          .sort();
        const drizzleColumns = config.columns.map((c) => `${c.name}:${c.notNull ? 1 : 0}`).sort();
        expect({ table: config.name, columns: sqlColumns }).toEqual({ table: config.name, columns: drizzleColumns });
      }
    });

    it('does not create the content agent’s table', () => {
      const client = openNodeSqlite();
      migrate(client);
      const row = client.getFirstSync("SELECT name FROM sqlite_master WHERE name = 'content_items'");
      expect(row).toBeNull();
    });

    it('rolls back a failing migration and keeps the previous version', () => {
      const client = openNodeSqlite();
      const broken = [...MIGRATIONS, { version: SCHEMA_VERSION + 1, sql: 'CREATE TABLE ok (x); THIS IS NOT SQL;' }];
      expect(() => migrate(client, broken)).toThrow();
      expect(client.getFirstSync<{ user_version: number }>('PRAGMA user_version')?.user_version).toBe(SCHEMA_VERSION);
      expect(client.getFirstSync("SELECT name FROM sqlite_master WHERE name = 'ok'")).toBeNull();
    });

    it('refuses a database from a newer app version', () => {
      const client = openNodeSqlite();
      client.execSync(`PRAGMA user_version = ${SCHEMA_VERSION + 5}`);
      expect(() => migrate(client)).toThrow(/newer/);
    });
  });

  it('exports identical data from both implementations', () => {
    const memory = createMemoryRepository();
    const sqlite = makeSqliteRepo();
    populate(memory);
    populate(sqlite);
    expect(sqlite.exportAll('t')).toEqual(memory.exportAll('t'));
  });

  it('can seed a memory repository from a sqlite export', () => {
    const sqlite = makeSqliteRepo();
    populate(sqlite);
    const data = sqlite.exportAll('t');
    expect(createMemoryRepository(data).exportAll('t')).toEqual(data);
  });
});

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

    it('upgrades a version 1 database: sealed jars keep their ceremony done, Ramadan presets get their season', () => {
      const client = openNodeSqlite();
      migrate(client, MIGRATIONS.slice(0, 1));
      client.execSync(`
        INSERT INTO habits (id, category_key, name, kind, schedule, created_on, created_at, updated_at, preset_key)
        VALUES ('f', 'huquq_allah', 'Fasting', 'good', '{"type":"daily"}', '2026-11-01', 'c', 'u', 'ramadan_fast'),
               ('w', 'body', 'Water', 'good', '{"type":"daily"}', '2026-11-01', 'c', 'u', 'water');
        INSERT INTO jars (period_key, period_type, label, opened_at, sealed_at) VALUES
          ('2026-11', 'gregorian', 'November 2026', 'o', 'S'),
          ('2026-12', 'gregorian', 'December 2026', 'o', NULL);
      `);
      expect(migrate(client)).toBe(1);
      const repo = createSqliteRepository(client);
      expect(repo.getHabit('f')).toMatchObject({ season: 'ramadan' });
      expect(repo.getHabit('w')!.season).toBeUndefined();
      expect(repo.getHabit('w')!.pastRules).toBeUndefined();
      expect(repo.getJar('2026-11')).toMatchObject({ sealedAt: 'S', sealSeenAt: 'S' });
      expect(repo.getJar('2026-12')!.sealSeenAt).toBeUndefined();
    });

    it('upgrades a version 2 database: existing logs have no prayer and new ones can carry one', () => {
      const client = openNodeSqlite();
      migrate(client, MIGRATIONS.slice(0, 2));
      client.execSync(`
        INSERT INTO habits (id, category_key, name, kind, schedule, created_on, created_at, updated_at, preset_key, target_count, marble_per_unit)
        VALUES ('s', 'huquq_allah', 'Salah', 'good', '{"type":"daily"}', '2026-11-01', 'c', 'u', 'salah', 5, 1);
        INSERT INTO logs (id, habit_id, local_date, hijri_date, type, count, created_at)
        VALUES ('old', 's', '2026-12-01', '1448-06-11', 'done', 2, '2026-12-01T05:00:00.000Z');
      `);
      expect(migrate(client)).toBe(2);
      const repo = createSqliteRepository(client);
      expect(repo.getLog('old')).not.toHaveProperty('prayer');
      expect(repo.getLog('old')).toMatchObject({ count: 2, undoneAt: null });
      repo.insertLog({ ...repo.getLog('old')!, id: 'new', count: 1, prayer: 'asr', createdAt: '2026-12-01T15:30:00.000Z' });
      expect(repo.getLog('new')?.prayer).toBe('asr');
      expect(() =>
        client.execSync(
          "INSERT INTO logs (id, habit_id, local_date, hijri_date, type, created_at, prayer) VALUES ('bad', 's', '2026-12-01', 'h', 'done', 'c', 'sunrise')",
        ),
      ).toThrow();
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

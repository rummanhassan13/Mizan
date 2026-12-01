/**
 * Pure exports of the data layer: types, defaults, backup parsing, the
 * Repository contract and the in-memory implementation. The native pieces
 * (`getDatabase`, `getRepository`) live in `./client` so importing this file
 * never loads expo-sqlite.
 */
export * from './types';
export * from './settings';
export * from './backup';
export * from './categories';
export * from './repository';
export { createMemoryRepository } from './memoryRepo';
export { MIGRATIONS, SCHEMA_VERSION, migrate, type Migration, type MigrationClient } from './migrations';

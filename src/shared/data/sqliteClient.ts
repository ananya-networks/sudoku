import * as SQLite from 'expo-sqlite';
import { DATABASE_NAME, initializeDatabase } from './database';
import { createSqlitePersistenceRepository, type SudokuPersistenceRepository } from './persistence';

let repositoryPromise: Promise<SudokuPersistenceRepository> | null = null;

/** Open and initialize the single local SQLite repository instance on demand. */
export function getSudokuPersistenceRepository(): Promise<SudokuPersistenceRepository> {
  if (!repositoryPromise) {
    repositoryPromise = (async () => {
      const database = await SQLite.openDatabaseAsync(DATABASE_NAME);
      await initializeDatabase(database);
      return createSqlitePersistenceRepository(database);
    })().catch((error) => {
      repositoryPromise = null;
      throw error;
    });
  }
  return repositoryPromise;
}

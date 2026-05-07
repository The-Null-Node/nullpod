import { db, sqlite } from "./client";
import { runSqliteMigrations } from "./migrate";
import { seedDatabaseIfEmpty } from "./seed";

let readyPromise: Promise<void> | null = null;

const bootstrap = async () => {
  runSqliteMigrations(sqlite);
  seedDatabaseIfEmpty();
  db.$client.pragma("optimize");
};

export const ensureDatabaseReady = async () => {
  if (!readyPromise) {
    readyPromise = bootstrap();
  }

  await readyPromise;
};

import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { getDatabaseFilePath } from "@/lib/server/env";
import * as schema from "./schema";

type DatabaseState = {
  sqlite: Database.Database;
  db: ReturnType<typeof drizzle<typeof schema>>;
};

declare global {
  var __videopodDb: DatabaseState | undefined;
}

const createDatabase = (): DatabaseState => {
  const filePath = getDatabaseFilePath();
  fs.mkdirSync(path.dirname(filePath), { recursive: true });

  const sqlite = new Database(filePath);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");

  const db = drizzle(sqlite, { schema });
  return { sqlite, db };
};

export const databaseState = globalThis.__videopodDb ?? createDatabase();

if (process.env.NODE_ENV !== "production") {
  globalThis.__videopodDb = databaseState;
}

export const sqlite = databaseState.sqlite;
export const db = databaseState.db;

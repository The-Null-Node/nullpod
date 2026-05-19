import fs from "node:fs";
import path from "node:path";

const dbPath =
  process.env.VIDEOPOD_DATABASE_PATH ??
  path.join(process.cwd(), "data", "videopod.sqlite");

const relatedPaths = [dbPath, `${dbPath}-shm`, `${dbPath}-wal`];

let removedAny = false;

for (const filePath of relatedPaths) {
  if (!fs.existsSync(filePath)) continue;

  fs.rmSync(filePath);
  console.log(`Deleted ${filePath}`);
  removedAny = true;
}

if (!removedAny) {
  console.log(`Database does not exist yet: ${dbPath}`);
}

console.log("Restart the app to rerun migrations and reseed the catalog.");

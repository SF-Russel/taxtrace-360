import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import postgres from "postgres";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  console.error("DATABASE_URL is not set. Copy .env.example to .env first.");
  process.exit(1);
}

const sql = postgres(connectionString, { max: 1, onnotice: () => {} });
const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.resolve(scriptDir, "../../../db/migrations");

try {
  await sql`
    CREATE TABLE IF NOT EXISTS _migrations (
      id         text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )
  `;

  const files = (await readdir(migrationsDir)).filter((file) => file.endsWith(".sql")).sort();

  if (files.length === 0) {
    console.log("No migration files found.");
    process.exit(0);
  }

  for (const file of files) {
    const [applied] = await sql`SELECT 1 FROM _migrations WHERE id = ${file}`;
    if (applied) {
      console.log(`skip   ${file}`);
      continue;
    }

    const body = await readFile(path.join(migrationsDir, file), "utf8");

    await sql.begin(async (tx) => {
      await tx.unsafe(body);
      await tx`INSERT INTO _migrations (id) VALUES (${file})`;
    });

    console.log(`apply  ${file}`);
  }

  console.log("Migrations up to date.");
} finally {
  await sql.end({ timeout: 5 });
}

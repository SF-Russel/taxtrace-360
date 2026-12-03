import bcrypt from "bcryptjs";
import postgres from "postgres";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  console.error("DATABASE_URL is not set. Copy .env.example to .env first.");
  process.exit(1);
}

const password = process.env.SEED_PASSWORD ?? "TaxTraceDev!2026";
const passwordHash = await bcrypt.hash(password, 12);

const accounts = [
  { name: "BPLO Staff", email: "bplo@csfp.gov.ph", role: "bplo_staff" },
  { name: "Treasurer Auditor", email: "auditor@csfp.gov.ph", role: "auditor" },
  { name: "City Executive", email: "exec@csfp.gov.ph", role: "exec" },
];

const sql = postgres(connectionString, { max: 1 });

try {
  for (const account of accounts) {
    await sql`
      INSERT INTO users (name, email, password_hash, role)
      VALUES (${account.name}, ${account.email}, ${passwordHash}, ${account.role})
      ON CONFLICT (email) DO UPDATE SET
        name = EXCLUDED.name,
        password_hash = EXCLUDED.password_hash,
        role = EXCLUDED.role
    `;
    console.log(`seed   ${account.email} (${account.role})`);
  }

  if (password === "TaxTraceDev!2026") {
    console.log("Seeded with the local development password. Change it before any shared demo.");
  }
} finally {
  await sql.end({ timeout: 5 });
}

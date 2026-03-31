import "dotenv/config";
import pg from "pg";
const { Client } = pg;

async function dropAll() {
  const client = new Client({ connectionString: process.env.DIRECT_URL });
  await client.connect();
  
  // Drop all tables
  const tables = await client.query("SELECT tablename FROM pg_tables WHERE schemaname = 'public'");
  for (const row of tables.rows) {
    await client.query(`DROP TABLE IF EXISTS "public"."${row.tablename}" CASCADE`);
  }
  
  // Drop all enums
  const enums = await client.query(`
    SELECT t.typname 
    FROM pg_type t 
    JOIN pg_namespace n ON n.oid = t.typnamespace 
    WHERE n.nspname = 'public' AND t.typtype = 'e'
  `);
  for (const row of enums.rows) {
    await client.query(`DROP TYPE IF EXISTS "public"."${row.typname}" CASCADE`);
  }

  console.log("Successfully wiped all public tables and enums!");
  process.exit(0);
}

dropAll().catch(console.error);

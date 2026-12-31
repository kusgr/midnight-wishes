import pg from "pg";
import { rootCertificates } from "node:tls";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
export function database(testDb) {
  const url = process.env.DATABASE_URL;
  if (process.env.VERCEL && !url) throw Error("Set DATABASE_URL in Vercel");
  if (!url && !testDb) {
    const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite");
    const db = new DatabaseSync(process.env.DB_FILE || "midnight.sqlite");
    db.exec(readFileSync("migration.sql", "utf8"));
    return (q) => db.prepare(q);
  }
  const uri = testDb ? null : new URL(url);
  // pg replaces the ssl object when the connection string includes SSL options.
  for (const option of ["ssl", "sslmode", "sslrootcert", "sslcert", "sslkey"])
    uri?.searchParams.delete(option);
  const pool =
    testDb ||
    new pg.Pool({
      connectionString: uri.href,
      ssl: {
        rejectUnauthorized: true,
        ...(uri.hostname.endsWith(".pooler.supabase.com") ||
        uri.hostname.endsWith(".supabase.co")
          ? {
              ca: [
                ...rootCertificates,
                readFileSync("prod-supabase.cer", "utf8"),
              ],
            }
          : {}),
      },
      max: 2,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 8000,
    });
  let ready;
  async function init() {
    const ddl = readFileSync("postgres.sql", "utf8");
    if (testDb) return testDb.exec(ddl);
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock(2027010101)");
      if (
        !(
          await client.query(
            "SELECT to_regclass('midnight.public_wishes') AS installed",
          )
        ).rows[0].installed
      )
        await client.query(ddl);
      await client.query("COMMIT");
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  }
  return (q) => {
    let n = 0;
    const text = q
      .replace(/\?/g, () => "$" + ++n)
      .replace(
        /\b(creators|sessions|suspended|admin_sessions|wishes|events|public_wishes)\b/g,
        "midnight.$1",
      )
      .replace(
        "json_extract(data,'$.theme')",
        "(data::jsonb->>'theme')::integer",
      )
      .replace(
        "json_remove(data,'$.photos','$.voice','$.music')",
        "(data::jsonb-'photos'-'voice'-'music')::text",
      )
      .replace(
        "INSERT OR IGNORE INTO midnight.suspended VALUES($1)",
        "INSERT INTO midnight.suspended VALUES($1) ON CONFLICT DO NOTHING",
      );
    async function all(...args) {
      ready ??= init().catch((e) => {
        ready = undefined;
        throw e;
      });
      await ready;
      const { rows } = await pool.query(text, args);
      for (const row of rows)
        for (const k of ["unlock", "created", "count"])
          if (k in row) row[k] = Number(row[k]);
      return rows;
    }
    return { all, get: async (...a) => (await all(...a))[0], run: all };
  };
}

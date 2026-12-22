import { randomUUID } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import pg from "pg";

async function transaction(pool, work) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const value = await work(client);
    await client.query("COMMIT");
    return value;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

async function migrate(pool) {
  const dir = new URL("./migrations/", import.meta.url);
  const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
  await transaction(pool, async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(781520504)");
    await client.query(
      "CREATE TABLE IF NOT EXISTS piano_migrations (name text PRIMARY KEY, applied_at timestamptz DEFAULT now())",
    );
    for (const file of files) {
      const applied = await client.query(
        "SELECT 1 FROM piano_migrations WHERE name=$1",
        [file],
      );
      if (applied.rowCount) continue;
      await client.query(await readFile(new URL(file, dir), "utf8"));
      await client.query("INSERT INTO piano_migrations(name) VALUES($1)", [
        file,
      ]);
    }
  });
}

// Serialize writes across API replicas, including the first insert for a new family.
function scoped(pool, family, work) {
  return transaction(pool, async (c) => {
    await c.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [
      family,
    ]);
    return work(c);
  });
}

export async function openDatabase(connectionString) {
  if (!connectionString) throw Error("DATABASE_URL is required");
  const pool = new pg.Pool({
    connectionString,
    max: 5,
    connectionTimeoutMillis: 5000,
    statement_timeout: 10000,
  });
  pool.on("error", () => console.error("PostgreSQL connection interrupted."));
  try {
    await migrate(pool);
  } catch (error) {
    await pool.end();
    throw error;
  }
  return {
    close: () => pool.end(),
    healthy: () => pool.query("SELECT 1"),
    async scanCustomer(family) {
      const result = await pool.query(
        "SELECT customer_id FROM scan_customers WHERE family_id=$1",
        [family],
      );
      return result.rows[0]?.customer_id;
    },
    async bindScanCustomer(family, customer) {
      await pool.query(
        "INSERT INTO scan_customers (family_id,customer_id) VALUES ($1,$2) ON CONFLICT (family_id) DO UPDATE SET customer_id=$2 WHERE scan_customers.customer_id IS NULL",
        [family, customer],
      );
      return this.scanCustomer(family);
    },
    async registerPack(family, session, price, credits) {
      await pool.query(
        "INSERT INTO scan_packs(family_id,session_id,price_id,credits) VALUES($1,$2,$3,$4) ON CONFLICT(session_id) DO NOTHING",
        [family, session, price, credits],
      );
    },
    async pendingPacks(family) {
      const { rows } = await pool.query(
        "SELECT session_id,price_id FROM scan_packs WHERE family_id=$1 AND state='pending'",
        [family],
      );
      return rows;
    },
    async settlePack(family, session, state) {
      await pool.query(
        "UPDATE scan_packs SET state=$3 WHERE family_id=$1 AND session_id=$2 AND state='pending'",
        [family, session, state],
      );
    },
    // Spend the monthly allowance before prepaid credits. Every pending
    // scan holds one slot, even across replicas, until the reader finishes.
    scanAllowance(family, { start, end, limit }, reserve = false) {
      return scoped(pool, family, async (c) => {
        const {
          rows: [row],
        } = await c.query(
          `SELECT count(*) FILTER (WHERE NOT prepaid AND started_at >= to_timestamp($2)
                    AND started_at < to_timestamp($3))::int AS used,
             now() >= to_timestamp($2) AND now() < to_timestamp($3) AS current,
             (SELECT coalesce(sum(credits),0) FROM scan_packs
               WHERE family_id=$1 AND state='paid') - count(*) FILTER (WHERE prepaid) AS balance
           FROM scan_usage WHERE family_id=$1
           AND (completed OR started_at > now()-interval '2 minutes')`,
          [family, start, end],
        );
        const remaining = row.current ? Math.max(0, limit - row.used) : 0;
        const credits = Math.max(0, Number(row.balance));
        if (!reserve || !row.current || !(remaining || credits))
          return { remaining, credits };
        const id = randomUUID();
        // Free families don't need a Stripe customer to use their allowance.
        await c.query(
          "INSERT INTO scan_customers(family_id) VALUES ($1) ON CONFLICT DO NOTHING",
          [family],
        );
        await c.query(
          "INSERT INTO scan_usage (id,family_id,prepaid) VALUES ($1,$2,$3)",
          [id, family, !remaining],
        );
        return { id };
      });
    },
    async finishScan(id, success) {
      const result = await pool.query(
        success
          ? "UPDATE scan_usage SET completed=true WHERE id=$1 AND NOT completed AND started_at > clock_timestamp()-interval '2 minutes'"
          : "DELETE FROM scan_usage WHERE id=$1 AND NOT completed",
        [id],
      );
      return result.rowCount === 1;
    },
    reserve(family, limit) {
      return scoped(pool, family, async (c) => {
        await c.query(
          "DELETE FROM tutor_usage WHERE family_id=$1 AND requested_at<=clock_timestamp()-interval '24 hours'",
          [family],
        );
        const result = await c.query(
          "INSERT INTO tutor_usage (family_id) SELECT $1 WHERE (SELECT count(*) FROM tutor_usage WHERE family_id=$1)<$2::integer",
          [family, limit],
        );
        return result.rowCount === 1;
      });
    },
    async list(family) {
      const result = await pool.query(
        "SELECT id, nickname AS name, revision, saved_at AS saved FROM learner_profiles WHERE family_id=$1 ORDER BY saved_at DESC",
        [family],
      );
      return result.rows;
    },
    async get(family, id) {
      // Read the profile and all its lessons in one consistent snapshot.
      const result = await pool.query(
        `SELECT p.nickname,p.revision,l.id,l.title,l.book,l.notation AS text,l.notice,l.plans,
       g.position AS pos,g.measure AS bar,g.steps AS count,g.speed,g.finished AS ended,g.updated_ms AS updated
       FROM learner_profiles p LEFT JOIN lessons l ON (l.family_id,l.profile_id)=(p.family_id,p.id)
       LEFT JOIN lesson_progress g ON (g.family_id,g.profile_id,g.lesson_id)=(l.family_id,l.profile_id,l.id)
       WHERE p.family_id=$1 AND p.id=$2 ORDER BY g.updated_ms DESC`,
        [family, id],
      );
      if (!result.rowCount) return null;
      const { nickname: name, revision } = result.rows[0];
      const lessons = result.rows
        .filter((r) => r.id)
        .map(({ nickname, revision, updated, ...row }) => ({
          ...row,
          updated: Number(updated),
        }));
      return { id, name, revision, lessons };
    },
    put(family, profile) {
      const { id, name, lessons, revision } = profile;
      return scoped(pool, family, async (c) => {
        const current = await c.query(
          "SELECT revision FROM learner_profiles WHERE family_id=$1 AND id=$2",
          [family, id],
        );
        if ((current.rows[0]?.revision ?? null) !== revision)
          return { status: 409 };
        if (!revision) {
          const size = await c.query(
            "SELECT count(*) AS n FROM learner_profiles WHERE family_id=$1",
            [family],
          );
          if (Number(size.rows[0].n) >= 20)
            return { status: 409, reason: "full" };
        }
        const next = randomUUID();
        await c.query(
          `INSERT INTO learner_profiles (family_id,id,nickname,revision) VALUES($1,$2,$3,$4)
         ON CONFLICT(family_id,id) DO UPDATE SET nickname=$3,revision=$4,saved_at=now()`,
          [family, id, name, next],
        );
        await c.query(
          "DELETE FROM lessons WHERE family_id=$1 AND profile_id=$2",
          [family, id],
        );
        // Bulk insert in two queries regardless of the library size.
        const params = [family, id, JSON.stringify(lessons)];
        await c.query(
          `INSERT INTO lessons (family_id,profile_id,id,title,book,notation,notice,plans)
          SELECT $1,$2,l.id,l.title,l.book,l.text,l.notice,l.plans
          FROM jsonb_to_recordset($3::jsonb) AS l(id text,title text,book integer,text text,notice text,plans jsonb)`,
          params,
        );
        await c.query(
          `INSERT INTO lesson_progress (family_id,profile_id,lesson_id,position,measure,steps,speed,finished,updated_ms)
          SELECT $1,$2,l.id,l.pos,l.bar,l.count,l.speed,l.ended,l.updated
          FROM jsonb_to_recordset($3::jsonb) AS l(id text,pos integer,bar integer,count integer,speed text,ended boolean,updated bigint)`,
          params,
        );
        return { status: 200, revision: next };
      });
    },
    async remove(family, id, revision) {
      return scoped(pool, family, async (c) => {
        const r = await c.query(
          "DELETE FROM learner_profiles WHERE family_id=$1 AND id=$2 AND revision=$3",
          [family, id, revision],
        );
        return r.rowCount === 1;
      });
    },
  };
}

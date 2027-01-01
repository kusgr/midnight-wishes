import { scryptSync, timingSafeEqual } from "node:crypto";
import { existsSync } from "node:fs";
import express from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { database } from "./database.mjs";
import { pathToFileURL } from "node:url";
import { randomBytes, createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";
const key = () => randomBytes(24).toString("hex"),
  hash = (s) => createHash("sha256").update(s).digest("hex");

const adminKey =
  process.env.ADMIN_KEY_HASH ||
  (!process.env.VERCEL && !process.env.PUBLIC_ORIGIN && existsSync(".admin-key")
    ? readFileSync(".admin-key", "utf8")
    : "");
function isAdminCode(code) {
  if (!adminKey) return false;
  const [salt, digest] = adminKey.trim().split(":").map((part) => part.trim());
  if (!salt || !digest || !/^[a-f0-9]{128}$/i.test(digest)) return false;
  return timingSafeEqual(
    scryptSync(code, salt, 64),
    Buffer.from(digest, "hex"),
  );
}
export function createApp(sql) {
  const app = express(),
    secure = !!(process.env.PUBLIC_ORIGIN || process.env.VERCEL);
  if (process.env.VERCEL) app.set("trust proxy", 1);
  // Vercel supplies X-Forwarded-For. Express does not use RFC Forwarded.
  const limits = process.env.VERCEL
    ? { validate: { forwardedHeader: false } }
    : {};
  app.use(
    helmet({
      referrerPolicy: { policy: "no-referrer" },
      contentSecurityPolicy: {
        directives: {
          "upgrade-insecure-requests": secure ? [] : null,
          "img-src": ["'self'", "data:", "blob:"],
          "media-src": ["'self'", "data:", "blob:"],
        },
      },
    }),
  );
  app.use(
    "/api",
    rateLimit({ ...limits, windowMs: 60000, limit: 200 }),
    async (r, s, next) => {
      s.set("Cache-Control", "no-store");
      if (
        r.method !== "GET" &&
        (!r.is("application/json") ||
          r.headers.origin !==
            (process.env.PUBLIC_ORIGIN ||
              (secure ? "https://" : "http://") + r.headers.host))
      )
        return s.sendStatus(403);
      r.sid = hash(
        r.headers.cookie?.match(/(?:^|; *)sid=([a-f0-9]{48})/)?.[1] || "",
      );
      r.user = await sql(
        "SELECT id,name FROM creators JOIN sessions ON owner=id WHERE sessions.hash=? AND expires>?",
      ).get(r.sid, Date.now());
      next();
    },
  );
  app.get("/api/time", async (r, s) =>
    s.json({
      ...(await sql("SELECT unlock FROM events WHERE id='ny27'").get()),
      now: Date.now(),
      admin: !!(await sql(
        "SELECT hash FROM admin_sessions WHERE hash=? AND expires>?",
      ).get(r.sid, Date.now())),
      name: r.user?.name,
      studioId: r.user ? hash("draft:" + r.sid) : undefined,
    }),
  );
  app.post(
    "/api/auth",
    rateLimit({ ...limits, windowMs: 600000, limit: 20 }),
    express.json({ limit: "2kb" }),
    async (r, s) => {
      let { phone, name, code } = r.body,
        id;
      if (code !== undefined) {
        id = (
          await sql("SELECT id FROM creators WHERE hash=?").get(
            hash(z.string().parse(code).trim()),
          )
        )?.id;
        await sql("DELETE FROM admin_sessions WHERE hash=? OR expires<=?").run(
          r.sid,
          Date.now(),
        );
        if (!id && isAdminCode(code.trim())) {
          const sid = key(),
            maxAge = 1800000;
          await sql("DELETE FROM sessions WHERE hash=?").run(r.sid);
          await sql("INSERT INTO admin_sessions VALUES(?,?)").run(
            hash(sid),
            Date.now() + maxAge,
          );
          return s
            .cookie("sid", sid, {
              httpOnly: true,
              sameSite: "strict",
              secure,
              maxAge,
            })
            .json({});
        }
        if (
          id &&
          (await sql("SELECT owner FROM suspended WHERE owner=?").get(id))
        )
          return s.status(403).json({ error: "Account suspended" });
        if (!id) return s.status(401).json({ error: "Invalid access code" });
        code = undefined;
      } else {
        code = key();
        id = (
          await sql(
            "INSERT INTO creators(name,phone,hash) VALUES(?,?,?) RETURNING id",
          ).get(
            z.string().trim().min(1).max(48).parse(name),
            z
              .string()
              .regex(/^\+?\d{7,15}$/)
              .parse(phone),
            hash(code),
          )
        ).id;
      }
      const sid = key(),
        maxAge = 604800000;
      await sql("DELETE FROM sessions WHERE hash=? OR expires<=?").run(
        r.sid,
        Date.now(),
      );
      await sql("INSERT INTO sessions VALUES(?,?,?)").run(
        hash(sid),
        id,
        Date.now() + maxAge,
      );
      s.cookie("sid", sid, {
        httpOnly: true,
        sameSite: "lax",
        secure,
        maxAge,
      }).json({ code });
    },
  );
  app.use("/api/admin", async (r, s, next) =>
    !!(await sql(
      "SELECT hash FROM admin_sessions WHERE hash=? AND expires>?",
    ).get(r.sid, Date.now()))
      ? next()
      : s
          .status(403)
          .json({ error: "Admin sign-in required. Reload to sign in." }),
  );
  app.post("/api/admin/logout", async (r, s) => {
    await sql("DELETE FROM admin_sessions WHERE hash=? OR expires<=?").run(
      r.sid,
      Date.now(),
    );
    s.clearCookie("sid").json({});
  });
  app.get("/api/admin/users", async (r, s) =>
    s.json(
      await sql(
        "SELECT c.id,c.name,c.phone,EXISTS(SELECT 1 FROM suspended WHERE owner=c.id) paused,(SELECT count(*) FROM wishes WHERE owner=c.id) count FROM creators c ORDER BY c.id DESC",
      ).all(),
    ),
  );
  app.get("/api/admin/users/:id", async (r, s) =>
    s.json(
      await sql(
        "SELECT id,created,json_extract(data,'$.theme') theme, token IS NOT NULL published FROM wishes WHERE owner=?",
      ).all(r.params.id),
    ),
  );
  app.post(
    "/api/admin/users/:id",
    express.json({ limit: "2kb" }),
    async (r, s) => {
      const id = z.coerce.number().int().positive().parse(r.params.id);
      const action = z
        .enum(["save", "suspend", "resume", "logout"])
        .parse(r.body.action);
      if (action === "save")
        await sql("UPDATE creators SET name=?,phone=? WHERE id=?").run(
          z.string().trim().min(1).max(48).parse(r.body.name),
          z
            .string()
            .regex(/^[+]?\d{7,15}$/)
            .parse(r.body.phone),
          id,
        );
      if (action === "resume")
        await sql("DELETE FROM suspended WHERE owner=?").run(id);
      if (action === "suspend")
        await sql("INSERT OR IGNORE INTO suspended VALUES(?)").run(id);
      if (action === "logout" || action === "suspend")
        await sql("DELETE FROM sessions WHERE owner=?").run(id);
      s.json({});
    },
  );
  app.get("/api/w/:token", async (r, s) => {
    const w = await sql("SELECT * FROM public_wishes WHERE token=?").get(
      r.params.token,
    );
    if (!w) return s.sendStatus(404);
    const { payload, recipient, sender, theme } = w;
    if (!payload) return s.json({ recipient, sender, theme, locked: true });
    const {
      intro,
      message,
      note,
      photos,
      voice,
      music,
      extra,
      style,
      world,
      friend,
      item,
      lines,
      paper,
      face,
      align,
      scale,
      date,
      closing,
    } = JSON.parse(payload);
    s.json({
      recipient,
      sender,
      theme,
      intro,
      message,
      note,
      photos,
      voice,
      music,
      extra,
      style,
      world,
      friend,
      item,
      lines,
      paper,
      face,
      align,
      scale,
      date,
      closing,
    });
  });
  app.use("/api", async (r, s, next) => (r.user ? next() : s.sendStatus(401)));
  app.post("/api/logout", async (r, s) => {
    await sql("DELETE FROM sessions WHERE hash=?").run(r.sid);
    s.clearCookie("sid").json({});
  });
  app.delete("/api/account", async (r, s) => {
    await sql("DELETE FROM creators WHERE id=?").run(r.user.id);
    s.clearCookie("sid").json({});
  });
  app.get("/api/list", async (r, s) =>
    s.json(
      (
        await sql(
          "SELECT id,created,token,json_remove(data,'$.photos','$.voice','$.music') data FROM wishes WHERE owner=? ORDER BY id DESC",
        ).all(r.user.id)
      ).map(unpack),
    ),
  );
  function unpack({ data, ...meta }) {
    return { ...JSON.parse(data), ...meta };
  }
  app.get("/api/item/:id", async (r, s) => {
    const row = await sql(
      "SELECT id,created,token,data FROM wishes WHERE id=? AND owner=?",
    ).get(r.params.id, r.user.id);
    row ? s.json(unpack(row)) : s.sendStatus(404);
  });
  app.delete("/api/item/:id", async (r, s) => {
    await sql("DELETE FROM wishes WHERE id=? AND owner=?").run(
      r.params.id,
      r.user.id,
    );
    s.json({});
  });
  const short = z.string().max(64),
    choice = z.int().min(0).max(2);
  const schema = z.object({
    recipient: short,
    relation: short,
    sender: short,
    tone: short,
    theme: z.int().min(0).max(4),
    style: z.int().min(0).max(5),
    intro: z.string().max(180),
    message: z.string().max(4000),
    note: z.string().max(600),
    extra: z.boolean(),
    paper: z.int().min(0).max(5).optional(),
    face: z.int().min(0).max(3).optional(),
    align: z.enum(["left", "right", "center"]).optional(),
    scale: choice.optional(),
    date: short.optional(),
    closing: short.optional(),
    world: choice.default(0),
    friend: choice.default(2),
    item: choice.default(0),
    lines: z.array(z.string().max(72)).length(3).default(["", "", ""]),
  });
  app.post("/api/save", express.json({ limit: "64kb" }), async (r, s) => {
    const w = schema.parse(r.body),
      owner = r.user.id;
    let { id, publish } = r.body;
    if (publish && (!w.message.trim() || !w.recipient.trim()))
      return s
        .status(400)
        .json({ error: "Add a recipient and a message first." });
    const legacy = {};
    if (id || r.body.duplicateOf) {
      const source = await sql(
        "SELECT data FROM wishes WHERE id=? AND owner=?",
      ).get(z.int().parse(id || r.body.duplicateOf), owner);
      if (!source) return s.sendStatus(404);
      const { photos, voice, music, consent } = JSON.parse(source.data);
      Object.assign(legacy, { photos, voice, music, consent });
    }
    const data = JSON.stringify({ ...w, ...legacy });
    let token = publish ? key() : null;
    if (id) {
      const old = await sql(
        "SELECT token FROM wishes WHERE id=? AND owner=?",
      ).get(z.int().parse(id), owner);
      if (!old) return s.sendStatus(404);
      if (publish && old.token) token = old.token;
      await sql("UPDATE wishes SET data=?,token=? WHERE id=? AND owner=?").run(
        data,
        token,
        id,
        owner,
      );
    } else
      id = (
        await sql(
          "INSERT INTO wishes(owner,created,token,data) VALUES(?,?,?,?) RETURNING id",
        ).get(owner, Date.now(), token, data)
      ).id;
    s.json({ id, token });
  });
  app.use((err, r, s, next) => {
    if (!(err instanceof z.ZodError) && !err.status) {
      console.error("Database request failed", err.code || err.name);
      return s
        .status(503)
        .json({ error: "Database unavailable. Check server configuration." });
    }
    return s.status(400).json({
      error: "Check field lengths, file formats and upload sizes.",
    });
  });
  app.use(express.static("dist"));
  app.get(["/", "/w/:token"], async (r, s) =>
    s.set("X-Robots-Tag", "noindex").sendFile(resolve("dist/index.html")),
  );
  return app;
}
const app = createApp(database());
export default app;
if (
  !process.env.VERCEL &&
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
)
  app.listen(process.env.PORT || 3000, "127.0.0.1");

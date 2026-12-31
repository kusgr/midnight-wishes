import { scryptSync, timingSafeEqual } from "node:crypto";
import { existsSync } from "node:fs";
import express from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { DatabaseSync } from "node:sqlite";
import { randomBytes, createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";
const db = new DatabaseSync(process.env.DB_FILE || "midnight.sqlite");
db.exec(readFileSync("migration.sql", "utf8"));
const sql = (q) => db.prepare(q),
  key = () => randomBytes(24).toString("hex"),
  hash = (s) => createHash("sha256").update(s).digest("hex");
const admins = new Map();
const adminKey =
  process.env.ADMIN_KEY_HASH ||
  (!process.env.PUBLIC_ORIGIN && existsSync(".admin-key")
    ? readFileSync(".admin-key", "utf8")
    : "");
function isAdminCode(code) {
  if (!adminKey) return false;
  const [salt, digest] = adminKey.split(":");
  return timingSafeEqual(
    scryptSync(code, salt, 64),
    Buffer.from(digest, "hex"),
  );
}
const app = express(),
  secure = !!process.env.PUBLIC_ORIGIN;
app.use(
  helmet({
    referrerPolicy: { policy: "no-referrer" },
    contentSecurityPolicy: {
      directives: {
        "upgrade-insecure-requests": secure ? [] : null,
        "media-src": ["'self'", "data:", "blob:"],
      },
    },
  }),
);
app.use("/api", rateLimit({ windowMs: 60000, limit: 200 }), (r, s, next) => {
  s.set("Cache-Control", "no-store");
  if (
    r.method !== "GET" &&
    (!r.is("application/json") ||
      r.headers.origin !==
        (process.env.PUBLIC_ORIGIN || "http://" + r.headers.host))
  )
    return s.sendStatus(403);
  r.sid = hash(
    r.headers.cookie?.match(/(?:^|; *)sid=([a-f0-9]{48})/)?.[1] || "",
  );
  r.user = sql(
    "SELECT id,name FROM creators JOIN sessions ON owner=id WHERE sessions.hash=? AND expires>?",
  ).get(r.sid, Date.now());
  next();
});
app.get("/api/time", (r, s) =>
  s.json({
    ...sql("SELECT unlock FROM events WHERE id='ny27'").get(),
    now: Date.now(),
    admin: admins.get(r.sid) > Date.now(),
    name: r.user?.name,
    studioId: r.user ? hash("draft:" + r.sid) : undefined,
  }),
);
app.post(
  "/api/auth",
  rateLimit({ windowMs: 600000, limit: 20 }),
  express.json({ limit: "2kb" }),
  (r, s) => {
    let { phone, name, code } = r.body,
      id;
    if (code !== undefined) {
      id = sql("SELECT id FROM creators WHERE hash=?").get(
        hash(z.string().parse(code).trim()),
      )?.id;
      admins.delete(r.sid);
      if (!id && isAdminCode(code.trim())) {
        const sid = key(),
          maxAge = 1800000;
        sql("DELETE FROM sessions WHERE hash=?").run(r.sid);
        admins.set(hash(sid), Date.now() + maxAge);
        return s
          .cookie("sid", sid, {
            httpOnly: true,
            sameSite: "strict",
            secure,
            maxAge,
          })
          .json({});
      }
      if (id && sql("SELECT owner FROM suspended WHERE owner=?").get(id))
        return s.status(403).json({ error: "Account suspended" });
      if (!id) return s.status(401).json({ error: "Invalid access code" });
      code = undefined;
    } else {
      code = key();
      id = sql("INSERT INTO creators(name,phone,hash) VALUES(?,?,?)").run(
        z.string().trim().min(1).max(48).parse(name),
        z
          .string()
          .regex(/^\+?\d{7,15}$/)
          .parse(phone),
        hash(code),
      ).lastInsertRowid;
    }
    const sid = key(),
      maxAge = 604800000;
    sql("DELETE FROM sessions WHERE hash=? OR expires<=?").run(
      r.sid,
      Date.now(),
    );
    sql("INSERT INTO sessions VALUES(?,?,?)").run(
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
app.use("/api/admin", (r, s, next) =>
  admins.get(r.sid) > Date.now()
    ? next()
    : s
        .status(403)
        .json({ error: "Admin sign-in required. Reload to sign in." }),
);
app.post("/api/admin/logout", (r, s) => {
  admins.delete(r.sid);
  s.clearCookie("sid").json({});
});
app.get("/api/admin/users", (r, s) =>
  s.json(
    sql(
      "SELECT c.id,c.name,c.phone,EXISTS(SELECT 1 FROM suspended WHERE owner=c.id) paused,(SELECT count(*) FROM wishes WHERE owner=c.id) count FROM creators c ORDER BY c.id DESC",
    ).all(),
  ),
);
app.get("/api/admin/users/:id", (r, s) =>
  s.json(
    sql(
      "SELECT id,created,json_extract(data,'$.theme') theme, token IS NOT NULL published FROM wishes WHERE owner=?",
    ).all(r.params.id),
  ),
);
app.post("/api/admin/users/:id", express.json({ limit: "2kb" }), (r, s) => {
  const id = z.coerce.number().int().positive().parse(r.params.id);
  const action = z
    .enum(["save", "suspend", "resume", "logout"])
    .parse(r.body.action);
  if (action === "save")
    sql("UPDATE creators SET name=?,phone=? WHERE id=?").run(
      z.string().trim().min(1).max(48).parse(r.body.name),
      z
        .string()
        .regex(/^[+]?\d{7,15}$/)
        .parse(r.body.phone),
      id,
    );
  if (action === "resume") sql("DELETE FROM suspended WHERE owner=?").run(id);
  if (action === "suspend")
    sql("INSERT OR IGNORE INTO suspended VALUES(?)").run(id);
  if (action === "logout" || action === "suspend")
    sql("DELETE FROM sessions WHERE owner=?").run(id);
  s.json({});
});
app.get("/api/w/:token", (r, s) => {
  const w = sql("SELECT * FROM public_wishes WHERE token=?").get(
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
app.use("/api", (r, s, next) => (r.user ? next() : s.sendStatus(401)));
app.post("/api/logout", (r, s) => {
  sql("DELETE FROM sessions WHERE hash=?").run(r.sid);
  s.clearCookie("sid").json({});
});
app.delete("/api/account", (r, s) => {
  sql("DELETE FROM creators WHERE id=?").run(r.user.id);
  s.clearCookie("sid").json({});
});
app.get("/api/list", (r, s) =>
  s.json(
    sql(
      "SELECT id,created,token,json_remove(data,'$.photos','$.voice','$.music') data FROM wishes WHERE owner=? ORDER BY id DESC",
    )
      .all(r.user.id)
      .map(unpack),
  ),
);
function unpack({ data, ...meta }) {
  return { ...JSON.parse(data), ...meta };
}
app.get("/api/item/:id", (r, s) => {
  const row = sql(
    "SELECT id,created,token,data FROM wishes WHERE id=? AND owner=?",
  ).get(r.params.id, r.user.id);
  row ? s.json(unpack(row)) : s.sendStatus(404);
});
app.delete("/api/item/:id", (r, s) => {
  sql("DELETE FROM wishes WHERE id=? AND owner=?").run(r.params.id, r.user.id);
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
app.post("/api/save", express.json({ limit: "64kb" }), (r, s) => {
  const w = schema.parse(r.body),
    owner = r.user.id;
  let { id, publish } = r.body;
  if (publish && (!w.message.trim() || !w.recipient.trim()))
    return s
      .status(400)
      .json({ error: "Add a recipient and a message first." });
  const legacy = {};
  if (id || r.body.duplicateOf) {
    const source = sql("SELECT data FROM wishes WHERE id=? AND owner=?").get(
      z.int().parse(id || r.body.duplicateOf),
      owner,
    );
    if (!source) return s.sendStatus(404);
    const { photos, voice, music, consent } = JSON.parse(source.data);
    Object.assign(legacy, { photos, voice, music, consent });
  }
  const data = JSON.stringify({ ...w, ...legacy });
  let token = publish ? key() : null;
  if (id) {
    const old = sql("SELECT token FROM wishes WHERE id=? AND owner=?").get(
      z.int().parse(id),
      owner,
    );
    if (!old) return s.sendStatus(404);
    if (publish && old.token) token = old.token;
    sql("UPDATE wishes SET data=?,token=? WHERE id=? AND owner=?").run(
      data,
      token,
      id,
      owner,
    );
  } else
    id = sql(
      "INSERT INTO wishes(owner,created,token,data) VALUES(?,?,?,?)",
    ).run(owner, Date.now(), token, data).lastInsertRowid;
  s.json({ id, token });
});
app.use((err, r, s, next) =>
  s
    .status(400)
    .json({ error: "Check field lengths, file formats and upload sizes." }),
);
app.use(express.static("dist"));
app.get(["/", "/w/:token"], (r, s) =>
  s.set("X-Robots-Tag", "noindex").sendFile(resolve("dist/index.html")),
);
app.listen(process.env.PORT || 3000, "127.0.0.1");

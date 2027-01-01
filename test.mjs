import { scryptSync, randomUUID } from "node:crypto";
import { chromium } from "playwright";
import { DatabaseSync } from "node:sqlite";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import sharp from "sharp";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import assert from "node:assert/strict";
const origin = "http://127.0.0.1:3418",
  file = "test-" + Date.now() + ".sqlite";
const secret = randomUUID();
process.env.TEST_ADMIN = secret;
process.env.ADMIN_KEY_HASH =
  "test:" + scryptSync(secret, "test", 64).toString("hex");
delete process.env.DATABASE_URL;
delete process.env.VERCEL;
process.env.DB_FILE = ":memory:";
process.env.PUBLIC_ORIGIN = "";
const pgTest = process.argv.includes("--postgres");
const local = pgTest
  ? new (await import("@electric-sql/pglite")).PGlite()
  : null;
const server = pgTest
  ? (await import("./server.mjs"))
      .createApp((await import("./database.mjs")).database(local))
      .listen(3418, "127.0.0.1")
  : spawn(process.execPath, ["server.mjs"], {
      env: { ...process.env, PORT: 3418, DB_FILE: file, PUBLIC_ORIGIN: "" },
      stdio: "inherit",
    });
let browser;
try {
  browser = await chromium.launch(
    process.env.CHROMIUM_PATH
      ? { executablePath: process.env.CHROMIUM_PATH }
      : { channel: "msedge" },
  );
  const ctx = await browser.newContext({
    viewport: { width: 1586, height: 992 },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(4500);
  p.on("pageerror", console.error);
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const fill = (label, x) => p.getByLabel(label).first().fill(x);
  for (let j = 0; j < 50; j++) {
    try {
      await fetch(origin);
      break;
    } catch {
      await p.waitForTimeout(200);
    }
  }
  await p.goto(origin);
  const db = local || new DatabaseSync(file);
  assert.ok((await fetch(origin + "/api/time")).ok);
  await db.exec(
    pgTest
      ? "update midnight.events set unlock=4102444800000"
      : "update events set unlock=unixepoch()*1000+3600000",
  );
  await p.reload();
  await p.waitForTimeout(1300);
  await sharp(await p.screenshot())
    .resize(600)
    .png()
    .toFile("render.png");
  await p.setViewportSize({ width: 390, height: 844 });
  await sharp(await p.screenshot())
    .resize(300)
    .png()
    .toFile("mobile.png");
  assert.ok(
    await p
      .locator("nav button")
      .evaluate((el) => el.getBoundingClientRect().right <= innerWidth),
  );
  const credit = async () =>
    assert.equal(
      await p.locator("footer a").getAttribute("href"),
      "https://kusgr.com",
    );
  await credit();
  await click("Create Your Wish");
  await fill("Your name", "Sam");
  await fill("Mobile number", "1234567890");
  await click("Get my access code");
  const code = await p.locator("code").innerText();
  await click("Copy code");
  assert.equal(await p.evaluate(() => navigator.clipboard.readText()), code);
  await p.getByText("Open studio").click();
  await click("Sign out");
  await click("Access code");
  await fill("Access code", code);
  await click("Sign in");
  await click("Create new wish");
  await credit();
  const continueButton = p.getByRole("button", {
    name: "Continue",
    exact: true,
  });
  await fill("Recipient name", "   ");
  assert.ok(await continueButton.isDisabled());
  await fill("Recipient name", "Mira");
  await click("Continue");
  await click("Continue");
  await fill("Opening line", "Happy New Year!");
  await fill("Personal message", "   ");
  assert.ok(await continueButton.isDisabled());
  await fill(
    "Personal message",
    "A long letter about the midnight sky. ".repeat(100),
  );
  await p.getByLabel("Letter paper").selectOption({ label: "Romantic blush" });
  await p.getByText("Autosaved in this tab").waitFor();
  await p.reload();
  await p.getByLabel("Personal message").waitFor();
  assert.ok(
    (await p.getByLabel("Personal message").inputValue()).length > 3500,
  );
  async function exportLetter(page, label, width, height) {
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByText(label, { exact: true }).first().click(),
    ]);
    const png = sharp(await download.path());
    const meta = await png.metadata();
    assert.equal(meta.width, width);
    assert.equal(meta.height, height);
    await png
      .resize(310)
      .png()
      .toFile("check-" + width + ".png");
  }
  await exportLetter(p, "Download My Letter", 1600, 2200);
  await p.getByText(/Download page 1/).waitFor();
  await fill("Personal message", "secret text");
  await p
    .locator(".ink")
    .getByText("secret text")
    .or(p.locator(".ink"))
    .first()
    .waitFor();
  await p.locator(".cosmos").screenshot({ path: "desk.png" });
  await click("Continue");
  assert.equal(await p.locator("input[type=file]").count(), 0);
  await click("Afterglow");
  await click("Best moments");
  await click("♡");
  await p.setViewportSize({ width: 1340, height: 910 });
  await p.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await p.waitForTimeout(600);
  await sharp(await p.screenshot())
    .resize(820)
    .png()
    .toFile("editor.png");
  await click("Continue");
  await fill("My favourite memory", "Adventure awaits");
  await click("Light lantern 1");
  await p.getByText("Adventure awaits", { exact: true }).waitFor();
  await fill("A little note", "Hidden treasure");
  await click("Reveal a little note");
  await p.getByText("Hidden treasure", { exact: true }).first().waitFor();
  await click("Continue");
  await p.route("**/api/save", (route) => route.abort(), { times: 1 });
  await click("Publish wish");
  await p.getByText(/Connection lost/).waitFor();
  await p.route("**/api/list", (route) => route.abort(), { times: 1 });
  await click("Publish wish");
  await p.getByRole("checkbox").check();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.getByAltText("Story preview").evaluate((img) => img.decode());
  await click("Copy wish link");
  const url = await p.evaluate(() => navigator.clipboard.readText());
  const [dl] = await Promise.all([
    p.waitForEvent("download"),
    p.getByRole("link", { name: "Download Story image" }).click(),
  ]);
  const { width, height, data } = PNG.sync.read(readFileSync(await dl.path()));
  assert.equal(width, 1080);
  assert.equal(height, 1920);
  assert.equal(jsQR(new Uint8ClampedArray(data), width, height)?.data, url);
  assert.equal(dl.suggestedFilename(), "Midnight-Wishes.png");
  await p.setViewportSize({ width: 1340, height: 910 });
  console.log("Story OK");
  const req = ctx.request;
  const get = async (path) => (await req.get(origin + "/api/" + path)).json();
  const post = async (path, data) =>
    req.post(origin + "/api/" + path, { headers: { Origin: origin }, data });
  assert.equal((await post("auth", { code: "bad" })).status(), 401);
  const w = await get("item/1");
  assert.equal(url, origin + "/w/" + w.token);
  assert.equal((await get("w/" + w.token)).message, undefined);
  assert.equal((await get("w/" + w.token)).lines, undefined);
  const visitor = await browser.newPage({
    viewport: { width: 375, height: 750 },
  });
  await visitor.goto(url);
  await visitor.getByText(/Opens 1/).waitFor();
  assert.equal(await visitor.locator("footer a").count(), 1);
  await db.exec(
    pgTest
      ? "update midnight.events set unlock=0"
      : "update events set unlock=0",
  );
  for (let j = 0; j < 5; j++) {
    await post("save", { ...w, theme: j, publish: true });
    await visitor.reload();
    await visitor.getByText(/I saved three little lights/).waitFor();
    if (j === 0) {
      await visitor.screenshot({ path: "journey.png" });
      for (let i = 1; i <= 3; i++) {
        await visitor
          .getByRole("button", { name: "Light lantern " + i })
          .click();
        if (i === 3) await visitor.getByText("Release the lanterns").click();
      }
      await visitor.getByText("Continue to your wish").click();
    } else await visitor.getByText("Skip to wish").click();
    if (j === 1) {
      await visitor.locator(".envelope").screenshot({ path: "seal.png" });
      await visitor.locator(".envelope").click();
      await visitor.getByText("Skip animation").waitFor();
      await visitor.getByText("secret text").waitFor();
      await visitor.getByText("Replay", { exact: true }).click();
      await visitor.locator(".envelope").click();
      await visitor.getByText("Skip animation").click();
      await visitor.getByText("Reveal a little note").click();
      await exportLetter(visitor, "Letter Story PNG", 1080, 1920);
    } else await visitor.locator("button.primary").click();
    await visitor.getByText("secret text").waitFor();
  }
  await click("Back to studio");
  await click("Edit");
  await click("Continue");
  await click("Continue");
  assert.equal(
    await p.getByLabel("Personal message").inputValue(),
    "secret text",
  );
  await fill("Personal message", "edited text");
  for (let k = 0; k < 3; k++) await click("Continue");
  await click("Publish wish");
  await click("Back to studio");
  assert.equal((await get("item/1")).token, w.token);
  assert.equal((await get("item/1")).message, "edited text");
  await Promise.all([
    p.waitForResponse((r) => r.url().endsWith("/save")),
    click("Duplicate"),
  ]);
  const duplicate = await get("item/2");
  assert.equal(duplicate.token, null);
  const everyone = await (
    await post("save", {
      ...duplicate,
      recipient: "Everyone",
      relation: "Everyone",
      sender: "",
      publish: true,
    })
  ).json();
  assert.ok(everyone.token && everyone.token !== w.token);
  await post("save", { ...w, publish: false });
  assert.equal((await req.get(origin + "/api/w/" + w.token)).status(), 404);
  await req.delete(origin + "/api/item/2", {
    headers: { Origin: origin },
    data: {},
  });
  assert.equal((await get("list")).length, 1);
  assert.equal((await req.get(origin + "/api/admin/users")).status(), 403);
  if (process.env.TEST_ADMIN) {
    const published = await (
      await post("save", { ...duplicate, id: undefined, publish: true })
    ).json();
    assert.ok(published.token);
    assert.equal((await req.get(origin + "/api/admin/users/1")).status(), 403);
    await post("auth", { code: process.env.TEST_ADMIN });
    await p.goto(origin);
    await click("View profile");
    const link = origin + "/w/" + published.token;
    const links = p.locator('article a[href*="/w/"]');
    await links.first().waitFor();
    assert.equal(await links.count(), 1);
    assert.equal(await links.first().getAttribute("href"), link);
    await click("Copy wish link");
    await p.getByText("Copied!", { exact: true }).waitFor();
    assert.equal(await p.evaluate(() => navigator.clipboard.readText()), link);
    await fill("Display name", "Changed");
    await click("Save profile");
    await p.getByText("Changed").waitFor();
    await post("admin/users/1", { action: "suspend" });
    assert.equal((await post("auth", { code })).status(), 403);
  }
  console.log("Flows OK");
  await db.close();
} finally {
  await browser?.close();
  pgTest ? server.close() : server.kill();
}

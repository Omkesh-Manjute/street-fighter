const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader", "--disable-renderer-backgrounding"],
  });
  try {
    const p = await b.newPage({
      viewport: { width: 844, height: 390 },
      isMobile: true,
      hasTouch: true,
    });
    const errors = [];
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 200));
    });
    p.on("pageerror", (e) => {
      console.log(e.stack?.slice(0, 400));
      errors.push(e.message);
    });
    p.setDefaultTimeout(9000);
    await p.goto(
      process.argv[2] ||
        "file://" +
          require("node:path").resolve(__dirname, "../public/astra.html"),
      { timeout: 90000 },
    );
    await p.locator("#loader").waitFor({ state: "hidden", timeout: 45000 });
    for (const [name, hp] of Object.entries({
      VANGUARD: 62,
      VEER: 61,
      NIRA: 61,
      KAAL: 59,
      ZARA: 62,
      REMY: 59,
      VESPER: 68,
      PALADIN: 60,
    })) {
      if (name !== "VANGUARD") {
        if (name === "PALADIN") {
          await p.tap("#p2");
          await p.tap("#swap");
        }
        await p.tap("#swap");
      }
      assert((await p.textContent("#swap")).includes(name));
      await p.tap("#practice");
      await p.tap("#nova");
      await p.waitForFunction(
        (hp) => document.querySelector("#h1").style.width === hp + "%",
        hp,
      );
      console.log(name, hp);
      await p.tap("#back");
    }
    await p.tap("#hubOpen");
    assert(await p.isDisabled("#boss"));
    await p.locator("#hub summary").first().tap();
    await p.check("#flip");
    await p.check("#low");
    await p.tap("#randomPair");
    await p.tap("#practice");
    assert(
      (await p.locator("#stick").boundingBox()).x >
        (await p.locator(".pad").boundingBox()).x,
    );
    await p.tap("#back");
    await p.evaluate(() => {
      localStorage.setItem(
        "astra.tournament.v1",
        JSON.stringify({ hero: 2, step: 4 }),
      );
      localStorage.setItem(
        "astra.career.1",
        JSON.stringify({ crowns: 1, wins: 7 }),
      );
    });
    await p.reload({ timeout: 90000 });
    await p.locator("#loader").waitFor({ state: "hidden", timeout: 45000 });
    await p.tap("#tournament");
    await p.tap("#begin");
    assert.equal(await p.locator("#h0").evaluate((e) => e.style.width), "50%");
    await p.tap("#back");
    await p.tap("#hubOpen");
    await p.selectOption("#skin", "3");
    await p.tap("#boss");
    assert.equal(await p.innerText("#rightName"), "ECLIPSE");
    await p.keyboard.down("l");
    await p.waitForFunction(
      () => document.querySelector("#stageTag").classList.contains("warning"),
      null,
      { timeout: 50000 },
    );
    await p.waitForFunction(
      () => +document.querySelector("#time").textContent <= 50,
    );
    assert(
      parseInt(await p.locator("#h1").evaluate((e) => e.style.width)) <= 91,
    );
    assert.deepEqual(errors, []);
    console.log("Career, controls, saved stage, Eclipse and hazard OK");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e.stack?.slice(0, 600));
  process.exitCode = 1;
});

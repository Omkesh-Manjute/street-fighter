const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader", "--disable-renderer-backgrounding"],
  });
  try {
    const p = await b.newPage({
      viewport: { width: 1000, height: 535 },
      hasTouch: true,
    });
    p.setDefaultTimeout(18000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));
    const url =
      process.argv[2] ||
      "file://" +
        require("node:path").resolve(__dirname, "../public/astra.html");
    await p.goto(url, { timeout: 100000 });
    await p.locator("#loader").waitFor({ state: "hidden", timeout: 90000 });
    const shot = async (n) => {
      if (process.env.ASTRA_SHOTS)
        await p.screenshot({
          path: require("node:path").join(process.env.ASTRA_SHOTS, n + ".jpg"),
          quality: 87,
        });
    };
    const sizes = [
      [320, 568],
      [390, 844],
      [568, 320],
      [844, 390],
      [768, 660],
      [1000, 535],
    ];
    async function check(n, ids) {
      for (const [width, height] of sizes) {
        await p.setViewportSize({ width, height });
        await p.waitForTimeout(170);
        for (const id of ids)
          assert(
            await p.locator("#" + id).evaluate((b) => {
              let r = b.getBoundingClientRect();
              return (
                r.left >= 0 &&
                r.right <= innerWidth + 1 &&
                r.top >= 0 &&
                r.bottom <= innerHeight &&
                b.contains(
                  document.elementFromPoint(
                    r.x + r.width / 2,
                    r.y + r.height / 2,
                  ),
                )
              );
            }),
            id + " " + width,
          );
        if ([320, 568, 1000].includes(width)) await shot(n + width);
      }
    }
    await check("home", [
      "hubOpen",
      "play",
      "practice",
      "friend",
      "tournament",
      "swap",
      "p2",
      "arena",
    ]);
    await p.tap("#practice");
    await check("train", [
      "lesson",
      "targetMode",
      "recenter",
      "back",
      "pause",
      "nova",
      "stick",
    ]);
    assert.equal(await p.innerText("#time"), "∞");
    await p.tap("[data-k=j]");
    await p.waitForFunction(
      () => document.querySelector("#h1").style.width === "86%",
    );
    await p.waitForFunction(() =>
      document.querySelector("#lesson").innerText.startsWith("Kick"),
    );
    await p.tap("#targetMode");
    await p.tap("[data-k=k]");
    await p.waitForFunction(
      () => document.querySelector("#h1").style.width === "98%",
    );
    await p.tap("#targetMode");
    assert.match(await p.innerText("#targetMode"), /Spar/);
    await p.tap("#targetMode");
    await p.tap("#recenter");
    for (const hp of [62, 24, 0]) {
      await p.tap("#nova");
      await p.waitForFunction(
        (hp) => document.querySelector("#h1").style.width === hp + "%",
        hp,
      );
      if (hp) await p.waitForTimeout(750);
    }
    await p.waitForFunction(
      () => document.querySelector("#h1").style.width === "100%",
    );
    await p.tap("#back");
    console.log("practice ok", errors);
    await p.tap("#play");
    assert.equal(await p.innerText("#time"), "60");
    for (let i = 0; i < 380; i++) {
      if (await p.locator("#result").isVisible()) break;
      if (i % 6 === 0) {
        await p.keyboard.up("d");
        await p.keyboard.down("d");
      }
      await p.keyboard.press(i % 5 === 4 ? "i" : i % 3 === 0 ? "k" : "j");
      await p.waitForTimeout(145);
    }
    await p.keyboard.up("d");
    await p.locator("#result").waitFor({ timeout: 5000 });
    console.log(
      "result",
      await p.innerText("#score"),
      await p.innerText("#stats"),
    );
    assert(Number(await p.innerText("#stat-hits")) > 0);
    await check("card", ["again", "exit", "replay", "shareWin"]);
    await p.tap("#replay");
    await p.locator("#skipReplay").waitFor();
    await p.locator("#skipReplay").waitFor({ state: "hidden" });
    await p.evaluate(() => {
      Object.defineProperty(navigator, "canShare", {
        configurable: true,
        value: () => false,
      });
    });
    const [png] = await Promise.all([
      p.waitForEvent("download"),
      p.tap("#shareWin"),
    ]);
    assert.equal(png.suggestedFilename(), "Astra-Arena.png");
    console.log("Replay & download OK");
    await p.tap("#again");
    await p.waitForFunction(
      () =>
        document.querySelector("#time").innerText === "60" &&
        document.querySelector("#h1").style.width === "100%",
    );
    assert.deepEqual(errors, []);
    console.log("all passed");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e.stack.slice(0, 550));
  process.exit(1);
});

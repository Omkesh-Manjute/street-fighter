const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const url = process.argv[2];
(async () => {
  const b = await chromium.launch({
    channel: "chrome",
    args: [
      "--enable-unsafe-swiftshader",
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding",
      "--disable-backgrounding-occluded-windows",
    ],
  });
  try {
    const errors = [];
    async function open(address, name) {
      const p = await b.newPage({
        viewport: { width: 640, height: 360 },
        hasTouch: true,
        isMobile: true,
      });
      p.on("pageerror", (err) => {
        errors.push(err.message);
        console.error(err.message.slice(0, 160));
      });
      p.setDefaultTimeout(45000);
      if (process.argv.includes("--local"))
        await p.route("**/astra.html*", (route) =>
          route.fulfill({
            path: require("node:path").resolve(
              __dirname,
              "../public/astra.html",
            ),
            contentType: "text/html",
          }),
        );
      await p.goto(address, { timeout: 110000, waitUntil: "domcontentloaded" });
      await p.locator("#loader").waitFor({ state: "hidden", timeout: 95000 });
      if (address === url) await p.tap("#friend");
      await p.fill("#player", name);
      return p;
    }
    async function play(a, b, title) {
      for (const p of [a, b])
        await p.waitForFunction(
          () =>
            document.getElementById("leftName").textContent === "Avi" ||
            document.getElementById("leftName").textContent === "Neel",
        );
      console.log(title, "started");
      for (
        let i = 0;
        i < 380 && !(await a.locator("#result").isVisible());
        i++
      ) {
        if (i % 8 === 0) {
          await a.keyboard.up("d");
          await a.keyboard.down("d");
        }
        await a.keyboard.press(i % 5 === 4 ? "i" : "j");
        await a.waitForTimeout(175);
      }
      await a.keyboard.up("d");
      for (const p of [a, b]) {
        await p.locator("#result").waitFor();
        assert((await p.innerText("#match")).includes(title));
      }
      assert.equal(
        await a.innerText("#winner"),
        title === "FINAL" ? "CHAMPION" : "VICTORY",
      );
      await b.tap("#again");
      await b.close();
      console.log(title, "completed");
    }
    const host = await open(url, "Avi");
    await host.tap("#cupStart");
    const links = await host
      .locator("#cupLinks a")
      .evaluateAll((as) =>
        as.map((a) =>
          new URL(a.href).searchParams.get("text").split(" ").pop(),
        ),
      );
    assert.equal(new Set(links).size, 3);
    assert(links.every((link) => link.startsWith(url + "#duel=")));
    const guest = await open(links[0], "Dev");
    await host.tap("#join");
    await guest.tap("#join");
    await play(host, guest, "SEMI A");
    const third = await open(links[1], "Neel"),
      fourth = await open(links[2], "Ira");
    await third.tap("#join");
    await fourth.tap("#join");
    await play(third, fourth, "SEMI B");
    await host.tap("#again");
    await third.tap("#again");
    await play(host, third, "FINAL");
    await host.tap("#again");
    await host.locator("#friend").waitFor();
    assert.deepEqual(errors, []);
    console.log("Four-player cup OK");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e.stack?.slice(0, 550));
  process.exitCode = 1;
});

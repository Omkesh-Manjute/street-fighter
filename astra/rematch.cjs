// Run with a full URL to a deployment that serves both Astra and /api/duel.
// --local swaps in the local build, leaving the remote relay in use.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const url = process.argv[2];
async function run(browser) {
  const errors = [];
  async function open(address) {
    const p = await browser.newPage({
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 1,
      userAgent:
        "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Mobile Safari/537.36",
      viewport:
        address === url
          ? { width: 844, height: 390 }
          : { width: 390, height: 844 },
    });
    p.setDefaultTimeout(45000);
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error("Browser error", e.message);
    });
    await p.addInitScript(() => {
      const Native = WebSocket;
      window.WebSocket = class extends Native {
        constructor(...args) {
          super(...args);
          if (new URL(this.url).pathname === "/api/duel")
            window.testSocket = this;
        }
      };
    });
    if (process.argv.includes("--local"))
      await p.route("**/astra.html*", (route) =>
        route.fulfill({
          path: path.join(__dirname, "../public/astra.html"),
          contentType: "text/html",
        }),
      );
    await p.goto(address, { waitUntil: "domcontentloaded", timeout: 110000 });
    await p.locator("#loader").waitFor({ state: "hidden", timeout: 90000 });
    return p;
  }
  const host = await open(url);
  await host.tap("#friend");
  await host.fill("#player", "Orion");
  await host.check("#onlyRelay");
  await host.check("#fair");
  await host.tap("#host");
  await host.locator("#whats").waitFor();
  const invite = await host.inputValue("#linkText");
  assert(invite.startsWith(url + "#duel="));
  assert(
    new URL(await host.getAttribute("#whats", "href")).searchParams
      .get("text")
      .endsWith(invite),
  );
  const guest = await open(invite);
  await guest.fill("#player", "Dawn");
  await guest.tap("#join");
  for (const p of [host, guest]) {
    await p.waitForFunction(
      () =>
        document.querySelector("#rightName").textContent === "Dawn" &&
        document.querySelector("#leftName").textContent === "Orion",
    );
    assert.deepEqual(
      await p.locator("[data-k]").allTextContents(),
      Array(4).fill(""),
    );
  }
  const arena = (p) => p.locator("body").getAttribute("data-arena");
  for (let match = 1; match <= 3; match++) {
    let stage = await arena(host);
    assert.equal(await arena(guest), stage);
    console.log("Match", match, "in arena", stage);
    if (match === 2) {
      await guest.context().setOffline(true);
      await guest.evaluate(() => window.testSocket.close());
      await host.locator("#recover").waitFor();
      const time = await host.innerText("#time");
      await host.waitForTimeout(16000);
      assert.equal(await host.innerText("#time"), time);
      assert.equal(await host.locator("#lobby").isVisible(), false);
      await guest.context().setOffline(false);
      for (const p of [host, guest])
        await p.locator("#recover").waitFor({ state: "hidden" });
      console.log("Room and timer survived network loss");
    }
    if (match === 3) {
      // Simulate a half-open socket. Even close() produces no local event.
      await host.evaluate(() => {
        const stale = (window.stale = window.testSocket);
        stale.onmessage = null;
        stale.send = stale.close = () => {};
      });
      await host.locator("#recover").waitFor();
      await host.waitForFunction(
        () =>
          window.testSocket !== window.stale &&
          window.testSocket?.readyState === 1,
      );
      for (const p of [host, guest])
        await p.locator("#recover").waitFor({ state: "hidden" });
      console.log("Half-open host connection replaced");
    }
    // Use normal inputs, no clock or health manipulation.
    for (
      let i = 0;
      i < 430 && !(await host.locator("#result").isVisible());
      i++
    ) {
      if (i % 25 === 0) {
        // Keep enough information to diagnose desync or a stalled connection.
        const info = await Promise.all(
          [host, guest].map((p) =>
            p.evaluate(() => {
              const text = (id) => document.getElementById(id).textContent;
              return [
                text("round"),
                text("time"),
                document.getElementById("h1").style.width,
                text("ping"),
                document.getElementById("recover").hidden
                  ? "playing"
                  : "waiting",
              ].join(" ");
            }),
          ),
        );
        console.log(info.join(" / "));
        assert.deepEqual(errors, []);
      }
      if (i % 8 === 0) {
        await host.keyboard.up("d");
        await host.keyboard.down("d");
      }
      await host.keyboard.press(
        i % 6 === 5 ? "i" : i % 2 || match === 1 ? "j" : "o",
      );
      await host.waitForTimeout(175);
    }
    await host.keyboard.up("d");
    for (const p of [guest, host]) {
      await p.locator("#result").waitFor({ timeout: 15000 });
      assert.equal(await p.innerText("#match"), "MATCH " + match + " COMPLETE");
    }
    for (const page of [host, guest]) {
      const [hits, best, blocks] = await page
        .locator("#stats b")
        .evaluateAll((nodes) => nodes.map((n) => Number(n.textContent)));
      assert(hits >= 0 && best <= hits && blocks >= 0);
      if (page === host) assert(hits > 0 && best > 0);
    }
    assert.equal(await host.innerText("#winner"), "VICTORY");
    assert.equal(await guest.innerText("#winner"), "DEFEAT");
    assert((await host.innerText("#rewards")).includes(match + " – 0"));
    assert((await guest.innerText("#rewards")).includes("0 – " + match));
    const [first, second] = match % 2 ? [guest, host] : [host, guest];
    await first.tap("#again");
    await second.getByText("Accept rematch", { exact: true }).tap();
    for (const p of [host, guest]) {
      await p.locator("#result").waitFor({ state: "hidden" });
      await p.waitForFunction(
        () =>
          ["#h0", "#h1"].every(
            (s) => document.querySelector(s).style.width === "100%",
          ) &&
          ["#w0", "#w1"].every((s) => !document.querySelector(s).textContent) &&
          document.querySelector("#round").textContent === "ROUND 1",
      );
      assert.equal(await arena(p), String((Number(stage) + 1) % 9));
    }
    console.log("Rematch", match, "OK");
  }
  await guest.tap("#back");
  await guest.tap("#stay");
  await guest.tap("#back");
  await guest.tap("#confirmLeave");
  await host.locator("#lobby").waitFor();
  assert.match(await host.innerText("#status"), /Friend left/);
  assert.deepEqual(errors, []);
  console.log("Exit and page errors OK");
}
async function main() {
  assert(
    url && new URL(url).pathname === "/astra.html",
    "Pass the deployed Astra URL",
  );
  const browser = await chromium.launch({
    channel: "chrome",
    args: [
      "--enable-unsafe-swiftshader",
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding",
      "--disable-backgrounding-occluded-windows",
    ],
  });
  try {
    await run(browser);
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

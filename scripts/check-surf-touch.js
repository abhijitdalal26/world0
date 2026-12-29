// Run with playwright-cli run-code --filename=scripts/check-surf-touch.js
// from a local preview tab. Chromium CDP provides simultaneous fingers.
async (preview) => {
  const context = await preview
    .context()
    .browser()
    .newContext({
      isMobile: true,
      hasTouch: true,
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 3,
    });
  try {
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const cd = await context.newCDPSession(page);
    const send = (type, ...touchPoints) =>
      cd.send("Input.dispatchTouchEvent", { type, touchPoints });
    const button = (name) => page.getByRole("button", { name, exact: true });
    const point = async (name, id) => {
      const b = await button(name).boundingBox({ timeout: 4000 });
      if (!b) throw new Error("Missing " + name);
      return { x: b.x + b.width / 2, y: b.y + b.height / 2, id };
    };
    const held = async (...labels) => {
      const pressed = await page
        .locator(".travelTouch [aria-pressed=true]")
        .evaluateAll((nodes) => nodes.map((n) => n.getAttribute("aria-label")));
      if (pressed.sort().join() !== labels.sort().join())
        throw new Error("Expected " + labels + " got " + pressed);
    };
    const wait = (t) => page.waitForTimeout(t);
    await page.goto(preview.url().split(/[?#]/)[0] + "?surf");
    await button("Kraken").waitFor();
    await button("Ride menu").tap();
    await page.locator(".relax > button").first().tap();
    await page
      .locator("#relaxOptions button")
      .filter({ hasText: "Paddle" })
      .tap();
    await send("touchStart", await point("Faster", 1));
    await wait(160);
    await held("Faster");
    await send("touchEnd");
    await page.locator(".stand").tap();
    await send("touchStart", await point("Brake", 1));
    await wait(140);
    await held("Brake");
    await send("touchCancel");
    await wait(140);
    await held();
    await page.setViewportSize({ width: 844, height: 390 });
    await wait(500);
    await button("Ride menu").tap();
    await button("Tricks").tap();
    await button("Ride a storm").tap();
    const f = await point("Forward", 1),
      l = await point("Left", 2);
    await send("touchStart", f);
    await send("touchStart", f, l);
    await wait(140);
    await held("Forward", "Left");
    await send("touchMove", { ...f, y: f.y - 52 }, l);
    await wait(150);
    if ((await button("Forward").innerText()) !== "Sprint")
      throw new Error("Swipe failed to sprint");
    await send("touchMove", await point("Jump", 1), await point("Right", 2));
    await wait(300);
    await held("Forward", "Jump", "Right");
    await page.locator(".rideCharge").waitFor({ timeout: 2000 });
    await send("touchMove", f, l);
    await wait(140);
    if ((await button("Forward").innerText()) === "Sprint")
      throw new Error("Sprint stuck after return");
    await held("Forward", "Left");
    await send("touchEnd");
    await wait(200);
    await held();
    await wait(10300);
    // A storm ride can pick up a power that carries into combat. Start
    // with an empty reserve to test the Lightning station deterministically.
    await button("Ride menu").tap();
    await page.locator(".rampPicker").tap();
    await page.locator(".rampOptions button").first().tap();
    await button("Kraken").tap();
    await page.locator(".krakenHealth").waitFor();
    await wait(600);
    await send("touchStart", l);
    await send("touchStart", l, await point("Wave guard", 3));
    await wait(120);
    await held("Left");
    await send("touchEnd");
    await page.waitForFunction(
      () => document.querySelector(".krakenBar div")?.style.width !== "100%",
      null,
      { timeout: 3500 },
    );
    await button("Use Lightning").tap({ timeout: 2500 });
    await page.waitForFunction(
      () => document.querySelector(".krakenBar div")?.style.width === "64%",
      null,
      { timeout: 3500 },
    );
    const hp = await page
      .locator(".krakenBar div")
      .evaluate((el) => el.style.width);
    await send("touchStart", f);
    await page.waitForFunction(
      () => !document.querySelector(".rideActions"),
      null,
      { timeout: 5000 },
    );
    await wait(1200);
    await held("Forward");
    await page.locator(".rideActions").waitFor({ timeout: 8500 });
    await send("touchEnd");
    await wait(300);
    await held();
    const after = await page
      .locator(".krakenBar div")
      .evaluate((el) => el.style.width);
    if (parseFloat(after) >= parseFloat(hp) || errors.length)
      throw new Error(JSON.stringify({ hp, after, errors }));
    return { afterSkillAndLightning: hp, afterCrown: after, errors };
  } finally {
    await context.close();
  }
}

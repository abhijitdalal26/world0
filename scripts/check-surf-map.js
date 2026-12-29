// Run with playwright-cli run-code --filename=scripts/check-surf-map.js from a local preview.
async (page) => {
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const button = (name) => page.getByRole("button", { name, exact: true });
  const press = (s) => page.keyboard.press(s);
  const expect = (ok, why) => {
    if (!ok) throw Error(why);
  };
  await page.goto(page.url().split(/[?#]/)[0] + "?surf");
  await button("Open surf map").waitFor();
  await button("Open surf map").click();
  const dialog = page.getByRole("dialog", { name: "Surf map" });
  await dialog.waitFor();
  await button("All islands").click();
  await button("Find me").click();
  await page.getByRole("searchbox").fill("Tesla");
  await press("Enter");
  await button("Set course").click();
  await page.locator("[data-waypoint][visibility=visible]").waitFor();
  await press("m");
  await dialog.waitFor();
  expect(
    (await page.getByRole("searchbox").inputValue()) === "",
    "Map shortcut typed into search",
  );
  await button("Clear destination").click();
  await press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await page
    .locator("[data-waypoint][visibility=hidden]")
    .waitFor({ state: "attached" });
  expect(
    (await page.locator("[data-north]").count()) === 1 &&
      !(await page.locator("[data-south]").count()),
    "Expected a single compass",
  );
  await button("Open surf map").click();
  await page.getByRole("searchbox").fill("carve");
  await page
    .locator(".chartResults button")
    .filter({ hasText: "Saffron S" })
    .waitFor();
  await page.getByRole("searchbox").fill("");
  const bounds = await page.locator(".chartSea > svg").boundingBox();
  await page.mouse.click(
    bounds.x + bounds.width / 2,
    bounds.y + bounds.height / 2,
  );
  await button("Set course").click();
  await page
    .locator("[data-destination]")
    .filter({ hasText: "Arrived" })
    .waitFor();
  await page
    .locator("[data-waypoint][visibility=hidden]")
    .waitFor({ state: "attached" });
  await page
    .locator("[data-destination]")
    .filter({ hasText: "Surf map" })
    .waitFor();
  await button("Ride menu").click();
  await button("Tricks").click();
  await press("Escape");
  await press("Escape");
  await button("Kraken").click();

  await page.locator(".krakenHealth").waitFor();
  await press("m");
  await dialog.waitFor();
  const read = () => page.locator(".krakenHealth").innerText();
  const paused = await read();
  await page.waitForTimeout(1400);
  expect(paused === (await read()), "Fight progressed behind map");
  await press("m");
  await dialog.waitFor({ state: "hidden" });
  await page.waitForFunction(
    (t) => document.querySelector(".krakenHealth")?.innerText !== t,
    paused,
    { timeout: 5000 },
  );
  await page
    .locator('.rideHints[data-hints="false"]')
    .waitFor({ state: "attached" });
  await button("Return to World Zero").click();
  await button("Surfboard").waitFor();
  expect(!errors.length, errors.join(", "));
  return "Map, waypoint, menu, pause, resume and globe passed";
}

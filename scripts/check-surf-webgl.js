// Open the local preview with playwright-cli, then run-code --filename=scripts/check-surf-webgl.js.
// The production renderer can discard shader diagnostics and display a blank
// ocean, so check actual link status in addition to page errors.
async (page) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (m) => {
    if (m.type() === "error" || m.text().includes("INVALID_OPERATION"))
      errors.push(m.text().slice(0, 500));
  });
  await page.addInitScript(() => {
    const state = window.surfPrograms = { linked: 0, failures: [] };
    const gl = WebGL2RenderingContext.prototype;
    const link = gl.linkProgram;
    gl.linkProgram = function (program) {
      link.call(this, program);
      if (this.getProgramParameter(program, this.LINK_STATUS)) state.linked++;
      else {
        state.failures.push(this.getProgramInfoLog(program));
        for (const shader of this.getAttachedShaders(program) || [])
          state.failures.push(this.getShaderInfoLog(shader));
      }
    };
  });
  await page.goto(page.url().split(/[?#]/)[0] + "?surf");
  await page.waitForSelector(".krakenSail", { timeout: 30000 });
  await page.keyboard.down("w");
  try {
    await page.waitForTimeout(1300);
    await page.keyboard.press("k");
    await page.waitForSelector(".krakenHealth");
    await page.waitForTimeout(1000);
  } finally {
    await page.keyboard.up("w");
  }
  const state = await page.evaluate(() => window.surfPrograms);
  if (!state.linked || state.failures.length || errors.length)
    throw new Error(JSON.stringify({ state, errors: errors.slice(0, 4) }));
  return state;
}

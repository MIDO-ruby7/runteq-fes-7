import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(here, "../../public/seed/covers");
const names = ["asagohan", "piano", "register", "plant", "news", "walk", "key", "recipe"];
const chrome = process.env.CHROME_PATH || "/usr/bin/google-chrome";

const browser = await chromium.launch({
  executablePath: chrome,
  args: ["--no-sandbox", "--disable-gpu", "--font-render-hinting=none"],
});
fs.mkdirSync(outDir, { recursive: true });
for (const name of names) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.goto(new URL(`${name}.html`, `file://${here}/`).href, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(outDir, `${name}.png`), clip: { x: 0, y: 0, width: 1200, height: 630 } });
  await page.close();
  console.log(name);
}
await browser.close();

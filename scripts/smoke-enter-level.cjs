const puppeteer = require("puppeteer");

(async () => {
  const browser = await puppeteer.launch({ headless: "new", args: ["--no-sandbox"] });
  const page = await browser.newPage();
  await page.goto("https://stock-puzzle-game-public.vercel.app", { waitUntil: "networkidle2" });
  await page.click("#btnStart");
  await new Promise((resolve) => setTimeout(resolve, 2600));
  const result = await page.evaluate(() => ({
    mapHidden: document.querySelector("#mapPage")?.hidden,
    gameHidden: document.querySelector("#gamePage")?.hidden,
    reportHidden: document.querySelector("#reportPage")?.hidden,
    mapStatus: document.querySelector("#mapStatus")?.textContent?.trim(),
    statusText: document.querySelector("#statusText")?.textContent?.trim()
  }));
  console.log(JSON.stringify(result));
  await browser.close();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});

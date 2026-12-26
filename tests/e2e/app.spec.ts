import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { DEMO_URL, LIVE_URL, MOCK_URL, STATIC_URL } from "../../playwright.config";

const DEMO_NOTICE = "示範報告｜固定假資料，與你的照片無關";

// 合成色塊圖，不使用真人照片。EXIF 方向 6：直立顯示應為 1200x1800。
const sidewaysJpeg = () =>
  sharp({ create: { width: 1800, height: 1200, channels: 3, background: "#7d93a8" } })
    .composite([{ input: { create: { width: 1100, height: 420, channels: 3, background: "#344e41" } } }])
    .withMetadata({ orientation: 6 }).jpeg().toBuffer();

const album = (page: Page) => page.getByLabel(/從相簿選擇|重新選擇/);
const choosePhoto = async (page: Page) => {
  await album(page).setInputFiles({ name: "me.jpg", mimeType: "image/jpeg", buffer: await sidewaysJpeg() });
  await expect(page.getByAltText("你選擇的照片預覽")).toBeVisible();
};
const scenario = (page: Page, name: string) => page.request.post(`${MOCK_URL}/control`, { data: { scenario: name } });
const providerCalls = async (page: Page) => (await (await page.request.get(`${MOCK_URL}/control`)).json()).calls;
const submit = (page: Page) => page.getByRole("button", { name: "開始 AI 分析" });
const consent = (page: Page) => page.getByRole("checkbox", { name: /我已了解並同意/ });

const blockCopy = (page: Page) => page.addInitScript(() => {
  Object.defineProperty(navigator, "clipboard", { value: undefined });
  document.execCommand = () => false;
});

async function expectNoOverflow(page: Page) {
  const [content, viewport] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  expect(content).toBeLessThanOrEqual(viewport);
}

async function expectTouchTargets(page: Page) {
  const small = await page.locator("button:visible, a.button:visible, label.button:visible, .chip:visible, nav a:visible, summary:visible").evaluateAll((elements) =>
    elements.filter((el) => { const r = el.getBoundingClientRect(); return r.height < 44 || r.width < 44; }).map((el) => el.textContent));
  expect(small).toEqual([]);
}

async function openEditor(page: Page) {
  await page.goto(LIVE_URL);
  await page.getByRole("button", { name: "開始穿搭分析" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "照片與偏好" })).toBeFocused();
}

async function analyzeOnce(page: Page) {
  await openEditor(page);
  await choosePhoto(page);
  await consent(page).check();
  await submit(page).click();
}

test.beforeEach(async ({ page }) => {
  await scenario(page, "ok");
  // 任何頁面錯誤都算失敗
  page.on("pageerror", (error) => { throw error; });
});

test("AT-01／12／14 示範報告：標示清楚、可下載、可清除、不呼叫 AI", async ({ page }) => {
  await page.goto(DEMO_URL);
  await expect(page.getByText("不會經過本站")).toBeVisible();
  await expectNoOverflow(page);
  await expectTouchTargets(page);
  await page.getByRole("button", { name: "看示範報告" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "示範穿搭報告" })).toBeFocused();
  await expect(page.locator(".outfit")).toHaveCount(3);
  await expectNoOverflow(page);
  await expectTouchTargets(page);
  await page.getByRole("link", { name: "清單" }).click();
  await expect(page.getByRole("heading", { name: "衣櫃與購物清單" })).toBeInViewport();
  await expect(page.getByText(DEMO_NOTICE)).toBeInViewport(); // 捲到後面仍看得到標示
  await expect(page.getByText("未估價").first()).toBeVisible();

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "下載文字" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("styleme-report.txt");
  expect((await readFile(await file.path(), "utf8")).split("\n")[0]).toContain(DEMO_NOTICE);

  const clear = page.getByRole("button", { name: "清除本次資料" });
  await clear.click();
  await page.getByRole("button", { name: "取消" }).click();
  await expect(clear).toBeFocused(); // 關掉對話框後焦點回到原按鈕
  await expect(page.locator(".outfit")).toHaveCount(3);
  await clear.click();
  await page.getByRole("button", { name: "清除", exact: true }).click();
  await expect(page.getByRole("heading", { name: "找到適合你的穿搭方向" })).toBeFocused();
  // 清除過一次之後，下次按 Esc 不可誤清
  await page.getByRole("button", { name: "看示範報告" }).click();
  await clear.click();
  await page.keyboard.press("Escape");
  await expect(clear).toBeFocused();
  await expect(page.locator(".outfit")).toHaveCount(3);
  expect(await providerCalls(page)).toBe(0);
});

test("AT-29 提示詞流程：確認條件、複製、打開 AI，本站不接觸照片", async ({ page, context, browserName }) => {
  if (browserName === "chromium") await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const sent: string[] = [];
  page.on("request", (request) => { if (request.method() !== "GET") sent.push(request.url()); });

  await page.goto(DEMO_URL);
  await page.getByRole("button", { name: "製作我的提示詞" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "製作我的提示詞" })).toBeFocused();
  await expect(page.locator("input[type=file]")).toHaveCount(0);
  const make = page.getByRole("button", { name: "複製提示詞" });
  await expect(make).toBeDisabled();
  await expect(page.locator("#blocked-reason")).toHaveText("請先確認照片使用條件");
  await page.getByLabel("約會聚餐").check();
  await page.getByLabel("韓系").check();
  await page.getByLabel("穿著限制或其他需求").fill("需要久站");
  await page.getByRole("checkbox", { name: /照片中的人已成年/ }).check();
  await expectNoOverflow(page);
  await expectTouchTargets(page);
  await expect(page.locator(".button.primary:visible")).toHaveCount(1);
  await make.click();

  await expect(page.getByRole("heading", { level: 1, name: "提示詞已複製" })).toBeFocused();
  await expectNoOverflow(page);
  await expectTouchTargets(page);
  await expect(page.locator(".button.primary:visible")).toHaveCount(1);
  for (const [name, url] of [["Gemini", "https://gemini.google.com/app"], ["ChatGPT", "https://chatgpt.com/"], ["Claude", "https://claude.ai/new"]]) {
    const link = page.getByRole("link", { name: `打開 ${name}` });
    await expect(link).toHaveAttribute("href", url); // 偏好不放進網址
    await expect(link).toHaveAttribute("rel", "noreferrer");
  }
  await page.getByText("看提示詞內容").click();
  const prompt = await page.getByLabel("提示詞內容").inputValue();
  for (const part of ["約會聚餐", "韓系", "需要久站"]) expect(prompt).toContain(part);
  if (browserName === "chromium") {
    expect((await page.evaluate(() => navigator.clipboard.readText())).replaceAll("\r\n", "\n")).toBe(prompt);
  }

  await page.getByRole("button", { name: "修改偏好" }).click();
  await expect(page.getByLabel("韓系")).toBeChecked();
  await page.getByRole("button", { name: "清除本次資料" }).click();
  await page.getByRole("button", { name: "製作我的提示詞" }).click();
  await expect(page.getByLabel("韓系")).not.toBeChecked();
  await expect(make).toBeDisabled();
  expect(sent).toEqual([]);
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
});

test("AT-29 不能自動複製時，直接顯示可選取的提示詞", async ({ page }) => {
  await blockCopy(page);
  await page.goto(DEMO_URL);
  await page.getByRole("button", { name: "製作我的提示詞" }).click();
  await page.getByRole("checkbox", { name: /照片中的人已成年/ }).check();
  await page.getByRole("button", { name: "複製提示詞" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "提示詞準備好了" })).toBeFocused();
  await expect(page.getByLabel("提示詞內容")).toBeVisible();
  await expect(page.getByText("瀏覽器不允許自動複製")).toBeVisible();
});

test("AT-29 區網 http 沒有 Clipboard API 時，仍可用舊方法複製", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
  await page.goto(DEMO_URL);
  await page.getByRole("button", { name: "製作我的提示詞" }).click();
  await page.getByRole("checkbox", { name: /照片中的人已成年/ }).check();
  await page.getByRole("button", { name: "複製提示詞" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "提示詞已複製" })).toBeVisible();
});

test("AT-31 靜態版：放在子路徑、沒有 API，也能完成提示詞、示範報告與隱私說明", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (message) => { if (message.type() === "error") problems.push(message.text()); });
  page.on("response", (response) => { if (response.status() >= 400) problems.push(response.url()); });
  page.on("request", (request) => {
    if (!["GET", "HEAD"].includes(request.method()) || !request.url().startsWith(STATIC_URL)) problems.push(request.url());
  });

  await page.goto(STATIC_URL);
  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute("content", /connect-src 'self'/);
  await page.getByRole("button", { name: "看示範報告" }).click();
  await expect(page.locator(".outfit")).toHaveCount(3);
  await page.getByRole("link", { name: "衣見自己" }).click();

  await page.goto(STATIC_URL);
  await page.getByRole("button", { name: "製作我的提示詞" }).click();
  await page.getByLabel("韓系").check();
  await page.getByRole("checkbox", { name: /照片中的人已成年/ }).check();
  await page.getByRole("button", { name: "複製提示詞" }).click();
  await expect(page.getByRole("link", { name: "打開 Gemini" })).toBeVisible();
  await expect(page.getByLabel("提示詞內容")).toHaveValue(/風格：韓系/);

  await page.goto(STATIC_URL);
  await page.getByRole("link", { name: "了解照片如何使用" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "隱私說明" })).toBeVisible();
  await expect(page.getByText("本站放在 GitHub Pages")).toBeVisible();
  await expectNoOverflow(page);
  await page.getByRole("link", { name: "回到首頁" }).click();
  await expect(page.getByRole("button", { name: "製作我的提示詞" })).toBeVisible();
  expect(problems.filter((text) => !text.includes("favicon.ico"))).toEqual([]);
});

test("AT-12 無法使用剪貼簿時提供可選取文字", async ({ page }) => {
  await blockCopy(page);
  await page.goto(DEMO_URL);
  await page.getByRole("button", { name: "看示範報告" }).click();
  await page.getByRole("button", { name: "複製報告" }).click();
  await expect(page.getByLabel("可複製的文字")).toHaveValue(new RegExp(DEMO_NOTICE));
  await page.getByRole("button", { name: "關閉" }).click();
  await expect(page.getByLabel("可複製的文字")).toBeHidden();
});

test("AT-02／05／06／17 完整 live 流程", async ({ page }) => {
  await openEditor(page);
  await expect(submit(page)).toBeDisabled();
  await choosePhoto(page);
  const size = await page.getByAltText("你選擇的照片預覽").evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight]);
  expect(size).toEqual([1067, 1600]); // 已轉正並縮到 1600px
  await expect(page.locator("#blocked-reason")).toHaveText("請先勾選同意");
  await expect(submit(page)).toBeDisabled();
  await expectNoOverflow(page);
  await expectTouchTargets(page);
  await expect(page.locator(".button.primary:visible")).toHaveCount(1); // 一個畫面一個主要按鈕

  await consent(page).check();
  await choosePhoto(page); // 換照片要重新同意
  await expect(consent(page)).not.toBeChecked();
  await consent(page).check();
  expect(await providerCalls(page)).toBe(0); // 按下送出前沒有傳出照片

  const upload = page.waitForRequest("**/api/analyze");
  await submit(page).click();
  // WebKit 攔截不到含 Blob 的 body，僅在讀得到時檢查大小。
  const sent = (await upload).postDataBuffer();
  if (sent) expect(sent.length).toBeLessThan(4 * 1024 * 1024);

  await expect(page.getByRole("heading", { level: 1, name: "你的穿搭建議" })).toBeFocused();
  await expect(page.getByText("AI 參考建議")).toBeVisible();
  await expect(page.getByText("示範報告｜")).toHaveCount(0);
  await expect(page.locator(".outfit")).toHaveCount(3);
  await expect(page.getByText("估計 NT$500–900（非實際售價）")).toBeVisible();
  expect(await providerCalls(page)).toBe(1);
  await expectNoOverflow(page);

  const stored = await page.evaluate(async () => [localStorage.length, sessionStorage.length, document.cookie, (await indexedDB.databases()).length]);
  expect(stored).toEqual([0, 0, "", 0]);

  // 修改偏好後照片仍在；清除後全部歸零
  await page.getByRole("button", { name: "修改偏好再分析" }).click();
  await expect(page.getByAltText("你選擇的照片預覽")).toBeVisible();
  await page.getByRole("button", { name: "清除本次資料" }).click();
  await page.getByRole("button", { name: "開始穿搭分析" }).click();
  await expect(page.getByAltText("你選擇的照片預覽")).toHaveCount(0);
  await expect(consent(page)).not.toBeChecked();
});

test("AT-03 不支援、損壞與過大的檔案，之後可重新選擇", async ({ page }) => {
  await openEditor(page);
  const cases = [
    { name: "a.heic", mimeType: "image/heic", buffer: Buffer.from("x"), message: "此格式目前不支援" },
    { name: "a.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg/>"), message: "目前支援 JPG、PNG、WebP" },
    { name: "a.gif", mimeType: "image/gif", buffer: Buffer.from("GIF89a"), message: "目前支援 JPG、PNG、WebP" },
    { name: "bad.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not an image"), message: "這張照片無法讀取" },
    { name: "big.jpg", mimeType: "image/jpeg", buffer: Buffer.alloc(10 * 1024 * 1024 + 1), message: "超過 10 MB" },
  ];
  for (const { message, ...file } of cases) {
    await album(page).setInputFiles(file);
    await expect(page.locator("#photo-error")).toContainText(message);
    await expect(submit(page)).toBeDisabled();
  }
  await choosePhoto(page);
  await expect(page.locator("#photo-error")).toBeEmpty();
  await page.getByRole("button", { name: "移除" }).click();
  await expect(page.getByAltText("你選擇的照片預覽")).toHaveCount(0);
});

test("AT-04 偏好：互斥、上限與字數", async ({ page }) => {
  await openEditor(page);
  const styles = page.getByRole("group", { name: /風格/ });
  for (const name of ["簡約", "日系", "韓系"]) await styles.getByLabel(name).check();
  await expect(styles.getByLabel("不指定")).not.toBeChecked();
  await expect(styles.getByLabel("街頭")).toBeDisabled();
  await styles.getByLabel("不指定").check();
  await expect(styles.getByLabel("簡約")).not.toBeChecked();

  await choosePhoto(page);
  await consent(page).check();
  await page.getByLabel("穿著限制或其他需求").fill("字".repeat(201));
  await expect(submit(page)).toBeDisabled();
  await page.getByLabel("穿著限制或其他需求").fill("字".repeat(200));
  await expect(submit(page)).toBeEnabled();
});

test("AT-07 照片不足時只顯示補拍指引", async ({ page }) => {
  await scenario(page, "needs-photo");
  await analyzeOnce(page);
  await expect(page.getByRole("heading", { name: "需要換一張照片" })).toBeVisible();
  await expect(page.getByText("下半身沒有入鏡。")).toBeVisible();
  await expect(page.locator(".outfit")).toHaveCount(0);
  await page.getByRole("button", { name: "換一張照片" }).click();
  await expect(page.getByAltText("你選擇的照片預覽")).toHaveCount(0);
});

test("AT-13 取消後，晚到的舊回應不會蓋掉畫面", async ({ page }) => {
  await scenario(page, "slow");
  await analyzeOnce(page);
  await expect(page.getByRole("heading", { name: "正在整理你的穿搭建議" })).toBeVisible();
  await expect(page.getByText("不保證對方停止處理")).toBeVisible();
  await page.getByRole("button", { name: "取消等待" }).click();
  await expect(page.getByAltText("你選擇的照片預覽")).toBeVisible();
  await page.waitForTimeout(3000);
  await expect(page.getByRole("heading", { level: 1, name: "照片與偏好" })).toBeVisible();
});

test("AT-15／25 AI 失敗與斷線：保留照片、手動重試成功", async ({ page, context }) => {
  await scenario(page, "down");
  await analyzeOnce(page);
  await expect(page.getByRole("heading", { name: "這次沒有完成" })).toBeVisible();
  await expect(page.getByText("這次未產生報告")).toBeVisible();
  expect(await providerCalls(page)).toBe(1); // 沒有自動重試

  await context.setOffline(true);
  await page.getByRole("button", { name: "再試一次" }).click();
  await expect(page.getByText("連不上伺服器")).toBeVisible();
  await context.setOffline(false);
  await scenario(page, "ok");
  await page.getByRole("button", { name: "再試一次" }).click();
  await expect(page.locator(".outfit")).toHaveCount(3);
});

test("AT-26 隱私頁與模式一致，未同意時沒有外部請求", async ({ page }) => {
  const external: string[] = [];
  page.on("request", (request) => { if (!/^(http:\/\/127\.0\.0\.1:310|blob:|data:)/.test(request.url())) external.push(request.url()); });
  await page.goto(`${LIVE_URL}/privacy`);
  await expect(page.getByText("由 測試用假 AI 處理")).toBeVisible();
  await expect(page.getByRole("link", { name: "測試用假 AI 隱私政策" })).toHaveAttribute("href", "https://example.com/privacy");
  await expectNoOverflow(page);
  await openEditor(page);
  await choosePhoto(page);
  expect(external).toEqual([]);
});

test("AT-20 只用鍵盤可走完流程，放大文字不溢出", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "Safari 預設 Tab 不會停在按鈕與連結");
  await page.goto(LIVE_URL);
  const start = page.getByRole("button", { name: "開始穿搭分析" });
  for (let i = 0; i < 6 && !(await start.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press("Tab");
  await expect(start).toBeFocused();
  expect(await start.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("solid");
  await page.keyboard.press("Enter");
  await choosePhoto(page);
  await consent(page).focus();
  await page.keyboard.press("Space");
  await submit(page).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".outfit")).toHaveCount(3);
  await page.addStyleTag({ content: "html { font-size: 200% } body { font-size: 24px }" });
  await expectNoOverflow(page);
});

test("design.md 斷點、橫拿與減少動態", async ({ page, isMobile }) => {
  test.skip(isMobile, "自行切換尺寸，只需在桌面設定跑一次");
  for (const width of [320, 640, 1024, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`${LIVE_URL}/privacy`);
    await expectNoOverflow(page);
    await openEditor(page);
    await expectNoOverflow(page);
    await choosePhoto(page);
    await expectNoOverflow(page);
    await page.goto(DEMO_URL);
    await expectNoOverflow(page);
    await page.getByRole("button", { name: "製作我的提示詞" }).click();
    await expectNoOverflow(page);
    await page.getByRole("checkbox", { name: /照片中的人已成年/ }).check();
    await page.getByRole("button", { name: "複製提示詞" }).click();
    await expect(page.locator(".steps")).toBeVisible();
    await expectNoOverflow(page);
    await page.goto(LIVE_URL);
    await expectNoOverflow(page);
    await page.getByRole("button", { name: "看示範報告" }).click();
    await expect(page.locator(".outfit")).toHaveCount(3);
    await expectNoOverflow(page);
  }

  await page.setViewportSize({ width: 740, height: 360 }); // 手機橫拿
  for (const bar of [".action-bar", ".report-bar"]) await expect(page.locator(bar)).toHaveCSS("position", "static");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await scenario(page, "slow");
  await analyzeOnce(page);
  await expect(page.getByRole("status")).toContainText("依照片品質與偏好產生搭配");
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

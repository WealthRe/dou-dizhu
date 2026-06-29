import { expect, test, type Page } from "@playwright/test";

const landscapeSizes = [
  { width: 667, height: 375 },
  { width: 740, height: 390 },
  { width: 844, height: 390 },
  { width: 932, height: 430 }
];

for (const viewport of landscapeSizes) {
  test(`mobile landscape ${viewport.width}x${viewport.height} starts without hand overflow`, async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await openGame(page, viewport);
    await expect(page.getByRole("button", { name: "叫地主" })).toBeVisible();
    await expect(page.locator(".hand-scroll .card")).toHaveCount(17);

    const metrics = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll<HTMLElement>(".hand-scroll .card"));
      const hand = document.querySelector<HTMLElement>(".hand-scroll")?.getBoundingClientRect();
      const action = document.querySelector<HTMLElement>(".action-bar")?.getBoundingClientRect();
      const first = cards[0]?.getBoundingClientRect();
      const last = cards.at(-1)?.getBoundingClientRect();
      return {
        viewportWidth: window.innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        bodyWidth: document.body.scrollWidth,
        handLeft: hand?.left ?? 0,
        handRight: hand?.right ?? 0,
        actionLeft: action?.left ?? window.innerWidth,
        firstLeft: first?.left ?? 0,
        lastRight: last?.right ?? 0,
        spreadWidth: last && first ? last.right - first.left : 0,
        handWidth: hand ? hand.right - hand.left : 0
      };
    });

    expect(metrics.documentWidth).toBeLessThanOrEqual(metrics.viewportWidth + 1);
    expect(metrics.bodyWidth).toBeLessThanOrEqual(metrics.viewportWidth + 1);
    expect(metrics.firstLeft).toBeGreaterThanOrEqual(metrics.handLeft - 1);
    expect(metrics.lastRight).toBeLessThanOrEqual(metrics.handRight + 1);
    expect(metrics.lastRight).toBeLessThanOrEqual(metrics.actionLeft - 4);
    expect(metrics.spreadWidth).toBeGreaterThan(metrics.handWidth * 0.72);
    expect(errors).toEqual([]);
  });
}

test("bidding negative action gives immediate feedback", async ({ page }) => {
  await openGame(page, { width: 740, height: 390 });
  await page.getByRole("button", { name: "不叫" }).click();
  await expect(page.getByText("你不叫，等待其他玩家")).toBeVisible();
  await expect(page.getByRole("button", { name: "等待" })).toBeVisible({ timeout: 500 });
});

test("assisted mobile game reaches settlement", async ({ page }) => {
  test.setTimeout(130_000);
  await openGame(page, { width: 740, height: 390 });
  await page.getByRole("button", { name: "叫地主" }).click();
  await page.getByRole("button", { name: "不加倍" }).waitFor({ timeout: 10_000 });
  await page.getByRole("button", { name: "不加倍" }).click();

  const deadline = Date.now() + 120_000;
  while (Date.now() < deadline) {
    const state = await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>("button"));
      const byText = (text: string) => buttons.find((button) => button.textContent?.trim() === text);
      return {
        result: Boolean(document.querySelector(".result-sheet")),
        hint: !byText("提示")?.disabled,
        play: !byText("出牌")?.disabled,
        pass: !byText("不要")?.disabled
      };
    });
    if (state.result) break;
    if (state.hint) {
      await clickEnabledButton(page, "提示");
      await page.waitForTimeout(120);
      if (await clickEnabledButton(page, "出牌")) continue;
      else if (state.pass) await clickEnabledButton(page, "不要");
      else await page.waitForTimeout(260);
    } else if (state.pass) {
      await clickEnabledButton(page, "不要");
    } else {
      await page.waitForTimeout(260);
    }
  }

  await expect(page.locator(".result-sheet")).toBeVisible();
  await expect(page.locator(".result-sheet")).toContainText(/本局(胜利|失败)/);
});

test("portrait is not blocked by rotate prompt", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 740 }, isMobile: true });
  await page.goto("./");
  await expect(page.getByText("请横屏")).toHaveCount(0);
  await expect(page.getByLabel("账号")).toBeVisible();
});

async function openGame(page: Page, viewport: { width: number; height: number }) {
  await page.setViewportSize(viewport);
  await page.goto("./");
  await page.getByLabel("账号").fill("player1");
  await page.getByLabel("密码").fill("playerpass");
  await page.getByRole("button", { name: "登录" }).click();
  await expect(page.getByRole("button", { name: "开始游戏" })).toBeVisible();
  await page.getByRole("button", { name: "开始游戏" }).click();
}

async function clickEnabledButton(page: Page, text: string): Promise<boolean> {
  return page.evaluate((label) => {
    const button = Array.from(document.querySelectorAll<HTMLButtonElement>("button")).find((item) => item.textContent?.trim() === label);
    if (!button || button.disabled) return false;
    button.click();
    return true;
  }, text);
}

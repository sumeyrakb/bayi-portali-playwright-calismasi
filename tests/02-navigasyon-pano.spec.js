import { test, expect } from "@playwright/test";
import { login } from "./helpers.js";

test.describe("02 - Navigasyon ve Pano", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test("TC-NAV-001 Kenar menü bağlantıları", async ({ page }) => {
    const menu = page.getByRole("navigation", { name: "Ana menü" });

    const menuItems = [
      { label: "Ana Sayfa", urlPattern: /\/dashboard/ },
      { label: "Ürünler", urlPattern: /\/products/ },
      { label: "Siparişlerim", urlPattern: /\/orders/ },
      { label: "Faturalar", urlPattern: /\/invoices/ },
    ];

    for (const item of menuItems) {
      const link = menu.getByRole("link", { name: item.label });
      await link.click();
      await expect(page).toHaveURL(item.urlPattern);
      await expect(link).toHaveAttribute("aria-current", "page");
    }
  });

  test("TC-NAV-002 Logo ile ana sayfaya dönüş", async ({ page }) => {
    await page.goto("/orders");
    await page.locator("#nav-brand").click();

    await expect(page).toHaveURL(/\/dashboard/);
  });

  test("TC-NAV-003 Pano karşılama alanı", async ({ page }) => {
    await expect(
      page.getByRole("heading", { name: "Hoş geldiniz, Deniz Yılmaz" }),
    ).toBeVisible();
    await expect(page.locator("main")).toContainText(
      "Yıldız Market (BAY-1001)",
    );
    await expect(page.locator("main")).toContainText(
      "Marmara A (İstanbul Avrupa)",
    );
  });

  test("TC-NAV-004 Panodaki 'Sipariş Ver' butonu", async ({ page }) => {
    await page.getByRole("link", { name: "Sipariş Ver" }).click();

    await expect(page).toHaveURL(/\/products/);
  });

  test("TC-NAV-005 Kredi durumu kartı", async ({ page }) => {
    const card = page.getByRole("region", { name: "Kredi durumu" });

    await expect(card).toContainText(/Kullanılabilir kredi/i);
    await expect(card).toContainText(/Kredi limiti/i);
    await expect(card).toContainText("150.000,00 ₺");
    await expect(
      card.getByRole("progressbar", { name: "Kredi kullanımı" }),
    ).toBeVisible();
  });

  test("TC-NAV-006 Son siparişler tablosu", async ({ page }) => {
    const recent = page.getByRole("region", { name: "Son siparişler" });
    const orderLinks = recent.getByRole("link", { name: /^SIP-2026-/ });

    await expect(orderLinks).toHaveCount(5);
    await orderLinks.first().click();

    await expect(page).toHaveURL(/\/orders\/SIP-2026-/);
  });
});

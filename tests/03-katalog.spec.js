import { test, expect } from "@playwright/test";
import { login } from "./helpers.js";

test.describe("03 - Katalog", () => {
  // Her testten önce giriş yapıp doğrudan Ürünler sayfasını açıyoruz
  test.beforeEach(async ({ page }) => {
    await login(page);
    await page.goto("/products");
  });

  test("TC-KAT-001 Ürün listesinin yüklenmesi", async ({ page }) => {
    await expect(
      page.getByText("35 ürün · Fiyatlar kasa bazında, KDV hariçtir."),
    ).toBeVisible();
    await expect(page.locator("article.product-card")).toHaveCount(12);
    await expect(
      page.getByText("35 kayıttan 1–12 arası gösteriliyor"),
    ).toBeVisible();
  });

  test("TC-KAT-002 Ürün adı ile arama", async ({ page }) => {
    const searchBox = page.getByRole("searchbox", { name: "Ara" });
    await searchBox.fill("kola");
    await searchBox.press("Enter");

    await expect(page.locator("article.product-card")).toHaveCount(6);

    // 6 ürünün adını liste olarak alıp hepsinde "kola" geçtiğini kontrol ediyoruz
    const names = await page.locator(".product-name").allTextContents();
    for (const name of names) {
      expect(name).toMatch(/kola/i);
    }
  });

  test("TC-KAT-003 Sonuçsuz arama", async ({ page }) => {
    const searchBox = page.getByRole("searchbox", { name: "Ara" });
    await searchBox.fill("xyzbulunmaz");
    await searchBox.press("Enter");

    await expect(
      page.getByText("Aramanızla eşleşen ürün bulunamadı."),
    ).toBeVisible();
    await expect(page.locator("article.product-card")).toHaveCount(0);
  });

  test("TC-KAT-004 Kategori filtresi (açılır liste)", async ({ page }) => {
    await page.getByLabel("Kategori").selectOption({ label: "Su" });

    await expect(page).toHaveURL(/category=su/);
    await expect(page.locator("article.product-card")).toHaveCount(4);
    await expect(page.locator(".product-chip")).toHaveText([
      "Su",
      "Su",
      "Su",
      "Su",
    ]);
  });

  test("TC-KAT-005 'Yalnızca stoktakiler' filtresi (onay kutusu)", async ({
    page,
  }) => {
    await page.getByLabel("Yalnızca stoktakiler").check();

    await expect(page.getByText("32 ürün")).toBeVisible();
    await expect(page.getByText("Tükendi")).toHaveCount(0);
  });

  test("TC-KAT-006 Sıralama: fiyata göre artan", async ({ page }) => {
    await page
      .getByLabel("Sıralama")
      .selectOption({ label: "Fiyata göre (artan)" });

    await expect(page.locator(".product-name").first()).toHaveText(
      "Yamaçsu Doğal Kaynak Suyu 1,5 L PET",
    );
    await expect(page.locator(".product-price").first()).toHaveText("66,00 ₺");

    // Ekrandaki fiyat yazılarını sayıya çevirip küçükten büyüğe sıralı mı bakıyoruz
    const priceTexts = await page.locator(".product-price").allTextContents();
    const prices = priceTexts.map((text) =>
      Number(
        text
          .replace(/\./g, "")
          .replace(",", ".")
          .replace(/[^\d.]/g, ""),
      ),
    );

    for (let i = 1; i < prices.length; i++) {
      expect(prices[i]).toBeGreaterThanOrEqual(prices[i - 1]);
    }
  });

  test("TC-KAT-007 Sayfalama", async ({ page }) => {
    await page.getByRole("link", { name: "2", exact: true }).click();
    await expect(page).toHaveURL(/page=2/);
    await expect(page.locator("article.product-card")).toHaveCount(12);

    await page.getByRole("link", { name: "Sonraki" }).click();
    await expect(page).toHaveURL(/page=3/);
    await expect(page.locator("article.product-card")).toHaveCount(11);
  });

  test("TC-KAT-008 Adet seçici (+ / -)", async ({ page }) => {
    const sku = "CYD-MNG-500P";
    const searchBox = page.getByRole("searchbox", { name: "Ara" });
    await searchBox.fill(sku);
    await searchBox.press("Enter");
    await expect(page.locator("article.product-card")).toHaveCount(1);

    const qtyInput = page.locator(`#product-qty-${sku}`);
    const incBtn = page.locator(`#product-inc-${sku}`);
    const decBtn = page.locator(`#product-dec-${sku}`);

    await expect(qtyInput).toHaveValue("1");
    await expect(decBtn).toBeDisabled();

    await incBtn.click();
    await expect(qtyInput).toHaveValue("2");

    await incBtn.click();
    await expect(qtyInput).toHaveValue("3");
    await expect(decBtn).toBeEnabled();

    await decBtn.click();
    await expect(qtyInput).toHaveValue("2");
  });

  test("TC-KAT-009 Tükenen üründe butonların pasif olması", async ({
    page,
  }) => {
    const searchBox = page.getByRole("searchbox", { name: "Ara" });
    await searchBox.fill("FRH-GAZ-1000P");
    await searchBox.press("Enter");

    await expect(page.locator("#product-stock-FRH-GAZ-1000P")).toHaveText(
      "Tükendi",
    );
    await expect(page.locator("#product-qty-FRH-GAZ-1000P")).toBeDisabled();
    await expect(page.locator("#product-dec-FRH-GAZ-1000P")).toBeDisabled();
    await expect(page.locator("#product-inc-FRH-GAZ-1000P")).toBeDisabled();
    await expect(page.locator("#add-to-cart-FRH-GAZ-1000P")).toBeDisabled();
  });
});

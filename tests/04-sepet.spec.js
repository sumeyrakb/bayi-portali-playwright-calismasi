import { test, expect } from "@playwright/test";
import { login, clearCart, addProductToCart, stepShot } from "./helpers.js";

const FOLDER = "04-sepet";

test.describe("04 - Sepet", () => {
  // Her test temiz başlasın diye önce giriş yapıp sepeti boşaltıyoruz
  test.beforeEach(async ({ page }) => {
    await login(page);
    await clearCart(page);
  });

  test("TC-SEP-001 Katalogdan sepete ürün ekleme", async ({
    page,
  }, testInfo) => {
    const sku = "CYD-MNG-500P";
    const badge = page.locator("#nav-cart").getByLabel("Sepetteki ürün sayısı");
    const initialCount = Number(await badge.textContent());

    // 1. Ürünler'de CYD-MNG-500P kartını bul
    await page.goto("/products");
    const searchBox = page.getByRole("searchbox", { name: "Ara" });
    await searchBox.fill(sku);
    await searchBox.press("Enter");
    await expect(page.locator(`#add-to-cart-${sku}`)).toBeVisible();
    await stepShot(page, testInfo, FOLDER, "TC-SEP-001_01_urun_karti_bulundu");

    // 2. '+' ile adedi 3 yap
    await page.locator(`#product-inc-${sku}`).click();
    await page.locator(`#product-inc-${sku}`).click();
    await expect(page.locator(`#product-qty-${sku}`)).toHaveValue("3");
    await stepShot(page, testInfo, FOLDER, "TC-SEP-001_02_adet_3_yapildi");

    // 3. 'Sepete Ekle' butonuna tıkla ve beklenenleri doğrula
    await page.locator(`#add-to-cart-${sku}`).click();
    await expect(page.getByRole("status")).toContainText(
      "Ürün sepete eklendi.",
    );
    await expect(page.locator(`#product-in-cart-${sku}`)).toHaveText(
      "Sepette: 3 kasa",
    );
    await expect(page.locator(`#add-to-cart-${sku}`)).toContainText("Sepette");
    await expect(page.locator(`#add-to-cart-${sku}`)).toBeDisabled();
    await expect(badge).toHaveText(String(initialCount + 1));
    await stepShot(page, testInfo, FOLDER, "TC-SEP-001_03_sepete_eklendi");
  });

  test("TC-SEP-002 Sepette adet güncelleme", async ({ page }, testInfo) => {
    // Ön koşul: sepette CYD-LIM-330K × 8
    await addProductToCart(page, "CYD-LIM-330K", 8);

    // 1. Sepet sayfasını aç
    await page.goto("/cart");
    await expect(page.locator("#cart-qty-CYD-LIM-330K")).toHaveValue("8");
    await stepShot(page, testInfo, FOLDER, "TC-SEP-002_01_sepet_acildi");

    // 2. Adedi 12 yap
    await page.locator("#cart-qty-CYD-LIM-330K").fill("12");
    await stepShot(page, testInfo, FOLDER, "TC-SEP-002_02_adet_12_girildi");

    // 3. 'Güncelle'ye tıkla
    await page.locator("#cart-update-CYD-LIM-330K").click();
    await expect(page.locator("main")).toContainText("4.896,00 ₺");
    await stepShot(page, testInfo, FOLDER, "TC-SEP-002_03_guncellendi_4896");
  });

  test("TC-SEP-003 Sepette adedi 0 yapma", async ({ page }, testInfo) => {
    // Ön koşul: sepette CYD-LIM-330K
    await addProductToCart(page, "CYD-LIM-330K", 8);
    await page.goto("/cart");
    await stepShot(page, testInfo, FOLDER, "TC-SEP-003_01_sepet_acildi");

    // 1. Adedi 0 yap
    await page.locator("#cart-qty-CYD-LIM-330K").fill("0");
    await stepShot(page, testInfo, FOLDER, "TC-SEP-003_02_adet_0_girildi");

    // 2. 'Güncelle'ye tıkla ve hata mesajını doğrula
    await page.locator("#cart-update-CYD-LIM-330K").click();
    await expect(page.locator("#cart-qty-error-CYD-LIM-330K")).toHaveText(
      "Kasa adedi en az 1 olmalıdır.",
    );
    await expect(page.locator("#cart-qty-CYD-LIM-330K")).toBeVisible();
    await stepShot(page, testInfo, FOLDER, "TC-SEP-003_03_sifir_adet_hatasi");
  });

  test("TC-SEP-004 Sepetten ürün çıkarma", async ({ page }, testInfo) => {
    // Ön koşul: sepette CYD-LIM-330K ve CYD-MNG-500P
    await addProductToCart(page, "CYD-LIM-330K", 8);
    await addProductToCart(page, "CYD-MNG-500P", 3);
    await page.goto("/cart");
    await stepShot(page, testInfo, FOLDER, "TC-SEP-004_01_cikarmadan_once");

    // 1. CYD-MNG-500P satırındaki çıkar butonuna tıkla
    await page.locator("#cart-remove-CYD-MNG-500P").click();
    await expect(page.locator("#flash-success")).toContainText(
      "Çaydaş Mango Ananas Soğuk Çay 500 ml PET sepetten çıkarıldı.",
    );
    await expect(page.locator("#cart-qty-CYD-MNG-500P")).toHaveCount(0);
    await expect(page.locator("#cart-qty-CYD-LIM-330K")).toBeVisible();
    await stepShot(page, testInfo, FOLDER, "TC-SEP-004_02_urun_cikarildi");
  });

  test("TC-SEP-005 Sepeti boşaltma", async ({ page }, testInfo) => {
    // Ön koşul: sepet dolu
    await addProductToCart(page, "CYD-LIM-330K", 8);
    await page.goto("/cart");
    await stepShot(page, testInfo, FOLDER, "TC-SEP-005_01_bosaltmadan_once");

    // 1. 'Sepeti Boşalt' butonuna tıkla
    await page.getByRole("button", { name: "Sepeti Boşalt" }).click();
    await expect(page.locator("#flash-success")).toHaveText(
      "Sepetiniz boşaltıldı.",
    );
    await expect(page.getByText("Sepetiniz boş.")).toBeVisible();
    await expect(
      page.locator("#nav-cart").getByLabel("Sepetteki ürün sayısı"),
    ).toHaveText("0");
    await stepShot(page, testInfo, FOLDER, "TC-SEP-005_02_sepet_bosaltildi");
  });

  test("TC-SEP-006 Geçersiz kupon kodu", async ({ page }, testInfo) => {
    // Ön koşul: sepet dolu (CYD-LIM-330K × 8 -> Net 3.264,00 ₺, Genel toplam 3.916,80 ₺)
    await addProductToCart(page, "CYD-LIM-330K", 8);
    await page.goto("/cart");
    await expect(page.locator("main")).toContainText("3.264,00 ₺");
    await stepShot(page, testInfo, FOLDER, "TC-SEP-006_01_sepet_acildi");

    // 1. Kupon kodu gir
    await page.getByLabel("Kupon kodu").fill("GECERSIZ99");
    await stepShot(page, testInfo, FOLDER, "TC-SEP-006_02_kupon_yazildi");

    // 2. 'Uygula'ya tıkla ve tutarların değişmediğini doğrula
    await page.locator("#coupon-apply").click();
    await expect(page.locator("#coupon-code-error")).toHaveText(
      "Geçersiz kupon kodu.",
    );
    await expect(page.locator("main")).toContainText("3.264,00 ₺");
    await expect(page.locator("main")).toContainText("3.916,80 ₺");
    await stepShot(
      page,
      testInfo,
      FOLDER,
      "TC-SEP-006_03_gecersiz_kupon_hatasi",
    );
  });

  test("TC-SEP-007 Minimum sipariş tutarı", async ({ page }, testInfo) => {
    // Ön koşul: sepette yalnızca CYD-KRM-330K × 1
    await addProductToCart(page, "CYD-KRM-330K", 1);

    // 1. Sepet sayfasını aç (1 kasa -> 408,00 ₺, eksik: 2.092,00 ₺)
    await page.goto("/cart");
    await expect(page.locator("#cart-checkout")).toBeDisabled();
    await expect(page.locator("#cart-checkout-blocker")).toContainText(
      "Minimum sipariş tutarı 2.500,00 ₺",
    );
    await expect(page.locator("#cart-checkout-blocker")).toContainText(
      "Eksik tutar: 2.092,00 ₺",
    );
    await stepShot(page, testInfo, FOLDER, "TC-SEP-007_01_1_kasa_eksik_2092");

    // 2. Adedi 6 yapıp güncelle (6 kasa -> 2.448,00 ₺, eksik: 52,00 ₺)
    await page.locator("#cart-qty-CYD-KRM-330K").fill("6");
    await page.locator("#cart-update-CYD-KRM-330K").click();
    await expect(page.locator("#cart-checkout")).toBeDisabled();
    await expect(page.locator("#cart-checkout-blocker")).toContainText(
      "Eksik tutar: 52,00 ₺",
    );
    await stepShot(page, testInfo, FOLDER, "TC-SEP-007_02_6_kasa_eksik_52");

    // 3. Adedi 7 yapıp güncelle (7 kasa -> 2.856,00 ₺, limit aşıldı)
    await page.locator("#cart-qty-CYD-KRM-330K").fill("7");
    await page.locator("#cart-update-CYD-KRM-330K").click();
    await expect(page.locator("#cart-checkout-blocker")).toHaveCount(0);
    await expect(page.locator("#cart-checkout")).toBeEnabled();
    await expect(page.locator("main")).toContainText("2.856,00 ₺");
    await stepShot(
      page,
      testInfo,
      FOLDER,
      "TC-SEP-007_03_7_kasa_minimum_tamam",
    );
  });
});

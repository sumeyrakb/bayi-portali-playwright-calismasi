import { test, expect } from "@playwright/test";
import { login, clearCart, addProductToCart, stepShot } from "./helpers.js";

const FOLDER = "09-hesaplamalar";

// Sayıyı ekrandaki gibi Türkçe para formatına çevirir (ör. 3264 -> "3.264,00 ₺")
function formatTL(amount) {
  return `${amount.toLocaleString("tr-TR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ₺`;
}

test.describe("09 - Hesaplamalar", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
    await clearCart(page);
  });

  test("TC-HES-001 Satır tutarı = kasa fiyatı × kasa adedi", async ({
    page,
  }, testInfo) => {
    const sku = "CYD-LIM-330K";
    const unitPrice = 408;
    const qty = 8;

    await addProductToCart(page, sku, qty);
    await page.goto("/cart");

    // Ekrandaki adet kutusunun içindeki sayıyı gerçek olarak oku
    const actualQty = Number(
      await page.locator(`#cart-qty-${sku}`).inputValue(),
    );
    expect(actualQty).toBe(qty);

    const expectedLineTotal = unitPrice * actualQty; // 408 × 8 = 3.264,00 ₺
    const main = page.locator("main");
    await expect(main).toContainText(formatTL(unitPrice));
    await expect(main).toContainText(formatTL(expectedLineTotal));
    await expect(main).toContainText("3.264,00 ₺");
    await stepShot(page, testInfo, FOLDER, "TC-HES-001_01_satir_tutari_3264");
  });

  test("TC-HES-002 KDV (%20) ve genel toplam", async ({ page }, testInfo) => {
    const netAmount = 408 * 8; // 3.264,00 ₺
    const vatAmount = netAmount * 0.2; // 652,80 ₺
    const grandTotal = netAmount + vatAmount; // 3.916,80 ₺

    await addProductToCart(page, "CYD-LIM-330K", 8);
    await page.goto("/cart");

    const main = page.locator("main");
    await expect(main).toContainText(formatTL(netAmount));
    await expect(main).toContainText(formatTL(vatAmount));
    await expect(main).toContainText(formatTL(grandTotal));
    await expect(main).toContainText("652,80 ₺");
    await expect(main).toContainText("3.916,80 ₺");
    await stepShot(page, testInfo, FOLDER, "TC-HES-002_01_kdv_ve_genel_toplam");
  });

  test("TC-HES-003 Kademeli indirim: 49 ve 50 kasa", async ({
    page,
  }, testInfo) => {
    const sku = "FRH-KOLA-330K";
    const unitPrice = 432;

    // 1. Ön koşul: sepette yalnızca FRH-KOLA-330K × 49 (indirim henüz yok)
    await addProductToCart(page, sku, 49);
    await page.goto("/cart");

    const main = page.locator("main");
    const subtotal49 = unitPrice * 49; // 21.168,00 ₺
    await expect(main).toContainText(formatTL(subtotal49));
    await expect(main).toContainText("0,00 ₺");
    await expect(page.locator("#summary-tier-hint")).toContainText(
      "1 kasa daha ekleyin, %5 kademeli indirim kazanın.",
    );
    await stepShot(page, testInfo, FOLDER, "TC-HES-003_01_49_kasa_indirimsiz");

    // 2. Adedi 50 yapıp güncelle (%5 kademeli indirim devreye girer)
    await page.locator(`#cart-qty-${sku}`).fill("50");
    await page.locator(`#cart-update-${sku}`).click();

    const subtotal50 = unitPrice * 50; // 21.600,00 ₺
    const discount50 = subtotal50 * 0.05; // 1.080,00 ₺
    const net50 = subtotal50 - discount50; // 20.520,00 ₺
    const vat50 = net50 * 0.2; // 4.104,00 ₺
    const total50 = net50 + vat50; // 24.624,00 ₺

    await expect(main).toContainText("Kademeli indirim (%5)");
    await expect(main).toContainText(`-${formatTL(discount50)}`);
    await expect(main).toContainText(formatTL(net50));
    await expect(main).toContainText(formatTL(vat50));
    await expect(main).toContainText(formatTL(total50));
    await stepShot(
      page,
      testInfo,
      FOLDER,
      "TC-HES-003_02_50_kasa_yuzde5_indirim",
    );
  });
});

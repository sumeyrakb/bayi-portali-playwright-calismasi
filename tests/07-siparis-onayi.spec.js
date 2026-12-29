import { test, expect } from "@playwright/test";
import { login, clearCart, addProductToCart, stepShot } from "./helpers.js";

const FOLDER = "07-siparis-onayi";

// İlk 6 testte aynı ön koşulu (CYD-LIM-330K × 8 ile /checkout ekranını açmayı) tek yerde topluyoruz
async function openCheckoutWithSampleCart(page) {
  await addProductToCart(page, "CYD-LIM-330K", 8);
  await page.goto("/cart");
  await page.locator("#cart-checkout").click();
  await expect(page).toHaveURL(/\/checkout$/);
}

test.describe("07 - Sipariş Onayı", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
    await clearCart(page);
  });

  test("TC-CHK-001 Sepetten sipariş onay sayfasına geçiş", async ({
    page,
  }, testInfo) => {
    await addProductToCart(page, "CYD-LIM-330K", 8);
    await page.goto("/cart");
    await stepShot(page, testInfo, FOLDER, "TC-CHK-001_01_sepet_hazir");

    await page.locator("#cart-checkout").click();

    await expect(page).toHaveURL(/\/checkout$/);
    await expect(
      page.getByRole("heading", { name: "Sipariş Onayı", level: 1 }),
    ).toBeVisible();

    const main = page.locator("main");
    await expect(main).toContainText(/Teslimat adresi/i);
    await expect(main).toContainText(/Teslimat tarihi/i);
    await expect(main).toContainText(/Sipariş notu/i);
    await expect(main).toContainText("3.264,00 ₺");
    await expect(main).toContainText("652,80 ₺");
    await expect(main).toContainText("3.916,80 ₺");

    // Kredi limitinin altındaki sepetlerde onay uyarısı görünmemeli
    await expect(page.locator("#credit-approval-warning")).toHaveCount(0);
    await stepShot(
      page,
      testInfo,
      FOLDER,
      "TC-CHK-001_02_siparis_onay_sayfasi",
    );
  });

  test("TC-CHK-002 Teslimat adresi seçimi (radyo)", async ({
    page,
  }, testInfo) => {
    await openCheckoutWithSampleCart(page);

    const addressRadios = page.locator('input[id^="address-option-"]');
    const centerAddress = page.locator("#address-option-ADR-1001-1");
    const depotAddress = page.locator("#address-option-ADR-1001-2");

    await expect(addressRadios).toHaveCount(2);
    await expect(page.locator("main")).toContainText("Merkez Mağaza");
    await expect(page.locator("main")).toContainText("Depo");
    await expect(centerAddress).toBeChecked();
    await stepShot(page, testInfo, FOLDER, "TC-CHK-002_01_merkez_secili");

    // Radyo görsel olarak gizli olduğu için doğrudan etiketine (label) tıklıyoruz
    await page.locator('label[for="address-option-ADR-1001-2"]').click();
    await expect(depotAddress).toBeChecked();
    await expect(centerAddress).not.toBeChecked();
    await stepShot(page, testInfo, FOLDER, "TC-CHK-002_02_depo_secildi");
  });

  test("TC-CHK-003 Teslimat tarihi seçenekleri", async ({ page }, testInfo) => {
    await openCheckoutWithSampleCart(page);

    const dates = page.locator("input[name=delivery_date]");
    const dateLabels = page.locator('label[for^="delivery-date-"]');

    await expect(dates).toHaveCount(5);
    await expect(dateLabels).toHaveCount(5);

    const labelCount = await dateLabels.count();
    for (let i = 0; i < labelCount; i++) {
      await expect(dateLabels.nth(i)).toContainText(/Pazartesi|Çarşamba|Cuma/);
    }
    await stepShot(page, testInfo, FOLDER, "TC-CHK-003_01_teslimat_tarihleri");
  });

  test("TC-CHK-004 Teslimat tarihi seçmeden gönderim", async ({
    page,
  }, testInfo) => {
    await openCheckoutWithSampleCart(page);

    await page
      .getByLabel("Satış ve teslimat koşullarını okudum, kabul ediyorum.")
      .check();
    await stepShot(
      page,
      testInfo,
      FOLDER,
      "TC-CHK-004_01_tarih_yok_kosul_secili",
    );

    await page.getByRole("button", { name: "Siparişi Onayla" }).click();

    await expect(page).toHaveURL(/\/checkout$/);
    await expect(page.locator("#delivery-date-error")).toHaveText(
      "Lütfen bir teslimat tarihi seçin.",
    );
    await stepShot(page, testInfo, FOLDER, "TC-CHK-004_02_tarih_hatasi");
  });

  test("TC-CHK-005 Koşullar kabul edilmeden gönderim", async ({
    page,
  }, testInfo) => {
    await openCheckoutWithSampleCart(page);

    // İlk tarih etiketine tıklayıp, bağlı olduğu gerçek input kutusunu id üzerinden takip ediyoruz
    const firstDateLabel = page.locator('label[for^="delivery-date-"]').first();
    const firstDateId = await firstDateLabel.getAttribute("for");
    const firstDateInput = page.locator(`#${firstDateId}`);

    await firstDateLabel.click();
    await expect(firstDateInput).toBeChecked();
    await stepShot(page, testInfo, FOLDER, "TC-CHK-005_01_tarih_secildi");

    await page.getByRole("button", { name: "Siparişi Onayla" }).click();

    await expect(page).toHaveURL(/\/checkout$/);
    await expect(page.locator("#accept-terms-error")).toHaveText(
      "Devam etmek için satış ve teslimat koşullarını kabul etmelisiniz.",
    );
    // Sayfa hata verip yeniden çizildiğinde seçilen tarihin hâlâ seçili kaldığını doğrula
    await expect(firstDateInput).toBeChecked();
    await stepShot(page, testInfo, FOLDER, "TC-CHK-005_02_kosul_hatasi");
  });

  test("TC-CHK-006 Sipariş notu karakter sayacı", async ({
    page,
  }, testInfo) => {
    await openCheckoutWithSampleCart(page);

    const counter = page.getByText(/Kalan karakter:/);
    await expect(counter).toHaveText("Kalan karakter: 250");
    await stepShot(page, testInfo, FOLDER, "TC-CHK-006_01_not_bos_250");

    await page.locator("#order-note").fill("Merhaba123");
    await expect(counter).toHaveText("Kalan karakter: 240");
    await stepShot(page, testInfo, FOLDER, "TC-CHK-006_02_not_10_karakter_240");
  });

  test("TC-CHK-007 Kredi limiti aşım uyarısı", async ({ page }, testInfo) => {
    await page.goto("/orders/SIP-2026-000018");
    await stepShot(
      page,
      testInfo,
      FOLDER,
      "TC-CHK-007_01_siparis_000018_detay",
    );

    await page.locator("#order-reorder").click();
    await expect(page).toHaveURL(/\/cart$/);
    await stepShot(
      page,
      testInfo,
      FOLDER,
      "TC-CHK-007_02_tekrar_siparis_sepet",
    );

    await page.locator("#cart-checkout").click();
    await expect(page).toHaveURL(/\/checkout$/);
    await expect(page.locator("#credit-approval-warning")).toContainText(
      "Sipariş tutarı kullanılabilir kredinizi aşıyor. Siparişiniz bayi yöneticisinin onayına gönderilecek.",
    );
    await stepShot(page, testInfo, FOLDER, "TC-CHK-007_03_kredi_asim_uyarisi");
  });
});

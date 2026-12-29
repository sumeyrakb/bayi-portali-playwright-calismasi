import { test, expect } from "@playwright/test";
import { login, stepShot } from "./helpers.js";

const FOLDER = "06-faturalar";

test.describe("06 - Faturalar", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test("TC-FTR-001 Fatura listesi ve özet kartları", async ({
    page,
  }, testInfo) => {
    await page.goto("/invoices");

    await expect(
      page.getByText("Faturalar teslimattan sonra kesilir, vade 30 gündür."),
    ).toBeVisible();

    const main = page.locator("main");
    await expect(main).toContainText(/Ödenmemiş toplam/i);
    await expect(main).toContainText("48.499,20 ₺");
    await expect(main).toContainText(/2 fatura/i);

    await expect(main).toContainText(/Vadesi geçmiş/i);
    await expect(main).toContainText("0,00 ₺");
    await expect(main).toContainText(/0 fatura/i);

    await expect(main).toContainText(/Ödenmiş toplam/i);
    await expect(main).toContainText("29.284,80 ₺");
    await expect(main).toContainText(/3 fatura/i);

    await expect(main).toContainText(/Sonraki vade/i);
    await expect(main).toContainText("FTR-2026-000007");

    await expect(page.locator("[id^=invoice-link-]")).toHaveCount(5);
    await stepShot(page, testInfo, FOLDER, "TC-FTR-001_01_fatura_listesi");
  });

  test("TC-FTR-002 Durum filtresi (radyo butonlar)", async ({
    page,
  }, testInfo) => {
    await page.goto("/invoices");

    const filterLabels = page.locator('label[for^="invoices-filter-"]');
    await expect(filterLabels.filter({ hasText: /Tümü/ })).toContainText("5");
    await expect(filterLabels.filter({ hasText: /Açık/ })).toContainText("2");
    await expect(
      filterLabels.filter({ hasText: /Vadesi geçti/ }),
    ).toContainText("0");
    await expect(filterLabels.filter({ hasText: /Ödendi/ })).toContainText("3");
    await stepShot(page, testInfo, FOLDER, "TC-FTR-002_01_tumu_listesi");

    // Radyo butonu görsel olarak gizli olduğu için check() yerine etikete (label) tıklıyoruz
    await page.locator("label[for=invoices-filter-paid]").click();
    await expect(page).toHaveURL(/status=paid/);
    await expect(page.locator("[id^=invoice-link-]")).toHaveText([
      "FTR-2026-000005",
      "FTR-2026-000004",
      "FTR-2026-000003",
    ]);
    await stepShot(page, testInfo, FOLDER, "TC-FTR-002_02_odendi_filtresi");

    await filterLabels.filter({ hasText: /Açık/ }).click();
    await expect(page).toHaveURL(/\/invoices\?status=/);
    await expect(page.locator("[id^=invoice-link-]")).toHaveText([
      "FTR-2026-000009",
      "FTR-2026-000007",
    ]);
    await stepShot(page, testInfo, FOLDER, "TC-FTR-002_03_acik_filtresi");
  });

  test("TC-FTR-003 Fatura detayına gitme", async ({ page }, testInfo) => {
    await page.goto("/invoices");
    await page.locator("#invoice-link-FTR-2026-000009").click();

    await expect(page.locator("#invoice-status")).toHaveText("Açık");
    await expect(page.locator("#invoice-total")).toHaveText("29.491,20 ₺");

    const main = page.locator("main");
    await expect(main).toContainText("Yıldız Market");
    await expect(main).toContainText("Bayi kodu: BAY-1001");
    await expect(main).toContainText(
      "Fatura tarihinden itibaren 30 gün vadeli",
    );
    await expect(main).toContainText("SIP-2026-000009");
    await expect(main).toContainText("4 ürün · 80 kasa");
    await expect(main).toContainText("Genel toplam (KDV dahil)");
    await stepShot(page, testInfo, FOLDER, "TC-FTR-003_01_fatura_detay_000009");
  });

  test("TC-FTR-004 'Siparişe git' bağlantısı", async ({ page }, testInfo) => {
    await page.goto("/invoices");
    await page.locator("#invoice-link-FTR-2026-000009").click();
    await expect(page.locator("#invoice-status")).toHaveText("Açık");
    await stepShot(page, testInfo, FOLDER, "TC-FTR-004_01_fatura_detay_acildi");

    await page.locator("#invoice-go-order").click();
    await expect(page).toHaveURL(/SIP-2026-000009$/);
    await stepShot(
      page,
      testInfo,
      FOLDER,
      "TC-FTR-004_02_siparis_detayina_gitti",
    );
  });
});

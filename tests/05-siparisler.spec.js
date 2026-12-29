import { test, expect } from "@playwright/test";
import { login, clearCart, stepShot } from "./helpers.js";

const FOLDER = "05-siparisler";

// Verilen sipariş numarasını aratıp satırdaki tarihi (GG.AA.YYYY) okur ve tarih kutusunun istediği formata (YYYY-AA-GG) çevirir
async function readOrderDateIso(page, searchCode, fullOrderNo) {
  await page.goto("/orders");
  const searchInput = page.getByLabel("Sipariş no");
  await searchInput.fill(searchCode);
  await searchInput.press("Enter");

  // İçinde bu sipariş numarasının linki bulunan tek satırı yakala
  const row = page.locator("tbody tr").filter({
    has: page.getByRole("link", { name: fullOrderNo }),
  });
  await expect(row).toHaveCount(1);

  const rowText = await row.innerText();
  const match = rowText.match(/\b\d{2}\.\d{2}\.\d{4}\b/);
  expect(
    match,
    `${fullOrderNo} satırında tarih bulunamadı: ${rowText}`,
  ).not.toBeNull();

  const [day, month, year] = match[0].split(".");
  return `${year}-${month}-${day}`;
}

test.describe("05 - Siparişler", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test("TC-SIP-001 Sipariş listesinin görüntülenmesi", async ({
    page,
  }, testInfo) => {
    await page.goto("/orders");

    await expect(
      page.getByText(/\d+ sipariş · Bayinize ait tüm siparişler/),
    ).toBeVisible();

    const headers = page.locator("thead");
    const expectedColumns = [
      /Sipariş No/i,
      /Sipariş tarihi/i,
      /Teslimat/i,
      /Siparişi veren/i,
      /Durum/i,
      /Tutar/i,
    ];

    for (const column of expectedColumns) {
      await expect(headers).toContainText(column);
    }

    await expect(page.getByRole("link", { name: /^SIP-2026-/ })).toHaveCount(
      10,
    );
    await stepShot(page, testInfo, FOLDER, "TC-SIP-001_01_siparis_listesi");
  });

  test("TC-SIP-002 Sipariş numarası ile arama", async ({ page }, testInfo) => {
    await page.goto("/orders");

    const searchInput = page.getByLabel("Sipariş no");
    await searchInput.fill("000018");
    await stepShot(page, testInfo, FOLDER, "TC-SIP-002_01_arama_yazildi");

    await searchInput.press("Enter");
    await expect(page.getByRole("link", { name: /^SIP-2026-/ })).toHaveText([
      "SIP-2026-000018",
    ]);
    await stepShot(page, testInfo, FOLDER, "TC-SIP-002_02_sonuc_000018");
  });

  test("TC-SIP-003 Durum filtresi (açılır liste)", async ({
    page,
  }, testInfo) => {
    await page.goto("/orders");

    await page.getByLabel("Durum").selectOption({ label: "Teslim edildi" });
    await expect(page).toHaveURL(/status=delivered/);
    await expect(page.getByRole("link", { name: /^SIP-2026-/ })).toHaveCount(5);

    const rows = page.locator("tbody tr");
    await expect(rows).toHaveCount(5);
    const count = await rows.count();
    for (let i = 0; i < count; i++) {
      await expect(rows.nth(i)).toContainText("Teslim edildi");
    }

    await stepShot(
      page,
      testInfo,
      FOLDER,
      "TC-SIP-003_01_teslim_edildi_filtresi",
    );
  });

  test("TC-SIP-004 Tarih aralığı filtresi", async ({ page }, testInfo) => {
    // Demo tarihleri yükleme gününe göre değiştiği için tarihleri doğrudan listeden okuyoruz
    const startDate = await readOrderDateIso(page, "000009", "SIP-2026-000009");
    const endDate = await readOrderDateIso(page, "000013", "SIP-2026-000013");

    // Arama kutusunu temiz tutmak için tertemiz /orders sayfasına dönüyoruz
    await page.goto("/orders");
    await stepShot(
      page,
      testInfo,
      FOLDER,
      "TC-SIP-004_01_tarih_filtresi_oncesi",
    );

    await page.getByLabel("Başlangıç").fill(startDate);
    await page.getByLabel("Bitiş").fill(endDate);

    await expect(page.getByRole("link", { name: /^SIP-2026-/ })).toHaveText([
      "SIP-2026-000013",
      "SIP-2026-000011",
      "SIP-2026-000010",
      "SIP-2026-000009",
    ]);
    await stepShot(
      page,
      testInfo,
      FOLDER,
      "TC-SIP-004_02_tarih_filtresi_sonucu",
    );
  });

  test("TC-SIP-005 Sipariş detayına gitme", async ({ page }, testInfo) => {
    await page.goto("/orders");

    const searchInput = page.getByLabel("Sipariş no");
    await searchInput.fill("000018");
    await searchInput.press("Enter");

    // Filtrelemenin bittiğini doğrula, sonra linke tıkla
    await expect(page.getByRole("link", { name: /^SIP-2026-/ })).toHaveText([
      "SIP-2026-000018",
    ]);
    await page.getByRole("link", { name: "SIP-2026-000018" }).click();

    await expect(page).toHaveTitle(/^SIP-2026-000018/);
    await expect(page.locator("#order-status")).toHaveText("Onay bekliyor");
    await expect(page.locator("main")).toContainText(
      "Merkez Mağaza: Sinanpaşa Mah. Ihlamur Sok., Beşiktaş / İstanbul",
    );
    await expect(page.locator("#order-note")).toHaveText("Yılbaşı stoğu için.");
    await expect(page.locator("main")).toContainText("3 ürün · 150 kasa");
    await expect(page.locator("main")).toContainText("83.197,44 ₺");
    await stepShot(
      page,
      testInfo,
      FOLDER,
      "TC-SIP-005_01_siparis_detay_000018",
    );
  });

  test("TC-SIP-006 İptal penceresini açma ve vazgeçme", async ({
    page,
  }, testInfo) => {
    await page.goto("/orders/SIP-2026-000018");
    await stepShot(page, testInfo, FOLDER, "TC-SIP-006_01_detay_acildi");

    await page.locator("#order-cancel-open").click();
    const dlg = page.getByRole("dialog", {
      name: "SIP-2026-000018 siparişini iptal et",
    });
    await expect(dlg).toBeVisible();
    await expect(dlg.getByLabel("İptal nedeni")).toBeVisible();
    await expect(dlg).toContainText("En az 10, en fazla 250 karakter.");
    await stepShot(
      page,
      testInfo,
      FOLDER,
      "TC-SIP-006_02_iptal_penceresi_acildi",
    );

    await dlg.getByRole("button", { name: "Vazgeç" }).click();
    await expect(dlg).toBeHidden();
    await expect(page.locator("#order-status")).toHaveText("Onay bekliyor");
    await stepShot(page, testInfo, FOLDER, "TC-SIP-006_03_vazgec_sonrasi");
  });

  test("TC-SIP-007 Tekrar sipariş verme", async ({ page }, testInfo) => {
    // Ön koşul sadece bu testte "sepet boş" olduğu için burada sıfırlıyoruz
    await clearCart(page);

    await page.goto("/orders/SIP-2026-000010");
    await stepShot(
      page,
      testInfo,
      FOLDER,
      "TC-SIP-007_01_siparis_000010_detay",
    );

    await page.locator("#order-reorder").click();

    await expect(page).toHaveURL(/\/cart$/);
    await expect(page.locator("#flash-success")).toHaveText(
      "2 ürün sepete eklendi.",
    );
    await expect(page.locator("#cart-qty-CYD-LIM-330K")).toHaveValue("10");
    await expect(page.locator("#cart-qty-CYD-MNG-500P")).toHaveValue("10");
    await stepShot(
      page,
      testInfo,
      FOLDER,
      "TC-SIP-007_02_tekrar_siparis_sepet",
    );
  });
});

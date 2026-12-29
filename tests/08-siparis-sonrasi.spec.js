import { test, expect } from "@playwright/test";
import { login, clearCart, addProductToCart, stepShot } from "./helpers.js";

const FOLDER = "08-siparis-sonrasi";
const STANDARD_ORDER_TOTAL = 7776;

// "64.176,00 ₺" gibi Türkçe para metnini matematiksel sayıya çevirir
function parseTL(text) {
  return Number(
    text
      .replace(/\./g, "")
      .replace(",", ".")
      .replace(/[^\d.]/g, ""),
  );
}

// Panodaki "Kredi durumu" kartından kullanılabilir kredi tutarını canlı okur
async function readAvailableCredit(page) {
  await page.goto("/dashboard");
  const card = page.getByRole("region", { name: "Kredi durumu" });
  await expect(card).toBeVisible();

  const cardText = await card.innerText();
  const match = cardText.match(
    /Kullanılabilir kredi[\s\S]*?([\d.]+,\d{2})\s*₺/i,
  );
  expect(match, `Kullanılabilir kredi okunamadı: ${cardText}`).not.toBeNull();

  return parseTL(match[1]);
}

// Excel'deki standart ön koşul sepetini hazırlar (genel toplam: 7.776,00 ₺)
async function createStandardCart(page) {
  await addProductToCart(page, "FRH-KOLA-330K", 10);
  await addProductToCart(page, "CYD-YSL-330K", 5);
}

// Sepetteki ürünlerle siparişi tamamlayıp oluşan siparişin adres ve numarasını geri verir
async function submitOrder(page, { addressLabel, note } = {}) {
  await page.goto("/cart");
  await page.locator("#cart-checkout").click();
  await expect(page).toHaveURL(/\/checkout$/);

  if (addressLabel) {
    await page.locator(`label[for="${addressLabel}"]`).click();
  }

  await page.locator('label[for^="delivery-date-"]').first().click();

  if (note) {
    await page.locator("#order-note").fill(note);
  }

  await page
    .getByLabel("Satış ve teslimat koşullarını okudum, kabul ediyorum.")
    .check();
  await page.getByRole("button", { name: "Siparişi Onayla" }).click();
  await expect(page).toHaveURL(/\/orders\/SIP-2026-\d{6}$/);

  const orderUrl = page.url();
  const orderNo = orderUrl.split("/").pop();
  return { orderUrl, orderNo };
}

// Testin oluşturduğu siparişi iş bitince iptal ederek paylaşılan demo krediyi geri açar
async function cancelTestOrder(page, orderUrl) {
  await page.goto(orderUrl);
  const cancelOpen = page.locator("#order-cancel-open");

  if (await cancelOpen.isVisible()) {
    await cancelOpen.click();
    await page
      .locator("#cancel-reason")
      .fill("Otomatik test temizliği için iptal edildi.");
    await page.locator("#cancel-confirm").click();
    await expect(page.locator("#order-status")).toHaveText("İptal edildi");
  }
}

test.describe("08 - Sipariş Sonrası", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
    await clearCart(page);
  });

  test("TC-SON-001 Kredi limiti içinde sipariş verme", async ({
    page,
  }, testInfo) => {
    await createStandardCart(page);
    await page.goto("/cart");
    await expect(page.locator("main")).toContainText("7.776,00 ₺");
    await stepShot(page, testInfo, FOLDER, "TC-SON-001_01_sepet_hazir");

    await page.locator("#cart-checkout").click();
    await expect(page).toHaveURL(/\/checkout$/);

    await page.locator('label[for^="delivery-date-"]').first().click();
    await page
      .getByLabel("Satış ve teslimat koşullarını okudum, kabul ediyorum.")
      .check();
    await stepShot(page, testInfo, FOLDER, "TC-SON-001_02_onay_formu_dolu");

    await page.getByRole("button", { name: "Siparişi Onayla" }).click();

    await expect(page).toHaveURL(/\/orders\/SIP-2026-\d{6}$/);
    const orderUrl = page.url();
    const orderNo = orderUrl.split("/").pop();

    await expect(page.locator("#flash-success")).toContainText(
      `Siparişiniz alındı. Sipariş numaranız: ${orderNo}`,
    );
    await expect(page.locator("#order-status")).toHaveText("Onaylandı");
    await stepShot(page, testInfo, FOLDER, "TC-SON-001_03_siparis_onaylandi");

    await cancelTestOrder(page, orderUrl);
  });

  test("TC-SON-002 Sipariş detayının girilen bilgilerle aynı olması", async ({
    page,
  }, testInfo) => {
    const noteText = "Playwright eğitimi test siparişi";

    await createStandardCart(page);
    await page.goto("/cart");
    await page.locator("#cart-checkout").click();
    await expect(page).toHaveURL(/\/checkout$/);

    await page.locator('label[for="address-option-ADR-1001-2"]').click();
    await page.locator('label[for^="delivery-date-"]').first().click();
    await page.locator("#order-note").fill(noteText);
    await page
      .getByLabel("Satış ve teslimat koşullarını okudum, kabul ediyorum.")
      .check();
    await stepShot(page, testInfo, FOLDER, "TC-SON-002_01_depo_ve_not_dolu");

    await page.getByRole("button", { name: "Siparişi Onayla" }).click();
    await expect(page).toHaveURL(/\/orders\/SIP-2026-\d{6}$/);
    const orderUrl = page.url();

    await expect(page.locator("#order-address")).toHaveText(
      "Depo: Mecidiyeköy Mah. Kervan Sok., Şişli / İstanbul",
    );
    await expect(page.locator("#order-note")).toHaveText(noteText);
    await expect(page.locator("#order-delivery-date")).toContainText("(");

    const main = page.locator("main");
    await expect(main).toContainText("Deniz Yılmaz");
    await expect(main).toContainText("2 ürün · 15 kasa");
    await expect(main).toContainText("7.776,00 ₺");
    await stepShot(
      page,
      testInfo,
      FOLDER,
      "TC-SON-002_02_siparis_detay_bilgileri",
    );

    await cancelTestOrder(page, orderUrl);
  });

  test("TC-SON-003 Sipariş sonrası sepetin boşalması", async ({
    page,
  }, testInfo) => {
    await createStandardCart(page);
    const { orderUrl } = await submitOrder(page);

    const badge = page.locator("#nav-cart").getByLabel("Sepetteki ürün sayısı");
    await expect(badge).toHaveText("0");
    await stepShot(page, testInfo, FOLDER, "TC-SON-003_01_sepet_rozeti_0");

    await page.goto("/cart");
    await expect(page.getByText("Sepetiniz boş.")).toBeVisible();
    await stepShot(page, testInfo, FOLDER, "TC-SON-003_02_sepet_bos");

    await cancelTestOrder(page, orderUrl);
  });

  test("TC-SON-004 Yeni siparişin listede ve panoda görünmesi", async ({
    page,
  }, testInfo) => {
    const creditBefore = await readAvailableCredit(page);

    await createStandardCart(page);
    const { orderUrl, orderNo } = await submitOrder(page);

    // Siparişlerim listesinin en üst satırını kontrol et
    await page.goto("/orders");
    const firstRow = page.getByRole("row").nth(1);
    await expect(firstRow).toContainText(orderNo);
    await expect(firstRow).toContainText("Onaylandı");
    await expect(firstRow).toContainText("7.776,00 ₺");
    await stepShot(
      page,
      testInfo,
      FOLDER,
      "TC-SON-004_01_siparis_listesi_yeni",
    );

    // Panodaki son siparişler ve güncel kredi tutarını kontrol et
    const creditAfter = await readAvailableCredit(page);
    const recent = page.getByRole("region", { name: "Son siparişler" });
    await expect(
      recent.getByRole("link", { name: /^SIP-2026-/ }).first(),
    ).toHaveText(orderNo);
    expect(creditAfter).toBeCloseTo(creditBefore - STANDARD_ORDER_TOTAL, 2);
    await stepShot(page, testInfo, FOLDER, "TC-SON-004_02_pano_kredi_dustu");

    await cancelTestOrder(page, orderUrl);
  });

  test("TC-SON-005 Kredi limitini aşan siparişin onaya düşmesi", async ({
    page,
  }, testInfo) => {
    const creditBefore = await readAvailableCredit(page);

    await page.goto("/orders/SIP-2026-000018");
    await page.locator("#order-reorder").click();
    await expect(page).toHaveURL(/\/cart$/);

    await page.locator("#cart-checkout").click();
    await expect(page).toHaveURL(/\/checkout$/);

    await page.locator('label[for^="delivery-date-"]').first().click();
    await page
      .getByLabel("Satış ve teslimat koşullarını okudum, kabul ediyorum.")
      .check();
    await stepShot(
      page,
      testInfo,
      FOLDER,
      "TC-SON-005_01_kredi_asim_onay_formu",
    );

    await page.getByRole("button", { name: "Siparişi Onayla" }).click();
    await expect(page).toHaveURL(/\/orders\/SIP-2026-\d{6}$/);
    const orderUrl = page.url();

    await expect(page.getByRole("status")).toContainText(
      "Siparişiniz kullanılabilir kredinizi aştığı için yönetici onayına gönderildi.",
    );
    await expect(page.locator("#order-status")).toHaveText("Onay bekliyor");
    await expect(page.locator("main")).toContainText(
      "Kredi limiti aşıldığı için yönetici onayına gönderildi.",
    );
    await stepShot(
      page,
      testInfo,
      FOLDER,
      "TC-SON-005_02_yonetici_onayina_gitti",
    );

    // Onay bekleyen sipariş kullanılabilir krediyi düşürmemeli
    const creditAfter = await readAvailableCredit(page);
    expect(creditAfter).toBeCloseTo(creditBefore, 2);
    await stepShot(
      page,
      testInfo,
      FOLDER,
      "TC-SON-005_03_pano_kredi_degismedi",
    );

    await cancelTestOrder(page, orderUrl);
  });

  test("TC-SON-006 İptal nedeni 10 karakterden kısa", async ({
    page,
  }, testInfo) => {
    await createStandardCart(page);
    const { orderUrl } = await submitOrder(page);

    await page.locator("#order-cancel-open").click();
    await page.locator("#cancel-reason").fill("kısa");
    await stepShot(
      page,
      testInfo,
      FOLDER,
      "TC-SON-006_01_iptal_penceresi_kisa",
    );

    await page.locator("#cancel-confirm").click();
    await expect(page.locator("#cancel-reason-error")).toHaveText(
      "Gerekçe en az 10 karakter olmalıdır.",
    );
    await expect(page.getByRole("dialog")).toBeVisible();
    await stepShot(page, testInfo, FOLDER, "TC-SON-006_02_kisa_gerekce_hatasi");

    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Vazgeç" })
      .click();
    await expect(page.locator("#order-status")).toHaveText("Onaylandı");

    await cancelTestOrder(page, orderUrl);
  });

  test("TC-SON-007 Kendi siparişini iptal etme", async ({ page }, testInfo) => {
    const cancelReason = "Eğitim test siparişi, iptal ediliyor.";
    const creditBefore = await readAvailableCredit(page);

    await createStandardCart(page);
    await submitOrder(page);

    await page.locator("#order-cancel-open").click();
    await page.locator("#cancel-reason").fill(cancelReason);
    await stepShot(
      page,
      testInfo,
      FOLDER,
      "TC-SON-007_01_iptal_nedeni_yazildi",
    );

    await page.locator("#cancel-confirm").click();

    await expect(page.locator("#flash-success")).toHaveText(
      "Siparişiniz iptal edildi.",
    );
    await expect(page.locator("#order-status")).toHaveText("İptal edildi");
    await expect(page.locator("main")).toContainText(cancelReason);
    await expect(page.locator("#order-cancel-open")).toHaveCount(0);
    await stepShot(
      page,
      testInfo,
      FOLDER,
      "TC-SON-007_02_siparis_iptal_edildi",
    );

    // Kredi iptal sonrası sipariş öncesi değerine geri dönmeli
    const creditAfter = await readAvailableCredit(page);
    expect(creditAfter).toBeCloseTo(creditBefore, 2);
    await stepShot(
      page,
      testInfo,
      FOLDER,
      "TC-SON-007_03_pano_kredi_iade_edildi",
    );
  });
});

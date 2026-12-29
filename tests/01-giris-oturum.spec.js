import { test, expect } from "@playwright/test";
// Modern JS'de kendi yazdığımız dosyayı import ederken sonuna .js uzantısını mutlaka ekleriz
import { login } from "./helpers.js";

test.describe("01 - Giriş ve Oturum", () => {
  test("TC-GIR-001 Giriş sayfasının açılması", async ({ page }) => {
    await page.goto("/");

    await expect(page).toHaveURL(/\/login$/);
    await expect(page).toHaveTitle(
      "Bayi Girişi · Antrek Labs Demo Bayi Portalı",
    );
    await expect(page.getByLabel("Kullanıcı adı")).toBeVisible();
    await expect(page.getByLabel("Şifre")).toBeVisible();
    await expect(page.getByRole("button", { name: "Giriş Yap" })).toBeVisible();
  });

  test("TC-GIR-002 Geçerli bilgilerle başarılı giriş", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Kullanıcı adı").fill("antrek");
    await page.getByLabel("Şifre").fill("antrek");
    await page.getByRole("button", { name: "Giriş Yap" }).click();

    await expect(page).toHaveURL(/\/dashboard/);
    await expect(
      page.getByRole("heading", { name: "Hoş geldiniz, Deniz Yılmaz" }),
    ).toBeVisible();
  });

  test("TC-GIR-003 Boş form gönderimi", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: "Giriş Yap" }).click();

    await expect(page).toHaveURL(/\/login/);
    await expect(page.locator("#login-username-error")).toHaveText(
      "Kullanıcı adı zorunludur.",
    );
    await expect(page.locator("#login-password-error")).toHaveText(
      "Şifre zorunludur.",
    );
  });

  test("TC-GIR-004 Yanlış şifre ile giriş", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Kullanıcı adı").fill("antrek");
    await page.getByLabel("Şifre").fill("yanlis123");
    await page.getByRole("button", { name: "Giriş Yap" }).click();

    await expect(page).toHaveURL(/\/login/);
    await expect(page.locator("#login-error")).toHaveText(
      "Kullanıcı adı veya şifre hatalı.",
    );
    await expect(page.getByLabel("Kullanıcı adı")).toHaveValue("antrek");
  });

  test("TC-GIR-005 Çıkış yapma", async ({ page }) => {
    // Önce ortak yardımcımızla giriş yapıyoruz
    await login(page);

    await page.locator("#nav-user-menu").click();
    await page.getByRole("button", { name: "Çıkış Yap" }).click();

    await expect(page).toHaveURL(/\/login/);
    await expect(page.locator("#login-status")).toHaveText(
      "Oturumunuz kapatıldı.",
    );
  });

  test("TC-GIR-006 Oturum kapalıyken korumalı sayfaya gitme", async ({
    page,
  }) => {
    await page.goto("/orders");

    await expect(page).toHaveURL(/\/login/);
  });
});

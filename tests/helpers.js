import { expect } from "@playwright/test";

export async function login(page, username = "antrek", password = "antrek") {
  await page.goto("/login");
  await page.getByLabel("Kullanıcı adı").fill(username);
  await page.getByLabel("Şifre").fill(password);
  await page.getByRole("button", { name: "Giriş Yap" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

export async function clearCart(page) {
  await page.goto("/cart");
  const clearBtn = page.getByRole("button", { name: "Sepeti Boşalt" });

  if (await clearBtn.isVisible()) {
    await clearBtn.click();
    await expect(page.getByText("Sepetiniz boş.")).toBeVisible();
  }
}

export async function addProductToCart(page, sku, qty = 1) {
  await page.goto("/products");
  const searchBox = page.getByRole("searchbox", { name: "Ara" });
  await searchBox.fill(sku);
  await searchBox.press("Enter");

  // Arama sonucunun yenilenmesini bekle: ürün kodu aramasında 1 kart kalır
  await expect(page.locator("article.product-card")).toHaveCount(1);

  const qtyInput = page.locator(`#product-qty-${sku}`);
  const addButton = page.locator(`#add-to-cart-${sku}`);

  await expect(addButton).toBeVisible();
  if (qty > 1) {
    await qtyInput.fill(String(qty));
    await expect(qtyInput).toHaveValue(String(qty));
  }

  await addButton.click();
  await expect(page.getByRole("status")).toContainText("Ürün sepete eklendi.");
  await expect(page.locator(`#product-in-cart-${sku}`)).toHaveText(
    `Sepette: ${qty} kasa`,
  );
}

export async function stepShot(page, testInfo, folder, name) {
  const buffer = await page.screenshot({
    path: `screenshots/${folder}/${name}.png`,
    fullPage: true,
  });

  await testInfo.attach(name, {
    body: buffer,
    contentType: "image/png",
  });
}

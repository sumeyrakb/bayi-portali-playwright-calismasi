// @ts-check
const isHeaded = process.argv.includes("--headed");
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  // Test dosyalarımızın bulunduğu klasör
  testDir: "./tests",

  // Ortak hesap (sepet/kredi) çakışmasın diye testleri sırayla koş
  fullyParallel: false,
  workers: 1,

  // Anlık ağ takılmasına karşı 1 otomatik tekrar
  retries: 1,

  reporter: [["list"], ["html", { open: "never" }], ["./rapor-olusturucu.js"]],

  // Tüm testler için ortak tarayıcı ayarları
  use: {
    baseURL: "https://51.20.162.251",
    ignoreHTTPSErrors: true,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },

  // Şimdilik sadece Chromium (Chrome motoru) ile tam ekran koşalım
  projects: [
    {
      name: "chromium",
      use: {
        browserName: "chromium",
        viewport: isHeaded ? null : { width: 1920, height: 1080 },
        launchOptions: {
          args: isHeaded ? ["--start-maximized"] : [],
        },
      },
    },
  ],
});

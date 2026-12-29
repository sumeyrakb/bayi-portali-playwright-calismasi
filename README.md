# Bayi Portalı Playwright Test Otomasyon Çalışması

Bu proje, demo bayi portalının uçtan uca (E2E) test senaryolarını **Playwright** ve **JavaScript** ile otomatize etmek ve koşu sonrasında anlaşılır bir **Türkçe HTML özet rapor** üretmek için hazırlanmıştır.

Toplam **9 modül** altında **56 test senaryosu** kapsanmaktadır.

## Öne Çıkan Özellikler

- **Sıralı ve izole koşu:** Ortak demo hesapta sepet ve kredi limiti çakışmalarını önlemek için testler tek worker ile sırayla çalıştırılır (`workers: 1`).
- **Kendi kendini temizleyen sipariş testleri:** Sipariş oluşturan senaryolarda demo kredi limitinin tükenmemesi için test sonunda iptal adımı (`cancelTestOrder`) çalıştırılır.
- **Akıllı ekran boyutu ayarı:** Görünmez (headless) koşuda `1920×1080` masaüstü çözünürlüğü, `--headed` koşuda tam ekran (`--start-maximized`) kullanılır.
- **Modüler yardımcı yapı:** Oturum açma, sepet temizleme, ürün ekleme ve adım ekran görüntüsü alma işlemleri `tests/helpers.js` içinde toplanmıştır.
- **Özel Türkçe HTML rapor (`rapor-olusturucu.js`):** Ekstra bir paket kurmadan her koşuda filtrelenebilir, aranabilir ve PDF olarak kaydedilebilir bir özet rapor üretir.

## Proje Yapısı

```text
bayi-portali-playwright-calismasi/
├── tests/
│   ├── helpers.js                  # Ortak yardımcı fonksiyonlar (giriş, sepet, ekran görüntüsü)
│   ├── 01-giris-oturum.spec.js     # Giriş ve oturum testleri (6 test)
│   ├── 02-navigasyon-pano.spec.js  # Menü, logo ve pano testleri (6 test)
│   ├── 03-katalog.spec.js          # Arama, filtre, sıralama ve sayfalama (9 test)
│   ├── 04-sepet.spec.js            # Sepet işlemleri ve kupon kontrolleri (7 test)
│   ├── 05-siparisler.spec.js       # Sipariş listesi, filtre ve iptal penceresi (7 test)
│   ├── 06-faturalar.spec.js        # Fatura listesi ve özet kartlar (4 test)
│   ├── 07-siparis-onayi.spec.js    # Adres, teslimat tarihi, not ve kredi uyarısı (7 test)
│   ├── 08-siparis-sonrasi.spec.js  # Sipariş oluşturma, kredi takibi ve iptal (7 test)
│   └── 09-hesaplamalar.spec.js     # Satır tutarı, KDV ve kademeli indirim (3 test)
├── playwright.config.js            # Playwright ve tarayıcı ayarları
├── rapor-olusturucu.js             # Özel Türkçe HTML özet rapor oluşturucu
├── package.json
├── package-lock.json
└── .gitignore
```

## Kapsanan Test Modülleri

| Modül                   | Dosya                        | Test Sayısı | Kapsam                                                                  |
| :---------------------- | :--------------------------- | :---------: | :---------------------------------------------------------------------- |
| 01 - Giriş ve Oturum    | `01-giris-oturum.spec.js`    |      6      | Başarılı/hatalı giriş, oturum ve çıkış akışları                         |
| 02 - Navigasyon ve Pano | `02-navigasyon-pano.spec.js` |      6      | Kenar menü, logo yönlendirmesi ve pano kartları                         |
| 03 - Katalog            | `03-katalog.spec.js`         |      9      | Arama, stok/kategori filtresi, sıralama, sayfalama, adet seçici         |
| 04 - Sepet              | `04-sepet.spec.js`           |      7      | Ürün ekleme, adet güncelleme, silme, boşaltma, kupon kontrolü           |
| 05 - Siparişler         | `05-siparisler.spec.js`      |      7      | Sipariş arama, detay görüntüleme ve iptal penceresi kontrolleri         |
| 06 - Faturalar          | `06-faturalar.spec.js`       |      4      | Fatura listesi, özet kartlar ve durum kontrolleri                       |
| 07 - Sipariş Onayı      | `07-siparis-onayi.spec.js`   |      7      | Adres/tarih seçimi, zorunlu alan doğrulaması, not sayacı, kredi uyarısı |
| 08 - Sipariş Sonrası    | `08-siparis-sonrasi.spec.js` |      7      | Sipariş oluşturma, kredi düşüşü/iadesi, onay akışı ve iptal             |
| 09 - Hesaplamalar       | `09-hesaplamalar.spec.js`    |      3      | Birim fiyat × adet, %20 KDV ve 49/50 kasa kademeli indirim              |
| **Toplam**              | **9 dosya**                  |   **56**    | **Uçtan uca (E2E) temel ve sınır değer testleri**                       |

## Kurulum

Bilgisayarınızda **Node.js** ve **Git** kurulu olmalıdır.

```bash
git clone [https://github.com/sumeyrakb/bayi-portali-playwright-calismasi.git](https://github.com/sumeyrakb/bayi-portali-playwright-calismasi.git)
cd bayi-portali-playwright-calismasi
npm install
npx playwright install chromium
```

> **Yapılandırma notu:** Demo portal adresi `playwright.config.js` içinde, demo giriş bilgileri ise `tests/helpers.js` içinde tanımlanmıştır. Farklı bir ortamda çalıştırmak isterseniz bu iki dosyadaki değerleri güncelleyebilirsiniz.

## Testleri Çalıştırma

Tüm testleri görünmez (headless) modda çalıştırmak için:

```bash
npx playwright test
```

Tarayıcıyı ekranda izleyerek (tam ekran) çalıştırmak için:

```bash
npx playwright test --headed
```

Tek bir modülü çalıştırmak için:

```bash
npx playwright test tests/08-siparis-sonrasi.spec.js --headed
```

## Raporlama

Her test koşusunda üç çıktı üretilir:

1. **Terminal çıktısı (`list`):** Testler koşarken anlık geçti/kaldı listesini gösterir.
2. **Özel Türkçe özet rapor (`rapor/test-ozet-raporu.html`):** Üstte özet kartlar, **Hata Özeti** ve **Modül Bazlı Özet** tabloları, durum filtresi, arama kutusu, sade Türkçe hata açıklamaları ve adım ekran görüntüleri yer alır.
3. **Playwright teknik raporu (`playwright-report/`):** İstek, trace ve ayrıntılı teknik inceleme için kullanılır.

Raporları açmak için (PowerShell):

```powershell
# Özel Türkçe özet raporu aç
Start-Process rapor/test-ozet-raporu.html

# Playwright'ın standart HTML raporunu aç
npx playwright show-report
```

## Git ile Hariç Tutulan Dosyalar

`.gitignore` sayesinde otomatik üretilen klasörler ve geçici çıktılar depoya eklenmez:

- `node_modules/`
- `/test-results/`, `/playwright-report/`, `/blob-report/`
- `/rapor/`, `/screenshots/`
- `error-context*.md`, `.env`

## Planlanan Geliştirmeler

- `01–03` modüllerine de adım ekran görüntüsü (`stepShot`) eklenmesi
- Ortam adresi ve giriş bilgilerinin `.env` dosyasına taşınması
- Sipariş temizlik adımının hata durumunda da çalışması için `test.afterEach` yapısına alınması
- Test sonuçlarının kaynak Excel takip tablosuna otomatik aktarılması
- Sayfa bazlı dosya düzenine (Page Object Model) geçiş ve `package.json` kısayol komutları

import fs from "node:fs";
import path from "node:path";

// Terminal renk kodlarını temizler (hata mesajları okunaklı kalsın diye)
function stripAnsi(text) {
  return String(text || "").replace(/\u001b\[[0-9;]*m/g, "");
}

// HTML içinde özel karakterlerin tasarımı bozmasını önler
function escapeHtml(text) {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Milisaniyeyi "4,2 sn" veya "1 dk 18 sn" şekline çevirir
function formatDuration(ms) {
  const totalSeconds = ms / 1000;
  if (totalSeconds < 60) {
    return `${totalSeconds.toFixed(1).replace(".", ",")} sn`;
  }
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.round(totalSeconds % 60);
  return `${minutes} dk ${seconds} sn`;
}

// Dosya adı ve HTML kimliği için güvenli metin üretir
function safeFileName(text) {
  return String(text)
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .slice(0, 80);
}

// Playwright hata metninden Eleman, Beklenen, Bulunan ve Süre bilgilerini ayıklar
function extractErrorMeta(cleanError) {
  const locatorMatch =
    cleanError.match(/^Locator:\s*(.+)$/m) ||
    cleanError.match(/waiting for\s+(.+)$/m);
  const expectedMatch = cleanError.match(/^Expected(?:\s+\w+)?:\s*(.+)$/m);
  const receivedMatch = cleanError.match(/^Received(?:\s+\w+)?:\s*(.+)$/m);
  const timeoutMatch =
    cleanError.match(/^Timeout:\s*(.+)$/m) ||
    cleanError.match(/Timeout\s+(\d+ms)\s+exceeded/i);

  return {
    locator: locatorMatch ? locatorMatch[1].trim() : "",
    expected: expectedMatch ? expectedMatch[1].trim() : "",
    received: receivedMatch ? receivedMatch[1].trim() : "",
    timeout: timeoutMatch ? timeoutMatch[1].trim() : "",
  };
}

// Teknik hatayı tek cümlelik anlaşılır Türkçe özete çevirir
function summarizeErrorTr(cleanError) {
  if (!cleanError) return "Hata detayı bulunamadı.";
  if (/strict mode violation/i.test(cleanError)) {
    return "Aynı seçici sayfada birden fazla elemanla eşleşti.";
  }
  if (/element\(s\) not found/i.test(cleanError)) {
    return "Aranan sayfa elemanı bulunamadı (gizli, farklı sayfada veya kimliği değişmiş olabilir).";
  }
  if (
    /toBeVisible/i.test(cleanError) ||
    /Received:\s*hidden/i.test(cleanError)
  ) {
    return "Eleman ekranda görünür olmadı (pencere boyutu küçük olduğu için gizlenmiş olabilir).";
  }
  if (/toBeHidden/i.test(cleanError)) {
    return "Kapanması veya gizlenmesi beklenen eleman hâlâ görünür durumda.";
  }
  if (/toHaveURL/i.test(cleanError)) {
    return "Beklenen sayfa adresi açılmadı.";
  }
  if (/toHaveTitle/i.test(cleanError)) {
    return "Sayfa sekme başlığı beklenen değerle eşleşmedi.";
  }
  if (/toHaveText|toContainText/i.test(cleanError)) {
    return "Ekrandaki yazı beklenen metinle eşleşmedi.";
  }
  if (/toHaveValue/i.test(cleanError)) {
    return "Kutu veya alan içindeki değer beklenenden farklı geldi.";
  }
  if (/toHaveCount/i.test(cleanError)) {
    return "Ekrandaki eleman sayısı beklenenden farklı.";
  }
  if (/toBeDisabled/i.test(cleanError)) {
    return "Pasif (tıklanamaz) olması beklenen eleman aktif göründü.";
  }
  if (/toBeEnabled/i.test(cleanError)) {
    return "Aktif (tıklanabilir) olması beklenen eleman pasif göründü.";
  }
  if (/toBeChecked/i.test(cleanError)) {
    return "Onay kutusu veya radyo seçeneği beklenen seçili durumda değil.";
  }
  if (/Timeout.*exceeded/i.test(cleanError)) {
    return "İşlem belirlenen süre içinde tamamlanamadı (zaman aşımı).";
  }

  return (
    cleanError.split("\n").find((line) => line.trim()) ||
    "Beklenmeyen test hatası oluştu."
  );
}

const STATUS_INFO = {
  passed: { label: "Geçti", className: "passed" },
  failed: { label: "Kaldı", className: "failed" },
  flaky: { label: "Tekrarda Geçti", className: "flaky" },
  skipped: { label: "Atlandı", className: "skipped" },
};

export default class SadeTurkceRapor {
  onBegin() {
    this.startTime = Date.now();
    this.results = new Map();
    this.imageCounter = 0;

    this.reportDir = path.resolve("rapor");
    this.imgDir = path.join(this.reportDir, "gorseller");

    // Eski koşudan kalan rapor görsellerini temizleyip klasörü sıfırdan hazırla
    fs.rmSync(this.imgDir, { recursive: true, force: true });
    fs.mkdirSync(this.imgDir, { recursive: true });
  }

  onTestEnd(test, result) {
    const outcomeMap = {
      expected: "passed",
      unexpected: "failed",
      flaky: "flaky",
      skipped: "skipped",
    };

    const status =
      outcomeMap[test.outcome()] ||
      (result.status === "passed"
        ? "passed"
        : result.status === "skipped"
          ? "skipped"
          : "failed");

    const prev = this.results.get(test.id);

    const errorMessages = (result.errors || [])
      .map((err) => stripAnsi(err?.message || err?.stack || "").trim())
      .filter(Boolean);
    const fallbackError = stripAnsi(
      result.error?.message || result.error?.stack || "",
    ).trim();
    const fullError = errorMessages.join("\n\n---\n\n") || fallbackError;

    const errLoc = result.error?.location || result.errors?.[0]?.location;
    const location = errLoc?.file
      ? `${path.relative(process.cwd(), errLoc.file).replace(/\\/g, "/")}:${errLoc.line}`
      : "";

    const meta = fullError ? extractErrorMeta(fullError) : null;
    const summary = fullError ? summarizeErrorTr(fullError) : "";

    const newImages = [];
    for (const att of result.attachments || []) {
      if (att.contentType === "image/png") {
        this.imageCounter += 1;
        const isFailure =
          result.status !== "passed" || /failed|error/i.test(att.name || "");
        const label =
          result.retry > 0 && isFailure
            ? `${att.name || "Hata Ekranı"} (Deneme ${result.retry + 1})`
            : att.name || "Ekran Görüntüsü";
        const fileName = `${this.imageCounter}_${safeFileName(label)}.png`;
        const fullPath = path.join(this.imgDir, fileName);

        if (att.body) {
          fs.writeFileSync(fullPath, att.body);
          newImages.push({
            name: label,
            src: `gorseller/${fileName}`,
            isFailure,
          });
        } else if (att.path && fs.existsSync(att.path)) {
          fs.copyFileSync(att.path, fullPath);
          newImages.push({
            name: label,
            src: `gorseller/${fileName}`,
            isFailure,
          });
        }
      }
    }

    // Tekrarda geçen testlerde ilk denemenin hata görselini de sakla
    const prevFailureShots =
      status === "flaky"
        ? (prev?.images || []).filter((img) => img.isFailure)
        : [];
    const images =
      newImages.length > 0
        ? [...prevFailureShots, ...newImages]
        : prev?.images || [];

    this.results.set(test.id, {
      id: test.id,
      cardId: `card-${safeFileName(test.id)}`,
      module: test.parent?.title || "Diğer Testler",
      title: test.title,
      status,
      duration: (prev?.duration || 0) + result.duration,
      attempts: (prev?.attempts || 0) + 1,
      location: location || prev?.location || "",
      summary: summary || prev?.summary || "",
      meta: meta ||
        prev?.meta || { locator: "", expected: "", received: "", timeout: "" },
      fullError: fullError || prev?.fullError || "",
      images,
    });
  }

  onEnd(runResult) {
    const items = Array.from(this.results.values()).sort((a, b) => {
      const moduleDiff = a.module.localeCompare(b.module, "tr");
      if (moduleDiff !== 0) return moduleDiff;
      return a.title.localeCompare(b.title, "tr");
    });

    const total = items.length;
    const passed = items.filter((i) => i.status === "passed").length;
    const failed = items.filter((i) => i.status === "failed").length;
    const flaky = items.filter((i) => i.status === "flaky").length;
    const skipped = items.filter((i) => i.status === "skipped").length;
    const passRate =
      total > 0 ? Math.round(((passed + flaky) / total) * 100) : 0;
    const totalDuration = runResult.duration ?? Date.now() - this.startTime;
    const dateText = new Date().toLocaleString("tr-TR");

    // En üstte hızlıca görünsün diye kalan ve tekrarda geçen testlerin özet tablosu
    const problemItems = items.filter(
      (i) => i.status === "failed" || i.status === "flaky",
    );
    const problemPanel =
      problemItems.length > 0
        ? `
    <section class="panel problem-panel">
      <h2>Hata Özeti (${problemItems.length} test)</h2>
      <table>
        <thead>
          <tr>
            <th>Test</th>
            <th>Durum</th>
            <th>Kısa Sebep</th>
            <th>Beklenen / Bulunan</th>
            <th>Konum</th>
          </tr>
        </thead>
        <tbody>
          ${problemItems
            .map((item) => {
              const info = STATUS_INFO[item.status];
              const diffParts = [];
              if (item.meta.expected)
                diffParts.push(`Beklenen: ${item.meta.expected}`);
              if (item.meta.received)
                diffParts.push(`Bulunan: ${item.meta.received}`);
              const diffText =
                diffParts.length > 0 ? diffParts.join(" | ") : "-";

              return `
          <tr>
            <td>
              <a class="jump-link" href="#${item.cardId}">${escapeHtml(item.title)}</a>
              <div class="sub-text">${escapeHtml(item.module)}</div>
            </td>
            <td><span class="badge ${info.className}">${info.label}</span></td>
            <td>${escapeHtml(item.summary)}</td>
            <td class="mono-cell">${escapeHtml(diffText)}</td>
            <td class="mono-cell">${escapeHtml(item.location || "-")}</td>
          </tr>`;
            })
            .join("\n")}
        </tbody>
      </table>
    </section>`
        : "";

    // Modül bazlı özet sayıları hesapla
    const moduleMap = new Map();
    for (const item of items) {
      if (!moduleMap.has(item.module)) {
        moduleMap.set(item.module, {
          total: 0,
          passed: 0,
          failed: 0,
          flaky: 0,
          skipped: 0,
        });
      }
      const stats = moduleMap.get(item.module);
      stats.total += 1;
      stats[item.status] += 1;
    }

    const moduleRows = Array.from(moduleMap.entries())
      .map(
        ([name, s]) => `
        <tr>
          <td><strong>${escapeHtml(name)}</strong></td>
          <td>${s.total}</td>
          <td class="num-passed">${s.passed}</td>
          <td class="num-flaky">${s.flaky}</td>
          <td class="num-failed">${s.failed}</td>
          <td class="num-skipped">${s.skipped}</td>
        </tr>`,
      )
      .join("\n");

    const testCards = items
      .map((item) => {
        const info = STATUS_INFO[item.status];
        const searchKey = escapeHtml(
          `${item.module} ${item.title} ${item.summary} ${item.location}`.toLocaleLowerCase(
            "tr-TR",
          ),
        );

        const metaRows = [];
        if (item.location)
          metaRows.push({ label: "Konum", value: item.location });
        if (item.meta.locator)
          metaRows.push({ label: "Eleman", value: item.meta.locator });
        if (item.meta.expected)
          metaRows.push({ label: "Beklenen", value: item.meta.expected });
        if (item.meta.received)
          metaRows.push({ label: "Bulunan", value: item.meta.received });
        if (item.meta.timeout)
          metaRows.push({ label: "Zaman aşımı", value: item.meta.timeout });

        const metaHtml =
          metaRows.length > 0
            ? `<div class="meta-grid">
                ${metaRows
                  .map(
                    (row) => `
                  <div class="meta-item">
                    <span class="meta-label">${escapeHtml(row.label)}</span>
                    <span class="meta-value">${escapeHtml(row.value)}</span>
                  </div>`,
                  )
                  .join("")}
              </div>`
            : "";

        const errorBlock =
          item.fullError &&
          (item.status === "failed" || item.status === "flaky")
            ? `<div class="error-box ${item.status}">
                <div class="error-summary">
                  <strong>${item.status === "flaky" ? "İlk denemede görülen hata:" : "Hata özeti:"}</strong>
                  <span>${escapeHtml(item.summary)}</span>
                </div>
                ${metaHtml}
                <details class="error-details">
                  <summary>Tam teknik hata detayını ve çağrı kaydını göster</summary>
                  <pre>${escapeHtml(item.fullError)}</pre>
                </details>
              </div>`
            : "";

        const imagesBlock =
          item.images.length > 0
            ? `<details class="shots-box" ${item.status === "failed" ? "open" : ""}>
                <summary>Ekran görüntülerini göster (${item.images.length})</summary>
                <div class="shots-grid">
                  ${item.images
                    .map(
                      (img) => `
                    <figure>
                      <a href="${escapeHtml(img.src)}" target="_blank">
                        <img src="${escapeHtml(img.src)}" alt="${escapeHtml(img.name)}" loading="lazy" />
                      </a>
                      <figcaption>${escapeHtml(img.name)}</figcaption>
                    </figure>`,
                    )
                    .join("")}
                </div>
              </details>`
            : "";

        const attemptBadge =
          item.attempts > 1
            ? `<span class="attempt-tag">${item.attempts} deneme</span>`
            : "";

        return `
        <article id="${item.cardId}" class="test-card ${info.className}" data-status="${item.status}" data-search="${searchKey}">
          <div class="card-head">
            <div>
              <div class="module-tag">${escapeHtml(item.module)}</div>
              <div class="test-title">${escapeHtml(item.title)}</div>
            </div>
            <div class="card-meta">
              ${attemptBadge}
              <span class="duration">${formatDuration(item.duration)}</span>
              <span class="badge ${info.className}">${info.label}</span>
            </div>
          </div>
          ${errorBlock}
          ${imagesBlock}
        </article>`;
      })
      .join("\n");

    const html = `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Antrek Bayi Portalı - Test Özet Raporu</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #f5f7fa;
      color: #1e293b;
      line-height: 1.5;
    }
    .container { max-width: 1120px; margin: 0 auto; }
    header {
      background: #1e293b;
      color: #fff;
      padding: 24px 28px;
      border-radius: 12px;
      margin-bottom: 20px;
    }
    header h1 { margin: 0 0 6px; font-size: 22px; }
    header p { margin: 0; color: #cbd5e1; font-size: 14px; }
    .cards {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
      gap: 12px;
      margin-bottom: 20px;
    }
    .stat {
      background: #fff;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 14px 16px;
    }
    .stat .label { font-size: 12px; color: #64748b; }
    .stat .value { font-size: 26px; font-weight: 700; margin-top: 2px; }
    .num-passed, .stat.passed .value { color: #15803d; }
    .num-failed, .stat.failed .value { color: #b91c1c; }
    .num-flaky, .stat.flaky .value { color: #b45309; }
    .num-skipped, .stat.skipped .value { color: #475569; }
    .panel {
      background: #fff;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 18px 20px;
      margin-bottom: 20px;
      overflow-x: auto;
    }
    .problem-panel { border-left: 5px solid #dc2626; }
    .panel h2 { margin: 0 0 12px; font-size: 16px; }
    table { width: 100%; border-collapse: collapse; font-size: 14px; }
    th, td { padding: 10px 8px; border-bottom: 1px solid #e2e8f0; text-align: left; vertical-align: top; }
    th { color: #475569; font-weight: 600; background: #f8fafc; }
    .jump-link { color: #1d4ed8; font-weight: 600; text-decoration: none; }
    .jump-link:hover { text-decoration: underline; }
    .sub-text { font-size: 12px; color: #64748b; margin-top: 2px; }
    .mono-cell { font-family: Consolas, monospace; font-size: 12px; word-break: break-word; }
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 14px;
    }
    .filters { display: flex; flex-wrap: wrap; gap: 6px; }
    button {
      border: 1px solid #cbd5e1;
      background: #fff;
      color: #334155;
      padding: 7px 12px;
      border-radius: 8px;
      cursor: pointer;
      font-size: 13px;
    }
    button.active { background: #1e293b; color: #fff; border-color: #1e293b; }
    #search {
      padding: 7px 12px;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      min-width: 240px;
      font-size: 13px;
    }
    .test-card {
      border: 1px solid #e2e8f0;
      border-left: 5px solid #cbd5e1;
      border-radius: 10px;
      padding: 14px 16px;
      margin-bottom: 10px;
      background: #fff;
    }
    .test-card.passed { border-left-color: #16a34a; }
    .test-card.failed { border-left-color: #dc2626; }
    .test-card.flaky { border-left-color: #d97706; }
    .test-card.skipped { border-left-color: #94a3b8; }
    .card-head { display: flex; justify-content: space-between; gap: 12px; align-items: flex-start; }
    .module-tag { font-size: 12px; color: #64748b; margin-bottom: 2px; }
    .test-title { font-weight: 600; font-size: 15px; }
    .card-meta { display: flex; gap: 8px; align-items: center; white-space: nowrap; }
    .duration { font-size: 12px; color: #64748b; }
    .attempt-tag {
      font-size: 11px;
      background: #f1f5f9;
      color: #475569;
      padding: 2px 8px;
      border-radius: 999px;
    }
    .badge { padding: 3px 10px; border-radius: 999px; font-size: 12px; font-weight: 600; display: inline-block; }
    .badge.passed { background: #dcfce7; color: #166534; }
    .badge.failed { background: #fee2e2; color: #991b1b; }
    .badge.flaky { background: #fef3c7; color: #92400e; }
    .badge.skipped { background: #e2e8f0; color: #334155; }
    .error-box {
      margin-top: 10px;
      background: #fef2f2;
      border: 1px solid #fecaca;
      border-radius: 8px;
      padding: 12px 14px;
      font-size: 13px;
      color: #7f1d1d;
    }
    .error-box.flaky {
      background: #fffbeb;
      border-color: #fde68a;
      color: #78350f;
    }
    .error-summary { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; }
    .meta-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 8px;
      margin-bottom: 8px;
    }
    .meta-item {
      background: rgba(255, 255, 255, 0.75);
      border: 1px solid rgba(15, 23, 42, 0.08);
      border-radius: 6px;
      padding: 6px 8px;
    }
    .meta-label { display: block; font-size: 11px; color: #64748b; }
    .meta-value { font-family: Consolas, monospace; font-size: 12px; word-break: break-word; color: #0f172a; }
    .error-details summary { cursor: pointer; font-weight: 500; font-size: 12px; }
    .error-details pre {
      margin: 8px 0 0;
      padding: 10px;
      background: #fff;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      color: #1e293b;
      white-space: pre-wrap;
      word-break: break-word;
      font-family: Consolas, monospace;
      font-size: 12px;
      max-height: 360px;
      overflow: auto;
    }
    .shots-box { margin-top: 10px; }
    .shots-box summary { cursor: pointer; font-size: 13px; color: #2563eb; font-weight: 500; }
    .shots-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
      gap: 10px;
      margin-top: 10px;
    }
    figure { margin: 0; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; background: #f8fafc; }
    figure img { width: 100%; height: 140px; object-fit: cover; display: block; }
    figcaption { padding: 6px 8px; font-size: 11px; color: #475569; word-break: break-word; }
    .note { font-size: 12px; color: #64748b; margin-top: 8px; }
    @media print {
      body { background: #fff; padding: 0; }
      .toolbar { display: none; }
      .test-card { break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div class="container">
    <header>
      <h1>Antrek Bayi Portalı — Test Özet Raporu</h1>
      <p>Koşu tarihi: ${escapeHtml(dateText)} · Toplam süre: ${formatDuration(totalDuration)}</p>
    </header>

    <section class="cards">
      <div class="stat"><div class="label">Toplam Test</div><div class="value">${total}</div></div>
      <div class="stat passed"><div class="label">Geçen</div><div class="value">${passed}</div></div>
      <div class="stat flaky"><div class="label">Tekrarda Geçen</div><div class="value">${flaky}</div></div>
      <div class="stat failed"><div class="label">Kalan</div><div class="value">${failed}</div></div>
      <div class="stat skipped"><div class="label">Atlanan</div><div class="value">${skipped}</div></div>
      <div class="stat"><div class="label">Başarı Oranı*</div><div class="value">%${passRate}</div></div>
    </section>

    ${problemPanel}

    <section class="panel">
      <h2>Modül Bazlı Özet</h2>
      <table>
        <thead>
          <tr>
            <th>Modül</th>
            <th>Toplam</th>
            <th>Geçen</th>
            <th>Tekrarda Geçen</th>
            <th>Kalan</th>
            <th>Atlanan</th>
          </tr>
        </thead>
        <tbody>${moduleRows}</tbody>
      </table>
      <div class="note">* Başarı oranı hesabına tekrarda geçen testler dahildir.</div>
    </section>

    <section class="panel">
      <h2>Test Detayları</h2>
      <div class="toolbar">
        <div class="filters">
          <button class="active" data-filter="all">Tümü (${total})</button>
          <button data-filter="passed">Geçenler (${passed})</button>
          <button data-filter="flaky">Tekrarda Geçenler (${flaky})</button>
          <button data-filter="failed">Kalanlar (${failed})</button>
          <button data-filter="skipped">Atlananlar (${skipped})</button>
        </div>
        <input id="search" type="search" placeholder="Test ID, başlık veya hata ara..." />
      </div>
      <div id="test-list">${testCards}</div>
    </section>
  </div>

  <script>
    const buttons = document.querySelectorAll('[data-filter]');
    const cards = document.querySelectorAll('.test-card');
    const searchInput = document.getElementById('search');
    let activeFilter = 'all';

    function applyFilters() {
      const q = searchInput.value.toLocaleLowerCase('tr-TR').trim();
      cards.forEach((card) => {
        const matchesStatus = activeFilter === 'all' || card.dataset.status === activeFilter;
        const matchesText = card.dataset.search.includes(q);
        card.style.display = matchesStatus && matchesText ? '' : 'none';
      });
    }

    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        buttons.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        activeFilter = btn.dataset.filter;
        applyFilters();
      });
    });

    searchInput.addEventListener('input', applyFilters);
  </script>
</body>
</html>`;

    const reportPath = path.join(this.reportDir, "test-ozet-raporu.html");
    fs.writeFileSync(reportPath, html, "utf-8");
    console.log(`\nSade Türkçe rapor hazır: ${reportPath}\n`);
  }
}

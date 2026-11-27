import fs from "node:fs";
import path from "node:path";

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const config = JSON.parse(fs.readFileSync("data/config.json", "utf-8"));
const haikuList = JSON.parse(fs.readFileSync("data/haiku.json", "utf-8"));

const pagesHtml = [];

// 表1
pagesHtml.push(`
  <section class="print-page print-cover">
    <div class="cover-frame">
      <div class="cover-art"><img src="./${escapeHtml(config.coverFrontImage.replace(/^\.\//, ""))}" alt="表紙" /></div>
      <div class="cover-title-area">
        <div class="cover-title">${escapeHtml(config.title)}</div>
        <div class="cover-subtitle">${escapeHtml(config.subtitle)}</div>
      </div>
    </div>
  </section>`);

// 表2（白紙）
pagesHtml.push('<section class="print-page"></section>');

// 本文
haikuList.forEach((item, idx) => {
  const lines = String(item.haiku_text || "").split("/");
  const note = String(item.note_optional || "").trim();
  const noteHtml = note ? `<div class="author-note">${escapeHtml(note)}</div>` : "";

  pagesHtml.push(`
    <section class="print-page">
      <div class="haiku-upper">
        <div class="haiku-vertical">
          <div class="haiku-lines">
            <div>${escapeHtml(lines[0] || "")}</div>
            <div class="haiku-line-2">${escapeHtml(lines[1] || "")}</div>
            <div class="haiku-line-3">${escapeHtml(lines[2] || "")}</div>
          </div>
          <div class="haiku-author">${escapeHtml(item.author_name)}</div>
        </div>
      </div>
      <div class="haiku-lower">
        ${noteHtml}
        <div class="review-note">${escapeHtml(item.review_note)}</div>
      </div>
      <div class="folio">${idx + 1}</div>
    </section>`);
});

if (pagesHtml.length % 2 === 1) {
  pagesHtml.push('<section class="print-page"></section>');
}

// 表3（奥付）
pagesHtml.push(`
  <section class="print-page">
    <div class="colophon-box">
      <div><strong>${escapeHtml(config.title)}</strong></div>
      <div>発行日：${escapeHtml(config.publishDate)}</div>
      <div>編者：${escapeHtml(config.editor)}</div>
      <div>公開：${escapeHtml(config.publisher)}</div>
    </div>
  </section>`);

// 表4（裏表紙）
pagesHtml.push(`
  <section class="print-page print-cover">
    <div class="cover-frame">
      <div class="back-cover-meta"><span class="copyright">編：はゃゃ<br>© 2026 Happy Elements K.K</span><br><br>${escapeHtml(config.copyright)}</div>
    </div>
  </section>`);

const doc = `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(config.title)}</title>
  <link rel="stylesheet" href="./pdf/print.css" />
</head>
<body>
${pagesHtml.join("\n")}
</body>
</html>`;

const outPath = path.join("book.html");
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, doc, "utf-8");
console.log(`生成完了: ${outPath}（全${pagesHtml.length}ページ）`);

import fs from "node:fs";
import path from "node:path";

function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  const clean = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(field);
        field = "";
      } else if (ch === "\r" && next === "\n") {
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
        i++;
      } else if (ch === "\n" || ch === "\r") {
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      } else {
        field += ch;
      }
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

const srcPath = process.argv[2] || "data/sample.csv";
const dstPath = process.argv[3] || "data/haiku.json";

const raw = fs.readFileSync(srcPath, "utf-8");
const rows = parseCSV(raw);
if (rows.length < 2) {
  console.error("CSVにデータ行がありません。");
  process.exit(1);
}

const headers = rows[0].map((h) => h.trim());
const required = ["haiku_text", "author_name", "review_note"];
for (const col of required) {
  if (!headers.includes(col)) {
    console.error(`必須列が不足しています: ${col}`);
    process.exit(1);
  }
}

const items = [];
const warnings = [];

for (let i = 1; i < rows.length; i++) {
  const r = rows[i];
  const record = {};
  headers.forEach((h, idx) => {
    record[h] = (r[idx] || "").trim();
  });

  const slashCount = (record.haiku_text.match(/\//g) || []).length;
  if (slashCount !== 2) {
    warnings.push(`[${i}行目] haiku_text に '/' が2つ含まれていません: ${record.haiku_text}`);
  }
  if (record.review_note.length > 180) {
    warnings.push(`[${i}行目] review_note が長めです（${record.review_note.length}文字）`);
  }

  items.push({
    id: i,
    haiku_text: record.haiku_text,
    author_name: record.author_name,
    note_optional: record.note_optional || "",
    review_note: record.review_note
  });
}

fs.mkdirSync(path.dirname(dstPath), { recursive: true });
fs.writeFileSync(dstPath, JSON.stringify(items, null, 2), "utf-8");

console.log(`変換完了: ${items.length}句 -> ${dstPath}`);
warnings.forEach((w) => console.warn("WARN:", w));

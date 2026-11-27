# 俳句集ウェブブック（右綴じ・和モダン）

バニラ HTML / CSS / JS で構築された、右綴じ見開き対応の俳句集ウェブブックです。

## ディレクトリ構成

- `index.html`, `css/style.css`, `js/app.js` — ウェブブック本体
- `data/config.json` — 書名・奥付・表紙画像・PDFパスの設定
- `data/haiku.json` — 俳句データ本体
- `assets/` — 表紙画像（`cover-front.svg`, `cover-back.svg`）および配布用PDF（`haiku-book.pdf`）
- `scripts/csv_to_json.py` — CSVから `data/haiku.json` への変換・検証スクリプト
- `scripts/build_pdf_html.py`, `pdf/print.css` — Vivliostyle CLI によるPDF生成用ファイル
- `.github/workflows/deploy.yml` — GitHub Pages 自動デプロイ設定

## 1. ローカルでの動作確認

`fetch()` でJSONを読み込むため、簡易HTTPサーバー経由で開きます。

```bash
python3 -m http.server 8000
```

ブラウザで `http://localhost:8000` を開いて確認してください。

## 2. CSVから俳句データをインポート

`haiku_text,author_name,note_optional,review_note` の列を持つUTF-8 CSVを用意し、以下を実行します。

```bash
python3 scripts/csv_to_json.py your_haiku.csv data/haiku.json
```

## 3. 配布用PDFの生成（Vivliostyle CLI）

Node.js がインストールされた環境で以下を実行すると、`assets/haiku-book.pdf` が生成されます。

```bash
python3 scripts/build_pdf_html.py
npx @vivliostyle/cli build pdf/book.html -o assets/haiku-book.pdf
```

## 4. GitHub Pages への公開

1. 本ディレクトリの内容を GitHub リポジトリの `main` ブランチへプッシュします。
2. リポジトリの **Settings > Pages > Build and deployment** で Source を **GitHub Actions** に設定します。
3. 自動デプロイが完了すると公開URLが発行されます。

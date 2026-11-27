(() => {
  const SEASON_COLORS = [
    [237, 216, 215], // 春の丘
    [207, 227, 212], // 夏の野
    [232, 215, 188], // 秋の森
    [209, 221, 235]  // 冬の谷
  ];

  let CONFIG = {};
  let HAIKU_DATA = [];
  let PAGES = [];
  let isMobile = window.innerWidth <= 768;
  let currentIndex = 0;
  let isAnimating = false;

  const bookWrapper = document.getElementById("bookWrapper");
  const slotLeft = document.getElementById("slotLeft");
  const slotRight = document.getElementById("slotRight");
  const pageIndicator = document.getElementById("pageIndicator");
  const nextBtn = document.getElementById("nextBtn");
  const prevBtn = document.getElementById("prevBtn");
  const tocModal = document.getElementById("tocModal");
  const tocList = document.getElementById("tocList");
  const tocSearch = document.getElementById("tocSearch");
  const jumpForm = document.getElementById("jumpForm");
  const jumpInput = document.getElementById("jumpInput");
  const errorBanner = document.getElementById("errorBanner");

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function interpolateSeasonColor(ratio) {
    const clamped = Math.max(0, Math.min(1, ratio));
    const segments = SEASON_COLORS.length - 1;
    const scaled = clamped * segments;
    const idx = Math.min(Math.floor(scaled), segments - 1);
    const localT = scaled - idx;

    const c1 = SEASON_COLORS[idx];
    const c2 = SEASON_COLORS[idx + 1];
    const r = Math.round(c1[0] + (c2[0] - c1[0]) * localT);
    const g = Math.round(c1[1] + (c2[1] - c1[1]) * localT);
    const b = Math.round(c1[2] + (c2[2] - c1[2]) * localT);
    return `rgb(${r}, ${g}, ${b})`;
  }

  function buildPages(haikuList) {
    const pages = [
      { type: "cover" },
      { type: "blank", label: "表２" }
    ];

    haikuList.forEach((item, idx) => {
      pages.push({ type: "haiku", folio: idx + 1, data: item });
    });

    if (pages.length % 2 === 1) {
      pages.push({ type: "blank", label: "なんか白紙になったページ" });
    }

    pages.push({ type: "colophon", label: "奥付" });
    pages.push({ type: "backcover", label: "裏表紙" });
    return pages;
  }

  function getMaxIndex() {
    return isMobile ? PAGES.length - 1 : PAGES.length / 2;
  }

  function getSpreadPages(spreadIdx) {
    const max = PAGES.length / 2;
    if (spreadIdx === 0) return { left: PAGES[0], right: null };
    if (spreadIdx === max) return { left: null, right: PAGES[PAGES.length - 1] };
    return { left: PAGES[spreadIdx * 2], right: PAGES[spreadIdx * 2 - 1] };
  }

  function updateSeasonalBackground(targetIdx) {
    const totalHaiku = HAIKU_DATA.length;
    if (totalHaiku <= 1) return;

    let ratio = 0;
    if (isMobile) {
      const page = PAGES[targetIdx];
      if (page.type === "cover" || (page.type === "blank" && targetIdx <= 1)) {
        ratio = 0;
      } else if (page.type === "haiku") {
        ratio = (page.folio - 1) / (totalHaiku - 1);
      } else {
        ratio = 1;
      }
    } else {
      const max = PAGES.length / 2;
      if (targetIdx === 0) {
        ratio = 0;
      } else if (targetIdx >= max) {
        ratio = 1;
      } else {
        const { left, right } = getSpreadPages(targetIdx);
        const folios = [right, left].filter((p) => p && p.type === "haiku").map((p) => p.folio);
        if (folios.length > 0) {
          const avgFolio = folios.reduce((a, b) => a + b, 0) / folios.length;
          ratio = (avgFolio - 1) / (totalHaiku - 1);
        } else {
          ratio = targetIdx / max;
        }
      }
    }

    document.documentElement.style.setProperty("--desk-bg", interpolateSeasonColor(ratio));
  }

  function renderPageHTML(page, sideClass = "") {
    if (!page) return `<div class="page empty-slot"></div>`;

    if (page.type === "cover") {
      return `
        <div class="page page-cover">
          <div class="cover-frame">
            <div class="cover-art">
              <img src="${escapeHtml(CONFIG.coverFrontImage)}" alt="${escapeHtml(CONFIG.title)} 表紙" />
            </div>
            <div class="cover-title-area">
              <div class="cover-title">${escapeHtml(CONFIG.title)}</div>
              <div class="cover-subtitle">${escapeHtml(CONFIG.subtitle)}</div>
              <div class="cover-seal">${escapeHtml(CONFIG.sealChar || "句")}</div>
            </div>
          </div>
        </div>`;
    }

    if (page.type === "blank") return `<div class="page"></div>`;

    if (page.type === "colophon") {
      return `
        <div class="page page-colophon">
          <div class="colophon-box">
            <div class="colophon-title">${escapeHtml(CONFIG.title)}</div>
            <div class="colophon-row"><span class="colophon-label">発行日</span><span>${escapeHtml(CONFIG.publishDate)}</span></div>
            <div class="colophon-row"><span class="colophon-label">選者</span><span>${escapeHtml(CONFIG.editor)}</span></div>
            <div class="colophon-row"><span class="colophon-label">公開</span><span>${escapeHtml(CONFIG.publisher)}</span></div>
          </div>
        </div>`;
    }

    if (page.type === "backcover") {
      return `
        <div class="page page-cover">
          <div class="cover-frame">
            <div class="back-cover-meta"><span class="copyright">編：はゃゃ<br>© 2026 Happy Elements K.K</span><br><br>${escapeHtml(CONFIG.copyright)}</div>
          </div>
        </div>`;
    }

    const lines = String(page.data.haiku_text || "").split("/");
    const hasNote = page.data.note_optional && page.data.note_optional.trim() !== "";
    const folioPos = sideClass === "right" ? "folio-right" : "folio-left";

    return `
      <div class="page page-haiku">
        <div class="haiku-upper">
          <div class="haiku-vertical">
            <div class="haiku-lines">
              <div class="haiku-line-1">${escapeHtml(lines[0] || "")}</div>
              <div class="haiku-line-2">${escapeHtml(lines[1] || "")}</div>
              <div class="haiku-line-3">${escapeHtml(lines[2] || "")}</div>
            </div>
            <div class="haiku-author">${escapeHtml(page.data.author_name)}</div>
          </div>
        </div>
        <div class="haiku-lower">
          ${hasNote ? `<div class="author-note">${escapeHtml(page.data.note_optional)}</div>` : ""}
          <div class="review-note">${escapeHtml(page.data.review_note)}</div>
        </div>
        <div class="folio ${folioPos}">${page.folio}</div>
      </div>`;
  }

  function updateControls() {
    const max = getMaxIndex();
    nextBtn.disabled = currentIndex >= max;
    prevBtn.disabled = currentIndex <= 0;

    if (isMobile) {
      const p = PAGES[currentIndex];
      if (p.type === "cover") pageIndicator.textContent = "表紙";
      else if (p.type === "backcover") pageIndicator.textContent = "裏表紙";
      else if (p.type === "colophon") pageIndicator.textContent = "奥付";
      else if (p.type === "blank") pageIndicator.textContent = p.label || "白紙";
      else pageIndicator.textContent = `${p.folio} / ${HAIKU_DATA.length}`;
    } else {
      if (currentIndex === 0) pageIndicator.textContent = "表紙";
      else if (currentIndex === max) pageIndicator.textContent = "裏表紙";
      else {
        const { left, right } = getSpreadPages(currentIndex);
        const rLabel = right?.folio ? `${right.folio}` : (right?.label || "");
        const lLabel = left?.folio ? `${left.folio}` : (left?.label || "");
        pageIndicator.textContent = `${rLabel} – ${lLabel}`;
      }
    }
  }

  function renderCurrent() {
    bookWrapper.classList.toggle("single-view", isMobile);
    if (isMobile) {
      slotLeft.innerHTML = renderPageHTML(PAGES[currentIndex], "left");
      slotRight.innerHTML = "";
    } else {
      const { left, right } = getSpreadPages(currentIndex);
      slotLeft.innerHTML = renderPageHTML(left, "left");
      slotRight.innerHTML = renderPageHTML(right, "right");
    }
    updateSeasonalBackground(currentIndex);
    updateControls();
  }

  function flipTo(targetIndex) {
    const max = getMaxIndex();
    if (isAnimating || targetIndex < 0 || targetIndex > max || targetIndex === currentIndex) return;

    const goingNext = targetIndex > currentIndex;
    isAnimating = true;
    updateSeasonalBackground(targetIndex);

    const leaf = document.createElement("div");
    leaf.className = `flip-leaf ${goingNext ? "from-left" : "from-right"}`;

    const front = document.createElement("div");
    front.className = "flip-face flip-face-front";
    const back = document.createElement("div");
    back.className = "flip-face flip-face-back";

    if (isMobile) {
      front.innerHTML = renderPageHTML(PAGES[currentIndex], "left");
      back.innerHTML = renderPageHTML(PAGES[targetIndex], "left");
      slotLeft.innerHTML = renderPageHTML(PAGES[targetIndex], "left");
    } else {
      const curr = getSpreadPages(currentIndex);
      const next = getSpreadPages(targetIndex);
      if (goingNext) {
        front.innerHTML = renderPageHTML(curr.left, "left");
        back.innerHTML = renderPageHTML(next.right, "right");
        slotLeft.innerHTML = renderPageHTML(next.left, "left");
      } else {
        front.innerHTML = renderPageHTML(curr.right, "right");
        back.innerHTML = renderPageHTML(next.left, "left");
        slotRight.innerHTML = renderPageHTML(next.right, "right");
      }
    }

    leaf.appendChild(front);
    leaf.appendChild(back);
    bookWrapper.appendChild(leaf);

    leaf.style.transform = "rotateY(0deg)";
    leaf.getBoundingClientRect();
    leaf.style.transition = `transform var(--flip-duration) cubic-bezier(0.32, 0.08, 0.24, 1)`;
    leaf.style.transform = goingNext ? "rotateY(180deg)" : "rotateY(-180deg)";

    setTimeout(() => {
      currentIndex = targetIndex;
      leaf.remove();
      renderCurrent();
      isAnimating = false;
    }, 640);
  }

  function jumpToPageIndex(pageIdx) {
    if (isMobile) {
      currentIndex = pageIdx;
    } else {
      if (pageIdx === 0) currentIndex = 0;
      else if (pageIdx === PAGES.length - 1) currentIndex = PAGES.length / 2;
      else currentIndex = Math.ceil(pageIdx / 2);
    }
    renderCurrent();
  }

  function renderToc(filterText = "") {
    const q = filterText.trim().toLowerCase();
    tocList.innerHTML = "";
    PAGES.forEach((p, pageIdx) => {
      let label = "";
      if (p.type === "cover") label = "表紙";
      else if (p.type === "haiku") label = `${p.data.haiku_text.replace(/\//g, " ")} — ${p.data.author_name}`;
      else if (p.type === "colophon") label = "奥付";
      else if (p.type === "backcover") label = "裏表紙";
      else return;

      if (q && !label.toLowerCase().includes(q)) return;

      const li = document.createElement("li");
      li.className = "toc-item";
      li.innerHTML = `<span>${escapeHtml(label)}</span><span class="toc-page">${p.folio ? p.folio + "頁" : ""}</span>`;
      li.addEventListener("click", () => {
        tocModal.classList.remove("open");
        jumpToPageIndex(pageIdx);
      });
      tocList.appendChild(li);
    });
  }

  function bindEvents() {
    document.getElementById("hitLeft").addEventListener("click", () => flipTo(currentIndex + 1));
    document.getElementById("hitRight").addEventListener("click", () => flipTo(currentIndex - 1));
    nextBtn.addEventListener("click", () => flipTo(currentIndex + 1));
    prevBtn.addEventListener("click", () => flipTo(currentIndex - 1));

    window.addEventListener("keydown", (e) => {
      if (tocModal.classList.contains("open")) return;
      if (e.key === "ArrowLeft") flipTo(currentIndex + 1);
      if (e.key === "ArrowRight") flipTo(currentIndex - 1);
    });

    let touchStartX = 0;
    const stage = document.getElementById("stage");
    stage.addEventListener("touchstart", (e) => {
      touchStartX = e.changedTouches[0].clientX;
    }, { passive: true });

    stage.addEventListener("touchend", (e) => {
      const dx = e.changedTouches[0].clientX - touchStartX;
      if (Math.abs(dx) < 36) return;
      if (dx > 0) flipTo(currentIndex + 1);
      else flipTo(currentIndex - 1);
    }, { passive: true });

    window.addEventListener("resize", () => {
      const nextMobile = window.innerWidth <= 768;
      if (nextMobile !== isMobile) {
        isMobile = nextMobile;
        currentIndex = 0;
        renderCurrent();
      }
    });

    document.getElementById("tocBtn").addEventListener("click", () => {
      tocSearch.value = "";
      renderToc();
      tocModal.classList.add("open");
    });
    document.getElementById("closeTocBtn").addEventListener("click", () => tocModal.classList.remove("open"));
    tocModal.addEventListener("click", (e) => {
      if (e.target === tocModal) tocModal.classList.remove("open");
    });

    tocSearch.addEventListener("input", (e) => renderToc(e.target.value));

    jumpForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const folio = parseInt(jumpInput.value, 10);
      if (!folio || folio < 1 || folio > HAIKU_DATA.length) return;
      const pageIdx = PAGES.findIndex((p) => p.type === "haiku" && p.folio === folio);
      if (pageIdx !== -1) {
        tocModal.classList.remove("open");
        jumpToPageIndex(pageIdx);
      }
    });
  }

  async function init() {
    try {
      const [cfgRes, dataRes] = await Promise.all([
        fetch("./data/config.json"),
        fetch("./data/haiku.json")
      ]);
      if (!cfgRes.ok || !dataRes.ok) throw new Error("データファイルの読み込みに失敗しました。");

      CONFIG = await cfgRes.json();
      HAIKU_DATA = await dataRes.json();
      PAGES = buildPages(HAIKU_DATA);

      document.title = `${CONFIG.title} — ${CONFIG.subtitle}`;
      document.getElementById("topbarTitle").textContent = `${CONFIG.title} ${CONFIG.subtitle}`;
      document.getElementById("pdfBtn").href = CONFIG.pdfPath;
      jumpInput.max = HAIKU_DATA.length;

      bindEvents();
      renderCurrent();
    } catch (err) {
      bookWrapper.hidden = true;
      errorBanner.hidden = false;
      errorBanner.textContent = "データの読み込みに失敗しました。てへっ";
      console.error(err);
    }
  }

  init();
})();

(function () {
  const storageKey = "jasonSiteContent";
  const dbName = "jasonSiteMedia";
  const storeName = "files";

  function escapeHtml(value) {
    return String(value || "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function slug(value, index) {
    const base = String(value || "")
      .trim()
      .toLowerCase()
      .replace(/[^\w\u4e00-\u9fa5]+/g, "-")
      .replace(/^-+|-+$/g, "");
    return base || `item-${index + 1}`;
  }

  function normalizeContent(raw) {
    const fallback = window.SITE_DEFAULT_CONTENT || { articles: [], media: [] };
    const source = raw || fallback;
    return {
      articles: (Array.isArray(source.articles) ? source.articles : fallback.articles).map((article, index) => ({
        id: article.id || slug(article.title, index),
        body: article.body || "",
        url: article.url || "",
        ...article
      })),
      media: (Array.isArray(source.media) ? source.media : fallback.media).map((item, index) => ({
        id: item.id || slug(item.title, index),
        url: item.url || "",
        ...item
      }))
    };
  }

  async function getContent() {
    if (location.protocol !== "file:") {
      try {
        const response = await fetch("/api/content", { credentials: "same-origin" });
        if (response.ok) return normalizeContent(await response.json());
      } catch (error) {
        console.warn("Cloud content unavailable, using local fallback.", error);
      }
    }

    try {
      const saved = localStorage.getItem(storageKey);
      if (!saved) return normalizeContent();
      return normalizeContent(JSON.parse(saved));
    } catch (error) {
      return normalizeContent();
    }
  }

  function openMediaDb() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(dbName, 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore(storeName);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function getMediaFile(fileId) {
    if (!fileId) return null;
    const db = await openMediaDb();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, "readonly");
      const request = transaction.objectStore(storeName).get(fileId);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
      transaction.oncomplete = () => db.close();
    });
  }

  function externalAttrs(url) {
    return /^https?:\/\//.test(url || "") ? ' target="_blank" rel="noopener"' : "";
  }

  function articleUrl(article) {
    if (article.url && article.url !== "#") return article.url;
    return `article.html?id=${encodeURIComponent(article.id)}`;
  }

  function articleLink(article) {
    const url = articleUrl(article);
    return `<a href="${escapeHtml(url)}"${externalAttrs(url)}>${escapeHtml(article.title)}</a>`;
  }

  function renderParagraphs(body) {
    const text = String(body || "").trim();
    if (!text) return "";
    const inline = value => escapeHtml(value)
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.+?)\*/g, "<em>$1</em>");
    const blocks = text.split(/\n{2,}/);
    return blocks.map(block => {
      const trimmed = block.trim();
      if (!trimmed || /^-{3,}$/.test(trimmed)) return "";

      if (/^```/.test(trimmed)) {
        const code = trimmed.replace(/^```[^\n]*\n?/, "").replace(/\n?```$/, "");
        return `<pre><code>${escapeHtml(code)}</code></pre>`;
      }

      const heading = /^(#{2,4})\s+(.+)$/.exec(trimmed);
      if (heading) {
        const level = Math.min(heading[1].length, 4);
        return `<h${level}>${inline(heading[2])}</h${level}>`;
      }

      const quoteLines = trimmed.split("\n").filter(line => /^>\s?/.test(line));
      if (quoteLines.length && quoteLines.length === trimmed.split("\n").length) {
        return `<blockquote>${quoteLines.map(line => inline(line.replace(/^>\s?/, ""))).join("<br/>")}</blockquote>`;
      }

      const lines = trimmed.split("\n");
      if (lines.length >= 2 && lines.every(line => /^\s*[-*]\s+/.test(line))) {
        return `<ul>${lines.map(line => `<li>${inline(line.replace(/^\s*[-*]\s+/, ""))}</li>`).join("")}</ul>`;
      }
      if (lines.length >= 2 && lines.every(line => /^\s*\d+\.\s+/.test(line))) {
        return `<ol>${lines.map(line => `<li>${inline(line.replace(/^\s*\d+\.\s+/, ""))}</li>`).join("")}</ol>`;
      }
      if (lines.length >= 2 && lines.every(line => /^\s*\|.*\|\s*$/.test(line))) {
        const rows = lines
          .filter(line => !/^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line))
          .map(line => line.trim().replace(/^\||\|$/g, "").split("|").map(cell => inline(cell.trim())));
        if (rows.length) {
          const [head, ...bodyRows] = rows;
          return `<table><thead><tr>${head.map(cell => `<th>${cell}</th>`).join("")}</tr></thead><tbody>${bodyRows.map(row => `<tr>${row.map(cell => `<td>${cell}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
        }
      }

      return `<p>${inline(trimmed).replaceAll("\n", "<br/>")}</p>`;
    }).join("");
  }

  function renderHomeArticles(articles) {
    const layout = document.querySelector(".featured-layout");
    if (!layout || !articles.length) return;

    const lead = articles[0];
    const rows = articles.slice(1, 4);
    layout.innerHTML = `
      <article class="article-card article-card-large">
        <span class="tag">${escapeHtml(lead.categoryLabel)}</span>
        <h3>${articleLink(lead)}</h3>
        <p>${escapeHtml(lead.summary)}</p>
        <div class="meta">
          <span>${escapeHtml(lead.date)}</span>
          <span>${escapeHtml(lead.readTime)}</span>
        </div>
      </article>
      <div class="article-stack">
        ${rows.map(article => `
          <article class="article-row">
            <span>${escapeHtml(article.categoryLabel)}</span>
            <h3>${articleLink(article)}</h3>
            <p>${escapeHtml(article.summary)}</p>
          </article>
        `).join("")}
      </div>
    `;
  }

  function renderWritingList(articles) {
    const list = document.getElementById("list");
    if (!list || !articles.length) return;

    list.innerHTML = articles.map((article, index) => `
      <article class="writing-item" data-cat="${escapeHtml(article.category)}" id="${index === 0 ? escapeHtml(article.category) : ""}">
        <div class="date">${escapeHtml(article.date)}</div>
        <div class="body">
          <h3>${articleLink(article)}</h3>
          <p>${escapeHtml(article.summary)}</p>
        </div>
        <div class="category">${escapeHtml(article.categoryLabel)}</div>
      </article>
    `).join("");
  }

  async function renderPlayer(item, className) {
    if (item.filePath) {
      const isVideo = /^video\//.test(item.mimeType || "");
      if (isVideo) {
        return `<div class="${className} has-upload"><video controls src="${escapeHtml(item.filePath)}"></video></div>`;
      }
      return `<div class="${className} has-upload"><audio controls src="${escapeHtml(item.filePath)}"></audio></div>`;
    }

    const file = await getMediaFile(item.fileId);
    if (!file) {
      return `
        <div class="${className}">
          <div class="media-play" aria-hidden="true"></div>
          <div class="media-wave">
            <span></span><span></span><span></span><span></span><span></span>
          </div>
        </div>
      `;
    }

    const src = URL.createObjectURL(file.blob);
    const isVideo = /^video\//.test(file.mimeType || item.mimeType || "");
    if (isVideo) {
      return `<div class="${className} has-upload"><video controls src="${src}"></video></div>`;
    }
    return `<div class="${className} has-upload"><audio controls src="${src}"></audio></div>`;
  }

  function mediaWrapperOpen(item, className) {
    const url = item.url || "";
    if (item.fileId || !url || url === "#") return `<article class="${className}">`;
    return `<a class="${className}" href="${escapeHtml(url)}"${externalAttrs(url)}>`;
  }

  function mediaWrapperClose(item) {
    const url = item.url || "";
    return item.fileId || !url || url === "#" ? "</article>" : "</a>";
  }

  async function renderMedia(media) {
    const grid = document.querySelector(".media-grid");
    if (!grid || !media.length) return;

    const lead = media[0];
    const rows = media.slice(1);
    grid.innerHTML = `
      ${mediaWrapperOpen(lead, "media-feature")}
        ${await renderPlayer(lead, "media-frame")}
        <div class="media-copy">
          <span class="media-type">${escapeHtml(lead.type)}</span>
          <h3>${escapeHtml(lead.title)}</h3>
          <p>${escapeHtml(lead.summary)}</p>
          <div class="media-meta">
            <span>${escapeHtml(lead.detail)}</span>
            <span>${escapeHtml(lead.fileName || lead.status)}</span>
          </div>
        </div>
      ${mediaWrapperClose(lead)}
      <div class="media-list">
        ${(await Promise.all(rows.map(async item => `
          ${mediaWrapperOpen(item, "media-item")}
            <span class="media-type">${escapeHtml(item.type)}</span>
            <h3>${escapeHtml(item.title)}</h3>
            <p>${escapeHtml(item.summary)}</p>
            ${item.fileId ? await renderPlayer(item, "media-inline-player") : ""}
            <div class="media-meta">
              <span>${escapeHtml(item.detail)}</span>
              <span>${escapeHtml(item.fileName || item.status)}</span>
            </div>
          ${mediaWrapperClose(item)}
        `))).join("")}
      </div>
    `;
  }

  function renderArticlePage(articles) {
    const container = document.getElementById("article-detail");
    if (!container) return;

    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");
    const article = articles.find(item => item.id === id) || articles[0];
    if (!article) return;

    document.title = `${article.title} · 厨子邓 · Jason Deng`;
    container.innerHTML = `
      <div class="article-detail-meta">
        <span>${escapeHtml(article.categoryLabel)}</span>
        <span>${escapeHtml(article.date)}</span>
        <span>${escapeHtml(article.readTime)}</span>
      </div>
      <h1>${escapeHtml(article.title)}</h1>
      <p class="lede">${escapeHtml(article.summary)}</p>
      <article class="prose article-body">
        ${renderParagraphs(article.body) || `<p>${escapeHtml(article.summary)}</p>`}
      </article>
      <div class="article-detail-actions">
        <a href="writing.html" class="btn btn-ghost">返回文章列表</a>
      </div>
    `;
  }

  async function init() {
    const content = await getContent();
    renderHomeArticles(content.articles);
    renderWritingList(content.articles);
    renderArticlePage(content.articles);
    await renderMedia(content.media);
  }

  init();
})();

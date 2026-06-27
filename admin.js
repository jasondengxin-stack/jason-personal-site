(function () {
  const contentKey = "jasonSiteContent";
  const authKey = "jasonAdminAuth";
  const sessionKey = "jasonAdminSession";
  const dbName = "jasonSiteMedia";
  const storeName = "files";
  const categoryLabels = {
    ai: "AI 思考",
    culture: "文明探索",
    reading: "读书笔记",
    essays: "随笔反思"
  };

  let content = loadContent();
  let activeArticleIndex = 0;
  let activeMediaIndex = 0;
  let pendingMediaFile = null;
  const cloudMode = location.protocol !== "file:";

  const $ = (selector) => document.querySelector(selector);

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function slug(value, fallback) {
    const base = String(value || "")
      .trim()
      .toLowerCase()
      .replace(/[^\w\u4e00-\u9fa5]+/g, "-")
      .replace(/^-+|-+$/g, "");
    return base || fallback;
  }

  function normalize(raw) {
    const fallback = window.SITE_DEFAULT_CONTENT || { articles: [], media: [] };
    const source = raw || fallback;
    return {
      articles: (Array.isArray(source.articles) ? source.articles : []).map((article, index) => ({
        id: article.id || slug(article.title, `article-${index + 1}`),
        body: article.body || "",
        url: article.url || "",
        ...article
      })),
      media: (Array.isArray(source.media) ? source.media : []).map((item, index) => ({
        id: item.id || slug(item.title, `media-${index + 1}`),
        url: item.url || "",
        ...item
      }))
    };
  }

  function loadContent() {
    try {
      const saved = localStorage.getItem(contentKey);
      if (saved) return normalize(JSON.parse(saved));
    } catch (error) {
      localStorage.removeItem(contentKey);
    }
    return normalize(clone(window.SITE_DEFAULT_CONTENT || { articles: [], media: [] }));
  }

  async function loadCloudContent() {
    const response = await fetch("/api/content", { credentials: "same-origin" });
    if (!response.ok) throw new Error("无法读取云端内容");
    content = normalize(await response.json());
  }

  async function persistCloudContent() {
    const response = await fetch("/api/content", {
      method: "PUT",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(content)
    });
    if (!response.ok) throw new Error("云端保存失败");
  }

  async function saveContent(message) {
    if (cloudMode) {
      try {
        await persistCloudContent();
      } catch (error) {
        toast(error.message || "云端保存失败，请重新登录后再试。");
        return;
      }
    } else {
      localStorage.setItem(contentKey, JSON.stringify(content));
    }
    renderAll();
    toast(message || (cloudMode ? "已保存到云端，所有设备都会同步更新。" : "已保存。刷新首页或文章页即可看到更新。"));
  }

  function openMediaDb() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(dbName, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(storeName);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function putMediaFile(fileId, file) {
    const db = await openMediaDb();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, "readwrite");
      transaction.objectStore(storeName).put({
        blob: file,
        name: file.name,
        mimeType: file.type,
        size: file.size,
        updatedAt: new Date().toISOString()
      }, fileId);
      transaction.oncomplete = () => {
        db.close();
        resolve();
      };
      transaction.onerror = () => reject(transaction.error);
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

  async function deleteMediaFile(fileId) {
    if (!fileId) return;
    const db = await openMediaDb();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, "readwrite");
      transaction.objectStore(storeName).delete(fileId);
      transaction.oncomplete = () => {
        db.close();
        resolve();
      };
      transaction.onerror = () => reject(transaction.error);
    });
  }

  async function sha256(value) {
    const buffer = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
    return Array.from(new Uint8Array(buffer))
      .map(byte => byte.toString(16).padStart(2, "0"))
      .join("");
  }

  function getAuth() {
    try {
      return JSON.parse(localStorage.getItem(authKey));
    } catch (error) {
      return null;
    }
  }

  function isLoggedIn() {
    return sessionStorage.getItem(sessionKey) === "active";
  }

  async function showConsole() {
    $("#admin-login").hidden = true;
    $("#admin-console").hidden = false;
    if (cloudMode) {
      try {
        await loadCloudContent();
      } catch (error) {
        toast("云端内容读取失败。");
      }
    }
    renderAll();
  }

  function showLogin() {
    if (cloudMode) {
      $("#login-hint").textContent = "请输入服务器环境变量 ADMIN_PASSWORD 设置的管理员密码。";
      $("#login-submit").textContent = "进入云端后台";
      $("#admin-login").hidden = false;
      $("#admin-console").hidden = true;
      return;
    }

    const auth = getAuth();
    $("#login-hint").textContent = auth
      ? "请输入你设置过的管理员密码。"
      : "第一次使用时，请先设置一个管理员密码。密码只保存在当前浏览器。";
    $("#login-submit").textContent = auth ? "进入后台" : "设置密码并进入";
    $("#admin-login").hidden = false;
    $("#admin-console").hidden = true;
  }

  function toast(message) {
    const el = $("#admin-toast");
    el.textContent = message;
    el.classList.add("show");
    window.setTimeout(() => el.classList.remove("show"), 2600);
  }

  function articleTemplate() {
    const id = `article-${Date.now()}`;
    return {
      id,
      title: "新文章标题",
      summary: "写一段文章摘要，说明它讨论的问题和读者能获得什么。",
      body: "在这里写完整正文。\n\n空一行会变成新的段落。你可以先把草稿从 Obsidian、备忘录或公众号编辑器粘贴进来。",
      category: "ai",
      categoryLabel: "AI 思考",
      date: "2026 · 05 · 24",
      readTime: "10 分钟阅读",
      url: ""
    };
  }

  function mediaTemplate() {
    return {
      id: `media-${Date.now()}`,
      type: "音频札记",
      title: "新的音频或视频标题",
      summary: "写一段内容简介，说明这一期讲什么。",
      detail: "音频 · 10 分钟",
      status: "待发布",
      url: ""
    };
  }

  function safeText(value) {
    return String(value || "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    }[char]));
  }

  function renderList(items, target, activeIndex, type) {
    target.innerHTML = items.map((item, index) => `
      <button type="button" class="admin-list-item ${index === activeIndex ? "active" : ""}" data-index="${index}">
        <strong>${safeText(item.title)}</strong>
        <span>${safeText(item.categoryLabel || item.type)} · ${safeText(item.date || item.detail || "未设置")}</span>
      </button>
    `).join("");

    target.querySelectorAll(".admin-list-item").forEach(button => {
      button.addEventListener("click", () => {
        if (type === "article") {
          activeArticleIndex = Number(button.dataset.index);
          renderArticles();
        } else {
          activeMediaIndex = Number(button.dataset.index);
          pendingMediaFile = null;
          renderMedia();
        }
      });
    });
  }

  function renderArticles() {
    renderList(content.articles, $("#article-list"), activeArticleIndex, "article");
    fillArticleForm();
  }

  function renderMedia() {
    renderList(content.media, $("#media-list"), activeMediaIndex, "media");
    fillMediaForm();
  }

  function fillArticleForm() {
    const article = content.articles[activeArticleIndex] || articleTemplate();
    $("#article-index").value = activeArticleIndex;
    $("#article-title").value = article.title || "";
    $("#article-summary").value = article.summary || "";
    $("#article-category").value = article.category || "ai";
    $("#article-date").value = article.date || "";
    $("#article-readtime").value = article.readTime || "";
    $("#article-url").value = article.url || "";
    $("#article-body").value = article.body || "";
    $("#preview-article").href = `article.html?id=${encodeURIComponent(article.id)}`;
  }

  async function fillMediaForm() {
    const item = content.media[activeMediaIndex] || mediaTemplate();
    $("#media-index").value = activeMediaIndex;
    $("#media-type").value = item.type || "";
    $("#media-title").value = item.title || "";
    $("#media-summary").value = item.summary || "";
    $("#media-detail").value = item.detail || "";
    $("#media-status").value = item.status || "";
    $("#media-url").value = item.url || "";
    $("#media-file").value = "";

    const status = $("#media-file-status");
    const preview = $("#media-preview");
    preview.innerHTML = "";

    if (item.filePath) {
      status.textContent = `已上传到云端：${item.fileName || "音视频文件"}`;
      const isVideo = /^video\//.test(item.mimeType || "");
      preview.innerHTML = isVideo
        ? `<video controls src="${item.filePath}"></video>`
        : `<audio controls src="${item.filePath}"></audio>`;
      return;
    }

    if (!item.fileId) {
      status.textContent = "尚未上传文件。也可以只填写外部发布链接。";
      return;
    }

    status.textContent = `已上传：${item.fileName || "音视频文件"}`;
    const stored = await getMediaFile(item.fileId);
    if (!stored) {
      status.textContent = "文件记录存在，但当前浏览器没有找到文件数据。";
      return;
    }
    const src = URL.createObjectURL(stored.blob);
    const isVideo = /^video\//.test(stored.mimeType || item.mimeType || "");
    preview.innerHTML = isVideo
      ? `<video controls src="${src}"></video>`
      : `<audio controls src="${src}"></audio>`;
  }

  function renderDataPreview() {
    $("#data-preview").value = JSON.stringify(content, null, 2);
  }

  function renderAll() {
    if (!$("#admin-console").hidden) {
      activeArticleIndex = Math.min(activeArticleIndex, Math.max(content.articles.length - 1, 0));
      activeMediaIndex = Math.min(activeMediaIndex, Math.max(content.media.length - 1, 0));
      renderArticles();
      renderMedia();
      renderDataPreview();
    }
  }

  $("#login-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const password = $("#admin-password").value;
    const submitBtn = $("#login-submit");
    const originalLabel = submitBtn.textContent;

    // 临时锁住按钮，给出"正在尝试"反馈
    submitBtn.disabled = true;
    submitBtn.textContent = "正在登录…";

    try {
      if (cloudMode) {
        let response;
        try {
          response = await fetch("/api/login", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ password })
          });
        } catch (networkError) {
          console.error("[admin] 登录请求网络异常:", networkError);
          toast("无法连接到服务器，请确认 server.mjs 已启动。");
          return;
        }

        if (response.status === 401) {
          toast("密码不正确。");
          return;
        }
        if (response.status === 404) {
          toast("登录接口 404：请确认 /api 已反向代理到 Node 服务。");
          return;
        }
        if (!response.ok) {
          toast(`服务器返回 ${response.status}，请查看 server 日志。`);
          return;
        }
        $("#admin-password").value = "";
        await showConsole();
        return;
      }

      const auth = getAuth();
      const hash = await sha256(password);

      if (!auth) {
        localStorage.setItem(authKey, JSON.stringify({ hash, createdAt: new Date().toISOString() }));
        sessionStorage.setItem(sessionKey, "active");
        $("#admin-password").value = "";
        showConsole();
        toast("管理员密码已设置。");
        return;
      }

      if (hash === auth.hash) {
        sessionStorage.setItem(sessionKey, "active");
        $("#admin-password").value = "";
        showConsole();
        return;
      }

      toast("密码不正确。");
    } catch (error) {
      console.error("[admin] 登录处理异常:", error);
      toast(error.message || "登录失败，请打开浏览器控制台查看详情。");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = originalLabel;
    }
  });

  $("#logout-btn").addEventListener("click", () => {
    if (cloudMode) {
      fetch("/api/logout", { method: "POST", credentials: "same-origin" }).finally(showLogin);
      return;
    }
    sessionStorage.removeItem(sessionKey);
    showLogin();
  });

  document.querySelectorAll(".admin-tab").forEach(tab => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".admin-tab").forEach(item => item.classList.remove("active"));
      document.querySelectorAll(".admin-section").forEach(item => item.classList.remove("active"));
      tab.classList.add("active");
      $(`#tab-${tab.dataset.tab}`).classList.add("active");
    });
  });

  $("#new-article").addEventListener("click", () => {
    content.articles.unshift(articleTemplate());
    activeArticleIndex = 0;
    saveContent("已新增文章，可以开始编辑正文。");
  });

  $("#article-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const category = $("#article-category").value;
    const current = content.articles[activeArticleIndex] || articleTemplate();
    content.articles[activeArticleIndex] = {
      ...current,
      title: $("#article-title").value.trim(),
      summary: $("#article-summary").value.trim(),
      body: $("#article-body").value.trim(),
      category,
      categoryLabel: categoryLabels[category],
      date: $("#article-date").value.trim(),
      readTime: $("#article-readtime").value.trim(),
      url: $("#article-url").value.trim()
    };
    saveContent();
  });

  $("#delete-article").addEventListener("click", () => {
    if (!content.articles.length) return;
    if (!confirm("确定删除这篇文章吗？")) return;
    content.articles.splice(activeArticleIndex, 1);
    activeArticleIndex = Math.max(activeArticleIndex - 1, 0);
    saveContent();
  });

  $("#new-media").addEventListener("click", () => {
    content.media.unshift(mediaTemplate());
    activeMediaIndex = 0;
    pendingMediaFile = null;
    saveContent("已新增影音条目，可以上传音频或视频文件。");
  });

  $("#media-file").addEventListener("change", (event) => {
    pendingMediaFile = event.target.files[0] || null;
    if (!pendingMediaFile) return;
    $("#media-file-status").textContent = `待保存：${pendingMediaFile.name}`;
    const src = URL.createObjectURL(pendingMediaFile);
    const isVideo = /^video\//.test(pendingMediaFile.type);
    $("#media-preview").innerHTML = isVideo
      ? `<video controls src="${src}"></video>`
      : `<audio controls src="${src}"></audio>`;
  });

  $("#media-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const current = content.media[activeMediaIndex] || mediaTemplate();

    content.media[activeMediaIndex] = {
      ...current,
      type: $("#media-type").value.trim(),
      title: $("#media-title").value.trim(),
      summary: $("#media-summary").value.trim(),
      detail: $("#media-detail").value.trim(),
      status: $("#media-status").value.trim(),
      url: $("#media-url").value.trim()
    };

    if (cloudMode) {
      await persistCloudContent();
      if (pendingMediaFile) {
        const form = new FormData();
        form.append("file", pendingMediaFile);
        const response = await fetch(`/api/media/${encodeURIComponent(content.media[activeMediaIndex].id)}/file`, {
          method: "POST",
          credentials: "same-origin",
          body: form
        });
        if (!response.ok) {
          toast("文件上传失败，请检查文件大小或重新登录。");
          return;
        }
      }
      pendingMediaFile = null;
      await loadCloudContent();
      renderAll();
      toast("已保存到云端，手机和电脑都会同步更新。");
      return;
    }

    let fileFields = {};
    if (pendingMediaFile) {
      const fileId = current.fileId || `media-file-${Date.now()}`;
      await putMediaFile(fileId, pendingMediaFile);
      fileFields = {
        fileId,
        fileName: pendingMediaFile.name,
        mimeType: pendingMediaFile.type,
        fileSize: pendingMediaFile.size
      };
      content.media[activeMediaIndex] = {
        ...content.media[activeMediaIndex],
        ...fileFields
      };
    }
    pendingMediaFile = null;
    saveContent();
  });

  $("#remove-media-file").addEventListener("click", async () => {
    const current = content.media[activeMediaIndex];
    if (!current || (!current.fileId && !current.filePath)) return;
    if (!confirm("确定移除这个音视频文件吗？文字信息会保留。")) return;

    if (cloudMode) {
      const response = await fetch(`/api/media/${encodeURIComponent(current.id)}/file`, {
        method: "DELETE",
        credentials: "same-origin"
      });
      if (!response.ok) {
        toast("云端文件移除失败。");
        return;
      }
      await loadCloudContent();
      pendingMediaFile = null;
      renderAll();
      toast("云端音视频文件已移除。");
      return;
    }

    await deleteMediaFile(current.fileId);
    delete current.fileId;
    delete current.fileName;
    delete current.mimeType;
    delete current.fileSize;
    pendingMediaFile = null;
    saveContent("音视频文件已移除。");
  });

  $("#delete-media").addEventListener("click", async () => {
    if (!content.media.length) return;
    if (!confirm("确定删除这条影音内容吗？")) return;
    const current = content.media[activeMediaIndex];
    if (cloudMode && current && current.filePath) {
      await fetch(`/api/media/${encodeURIComponent(current.id)}/file`, {
        method: "DELETE",
        credentials: "same-origin"
      });
    } else {
      await deleteMediaFile(current && current.fileId);
    }
    content.media.splice(activeMediaIndex, 1);
    activeMediaIndex = Math.max(activeMediaIndex - 1, 0);
    pendingMediaFile = null;
    saveContent();
  });

  $("#export-data").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(content, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "jason-site-content.json";
    link.click();
    URL.revokeObjectURL(url);
  });

  $("#import-data").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      const imported = normalize(JSON.parse(await file.text()));
      if (!Array.isArray(imported.articles) || !Array.isArray(imported.media)) {
        throw new Error("invalid content");
      }
      content = imported;
      pendingMediaFile = null;
      saveContent();
    } catch (error) {
      toast("导入失败，请检查 JSON 格式。");
    }
    event.target.value = "";
  });

  $("#reset-data").addEventListener("click", () => {
    if (!confirm("确定恢复默认内容吗？当前本地修改会被覆盖。")) return;
    content = normalize(clone(window.SITE_DEFAULT_CONTENT || { articles: [], media: [] }));
    pendingMediaFile = null;
    saveContent();
  });

  $("#change-password").addEventListener("click", async () => {
    if (cloudMode) {
      toast("云端密码请在服务器环境变量 ADMIN_PASSWORD 中修改。");
      return;
    }
    const next = prompt("请输入新的管理员密码：");
    if (!next) return;
    localStorage.setItem(authKey, JSON.stringify({
      hash: await sha256(next),
      updatedAt: new Date().toISOString()
    }));
    toast("密码已修改。");
  });

  async function init() {
    if (cloudMode) {
      try {
        const response = await fetch("/api/session", { credentials: "same-origin" });
        const session = response.ok ? await response.json() : { authenticated: false };
        if (session.authenticated) {
          await showConsole();
        } else {
          showLogin();
        }
      } catch (error) {
        showLogin();
      }
      return;
    }

    if (isLoggedIn()) {
      await showConsole();
    } else {
      showLogin();
    }
  }

  init();
})();

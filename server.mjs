// 厨子邓 · Jason Deng — 个人站云端后台
// 一个最小可用的 Node 服务：静态托管 + 文章/影音云端读写 + 文件上传 + 管理员会话
//
// 依赖：express, express-session, multer
// 环境变量：
//   PORT            （可选，默认 3000）
//   ADMIN_PASSWORD  （必填，后台登录密码）
//   SESSION_SECRET  （必填，至少 32 字符的随机字符串）
//   BAIDU_OCR_API_KEY     （可选，智行核查助手截图 OCR）
//   BAIDU_OCR_SECRET_KEY  （可选，智行核查助手截图 OCR）

import express from "express";
import session from "express-session";
import multer from "multer";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import crypto from "node:crypto";
import https from "node:https";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ---------- 配置 ----------
const PORT = Number(process.env.PORT) || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const BAIDU_OCR_API_KEY = process.env.BAIDU_OCR_API_KEY || "";
const BAIDU_OCR_SECRET_KEY = process.env.BAIDU_OCR_SECRET_KEY || "";
const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  // 仅当未设置时，给一个进程内随机值，避免开发期完全启动不了；
  // 这种情况下重启服务会让所有 session 失效，生产请务必设置。
  crypto.randomBytes(48).toString("hex");

if (!ADMIN_PASSWORD) {
  console.error(
    "[server] 未设置 ADMIN_PASSWORD 环境变量。请通过 .env 或启动命令注入：" +
      "ADMIN_PASSWORD=你的密码 npm start"
  );
  process.exit(1);
}
if (!process.env.SESSION_SECRET) {
  console.warn(
    "[server] 警告：未设置 SESSION_SECRET，已临时生成随机值。重启会失效，生产请配置。"
  );
}

const DATA_DIR = path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "content.json");
const UPLOADS_DIR = path.join(__dirname, "uploads");
const MAX_UPLOAD_BYTES = 500 * 1024 * 1024; // 500MB
let baiduOcrTokenCache = { token: "", expiresAt: 0 };

// 兜底默认内容（首启时若 data/content.json 不存在）
const FALLBACK_CONTENT = { articles: [], media: [] };

// ---------- 工具函数 ----------
async function ensureDirs() {
  await fsp.mkdir(DATA_DIR, { recursive: true });
  await fsp.mkdir(UPLOADS_DIR, { recursive: true });
  try {
    await fsp.access(DATA_FILE);
  } catch {
    await fsp.writeFile(
      DATA_FILE,
      JSON.stringify(FALLBACK_CONTENT, null, 2),
      "utf8"
    );
  }
}

async function readContent() {
  try {
    const raw = await fsp.readFile(DATA_FILE, "utf8");
    const data = JSON.parse(raw);
    return {
      articles: Array.isArray(data.articles) ? data.articles : [],
      media: Array.isArray(data.media) ? data.media : []
    };
  } catch (error) {
    console.warn("[server] 读取 content.json 失败，使用空内容：", error.message);
    return { ...FALLBACK_CONTENT };
  }
}

// 原子写：先写 tmp 再 rename，避免半写损坏
async function writeContent(data) {
  const safe = {
    articles: Array.isArray(data.articles) ? data.articles : [],
    media: Array.isArray(data.media) ? data.media : []
  };
  const tmp = DATA_FILE + ".tmp";
  await fsp.writeFile(tmp, JSON.stringify(safe, null, 2), "utf8");
  await fsp.rename(tmp, DATA_FILE);
  return safe;
}

function safeFilename(name) {
  // 去掉路径分隔符，保留扩展名；中文/Unicode 允许保留
  const base = String(name || "file").replace(/[\\/]+/g, "_").trim();
  return base.length ? base : "file";
}

// 按时间常数比较密码，避免时序攻击
function passwordMatches(input) {
  const a = Buffer.from(String(input || ""), "utf8");
  const b = Buffer.from(ADMIN_PASSWORD, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function requireAuth(req, res, next) {
  if (req.session && req.session.authenticated) return next();
  return res.status(401).json({ error: "unauthorized" });
}

function requestJson(url, options = {}) {
  return new Promise((resolve, reject) => {
    const req = https.request(url, options, (response) => {
      let raw = "";
      response.setEncoding("utf8");
      response.on("data", (chunk) => {
        raw += chunk;
      });
      response.on("end", () => {
        try {
          resolve({
            ok: response.statusCode >= 200 && response.statusCode < 300,
            statusCode: response.statusCode,
            data: raw ? JSON.parse(raw) : {}
          });
        } catch (error) {
          reject(new Error(`invalid json response: ${error.message}`));
        }
      });
    });
    req.on("error", reject);
    req.setTimeout(15000, () => req.destroy(new Error("request timeout")));
    if (options.body) req.write(options.body);
    req.end();
  });
}

// ---------- 启动 ----------
await ensureDirs();

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", 1); // 生产用 Nginx 反代时需要

app.use(express.json({ limit: "15mb" }));
app.use(
  session({
    name: "jason.sid",
    secret: SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 1000 * 60 * 60 * 24 * 7 // 7 天
    }
  })
);

// ---------- multer：音视频上传 ----------
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const ext = (path.extname(file.originalname) || "").toLowerCase().slice(0, 8);
    const stamp = Date.now().toString(36);
    const rand = crypto.randomBytes(5).toString("hex");
    // 仅 ASCII，避免 URL 编码问题；id 已经在 content.json 里保留中文映射
    const asciiId = String(req.params.id || "media")
      .replace(/[^a-zA-Z0-9_-]+/g, "")
      .slice(0, 24) || "media";
    cb(null, `${asciiId}-${stamp}-${rand}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_UPLOAD_BYTES },
  fileFilter: (_req, file, cb) => {
    if (/^(audio|video)\//.test(file.mimetype)) return cb(null, true);
    cb(new Error("仅支持音频或视频文件"));
  }
});

// ---------- API：会话 ----------
app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "jasondeng-site" });
});

app.get("/api/session", (req, res) => {
  res.json({ authenticated: Boolean(req.session && req.session.authenticated) });
});

app.get("/api/ocr/status", (_req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({
    ok: true,
    provider: "baidu",
    configured: Boolean(BAIDU_OCR_API_KEY && BAIDU_OCR_SECRET_KEY)
  });
});

app.post("/api/login", (req, res) => {
  const { password } = req.body || {};
  if (!passwordMatches(password)) {
    return res.status(401).json({ error: "wrong password" });
  }
  req.session.authenticated = true;
  res.json({ ok: true });
});

app.post("/api/logout", (req, res) => {
  if (req.session) {
    req.session.destroy(() => {
      res.clearCookie("jason.sid");
      res.json({ ok: true });
    });
    return;
  }
  res.json({ ok: true });
});

// ---------- API：智行核查助手 OCR ----------
async function getBaiduOcrToken() {
  const now = Date.now();
  if (baiduOcrTokenCache.token && baiduOcrTokenCache.expiresAt > now + 60_000) {
    return baiduOcrTokenCache.token;
  }

  const params = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: BAIDU_OCR_API_KEY,
    client_secret: BAIDU_OCR_SECRET_KEY
  });
  const response = await requestJson(`https://aip.baidubce.com/oauth/2.0/token?${params}`);
  const payload = response.data;
  if (!response.ok || !payload.access_token) {
    throw new Error(payload.error_description || payload.error || "baidu token failed");
  }

  baiduOcrTokenCache = {
    token: payload.access_token,
    expiresAt: now + Math.max(1, Number(payload.expires_in || 3600) - 300) * 1000
  };
  return baiduOcrTokenCache.token;
}

app.post("/api/ocr/baidu", async (req, res) => {
  if (!BAIDU_OCR_API_KEY || !BAIDU_OCR_SECRET_KEY) {
    return res.status(501).json({
      error: "baidu_ocr_not_configured",
      message: "服务器未配置 BAIDU_OCR_API_KEY / BAIDU_OCR_SECRET_KEY"
    });
  }

  const image = String(req.body?.image || "").replace(/^data:image\/\w+;base64,/, "");
  if (!image) return res.status(400).json({ error: "missing_image" });

  try {
    const token = await getBaiduOcrToken();
    const params = new URLSearchParams({
      image,
      language_type: "CHN_ENG",
      detect_direction: "true",
      paragraph: "false"
    });
    const response = await requestJson(
      `https://aip.baidubce.com/rest/2.0/ocr/v1/general_basic?access_token=${encodeURIComponent(token)}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "Content-Length": Buffer.byteLength(params.toString())
        },
        body: params.toString()
      }
    );
    const payload = response.data;
    if (!response.ok || payload.error_code) {
      return res.status(502).json({
        error: "baidu_ocr_failed",
        message: payload.error_msg || payload.error || "百度 OCR 识别失败"
      });
    }
    const words = Array.isArray(payload.words_result)
      ? payload.words_result.map((item) => item.words).filter(Boolean)
      : [];
    res.json({ ok: true, text: words.join("\n"), words });
  } catch (error) {
    console.error("[server] 百度 OCR 失败：", error);
    res.status(502).json({ error: "baidu_ocr_failed", message: error.message });
  }
});

// ---------- API：内容读写 ----------
// 公共读取（首页 / 文章页 / 文章列表都靠它）
app.get("/api/content", async (_req, res) => {
  res.set("Cache-Control", "no-store");
  res.json(await readContent());
});

// 受保护：覆盖整个内容文件
app.put("/api/content", requireAuth, async (req, res) => {
  if (!req.body || typeof req.body !== "object") {
    return res.status(400).json({ error: "invalid payload" });
  }
  try {
    const saved = await writeContent(req.body);
    res.json(saved);
  } catch (error) {
    console.error("[server] 保存内容失败：", error);
    res.status(500).json({ error: "save failed" });
  }
});

// ---------- API：音视频文件 ----------
// 上传 / 替换
app.post(
  "/api/media/:id/file",
  requireAuth,
  (req, res, next) => {
    upload.single("file")(req, res, (err) => {
      if (err) {
        const msg =
          err.code === "LIMIT_FILE_SIZE"
            ? `文件超过 ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)}MB 限制`
            : err.message || "上传失败";
        return res.status(400).json({ error: msg });
      }
      next();
    });
  },
  async (req, res) => {
    if (!req.file) return res.status(400).json({ error: "missing file" });

    const mediaId = req.params.id;
    const content = await readContent();
    const idx = content.media.findIndex((m) => m.id === mediaId);
    if (idx < 0) {
      // 找不到对应条目时，把上传的文件清理掉，避免脏数据
      try {
        await fsp.unlink(req.file.path);
      } catch {}
      return res.status(404).json({ error: "media not found" });
    }

    // 若已有旧文件，先尝试删除（仅当看起来是我们写出的）
    const old = content.media[idx];
    if (old.filePath && old.filePath.startsWith("/uploads/")) {
      const oldAbs = path.join(__dirname, old.filePath.replace(/^\//, ""));
      try {
        await fsp.unlink(oldAbs);
        console.log("[server] 旧文件已清理:", oldAbs);
      } catch (err) {
        console.warn("[server] 清理旧文件失败:", oldAbs, err.message);
      }
    } else {
      console.log("[server] 无旧文件可清理（old.filePath=", old.filePath, ")");
    }

    content.media[idx] = {
      ...old,
      filePath: `/uploads/${req.file.filename}`,
      fileName: req.file.originalname,
      mimeType: req.file.mimetype,
      fileSize: req.file.size,
      uploadedAt: new Date().toISOString()
    };

    await writeContent(content);
    res.json({ ok: true, item: content.media[idx] });
  }
);

// 移除文件
app.delete("/api/media/:id/file", requireAuth, async (req, res) => {
  const mediaId = req.params.id;
  const content = await readContent();
  const idx = content.media.findIndex((m) => m.id === mediaId);
  if (idx < 0) return res.status(404).json({ error: "media not found" });

  const item = content.media[idx];
  if (item.filePath && item.filePath.startsWith("/uploads/")) {
    const abs = path.join(__dirname, item.filePath.replace(/^\//, ""));
    try {
      await fsp.unlink(abs);
    } catch {}
  }
  delete item.filePath;
  delete item.fileName;
  delete item.mimeType;
  delete item.fileSize;
  delete item.uploadedAt;
  content.media[idx] = item;
  await writeContent(content);
  res.json({ ok: true, item });
});

// ---------- 静态托管 ----------
// 上传目录 —— 公开访问（前台音视频要播）
app.use(
  "/uploads",
  express.static(UPLOADS_DIR, {
    fallthrough: false,
    maxAge: "1h"
  })
);

// 站点本身
app.use(
  express.static(__dirname, {
    extensions: ["html"],
    setHeaders(res, filePath) {
      // HTML / JSON 不缓存，方便随时更新
      if (/\.(html?|json)$/i.test(filePath)) {
        res.setHeader("Cache-Control", "no-cache");
      }
    }
  })
);

// 兜底：根路径 → index.html
app.get("/", (_req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// ---------- 错误兜底 ----------
app.use((err, _req, res, _next) => {
  console.error("[server] 未捕获错误：", err);
  res.status(500).json({ error: err.message || "internal error" });
});

app.listen(PORT, () => {
  console.log(`[server] 厨子邓个人站已启动：http://localhost:${PORT}`);
  console.log(`[server] 管理后台：http://localhost:${PORT}/admin.html`);
});

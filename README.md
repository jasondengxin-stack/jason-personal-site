# 厨子邓 · Jason Deng 个人网站

> 一个在 AI 时代用跨学科思维打捞人类文明碎片的个人知识站。
> 域名：[https://jasondeng.xin/](https://jasondeng.xin/)

## 文件清单

```
.
├── index.html              # 首页
├── admin.html              # 管理后台
├── server.mjs              # 云端后台服务
├── data/content.json       # 云端文章与影音数据
├── uploads/                # 云端音视频上传目录
├── about.html              # 关于页
├── writing.html            # 文章列表页
├── styles.css              # 主样式表
├── logo.svg                # 站点 logo（JD 字母组合 + 厨子邓）
├── favicon.svg             # 浏览器标签页图标
├── photo.jpg               # Hero 头像（请用你的真实照片覆盖）
├── 部署到阿里云教程.md      # 详细的 OSS 部署步骤
└── README.md               # 本文件
```

## 设计要点

- **视觉风格**：仿 [Forte Labs](https://fortelabs.com) 浅色调（暖米底 + 深森林绿 + 陶土橙点缀）
- **字体**：思源宋体（标题）+ 思源黑体（正文）
- **配色变量**：所有颜色定义在 `styles.css` 顶部的 `:root` 中，统一修改一处即可全站生效
- **照片处理**：通过 CSS `filter` 对原图做亮度/对比度/微 sepia 的高级布光润色（无需 PS）
- **响应式**：移动端、平板、桌面三档断点（640px / 880px / 1180px）

## 本地预览

```bash
# 在这个文件夹打开终端
cd "/path/to/Jason 的网站"
python3 -m http.server 8000
# 浏览器访问 http://localhost:8000
```

## 上线步骤

如果只是静态展示，见 `部署到阿里云教程.md`。

如果需要后台登录、云端保存文章、上传音视频，见 `云端后台部署说明.md`。这个模式需要能运行 Node.js 的服务器，不能只用 OSS 静态托管。

## 修改内容

- 改文案：直接编辑对应 HTML 文件
- 改颜色：编辑 `styles.css` 顶部的 CSS 变量
- 换照片：把你的照片命名为 `photo.jpg` 覆盖即可
- 新增文章：云端模式下登录 `admin.html`，直接编辑正文并保存
- 上传音视频：云端模式下登录 `admin.html`，在“音频与视频”里上传文件

## License

内容版权归 Jason Deng 所有。代码部分 MIT。

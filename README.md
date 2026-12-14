---
title: 味见校园
short_description: 校园美食推荐移动端全栈网站
sdk: docker
app_port: 7860
license: mit
pinned: false
---

# 味见校园 · 校园美食推荐移动端网站

> 《高级网页设计 I》三级项目 · 网站设计与实现
> 作者：汤智科（学号：24001010902）
> 技术路径：路径 A（Node.js + Express + SQLite 真实数据库）

## 一、项目概况

味见校园是一个面向在校学生的移动端美食推荐网站，收录校园周边 10 家实测店铺，提供分类浏览、关键词搜索、店铺详情、真实评价、收藏（需登录）与 AI 食评摘要，并配套完整后台管理（店铺 / 分类 / 用户 / 评价四个实体）与数据仪表盘。

- 前端：8 个前台页面 + 1 个后台管理页
- 数据：4 张数据表，16 个前台接口，18 个后台接口（含管理员图片上传）
- 设计：移动端优先（375-480px），暖色食物系视觉，全站统一设计变量
- 资源：图片、SVG 图标、ECharts 全部本地化，无任何 CDN / 框架依赖

### 快速启动（Windows）

双击项目根目录的 **`start.bat`** 即可。脚本会自动检查 Node.js、首次安装依赖、初始化数据库、启动服务并打开浏览器；如果服务已经在运行，则直接打开 `http://localhost:3000`。

## 二、技术架构

| 层次 | 技术 |
| --- | --- |
| 结构 | HTML5 语义化标签，全站 viewport 适配 |
| 样式 | 原生 CSS3：Flex / Grid、CSS 变量、transition / keyframes、媒体查询 |
| 行为 | 原生 JavaScript（ES6+）：fetch、URLSearchParams、localStorage、Canvas、事件委托 |
| 后端 | Node.js 24 + Express 5，RESTful 风格接口，统一响应结构 |
| 数据库 | SQLite（Node 内置 `node:sqlite`），4 张表，外键与索引 |
| 安全 | scrypt 加盐密码哈希、HMAC 签名 token、图形验证码、401/403 拦截 |
| 图表 | 本地 ECharts 6.1（`frontend/js/lib/echarts.min.js`） |
| AI | 服务端代理调用兼容 OpenAI 协议的大模型，密钥仅存服务端环境变量 |

## 三、目录结构

```text
/
├── frontend/                  # 前端（纯静态页面，可直接部署到 Netlify）
│   ├── index.html             # 首页（轮播 / 分类选项卡 / 推荐 / 榜单）
│   ├── list.html              # 发现列表页（分类筛选 / 排序 / 分页）
│   ├── detail.html            # 店铺详情页（URL 传参 / 收藏 / AI 摘要 / 评价）
│   ├── search.html            # 搜索结果页（历史记录 / 热词 / 结果列表）
│   ├── login.html             # 登录页（验证码 / 表单校验）
│   ├── register.html          # 注册页（密码强度 / 验证码 / 校验）
│   ├── profile.html           # 个人中心（资料编辑 / 收藏 / 退出）
│   ├── about.html             # 关于页（项目介绍 / FAQ 手风琴）
│   ├── admin.html             # 后台管理（仪表盘 + 4 实体 CRUD）
│   ├── css/tangzhike.css      # 全站唯一样式文件
│   ├── js/                    # 请求封装、公共组件、各页面脚本、本地 ECharts
│   └── images/                # 本地图片 + icons.svg 图标雪碧图 + favicon
├── backend/                   # 后端（Express + SQLite，不参与静态部署）
│   ├── server.js              # 全部接口与静态目录托管
│   ├── db.js                  # 数据库连接与初始化
│   ├── init-db.js
│   ├── sql/schema.sql         # 建表 SQL
│   ├── sql/seed.sql           # 测试数据
│   ├── sql/tangzhike_database.sql # 建表 + 数据合并导出
│   └── data/app.db            # 运行时数据库（已加入 .gitignore）
├── docs/                      # 接口文档、数据库文档、提示词记录与截图
├── start.bat                  # 一键启动（安装依赖 / 初始化数据库 / 打开浏览器）
├── .env.example               # 环境变量模板（复制为 .env 后填写）
├── agents.md                  # 项目规则（命名 / 目录 / 风格约定）
├── package.json
├── render.yaml                # Render 部署配置
└── README.md
```

## 四、本地运行步骤

环境要求：Node.js 24（项目使用内置 `node:sqlite`；Node 22.5+ 也可运行，但可能提示实验特性），npm。

```bash
# 1. 安装依赖
npm install

# 2. 初始化数据库（首次运行会自动建表并写入测试数据，可重复执行）
npm run init-db

# 3. 启动服务
npm start
```

启动后访问：

- 前台首页：http://localhost:3000/index.html
- 后台管理：http://localhost:3000/admin.html
- 接口根路径：http://localhost:3000/api

端口可通过环境变量修改（Windows PowerShell）：`$env:PORT=4000; npm start`。

## 五、演示账号

| 角色 | 用户名 | 密码 | 说明 |
| --- | --- | --- | --- |
| 普通用户 | `tangzhike_xiaoyu` | `123456` | 可收藏、发评价 |
| 普通用户 | `tangzhike_lin` | `lin123456` | 可收藏、发评价 |

> 所有密码均以 scrypt + 随机盐哈希存储，数据库中不保存明文。管理员账号仅在本机后台使用，不在公开文档中发布。

## 六、功能清单

### 前台页面（8 页）

| 页面 | 层级 | 主要功能 |
| --- | --- | --- |
| index.html | 一级 | Hero 轮播、Canvas 粒子、分类选项卡、推荐/榜单、数据条 |
| list.html | 二级 | 分类筛选、四种排序、分页、URL 状态同步 |
| detail.html | 三级 | `?id=` 传参加载、收藏、到店信息、AI 摘要、评价、相关推荐 |
| search.html | — | 关键词搜索、历史记录（localStorage）、热门词、空状态 |
| login.html | — | 验证码、表单校验、登录态保持、后台跳转 |
| register.html | — | 用户名/手机号/密码校验、密码强度、注册即登录 |
| profile.html | — | 资料展示与编辑、收藏列表、清除历史、退出登录 |
| about.html | — | 项目介绍、技术栈、FAQ 手风琴 |

### JavaScript 效果（≥6）

1. 首页轮播图：自动播放 + 指示点 + 触摸滑动
2. 分类选项卡：点击切换接口数据，无刷新更新推荐区
3. 搜索过滤：输入关键词回车调用搜索接口，结果实时渲染
4. 滚动监听：页头吸顶阴影 + 返回顶部按钮
5. 本地存储：收藏（`tangzhike_favorites`）与搜索历史（`tangzhike_search_history`）
6. 表单校验：登录 / 注册 / 评价 / 后台表单的实时校验
7. 分页与排序：列表页、后台表格
8. FAQ 手风琴：最大高度过渡展开

### 动画设计（≥3）

1. Canvas 粒子：首页 Hero 漂浮光点（`requestAnimationFrame`）
2. CSS transition：卡片悬停位移、图片缩放、按钮反馈（0.25-0.7s）
3. CSS animation：轮播指示点呼吸、收藏心跳、卡片入场、骨架屏微光

### 后台管理

- 仪表盘：4 个统计卡 + 分类店铺柱状图 + 近 7 天评价折线图 + 人气 TOP5
- 店铺 / 分类 / 用户 / 评价四个实体：列表、搜索、分页、新增、编辑、删除
- 店铺封面支持从电脑选择 JPG / PNG / WebP / GIF 图片上传（最大 2MB）、预览并同步到前台
- 未登录访问页面会跳转登录；接口统一返回 401/403

## 七、接口与文档

- 接口文档：[docs/tangzhike-interface.md](docs/tangzhike-interface.md)
- 全部接口速查：[docs/tangzhike-api-list.md](docs/tangzhike-api-list.md)
- 数据库文档：[docs/tangzhike-database.md](docs/tangzhike-database.md)
- 提示词记录：[docs/tangzhike-prompt.md](docs/tangzhike-prompt.md)
- 项目规则：[agents.md](agents.md)

## 八、环境变量与 AI 配置（可选）

项目根目录提供 `.env.example`。复制为 `.env` 后按需填写：

```ini
PORT=3000
TOKEN_SECRET=换成一串随机长字符串
LLM_API_KEY=你的密钥
LLM_BASE_URL=https://open.bigmodel.cn/api/paas/v4
LLM_MODEL=glm-4-flash
```

`npm start` 和 `start.bat` 会自动读取 `.env`，不需要再手动设置环境变量。`.env` 已被 `.gitignore` 忽略，不会提交到仓库。

详情页的「AI 食评摘要」通过后端 `/api/ai/summary` 代理调用大模型，密钥不会进入前端。未填写 `LLM_API_KEY` 时自动使用本地规则摘要，页面功能不受影响。当前实际验证服务为智谱 BigModel `glm-4-flash`，兼容 OpenAI 协议的其他服务也可通过替换 `LLM_BASE_URL` 与 `LLM_MODEL` 接入。

**真实调用证据（2026-12-14）**：[接口响应 JSON](docs/tangzhike-llm-test.json) 与 [详情页截图](docs/tangzhike-llm-test.jpg)。响应为 `source: "llm"`、`model: "glm-4-flash"`，页面显示 LLM 徽标及实际模型名称。

## 九、开发规范

- 类名 / 变量 / 函数 / 表名统一使用 `tangzhike_` 或 `tangzhike-` 前缀
- 每个文件头部注释包含姓名、学号、日期
- 接口响应统一 `{ code, message, data }`，`code === 0` 为成功
- 提交信息遵循 Conventional Commits（`feat:` / `fix:` / `docs:`）
- 禁止 CDN、Vue、React、jQuery、Bootstrap 及 UI 组件库

## 十、Git 与发布

- 仓库地址：https://github.com/Kklouyii/tangzhike0902
- 用户端公开地址：https://kklouyii.github.io/tangzhike0902/frontend/index.html
- 说明：GitHub Pages 仅开放前台用户内容；后台管理、真实数据库与图片上传仅在本机 `npm start` 后使用。
- 作者信息与命名前缀已按「汤智科 / 24001010902」配置

## 十一、部署到 Hugging Face Spaces（公开演示）

项目根目录已包含 `Dockerfile`，README 顶部也带有 Spaces 所需的 Docker 元数据。Hugging Face 会在云端构建，不需要本机安装 Docker。

1. 注册并登录 [Hugging Face](https://huggingface.co)，创建一个新的 **Space**，SDK 选择 **Docker**。
2. 将本项目推送到该 Space 的 Git 仓库，或将本仓库内容上传至 Space。
3. 云端构建完成后，公开应用通过 `https://<空间所有者和名称>.hf.space` 访问，前后台及上传接口均运行在同一个服务中。
4. 建议在 Space 的 **Settings → Variables and secrets** 中配置随机长字符串 `TOKEN_SECRET`；如使用大模型摘要，再配置 `LLM_API_KEY` 等变量。

注意：免费 Space 重启后，SQLite 数据与上传文件可能重置为初始内容，仅用于课程演示。公开地址确认后可填入上方「在线演示地址」。

### 备用：Render Blueprint

项目也保留了 `render.yaml`，可在支持账户验证时使用 Render 部署，构建后得到 `https://<服务名>.onrender.com`。

## 十二、Netlify 静态部署（可选）

项目根目录的 `netlify.toml` 已把发布目录配置为 `frontend`。在 Netlify 项目的 **Deploys** 页面，直接把 `frontend` 文件夹拖入上传区域即可更新静态页面。

说明：Netlify / GitHub Pages 公网静态版读取 `frontend/data/*.json` 展示前台用户内容，普通登录、收藏与评价为浏览器本地演示；全部 `/api/admin/*` 请求会被拒绝。完整真实后台、SQLite 数据库、图片上传与 BigModel 调用仅在本机 `npm start` 后使用。

## 十三、已知说明

- 项目为课程演示，店铺数据为围绕校园场景整理的模拟数据，不作为实际消费依据。
- 收藏与搜索历史保存在浏览器 localStorage，换设备不同步。
- 后台表格在窄屏下可横向滚动查看全部列。

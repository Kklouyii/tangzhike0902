# agents.md · 项目规则

> 项目：味见校园（校园美食推荐移动端网站）
> 课程：高级网页设计 I · 三级项目
> 适用：本项目全部 HTML / CSS / JS / SQL 代码与文档

## 1. 命名约定

| 类型 | 规则 | 示例 |
| --- | --- | --- |
| CSS 类名 | `tangzhike-` 前缀 + BEM 风格（块__元素--修饰） | `tangzhike-card`、`tangzhike-card__title`、`tangzhike-tab--active` |
| JS 全局对象 | `tangzhike` 前缀 + 小驼峰 | `tangzhikeApi`、`tangzhikeToast`、`tangzhikeFmtPrice` |
| JS 变量 / 函数 | 模块内变量小驼峰，业务函数以 `tangzhike` 开头 | `tangzhikeShopList`、`tangzhikeRenderShopCard` |
| 数据库表名 | `tangzhike_` 前缀 + 小写下划线 | `tangzhike_shop`、`tangzhike_category`、`tangzhike_review` |
| 数据库字段 | 小写下划线 | `category_id`、`created_at` |
| 接口路径 | 小写复数资源名，接近 RESTful | `/api/shops`、`/api/admin/reviews` |
| 文件 / 目录 | 全英文小写，短横线连接 | `shop-detail.js`、`images/hero-1.jpg` |

禁止：中文文件名、拼音缩写混用、无意义命名（a1、test2）、样式与结构强耦合的类名。

## 2. 目录约定

```text
/
├── frontend/              # 前端：只放页面与静态资源
│   ├── *.html             # 前台 8 页 + admin.html 后台（后台不计入 8 页）
│   ├── css/tangzhike.css  # 全站唯一样式文件（含设计变量与后台样式）
│   ├── js/                # api.js、common.js、各页面脚本、lib/echarts.min.js
│   └── images/            # 本地图片 + icons.svg 图标雪碧图
├── backend/               # 后端：只放服务端代码与数据库
│   ├── server.js          # Express 应用与全部接口
│   ├── db.js              # SQLite 连接与初始化
│   ├── init-db.js         # 建库脚本
│   ├── sql/schema.sql     # 建表 SQL（按执行顺序）
│   ├── sql/seed.sql       # 测试数据
│   └── data/app.db        # 运行时数据库（不入库）
├── docs/                  # 接口文档、数据库文档、提示词记录与截图
├── .env.example           # 环境变量模板（复制为 .env）
├── start.bat              # 一键启动
└── package.json
```

约定：前端页面不直接访问数据库，只通过 `/api/*` 请求后端；后端不修改 `frontend/` 下的静态文件。

## 3. 代码风格

- HTML5，语义化标签（`header/main/nav/section/footer`），每页必须设置 `<meta name="viewport" content="width=device-width, initial-scale=1.0">`。
- 每个文件头部注释包含：姓名、学号、日期、文件说明。
- CSS 统一使用 `tangzhike-` 前缀与 CSS 变量（`--tangzhike-primary` 等），禁止内联样式（动态计算的少量宽高除外）。
- JS 使用 ES6+，`const/let`，箭头函数，`async/await`；事件使用 `addEventListener`；禁止 `innerHTML` 拼接未转义的用户输入。
- 每个页面脚本使用 IIFE 或 `type="module"` 隔离作用域，避免全局污染；仅暴露必要方法。
- 接口响应统一结构 `{ code, message, data }`；`code === 0` 表示成功，`401` 表示未登录。
- 登录态使用 `localStorage` 的 `tangzhike_token` / `tangzhike_user`，所有管理接口携带 `Authorization: Bearer <token>`。
- 所有静态资源本地化，禁止 CDN、Vue、React、jQuery、Bootstrap 及任何 UI/CSS 框架。
- 提交信息遵循 Conventional Commits：`feat: 新增列表分页`、`fix: 修复详情页 id 解析`、`docs: 补充接口文档`。

## 4. 接口约定

- 前台只读接口：`/api/shops`、`/api/shops/:id`、`/api/shops/search`、`/api/categories`、`/api/shops/hot`。
- 鉴权接口：`/api/user/login`、`/api/user/register`、`/api/user/profile`、`/api/reviews`。
- 后台接口：`/api/admin/*`，必须携带 token 且角色为 `admin`，否则返回 401/403。
- 分页参数统一 `page`（从 1 开始）、`size`（默认 10），返回 `{ total, page, size, list }`。

## 5. AI 使用约定

- 每次使用 AI 后，将时间、模型、提示词全文、产出与人工修改记录追加到 `docs/tangzhike-prompt.md`，只追加不覆盖。
- AI 生成的代码必须人工阅读、运行验证后方可合入，关键修改在提示词记录中说明。

# 味见校园 · 提示词记录

> 姓名：汤智科　学号：24001010902　时间：2026-12-03
> 使用工具：Trae AI 编辑器（模型：DeepSeek-V4.1-Flash / Claude 系列 / Kimi-K3.1-Pro）
> 说明：以下记录按开发顺序追加，包含提示词、产出与人工验证 / 修改，共 21 条。

---

## 1. 需求拆解与页面规划

- 时间：2026-12-03 09:10
- 模型：DeepSeek-V4.1-Flash
- 提示词：

```text
你是前端讲师。请阅读《高级网页设计I 三级项目实验指导书》，帮我做移动端校园美食网站。
要求：一人一题、至少 8 个前台页面（首页/列表/详情/登录/注册/个人中心/搜索/关于），
后台至少 3 个实体 CRUD + 搜索 + 分页 + 仪表盘；接口不少于 5 个且含列表、详情、搜索；
禁止 Vue/React/jQuery/Bootstrap 和 CDN；类名变量以本人姓拼音 tangzhike 开头。
先输出页面清单、信息架构、接口清单和目录结构，不要写代码。
```

- 产出：8 页前台清单、4 个实体（店铺/分类/用户/评价）、16 个前台接口草案、目录结构。
- 人工修改：合并「搜索」与「关于」为自选页；确认后端走路径 A（Node + SQLite）；补充收藏使用 localStorage 的方案。

---

## 2. 数据库实体与建表 SQL

- 时间：2026-12-03 09:35
- 模型：DeepSeek-V4.1-Flash
- 提示词：

```text
基于上面的规划，为 SQLite 设计 4 张表：tangzhike_category、tangzhike_shop、tangzhike_user、tangzhike_review。
要求：
1. 表名和字段全部 tangzhike_ 前缀或小写下划线；
2. 写清主键、外键、唯一约束、默认值；
3. 店铺表字段要能同时支撑列表卡片和详情页（封面、人均、评分、标签、简介、详情、浏览量）；
4. 评价表外键要级联删除，并给出索引；
5. 输出可在 SQLite 直接执行的 schema.sql，并附 5 个分类、10 家店、3 个用户、12 条评价的测试数据。
```

- 产出：`backend/sql/schema.sql` 与 `backend/sql/seed.sql`。
- 人工修改：把中文标点统一为全角；为详情内容用 `char(10)` 保留空行分段；用户密码改为预生成的 scrypt 哈希，避免明文入库。

---

## 3. Express 接口与统一响应

- 时间：2026-12-03 09:55
- 模型：DeepSeek-V4.1-Flash
- 提示词：

```text
写一个 Express 5 + node:sqlite 的服务端，统一响应 {code,message,data}。
要实现：分类列表、店铺分页列表（category/sort）、搜索（kw 匹配名称/标签/简介/分类）、
热门列表、详情（浏览量 +1）、评价列表与发布、收藏批量查询、登录注册、个人资料读写、
后台四个实体 CRUD、统计 overview。注意后台接口必须鉴权，401 和 403 要区分。
```

- 产出：`backend/server.js`、`backend/db.js`、`backend/init-db.js`。
- 人工修改：Express 5 不再支持 `:id(\d+)` 正则，改为统一 `app.param('id')` 校验；搜索的 count 查询补上分类表 JOIN；AI 接口增加超时与本地降级。

---

## 4. 密码加密与 token 鉴权

- 时间：2026-12-03 10:15
- 模型：DeepSeek-V4.1-Flash
- 提示词：

```text
在不引入额外依赖的前提下，实现安全的登录：
1. 密码用 scrypt + 每用户随机盐存储；
2. token 用 HMAC-SHA256 对 base64url payload 签名，含 uid、role、exp（7 天）；
3. 校验使用 timingSafeEqual；
4. 写一个 auth 中间件和 adminOnly 中间件；
5. 说明为什么登录失败不能返回 401（会触发前端统一跳转）。
```

- 产出：`hashPassword`、`signToken`、`verifyToken`、`tangzhikeAuth`、`tangzhikeAdminOnly`。
- 人工修改：登录失败改为 `code: 400`；token 过期提示文案统一为「未登录或登录已过期」；用户被删除后 token 立即失效（每次请求回查数据库）。

---

## 5. SVG 图形验证码

- 时间：2026-12-03 10:30
- 模型：DeepSeek-V4.1-Flash
- 提示词：

```text
不用第三方库，用 Node crypto 生成 4 位图形验证码，返回 {id, image}：
1. image 是 data:image/svg+xml;base64；
2. 字符随机旋转、随机颜色、带干扰点和曲线；
3. 内存 Map 保存 5 分钟，一次性使用；
4. 提供 GET /api/captcha，登录和注册都校验；
5. 登录失败要自动刷新验证码。
```

- 产出：`tangzhikeCreateCaptcha`、`tangzhikeCheckCaptcha`、前端 `tangzhikeRefreshCaptcha`。
- 人工修改：排除易混淆字符 I/O/0/1；验证码容器固定 118×46，点击整块刷新；登录 / 注册失败后清空输入并刷新。

---

## 6. 首页轮播与 Canvas 粒子

- 时间：2026-12-03 10:50
- 模型：DeepSeek-V4.1-Flash
- 提示词：

```text
为移动端首页写轮播图和 Canvas 粒子背景，原生 JS：
1. 轮播 3 张，4.5 秒自动播放，指示点可点击，支持触摸左右滑动；
2. 页面隐藏时暂停定时器，prefers-reduced-motion 时减少动画；
3. Canvas 粒子 30 个，缓慢上浮 + 正弦横向漂移，带闪烁和暖色；
4. 适配 devicePixelRatio，窗口 resize 重建；
5. 不要使用 Swiper 等库。
```

- 产出：`tangzhikeInitCarousel`、`tangzhikeInitCanvas`（`js/index.js`）。
- 人工修改：轮播切换加 1.2s transform 缓动；把 canvas 放在遮罩之上、文案之下；粒子透明度整体降低，避免干扰文字。

---

## 7. 分类选项卡与数据渲染

- 时间：2026-12-03 11:10
- 模型：DeepSeek-V4.1-Flash
- 提示词：

```text
首页分类导航做「选项卡」效果：从 /api/categories 渲染「全部 + 5 个分类」，
点击后不发页面跳转，而是请求 /api/shops?category=id&sort=hot&size=6，
更新推荐大卡和前 4 个网格卡片；加载时显示骨架屏；空分类显示空状态；
所有接口文本必须转义，禁止直接拼接未转义内容。
```

- 产出：`tangzhikeSwitchCategory`、`tangzhikeLoadShops`、`tangzhikeShopCardHtml`。
- 人工修改：分类图标由数据库 icon 字段映射到本地 SVG symbol；增加请求竞态判断（旧分类响应不覆盖新分类）；卡片入场动画加 60ms 递增延迟。

---

## 8. 列表页筛选、排序、分页与 URL 同步

- 时间：2026-12-03 11:30
- 模型：DeepSeek-V4.1-Flash
- 提示词：

```text
写列表页逻辑：
1. 分类 chips、排序 select（综合/评分/人气/人均）、分页（每页 6 条）；
2. 状态保存在 URL（category、sort、page），刷新后可恢复；
3. 分页按钮显示首尾页与当前页附近页码，中间用省略号；
4. 切页后滚动到筛选栏位置；
5. 空结果给出重置筛选按钮。
```

- 产出：`js/list.js`。
- 人工修改：`history.replaceState` 而非 pushState，避免返回键堆积；排序切换重置到第 1 页；分页按钮禁用态与 aria-label 补齐。

---

## 9. 详情页 URL 传参、收藏与评价

- 时间：2026-12-03 11:50
- 模型：DeepSeek-V4.1-Flash
- 提示词：

```text
详情页 detail.html?id=1：
1. 用 URLSearchParams 取 id，调用 /api/shops/:id，再并行取 reviews 和 related；
2. 收藏按钮写入 localStorage 的 tangzhike_favorites，图标在实心/描边间切换并有心跳动画；
3. 登录用户显示星级 + 文本框 + 发布评价，未登录显示登录引导；
4. 评价发布成功后刷新列表并更新条数；
5. 店铺不存在时展示友好的空状态。
```

- 产出：`js/detail.js`。
- 人工修改：返回按钮优先 history.back，非同源 referrer 时回列表页；评价内容做 2-200 字前后端双重校验；AI 卡片与评价区拆成独立请求，互不阻塞。

---

## 10. 后台仪表盘与 ECharts

- 时间：2026-12-03 13:00
- 模型：DeepSeek-V4.1-Flash
- 提示词：

```text
后台仪表盘：
1. 四个统计卡（店铺、用户、评价、累计浏览 + 平均分）；
2. 分类店铺数柱状图、近 7 天新增评价折线图，用本地 echarts.min.js；
3. 数据全部来自 /api/admin/overview，禁止写死；
4. 配色沿用暖橙 + 深绿，圆角柱、渐变面积；
5. 窗口 resize 时图表自适应。
```

- 产出：`tangzhikeLoadDashboard`、`tangzhikeRenderCharts`（`js/admin.js`）。
- 人工修改：空数据时 y 轴 `minInterval: 1`；图表容器高度固定 260px；切换回仪表盘时调用 resize，避免宽度为 0。

---

## 11. 后台四实体 CRUD 与表单弹窗

- 时间：2026-12-03 13:40
- 模型：DeepSeek-V4.1-Flash
- 提示词：

```text
后台做店铺/分类/用户/评价四个管理模块：
1. 共用一套表格 + 搜索 + 分页 + 弹窗表单；
2. 店铺表单字段覆盖前台列表与详情（名称、分类、封面、人均、评分、地址、时间、电话、标签、简介、详情、状态）；
3. 用户新增要密码，编辑密码选填；评价新增要选店铺和用户，编辑只改评分和内容；
4. 删除前 confirm，分类下有店铺时后端拒绝；
5. 所有操作成功后刷新表格和仪表盘。
```

- 产出：`tangzhikeLoadShops/Categories/Users/Reviews`、`tangzhikeOpenModal`、`tangzhikeSubmitForm`。
- 人工修改：弹窗底部按钮改为 sticky，长表单在移动端也能直接保存；表格按钮使用事件委托；分类修改后刷新下拉缓存。

---

## 12. AI 食评摘要（服务端代理 + 降级）

- 时间：2026-12-03 14:00
- 模型：DeepSeek-V4.1-Flash
- 提示词：

```text
在详情页加「AI 食评摘要」：
1. 前端调用 POST /api/ai/summary {shopId}，不要在浏览器里放 API Key；
2. 服务端从环境变量读取 LLM_API_KEY / LLM_BASE_URL / LLM_MODEL，
   调用兼容 OpenAI 的 /chat/completions，20 秒超时；
3. 提示词要求 80-120 字、口语化、不得编造资料外信息；
4. 没有 Key 或调用失败时，用店铺字段拼一个本地摘要，并返回 source=local 与说明；
5. 前端显示「AI / 本地」徽标和「换一种说法」按钮。
```

- 产出：`/api/ai/summary`、`/api/ai/status`、详情页 AI 卡片。
- 人工修改：提示词加入分类名与评价数；错误时回退而不是报错；README 补充环境变量配置方式。

---

## 13. 视觉走查与对比度修复

- 时间：2026-12-03 14:40
- 模型：DeepSeek-V4.1-Flash
- 提示词：

```text
用 390×844 移动端视口检查首页。发现：轮播与推荐大卡的白字压在浅色食物图片上，
对比度不足；后台在手机宽度下导航被裁切。请给出 CSS 修复方案：
1. 加强 Hero 与推荐卡的底部渐变遮罩，并给标题加轻微文字阴影；
2. 后台 <=720px 时侧边栏改成品牌 + 5 列图标导航；
3. 不改变桌面端布局。
```

- 产出：遮罩渐变、文字阴影、后台移动端导航媒体查询。
- 人工修改：遮罩最终定为四段渐变（0.02 → 0.3 → 0.72 → 0.96）；导航字号 9.5px；截图复核通过。

---

## 14. 接口自测与缺陷修复

- 时间：2026-12-03 15:10
- 模型：DeepSeek-V4.1-Flash
- 提示词：

```text
帮我设计一个 Node 接口自测脚本，覆盖：
1. 正确/错误密码登录、未登录 401、普通用户访问后台 403；
2. 分类与店铺的增删改查、搜索分页；
3. 详情、相关推荐、评价、AI 摘要、收藏；
4. 从 /api/captcha 的 SVG 中解析验证码文本，完成真实登录流程；
5. 输出 PASS/FAIL 清单。
```

- 产出：21 项断言全部通过的测试脚本。
- 人工修改：测试发现「奶茶」搜索 0 条，扩展搜索范围到分类名并把「奶茶」加入店铺标签；测试产生的临时用户与评价在验收前清理。

---

## 15. 页面加载性能诊断与优化

- 时间：2026-12-14
- 模型：Trae AI 编程助手（当次会话）
- 提示词：

```text
点进去加载时间长正常吗
```

- 产出：检查公网首页与静态资源耗时，定位首次冷启动、接口探测等待和后台 ECharts 体积等原因；对探测结果做会话缓存，并让数据加载与探测并行。
- 验证与修改：通过浏览器检查首页、列表和详情的加载结果；后续根据本人要求删除整套离线模式，仅保留真实后端请求，避免继续维护双份数据。

---

## 16. 管理员真实图片上传

- 时间：2026-12-14
- 模型：Trae AI 编程助手（当次会话）
- 提示词：

```text
后端管理员上传图片可以直接选图片上传吗
好的，帮我补上文件上传功能
```

- 产出：新增 `POST /api/admin/upload`；后台店铺表单支持电脑选图、格式与 2MB 大小校验、上传状态、封面预览和保存联动；图片保存至 `frontend/images/uploads/`；同步更新接口清单、接口文档和 README。
- 验证与修改：执行三个 JS 文件的 `node --check`；实测未登录返回 401、管理员上传返回 200、图片内容可访问且字节一致、伪造图片被拒绝。本地服务端口被旧进程占用时，停止旧进程后使用最新代码重新验证。

---

## 17. 删除离线版并恢复纯真实后端

- 时间：2026-12-14
- 模型：Trae AI 编程助手（当次会话）
- 提示词：

```text
离线版的不需要了全部删除
```

- 产出：删除 `frontend/data/` 四个静态 JSON、`backend/export-data.js`、前端在线探测和离线接口模拟、登录页离线验证码以及 `/api/health`；保留真实数据库、真实接口和管理员图片上传。
- 验证与修改：全项目搜索离线关键词无残留；将 `api.js`、`auth.js` 与离线版加入前版本比较并恢复一致；重新验证分类接口和真实上传接口均正常。

---

## 18. GitHub Pages 数据加载差异与公开部署分析

- 时间：2026-12-14
- 模型：Trae AI 编程助手（当次会话）
- 提示词：

```text
我想要老师电脑上打开我的github项目地址后能看到全部内容
https://ysw0802.github.io/yinsongwangsanjixiangmu/index.html这个同学的是可以直接看到全部内容的，和我的项目有什么区别
```

- 产出：实际读取同学项目页面与 README，确认其使用 `frontend/data/*.json` 作为后端未启动时的离线兜底；解释 GitHub Pages 无法运行 Node 后端与数据库；补充 Hugging Face Spaces Docker 配置和部署说明。
- 验证与修改：本地按 Hugging Face 的 7860 端口启动，首页返回 200，真实上传接口测试通过。Space 创建过程被本人暂停，未将未完成的公网部署写成已完成。

---

## 19. 指导书要求符合性核查

- 时间：2026-12-14
- 模型：Kimi-K3.1-Pro
- 提示词：

```text
我的项目目前是完全按照之前项目指导书要求写的吗
```

- 产出：逐项检查 8 个前台页面、4 个后台实体、34 个接口、登录鉴权、JS 效果、动画、数据库、文档、报告和 Git 发布状态；指出发布地址为空、真实 LLM 未配置、近期提示词未补录以及 SQLite 是否允许需原文确认。
- 验证与修改：提取并阅读项目报告全文，检查 9 个 HTML 均含 viewport，读取 `.env` 确认 `LLM_API_KEY` 为空，并检查 Git 远程仓库和最新提交。因指导书原文件不在当前目录，没有作出“100% 符合”的不实结论。

---

## 20. 补齐 GitHub 地址、提示词与真实 LLM 证据

- 时间：2026-12-14
- 模型：Kimi-K3.1-Pro
- 提示词：

```text
GitHub 地址、提示词记录、真实 LLM 调用证据，帮我补齐这些
```

- 产出：在 README 和项目报告中填写 `https://github.com/Kklouyii/tangzhike0902`；追加第 15—20 条提示词及验证记录；实际切换至智谱 BigModel `glm-4-flash`，保存 `docs/tangzhike-llm-test.json` 真实接口响应和 `docs/tangzhike-llm-test.jpg` 页面证据。
- 验证与修改：项目 `/api/ai/summary` 实测返回 HTTP 200、`source: "llm"`、`model: "glm-4-flash"`；详情页实际显示 LLM 徽标和“由大模型 glm-4-flash 生成”。阿里云未开通模型及 GitHub Models 网络异常均未作为成功证据，密钥未写入文档或 Git。

---

## 21. 公网只开放用户端，后台保留本机

- 时间：2026-12-14
- 模型：Kimi-K3.1-Pro
- 提示词：

```text
需要老师在github打开我的项目能看到完整用户内容，管理员内容只有我自己能看
```

- 产出：恢复前台静态数据展示和用户端交互，公开地址使用 GitHub Pages；公开模式拒绝全部 `/api/admin/*`，移除公开管理员账号、管理员 JSON 记录和登录页管理员密码提示；本机继续使用真实 Node、SQLite、后台 CRUD、图片上传和 BigModel。
- 验证与修改：静态首页、搜索、列表、详情均实际显示内容；公开 `users.json` 仅保留 2 个普通用户；本地 `/api/health` 返回 `db: connected`，`/api/ai/summary` 返回 `source: llm`。导出脚本增加非管理员过滤，避免以后更新快照时重新带出管理员资料。

---

## 附：使用原则

1. 每条提示词均限定技术边界（原生 JS、无框架、无 CDN），避免生成违规依赖。
2. AI 产出的代码逐文件阅读后再运行，重点检查 Express 5 路由语法、SQL 参数绑定与 XSS 转义。
3. 关键修改（如 `app.param` 校验、搜索 JOIN、sticky 弹窗底部）均记录在本文件中，便于答辩说明。

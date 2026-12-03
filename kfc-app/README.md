# 肯德基 APP —— 手机版网页（期末大作业）

> 学校：大连东软信息学院
> 课程：《高级网页设计 I》期末试题
> 作者：汤智科（学号：24001010902）
> 说明：依据 5 张肯德基 APP 真实页面截屏，1:1 还原制作的手机版网页应用。

---

## 一、项目介绍

本项目使用 **原生 HTML5 + CSS3 + JavaScript**（不依赖任何框架），还原了肯德基 App 的
9 个页面（5 个主页面 + 4 个三级流程页）：

| 页面 | 文件名 | 层级 | 对应截屏 |
| ---- | ---- | ---- | ---- |
| 首页（点餐一级页） | `index.html` | 一级 | KFC APP 首页 |
| 百胜出品（栏目二级页） | `baisheng.html` | 二级 | 百胜出品页 |
| AI 点餐（智能对话页） | `ai.html` | 二级 | KFC AI 天使风机甲页 |
| 大神卡（内容/购买页） | `dashenka.html` | 二级 | 肯德基大神卡页 |
| 会员中心（个人设置页） | `member.html` | 二级 | 我的会员页 |
| 收货地址管理 | `address.html` | 三级 | 送餐地址页 |
| 本店热卖（到店自取点餐） | `hotmenu.html` | 三级 | 到店自取页 |
| 确认订单（购物车结算） | `checkout.html` | 三级 | 购物车页 |
| 我的订单（订单列表） | `orders.html` | 三级 | 我的订单页 |

技术特点：

- 纯静态页面，全部资源（图片、CSS、JS、字体）均为**本地资源**，无外链 CDN；
- 布局采用 **Flex / Grid + rem/vw 适配**，未使用 float 老式布局；
- 所有布局选择器（id / class）均以姓名"汤"的拼音 **`tangz_` / `tangz-`** 开头，
  如 `tangz_nav`、`tangz_hotGrid`、`tangz-hero`；
- 每个页面 `<head>` 中的 `<title>` 均标注了完整学号与姓名
  （例：`24001010902 汤智科 - 肯德基APP - 首页`）；
- 插画与图标使用内联 SVG 手绘（门店、外送骑手、车速取、炸鸡彗星等），
  商品图使用本地生成的 jpg 图片，**未使用任何带文字的截屏图片**。

## 二、技术类型

- HTML5（语义化标签 + 内联 SVG 插画）
- CSS3（Flex、Grid、CSS 变量、keyframes 动画、radial/linear-gradient）
- JavaScript（ES6：fetch、async/await、DOM 操作、事件监听）
- 数据：本地 JSON mock 接口（`data/` 目录）+ `js/tangz-data.js` 内置降级数据

## 三、目录结构

```
jd/
├── README.md                 项目说明（本文件）
├── index.html                首页（一级页面）
├── baisheng.html             百胜出品（二级栏目页）
├── ai.html                   AI 点餐（智能对话页）
├── dashenka.html             大神卡购买页
├── member.html               会员中心（个人页）
├── address.html              收货地址管理（三级页）
├── hotmenu.html              本店热卖·到店自取（三级页）
├── checkout.html             确认订单·购物车结算（三级页）
├── orders.html               我的订单（三级页）
├── css/
│   └── tangz.css             全部页面共享样式（tangz_ 前缀选择器）
├── js/
│   ├── tangz.js              全部页面共享脚本（27 个 JS 效果）
│   └── tangz-data.js         fetch 失败时的降级数据（兼容 file:// 直接打开）
├── data/                     本地 mock 数据接口（fetch 访问，共 8 个）
│   ├── tangz-hot-products.json   首页热卖商品接口
│   ├── tangz-bs-data.json        百胜出品分类+咖啡接口
│   ├── tangz-ai-replies.json     AI 快捷问答接口
│   ├── tangz-plans.json          大神卡/咖啡卡套餐接口
│   ├── tangz-addresses.json      收货地址列表接口
│   ├── tangz-hotmenu.json        本店热卖轮播/分类/商品接口
│   ├── tangz-checkout.json       确认订单门店/餐品/推荐接口
│   └── tangz-orders.json         我的订单列表接口
└── images/                   本地图片素材（15 张，全部本地生成）
    ├── tangz-food-combo4.jpg
    ├── tangz-food-combo8.jpg
    ├── tangz-food-burger1.jpg
    ├── tangz-food-burger2.jpg
    ├── tangz-food-steak.jpg
    ├── tangz-food-rice.jpg
    ├── tangz-food-coffee.jpg
    ├── tangz-food-bbq.jpg
    ├── tangz-food-autumn.jpg
    ├── tangz-food-vgold.jpg
    ├── tangz-food-merch.jpg
    ├── tangz-food-hawthorn.jpg
    ├── tangz-food-plum.jpg
    ├── tangz-food-mash.jpg
    └── tangz-avatar.jpg
```

## 四、安装与运行

### 方式一：本地服务器运行（推荐，fetch 接口完整生效）

在项目根目录执行任意一条命令后，浏览器访问 `http://localhost:8000/index.html`：

```bash
# Python（Windows / macOS 通用）
python -m http.server 8000

# 或 Node.js
npx serve .
```

### 方式二：直接双击打开（file:// 协议）

双击 `index.html` 即可浏览。由于浏览器对 `file://` 协议下 fetch 本地 JSON 存在
跨域限制，页面会自动降级读取 `js/tangz-data.js` 中的内置数据（`window.TANGZ_FALLBACK`），
所有内容仍可正常显示；仅"使用 fetch 访问接口"这一考核点需以方式一运行来演示。

### 移动端预览

页面按 420px 以内手机屏幕设计，Chrome 打开后按 `F12` → 点击设备模拟按钮
（或 `Ctrl+Shift+M`）选择 iPhone 等机型即可获得与截屏一致的观感。

## 五、JS 效果清单（共 27 处，均由 js/tangz.js 实现）

| # | 效果 | 所在页面 |
| --- | ---- | ---- |
| 1 | 底部导航栏页面跳转与当前态高亮 | 全部页面 |
| 2 | 定位提示横幅"知道了"点击收起（DOM 增删） | 首页 |
| 3 | 快捷入口横向轮播，圆点指示器随滚动联动 | 首页 |
| 4 | 热卖商品"加入购物车"按钮：购物车角标 +1、按钮弹跳动画、toast 提示 | 首页 |
| 5 | 热卖商品数据经 fetch 接口渲染 + 图片加载失败占位 | 首页 |
| 6 | 一键登录按钮点击 toast 反馈 | 百胜出品 |
| 7 | 咖啡栏目"更多"展开 / 收起更多商品（列表动态渲染） | 百胜出品 |
| 8 | AI 快捷提问：点击问题按钮 → 打字机 typing 动画 → 追加回复气泡 | AI 点餐 |
| 9 | "按住说话"长按交互：波形动画 + 松开追加 AI 语音回复气泡 | AI 点餐 |
| 10 | 大神卡 / 咖啡卡 Tab 切换，重新渲染对应套餐数据 | 大神卡 |
| 11 | 套餐选中态切换，底部购买条价格实时联动 | 大神卡 |
| 12 | 会员中心统计数字 CountUp 滚动动画（成就 / V 金 / 卡券 / 余额） | 会员中心 |
| 13 | 收货地址列表 fetch 渲染，默认手机号/门牌脱敏显示 | 收货地址 |
| 14 | 眼睛按钮切换地址 脱敏 ↔ 明文（图标与内容同步切换） | 收货地址 |
| 15 | 地址"编辑"与"新增地址"按钮 toast 反馈 | 收货地址 |
| 16 | 本店热卖：fetch 渲染顶部轮播卡 + 侧边分类栏 + 商品列表 | 本店热卖 |
| 17 | 侧边分类点击过滤商品列表，当前分类名同步高亮 | 本店热卖 |
| 18 | "选规格"加入购物车：底部栏联动为"已选 N 件 / 合计 / 去结算" | 本店热卖 |
| 19 | 经典菜单/大神卡 Tab、预约取餐、新品尝鲜券 toast 反馈 | 本店热卖 |
| 20 | 确认订单：fetch 渲染门店/等待单数/联系电话/餐品/推荐搭配 | 确认订单 |
| 21 | 底部"合计 / 共优惠"金额实时联动计算 | 确认订单 |
| 22 | 堂食 / 外带就餐方式切换（选中态红框 + 角标） | 确认订单 |
| 23 | 推荐商品"+"搭配加入：绿色 ✓ 标记 + 合计/优惠联动 | 确认订单 |
| 24 | 提交订单：toast 提示后延时跳转"我的订单" | 确认订单 |
| 25 | 订单列表 fetch 渲染（门店/取餐号/时间/餐品/金额） | 我的订单 |
| 26 | 品牌 Tab（全部/肯德基/肯悦咖啡/肯悦轻食）过滤订单 + 空状态 | 我的订单 |
| 27 | "开发票"toast 反馈 / "再来一单"跳转本店热卖 | 我的订单 |

另有 CSS 动画配合：星星闪烁、AI 按钮脉冲、气泡淡入上浮（tangzFadeUp）、
长按发光（tangzHoldGlow）等。

## 六、数据接口（fetch 访问本地 mock，共 8 处）

统一由 `js/tangz.js` 中的 `tangzFetchJSON(url, fallback)` 封装：
优先 `fetch` 请求 `data/*.json`，失败时自动降级为 `js/tangz-data.js` 内置数据。

| 接口 | 访问页面 | 数据内容 |
| ---- | ---- | ---- |
| `data/tangz-hot-products.json` | index.html | 首页 APP 热卖 4 款商品（名称/价格/标签/图片） |
| `data/tangz-bs-data.json` | baisheng.html | 百胜出品 7 个分类 + 咖啡栏目 2 款商品 |
| `data/tangz-ai-replies.json` | ai.html | AI 问候语、快捷问题 3 组问答、按住说话回复 |
| `data/tangz-plans.json` | dashenka.html | 大神卡 3 档套餐 + 咖啡卡 3 档套餐 |
| `data/tangz-addresses.json` | address.html | 收货地址 3 条（家/学校标签、联系人、脱敏字段） |
| `data/tangz-hotmenu.json` | hotmenu.html | 轮播 3 张卡 + 7 个分类 + 特色卡 + 6 款商品 |
| `data/tangz-checkout.json` | checkout.html | 门店信息、等待单数、餐品明细、3 款推荐搭配 |
| `data/tangz-orders.json` | orders.html | 订单 3 单（肯德基×2 + 肯悦咖啡×1，含品牌标记） |

## 七、命名规范说明

- 布局选择器前缀：`tangz_` / `tangz-`（"汤" 拼音 tangz，符合"姓名姓的拼音开始"要求）
  示例：`#tangz_nav`、`.tangz_nav_item`、`.tangz-hero`、`.tangz-hot-card`
- 页面标题：`24001010902 汤智科 - 肯德基APP - 页面名`
- 文件与图片命名：全英文小写 + 连字符，图片独立存放于 `images/` 目录

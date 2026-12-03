/* ============================================================
   本地 mock 数据（fetch 失败时的降级数据源）
   学生: 汤智科  学号: 24001010902  课程: 高级网页设计I
   与 data/ 目录下的 4 个 JSON 接口数据保持一致
   ============================================================ */
window.TANGZ_FALLBACK = {
  hotProducts: {
    products: [
      { id: 1, name: "周末疯狂拼畅选4件桶", tag: "4件299", img: "images/tangz-food-combo4.jpg" },
      { id: 2, name: "周末疯狂拼畅选8件桶", tag: "8件499", img: "images/tangz-food-combo8.jpg" },
      { id: 3, name: "肉霸堡单人餐", tag: "人气单品", img: "images/tangz-food-burger1.jpg" },
      { id: 4, name: "肉霸堡人气餐", tag: "热销TOP1", img: "images/tangz-food-burger2.jpg" }
    ]
  },
  bsData: {
    categories: [
      { name: "牛排鸡排", img: "images/tangz-food-steak.jpg" },
      { name: "面饭主食", img: "images/tangz-food-rice.jpg" },
      { name: "咖啡", img: "images/tangz-food-coffee.jpg" },
      { name: "烧烤火锅", img: "images/tangz-food-bbq.jpg" },
      { name: "金秋特惠", img: "images/tangz-food-autumn.jpg" },
      { name: "V金当钱花", img: "images/tangz-food-vgold.jpg" },
      { name: "周边臻选", img: "images/tangz-food-merch.jpg" }
    ],
    coffee: [
      { name: "LAVAZZA 拿铁", price: "6.9", img: "images/tangz-food-coffee.jpg" },
      { name: "冰美式咖啡", price: "5.9", img: "images/tangz-food-coffee.jpg" }
    ]
  },
  aiReplies: {
    holdReply: "收到！已为你准备好一份单人餐：香辣鸡腿堡 + 薯条(中) + 可乐(中)，共 39 元，要现在下单吗？",
    quick: [
      { label: "周末疯狂拼，抽行李箱大奖！", reply: "周末疯狂拼进行中：4件299元、8件499元，下单还能抽行李箱大奖哦～" },
      { label: "人气热卖", reply: "今日人气热卖：肉霸堡单人餐、疯狂拼4件桶、香辣鸡腿堡。要来一份吗？" },
      { label: "发射坐标", reply: "坐标已发射！已为你定位最近的肯德基餐厅：高新园区店，步行约5分钟即达～" }
    ]
  },
  plans: {
    dashen: [
      { name: "月卡", desc: "权益焕新\n自在点实在值", price: "19", origin: "", badge: "" },
      { name: "季卡", desc: "权益焕新\n自在点实在值", price: "30", origin: "38", badge: "低至13元/月" },
      { name: "年卡", desc: "权益焕新\n自在点实在值", price: "100", origin: "108", badge: "低至9元/月" }
    ],
    coffee: [
      { name: "咖啡卡·30天", desc: "每天一杯\n自由自在", price: "19", origin: "", badge: "" },
      { name: "咖啡卡·90天", desc: "每天一杯\n自由自在", price: "49", origin: "57", badge: "低至17元/月" },
      { name: "咖啡卡·365天", desc: "每天一杯\n自由自在", price: "99", origin: "231", badge: "低至8元/月" }
    ]
  },
  addresses: {
    addresses: [
      { title: "平山佳苑(昭苏县老街与阿克苏街…", tag: "家", tagType: "home", nameMasked: "栅**1", nameReal: "栅小丽", contactMasked: "汤  138****1468", contactReal: "汤女士  13800001468" },
      { title: "牧歌嘉园(伊宁市天津路108号正东…", tag: "家", tagType: "home", nameMasked: "南**1", nameReal: "南晓东", contactMasked: "汤  138****1468", contactReal: "汤先生  13800001468" },
      { title: "大连东软信息学院(软件园区)A7…", tag: "学校", tagType: "school", nameMasked: "东*", nameReal: "东同窗", contactMasked: "汤*科  138****1468", contactReal: "汤智科  13800001468" }
    ]
  },
  hotmenu: {
    carousel: [
      { name: "疯狂店长餐3件套", price: 14.9, img: "images/tangz-food-burger1.jpg" },
      { name: "疯狂店长餐随身装", price: 19.9, img: "images/tangz-food-burger2.jpg" },
      { name: "周末疯狂拼畅选4件", price: 29.9, img: "images/tangz-food-combo4.jpg" }
    ],
    categories: ["周末疯狂拼", "人气热卖", "联名套餐", "桶多人餐", "汁汁牛堡", "全鸡", "汉堡券"],
    featured: { name: "鸡腿肉霸堡任选2个", tags: ["新品限时尝鲜", "每天可用1次"], price: 29.9, img: "images/tangz-food-burger2.jpg" },
    products: [
      { cat: "周末疯狂拼", name: "周末疯狂拼", sub: "畅选4件餐", origin: 63.5, price: 29.9, suffix: "起", tags: ["限时", "抽大奖"], img: "images/tangz-food-combo4.jpg" },
      { cat: "周末疯狂拼", name: "周末疯狂拼", sub: "畅选8件餐", origin: 127, price: 49.9, suffix: "起", tags: ["限时", "抽大奖"], img: "images/tangz-food-combo8.jpg" },
      { cat: "人气热卖", name: "香辣鸡腿堡", sub: "单人餐 含百事可乐", origin: 37.6, price: 14.9, suffix: "", tags: ["热销"], img: "images/tangz-food-burger1.jpg" },
      { cat: "桶多人餐", name: "金牌全鸡桶", sub: "8件装 2-3人食用", origin: 63.5, price: 49.9, suffix: "", tags: ["人气"], img: "images/tangz-food-combo8.jpg" },
      { cat: "汁汁牛堡", name: "汁汁厚作和牛堡", sub: "经典单点", origin: 0, price: 23.5, suffix: "", tags: ["新品"], img: "images/tangz-food-bbq.jpg" },
      { cat: "全鸡", name: "吮指原味鸡", sub: "经典2块装", origin: 0, price: 13.5, suffix: "", tags: [], img: "images/tangz-food-steak.jpg" }
    ]
  },
  checkout: {
    store: "大连东软", modeTag: "自取", modeNote: "尽快取餐",
    waitOrders: 2, waitMinutes: 7, phone: "18167565146",
    item: {
      name: "疯狂店长餐 3件套", price: 14.9, origin: 37.6,
      img: "images/tangz-food-burger1.jpg",
      subs: ["x1 香辣鸡腿堡", "x1 黄金鸡块 3块装", "x1 百事可乐(中冰)"]
    },
    recommends: [
      { name: "红运山楂饮（大）", price: 3, origin: 13, img: "images/tangz-food-hawthorn.jpg" },
      { name: "桂花酸梅汤（大）", price: 3, origin: 12, img: "images/tangz-food-plum.jpg" },
      { name: "醇香土豆泥", price: 6, origin: 7.5, img: "images/tangz-food-mash.jpg" }
    ]
  },
  orders: {
    orders: [
      { brand: "kfc", tag: "自取", store: "大连东软", time: "2026-10-15 16:29:21", price: 19.9, count: 1, img: "images/tangz-food-combo8.jpg" },
      { brand: "kfc", tag: "自取", store: "大连东软", time: "2026-09-18 17:55:59", price: 14.9, count: 1, img: "images/tangz-food-burger1.jpg" },
      { brand: "coffee", tag: "外送", store: "肯悦咖啡", time: "2026-08-30 10:12:40", price: 9.9, count: 1, img: "images/tangz-food-coffee.jpg" }
    ]
  }
};

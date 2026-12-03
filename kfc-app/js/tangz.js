/* ============================================================
   肯德基APP仿制 - 全局脚本
   学生: 汤智科  学号: 24001010902  课程: 高级网页设计I
   共 27 个 JS 效果, 覆盖 9 个页面; 详细清单见 README.md 第五节
   数据: fetch 访问本地 mock 接口(8处) + 失败降级 tangz-data.js
   ============================================================ */

/* ---------- 公共工具 ---------- */

/* toast 轻提示 */
function tangzToast(msg) {
  var el = document.getElementById("tangz_toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "tangz_toast";
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add("tangz-toast-show");
  clearTimeout(el._tangzTimer);
  el._tangzTimer = setTimeout(function () {
    el.classList.remove("tangz-toast-show");
  }, 1800);
}

/* fetch 访问本地 mock 接口, 失败时使用 js/tangz-data.js 的降级数据 */
function tangzFetchJSON(url, fallback) {
  return fetch(url)
    .then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    })
    .catch(function (err) {
      console.warn("[tangz] 接口降级:", url, err.message);
      return fallback;
    });
}

/* 数字滚动动画 */
function tangzCountUp(el, target, options) {
  options = options || {};
  var duration = options.duration || 1200;
  var decimals = options.decimals || 0;
  var suffix = options.suffix || "";
  var start = null;
  function frame(ts) {
    if (!start) start = ts;
    var p = Math.min((ts - start) / duration, 1);
    var eased = 1 - Math.pow(1 - p, 3);
    el.textContent = (target * eased).toFixed(decimals) + suffix;
    if (p < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

/* ---------- 首页 index.html ---------- */
function tangzInitIndex() {
  /* 效果1: fetch 渲染 APP 热卖商品 */
  var grid = document.getElementById("tangz_hotGrid");
  tangzFetchJSON("data/tangz-hot-products.json", window.TANGZ_FALLBACK.hotProducts).then(function (data) {
    grid.innerHTML = data.products
      .map(function (p) {
        return (
          '<div class="tangz-hot-item">' +
          '<p class="tangz-hot-name">' + p.name + "</p>" +
          '<div class="tangz-hot-body">' +
          '<div class="tangz-hot-img"><img src="' + p.img + '" alt="' + p.name + '"><span class="tangz-hot-tag">' + p.tag + "</span></div>" +
          '<button class="tangz-add-btn" data-name="' + p.name + '">+</button>' +
          "</div></div>"
        );
      })
      .join("");
  });

  /* 效果2: 加入购物车按钮弹跳动画 + toast */
  grid.addEventListener("click", function (e) {
    var btn = e.target.closest(".tangz-add-btn");
    if (!btn) return;
    btn.classList.remove("tangz-bump");
    void btn.offsetWidth; /* 重新触发动画 */
    btn.classList.add("tangz-bump");
    tangzToast("已将「" + btn.dataset.name + "」加入购物车");
  });

  /* 效果3: 快捷入口横向轮播 + 指示点联动 */
  var track = document.getElementById("tangz_quickNav");
  var dots = document.querySelectorAll("#tangz_quickDots span");
  track.addEventListener("scroll", function () {
    var idx = Math.round(track.scrollLeft / track.clientWidth);
    dots.forEach(function (d, i) {
      d.classList.toggle("tangz-dot-active", i === idx);
    });
  });

  /* 效果4: 定位横幅"下一步"收起 */
  var locBtn = document.getElementById("tangz_locBtn");
  var locBanner = document.getElementById("tangz_locBanner");
  locBtn.addEventListener("click", function () {
    locBanner.classList.add("tangz-hide");
    tangzToast("已跳过定位设置");
  });
}

/* ---------- 百胜出品 baisheng.html ---------- */
function tangzInitBaisheng() {
  /* 效果5: fetch 渲染分类宫格 */
  var cats = document.getElementById("tangz_bsCats");
  tangzFetchJSON("data/tangz-bs-data.json", window.TANGZ_FALLBACK.bsData).then(function (data) {
    cats.innerHTML = data.categories
      .map(function (c) {
        return (
          '<a class="tangz-bs-cat" href="javascript:void(0)">' +
          '<img src="' + c.img + '" alt="' + c.name + '"><span>' + c.name + "</span></a>"
        );
      })
      .join("");

    /* 效果6: 咖啡"更多"展开/收起 */
    var list = document.getElementById("tangz_bsCoffee");
    var moreBtn = document.getElementById("tangz_bsMore");
    var expanded = false;
    function renderCoffee(items) {
      list.innerHTML = items
        .map(function (c) {
          return (
            '<div class="tangz-bs-coffee-item">' +
            '<img src="' + c.img + '" alt="' + c.name + '">' +
            "<div><p>" + c.name + "</p><b><i>¥</i>" + c.price + "</b></div></div>"
          );
        })
        .join("");
    }
    renderCoffee(data.coffee);
    moreBtn.addEventListener("click", function () {
      expanded = !expanded;
      renderCoffee(expanded ? data.coffee.concat(data.coffee) : data.coffee);
      moreBtn.textContent = expanded ? "收起" : "更多 ›";
      if (expanded) tangzToast("已展示全部咖啡好物");
    });
  });

  document.getElementById("tangz_bsLogin").addEventListener("click", function () {
    tangzToast("演示站点：登录功能即将上线");
  });
}

/* ---------- AI点餐 ai.html ---------- */
function tangzInitAi() {
  var aiData = null;
  tangzFetchJSON("data/tangz-ai-replies.json", window.TANGZ_FALLBACK.aiReplies).then(function (data) {
    aiData = data;
  });

  var msgs = document.getElementById("tangz_aiMsgs");

  /* 效果7: 追加聊天气泡(带打字中动画) */
  function addBubble(role, text) {
    var div = document.createElement("div");
    div.className = "tangz-ai-bubble tangz-ai-bubble-" + role;
    div.textContent = text;
    msgs.appendChild(div);
    div.scrollIntoView({ behavior: "smooth", block: "end" });
  }
  function addTyping() {
    var div = document.createElement("div");
    div.className = "tangz-ai-bubble tangz-ai-bubble-bot tangz-ai-typing";
    div.innerHTML = "<i></i><i></i><i></i>";
    msgs.appendChild(div);
    div.scrollIntoView({ behavior: "smooth", block: "end" });
    return div;
  }

  /* 效果8: 快捷问题点击 -> 用户气泡 + 模拟AI回复 */
  document.querySelectorAll(".tangz-ai-chip").forEach(function (chip) {
    chip.addEventListener("click", function () {
      addBubble("user", chip.dataset.label);
      var typing = addTyping();
      setTimeout(function () {
        typing.remove();
        addBubble("bot", (aiData && tangzFindReply(chip.dataset.label)) || "小K正在学习中，换个问题试试吧～");
      }, 900);
    });
  });
  function tangzFindReply(label) {
    var hit = aiData.quick.find(function (q) { return q.label === label; });
    return hit ? hit.reply : "";
  }

  /* 效果9: 按住说话 长按态 + 波形动画 + 松开生成对话 */
  var hold = document.getElementById("tangz_aiHold");
  var holdTimer = null;
  function startHold(e) {
    e.preventDefault();
    hold.classList.add("tangz-holding");
    holdTimer = setTimeout(function () {
      addBubble("user", "（按住小K说：来份单人餐）");
    }, 700);
  }
  function endHold() {
    if (!hold.classList.contains("tangz-holding")) return;
    clearTimeout(holdTimer);
    hold.classList.remove("tangz-holding");
    var typing = addTyping();
    setTimeout(function () {
      typing.remove();
      addBubble("bot", aiData ? aiData.holdReply : "收到！已为你准备好一份单人餐～");
    }, 800);
  }
  hold.addEventListener("mousedown", startHold);
  hold.addEventListener("touchstart", startHold, { passive: false });
  hold.addEventListener("mouseup", endHold);
  hold.addEventListener("mouseleave", endHold);
  hold.addEventListener("touchend", endHold);
}

/* ---------- 大神卡 dashenka.html ---------- */
function tangzInitDashen() {
  var plansData = null;

  /* 效果10: fetch 渲染套餐卡片 */
  function renderPlans(kind) {
    tangzFetchJSON("data/tangz-plans.json", window.TANGZ_FALLBACK.plans).then(function (data) {
      plansData = data;
      var plans = data[kind];
      document.getElementById("tangz_dsPlans").innerHTML = plans
        .map(function (p, i) {
          return (
            '<div class="tangz-ds-plan' + (i === 0 ? " tangz-plan-active" : "") + '" data-price="' + p.price + '">' +
            (p.badge ? '<span class="tangz-ds-planbadge">' + p.badge + "</span>" : "") +
            "<h3>" + p.name + "</h3>" +
            '<p>' + p.desc.replace(/\n/g, "<br>") + "</p>" +
            '<div class="tangz-ds-price"><i>¥</i><b>' + p.price + "</b>" +
            (p.origin ? "<s>¥" + p.origin + "</s>" : "") + "</div></div>"
          );
        })
        .join("");
      tangzUpdateBuyBar();
    });
  }

  /* 效果11: 选择套餐 -> 高亮 + 底部价格联动 */
  var plansBox = document.getElementById("tangz_dsPlans");
  plansBox.addEventListener("click", function (e) {
    var card = e.target.closest(".tangz-ds-plan");
    if (!card) return;
    plansBox.querySelectorAll(".tangz-ds-plan").forEach(function (c) {
      c.classList.remove("tangz-plan-active");
    });
    card.classList.add("tangz-plan-active");
    tangzUpdateBuyBar();
  });
  function tangzUpdateBuyBar() {
    var active = plansBox.querySelector(".tangz-plan-active");
    if (active) document.getElementById("tangz_dsBuyPrice").textContent = "¥" + active.dataset.price;
  }

  /* 效果8复用: Tab 切换 大神卡/咖啡卡 */
  document.querySelectorAll(".tangz-ds-tab").forEach(function (tab) {
    tab.addEventListener("click", function () {
      document.querySelectorAll(".tangz-ds-tab").forEach(function (t) {
        t.classList.remove("tangz-tab-active");
      });
      tab.classList.add("tangz-tab-active");
      renderPlans(tab.dataset.kind);
    });
  });

  document.getElementById("tangz_dsBuy").addEventListener("click", function () {
    tangzToast("演示站点：已选择 " + document.getElementById("tangz_dsBuyPrice").textContent + " 的会员套餐");
  });

  renderPlans("dashen");
}

/* ---------- 会员中心 member.html ---------- */
function tangzInitMember() {
  /* 效果12: 数字滚动动画 */
  tangzCountUp(document.getElementById("tangz_mbVgold"), 3.4, { decimals: 1, suffix: "万" });
  tangzCountUp(document.getElementById("tangz_mbCoupons"), 28, {});
  tangzCountUp(document.getElementById("tangz_mbBalance"), 0, {});

  document.getElementById("tangz_mbAchieve").addEventListener("click", function () {
    tangzToast("会员成就功能即将上线");
  });
}

/* ---------- 收货地址管理 address.html ---------- */
function tangzInitAddress() {
  var box = document.getElementById("tangz_addrList");
  var list = [];
  var showReal = false;

  /* 效果13: fetch 渲染地址列表 */
  tangzFetchJSON("data/tangz-addresses.json", window.TANGZ_FALLBACK.addresses).then(function (data) {
    list = data.addresses || [];
    tangzRenderAddr();
  });

  function tangzRenderAddr() {
    box.innerHTML = list
      .map(function (a, i) {
        var name = showReal ? a.nameReal : a.nameMasked;
        var contact = showReal ? a.contactReal : a.contactMasked;
        return (
          '<div class="tangz-addr-card">' +
          '<div class="tangz-addr-title"><h3>' + a.title + '</h3><span class="tangz-addr-tag tangz-tag-' + a.tagType + '">' + a.tag + "</span></div>" +
          '<p class="tangz-addr-name">' + name + "</p>" +
          '<p class="tangz-addr-contact">' + contact + "</p>" +
          '<button class="tangz-addr-edit" data-i="' + i + '" aria-label="编辑地址"><svg viewBox="0 0 24 24" fill="none" stroke="#e2231a" stroke-width="1.8"><path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17v3z" stroke-linejoin="round"/><path d="M13.5 6.5l3 3"/></svg></button>' +
          "</div>"
        );
      })
      .join("");
  }

  /* 效果14: 姓名隐私 眼睛开关(掩码/明文切换) */
  document.getElementById("tangz_addrEye").addEventListener("click", function () {
    showReal = !showReal;
    this.classList.toggle("tangz-eye-open", showReal);
    tangzRenderAddr();
    tangzToast(showReal ? "已显示收餐人信息" : "已隐藏收餐人信息");
  });

  /* 效果15: 编辑地址 / 新增地址 按钮 toast */
  box.addEventListener("click", function (e) {
    var btn = e.target.closest(".tangz-addr-edit");
    if (btn) tangzToast("编辑地址：" + list[+btn.dataset.i].title);
  });
  document.getElementById("tangz_addrAdd").addEventListener("click", function () {
    tangzToast("演示站点：新增收货地址");
  });
}

/* ---------- 本店热卖(到店自取) hotmenu.html ---------- */
function tangzInitHotmenu() {
  var data = null;
  var cartCount = 0;
  var cartTotal = 0;
  var currentCat = "周末疯狂拼";

  /* 效果16: fetch 渲染顶部横滑商品卡 + 分类 + 商品列表 */
  tangzFetchJSON("data/tangz-hotmenu.json", window.TANGZ_FALLBACK.hotmenu).then(function (d) {
    data = d;
    document.getElementById("tangz_hmCarousel").innerHTML = d.carousel
      .map(function (c) {
        return (
          '<div class="tangz-hm-ccard"><img src="' + c.img + '" alt="' + c.name + '" onerror="this.style.background=\'#f6dcdc\'">' +
          '<p class="tangz-hm-cname">' + c.name + '</p><div class="tangz-hm-crow"><b class="tangz-hm-cprice">¥' + c.price.toFixed(1) + '</b>' +
          '<button class="tangz-hm-cadd" data-price="' + c.price + '" data-name="' + c.name + '">＋</button></div></div>'
        );
      })
      .join("");
    document.getElementById("tangz_hmCats").innerHTML = d.categories
      .map(function (c, i) {
        return '<button class="tangz-hm-cat' + (i === 0 ? " tangz-hm-cat-active" : "") + '" data-cat="' + c + '">' + (i === 0 ? '<i class="tangz-hm-catpin">拼</i>' : "") + c + "</button>";
      })
      .join("");
    tangzRenderProducts();
  });

  /* 效果17: 左侧分类切换 -> 高亮 + 过滤右侧商品 */
  var catBox = document.getElementById("tangz_hmCats");
  catBox.addEventListener("click", function (e) {
    var btn = e.target.closest(".tangz-hm-cat");
    if (!btn) return;
    catBox.querySelectorAll(".tangz-hm-cat").forEach(function (b) { b.classList.remove("tangz-hm-cat-active"); });
    btn.classList.add("tangz-hm-cat-active");
    currentCat = btn.dataset.cat;
    tangzRenderProducts();
  });

  function tangzRenderProducts() {
    var box = document.getElementById("tangz_hmItems");
    document.getElementById("tangz_hmCatName").textContent = currentCat;
    var items = (data.products || []).filter(function (p) { return p.cat === currentCat; });
    if (!items.length) {
      box.innerHTML = '<p class="tangz-hm-empty">该分类暂无商品，敬请期待～</p>';
      return;
    }
    box.innerHTML = items
      .map(function (p, i) {
        return (
          '<div class="tangz-hm-item"><img src="' + p.img + '" alt="' + p.name + '" onerror="this.style.background=\'#f6dcdc\'">' +
          '<div class="tangz-hm-info"><p class="tangz-hm-iname">' + p.name + "</p>" +
          '<p class="tangz-hm-isub">' + p.sub + "</p>" +
          '<div class="tangz-hm-iprice">' + (p.origin ? '<s>¥' + p.origin + "</s>" : "") + "<b>¥" + p.price + '</b><i class="tangz-hm-isuffix">' + (p.suffix || "") + "</i>" +
          '<button class="tangz-hm-add" data-price="' + p.price + '" data-name="' + p.sub + '" data-i="' + i + '">选规格</button></div></div>' +
          (p.tags && p.tags.length ? '<div class="tangz-hm-itags">' + p.tags.map(function (t) { return "<span>" + t + "</span>"; }).join("") + "</div>" : "") +
          "</div>"
        );
      })
      .join("");
  }

  /* 效果18: 加入购物车 -> 底部"未选购餐品"联动为 已选N件/合计 */
  var bagSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8"><path d="M6 8h12l-1.2 12H7.2L6 8z" stroke-linejoin="round"/><path d="M9 10V6a3 3 0 0 1 6 0v4"/></svg>';
  function tangzAddToCart(name, price) {
    cartCount += 1;
    cartTotal += price;
    var main = document.getElementById("tangz_hmBarMain");
    main.classList.add("tangz-hm-bar-on");
    main.innerHTML = bagSvg + '<span class="tangz-hm-bartxt">已选 ' + cartCount + ' 件<em>' + name + '</em></span><b class="tangz-hm-barprice">¥' + cartTotal.toFixed(1) + '</b><button class="tangz-hm-bargo">去结算</button>';
    tangzToast("已加入购物车：" + name);
  }
  ["tangz_hmCarousel", "tangz_hmItems"].forEach(function (id) {
    document.getElementById(id).addEventListener("click", function (e) {
      var btn = e.target.closest("[data-price]");
      if (!btn) return;
      tangzAddToCart(btn.dataset.name, parseFloat(btn.dataset.price));
    });
  });
  document.getElementById("tangz_hmBar").addEventListener("click", function (e) {
    if (e.target.closest(".tangz-hm-bargo")) location.href = "checkout.html";
  });

  /* 效果19: 经典菜单/大神卡 Tab + 预约按钮 toast */
  document.querySelectorAll(".tangz-hm-tab").forEach(function (tab) {
    tab.addEventListener("click", function () {
      document.querySelectorAll(".tangz-hm-tab").forEach(function (t) { t.classList.remove("tangz-hm-tab-active"); });
      tab.classList.add("tangz-hm-tab-active");
      tangzToast(tab.dataset.tab === "dashen" ? "大神卡专享菜单即将上线" : "已切换到经典菜单");
    });
  });
  document.getElementById("tangz_hmBook").addEventListener("click", function () {
    tangzToast("已预约到店取餐时间 30 分钟后");
  });
  document.getElementById("tangz_hmFeatBtn").addEventListener("click", function () {
    tangzToast("已使用新品尝鲜券：鸡腿肉霸堡任选2个");
  });
}

/* ---------- 确认订单(购物车) checkout.html ---------- */
function tangzInitCheckout() {
  var base = { price: 14.9, discount: 22.7 };
  var extra = { price: 0, discount: 0 };

  /* 效果20: fetch 渲染餐品详情 + 优惠搭配推荐 */
  tangzFetchJSON("data/tangz-checkout.json", window.TANGZ_FALLBACK.checkout).then(function (d) {
    base.price = d.item.price;
    base.discount = +(d.item.origin - d.item.price).toFixed(1);
    document.getElementById("tangz_ckStore").textContent = d.store;
    document.getElementById("tangz_ckWait").innerHTML = '前面约 <b>' + d.waitOrders + '</b> 单制作中，预计等待 <b>' + d.waitMinutes + "</b> 分钟后取餐";
    document.getElementById("tangz_ckPhone").textContent = d.phone;
    document.getElementById("tangz_ckItem").innerHTML =
      '<img src="' + d.item.img + '" alt="' + d.item.name + '" onerror="this.style.background=\'#f6dcdc\'">' +
      '<div class="tangz-ck-iteminfo"><p class="tangz-ck-itemname">' + d.item.name + "</p>" +
      '<div class="tangz-ck-itemsubs">' + d.item.subs.map(function (s) { return "<p>" + s + "</p>"; }).join("") + "</div>" +
      '<p class="tangz-ck-itemcount">x1</p></div>' +
      '<div class="tangz-ck-itemprice"><b>¥' + d.item.price + "</b><s>¥" + d.item.origin + "</s></div>";
    document.getElementById("tangz_ckRecs").innerHTML = d.recommends
      .map(function (r, i) {
        return (
          '<div class="tangz-ck-rec"><img src="' + r.img + '" alt="' + r.name + '" onerror="this.style.background=\'#f6dcdc\'">' +
          '<div class="tangz-ck-recinfo"><p class="tangz-ck-recname">' + r.name + '</p><p class="tangz-ck-recprice"><b>¥' + r.price + "</b><s>¥" + r.origin + "</s></p></div>" +
          '<button class="tangz-ck-recadd" data-i="' + i + '" aria-label="添加">＋</button></div>'
        );
      })
      .join("");
    tangzUpdateTotal();
  });

  /* 效果21: 合计金额 / 共优惠 实时联动 */
  function tangzUpdateTotal() {
    document.getElementById("tangz_ckTotal").textContent = "¥" + (base.price + extra.price).toFixed(1);
    document.getElementById("tangz_ckSave").textContent = "共优惠 ¥" + (base.discount + extra.discount).toFixed(1);
  }

  /* 效果22: 堂食/外带 就餐方式切换 */
  document.querySelectorAll(".tangz-ck-mode").forEach(function (m) {
    m.addEventListener("click", function () {
      document.querySelectorAll(".tangz-ck-mode").forEach(function (x) { x.classList.remove("tangz-ck-mode-on"); });
      m.classList.add("tangz-ck-mode-on");
      tangzToast(m.dataset.mode === "dine" ? "已选择：堂食 店内就餐" : "已选择：外带 到店自提");
    });
  });

  /* 效果23: 推荐商品 + 加入 -> 合计/优惠联动 */
  document.getElementById("tangz_ckRecs").addEventListener("click", function (e) {
    var btn = e.target.closest(".tangz-ck-recadd");
    if (!btn) return;
    var r = window.TANGZ_FALLBACK.checkout.recommends[+btn.dataset.i];
    extra.price += r.price;
    extra.discount += r.origin - r.price;
    btn.classList.add("tangz-ck-recadded");
    btn.textContent = "✓";
    tangzUpdateTotal();
    tangzToast("已搭配：" + r.name);
  });

  /* 效果24: 提交订单 -> toast + 跳转我的订单 */
  document.getElementById("tangz_ckSubmit").addEventListener("click", function () {
    tangzToast("订单提交成功，跳转我的订单…");
    setTimeout(function () { location.href = "orders.html"; }, 900);
  });
}

/* ---------- 我的订单 orders.html ---------- */
function tangzInitOrders() {
  var all = [];

  /* 效果25: fetch 渲染订单列表 */
  tangzFetchJSON("data/tangz-orders.json", window.TANGZ_FALLBACK.orders).then(function (d) {
    all = d.orders || [];
    tangzRenderOrders("all");
  });

  function tangzRenderOrders(brand) {
    var box = document.getElementById("tangz_odList");
    var items = brand === "all" ? all : all.filter(function (o) { return o.brand === brand; });
    if (!items.length) {
      box.innerHTML = '<p class="tangz-od-empty">暂无相关订单</p>';
      return;
    }
    box.innerHTML = items
      .map(function (o) {
        return (
          '<div class="tangz-od-card"><div class="tangz-od-top"><span class="tangz-od-tag">' + o.tag + '</span><b class="tangz-od-store">' + o.store + '</b><span class="tangz-od-status">已完成<i>›</i></span></div>' +
          '<p class="tangz-od-time">' + o.time + "</p>" +
          '<div class="tangz-od-body"><img src="' + o.img + '" alt="餐品图片" onerror="this.style.background=\'#f6dcdc\'">' +
          '<div class="tangz-od-price"><b>¥' + o.price + "</b><span>共" + o.count + "件</span></div></div>" +
          '<div class="tangz-od-btns"><button class="tangz-od-invoice">开发票</button><button class="tangz-od-rebuy">再来一单</button></div>' +
          "</div>"
        );
      })
      .join("");
  }

  /* 效果26: 品牌 Tab 切换过滤订单 */
  document.querySelectorAll(".tangz-od-tab").forEach(function (tab) {
    tab.addEventListener("click", function () {
      document.querySelectorAll(".tangz-od-tab").forEach(function (t) { t.classList.remove("tangz-od-tab-active"); });
      tab.classList.add("tangz-od-tab-active");
      tangzRenderOrders(tab.dataset.brand);
    });
  });

  /* 效果27: 开发票 / 再来一单 */
  document.getElementById("tangz_odList").addEventListener("click", function (e) {
    if (e.target.closest(".tangz-od-invoice")) tangzToast("电子发票申请已提交");
    if (e.target.closest(".tangz-od-rebuy")) location.href = "hotmenu.html";
  });
}

/* ---------- 启动 ---------- */
document.addEventListener("DOMContentLoaded", function () {
  var page = document.body.dataset.page;
  if (page === "index") tangzInitIndex();
  else if (page === "baisheng") tangzInitBaisheng();
  else if (page === "ai") tangzInitAi();
  else if (page === "dashen") tangzInitDashen();
  else if (page === "member") tangzInitMember();
  else if (page === "address") tangzInitAddress();
  else if (page === "hotmenu") tangzInitHotmenu();
  else if (page === "checkout") tangzInitCheckout();
  else if (page === "orders") tangzInitOrders();
});

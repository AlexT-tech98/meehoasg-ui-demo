/* MEEHOASG OPS V4 — Layout 02 "Nhịp giờ" (Sản xuất Kanban)
 * Kanban-only (NO Grid toggle). Desktop: 4 columns with pickup-hour headers.
 * Mobile: sticky .hybar 5-tab filter + hourly bands.
 * Uses delegated events, cached icon markup, and surgical DOM patching for single/bulk
 * status transitions & checkbox picks at 60fps on 200+ orders.
 */
(function () {
  'use strict';

  var NS = (window.MEE_HYBRID = window.MEE_HYBRID || {});
  NS.views = NS.views || {};

  var isComposingSearch = false;
  var highlightOrderId = '';
  var highlightTimer = null;

  var lastLayoutKey = '';
  var lastOrdersById = new Map();
  var cachedIcons = null;

  function store() { return NS.store; }
  function fmt() { return NS.fmt; }
  function icons() { return NS.icons; }
  function esc(v) { return fmt().esc(v); }
  function attr(v) { return fmt().attr(v); }

  function ico() {
    if (cachedIcons) return cachedIcons;
    var ic = icons();
    cachedIcons = {
      note: ic.svg('note', 'ico-sm'),
      tag: ic.svg('tag', 'ico-sm'),
      lock: ic.svg('lock', 'ico-sm'),
      image: ic.svg('image', 'ico-sm'),
      arrowLeft: ic.svg('arrowLeft'),
      arrowRight: ic.svg('arrowRight'),
      calendar: ic.svg('calendar'),
      chevronDown: ic.svg('chevronDown'),
      refresh: ic.svg('refresh'),
      search: ic.svg('search'),
      close: ic.svg('close'),
      flower: ic.svg('flower'),
      alert: ic.svg('alert'),
      shipTruck: ic.shipping('Shop book ship', 'ico-sm'),
      shipPickup: ic.shipping('Ghé lấy', 'ico-sm'),
      shipBook: ic.shipping('Khách tự book', 'ico-sm')
    };
    return cachedIcons;
  }

  var STAGE_CLASS = {
    'Chờ bó': 'is-wait',
    'Chờ giao': 'is-ship',
    'Chờ lấy': 'is-pick',
    'Đã giao': 'is-done'
  };

  function shippingShortLabel(shipping) {
    var s = String(shipping || '');
    if (/ghé lấy/i.test(s)) return 'Ghé lấy';
    if (/khách tự book/i.test(s)) return 'Khách book';
    return 'Shop giao';
  }

  function shippingIconFast(shipping) {
    var ic = ico();
    var s = String(shipping || '');
    if (/ghé lấy/i.test(s)) return ic.shipPickup;
    if (/khách tự book/i.test(s)) return ic.shipBook;
    return ic.shipTruck;
  }

  function groupOrdersByHour(orders, rangeMode) {
    var map = new Map();
    for (var i = 0; i < orders.length; i++) {
      var o = orders[i];
      var m = String(o.time || '').match(/^(\d{1,2}):(\d{2})/);
      var hourKey = m ? (m[1].length === 1 ? '0' + m[1] : m[1]) : '99';
      var label = m
        ? (rangeMode ? hourKey + ':00–' + hourKey + ':59' : hourKey + ':00')
        : 'Chưa rõ giờ';
      var grp = map.get(hourKey);
      if (!grp) {
        grp = { key: hourKey, label: label, items: [] };
        map.set(hourKey, grp);
      }
      grp.items.push(o);
    }
    return Array.from(map.values()).sort(function (a, b) {
      return a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
    });
  }

  function formatDateBadge(f, fmtRef) {
    var start = f.start || f.date;
    var end = f.end || start;
    if (!start || start === end) return fmtRef.dateVN(start);
    return fmtRef.dateVN(start) + ' → ' + fmtRef.dateVN(end);
  }

  function renderCard(o, st, opts) {
    var s = store();
    var f = fmt();
    var ic = ico();
    var selected = st.prodSelected.indexOf(o.id) >= 0;
    var prev = s.prevStatus(o);
    var next = s.nextStatus(o);
    var hideMoney = st.privacy && st.privacy.revenue;
    var isMultiDay = opts.searchScope === 'ALL_DATES' || opts.multiDay;

    var flagsHtml = '';
    if (o.note) flagsHtml += '<span class="rh-chip rh-chip-warn">' + ic.note + '<span>Note</span></span>';
    if (o.tagNoteFree) flagsHtml += '<span class="rh-chip">' + ic.tag + '<span>Tag</span></span>';
    if (o.card) flagsHtml += '<span class="rh-chip">Thiệp' + (o.cardQty > 1 ? ' ×' + o.cardQty : '') + '</span>';
    if (o.banner) flagsHtml += '<span class="rh-chip">Banner' + (o.bannerQty > 1 ? ' ×' + o.bannerQty : '') + '</span>';
    if (o.charmFee > 0) flagsHtml += '<span class="rh-chip">Charm</span>';
    if (o.paperFee > 0) flagsHtml += '<span class="rh-chip">Giấy</span>';
    if (o.vat > 0) flagsHtml += '<span class="rh-chip">VAT</span>';

    var imgs = o.images || [];
    var imgLoad = opts && opts.eagerImages ? 'eager' : 'lazy';
    var thumbsHtml = '';
    for (var i = 0; i < imgs.length; i++) {
      var img = imgs[i];
      thumbsHtml +=
        '<button type="button" class="nh-thumb-btn" data-open-lightbox="' + attr(o.id) + '" data-photo-idx="' + i + '" aria-label="Xem ảnh ' + (i + 1) + ' đơn ' + attr(o.customer) + '">' +
          '<img src="' + attr(img.thumb) + '" alt="' + attr(img.caption || 'Hoa') + '" loading="' + imgLoad + '" decoding="async">' +
        '</button>';
    }

    var payText = o.debt > 0 ? ('Nợ ' + f.vnd(o.debt)) : s.productionPaymentLabel(o);
    var payColorStyle = o.debt > 0 ? 'color:var(--danger);font-weight:600' : 'color:var(--success);font-weight:600';

    return (
      '<article class="nh-card' + (selected ? ' is-selected' : '') + (highlightOrderId === o.id ? ' is-highlight' : '') + '" data-prod-card="' + attr(o.id) + '">' +
        '<div class="nh-card-top">' +
          '<div class="nh-card-top-left">' +
            '<label class="nh-pick-wrap" title="' + attr(o.canOperate ? 'Chọn đơn chuyển hàng loạt' : (o.locked ? 'Đơn đã khóa' : 'Không có quyền thao tác')) + '">' +
              '<input type="checkbox" data-prod-pick="' + attr(o.id) + '"' + (selected ? ' checked' : '') + (o.canOperate ? '' : ' disabled') + ' aria-label="Chọn đơn ' + attr(o.customer) + '">' +
            '</label>' +
            '<span class="nh-time num">' + esc(o.time || '--:--') + '</span>' +
            (isMultiDay ? '<span class="rh-chip num">' + esc(f.dateVN(o.date)) + '</span>' : '') +
          '</div>' +
          '<div class="nh-card-top-right">' +
            (o.attention === 'near' ? '<span class="rh-chip rh-chip-warn">Sắp đến giờ</span>' : '') +
            (o.attention === 'late' ? '<span class="rh-chip rh-chip-danger">Trễ giờ</span>' : '') +
            (o.locked ? '<span class="rh-chip rh-chip-lock">' + ic.lock + '<span>Đã khóa</span></span>' : '') +
            '<span class="rh-chip">' + shippingIconFast(o.shipping) + '<span>' + esc(shippingShortLabel(o.shipping)) + '</span></span>' +
            (opts.showStage ? '<span class="rh-stage ' + (STAGE_CLASS[o.status] || 'is-wait') + '"><span class="rh-stage-mark" aria-hidden="true"></span><span>' + esc(o.status) + '</span></span>' : '') +
          '</div>' +
        '</div>' +

        '<div class="nh-customer-row"><div class="nh-customer">' + esc(o.customer) + '</div></div>' +

        '<div class="nh-bouquet-row">' +
          (o.bouquetSummary ? '<span class="nh-bouquet-pill">' + esc(o.bouquetSummary) + '</span>' : '<span></span>') +
          '<span class="nh-price num">' + (hideMoney ? '•••••• ₫' : esc(f.vnd(o.flowerTotal))) + '</span>' +
        '</div>' +

        '<div class="nh-flower-text">' + f.multiline(o.flower) + '</div>' +
        (flagsHtml ? '<div class="nh-flags">' + flagsHtml + '</div>' : '') +

        (imgs.length
          ? '<div class="nh-media-bar">' +
              '<div class="nh-thumbs">' + thumbsHtml + '</div>' +
              '<span class="nh-photo-count num" aria-label="' + imgs.length + ' ảnh">' + ic.image + '<span>' + imgs.length + '</span></span>' +
            '</div>'
          : '') +

        '<div class="nh-card-meta">' +
          '<span style="' + payColorStyle + '">' + esc(payText) + '</span>' +
          '<span>' + esc(o.sale) + '</span>' +
        '</div>' +

        '<div class="nh-card-actions' + (o.canOperate && prev && next ? ' has-3' : '') + '">' +
          '<button type="button" class="rh-btn rh-btn-secondary nh-btn-detail" data-open-drawer="' + attr(o.id) + '">Chi tiết</button>' +
          (o.canOperate && prev
            ? '<button type="button" class="rh-btn rh-btn-secondary" data-prod-status="' + attr(o.id) + '" data-target-status="' + attr(prev) + '">' +
                '<span class="ico ico-sm">' + ic.arrowLeft + '</span><span>' + esc(prev) + '</span>' +
              '</button>'
            : '') +
          (o.canOperate && next
            ? '<button type="button" class="rh-btn rh-btn-primary" data-prod-status="' + attr(o.id) + '" data-target-status="' + attr(next) + '">' +
                '<span>' + esc(next) + '</span><span class="ico ico-sm">' + ic.arrowRight + '</span>' +
              '</button>'
            : '') +
        '</div>' +
      '</article>'
    );
  }

  function buildLaneInnerHtml(laneStatus, laneOrders, st, opts) {
    var groups = groupOrdersByHour(laneOrders, false);
    var head =
      '<header class="nh-lane-head">' +
        '<span class="rh-stage ' + (STAGE_CLASS[laneStatus] || 'is-wait') + '">' +
          '<span class="rh-stage-mark" aria-hidden="true"></span>' +
          '<span>' + esc(laneStatus) + '</span>' +
        '</span>' +
        '<span class="nh-lane-count num">' + laneOrders.length + '</span>' +
      '</header>';

    if (!groups.length) return head + '<div class="nh-lane-empty">Chưa có đơn</div>';

    var body = '';
    var laneIdx = 0;
    for (var g = 0; g < groups.length; g++) {
      var grp = groups[g];
      var cardsHtml = '';
      for (var i = 0; i < grp.items.length; i++) {
        var cardOpts = {
          searchScope: opts.searchScope,
          multiDay: opts.multiDay,
          showStage: opts.showStage,
          eagerImages: laneIdx < 3
        };
        cardsHtml += renderCard(grp.items[i], st, cardOpts);
        laneIdx++;
      }
      body +=
        '<div class="nh-hour-group" data-hour-key="' + attr(grp.key) + '">' +
          '<div class="nh-hour-head">' +
            '<span class="num">' + esc(grp.label) + '</span>' +
            '<span class="nh-hour-count num">' + grp.items.length + ' đơn</span>' +
          '</div>' +
          cardsHtml +
        '</div>';
    }
    return head + body;
  }

  function buildBoardHtml(res, st, mobile) {
    var s = store();
    var ic = ico();
    var f = st.filters.production;
    var multiDay = (f.start || f.date) !== (f.end || f.start || f.date);

    if (st.simState === 'loading') {
      return (
        '<div class="rh-skeleton-grid" aria-label="Đang tải dữ liệu Sản xuất">' +
          s.PRODUCTION_STATUSES.map(function (laneName) {
            return (
              '<section class="rh-skeleton-lane">' +
                '<div class="nh-lane-head"><strong>' + esc(laneName) + '</strong><span class="nh-lane-count num">—</span></div>' +
                '<div class="rh-sk-card"><div class="rh-sk w-40"></div><div class="rh-sk w-70"></div><div class="rh-sk h-48"></div><div class="rh-sk w-90"></div></div>' +
                '<div class="rh-sk-card"><div class="rh-sk w-40"></div><div class="rh-sk w-90"></div><div class="rh-sk h-48"></div></div>' +
              '</section>'
            );
          }).join('') +
        '</div>'
      );
    }

    if (st.simState === 'error') {
      return (
        '<div class="rh-error-state" role="alert">' +
          '<span class="ico ico-lg">' + ic.alert + '</span>' +
          '<h3>Không thể tải bảng Sản xuất</h3>' +
          '<p>Kết nối tạm thời gián đoạn. Vui lòng thử lại để đồng bộ tiến độ các bó hoa.</p>' +
          '<button type="button" class="rh-btn rh-btn-primary" id="prodRetryBtn">Thử lại</button>' +
        '</div>'
      );
    }

    if (st.simState === 'empty' || !res.orders.length) {
      var hasQuery = !!String(f.q || '').trim();
      return (
        '<div class="rh-empty-state">' +
          '<span class="ico ico-lg">' + ic.flower + '</span>' +
          '<h3>' + (hasQuery ? 'Không tìm thấy đơn phù hợp' : 'Chưa có đơn sản xuất trong khoảng ngày') + '</h3>' +
          '<p>' + (hasQuery ? 'Thử xóa từ khóa hoặc bỏ giới hạn ngày để tìm trên toàn hệ thống.' : 'Chọn khoảng ngày khác hoặc tạo đơn mới để bắt đầu điều phối.') + '</p>' +
          '<div class="rh-toolbar-controls">' +
            (hasQuery ? '<button type="button" class="rh-btn rh-btn-secondary" id="prodResetFilterBtn">Xóa bộ lọc tìm kiếm</button>' : '') +
            (st.simState === 'empty' ? '<button type="button" class="rh-btn rh-btn-primary" id="prodRetryBtn">Khôi phục dữ liệu</button>' : '') +
          '</div>' +
        '</div>'
      );
    }

    if (mobile) {
      var activeTab = f.statusTab || 'Chờ bó';
      var validTabs = ['Tất cả'].concat(s.PRODUCTION_STATUSES);
      if (validTabs.indexOf(activeTab) < 0) activeTab = 'Tất cả';
      var list = activeTab === 'Tất cả'
        ? res.orders
        : res.orders.filter(function (o) { return o.status === activeTab; });

      if (!list.length) {
        return '<div class="nh-lane-empty">Chưa có đơn ở trạng thái "' + esc(activeTab) + '".</div>';
      }

      var groups = groupOrdersByHour(list, true);
      var mobileIdx = 0;
      return (
        '<div class="nh-mobile-list">' +
          groups.map(function (grp) {
            return (
              '<section class="nh-hour-group">' +
                '<div class="nh-mobile-band-head">' +
                  '<span class="num">' + esc(grp.label) + '</span>' +
                  '<span class="nh-hour-count num">' + grp.items.length + ' đơn</span>' +
                '</div>' +
                grp.items.map(function (o) {
                  var eager = mobileIdx < 4;
                  mobileIdx++;
                  return renderCard(o, st, {
                    searchScope: res.searchScope,
                    multiDay: multiDay,
                    showStage: activeTab === 'Tất cả',
                    eagerImages: eager
                  });
                }).join('') +
              '</section>'
            );
          }).join('') +
        '</div>'
      );
    }

    // Desktop: 4 Kanban columns with pickup-hour headers inside each lane
    var buckets = { 'Chờ bó': [], 'Chờ giao': [], 'Chờ lấy': [], 'Đã giao': [] };
    for (var i = 0; i < res.orders.length; i++) {
      var ord = res.orders[i];
      if (buckets[ord.status]) buckets[ord.status].push(ord);
    }

    var opts = { searchScope: res.searchScope, multiDay: multiDay, showStage: false };
    return (
      '<div class="nh-kanban">' +
        s.PRODUCTION_STATUSES.map(function (laneStatus) {
          return (
            '<section class="nh-lane" data-prod-lane="' + attr(laneStatus) + '">' +
              buildLaneInnerHtml(laneStatus, buckets[laneStatus] || [], st, opts) +
            '</section>'
          );
        }).join('') +
      '</div>'
    );
  }

  function buildStatsHtml(res, st, mobile) {
    var s = store();
    var activeTab = (st.filters.production && st.filters.production.statusTab) || 'Chờ bó';

    if (mobile) {
      var tabs = ['Tất cả'].concat(s.PRODUCTION_STATUSES);
      return (
        '<div class="hybar" role="region" aria-label="Lọc trạng thái sản xuất">' +
          '<div class="nh-mobile-tabs" role="tablist">' +
            tabs.map(function (tab) {
              var count = tab === 'Tất cả' ? res.total : (res.counts[tab] || 0);
              var on = activeTab === tab;
              return (
                '<button type="button" role="tab" aria-selected="' + (on ? 'true' : 'false') + '" class="nh-mobile-tab' + (on ? ' is-active' : '') + '" data-prod-tab="' + attr(tab) + '">' +
                  '<span class="nh-mobile-tab-num num">' + count + '</span>' +
                  '<span>' + esc(tab) + '</span>' +
                '</button>'
              );
            }).join('') +
          '</div>' +
        '</div>'
      );
    }

    return (
      '<div class="nh-stats-row" role="group" aria-label="Tổng hợp 4 trạng thái sản xuất">' +
        s.PRODUCTION_STATUSES.map(function (status) {
          var on = activeTab === status;
          return (
            '<button type="button" class="nh-stat-pill' + (on ? ' is-active' : '') + '" data-prod-lane-jump="' + attr(status) + '">' +
              '<span class="nh-stat-left">' +
                '<span class="rh-stage ' + (STAGE_CLASS[status] || 'is-wait') + '">' +
                  '<span class="rh-stage-mark" aria-hidden="true"></span>' +
                  '<span>' + esc(status) + '</span>' +
                '</span>' +
              '</span>' +
              '<span class="nh-stat-count num" data-stat-count="' + attr(status) + '">' + (res.counts[status] || 0) + '</span>' +
            '</button>'
          );
        }).join('') +
      '</div>'
    );
  }

  function buildBulkBarHtml(st) {
    if (!st.prodSelected || !st.prodSelected.length) return '';
    var ic = ico();
    return (
      '<div class="nh-bulk-bar" role="region" aria-label="Thao tác hàng loạt">' +
        '<strong class="num">Đã chọn ' + st.prodSelected.length + ' đơn</strong>' +
        '<div class="nh-bulk-actions">' +
          '<button type="button" class="rh-btn rh-btn-sm rh-btn-secondary" id="prodBulkClearBtn">Bỏ chọn</button>' +
          '<button type="button" class="rh-btn rh-btn-sm rh-btn-secondary" id="prodBulkBackBtn">' +
            '<span class="ico ico-sm">' + ic.arrowLeft + '</span><span>Lùi trạng thái</span>' +
          '</button>' +
          '<button type="button" class="rh-btn rh-btn-sm rh-btn-primary" id="prodBulkNextBtn">' +
            '<span>Tiến trạng thái</span><span class="ico ico-sm">' + ic.arrowRight + '</span>' +
          '</button>' +
        '</div>' +
      '</div>'
    );
  }

  function buildScopeText(res, q) {
    if (String(q || '').trim()) {
      return 'Tìm kiếm (' + (res.searchScope === 'ALL_DATES' ? 'Tất cả ngày' : 'Trong khoảng ngày') + ') · ' + res.total + ' kết quả';
    }
    return res.total + ' đơn trong kỳ · ' + res.pending + ' đang xử lý';
  }

  function captureSnapshot(orders, selectedList) {
    var selSet = new Set(selectedList || []);
    var map = new Map();
    for (var i = 0; i < orders.length; i++) {
      var o = orders[i];
      map.set(o.id, {
        status: o.status,
        updatedAt: o.updatedAt,
        selected: selSet.has(o.id),
        locked: o.locked
      });
    }
    return map;
  }

  function patchSingleCardMove(o, fromStatus, toStatus, res, st) {
    var f = st.filters.production;
    var multiDay = (f.start || f.date) !== (f.end || f.start || f.date);
    var opts = { searchScope: res.searchScope, multiDay: multiDay, showStage: false };

    // 1. Remove card from old lane/hour-group
    var oldCard = document.querySelector('[data-prod-card="' + o.id + '"]');
    var fromLane = document.querySelector('[data-prod-lane="' + fromStatus + '"]');
    if (oldCard) {
      var oldGroup = oldCard.closest('.nh-hour-group');
      oldCard.remove();
      if (oldGroup) {
        var remaining = oldGroup.querySelectorAll('[data-prod-card]').length;
        if (!remaining) {
          oldGroup.remove();
        } else {
          var hc = oldGroup.querySelector('.nh-hour-count');
          if (hc) hc.textContent = remaining + ' đơn';
        }
      }
    }
    if (fromLane) {
      var fromCount = fromLane.querySelectorAll('[data-prod-card]').length;
      var fromLaneCountEl = fromLane.querySelector('.nh-lane-count');
      if (fromLaneCountEl) fromLaneCountEl.textContent = String(fromCount);
      if (!fromCount && !fromLane.querySelector('.nh-lane-empty')) {
        var emptyDiv = document.createElement('div');
        emptyDiv.className = 'nh-lane-empty';
        emptyDiv.textContent = 'Chưa có đơn';
        fromLane.appendChild(emptyDiv);
      }
    }

    // 2. Insert updated card into target lane in hour order
    var toLane = document.querySelector('[data-prod-lane="' + toStatus + '"]');
    if (toLane) {
      var emptyMsg = toLane.querySelector('.nh-lane-empty');
      if (emptyMsg) emptyMsg.remove();

      var m = String(o.time || '').match(/^(\d{1,2}):(\d{2})/);
      var hourKey = m ? (m[1].length === 1 ? '0' + m[1] : m[1]) : '99';
      var hourLabel = m ? hourKey + ':00' : 'Chưa rõ giờ';

      var targetGroup = toLane.querySelector('.nh-hour-group[data-hour-key="' + hourKey + '"]');
      if (!targetGroup) {
        targetGroup = document.createElement('div');
        targetGroup.className = 'nh-hour-group';
        targetGroup.setAttribute('data-hour-key', hourKey);
        targetGroup.innerHTML =
          '<div class="nh-hour-head">' +
            '<span class="num">' + esc(hourLabel) + '</span>' +
            '<span class="nh-hour-count num">1 đơn</span>' +
          '</div>';
        var existingGroups = toLane.querySelectorAll('.nh-hour-group');
        var inserted = false;
        for (var gi = 0; gi < existingGroups.length; gi++) {
          if ((existingGroups[gi].getAttribute('data-hour-key') || '') > hourKey) {
            toLane.insertBefore(targetGroup, existingGroups[gi]);
            inserted = true;
            break;
          }
        }
        if (!inserted) toLane.appendChild(targetGroup);
      }

      var temp = document.createElement('div');
      temp.innerHTML = renderCard(o, st, opts);
      var newCard = temp.firstElementChild;
      if (newCard) {
        targetGroup.appendChild(newCard);
      }
      var newGroupCount = targetGroup.querySelectorAll('[data-prod-card]').length;
      var gc = targetGroup.querySelector('.nh-hour-count');
      if (gc) gc.textContent = newGroupCount + ' đơn';

      var toLaneCountEl = toLane.querySelector('.nh-lane-count');
      if (toLaneCountEl) toLaneCountEl.textContent = String(toLane.querySelectorAll('[data-prod-card]').length);
    }
  }

  /* Surgical 2-lane / selection patch on desktop when orders list didn't change membership */
  function trySurgicalPatch(res, st, mobile, layoutKey) {
    if (mobile || layoutKey !== lastLayoutKey || st.simState !== 'normal') return false;
    if (!lastOrdersById.size || lastOrdersById.size !== res.orders.length) return false;

    var movedOrders = [];
    var changedStatusLanes = new Set();
    var selectionOnlyIds = [];
    var orderChanged = false;

    for (var i = 0; i < res.orders.length; i++) {
      var o = res.orders[i];
      var prev = lastOrdersById.get(o.id);
      if (!prev) return false;
      var nowSel = st.prodSelected.indexOf(o.id) >= 0;
      if (prev.status !== o.status) {
        movedOrders.push({ order: o, from: prev.status, to: o.status });
        changedStatusLanes.add(prev.status);
        changedStatusLanes.add(o.status);
        orderChanged = true;
      } else if (prev.updatedAt !== o.updatedAt || prev.locked !== o.locked) {
        changedStatusLanes.add(o.status);
        orderChanged = true;
      } else if (prev.selected !== nowSel) {
        selectionOnlyIds.push({ id: o.id, selected: nowSel });
      }
    }

    if (!orderChanged && !selectionOnlyIds.length) return true;

    // Update counts + bulk bar
    var subEl = document.getElementById('prodSubText');
    if (subEl) subEl.textContent = buildScopeText(res, st.filters.production.q);

    var s = store();
    s.PRODUCTION_STATUSES.forEach(function (stName) {
      var el = document.querySelector('[data-stat-count="' + stName + '"]');
      if (el) el.textContent = String(res.counts[stName] || 0);
    });
    var navBadge = document.querySelector('[data-nav-badge="production"]');
    if (navBadge) navBadge.textContent = String(res.pending || 0);
    NS._prodPendingBadge = res.pending || 0;

    var bulkSlot = document.getElementById('prodBulkSlot');
    if (bulkSlot) bulkSlot.innerHTML = buildBulkBarHtml(st);

    if (!orderChanged && selectionOnlyIds.length) {
      selectionOnlyIds.forEach(function (item) {
        var card = document.querySelector('[data-prod-card="' + item.id + '"]');
        if (card) {
          card.classList.toggle('is-selected', item.selected);
          var cb = card.querySelector('[data-prod-pick]');
          if (cb) cb.checked = item.selected;
        }
      });
      lastOrdersById = captureSnapshot(res.orders, st.prodSelected);
      return true;
    }

    if (movedOrders.length === 1 && changedStatusLanes.size <= 2) {
      patchSingleCardMove(movedOrders[0].order, movedOrders[0].from, movedOrders[0].to, res, st);
      lastOrdersById = captureSnapshot(res.orders, st.prodSelected);
      return true;
    }

    if (changedStatusLanes.size <= 2) {
      var f = st.filters.production;
      var multiDay = (f.start || f.date) !== (f.end || f.start || f.date);
      var opts = { searchScope: res.searchScope, multiDay: multiDay, showStage: false };
      changedStatusLanes.forEach(function (laneStatus) {
        var laneEl = document.querySelector('[data-prod-lane="' + laneStatus + '"]');
        if (!laneEl) return;
        var laneOrders = res.orders.filter(function (o) { return o.status === laneStatus; });
        laneEl.innerHTML = buildLaneInnerHtml(laneStatus, laneOrders, st, opts);
      });
      lastOrdersById = captureSnapshot(res.orders, st.prodSelected);
      return true;
    }

    return false;
  }

  function bindShellDelegation(shellEl) {
    if (!shellEl || shellEl.dataset.delegated) return;
    shellEl.dataset.delegated = '1';
    var s = store();

    shellEl.addEventListener('click', function (e) {
      var target = e.target;
      if (!target || !target.closest) return;

      var lightBtn = target.closest('[data-open-lightbox]');
      if (lightBtn) {
        e.stopPropagation();
        var lid = lightBtn.getAttribute('data-open-lightbox');
        var idx = Number(lightBtn.getAttribute('data-photo-idx') || 0);
        var lo = s.getOrderById(lid);
        if (lo && NS.overlays && typeof NS.overlays.openLightbox === 'function') {
          NS.overlays.openLightbox(lo.images, idx);
        }
        return;
      }

      var drawerBtn = target.closest('[data-open-drawer]');
      if (drawerBtn) {
        var did = drawerBtn.getAttribute('data-open-drawer');
        if (NS.overlays && typeof NS.overlays.openDrawer === 'function') {
          NS.overlays.openDrawer(did, 'production');
        }
        return;
      }

      var statusBtn = target.closest('[data-prod-status]');
      if (statusBtn) {
        var y = window.scrollY;
        var sid = statusBtn.getAttribute('data-prod-status');
        var tgt = statusBtn.getAttribute('data-target-status');
        var r = s.changeStatus(sid, tgt);
        if (r.ok) {
          highlightOrderId = sid;
          clearTimeout(highlightTimer);
          highlightTimer = setTimeout(function () {
            highlightOrderId = '';
            var cardEl = document.querySelector('[data-prod-card="' + sid + '"]');
            if (cardEl) cardEl.classList.remove('is-highlight');
          }, 950);
          if (NS.toast) NS.toast('Đã chuyển sang "' + r.status + '".');
        } else if (NS.toast) {
          NS.toast(r.message, true);
        }
        window.scrollTo(0, y);
        return;
      }

      var tabBtn = target.closest('[data-prod-tab]');
      if (tabBtn) {
        var ty = window.scrollY;
        s.setFilter('production', { statusTab: tabBtn.getAttribute('data-prod-tab') });
        window.scrollTo(0, ty);
        return;
      }

      var jumpBtn = target.closest('[data-prod-lane-jump]');
      if (jumpBtn) {
        var status = jumpBtn.getAttribute('data-prod-lane-jump');
        var jy = window.scrollY;
        s.setFilter('production', { statusTab: status });
        window.scrollTo(0, jy);
        var lane = shellEl.querySelector('[data-prod-lane="' + status + '"]');
        if (lane && typeof lane.scrollIntoView === 'function') {
          lane.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
        }
        return;
      }

      if (target.closest('#prodBulkClearBtn')) {
        var cy = window.scrollY;
        s.clearProdSelect();
        window.scrollTo(0, cy);
        return;
      }

      if (target.closest('#prodBulkBackBtn')) {
        var by = window.scrollY;
        var rb = s.bulkChangeStatus('back');
        if (NS.toast) NS.toast(rb.message, !rb.ok);
        window.scrollTo(0, by);
        return;
      }

      if (target.closest('#prodBulkNextBtn')) {
        var ny = window.scrollY;
        var rn = s.bulkChangeStatus('forward');
        if (NS.toast) NS.toast(rn.message, !rn.ok);
        window.scrollTo(0, ny);
        return;
      }

      if (target.closest('#prodRetryBtn')) {
        s.setSimState('normal');
        return;
      }

      if (target.closest('#prodResetFilterBtn')) {
        s.setFilter('production', { q: '' });
        return;
      }

      if (target.closest('#prodSearchClear')) {
        var inp = document.getElementById('prodSearchInput');
        if (inp) inp.value = '';
        s.setFilter('production', { q: '' });
        return;
      }

      if (target.closest('#prodDateBtn')) {
        if (NS.overlays && typeof NS.overlays.openDatePicker === 'function') {
          NS.overlays.openDatePicker('production', 'range');
        }
        return;
      }

      if (target.closest('#prodRefreshBtn')) {
        if (NS.renderNow) NS.renderNow();
        if (NS.toast) NS.toast('Đã làm mới bảng Sản xuất.');
      }
    });

    shellEl.addEventListener('change', function (e) {
      var target = e.target;
      if (!target) return;
      if (target.hasAttribute('data-prod-pick')) {
        var y = window.scrollY;
        var id = target.getAttribute('data-prod-pick');
        var ok = s.toggleProdSelect(id, !!target.checked);
        if (!ok && NS.toast) {
          NS.toast('Đơn đã khóa hoặc tài khoản không có quyền thao tác.', true);
        }
        window.scrollTo(0, y);
        return;
      }
      if (target.id === 'prodScopeCheck') {
        s.setFilter('production', { searchWithinRange: !!target.checked });
      }
    });

    var searchInput = document.getElementById('prodSearchInput');
    if (searchInput && !searchInput.dataset.bound) {
      searchInput.dataset.bound = '1';
      searchInput.addEventListener('compositionstart', function () { isComposingSearch = true; });
      searchInput.addEventListener('compositionend', function (e) {
        isComposingSearch = false;
        s.setFilter('production', { q: e.target.value });
      });
      searchInput.addEventListener('input', function (e) {
        if (isComposingSearch || e.isComposing) return;
        s.setFilter('production', { q: e.target.value });
      });
      searchInput.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && searchInput.value) {
          searchInput.value = '';
          s.setFilter('production', { q: '' });
        }
      });
    }
  }

  function render(container, st) {
    if (!container) return;
    var s = store();
    var f = st.filters.production;
    var res = s.getProductionOrders({});
    NS._prodPendingBadge = res.pending || 0;
    var navBadge = document.querySelector('[data-nav-badge="production"]');
    if (navBadge) navBadge.textContent = String(NS._prodPendingBadge);
    var mobile = NS.isMobile ? NS.isMobile() : window.innerWidth <= 960;
    var q = String(f.q || '');
    var hasQuery = !!q.trim();
    var ic = ico();

    var layoutKey = [
      mobile ? 'm' : 'd',
      st.role,
      st.datasetSize,
      st.simState,
      st.privacy && st.privacy.revenue ? 'p1' : 'p0',
      f.start || f.date,
      f.end || f.date,
      q,
      f.searchWithinRange ? '1' : '0',
      mobile ? (f.statusTab || 'Chờ bó') : 'all'
    ].join('|');

    var existingShell = container.querySelector('#prodShell');
    if (existingShell) {
      if (trySurgicalPatch(res, st, mobile, layoutKey)) {
        return;
      }

      var subEl = document.getElementById('prodSubText');
      if (subEl) subEl.textContent = buildScopeText(res, q);

      var inp = document.getElementById('prodSearchInput');
      if (inp && !isComposingSearch && inp.value !== q) inp.value = q;

      var clearBtn = document.getElementById('prodSearchClear');
      if (clearBtn) clearBtn.classList.toggle('hidden', !q);

      var scopeSlot = document.getElementById('prodScopeSlot');
      if (scopeSlot) {
        scopeSlot.innerHTML = hasQuery
          ? '<label class="rh-check-label"><input type="checkbox" id="prodScopeCheck"' + (f.searchWithinRange ? ' checked' : '') + '><span>Chỉ tìm trong khoảng ngày</span></label>'
          : '';
      }

      var dateText = document.getElementById('prodDateText');
      if (dateText) dateText.textContent = formatDateBadge(f, fmt());

      var statsSlot = document.getElementById('prodStatsSlot');
      if (statsSlot) statsSlot.innerHTML = buildStatsHtml(res, st, mobile);

      var bulkSlot = document.getElementById('prodBulkSlot');
      if (bulkSlot) bulkSlot.innerHTML = buildBulkBarHtml(st);

      var boardSlot = document.getElementById('prodBoardSlot');
      if (boardSlot) boardSlot.innerHTML = buildBoardHtml(res, st, mobile);

      lastLayoutKey = layoutKey;
      lastOrdersById = captureSnapshot(res.orders, st.prodSelected);
      return;
    }

    container.innerHTML =
      '<div id="prodShell" class="nh-shell">' +
        '<section class="rh-sticky-bar" aria-label="Thanh điều khiển Sản xuất">' +
          '<div class="rh-toolbar-head">' +
            '<div class="rh-toolbar-title">' +
              '<h1>Sản xuất — Nhịp giờ</h1>' +
              '<span id="prodSubText" class="rh-toolbar-sub num">' + esc(buildScopeText(res, q)) + '</span>' +
            '</div>' +
            '<div class="rh-toolbar-controls">' +
              '<button type="button" class="rh-btn rh-btn-secondary" id="prodDateBtn">' +
                '<span class="ico ico-sm">' + ic.calendar + '</span>' +
                '<span id="prodDateText" class="num">' + esc(formatDateBadge(f, fmt())) + '</span>' +
                '<span class="ico ico-sm">' + ic.chevronDown + '</span>' +
              '</button>' +
              '<button type="button" class="rh-icon-btn rh-desktop-only" id="prodRefreshBtn" aria-label="Làm mới bảng Sản xuất">' +
                '<span class="ico ico-sm">' + ic.refresh + '</span>' +
              '</button>' +
            '</div>' +
          '</div>' +
          '<div class="rh-toolbar-controls">' +
            '<div class="rh-search-wrap">' +
              '<span class="ico ico-sm rh-search-ico">' + ic.search + '</span>' +
              '<input id="prodSearchInput" class="rh-input" type="search" value="' + attr(q) + '" placeholder="Tìm mã đơn, khách, SĐT, mẫu hoa" autocomplete="off">' +
              '<button type="button" id="prodSearchClear" class="rh-search-clear' + (q ? '' : ' hidden') + '" aria-label="Xóa từ khóa">' +
                '<span class="ico ico-sm">' + ic.close + '</span>' +
              '</button>' +
            '</div>' +
            '<div id="prodScopeSlot">' +
              (hasQuery ? '<label class="rh-check-label"><input type="checkbox" id="prodScopeCheck"' + (f.searchWithinRange ? ' checked' : '') + '><span>Chỉ tìm trong khoảng ngày</span></label>' : '') +
            '</div>' +
          '</div>' +
          (mobile ? '' : '<div id="prodStatsSlot">' + buildStatsHtml(res, st, false) + '</div>') +
          '<div id="prodBulkSlot">' + buildBulkBarHtml(st) + '</div>' +
        '</section>' +
        (mobile ? '<div id="prodStatsSlot">' + buildStatsHtml(res, st, true) + '</div>' : '') +
        '<div id="prodBoardSlot">' + buildBoardHtml(res, st, mobile) + '</div>' +
      '</div>';

    bindShellDelegation(container.querySelector('#prodShell'));
    lastLayoutKey = layoutKey;
    lastOrdersById = captureSnapshot(res.orders, st.prodSelected);
  }

  render.render = render;
  NS.views.production = render;
})();

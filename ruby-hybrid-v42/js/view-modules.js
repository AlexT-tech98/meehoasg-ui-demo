/* MEEHOASG OPS V4 — 6 Remaining Modules:
 * dashboard (Tổng quan), debt (Công nợ), payment (Payment Check),
 * kpi (Báo cáo / KPI), flowers (Nguyên liệu), admin (Cài đặt)
 * Registers onto window.MEE_HYBRID.views
 */
(function () {
  'use strict';

  var NS = (window.MEE_HYBRID = window.MEE_HYBRID || {});
  NS.views = NS.views || {};

  var dashUrgentFilter = 'all'; // 'all' | 'near' | 'late' | 'HH'

  function store() { return NS.store; }
  function fmt() { return NS.fmt; }
  function icons() { return NS.icons; }
  function ov() { return NS.overlays; }
  function esc(v) { return fmt().esc(v); }
  function attr(v) { return fmt().attr(v); }
  function icon(name, cls) { return icons().svg(name, cls); }
  function toast(msg, isErr) {
    if (typeof NS.toast === 'function') NS.toast(msg, !!isErr);
  }
  function isMobile() {
    return typeof NS.isMobile === 'function' ? NS.isMobile() : window.innerWidth <= 960;
  }

  function formatRangeText(f) {
    var d = fmt();
    var start = f.start || f.date || store().todayISO();
    var end = f.end || start;
    return start === end ? d.dateVN(start) : (d.dateVN(start) + ' → ' + d.dateVN(end));
  }

  function renderAccessDenied(container, title, st) {
    var fallback = store().getDefaultModule(st.role);
    container.innerHTML =
      '<div class="rh-error-state" role="alert">' +
        '<span class="ico ico-lg">' + icon('lock') + '</span>' +
        '<h3>Không có quyền truy cập ' + esc(title) + '</h3>' +
        '<p>Vai trò hiện tại (' + esc(st.role) + ') không được phép mở phân hệ này.</p>' +
        '<button type="button" class="rh-btn rh-btn-primary" id="modBackDefaultBtn">Về trang mặc định</button>' +
      '</div>';
    var btn = container.querySelector('#modBackDefaultBtn');
    if (btn) {
      btn.addEventListener('click', function () {
        if (typeof NS.navigate === 'function') NS.navigate(fallback);
        else store().setModule(fallback);
      });
    }
  }

  function renderSimStateIfNeeded(container, st, opts) {
    if (st.simState === 'loading') {
      var cols = opts.skeletonCols || 3;
      var items = [];
      for (var i = 0; i < cols; i++) {
        items.push('<div class="rh-sk-card"><div class="rh-sk w-40"></div><div class="rh-sk w-70"></div><div class="rh-sk h-48"></div><div class="rh-sk w-90"></div></div>');
      }
      container.innerHTML =
        '<div class="mod-shell">' +
          '<div class="mod-metrics-3">' + items.join('') + '</div>' +
        '</div>';
      return true;
    }
    if (st.simState === 'error') {
      container.innerHTML =
        '<div class="rh-error-state" role="alert">' +
          '<span class="ico ico-lg">' + icon('alert') + '</span>' +
          '<h3>' + esc(opts.errorTitle || 'Không thể tải dữ liệu') + '</h3>' +
          '<p>' + esc(opts.errorDesc || 'Kết nối tạm thời gián đoạn. Nhấn Thử lại để đồng bộ lại màn hình.') + '</p>' +
          '<button type="button" class="rh-btn rh-btn-primary" id="modSimRetryBtn">Thử lại</button>' +
        '</div>';
      var btn = container.querySelector('#modSimRetryBtn');
      if (btn) btn.addEventListener('click', function () { store().setSimState('normal'); });
      return true;
    }
    if (st.simState === 'empty') {
      container.innerHTML =
        '<div class="rh-empty-state">' +
          '<span class="ico ico-lg">' + icon(opts.emptyIcon || 'orders') + '</span>' +
          '<h3>' + esc(opts.emptyTitle || 'Chưa có dữ liệu phù hợp') + '</h3>' +
          '<p>' + esc(opts.emptyDesc || 'Thử đổi bộ lọc ngày hoặc khôi phục dữ liệu mẫu.') + '</p>' +
          '<button type="button" class="rh-btn rh-btn-primary" id="modSimRestoreBtn">Khôi phục dữ liệu</button>' +
        '</div>';
      var rBtn = container.querySelector('#modSimRestoreBtn');
      if (rBtn) rBtn.addEventListener('click', function () { store().setSimState('normal'); });
      return true;
    }
    return false;
  }

  /* ==========================================================================
     1. DASHBOARD (Tổng quan — ADMIN)
     ========================================================================== */
  function renderDashboard(container, st) {
    if (!container) return;
    if (st.role !== 'ADMIN') return renderAccessDenied(container, 'Tổng quan', st);

    var s = store();
    var f = fmt();
    var range = (st.filters && st.filters.dashboard) || {};

    var headerHtml =
      '<section class="rh-sticky-bar" aria-label="Thanh lọc Tổng quan">' +
        '<div class="rh-toolbar-head">' +
          '<div class="rh-toolbar-title">' +
            '<h1>Tổng quan</h1>' +
            '<span class="rh-toolbar-sub num">Tình hình vận hành · ' + esc(formatRangeText(range)) + '</span>' +
          '</div>' +
          '<div class="rh-toolbar-controls">' +
            '<button type="button" class="rh-btn rh-btn-secondary" id="dashDateBtn">' +
              '<span class="ico ico-sm">' + icon('calendar') + '</span>' +
              '<span class="num">' + esc(formatRangeText(range)) + '</span>' +
              '<span class="ico ico-sm">' + icon('chevronDown') + '</span>' +
            '</button>' +
            '<button type="button" class="rh-icon-btn rh-desktop-only" id="dashRefreshBtn" aria-label="Làm mới Tổng quan">' +
              '<span class="ico ico-sm">' + icon('refresh') + '</span>' +
            '</button>' +
          '</div>' +
        '</div>' +
      '</section>';

    if (st.simState !== 'normal') {
      container.innerHTML = '<div class="mod-shell">' + headerHtml + '<div id="dashSimBody"></div></div>';
      bindDashboardToolbar(container);
      renderSimStateIfNeeded(container.querySelector('#dashSimBody'), st, {
        skeletonCols: 4,
        emptyIcon: 'dashboard',
        emptyTitle: 'Chưa có đơn hàng trong khoảng ngày',
        errorTitle: 'Không tải được số liệu Tổng quan'
      });
      return;
    }

    var r = s.getDashboardSummary({});
    var sum = r.summary || {};
    var priv = st.privacy || {};
    function visMoney(val, key) {
      return priv[key] ? '•••••• ₫' : f.vnd(val);
    }
    function eyeBtn(key, label, inline) {
      var hidden = !!priv[key];
      return (
        '<button type="button" class="mod-eye-btn' + (inline ? ' is-inline' : '') + '" data-privacy-key="' + attr(key) + '" aria-pressed="' + hidden + '" aria-label="' + attr((hidden ? 'Hiện ' : 'Ẩn ') + label) + '" title="' + attr((hidden ? 'Hiện ' : 'Ẩn ') + label) + '">' +
          '<span class="ico ico-sm">' + icon(hidden ? 'eyeOff' : 'eye') + '</span>' +
        '</button>'
      );
    }

    var ordersCount = Number(sum.orders) || 0;
    var delivered = Number(sum['Đã giao']) || 0;
    var revenue = Number(sum.revenue) || 0;
    var average = ordersCount ? Math.round(revenue / ordersCount) : 0;
    var wiOrders = Number(sum.walkInOrders) || 0;
    var wiRev = Number(sum.walkInRevenue) || 0;
    var wiUnv = Number(sum.walkInTransferUnverifiedRevenue) || 0;

    var revFootExtra = wiOrders
      ? '<div class="dash-kpi-walkin">Vãng lai: ' + esc(visMoney(wiRev, 'revenue')) + (wiUnv ? ' · CK chưa xác minh: ' + esc(visMoney(wiUnv, 'revenue')) : '') + '</div>'
      : '';

    var metricsHtml =
      '<section class="dash-kpi-unified" aria-label="Chỉ số vận hành">' +
        '<div class="dash-kpi-cell is-revenue">' +
          '<div class="dash-kpi-top"><span>Doanh thu đơn</span>' + eyeBtn('revenue', 'Doanh thu đơn', false) + '</div>' +
          '<strong class="dash-kpi-val num">' + esc(visMoney(revenue, 'revenue')) + '</strong>' +
          '<div class="dash-kpi-foot">' +
            '<div class="dash-kpi-avg">' +
              '<span>Bình quân ' + esc(visMoney(average, 'average')) + '</span>' +
              eyeBtn('average', 'Bình quân trên đơn', true) +
            '</div>' +
            revFootExtra +
          '</div>' +
        '</div>' +
        '<div class="dash-kpi-cell is-debt">' +
          '<div class="dash-kpi-top"><span>Công nợ chưa thu</span>' + eyeBtn('debt', 'Công nợ chưa thu', true) + '</div>' +
          '<strong class="dash-kpi-val num">' + esc(visMoney(sum.debt, 'debt')) + '</strong>' +
          '<div class="dash-kpi-foot"><span>Cần thu và đối soát</span></div>' +
        '</div>' +
        '<div class="dash-kpi-cell is-orders">' +
          '<div class="dash-kpi-top"><span>Đơn hàng</span></div>' +
          '<strong class="dash-kpi-val num">' + ordersCount + '</strong>' +
          '<div class="dash-kpi-foot"><span>Đã giao ' + delivered + ' / ' + ordersCount + '</span></div>' +
        '</div>' +
        '<div class="dash-kpi-cell is-urgent">' +
          '<div class="dash-kpi-top"><span>Đơn cần ưu tiên</span></div>' +
          '<strong class="dash-kpi-val num">' + (Number(sum.alerts) || 0) + '</strong>' +
          '<div class="dash-kpi-foot"><span>' + (sum.nearUnpacked || 0) + ' sắp đến · ' + (sum.packedOverdue || 0) + ' trễ giờ</span></div>' +
        '</div>' +
      '</section>';

    // Independent Urgent Panel ("Cần xử lý gấp" / "Sắp đến giờ nhận") with hourly quick pills
    var nearList = (r.attentionGroups && r.attentionGroups.nearUnpacked) || [];
    var lateList = (r.attentionGroups && r.attentionGroups.packedOverdue) || [];
    var urgentAll = nearList.map(function (o) { return { o: o, kind: 'near' }; })
      .concat(lateList.map(function (o) { return { o: o, kind: 'late' }; }));

    var urgentHours = Array.from(new Set(urgentAll.map(function (item) {
      var m = String(item.o.time || '').match(/^(\d{2})/);
      return m ? m[1] : '';
    }).filter(Boolean))).sort();

    if (dashUrgentFilter !== 'all' && dashUrgentFilter !== 'near' && dashUrgentFilter !== 'late' && urgentHours.indexOf(dashUrgentFilter) < 0) {
      dashUrgentFilter = 'all';
    }

    var urgentFiltered = urgentAll.filter(function (item) {
      if (dashUrgentFilter === 'near') return item.kind === 'near';
      if (dashUrgentFilter === 'late') return item.kind === 'late';
      if (/^\d{2}$/.test(dashUrgentFilter)) {
        return String(item.o.time || '').indexOf(dashUrgentFilter + ':') === 0;
      }
      return true;
    });

    var urgentPillsHtml =
      '<div class="dash-urgent-filters">' +
        '<div class="dash-urgency-seg" role="group" aria-label="Lọc mức độ ưu tiên">' +
          '<button type="button" class="dash-seg-btn' + (dashUrgentFilter === 'all' ? ' is-active' : '') + '" data-urgent-filter="all">Tất cả (' + urgentAll.length + ')</button>' +
          '<button type="button" class="dash-seg-btn' + (dashUrgentFilter === 'near' ? ' is-active' : '') + '" data-urgent-filter="near">Sắp đến giờ (' + nearList.length + ')</button>' +
          '<button type="button" class="dash-seg-btn' + (dashUrgentFilter === 'late' ? ' is-active' : '') + '" data-urgent-filter="late">Trễ giờ (' + lateList.length + ')</button>' +
        '</div>' +
        (urgentHours.length
          ? '<div class="dash-hour-strip" role="group" aria-label="Lọc theo khung giờ">' +
              urgentHours.map(function (hh) {
                return '<button type="button" class="dash-pill-btn num' + (dashUrgentFilter === hh ? ' is-active' : '') + '" data-urgent-filter="' + hh + '">' + hh + ':00</button>';
              }).join('') +
            '</div>'
          : '') +
      '</div>';

    var urgentRowsHtml = urgentFiltered.length
      ? '<div class="dash-urgent-list" role="list">' +
          urgentFiltered.map(function (item) {
            var o = item.o;
            var isLate = item.kind === 'late';
            return (
              '<button type="button" class="dash-urgent-row" role="listitem" data-dash-order="' + attr(o.id) + '">' +
                '<div class="dash-urgent-time">' +
                  '<strong class="num">' + esc(o.time || '—') + '</strong>' +
                  '<span class="rh-toolbar-sub num">' + esc(f.dateVN(o.date)) + '</span>' +
                '</div>' +
                '<div class="dash-urgent-info">' +
                  '<strong>' + esc(o.customer || 'Khách vãng lai') + '</strong>' +
                  '<span class="rh-toolbar-sub">' + esc(o.flower || 'Đơn hoa') + '</span>' +
                '</div>' +
                '<span class="rh-chip ' + (isLate ? 'rh-chip-danger' : 'rh-chip-warn') + '">' + (isLate ? 'Trễ giờ' : 'Sắp đến giờ') + '</span>' +
              '</button>'
            );
          }).join('') +
        '</div>'
      : '<div class="rh-empty-state"><p>Không có đơn cần xử lý gấp trong bộ lọc hiện tại.</p></div>';

    // Conic ring progress
    var cShip = Number(sum['Chờ giao']) || 0;
    var cPick = Number(sum['Chờ lấy']) || 0;
    var cWait = Number(sum['Chờ bó']) || 0;
    var denom = Math.max(1, ordersCount);
    var pDone = Math.round((delivered / denom) * 100);
    var degDone = (delivered / denom) * 360;
    var degShip = degDone + (cShip / denom) * 360;
    var degPick = degShip + (cPick / denom) * 360;
    var conicStyle = ordersCount
      ? 'background: conic-gradient(var(--stage-done) 0deg ' + degDone.toFixed(1) + 'deg, var(--stage-ship) ' + degDone.toFixed(1) + 'deg ' + degShip.toFixed(1) + 'deg, var(--stage-pick) ' + degShip.toFixed(1) + 'deg ' + degPick.toFixed(1) + 'deg, var(--stage-wait) ' + degPick.toFixed(1) + 'deg 360deg);'
      : 'background: var(--glass-panel);';

    var progressPanel =
      '<section class="mod-panel">' +
        '<div class="mod-panel-head"><h2>Tiến độ sản xuất</h2><span class="rh-chip num">' + ordersCount + ' đơn</span></div>' +
        '<div class="dash-ring-wrap">' +
          '<div class="dash-ring" style="' + conicStyle + '" role="img" aria-label="Tiến độ hoàn thành ' + pDone + '%">' +
            '<div class="dash-ring-inner">' +
              '<strong class="num">' + pDone + '%</strong>' +
              '<span>Hoàn thành</span>' +
            '</div>' +
          '</div>' +
          '<div class="dash-ring-legend">' +
            '<div class="dash-legend-row"><span class="dash-legend-key"><span class="dash-swatch is-done"></span><span>Đã giao</span></span><strong class="num">' + delivered + '</strong></div>' +
            '<div class="dash-legend-row"><span class="dash-legend-key"><span class="dash-swatch is-ship"></span><span>Chờ giao</span></span><strong class="num">' + cShip + '</strong></div>' +
            '<div class="dash-legend-row"><span class="dash-legend-key"><span class="dash-swatch is-pick"></span><span>Chờ lấy</span></span><strong class="num">' + cPick + '</strong></div>' +
            '<div class="dash-legend-row"><span class="dash-legend-key"><span class="dash-swatch is-wait"></span><span>Chờ bó</span></span><strong class="num">' + cWait + '</strong></div>' +
          '</div>' +
        '</div>' +
        '<div class="dash-cms-foot">' +
          '<span>CMS cơ bản (8% đơn đã xác nhận)</span>' +
          '<strong class="num">' + esc(visMoney(sum.cms, 'revenue')) + '</strong>' +
        '</div>' +
      '</section>';

    // Hourly 2h Bar Chart
    var slotMap = {};
    (r.hourlyCounts || []).forEach(function (x) {
      var h = Number(x.hour);
      if (h < 0 || h > 23) return;
      var slot = Math.floor(h / 2) * 2;
      slotMap[slot] = (slotMap[slot] || 0) + Number(x.count || 0);
    });
    var hourBars = Object.keys(slotMap).map(Number).sort(function (a, b) { return a - b; }).map(function (h) {
      return { label: String(h).padStart(2, '0') + '–' + String(h + 2).padStart(2, '0'), count: slotMap[h] };
    });
    var maxBar = Math.max.apply(null, [1].concat(hourBars.map(function (x) { return x.count; })));

    var hourlyPanel =
      '<section class="mod-panel">' +
        '<div class="mod-panel-head"><h2>Đơn theo khung giờ</h2><span class="rh-chip num">' + ordersCount + ' đơn</span></div>' +
        (hourBars.length
          ? '<div class="dash-bars">' +
              hourBars.map(function (b) {
                var pct = Math.max(8, Math.round((b.count / maxBar) * 100));
                return (
                  '<div class="dash-bar-col">' +
                    '<span class="dash-bar-count num">' + b.count + '</span>' +
                    '<div class="dash-bar-track"><div class="dash-bar-fill" style="height:' + pct + '%"></div></div>' +
                    '<span class="dash-bar-label num">' + b.label + '</span>' +
                  '</div>'
                );
              }).join('') +
            '</div>'
          : '<div class="rh-empty-state"><p>Chưa có đơn có giờ nhận trong kỳ.</p></div>') +
        (r.hourlyUnknown ? '<div class="mod-panel-sub num">Chưa rõ giờ nhận: ' + r.hourlyUnknown + ' đơn</div>' : '') +
      '</section>';

    // Sales Revenue Table (canonical Sale: gross vs settled)
    var salesMap = new Map();
    (r.salesDaily || []).forEach(function (x) {
      var key = String(x.saleUsername || x.sale || 'chua-gan').toLowerCase();
      var item = salesMap.get(key) || {
        label: x.sale || x.saleUsername || 'Chưa gán',
        orders: 0,
        settledOrders: 0,
        unsettledOrders: 0,
        gross: 0,
        settled: 0
      };
      item.orders += Number(x.orders) || 0;
      item.settledOrders += Number(x.settledOrders) || 0;
      item.unsettledOrders += Number(x.unsettledOrders) || 0;
      item.gross += Number(x.grossRevenue) || 0;
      item.settled += Number(x.settledRevenue) || 0;
      salesMap.set(key, item);
    });
    var salesRows = Array.from(salesMap.values()).sort(function (a, b) { return b.gross - a.gross; });

    var salesPanel =
      '<section class="mod-panel">' +
        '<div class="mod-panel-head">' +
          '<div><h2>Doanh thu theo Sale</h2><span class="mod-panel-sub">Tổng tiền hoa (gross) vs Doanh thu xác nhận (settled)</span></div>' +
          eyeBtn('staff', 'Doanh thu theo Sale') +
        '</div>' +
        '<div class="xa-table-wrap">' +
          '<table class="xa-table">' +
            '<thead><tr><th>Sale</th><th class="is-num">Đơn</th><th class="is-num">Đã xác nhận</th><th class="is-num">Chưa xác nhận</th><th class="is-num">Tổng tiền hoa</th><th class="is-num">Doanh thu xác nhận</th></tr></thead>' +
            '<tbody>' +
              (salesRows.length
                ? salesRows.map(function (x) {
                    return (
                      '<tr>' +
                        '<td><strong>' + esc(x.label) + '</strong></td>' +
                        '<td class="is-num num">' + x.orders + '</td>' +
                        '<td class="is-num num">' + x.settledOrders + '</td>' +
                        '<td class="is-num num">' + x.unsettledOrders + '</td>' +
                        '<td class="is-num num">' + esc(visMoney(x.gross, 'staff')) + '</td>' +
                        '<td class="is-num num"><strong>' + esc(visMoney(x.settled, 'staff')) + '</strong></td>' +
                      '</tr>'
                    );
                  }).join('')
                : '<tr><td colspan="6">Không có dữ liệu trong kỳ.</td></tr>') +
            '</tbody>' +
          '</table>' +
        '</div>' +
      '</section>';

    container.innerHTML =
      '<div class="mod-shell">' +
        headerHtml +
        metricsHtml +
        '<div class="dash-primary-grid">' +
          '<section class="mod-panel" aria-label="Cần xử lý gấp">' +
            '<div class="mod-panel-head"><div><h2>Cần xử lý gấp / Sắp đến giờ nhận</h2><span class="mod-panel-sub">Ưu tiên theo mốc giờ giao nhận</span></div></div>' +
            urgentPillsHtml +
            urgentRowsHtml +
          '</section>' +
          progressPanel +
        '</div>' +
        '<div class="dash-secondary-grid">' +
          hourlyPanel +
          salesPanel +
        '</div>' +
      '</div>';

    bindDashboardToolbar(container);
    container.querySelectorAll('[data-privacy-key]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        s.togglePrivacy(btn.getAttribute('data-privacy-key'));
      });
    });
    container.querySelectorAll('[data-urgent-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        dashUrgentFilter = btn.getAttribute('data-urgent-filter');
        renderDashboard(container, s.getState());
      });
    });
    container.querySelectorAll('[data-dash-order]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        ov().openDrawer(btn.getAttribute('data-dash-order'), 'dashboard');
      });
    });
  }

  function bindDashboardToolbar(container) {
    var dBtn = container.querySelector('#dashDateBtn');
    if (dBtn) dBtn.addEventListener('click', function () { ov().openDatePicker('dashboard', 'range'); });
    var rBtn = container.querySelector('#dashRefreshBtn');
    if (rBtn) rBtn.addEventListener('click', function () {
      if (typeof NS.renderNow === 'function') NS.renderNow();
      toast('Đã làm mới Tổng quan.');
    });
  }

  /* ==========================================================================
     2. DEBT REVIEW (Công nợ — ADMIN / THO_OPS / SALE)
     ========================================================================== */
  function debtBreakdownLines(o) {
    var f = fmt();
    var lines = [];
    if (o.card) lines.push('+' + f.vnd(o.cardFee) + ' thiệp' + (o.cardQty > 1 ? ' (×' + o.cardQty + ')' : ''));
    if (o.banner) lines.push('+' + f.vnd(o.bannerQty * 35000) + ' banner' + (o.bannerQty > 1 ? ' (×' + o.bannerQty + ')' : ''));
    if (o.charmFee > 0) lines.push('+' + f.vnd(o.charmFee) + ' charm');
    if (o.paperFee > 0) lines.push('+' + f.vnd(o.paperFee) + ' thay giấy');
    if (o.vat > 0) lines.push('+' + f.vnd(o.vat) + ' VAT');
    if (store().isShop(o.shipping) && o.shipConfirmed) lines.push('+' + f.vnd(o.shipFee) + ' phí ship');
    return lines.length ? '<div class="debt-breakdown">' + lines.map(esc).join('<br>') + '</div>' : '';
  }

  function debtEligibilityNote(o) {
    var isWiTr = o.isWalkIn && o.walkInPaymentMethod === 'TRANSFER';
    var note = '';
    if (o.status !== 'Đã giao') note = 'Chưa giao · Chưa thể gửi tất toán';
    else if (o.shipFeePending) note = 'Chưa có phí ship · Cần bổ sung trước khi gửi';
    else if (isWiTr && !o.paymentVerified) note = 'Chuyển khoản khách vãng lai · Chưa xác minh bill';
    else if (o.debt === 0) note = 'Dư nợ 0đ · Vẫn cần tất toán';
    return note ? '<div class="debt-note">' + esc(note) + '</div>' : '';
  }

  function debtQuickActionsHtml(o) {
    var s = store();
    var parts = [];
    if (o.canShip && s.isShop(o.shipping)) {
      parts.push('<button type="button" class="rh-btn rh-btn-sm rh-btn-secondary" data-debt-ship="' + attr(o.id) + '">' + (o.shipConfirmed ? 'Sửa phí ship' : 'Nhập phí ship') + '</button>');
    }
    if (o.settlementStatus === 'PENDING') {
      parts.push('<span class="rh-chip rh-chip-warn">Đang chờ duyệt</span>');
    } else if (o.settlementStatus === 'REJECTED') {
      parts.push('<span class="rh-chip rh-chip-danger">Đã từ chối</span>');
    }
    if (o.canSubmitSettlement) {
      parts.push('<button type="button" class="rh-btn rh-btn-sm rh-btn-primary" data-debt-settle="' + attr(o.id) + '">Gửi tất toán</button>');
    }
    return parts.join('');
  }

  function renderDebt(container, st) {
    if (!container) return;
    if (!store().isModuleAllowed('debt', st.role)) return renderAccessDenied(container, 'Công nợ', st);

    var s = store();
    var f = fmt();
    var filter = (st.filters && st.filters.debt) || {};
    var salesOpts = st.salesOptions || [];

    var headerHtml =
      '<section class="rh-sticky-bar" aria-label="Thanh lọc Công nợ">' +
        '<div class="rh-toolbar-head">' +
          '<div class="rh-toolbar-title">' +
            '<h1>Công nợ</h1>' +
            '<span class="rh-toolbar-sub">Không gồm đơn Full Paid · Thanh toán tiền mặt khách vãng lai</span>' +
          '</div>' +
          '<div class="rh-toolbar-controls">' +
            '<button type="button" class="rh-btn rh-btn-secondary" id="debtDateBtn">' +
              '<span class="ico ico-sm">' + icon('calendar') + '</span>' +
              '<span class="num">' + esc(formatRangeText(filter)) + '</span>' +
              '<span class="ico ico-sm">' + icon('chevronDown') + '</span>' +
            '</button>' +
            (st.role === 'ADMIN'
              ? '<select id="debtSaleSelect" class="rh-select" style="width:auto;min-width:160px" aria-label="Lọc theo Sale">' +
                  '<option value="">Tất cả Sale</option>' +
                  salesOpts.map(function (name) {
                    return '<option value="' + attr(name) + '"' + (f.norm(filter.sale) === f.norm(name) ? ' selected' : '') + '>' + esc(name) + '</option>';
                  }).join('') +
                '</select>'
              : '') +
          '</div>' +
        '</div>' +
      '</section>';

    if (st.simState !== 'normal') {
      container.innerHTML = '<div class="mod-shell">' + headerHtml + '<div id="debtSimBody"></div></div>';
      bindDebtToolbar(container);
      renderSimStateIfNeeded(container.querySelector('#debtSimBody'), st, {
        skeletonCols: 3,
        emptyIcon: 'debt',
        emptyTitle: 'Không có đơn công nợ trong khoảng ngày',
        errorTitle: 'Không tải được dữ liệu Công nợ'
      });
      return;
    }

    var r = s.getDebtReview({});
    var list = r.items || [];
    var sum = r.summary || {};
    var mobile = isMobile();

    var summaryHtml =
      '<section class="mod-metrics-3" aria-label="Tổng hợp công nợ">' +
        '<article class="mod-metric-card"><div class="mod-metric-top"><span>Tổng công nợ</span></div><strong class="mod-metric-val num">' + esc(f.vnd(sum.debt)) + '</strong><div class="mod-metric-foot"><span>Cần thu hồi &amp; tất toán</span></div></article>' +
        '<article class="mod-metric-card"><div class="mod-metric-top"><span>Số đơn chưa tất toán</span></div><strong class="mod-metric-val num">' + (sum.orders || 0) + ' đơn</strong><div class="mod-metric-foot"><span>Không gồm đơn Full Paid</span></div></article>' +
        '<article class="mod-metric-card"><div class="mod-metric-top"><span>Chưa nhập phí ship</span></div><strong class="mod-metric-val num">' + (sum.shipFeePending || 0) + ' đơn</strong><div class="mod-metric-foot"><span>Shop book ship chưa có phí thực tế</span></div></article>' +
      '</section>';

    var listHtml = '';
    if (!list.length) {
      listHtml = '<div class="rh-empty-state"><span class="ico ico-lg">' + icon('checkCircle') + '</span><h3>Không có đơn công nợ</h3><p>Tất cả đơn trong bộ lọc đã hoàn tất đối soát hoặc thuộc diện Full Paid.</p></div>';
    } else if (mobile) {
      // Single-DOM: render ONLY cards on mobile
      listHtml =
        '<section class="mod-panel">' +
          '<div class="mod-panel-head"><h2>Danh sách công nợ</h2><span class="rh-chip num">' + list.length + ' đơn</span></div>' +
          '<div class="mod-cards-grid">' +
            list.map(function (o) {
              return (
                '<article class="mod-card mod-card-interactive" data-debt-row="' + attr(o.id) + '">' +
                  '<div class="mod-card-head">' +
                    '<div><strong>' + esc(o.customer) + '</strong><div class="rh-toolbar-sub num">' + esc(f.dateVN(o.date)) + ' · ' + esc(o.time) + ' · ' + esc(o.sale) + '</div></div>' +
                    '<span class="rh-chip rh-chip-danger num">' + esc(f.vnd(o.debt)) + '</span>' +
                  '</div>' +
                  '<div class="nh-flower-text">' + esc(o.flower) + '</div>' +
                  '<div class="rh-fin-list">' +
                    '<div class="rh-fin-row"><span>Tiền hoa</span><strong>' + esc(f.vnd(o.flowerTotal)) + '</strong></div>' +
                    '<div class="rh-fin-row"><span>Phí ship</span><strong>' + (o.shipFeePending ? '<span class="rh-chip rh-chip-danger">Chưa nhập</span>' : esc(f.vnd(o.shipFee))) + '</strong></div>' +
                    '<div class="rh-fin-row"><span>Đã thu</span><strong>' + esc(f.vnd(o.paid)) + '</strong></div>' +
                  '</div>' +
                  debtBreakdownLines(o) +
                  debtEligibilityNote(o) +
                  '<div class="mod-card-actions">' + debtQuickActionsHtml(o) + '</div>' +
                '</article>'
              );
            }).join('') +
          '</div>' +
        '</section>';
    } else {
      // Single-DOM: render ONLY table on desktop
      listHtml =
        '<section class="mod-panel">' +
          '<div class="mod-panel-head"><h2>Danh sách công nợ</h2><span class="rh-chip num">' + list.length + ' đơn</span></div>' +
          '<div class="xa-table-wrap">' +
            '<table class="xa-table">' +
              '<thead><tr><th>Ngày / Giờ</th><th>Khách / SĐT</th><th>Mẫu hoa</th><th>Sale</th><th class="is-num">Tiền hoa</th><th class="is-num">Ship</th><th class="is-num">Đã thu</th><th class="is-num">Công nợ</th><th>Thao tác</th></tr></thead>' +
              '<tbody>' +
                list.map(function (o) {
                  return (
                    '<tr class="is-clickable" tabindex="0" data-debt-row="' + attr(o.id) + '">' +
                      '<td class="num">' + esc(f.dateVN(o.date)) + '<br><strong>' + esc(o.time) + '</strong></td>' +
                      '<td><strong>' + esc(o.customer) + '</strong><br><span class="rh-toolbar-sub num">' + esc(o.phone || '—') + '</span></td>' +
                      '<td>' + esc(o.flower) + '</td>' +
                      '<td>' + esc(o.sale) + '</td>' +
                      '<td class="is-num num">' + esc(f.vnd(o.flowerTotal)) + '</td>' +
                      '<td class="is-num num">' + (o.shipFeePending ? '<span class="rh-chip rh-chip-danger">Chưa nhập</span>' : esc(f.vnd(o.shipFee))) + '</td>' +
                      '<td class="is-num num">' + esc(f.vnd(o.paid)) + '</td>' +
                      '<td class="is-num num"><strong class="rh-chip rh-chip-danger">' + esc(f.vnd(o.debt)) + '</strong>' + debtBreakdownLines(o) + debtEligibilityNote(o) + '</td>' +
                      '<td><div class="rh-ov-foot-group">' + debtQuickActionsHtml(o) + '</div></td>' +
                    '</tr>'
                  );
                }).join('') +
              '</tbody>' +
            '</table>' +
          '</div>' +
        '</section>';
    }

    container.innerHTML = '<div class="mod-shell">' + headerHtml + summaryHtml + listHtml + '</div>';
    bindDebtToolbar(container);

    container.querySelectorAll('[data-debt-ship]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        ov().openShipFee(btn.getAttribute('data-debt-ship'));
      });
    });
    container.querySelectorAll('[data-debt-settle]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        ov().openSettlement(btn.getAttribute('data-debt-settle'));
      });
    });
    container.querySelectorAll('[data-debt-row]').forEach(function (row) {
      row.addEventListener('click', function () {
        ov().openDrawer(row.getAttribute('data-debt-row'), 'debt');
      });
      row.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          ov().openDrawer(row.getAttribute('data-debt-row'), 'debt');
        }
      });
    });
  }

  function bindDebtToolbar(container) {
    var dBtn = container.querySelector('#debtDateBtn');
    if (dBtn) dBtn.addEventListener('click', function () { ov().openDatePicker('debt', 'range'); });
    var saleSel = container.querySelector('#debtSaleSelect');
    if (saleSel) {
      saleSel.addEventListener('change', function (e) {
        store().setFilter('debt', { sale: e.target.value });
      });
    }
  }

  /* ==========================================================================
     3. PAYMENT CHECK (ADMIN)
     ========================================================================== */
  function renderPayment(container, st) {
    if (!container) return;
    if (st.role !== 'ADMIN') return renderAccessDenied(container, 'Payment Check', st);

    var s = store();
    var f = fmt();
    var pf = (st.filters && st.filters.payment) || {};
    var allPending = pf.allPending !== false;

    var headerHtml =
      '<section class="rh-sticky-bar" aria-label="Thanh lọc Payment Check">' +
        '<div class="rh-toolbar-head">' +
          '<div class="rh-toolbar-title">' +
            '<h1>Payment Check</h1>' +
            '<span class="rh-toolbar-sub">' + (allPending ? 'Toàn bộ chờ duyệt' : esc(formatRangeText(pf))) + '</span>' +
          '</div>' +
          '<div class="rh-toolbar-controls">' +
            '<div class="adm-seg-group" role="group" aria-label="Phạm vi duyệt">' +
              '<button type="button" class="adm-seg-btn' + (allPending ? ' is-active' : '') + '" id="payScopeAllBtn">Toàn bộ chờ duyệt</button>' +
              '<button type="button" class="adm-seg-btn' + (!allPending ? ' is-active' : '') + '" id="payScopeDateBtn">Lọc theo ngày</button>' +
            '</div>' +
            (!allPending
              ? '<button type="button" class="rh-btn rh-btn-sm rh-btn-secondary" id="payDateBtn"><span class="ico ico-sm">' + icon('calendar') + '</span><span class="num">' + esc(formatRangeText(pf)) + '</span></button>'
              : '') +
          '</div>' +
        '</div>' +
      '</section>';

    if (st.simState !== 'normal') {
      container.innerHTML = '<div class="mod-shell">' + headerHtml + '<div id="paySimBody"></div></div>';
      bindPaymentToolbar(container);
      renderSimStateIfNeeded(container.querySelector('#paySimBody'), st, {
        skeletonCols: 3,
        emptyIcon: 'payment',
        emptyTitle: 'Không có yêu cầu chờ duyệt',
        errorTitle: 'Không tải được hàng đợi Payment Check'
      });
      return;
    }

    var r = s.getSettlementQueue({});
    var items = r.items || [];
    var pageIds = items.map(function (x) { return x.requestId; });
    var selectedOnPage = pageIds.filter(function (id) { return st.paySelected.indexOf(id) >= 0; });
    var allChecked = items.length > 0 && selectedOnPage.length === items.length;
    var selectedTotalCount = (st.paySelected || []).length;

    var selectBarHtml = items.length
      ? '<div class="pay-select-bar">' +
          '<label class="pay-check-wrap">' +
            '<input type="checkbox" id="paySelectAllCheck"' + (allChecked ? ' checked' : '') + '>' +
            '<span>Chọn tất cả trang này (<span class="num">' + selectedOnPage.length + ' / ' + items.length + '</span>)</span>' +
          '</label>' +
          '<div class="rh-ov-foot-group">' +
            '<span class="rh-chip num">' + selectedTotalCount + ' đã chọn</span>' +
            '<button type="button" class="rh-btn rh-btn-primary" id="payBulkApproveBtn"' + (selectedTotalCount ? '' : ' disabled') + '>Duyệt đã chọn</button>' +
          '</div>' +
        '</div>'
      : '';

    var paginationHtml = r.totalPages > 1
      ? '<div class="pay-pagination">' +
          '<button type="button" class="rh-btn rh-btn-sm rh-btn-secondary" id="payPrevPageBtn"' + (r.page <= 1 ? ' disabled' : '') + '>Trang trước</button>' +
          '<span class="rh-toolbar-sub num">Trang ' + r.page + ' / ' + r.totalPages + ' (' + r.total + ' yêu cầu)</span>' +
          '<button type="button" class="rh-btn rh-btn-sm rh-btn-secondary" id="payNextPageBtn"' + (r.page >= r.totalPages ? ' disabled' : '') + '>Trang sau</button>' +
        '</div>'
      : '';

    var cardsHtml = items.length
      ? '<div class="mod-cards-grid">' +
          items.map(function (x) {
            var o = x.order || {};
            var isChecked = st.paySelected.indexOf(x.requestId) >= 0;
            var bills = (x.billUrls || []).map(function (u, idx) {
              return (
                '<button type="button" class="pay-bill-btn" data-pay-bill="' + attr(x.requestId) + '" data-bill-idx="' + idx + '" aria-label="Xem ảnh bill ' + (idx + 1) + '">' +
                  '<img src="' + attr(u) + '" alt="Bill ' + (idx + 1) + '" loading="lazy" decoding="async">' +
                '</button>'
              );
            }).join('');

            return (
              '<article class="mod-card" data-pay-card="' + attr(x.requestId) + '">' +
                '<div class="mod-card-head">' +
                  '<label class="pay-check-wrap">' +
                    '<input type="checkbox" data-pay-pick="' + attr(x.requestId) + '"' + (isChecked ? ' checked' : '') + '>' +
                    '<button type="button" class="xa-row-name" data-pay-drawer="' + attr(x.orderId) + '">' + esc(o.customer || x.saleName) + '</button>' +
                  '</label>' +
                  '<span class="rh-chip rh-chip-warn">PENDING</span>' +
                '</div>' +
                '<div class="rh-toolbar-sub num">' + esc(f.dateVN(o.date)) + ' ' + esc(o.time || '') + ' · ' + esc(x.saleName) + (x.duplicateCount ? ' · ' + (x.duplicateCount + 1) + ' lần gửi' : '') + '</div>' +
                '<div class="nh-flower-text">' + esc(o.flower || x.orderId) + '</div>' +
                '<div class="rh-fin-list">' +
                  '<div class="rh-fin-row"><span>Hoa / Phụ kiện</span><strong>' + esc(f.vnd(x.flowerTotal)) + ' / ' + esc(f.vnd(x.accessoryTotal)) + '</strong></div>' +
                  '<div class="rh-fin-row"><span>VAT / Ship</span><strong>' + esc(f.vnd(x.vat)) + ' / ' + esc(f.vnd(x.shipFee)) + '</strong></div>' +
                  '<div class="rh-fin-row"><span>Cần chứng minh</span><strong>' + esc(f.vnd(x.requiredAmount)) + '</strong></div>' +
                '</div>' +
                (x.note ? '<div class="rh-field-hint">Ghi chú: ' + esc(x.note) + '</div>' : '') +
                (bills ? '<div class="pay-bills">' + bills + '</div>' : '') +
                '<div class="mod-card-actions">' +
                  '<button type="button" class="rh-btn rh-btn-sm rh-btn-danger-ghost" data-pay-reject="' + attr(x.requestId) + '">Từ chối</button>' +
                  '<button type="button" class="rh-btn rh-btn-sm rh-btn-primary" data-pay-approve="' + attr(x.requestId) + '">Duyệt</button>' +
                '</div>' +
              '</article>'
            );
          }).join('') +
        '</div>'
      : '<div class="rh-empty-state"><span class="ico ico-lg">' + icon('checkCircle') + '</span><h3>Hàng đợi duyệt bill đang trống</h3><p>Tất cả yêu cầu tất toán trong phạm vi đã được xử lý.</p></div>';

    container.innerHTML = '<div class="mod-shell">' + headerHtml + selectBarHtml + paginationHtml + cardsHtml + paginationHtml + '</div>';
    bindPaymentToolbar(container);

    var masterCb = container.querySelector('#paySelectAllCheck');
    if (masterCb) {
      masterCb.indeterminate = selectedOnPage.length > 0 && selectedOnPage.length < items.length;
      masterCb.addEventListener('change', function (e) {
        s.setPaySelectAll(!!e.target.checked, pageIds);
      });
    }

    var bulkBtn = container.querySelector('#payBulkApproveBtn');
    if (bulkBtn) {
      bulkBtn.addEventListener('click', function () {
        var ids = (s.getState().paySelected || []).slice();
        if (!ids.length) return toast('Chưa chọn yêu cầu nào.', true);
        var res = s.reviewSettlement(ids, 'APPROVED');
        toast(res.message, !res.ok);
      });
    }

    var prevBtn = container.querySelector('#payPrevPageBtn');
    if (prevBtn) prevBtn.addEventListener('click', function () { s.setFilter('payment', { page: Math.max(1, r.page - 1) }); });
    var nextBtn = container.querySelector('#payNextPageBtn');
    if (nextBtn) nextBtn.addEventListener('click', function () { s.setFilter('payment', { page: Math.min(r.totalPages, r.page + 1) }); });

    container.querySelectorAll('[data-pay-pick]').forEach(function (cb) {
      cb.addEventListener('change', function (e) {
        s.togglePaySelect(cb.getAttribute('data-pay-pick'), !!e.target.checked);
      });
    });

    container.querySelectorAll('[data-pay-drawer]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        ov().openDrawer(btn.getAttribute('data-pay-drawer'), 'payment');
      });
    });

    container.querySelectorAll('[data-pay-bill]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var reqId = btn.getAttribute('data-pay-bill');
        var idx = Number(btn.getAttribute('data-bill-idx') || 0);
        var item = items.find(function (x) { return x.requestId === reqId; });
        if (item && item.billUrls) {
          ov().openLightbox(item.billUrls.map(function (u, i) {
            return { thumb: u, full: u, caption: 'Bill đối soát ' + (i + 1) };
          }), idx);
        }
      });
    });

    container.querySelectorAll('[data-pay-approve]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var res = s.reviewSettlement([btn.getAttribute('data-pay-approve')], 'APPROVED');
        toast(res.message, !res.ok);
      });
    });

    container.querySelectorAll('[data-pay-reject]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        ov().openRejectDialog([btn.getAttribute('data-pay-reject')]);
      });
    });
  }

  function bindPaymentToolbar(container) {
    var s = store();
    var allBtn = container.querySelector('#payScopeAllBtn');
    if (allBtn) allBtn.addEventListener('click', function () { s.setFilter('payment', { allPending: true, page: 1 }); });
    var dateScopeBtn = container.querySelector('#payScopeDateBtn');
    if (dateScopeBtn) dateScopeBtn.addEventListener('click', function () { s.setFilter('payment', { allPending: false, page: 1 }); });
    var dateBtn = container.querySelector('#payDateBtn');
    if (dateBtn) dateBtn.addEventListener('click', function () { ov().openDatePicker('payment', 'range'); });
  }

  /* ==========================================================================
     4. KPI & REPORTS (Báo cáo / KPI — ADMIN / THO_OPS / SALE)
     ========================================================================== */
  function renderKpi(container, st) {
    if (!container) return;
    if (!store().isModuleAllowed('kpi', st.role)) return renderAccessDenied(container, 'Báo cáo / KPI', st);

    var s = store();
    var f = fmt();
    var month = (st.filters && st.filters.kpi && st.filters.kpi.month) || st.month;

    var headerHtml =
      '<section class="rh-sticky-bar" aria-label="Thanh lọc KPI">' +
        '<div class="rh-toolbar-head">' +
          '<div class="rh-toolbar-title">' +
            '<h1>Báo cáo / KPI</h1>' +
            '<span class="rh-toolbar-sub">Doanh thu xác nhận, hiệu suất và hoa hồng theo Sale</span>' +
          '</div>' +
          '<div class="rh-toolbar-controls">' +
            (st.role === 'ADMIN'
              ? '<button type="button" class="rh-btn rh-btn-secondary" id="kpiFullPaidReportBtn"><span class="ico ico-sm">' + icon('receipt') + '</span><span>Báo cáo Full Paid</span></button>'
              : '') +
            '<input id="kpiMonthInput" class="rh-input num" type="month" value="' + attr(month) + '" aria-label="Tháng KPI" style="width:auto">' +
          '</div>' +
        '</div>' +
      '</section>';

    if (st.simState !== 'normal') {
      container.innerHTML = '<div class="mod-shell">' + headerHtml + '<div id="kpiSimBody"></div></div>';
      bindKpiToolbar(container, month);
      renderSimStateIfNeeded(container.querySelector('#kpiSimBody'), st, {
        skeletonCols: 3,
        emptyIcon: 'kpi',
        emptyTitle: 'Chưa có dữ liệu KPI trong tháng',
        errorTitle: 'Không tải được dữ liệu KPI'
      });
      return;
    }

    var r = s.getKpi(month);
    var isPrivileged = st.role === 'ADMIN' || f.norm(st.user.username) === 'cmui';
    var items = (r.items || []).filter(function (x) {
      if (isPrivileged) return true;
      return f.norm(x.username) !== 'cmui' && f.norm(x.sale) !== 'c mui' && f.norm(x.sale) !== 'cmui';
    });

    var target = r.target || (r.holiday ? 50000000 : 38000000);
    var bigTarget = r.bigTarget || (r.holiday ? 20 : 16);
    var totalCms = items.reduce(function (n, x) { return n + (x.commission || 0); }, 0);
    var totalBonus = items.reduce(function (n, x) { return n + (x.bonus || 0); }, 0);

    var noticeHtml =
      '<div class="rh-alert-strip">' +
        '<strong>' + (r.holiday ? 'Tháng lễ · Mức 1: ≥ 50.000.000 ₫ · 20 đơn ≥ 500k' : 'Tháng thường · Mức 1: > 38.000.000 ₫ · 16 đơn ≥ 500k') + '</strong>' +
        '<span>' + esc(r.note) + '</span>' +
      '</div>';

    var summaryHtml = st.role === 'ADMIN'
      ? '<section class="mod-metrics-3" aria-label="Tổng hợp chi trả KPI">' +
          '<article class="mod-metric-card"><div class="mod-metric-top"><span>Tổng hoa hồng</span></div><strong class="mod-metric-val num">' + esc(f.vnd(totalCms)) + '</strong></article>' +
          '<article class="mod-metric-card"><div class="mod-metric-top"><span>Tổng bonus</span></div><strong class="mod-metric-val num">' + esc(f.vnd(totalBonus)) + '</strong></article>' +
          '<article class="mod-metric-card"><div class="mod-metric-top"><span>Tổng phải chi</span></div><strong class="mod-metric-val num">' + esc(f.vnd(totalCms + totalBonus)) + '</strong></article>' +
        '</section>'
      : '';

    var cardsHtml = items.length
      ? '<div class="mod-cards-grid">' +
          items.map(function (x) {
            var rp = Math.min(100, Math.round((x.revenue / target) * 100));
            var bp = Math.min(100, Math.round((x.bigOrders / bigTarget) * 100));
            var nextHint = !x.level1
              ? 'Còn ' + f.vnd(Math.max(0, target - x.revenue)) + ' để đạt Mức 1'
              : x.bigOrders < x.bigTarget
              ? 'Còn ' + (x.bigTarget - x.bigOrders) + ' đơn ≥ 500.000đ'
              : x.operationsScore <= 80
              ? 'KPI vận hành cần trên 80 điểm'
              : 'Đạt điều kiện Mức 2';

            return (
              '<article class="mod-card">' +
                '<div class="mod-card-head">' +
                  '<strong>' + esc(x.sale) + '</strong>' +
                  '<span class="rh-chip ' + (x.level2 ? 'rh-chip-success' : x.level1 ? '' : 'rh-chip-warn') + '">' + (x.level2 ? 'Đạt Mức 2' : x.level1 ? 'Đạt Mức 1' : 'Đang chạy target') + '</span>' +
                '</div>' +
                '<div class="kpi-bar-labels"><span>Số đơn theo Sale</span><strong>' + Number(x.orders || 0) + ' đơn</strong></div>' +
                '<div class="kpi-bar-row">' +
                  '<div class="kpi-bar-labels"><span>Doanh thu</span><strong>' + esc(f.vnd(x.revenue)) + ' / ' + esc(f.vnd(target)) + '</strong></div>' +
                  '<div class="kpi-track"><div class="kpi-fill" style="width:' + rp + '%"></div></div>' +
                '</div>' +
                '<div class="kpi-bar-row">' +
                  '<div class="kpi-bar-labels"><span>Đơn ≥ 500.000đ</span><strong>' + x.bigOrders + ' / ' + x.bigTarget + '</strong></div>' +
                  '<div class="kpi-track"><div class="kpi-fill is-done" style="width:' + bp + '%"></div></div>' +
                '</div>' +
                '<div class="kpi-bar-row">' +
                  '<div class="kpi-bar-labels"><span>KPI vận hành</span><strong>' + x.operationsScore + ' / 100</strong></div>' +
                  '<div class="kpi-track"><div class="kpi-fill" style="width:' + x.operationsScore + '%"></div></div>' +
                '</div>' +
                '<div class="rh-alert-strip">' + esc(nextHint) + '</div>' +
                '<div class="kpi-payout-box">' +
                  '<div class="kpi-payout-row"><span>Tỷ lệ CMS</span><strong class="num">' + Math.round(x.rate * 100) + '%</strong></div>' +
                  '<div class="kpi-payout-row"><span>Hoa hồng</span><strong class="num">' + esc(f.vnd(x.commission)) + '</strong></div>' +
                  '<div class="kpi-payout-row"><span>Bonus</span><strong class="num">' + esc(f.vnd(x.bonus)) + '</strong></div>' +
                  '<div class="kpi-payout-row is-total"><span>Tổng</span><strong class="num">' + esc(f.vnd(x.commission + x.bonus)) + '</strong></div>' +
                '</div>' +
              '</article>'
            );
          }).join('') +
        '</div>'
      : '<div class="rh-empty-state"><span class="ico ico-lg">' + icon('kpi') + '</span><h3>Chưa có doanh thu KPI trong tháng</h3></div>';

    var salesOpts = st.salesOptions || [];
    var adminPenaltyFormHtml = st.role === 'ADMIN'
      ? '<form class="mod-panel" id="kpiPenaltyForm">' +
          '<div class="mod-panel-head"><h2>Chấm KPI vận hành</h2><span class="rh-chip">Admin</span></div>' +
          '<div class="rh-field-grid">' +
            '<div class="rh-field"><label for="kpiSaleSel">Sale *</label><select id="kpiSaleSel" name="saleName" class="rh-select" required>' + salesOpts.map(function (n) { return '<option value="' + attr(n) + '">' + esc(n) + '</option>'; }).join('') + '</select></div>' +
            '<div class="rh-field"><label for="kpiErrDate">Ngày xảy ra lỗi *</label><input id="kpiErrDate" name="date" type="date" class="rh-input" value="' + attr(s.todayISO()) + '" required></div>' +
            '<div class="rh-field is-span2"><label for="kpiErrType">Loại lỗi *</label><select id="kpiErrType" name="error" class="rh-select">' +
              s.KPI_ERROR_TYPES.map(function (et) {
                return '<option value="' + attr(et.code + '|' + et.points) + '">' + esc(et.label) + '</option>';
              }).join('') +
            '</select></div>' +
            '<div class="rh-field"><label for="kpiErrCount">Số lần *</label><input id="kpiErrCount" name="count" type="number" min="1" class="rh-input num" value="1" required></div>' +
            '<div class="rh-field"><label for="kpiErrOrder">Mã đơn liên quan</label><input id="kpiErrOrder" name="orderId" class="rh-input" placeholder="VD: MEE-270129-A01"></div>' +
            '<div class="rh-field is-span2"><label for="kpiErrNote">Ghi chú / minh chứng</label><textarea id="kpiErrNote" name="note" class="rh-textarea" placeholder="Mô tả chi tiết lỗi vận hành"></textarea></div>' +
          '</div>' +
          '<div class="mod-panel-foot"><button type="submit" class="rh-btn rh-btn-primary">Lưu phiếu chấm</button></div>' +
        '</form>'
      : '';

    container.innerHTML = '<div class="mod-shell">' + headerHtml + noticeHtml + summaryHtml + cardsHtml + adminPenaltyFormHtml + '</div>';
    bindKpiToolbar(container, month);

    var penForm = container.querySelector('#kpiPenaltyForm');
    if (penForm) {
      penForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var fd = new FormData(penForm);
        var payload = Object.fromEntries(fd.entries());
        payload.month = month;
        var res = s.saveKpiPenalty(payload);
        toast(res.message, !res.ok);
      });
    }
  }

  function bindKpiToolbar(container, month) {
    var mInp = container.querySelector('#kpiMonthInput');
    if (mInp) {
      mInp.addEventListener('change', function (e) {
        store().setFilter('kpi', { month: e.target.value });
      });
    }
    var fpBtn = container.querySelector('#kpiFullPaidReportBtn');
    if (fpBtn) {
      fpBtn.addEventListener('click', function () {
        ov().openFullPaidReport(month);
      });
    }
  }

  /* ==========================================================================
     5. FLOWERS / MATERIALS (Nguyên liệu — ADMIN / THO_OPS)
     ========================================================================== */
  function renderFlowers(container, st) {
    if (!container) return;
    if (!store().isModuleAllowed('flowers', st.role)) return renderAccessDenied(container, 'Nguyên liệu', st);

    var s = store();
    var ff = (st.filters && st.filters.flowers) || {};

    var headerHtml =
      '<section class="rh-sticky-bar" aria-label="Thanh lọc Nguyên liệu">' +
        '<div class="rh-toolbar-head">' +
          '<div class="rh-toolbar-title">' +
            '<h1>Nguyên liệu theo đơn</h1>' +
            '<span class="rh-toolbar-sub num">' + esc(formatRangeText(ff)) + '</span>' +
          '</div>' +
          '<div class="rh-toolbar-controls">' +
            '<button type="button" class="rh-btn rh-btn-secondary" id="flwDateBtn">' +
              '<span class="ico ico-sm">' + icon('calendar') + '</span>' +
              '<span class="num">' + esc(formatRangeText(ff)) + '</span>' +
              '<span class="ico ico-sm">' + icon('chevronDown') + '</span>' +
            '</button>' +
          '</div>' +
        '</div>' +
      '</section>';

    if (st.simState !== 'normal') {
      container.innerHTML = '<div class="mod-shell">' + headerHtml + '<div id="flwSimBody"></div></div>';
      bindFlowersToolbar(container);
      renderSimStateIfNeeded(container.querySelector('#flwSimBody'), st, {
        skeletonCols: 3,
        emptyIcon: 'flowers',
        emptyTitle: 'Chưa có nguyên liệu trong khoảng ngày',
        errorTitle: 'AI nguyên liệu tạm thời không phản hồi'
      });
      return;
    }

    var r = s.getFlowerInventory({});
    var items = r.items || [];
    var reviews = r.reviewOrders || [];

    var heroPanel =
      '<section class="mod-panel">' +
        '<div class="mod-panel-head">' +
          '<div><h2>Phân tích loại hoa theo đơn</h2><span class="mod-panel-sub">Chuẩn hóa tên hoa nhưng giữ màu / biến thể / xử lý. Mỗi số là số đơn có loại hoa đó, không phải số cành.</span></div>' +
          '<div class="mat-summary-chips">' +
            '<span class="rh-chip num">' + (r.totalOrders || 0) + ' đơn</span>' +
            '<span class="rh-chip num">' + items.length + ' loại hoa</span>' +
            '<span class="rh-chip ' + (r.reviewCount ? 'rh-chip-danger' : '') + ' num">' + (r.reviewCount || 0) + ' cần rà soát</span>' +
            '<span class="rh-chip">AI: ' + esc(r.aiModel || 'Local') + '</span>' +
          '</div>' +
        '</div>' +
      '</section>';

    var gridHtml = items.length
      ? '<div class="mat-grid">' +
          items.map(function (f) {
            var preview = (f.orderList || []).slice(0, 2).map(function (x) {
              return esc((x.time || '—') + ' · ' + (x.customer || 'Khách'));
            }).join('<br>');
            return (
              '<button type="button" class="mat-card" data-mat-name="' + attr(f.name) + '">' +
                '<div class="mat-card-top">' +
                  '<span class="mat-card-name">' + esc(f.name) + '</span>' +
                  '<span class="rh-chip rh-chip-success num">' + f.orders + ' đơn</span>' +
                '</div>' +
                '<div class="mat-card-preview">' + preview + '</div>' +
                '<span class="rh-field-hint">Bấm để xem danh sách đơn</span>' +
              '</button>'
            );
          }).join('') +
        '</div>'
      : '<div class="rh-empty-state"><span class="ico ico-lg">' + icon('flowers') + '</span><h3>Chưa nhận diện được loại hoa</h3><p>Không có đơn tiêu chuẩn trong khoảng ngày đã chọn.</p></div>';

    var reviewHtml = reviews.length
      ? '<section class="mod-panel">' +
          '<div class="mod-panel-head">' +
            '<div><h2>Cần rà soát</h2><span class="mod-panel-sub">Mô tả hoa chưa rõ loại cụ thể — bấm vào đơn để kiểm tra chi tiết.</span></div>' +
            '<span class="rh-chip rh-chip-danger num">' + reviews.length + ' đơn</span>' +
          '</div>' +
          '<div class="mod-cards-grid">' +
            reviews.map(function (x) {
              return (
                '<button type="button" class="mat-card" data-rev-order="' + attr(x.id) + '">' +
                  '<div class="mat-card-top"><strong>' + esc(x.customer || 'Khách hàng') + '</strong><span class="rh-chip num">' + esc(x.time || '—') + '</span></div>' +
                  '<div class="mat-card-preview">' + esc(x.flower || 'Không rõ mô tả hoa') + '</div>' +
                '</button>'
              );
            }).join('') +
          '</div>' +
        '</section>'
      : '';

    container.innerHTML = '<div class="mod-shell">' + headerHtml + heroPanel + gridHtml + reviewHtml + '</div>';
    bindFlowersToolbar(container);

    container.querySelectorAll('[data-mat-name]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        ov().openMaterialDrawer(btn.getAttribute('data-mat-name'));
      });
    });
    container.querySelectorAll('[data-rev-order]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        ov().openDrawer(btn.getAttribute('data-rev-order'), 'flowers');
      });
    });
  }

  function bindFlowersToolbar(container) {
    var dBtn = container.querySelector('#flwDateBtn');
    if (dBtn) dBtn.addEventListener('click', function () { ov().openDatePicker('flowers', 'range'); });
  }

  /* ==========================================================================
     6. ADMIN SETTINGS (Cài đặt — ADMIN)
     ========================================================================== */
  function renderAdmin(container, st) {
    if (!container) return;
    if (st.role !== 'ADMIN') return renderAccessDenied(container, 'Cài đặt', st);

    var s = store();
    var users = s.getUsers().items || [];
    var mobile = isMobile();

    var headerHtml =
      '<section class="rh-sticky-bar" aria-label="Thanh công cụ Cài đặt">' +
        '<div class="rh-toolbar-head">' +
          '<div class="rh-toolbar-title">' +
            '<h1>Cài đặt &amp; Tài khoản</h1>' +
            '<span class="rh-toolbar-sub">Quản lý nhân sự, hiệu năng R2 và giao diện Tết Đinh Mùi 2027</span>' +
          '</div>' +
          '<div class="rh-toolbar-controls">' +
            '<button type="button" class="rh-btn rh-btn-secondary" id="admR2Btn">Hiệu năng R2</button>' +
            '<button type="button" class="rh-btn rh-btn-primary" id="admAddUserBtn"><span class="ico ico-sm">' + icon('plus') + '</span><span>Tài khoản</span></button>' +
          '</div>' +
        '</div>' +
      '</section>';

    if (st.simState !== 'normal') {
      container.innerHTML = '<div class="mod-shell">' + headerHtml + '<div id="admSimBody"></div></div>';
      bindAdminToolbar(container);
      renderSimStateIfNeeded(container.querySelector('#admSimBody'), st, {
        skeletonCols: 3,
        emptyIcon: 'admin',
        emptyTitle: 'Chưa có tài khoản nào',
        errorTitle: 'Không tải được cài đặt hệ thống'
      });
      return;
    }

    var effectsPanel =
      '<section class="mod-panel">' +
        '<div class="mod-panel-head"><div><h2>Hiệu ứng &amp; Giao diện Tết 2027</h2><span class="mod-panel-sub">Tối ưu 60fps trên mọi thiết bị · Chuyển nhanh giữa giao diện lễ hội và quanh năm</span></div></div>' +
        '<div class="adm-controls-grid">' +
          '<div class="adm-ctrl-group">' +
            '<span class="adm-ctrl-label">Hiệu ứng &amp; Pháo hoa</span>' +
            '<div class="adm-seg-group">' +
              [['full', 'Đầy đủ'], ['lite', 'Nhẹ'], ['off', 'Tắt']].map(function (opt) {
                return '<button type="button" class="adm-seg-btn' + (st.effects === opt[0] ? ' is-active' : '') + '" data-adm-eff="' + opt[0] + '">' + opt[1] + '</button>';
              }).join('') +
            '</div>' +
          '</div>' +
          '<div class="adm-ctrl-group">' +
            '<span class="adm-ctrl-label">Giao diện hệ thống</span>' +
            '<div class="adm-seg-group">' +
              [['jade-2027', 'Xanh ngọc'], ['tet-2027', 'Đỏ Ruby'], ['default', 'Quanh năm']].map(function (opt) {
                return '<button type="button" class="adm-seg-btn' + (st.theme === opt[0] ? ' is-active' : '') + '" data-adm-theme="' + opt[0] + '">' + opt[1] + '</button>';
              }).join('') +
            '</div>' +
          '</div>' +
          '<div class="adm-ctrl-group">' +
            '<span class="adm-ctrl-label">Hành động kiểm chứng</span>' +
            '<div class="adm-seg-group">' +
              '<button type="button" class="rh-btn rh-btn-sm rh-btn-secondary" id="admSplashBtn">Xem lại mở app</button>' +
              '<a class="rh-btn rh-btn-sm rh-btn-secondary" href="benchmark.html" target="_blank" rel="noopener">Mở Đo hiệu năng</a>' +
            '</div>' +
          '</div>' +
          '<div class="adm-ctrl-group">' +
            '<span class="adm-ctrl-label">Quy mô dữ liệu mẫu</span>' +
            '<div class="adm-seg-group">' +
              [12, 50, 100, 200].map(function (n) {
                return '<button type="button" class="adm-seg-btn num' + (st.datasetSize === n ? ' is-active' : '') + '" data-adm-count="' + n + '">' + n + ' đơn</button>';
              }).join('') +
            '</div>' +
          '</div>' +
        '</div>' +
      '</section>';

    var usersHtml = '';
    if (mobile) {
      usersHtml =
        '<section class="mod-panel">' +
          '<div class="mod-panel-head"><h2>Danh sách tài khoản</h2><span class="rh-chip num">' + users.length + ' tài khoản</span></div>' +
          '<div class="mod-cards-grid">' +
            users.map(function (u) {
              return (
                '<article class="mod-card">' +
                  '<div class="mod-card-head">' +
                    '<div><strong>' + esc(u.name) + '</strong><div class="rh-toolbar-sub">' + esc(u.username) + ' · ' + esc(u.role) + '</div></div>' +
                    '<span class="rh-chip ' + (u.active ? 'rh-chip-success' : 'rh-chip-danger') + '">' + (u.active ? 'Hoạt động' : 'Đã khóa') + '</span>' +
                  '</div>' +
                  '<div class="mod-card-actions">' +
                    '<button type="button" class="rh-btn rh-btn-sm rh-btn-secondary" data-adm-edit-user="' + attr(u.username) + '">Sửa</button>' +
                  '</div>' +
                '</article>'
              );
            }).join('') +
          '</div>' +
        '</section>';
    } else {
      usersHtml =
        '<section class="mod-panel">' +
          '<div class="mod-panel-head"><h2>Danh sách tài khoản</h2><span class="rh-chip num">' + users.length + ' tài khoản</span></div>' +
          '<div class="xa-table-wrap">' +
            '<table class="xa-table">' +
              '<thead><tr><th>Tên hiển thị</th><th>Tài khoản</th><th>Vai trò</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>' +
              '<tbody>' +
                users.map(function (u) {
                  return (
                    '<tr>' +
                      '<td><strong>' + esc(u.name) + '</strong></td>' +
                      '<td class="num">' + esc(u.username) + '</td>' +
                      '<td><span class="rh-chip">' + esc(u.role === 'THO_OPS' ? 'THỢ / OPS' : u.role) + '</span></td>' +
                      '<td><span class="rh-chip ' + (u.active ? 'rh-chip-success' : 'rh-chip-danger') + '">' + (u.active ? 'Hoạt động' : 'Đã khóa') + '</span></td>' +
                      '<td><button type="button" class="rh-btn rh-btn-sm rh-btn-secondary" data-adm-edit-user="' + attr(u.username) + '">Sửa</button></td>' +
                    '</tr>'
                  );
                }).join('') +
              '</tbody>' +
            '</table>' +
          '</div>' +
        '</section>';
    }

    container.innerHTML = '<div class="mod-shell">' + headerHtml + effectsPanel + usersHtml + '</div>';
    bindAdminToolbar(container);

    container.querySelectorAll('[data-adm-eff]').forEach(function (b) {
      b.addEventListener('click', function () {
        s.setEffects(b.getAttribute('data-adm-eff'));
        toast('Đã chuyển hiệu ứng: ' + b.textContent);
      });
    });
    var THEME_TOASTS = {
      'jade-2027': 'Đã bật giao diện Xanh ngọc.',
      'tet-2027': 'Đã bật giao diện Đỏ Ruby.',
      'default': 'Đã bật giao diện Quanh năm.'
    };
    container.querySelectorAll('[data-adm-theme]').forEach(function (b) {
      b.addEventListener('click', function () {
        var t = b.getAttribute('data-adm-theme');
        s.setTheme(t);
        toast(THEME_TOASTS[t] || 'Đã đổi giao diện.');
      });
    });
    container.querySelectorAll('[data-adm-count]').forEach(function (b) {
      b.addEventListener('click', function () {
        var cnt = Number(b.getAttribute('data-adm-count'));
        s.setDatasetSize(cnt);
        toast('Đã chuyển sang bộ ' + cnt + ' đơn.');
      });
    });
    var splashBtn = container.querySelector('#admSplashBtn');
    if (splashBtn) {
      splashBtn.addEventListener('click', function () {
        if (typeof NS.replaySplash === 'function') NS.replaySplash();
      });
    }
    container.querySelectorAll('[data-adm-edit-user]').forEach(function (b) {
      b.addEventListener('click', function () {
        ov().openUserForm(b.getAttribute('data-adm-edit-user'));
      });
    });
  }

  function bindAdminToolbar(container) {
    var r2Btn = container.querySelector('#admR2Btn');
    if (r2Btn) r2Btn.addEventListener('click', function () { ov().openR2PerfModal(); });
    var addBtn = container.querySelector('#admAddUserBtn');
    if (addBtn) addBtn.addEventListener('click', function () { ov().openUserForm(); });
  }

  function wrap(fn) {
    fn.render = fn;
    return fn;
  }

  NS.views.dashboard = wrap(renderDashboard);
  NS.views.debt = wrap(renderDebt);
  NS.views.payment = wrap(renderPayment);
  NS.views.kpi = wrap(renderKpi);
  NS.views.flowers = wrap(renderFlowers);
  NS.views.admin = wrap(renderAdmin);
})();

/* MEEHOASG OPS V4 — Layout 03 "Xưởng ảnh" (Đơn hàng & Thùng rác Admin)
 * Desktop default: Two-bucket Debt Ledger ("Còn nợ" vs "Không còn nợ") + compact Khách vãng lai strip.
 * Table toggle ("Xưởng ảnh" vs "Bảng"), 6 filter tabs, Mobile .hybar 3-tab debt segment + status select.
 * Strictly hides Order ID (MEE-...) visually in list/table while keeping MEE-... searchable & in attributes.
 * Full Admin Thùng rác view with payment audit filter, history trail, shared Drawer & Restore dialog.
 */
(function () {
  'use strict';

  var NS = (window.MEE_HYBRID = window.MEE_HYBRID || {});
  NS.views = NS.views || {};

  var isComposingSearch = false;
  var mobileDebtSeg = 'all'; // 'all' | 'debt' | 'clear'
  var openPopoverOrderId = '';
  var popoverAnchorRect = null;

  var trashState = {
    active: false,
    q: '',
    paymentAuditOnly: false,
    page: 1
  };

  function store() { return NS.store; }
  function fmt() { return NS.fmt; }
  function icons() { return NS.icons; }
  function esc(v) { return fmt().esc(v); }
  function attr(v) { return fmt().attr(v); }
  function icon(name, cls) { return icons().svg(name, cls); }

  var STAGE_CLASS = {
    'Chờ bó': 'is-wait',
    'Chờ giao': 'is-ship',
    'Chờ lấy': 'is-pick',
    'Đã giao': 'is-done'
  };

  function formatDateBadge(f, fmtRef) {
    var start = f.start;
    var end = f.end || start;
    if (!start || start === end) return fmtRef.dateVN(start);
    return fmtRef.dateVN(start) + ' → ' + fmtRef.dateVN(end);
  }

  function paymentBadgeMeta(o) {
    var f = fmt();
    if (o.fullPaid) return { cls: 'is-paid', text: 'Full Paid' };
    if (o.settled) return { cls: 'is-paid', text: 'Đã tất toán' };
    if (o.settlementStatus === 'PENDING') return { cls: 'is-pending', text: 'Chờ duyệt bill' };
    if (o.isWalkIn && o.walkInPaymentMethod === 'CASH') return { cls: 'is-paid', text: 'Tiền mặt tại tiệm' };
    if (o.isWalkIn && o.walkInPaymentMethod === 'TRANSFER') {
      return { cls: 'is-pending', text: 'CK chưa xác minh' };
    }
    if (o.debt > 0) {
      return {
        cls: 'is-debt',
        text: 'Còn nợ ' + f.vnd(o.debt),
        sub: o.shipFeePending ? 'Chưa nhập ship' : ''
      };
    }
    return { cls: 'is-paid', text: store().paymentLabel(o) };
  }

  function canEditShipForOrder(o, st) {
    var s = store();
    if (!o || !o.canShip || !s.isShop(o.shipping)) return false;
    if (st.role === 'ADMIN' || st.role === 'THO_OPS') return true;
    return st.role === 'SALE' && o.saleUsername && o.saleUsername === st.user.username;
  }

  function renderThumbsStrip(o, eager) {
    if (!o.images || !o.images.length) return '';
    var loadAttr = eager ? 'eager' : 'lazy';
    return (
      '<div class="nh-media-bar">' +
        '<div class="nh-thumbs">' +
          o.images.map(function (img, idx) {
            return (
              '<button type="button" class="nh-thumb-btn" data-open-lightbox="' + attr(o.id) + '" data-photo-idx="' + idx + '" aria-label="Xem ảnh ' + (idx + 1) + '">' +
                '<img src="' + attr(img.thumb) + '" alt="' + attr(img.caption || 'Mẫu hoa') + '" loading="' + loadAttr + '" decoding="async">' +
              '</button>'
            );
          }).join('') +
        '</div>' +
        '<span class="nh-photo-count num" aria-label="' + o.images.length + ' ảnh">' + icon('image', 'ico-sm') + '<span>' + o.images.length + '</span></span>' +
      '</div>'
    );
  }

  function renderFlags(o) {
    var flags = [];
    if (o.note) flags.push('<span class="rh-chip rh-chip-warn">' + icon('note', 'ico-sm') + '<span>Note</span></span>');
    if (o.tagNoteFree) flags.push('<span class="rh-chip">' + icon('tag', 'ico-sm') + '<span>Tag</span></span>');
    (o.accessoryPills || []).forEach(function (pill) {
      flags.push('<span class="rh-chip">' + esc(pill) + '</span>');
    });
    if (o.locked) {
      flags.push('<span class="rh-chip rh-chip-lock">' + icon('lock', 'ico-sm') + '<span>Đã khóa</span></span>');
    }
    return flags.length ? '<div class="nh-flags">' + flags.join('') + '</div>' : '';
  }

  /* STRICT: NO Order ID (MEE-...) displayed visually in list/table/walk-in rows */
  function renderOrderRow(o, st, isAboveFold) {
    var f = fmt();
    var pay = paymentBadgeMeta(o);
    var hideMoney = st.privacy && st.privacy.revenue;

    return (
      '<article class="xa-row" data-order-id="' + attr(o.id) + '">' +
        '<div class="xa-row-top">' +
          '<div class="xa-row-customer">' +
            '<button type="button" class="xa-row-name" data-open-drawer="' + attr(o.id) + '">' + esc(o.customer || 'Khách vãng lai') + '</button>' +
            '<div class="xa-row-sub">' +
              '<span class="num">' + esc(o.phone || 'Chưa có SĐT') + '</span>' +
              '<span class="num">' + esc(f.dateVN(o.date)) + ' ' + esc(o.time || '') + '</span>' +
              '<span>' + icons().shipping(o.shipping, 'ico-sm') + ' ' + esc(o.shipping || '—') + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="xa-row-top-right">' +
            '<span class="rh-stage ' + (STAGE_CLASS[o.status] || 'is-wait') + '">' +
              '<span class="rh-stage-mark" aria-hidden="true"></span>' +
              '<span>' + esc(o.status) + '</span>' +
            '</span>' +
          '</div>' +
        '</div>' +

        renderThumbsStrip(o, isAboveFold) +

        '<div class="xa-row-body">' +
          '<div class="xa-row-flower">' +
            (o.bouquetSummary ? '<span class="nh-bouquet-pill" style="margin-right: var(--space-1)">' + esc(o.bouquetSummary) + '</span>' : '') +
            '<span>' + esc(o.flower || '') + '</span>' +
          '</div>' +
          '<div class="xa-row-fin">' +
            '<span class="xa-row-amount num">' + (hideMoney ? '•••••• ₫' : esc(f.vnd(o.totalDue))) + '</span>' +
            '<span class="xa-pay-badge ' + pay.cls + '">' + esc(pay.text) + '</span>' +
            (pay.sub ? '<span class="rh-chip rh-chip-warn">' + esc(pay.sub) + '</span>' : '') +
          '</div>' +
        '</div>' +

        renderFlags(o) +

        '<div class="xa-row-foot">' +
          '<span class="rh-toolbar-sub">Sale: <strong>' + esc(o.sale || '—') + '</strong>' + (o.orderSource ? ' · ' + esc(o.orderSource) : '') + '</span>' +
          '<div class="xa-row-foot-actions">' +
            '<button type="button" class="rh-btn rh-btn-sm rh-btn-secondary" data-open-drawer="' + attr(o.id) + '">Chi tiết</button>' +
            '<button type="button" class="rh-icon-btn" data-orders-menu="' + attr(o.id) + '" aria-haspopup="menu" aria-expanded="' + (openPopoverOrderId === o.id ? 'true' : 'false') + '" aria-label="Thao tác đơn ' + attr(o.customer) + '">' +
              '<span class="ico ico-sm">' + icon('more') + '</span>' +
            '</button>' +
          '</div>' +
        '</div>' +
      '</article>'
    );
  }

  function renderWalkInCard(o, st, isAboveFold) {
    var f = fmt();
    var pay = paymentBadgeMeta(o);
    return (
      '<article class="xa-row" data-order-id="' + attr(o.id) + '">' +
        '<div class="xa-row-top">' +
          '<div class="xa-row-customer">' +
            '<button type="button" class="xa-row-name" data-open-drawer="' + attr(o.id) + '">' + esc(o.customer || 'Khách vãng lai') + '</button>' +
            '<div class="xa-row-sub">' +
              '<span class="rh-chip rh-chip-walkin">Vãng lai</span>' +
              '<span class="num">' + esc(f.dateVN(o.date)) + ' ' + esc(o.time || '') + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="xa-row-top-right">' +
            '<span class="rh-stage ' + (STAGE_CLASS[o.status] || 'is-done') + '">' +
              '<span class="rh-stage-mark" aria-hidden="true"></span>' +
              '<span>' + esc(o.status) + '</span>' +
            '</span>' +
          '</div>' +
        '</div>' +
        renderThumbsStrip(o, isAboveFold) +
        '<div class="xa-row-body">' +
          '<div class="xa-row-flower">' + esc(o.flower || '') + '</div>' +
          '<div class="xa-row-fin">' +
            '<span class="xa-row-amount num">' + esc(f.vnd(o.flowerTotal)) + '</span>' +
            '<span class="xa-pay-badge ' + pay.cls + '">' + esc(pay.text) + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="xa-row-foot">' +
          '<span class="rh-toolbar-sub">Tại tiệm</span>' +
          '<div class="xa-row-foot-actions">' +
            '<button type="button" class="rh-btn rh-btn-sm rh-btn-secondary" data-open-drawer="' + attr(o.id) + '">Chi tiết</button>' +
            '<button type="button" class="rh-icon-btn" data-orders-menu="' + attr(o.id) + '" aria-haspopup="menu" aria-expanded="' + (openPopoverOrderId === o.id ? 'true' : 'false') + '" aria-label="Thao tác đơn vãng lai">' +
              '<span class="ico ico-sm">' + icon('more') + '</span>' +
            '</button>' +
          '</div>' +
        '</div>' +
      '</article>'
    );
  }

  function renderTableView(items, st) {
    var f = fmt();
    if (!items.length) return '';

    return (
      '<div class="xa-table-wrap">' +
        '<table class="xa-table">' +
          '<thead>' +
            '<tr>' +
              '<th>Giờ nhận</th>' +
              '<th>Khách hàng</th>' +
              '<th>Mẫu hoa & Ảnh</th>' +
              '<th>Giao nhận</th>' +
              '<th>Sản xuất</th>' +
              '<th>Thanh toán</th>' +
              '<th class="is-num">Tổng đơn</th>' +
              '<th class="is-num">Còn nợ</th>' +
              '<th>Sale</th>' +
              '<th></th>' +
            '</tr>' +
          '</thead>' +
          '<tbody>' +
            items.map(function (o, idx) {
              var pay = paymentBadgeMeta(o);
              return (
                '<tr data-order-id="' + attr(o.id) + '">' +
                  '<td class="num"><strong class="num">' + esc(o.time || '—') + '</strong><div>' + esc(f.dateVN(o.date)) + '</div></td>' +
                  '<td>' +
                    '<button type="button" class="xa-row-name" data-open-drawer="' + attr(o.id) + '">' + esc(o.customer) + '</button>' +
                    '<div class="rh-toolbar-sub num">' + esc(o.phone || '—') + '</div>' +
                  '</td>' +
                  '<td>' +
                    '<div>' + (o.bouquetSummary ? '<span class="nh-bouquet-pill" style="margin-right: var(--space-1)">' + esc(o.bouquetSummary) + '</span>' : '') + esc(o.flower) + '</div>' +
                    '<div style="margin-top: var(--space-1)">' + renderThumbsStrip(o, idx < 6) + '</div>' +
                  '</td>' +
                  '<td>' +
                    '<div>' + icons().shipping(o.shipping, 'ico-sm') + ' ' + esc(o.shipping) + '</div>' +
                    (o.address ? '<div class="rh-toolbar-sub">' + esc(o.address) + '</div>' : '') +
                  '</td>' +
                  '<td>' +
                    '<span class="rh-stage ' + (STAGE_CLASS[o.status] || 'is-wait') + '">' +
                      '<span class="rh-stage-mark" aria-hidden="true"></span>' +
                      '<span>' + esc(o.status) + '</span>' +
                    '</span>' +
                  '</td>' +
                  '<td>' +
                    '<span class="xa-pay-badge ' + pay.cls + '">' + esc(pay.text) + '</span>' +
                    (pay.sub ? '<div class="rh-toolbar-sub">' + esc(pay.sub) + '</div>' : '') +
                  '</td>' +
                  '<td class="is-num"><strong class="num">' + esc(f.vnd(o.totalDue)) + '</strong></td>' +
                  '<td class="is-num" style="color:' + (o.debt > 0 ? 'var(--danger)' : 'var(--success)') + ';font-weight:700">' + esc(f.vnd(o.debt)) + '</td>' +
                  '<td>' + esc(o.sale || '—') + '</td>' +
                  '<td>' +
                    '<button type="button" class="rh-icon-btn" data-orders-menu="' + attr(o.id) + '" aria-haspopup="menu" aria-label="Thao tác">' +
                      '<span class="ico ico-sm">' + icon('more') + '</span>' +
                    '</button>' +
                  '</td>' +
                '</tr>'
              );
            }).join('') +
          '</tbody>' +
        '</table>' +
      '</div>'
    );
  }

  function renderLedgerView(res, st, mobile) {
    var f = fmt();
    var items = res.items || [];
    var standard = items.filter(function (o) { return !o.isWalkIn; });
    var walkIns = items.filter(function (o) { return o.isWalkIn; });

    var debtItems = standard.filter(function (o) { return o.debt > 0; });
    var clearItems = standard.filter(function (o) { return o.debt === 0; });

    var totalDebtSum = debtItems.reduce(function (n, o) { return n + o.debt; }, 0);
    var totalClearSum = clearItems.reduce(function (n, o) { return n + o.totalDue; }, 0);

    var showDebtBucket = !mobile || mobileDebtSeg === 'all' || mobileDebtSeg === 'debt';
    var showClearBucket = !mobile || mobileDebtSeg === 'all' || mobileDebtSeg === 'clear';
    var showWalkIns = walkIns.length > 0 && (!mobile || mobileDebtSeg !== 'debt');

    if (st.filters.orders.statusTab === 'Còn nợ') {
      showClearBucket = false;
      showWalkIns = false;
    }

    var debtBucketHtml = showDebtBucket
      ? '<section class="xa-bucket is-debt" aria-label="Đơn còn công nợ">' +
          '<header class="xa-bucket-head">' +
            '<div class="xa-bucket-title">' +
              '<h2>Còn nợ</h2>' +
              '<span class="rh-chip rh-chip-danger num">' + debtItems.length + ' đơn</span>' +
            '</div>' +
            '<span class="xa-bucket-sum is-debt num">Tổng nợ: ' + esc(f.vnd(totalDebtSum)) + '</span>' +
          '</header>' +
          '<div class="xa-bucket-list">' +
            (debtItems.length
              ? debtItems.map(function (o, idx) { return renderOrderRow(o, st, idx < 6); }).join('')
              : '<div class="nh-lane-empty">Không có đơn còn công nợ trong phạm vi này</div>') +
          '</div>' +
        '</section>'
      : '';

    var clearBucketHtml = showClearBucket
      ? '<section class="xa-bucket is-clear" aria-label="Đơn không còn nợ">' +
          '<header class="xa-bucket-head">' +
            '<div class="xa-bucket-title">' +
              '<h2>Không còn nợ</h2>' +
              '<span class="rh-chip rh-chip-success num">' + clearItems.length + ' đơn</span>' +
            '</div>' +
            '<span class="xa-bucket-sum is-clear num">Tổng đơn: ' + esc(f.vnd(totalClearSum)) + '</span>' +
          '</header>' +
          '<div class="xa-bucket-list">' +
            (clearItems.length
              ? clearItems.map(function (o, idx) { return renderOrderRow(o, st, idx < 6); }).join('')
              : '<div class="nh-lane-empty">Chưa có đơn hoàn tất thanh toán trong phạm vi này</div>') +
          '</div>' +
        '</section>'
      : '';

    var singleBucket = (showDebtBucket && !showClearBucket) || (!showDebtBucket && showClearBucket);
    var ledgerHtml = '<div class="xa-ledger"' + (singleBucket ? ' style="grid-template-columns:minmax(0,1fr)"' : '') + '>' +
      debtBucketHtml +
      clearBucketHtml +
    '</div>';

    var walkInHtml = showWalkIns
      ? '<section class="xa-walkin-strip" aria-label="Khách vãng lai">' +
          '<header class="xa-bucket-head">' +
            '<div class="xa-bucket-title">' +
              '<h2>Khách vãng lai</h2>' +
              '<span class="rh-chip rh-chip-walkin num">' + walkIns.length + ' đơn</span>' +
            '</div>' +
            '<span class="rh-toolbar-sub num">Tổng thu tại tiệm: ' + esc(f.vnd(walkIns.reduce(function (n, o) { return n + o.flowerTotal; }, 0))) + '</span>' +
          '</header>' +
          '<div class="xa-walkin-grid">' +
            walkIns.map(function (o, idx) { return renderWalkInCard(o, st, idx < 4); }).join('') +
          '</div>' +
        '</section>'
      : '';

    return ledgerHtml + walkInHtml;
  }

  function renderTrashView(st) {
    var s = store();
    var f = fmt();
    var res = s.getDeletedOrders({
      q: trashState.q,
      paymentAuditOnly: trashState.paymentAuditOnly,
      page: trashState.page,
      pageSize: 40
    });
    var audit = res.paymentAuditSummary || { count: 0, totalCollected: 0 };

    return (
      '<div id="ordersShell" class="xa-trash-shell">' +
        '<section class="xa-trash-head">' +
          '<div class="rh-toolbar-title">' +
            '<h1>Thùng rác Admin</h1>' +
            '<span class="rh-chip rh-chip-danger num">' + res.total + ' đơn đã xóa</span>' +
          '</div>' +
          '<div class="rh-toolbar-controls">' +
            (audit.count > 0
              ? '<button type="button" class="rh-btn ' + (trashState.paymentAuditOnly ? 'rh-btn-primary' : 'rh-btn-danger') + '" id="trashAuditToggle">' +
                  '<span class="ico ico-sm">' + icon('alert') + '</span>' +
                  '<span class="num">Có phát sinh thu tiền (' + audit.count + ' · ' + esc(f.vnd(audit.totalCollected)) + ')</span>' +
                '</button>'
              : '') +
            '<button type="button" class="rh-btn rh-btn-secondary" id="trashBackBtn">' +
              '<span class="ico ico-sm">' + icon('arrowLeft') + '</span>' +
              '<span>Quay lại Đơn hàng</span>' +
            '</button>' +
          '</div>' +
          '<div class="rh-search-wrap" style="width:100%">' +
            '<span class="ico ico-sm rh-search-ico">' + icon('search') + '</span>' +
            '<input id="trashSearchInput" class="rh-input" type="search" value="' + attr(trashState.q) + '" placeholder="Tìm mã đơn, khách hàng, người xóa, lý do…" autocomplete="off">' +
          '</div>' +
        '</section>' +

        (st.simState === 'loading'
          ? '<div class="rh-skeleton-grid"><div class="rh-sk-card"><div class="rh-sk w-70"></div><div class="rh-sk w-90"></div></div></div>'
          : st.simState === 'error'
          ? '<div class="rh-error-state"><h3>Lỗi tải Thùng rác</h3><button type="button" class="rh-btn rh-btn-primary" id="ordersRetryBtn">Thử lại</button></div>'
          : !res.items.length
          ? '<div class="rh-empty-state"><span class="ico ico-lg">' + icon('trash') + '</span><h3>' + (trashState.paymentAuditOnly ? 'Không có đơn đã xóa phát sinh thu tiền' : 'Thùng rác đang trống') + '</h3><p>Mọi đơn đã xóa mềm được bảo lưu an toàn tại đây để Admin kiểm toán và khôi phục.</p></div>'
          : '<div class="xa-trash-grid">' +
              res.items.map(function (o) {
                var histHtml = (o.deletionHistory || []).slice(0, 4).map(function (h) {
                  var verb = h.eventType === 'RESTORE' ? 'Khôi phục' : 'Xóa';
                  return '<div>• <strong>' + verb + '</strong> bởi ' + esc(h.actorName || h.actorUsername || '—') + ' (' + esc(h.actorRole || '') + ') · ' + esc(f.dateTimeVN(h.occurredAt)) + (h.reason ? ' — ' + esc(h.reason) : '') + '</div>';
                }).join('');

                return (
                  '<article class="xa-trash-card" data-trash-id="' + attr(o.id) + '">' +
                    '<div class="xa-row-top">' +
                      '<div class="xa-row-customer">' +
                        '<button type="button" class="xa-row-name" data-open-trash-drawer="' + attr(o.id) + '">' + esc(o.customer) + '</button>' +
                        '<div class="xa-row-sub">' +
                          '<span class="num">' + esc(o.id) + '</span>' +
                          '<span class="num">' + esc(f.dateVN(o.date)) + ' ' + esc(o.time) + '</span>' +
                          '<span>Sale: ' + esc(o.sale) + '</span>' +
                        '</div>' +
                      '</div>' +
                      '<span class="rh-chip rh-chip-danger">Đã xóa</span>' +
                    '</div>' +

                    renderThumbsStrip(o) +

                    '<div class="xa-row-flower">' + esc(o.flower) + ' · <strong class="num">' + esc(f.vnd(o.flowerTotal)) + '</strong></div>' +

                    '<div class="xa-trash-reason">' +
                      '<div><strong>Lý do xóa:</strong> ' + esc(o.deletedReason || 'Không ghi rõ') + '</div>' +
                      '<div class="rh-toolbar-sub num">Xóa bởi ' + esc(o.deletedBy || '—') + (o.deletedByRole ? ' (' + esc(o.deletedByRole) + ')' : '') + ' · ' + esc(f.dateTimeVN(o.deletedAt)) + '</div>' +
                    '</div>' +

                    (o.hasPaymentAudit
                      ? '<div class="rh-chip rh-chip-warn">' + icon('alert', 'ico-sm') + '<span class="num">Có phát sinh thu tiền nội bộ: ' + esc(f.vnd(o.paid)) + ' (' + esc(o.payment) + ')</span></div>'
                      : '') +

                    (histHtml ? '<div class="xa-trash-hist"><strong>Lịch sử kiểm toán:</strong>' + histHtml + '</div>' : '') +

                    '<div class="xa-trash-actions">' +
                      '<button type="button" class="rh-btn rh-btn-sm rh-btn-secondary" data-open-trash-drawer="' + attr(o.id) + '">Chi tiết</button>' +
                      '<button type="button" class="rh-btn rh-btn-sm rh-btn-primary" data-restore-order="' + attr(o.id) + '">' +
                        '<span class="ico ico-sm">' + icon('restore') + '</span><span>Khôi phục đơn</span>' +
                      '</button>' +
                    '</div>' +
                  '</article>'
                );
              }).join('') +
            '</div>') +
      '</div>'
    );
  }

  function renderPopoverPortal() {
    var existing = document.getElementById('ordersActionPopover');
    if (existing) existing.remove();
    if (!openPopoverOrderId || !popoverAnchorRect) return;

    var s = store();
    var st = s.getState();
    var o = s.getOrderById(openPopoverOrderId);
    if (!o) {
      openPopoverOrderId = '';
      return;
    }

    var canShip = canEditShipForOrder(o, st);
    var items = [
      { action: 'drawer', label: 'Chi tiết đơn', icon: 'orders' },
      o.canEdit ? { action: 'edit', label: 'Sửa đơn', icon: 'edit' } : null,
      { action: 'copy', label: 'Sao chép toàn bộ đơn', icon: 'copy' },
      { action: 'invoice', label: 'In hóa đơn + QR', icon: 'printer' },
      canShip ? { action: 'ship', label: o.shipConfirmed ? 'Cập nhật phí ship' : 'Nhập phí ship', icon: 'truck' } : null,
      o.canSubmitSettlement ? { action: 'settlement', label: 'Gửi tất toán', icon: 'check' } : null,
      o.canDelete ? { action: 'delete', label: 'Xóa đơn', icon: 'trash', danger: true } : null
    ].filter(Boolean);

    var pop = document.createElement('div');
    pop.id = 'ordersActionPopover';
    pop.className = 'rh-popover';
    pop.setAttribute('role', 'menu');
    pop.setAttribute('aria-label', 'Thao tác đơn hàng');

    var left = Math.min(window.innerWidth - 230, Math.max(12, popoverAnchorRect.right - 220));
    var top = popoverAnchorRect.bottom + 6;
    if (top + items.length * 40 > window.innerHeight - 16) {
      top = Math.max(12, popoverAnchorRect.top - items.length * 38 - 12);
    }
    pop.style.left = left + 'px';
    pop.style.top = top + 'px';

    pop.innerHTML = items.map(function (it) {
      return (
        '<button type="button" role="menuitem" class="rh-popover-item' + (it.danger ? ' is-danger' : '') + '" data-pop-act="' + attr(it.action) + '">' +
          '<span class="ico ico-sm">' + icon(it.icon) + '</span>' +
          '<span>' + esc(it.label) + '</span>' +
        '</button>'
      );
    }).join('');

    document.body.appendChild(pop);

    pop.querySelectorAll('[data-pop-act]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var act = btn.getAttribute('data-pop-act');
        var targetId = openPopoverOrderId;
        closePopover();
        runOrderAction(act, targetId);
      });
    });
  }

  function closePopover() {
    openPopoverOrderId = '';
    popoverAnchorRect = null;
    var existing = document.getElementById('ordersActionPopover');
    if (existing) existing.remove();
  }

  function runOrderAction(act, id) {
    var s = store();
    var ov = NS.overlays || {};
    if (act === 'drawer') {
      if (typeof ov.openDrawer === 'function') ov.openDrawer(id, 'orders');
    } else if (act === 'edit') {
      if (typeof ov.openOrderForm === 'function') ov.openOrderForm(id);
    } else if (act === 'copy') {
      if (typeof ov.copyOrder === 'function') {
        ov.copyOrder(id);
      } else {
        var o = s.getOrderById(id);
        var txt = s.buildCopyText(o);
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).catch(function () {});
        }
        if (NS.toast) NS.toast('Đã sao chép toàn bộ thông tin đơn (không gồm mã đơn).');
      }
    } else if (act === 'invoice') {
      if (typeof ov.openInvoice === 'function') ov.openInvoice(id);
    } else if (act === 'ship') {
      if (typeof ov.openShipFee === 'function') ov.openShipFee(id);
    } else if (act === 'settlement') {
      if (typeof ov.openSettlement === 'function') ov.openSettlement(id);
    } else if (act === 'delete') {
      if (typeof ov.openDeleteDialog === 'function') {
        ov.openDeleteDialog(id);
      }
    }
  }

  function buildBodyHtml(res, st, mobile) {
    if (st.simState === 'loading') {
      return (
        '<div class="xa-ledger">' +
          '<div class="xa-bucket"><div class="rh-sk-card"><div class="rh-sk w-40"></div><div class="rh-sk h-48"></div><div class="rh-sk w-90"></div></div></div>' +
          '<div class="xa-bucket"><div class="rh-sk-card"><div class="rh-sk w-40"></div><div class="rh-sk h-48"></div><div class="rh-sk w-70"></div></div></div>' +
        '</div>'
      );
    }

    if (st.simState === 'error') {
      return (
        '<div class="rh-error-state" role="alert">' +
          '<span class="ico ico-lg">' + icon('alert') + '</span>' +
          '<h3>Không thể tải danh sách Đơn hàng</h3>' +
          '<p>Vui lòng thử lại để nạp dữ liệu từ máy chủ.</p>' +
          '<button type="button" class="rh-btn rh-btn-primary" id="ordersRetryBtn">Thử lại</button>' +
        '</div>'
      );
    }

    var items = res.items || [];
    if (st.simState === 'empty' || !items.length) {
      var hasQuery = !!String(st.filters.orders.q || '').trim();
      return (
        '<div class="rh-empty-state">' +
          '<span class="ico ico-lg">' + icon('orders') + '</span>' +
          '<h3>' + (hasQuery ? 'Không tìm thấy đơn hàng khớp từ khóa' : 'Chưa có đơn hàng trong bộ lọc này') + '</h3>' +
          '<p>' + (hasQuery ? 'Kiểm tra lại tên khách, số điện thoại, mẫu hoa hoặc mã đơn.' : 'Thử chọn tab Tất cả hoặc đổi khoảng ngày để xem thêm đơn.') + '</p>' +
          '<div class="rh-toolbar-controls">' +
            (hasQuery ? '<button type="button" class="rh-btn rh-btn-secondary" id="ordersResetBtn">Xóa tìm kiếm</button>' : '') +
            (st.simState === 'empty' ? '<button type="button" class="rh-btn rh-btn-primary" id="ordersRetryBtn">Khôi phục dữ liệu</button>' : '') +
          '</div>' +
        '</div>'
      );
    }

    var viewMode = st.filters.orders.view === 'table' ? 'table' : 'hybrid';
    var contentHtml = viewMode === 'table'
      ? renderTableView(items, st)
      : renderLedgerView(res, st, mobile);

    var loadMoreHtml = res.hasMore
      ? '<div class="xa-load-more"><button type="button" class="rh-btn rh-btn-secondary" id="ordersLoadMoreBtn">Tải thêm đơn (đang hiện ' + items.length + ' / ' + res.total + ')</button></div>'
      : '';

    return contentHtml + loadMoreHtml;
  }

  function buildFilterControlsHtml(res, st, mobile) {
    var f = st.filters.orders;
    var activeTab = f.statusTab || 'Tất cả';
    var viewMode = f.view === 'table' ? 'table' : 'hybrid';
    var isAdmin = st.role === 'ADMIN';

    if (mobile) {
      var segs = [
        { key: 'all', label: 'Tất cả' },
        { key: 'debt', label: 'Còn nợ' },
        { key: 'clear', label: 'Không nợ' }
      ];
      return (
        '<div class="hybar" role="region" aria-label="Bộ lọc nhanh Đơn hàng">' +
          '<div class="xa-mobile-seg" role="tablist">' +
            segs.map(function (seg) {
              var on = mobileDebtSeg === seg.key;
              return '<button type="button" role="tab" aria-selected="' + (on ? 'true' : 'false') + '" class="xa-seg-btn' + (on ? ' is-active' : '') + '" data-debt-seg="' + seg.key + '">' + esc(seg.label) + '</button>';
            }).join('') +
          '</div>' +
          '<div class="xa-mobile-subbar">' +
            '<select id="ordersMobileStatusSel" class="rh-select" aria-label="Lọc trạng thái">' +
              ['Tất cả', 'Chờ bó', 'Chờ giao', 'Chờ lấy', 'Đã giao'].map(function (tab) {
                var lbl = tab === 'Tất cả' ? 'Tất cả trạng thái (' + (res.counts[tab] || 0) + ')' : tab + ' (' + (res.counts[tab] || 0) + ')';
                return '<option value="' + attr(tab) + '"' + (activeTab === tab ? ' selected' : '') + '>' + esc(lbl) + '</option>';
              }).join('') +
            '</select>' +
            '<button type="button" class="rh-btn rh-btn-secondary" id="ordersMobileViewBtn" style="min-height:40px">' +
              '<span class="ico ico-sm">' + icon(viewMode === 'table' ? 'grid' : 'table') + '</span>' +
              '<span>' + (viewMode === 'table' ? 'Xưởng ảnh' : 'Bảng') + '</span>' +
            '</button>' +
            (isAdmin
              ? '<button type="button" class="rh-btn rh-btn-secondary" id="ordersTrashBtn" style="min-height:40px">' +
                  '<span class="ico ico-sm">' + icon('trash') + '</span><span>Thùng rác</span>' +
                '</button>'
              : '') +
          '</div>' +
        '</div>'
      );
    }

    var tabs = ['Tất cả', 'Chờ bó', 'Chờ giao', 'Chờ lấy', 'Đã giao', 'Còn nợ'];
    return (
      '<div class="xa-tabs-row">' +
        '<div class="xa-tabs" role="tablist" aria-label="Lọc đơn hàng">' +
          tabs.map(function (t) {
            var on = activeTab === t;
            return (
              '<button type="button" role="tab" aria-selected="' + (on ? 'true' : 'false') + '" class="xa-tab' + (on ? ' is-active' : '') + '" data-orders-tab="' + attr(t) + '">' +
                '<span>' + esc(t) + '</span>' +
                '<span class="num">' + (res.counts[t] || 0) + '</span>' +
              '</button>'
            );
          }).join('') +
        '</div>' +
        '<div class="xa-view-toggle" role="group" aria-label="Chế độ xem">' +
          '<button type="button" class="xa-view-btn' + (viewMode === 'hybrid' ? ' is-active' : '') + '" data-orders-view="hybrid">' +
            '<span class="ico ico-sm">' + icon('grid') + '</span><span>Xưởng ảnh</span>' +
          '</button>' +
          '<button type="button" class="xa-view-btn' + (viewMode === 'table' ? ' is-active' : '') + '" data-orders-view="table">' +
            '<span class="ico ico-sm">' + icon('table') + '</span><span>Bảng</span>' +
          '</button>' +
        '</div>' +
      '</div>'
    );
  }

  function buildScopeLabel(res, st) {
    var hasQ = !!String(st.filters.orders.q || '').trim();
    return res.items.length + ' / ' + res.total + ' đơn' + (hasQ ? (res.searchScope === 'ALL_DATES' ? ' · Toàn bộ ngày' : ' · Trong khoảng ngày') : '');
  }

  function bindListDelegation(shellEl) {
    if (!shellEl || shellEl.dataset.delegated) return;
    shellEl.dataset.delegated = '1';
    var s = store();

    shellEl.addEventListener('click', function (e) {
      var target = e.target;
      if (!target || !target.closest) return;

      var lightBtn = target.closest('[data-open-lightbox]');
      if (lightBtn) {
        e.stopPropagation();
        closePopover();
        var lid = lightBtn.getAttribute('data-open-lightbox');
        var idx = Number(lightBtn.getAttribute('data-photo-idx') || 0);
        var lo = s.getOrderById(lid);
        if (lo && NS.overlays && typeof NS.overlays.openLightbox === 'function') {
          NS.overlays.openLightbox(lo.images, idx);
        }
        return;
      }

      var menuBtn = target.closest('[data-orders-menu]');
      if (menuBtn) {
        e.stopPropagation();
        var mid = menuBtn.getAttribute('data-orders-menu');
        if (openPopoverOrderId === mid) {
          closePopover();
          return;
        }
        openPopoverOrderId = mid;
        popoverAnchorRect = menuBtn.getBoundingClientRect();
        renderPopoverPortal();
        return;
      }

      var drawerBtn = target.closest('[data-open-drawer]');
      if (drawerBtn) {
        closePopover();
        var did = drawerBtn.getAttribute('data-open-drawer');
        if (NS.overlays && typeof NS.overlays.openDrawer === 'function') {
          NS.overlays.openDrawer(did, 'orders');
        }
        return;
      }

      var tabBtn = target.closest('[data-orders-tab]');
      if (tabBtn) {
        closePopover();
        s.setFilter('orders', { statusTab: tabBtn.getAttribute('data-orders-tab'), page: 1 });
        return;
      }

      var viewBtn = target.closest('[data-orders-view]');
      if (viewBtn) {
        closePopover();
        s.setFilter('orders', { view: viewBtn.getAttribute('data-orders-view') });
        return;
      }

      var segBtn = target.closest('[data-debt-seg]');
      if (segBtn) {
        mobileDebtSeg = segBtn.getAttribute('data-debt-seg');
        closePopover();
        if (NS.renderNow) NS.renderNow();
        return;
      }

      if (target.closest('#ordersTrashBtn') || target.closest('#ordersDesktopTrashBtn')) {
        closePopover();
        trashState.active = true;
        if (NS.renderNow) NS.renderNow();
        return;
      }

      if (target.closest('#ordersLoadMoreBtn')) {
        var y = window.scrollY;
        var curPage = s.getState().filters.orders.page || 1;
        s.setFilter('orders', { page: curPage + 1 });
        window.scrollTo(0, y);
        return;
      }

      if (target.closest('#ordersRetryBtn')) {
        s.setSimState('normal');
        return;
      }

      if (target.closest('#ordersResetBtn')) {
        s.setFilter('orders', { q: '', page: 1 });
        return;
      }

      if (target.closest('#ordersSearchClear')) {
        var inp = document.getElementById('ordersSearchInput');
        if (inp) inp.value = '';
        s.setFilter('orders', { q: '', page: 1 });
        return;
      }

      if (target.closest('#ordersDateBtn')) {
        closePopover();
        if (NS.overlays && typeof NS.overlays.openDatePicker === 'function') {
          NS.overlays.openDatePicker('orders', 'range');
        }
        return;
      }

      if (target.closest('#ordersMobileViewBtn')) {
        var cur = s.getState().filters.orders.view === 'table' ? 'table' : 'hybrid';
        s.setFilter('orders', { view: cur === 'table' ? 'hybrid' : 'table' });
      }
    });

    shellEl.addEventListener('change', function (e) {
      var target = e.target;
      if (!target) return;
      if (target.id === 'ordersMobileStatusSel') {
        closePopover();
        s.setFilter('orders', { statusTab: target.value, page: 1 });
        return;
      }
      if (target.id === 'ordersScopeCheck') {
        s.setFilter('orders', { searchWithinRange: !!target.checked, page: 1 });
      }
    });

    var searchInput = document.getElementById('ordersSearchInput');
    if (searchInput && !searchInput.dataset.bound) {
      searchInput.dataset.bound = '1';
      searchInput.addEventListener('compositionstart', function () {
        isComposingSearch = true;
      });
      searchInput.addEventListener('compositionend', function (e) {
        isComposingSearch = false;
        s.setFilter('orders', { q: e.target.value, page: 1 });
      });
      searchInput.addEventListener('input', function (e) {
        if (isComposingSearch || e.isComposing) return;
        s.setFilter('orders', { q: e.target.value, page: 1 });
      });
    }
  }

  function bindTrashEvents(container) {
    var s = store();
    var backBtn = document.getElementById('trashBackBtn');
    if (backBtn) {
      backBtn.addEventListener('click', function () {
        trashState.active = false;
        if (NS.renderNow) NS.renderNow();
      });
    }

    var auditBtn = document.getElementById('trashAuditToggle');
    if (auditBtn) {
      auditBtn.addEventListener('click', function () {
        trashState.paymentAuditOnly = !trashState.paymentAuditOnly;
        trashState.page = 1;
        if (NS.renderNow) NS.renderNow();
      });
    }

    var trashInput = document.getElementById('trashSearchInput');
    if (trashInput) {
      trashInput.addEventListener('input', function (e) {
        var pos = e.target.selectionStart;
        trashState.q = e.target.value;
        trashState.page = 1;
        if (NS.renderNow) NS.renderNow();
        var nextInp = document.getElementById('trashSearchInput');
        if (nextInp) {
          nextInp.focus();
          try { nextInp.setSelectionRange(pos, pos); } catch (_) {}
        }
      });
    }

    container.querySelectorAll('[data-open-trash-drawer]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-open-trash-drawer');
        if (NS.overlays && typeof NS.overlays.openDrawer === 'function') {
          NS.overlays.openDrawer(id, 'trash');
        }
      });
    });

    container.querySelectorAll('[data-restore-order]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-restore-order');
        if (NS.overlays && typeof NS.overlays.openRestoreDialog === 'function') {
          NS.overlays.openRestoreDialog(id);
        } else {
          var r = s.restoreOrder(id, 'Khôi phục từ Thùng rác Admin');
          if (NS.toast) NS.toast(r.message, !r.ok);
        }
      });
    });

    container.querySelectorAll('[data-open-lightbox]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var id = btn.getAttribute('data-open-lightbox');
        var idx = Number(btn.getAttribute('data-photo-idx') || 0);
        var o = s.getOrderById(id);
        if (o && NS.overlays && typeof NS.overlays.openLightbox === 'function') {
          NS.overlays.openLightbox(o.images, idx);
        }
      });
    });

    var retryBtn = document.getElementById('ordersRetryBtn');
    if (retryBtn) {
      retryBtn.addEventListener('click', function () {
        s.setSimState('normal');
      });
    }
  }

  function render(container, st) {
    if (!container) return;
    var s = store();

    if (st.role !== 'ADMIN' && trashState.active) {
      trashState.active = false;
    }

    if (trashState.active) {
      closePopover();
      container.innerHTML = renderTrashView(st);
      bindTrashEvents(container);
      return;
    }

    var f = st.filters.orders;
    var res = s.getOrders({});
    var mobile = NS.isMobile ? NS.isMobile() : window.innerWidth <= 960;
    var q = String(f.q || '');
    var hasQuery = !!q.trim();
    var viewMode = f.view === 'table' ? 'table' : 'hybrid';

    var existingShell = container.querySelector('#ordersShell[data-orders-mode="list"]');
    if (existingShell) {
      var subEl = document.getElementById('ordersSubText');
      if (subEl) subEl.textContent = buildScopeLabel(res, st);

      var inp = document.getElementById('ordersSearchInput');
      if (inp && !isComposingSearch && inp.value !== q) inp.value = q;

      var clearBtn = document.getElementById('ordersSearchClear');
      if (clearBtn) clearBtn.classList.toggle('hidden', !q);

      var scopeSlot = document.getElementById('ordersScopeSlot');
      if (scopeSlot) {
        scopeSlot.innerHTML = hasQuery
          ? '<label class="rh-check-label"><input type="checkbox" id="ordersScopeCheck"' + (f.searchWithinRange ? ' checked' : '') + '><span>Chỉ tìm trong khoảng ngày</span></label>'
          : '';
      }

      var dateText = document.getElementById('ordersDateText');
      if (dateText) dateText.textContent = formatDateBadge(f, fmt());

      var mobViewBtn = document.getElementById('ordersMobileViewBtn');
      if (mobViewBtn) {
        mobViewBtn.innerHTML = '<span class="ico ico-sm">' + icon(viewMode === 'table' ? 'grid' : 'table') + '</span><span>' + (viewMode === 'table' ? 'Xưởng ảnh' : 'Bảng') + '</span>';
      }

      var filtersSlot = document.getElementById('ordersFiltersSlot');
      if (filtersSlot) filtersSlot.innerHTML = buildFilterControlsHtml(res, st, mobile);

      var bodySlot = document.getElementById('ordersBodySlot');
      if (bodySlot) bodySlot.innerHTML = buildBodyHtml(res, st, mobile);

      if (openPopoverOrderId) renderPopoverPortal();
      return;
    }

    container.innerHTML =
      '<div id="ordersShell" class="xa-shell" data-orders-mode="list">' +
        '<section class="rh-sticky-bar" aria-label="Thanh điều khiển Đơn hàng">' +
          '<div class="rh-toolbar-head">' +
            '<div class="rh-toolbar-title">' +
              '<h1>Đơn hàng — Xưởng ảnh</h1>' +
              '<span id="ordersSubText" class="rh-toolbar-sub num">' + esc(buildScopeLabel(res, st)) + '</span>' +
            '</div>' +
            '<div class="rh-toolbar-controls">' +
              '<button type="button" class="rh-btn rh-btn-secondary" id="ordersDateBtn">' +
                '<span class="ico ico-sm">' + icon('calendar') + '</span>' +
                '<span id="ordersDateText" class="num">' + esc(formatDateBadge(f, fmt())) + '</span>' +
                '<span class="ico ico-sm">' + icon('chevronDown') + '</span>' +
              '</button>' +
              (mobile
                ? ''
                : (st.role === 'ADMIN'
                    ? '<button type="button" class="rh-btn rh-btn-secondary" id="ordersDesktopTrashBtn">' +
                        '<span class="ico ico-sm">' + icon('trash') + '</span><span>Thùng rác</span>' +
                      '</button>'
                    : '')) +
            '</div>' +
          '</div>' +

          '<div class="rh-toolbar-controls">' +
            '<div class="rh-search-wrap">' +
              '<span class="ico ico-sm rh-search-ico">' + icon('search') + '</span>' +
              '<input id="ordersSearchInput" class="rh-input" type="search" value="' + attr(q) + '" placeholder="Tìm tên khách, SĐT, mã đơn, mẫu hoa, sale, note" autocomplete="off">' +
              '<button type="button" id="ordersSearchClear" class="rh-search-clear' + (q ? '' : ' hidden') + '" aria-label="Xóa tìm kiếm">' +
                '<span class="ico ico-sm">' + icon('close') + '</span>' +
              '</button>' +
            '</div>' +
            '<div id="ordersScopeSlot">' +
              (hasQuery ? '<label class="rh-check-label"><input type="checkbox" id="ordersScopeCheck"' + (f.searchWithinRange ? ' checked' : '') + '><span>Chỉ tìm trong khoảng ngày</span></label>' : '') +
            '</div>' +
          '</div>' +

          (mobile ? '' : '<div id="ordersFiltersSlot">' + buildFilterControlsHtml(res, st, false) + '</div>') +
        '</section>' +
        (mobile ? '<div id="ordersFiltersSlot">' + buildFilterControlsHtml(res, st, true) + '</div>' : '') +
        '<div id="ordersBodySlot">' + buildBodyHtml(res, st, mobile) + '</div>' +
      '</div>';

    bindListDelegation(container.querySelector('#ordersShell'));
  }

  document.addEventListener('click', function (e) {
    if (!openPopoverOrderId) return;
    var pop = document.getElementById('ordersActionPopover');
    if (pop && pop.contains(e.target)) return;
    if (e.target && e.target.closest && e.target.closest('[data-orders-menu]')) return;
    closePopover();
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && openPopoverOrderId) closePopover();
  });

  window.addEventListener('scroll', function () {
    if (openPopoverOrderId) closePopover();
  }, { passive: true });

  render.render = render;
  render.openTrash = function () {
    if (store().getState().role !== 'ADMIN') return;
    trashState.active = true;
    store().setModule('orders');
    if (NS.renderNow) NS.renderNow();
  };
  render.closeTrash = function () {
    trashState.active = false;
    if (NS.renderNow) NS.renderNow();
  };
  render.isTrashOpen = function () {
    return trashState.active;
  };

  NS.views.orders = render;
})();

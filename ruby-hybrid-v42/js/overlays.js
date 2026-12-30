/* MEEHOASG OPS V4 — Shared Overlays (Drawer, 3-Col Order Form, Invoice+QR, Dialogs, Lightbox, DatePicker)
 * Registers window.MEE_HYBRID.overlays
 */
(function () {
  'use strict';

  var NS = (window.MEE_HYBRID = window.MEE_HYBRID || {});
  var layerStack = [];
  var activePasteHandler = null;
  var activeKeyHandler = null;

  var INVOICE_BANK = {
    bin: '970441',
    account: '941233979',
    name: 'TẠ VŨ GIA KHANH',
    label: 'VIB'
  };

  function store() { return NS.store; }
  function fmt() { return NS.fmt; }
  function icons() { return NS.icons; }
  function esc(v) { return fmt().esc(v); }
  function attr(v) { return fmt().attr(v); }
  function icon(name, cls) { return icons().svg(name, cls); }
  function toast(msg, isErr) {
    if (typeof NS.toast === 'function') NS.toast(msg, !!isErr);
  }

  function hostEl() {
    return document.getElementById('overlayHost');
  }

  function syncBodyLock() {
    var hasLayers = layerStack.length > 0;
    document.body.classList.toggle('rh-overlay-open', hasLayers);
    if (NS.fireworks && typeof NS.fireworks.setPausedOverlay === 'function') {
      NS.fireworks.setPausedOverlay(hasLayers);
    }
  }

  function pushLayer(kind, el, onCleanup, meta) {
    var host = hostEl();
    if (!host) return null;
    var level = Math.min(3, layerStack.length + 1);
    el.setAttribute('data-layer-level', String(level));
    host.appendChild(el);
    layerStack.push({ kind: kind, el: el, onCleanup: onCleanup || null, meta: meta || null });
    syncBodyLock();
    ensureGlobalKeyHandler();
    return el;
  }

  function closeTop() {
    if (!layerStack.length) return false;
    var top = layerStack.pop();
    if (top && typeof top.onCleanup === 'function') {
      try { top.onCleanup(); } catch (_) {}
    }
    if (top && top.el && top.el.parentNode) {
      top.el.parentNode.removeChild(top.el);
    }
    syncBodyLock();
    return true;
  }

  function closeAll() {
    while (layerStack.length) {
      closeTop();
    }
    var host = hostEl();
    if (host) host.innerHTML = '';
    syncBodyLock();
  }

  function ensureGlobalKeyHandler() {
    if (activeKeyHandler) return;
    activeKeyHandler = function (e) {
      if (!layerStack.length) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        closeTop();
      }
    };
    document.addEventListener('keydown', activeKeyHandler);
  }

  /* ========================== CLIPBOARD HELPERS ========================== */
  function fallbackExecCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '0';
    ta.style.top = '0';
    ta.style.width = '2px';
    ta.style.height = '2px';
    ta.style.opacity = '0.01';
    ta.style.fontSize = '16px';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try { ta.setSelectionRange(0, text.length); } catch (_) {}
    var ok = false;
    try { ok = !!document.execCommand && document.execCommand('copy'); } catch (_) { ok = false; }
    ta.remove();
    return ok;
  }

  function copyText(value, label) {
    var text = String(value || '');
    if (!text) {
      toast('Không có ' + (label || 'nội dung') + ' để sao chép.', true);
      return Promise.resolve(false);
    }
    if (fallbackExecCopy(text)) {
      toast('Đã sao chép ' + (label || 'nội dung') + '.');
      return Promise.resolve(true);
    }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text).then(function () {
        toast('Đã sao chép ' + (label || 'nội dung') + '.');
        return true;
      }).catch(function () {
        toast('Thiết bị không cho phép sao chép tự động.', true);
        return false;
      });
    }
    toast('Thiết bị không cho phép sao chép tự động.', true);
    return Promise.resolve(false);
  }

  function copyOrder(id) {
    var s = store();
    var o = s && s.getOrderById(id);
    if (!o) {
      toast('Không tìm thấy đơn hàng để sao chép.', true);
      return Promise.resolve(false);
    }
    return copyText(s.buildCopyText(o), 'thông tin đơn hàng');
  }

  function copyField(id, field, label) {
    var s = store();
    var o = s && s.getOrderById(id);
    if (!o) {
      toast('Không tìm thấy đơn hàng để sao chép.', true);
      return Promise.resolve(false);
    }
    return copyText(o[field] || '', label || field);
  }

  /* ========================== 1. SHARED ORDER DRAWER ========================== */
  var STAGE_CLASS = {
    'Chờ bó': 'is-wait',
    'Chờ giao': 'is-ship',
    'Chờ lấy': 'is-pick',
    'Đã giao': 'is-done'
  };

  function buildDrawerContent(o, context) {
    var s = store();
    var f = fmt();
    var isDeleted = !!o.isDeleted;
    var isTrashCtx = context === 'trash' || isDeleted;
    var role = s.getState().role;
    var imgs = Array.isArray(o.images) && o.images.length
      ? o.images
      : (o.previewUrls || o.imageUrls || []).map(function (u, idx) {
          return {
            thumb: u,
            full: (o.imageUrls && o.imageUrls[idx]) || u,
            caption: 'Hoa mẫu ' + (idx + 1)
          };
        });

    var thumbsHtml = imgs.length
      ? '<div class="rh-drawer-thumbs">' +
          imgs.map(function (img, idx) {
            return (
              '<button type="button" class="rh-drawer-thumb" data-drawer-lb="' + idx + '" aria-label="Xem ảnh ' + (idx + 1) + '">' +
                '<img src="' + attr(img.thumb) + '" alt="' + attr(img.caption || 'Hoa') + '" loading="lazy" decoding="async">' +
              '</button>'
            );
          }).join('') +
        '</div>'
      : '<div class="rh-field-hint">Chưa có ảnh mẫu đính kèm.</div>';

    var accNotes = [];
    var accFinRows = [];
    if (o.card) {
      accFinRows.push('<div class="rh-fin-row"><span>Thiệp × ' + o.cardQty + '</span><strong>' + esc(f.vnd(o.cardFee)) + '</strong></div>');
      accNotes.push(
        '<div class="rh-note-box">' +
          '<div class="rh-note-box-head">' +
            '<span>Nội dung thiệp (×' + o.cardQty + ')</span>' +
            (o.cardText ? '<button type="button" class="rh-copy-mini" data-copy-field="cardText" data-copy-label="nội dung thiệp"><span class="ico ico-sm">' + icon('copy') + '</span><span>Copy</span></button>' : '') +
          '</div>' +
          '<div class="rh-note-box-body">' + (o.cardText ? f.multiline(o.cardText) : 'Không ghi nội dung') + '</div>' +
        '</div>'
      );
    }
    if (o.banner) {
      accFinRows.push('<div class="rh-fin-row"><span>Banner × ' + o.bannerQty + '</span><strong>' + esc(f.vnd(o.bannerQty * 35000)) + '</strong></div>');
      accNotes.push(
        '<div class="rh-note-box">' +
          '<div class="rh-note-box-head"><span>Nội dung banner (×' + o.bannerQty + ')</span></div>' +
          '<div class="rh-note-box-body">' + (o.bannerText ? f.multiline(o.bannerText) : 'Không ghi nội dung') + '</div>' +
        '</div>'
      );
    }
    if (o.charmFee > 0) {
      accFinRows.push('<div class="rh-fin-row"><span>Đính charm</span><strong>' + esc(f.vnd(o.charmFee)) + '</strong></div>');
      accNotes.push(
        '<div class="rh-note-box">' +
          '<div class="rh-note-box-head"><span>Đính charm</span></div>' +
          '<div class="rh-note-box-body">' + (o.charmText ? f.multiline(o.charmText) : 'Có đính charm') + '</div>' +
        '</div>'
      );
    }
    if (o.paperFee > 0) {
      accFinRows.push('<div class="rh-fin-row"><span>Thay giấy gói</span><strong>' + esc(f.vnd(o.paperFee)) + '</strong></div>');
      accNotes.push(
        '<div class="rh-note-box">' +
          '<div class="rh-note-box-head"><span>Thay giấy gói</span></div>' +
          '<div class="rh-note-box-body">' + (o.paperText ? f.multiline(o.paperText) : 'Có thay giấy') + '</div>' +
        '</div>'
      );
    }
    if (o.vat > 0) {
      accFinRows.push('<div class="rh-fin-row"><span>VAT</span><strong>' + esc(f.vnd(o.vat)) + '</strong></div>');
    }

    var settleBanner = '';
    if (o.settlementStatus === 'PENDING') {
      settleBanner = '<div class="rh-alert-strip is-warn"><strong>Đang chờ Admin duyệt tất toán</strong><span>Đơn tạm khóa chỉnh sửa cho tới khi được đối soát.</span></div>';
    } else if (o.settlementStatus === 'REJECTED') {
      settleBanner = '<div class="rh-alert-strip is-danger"><strong>Yêu cầu tất toán bị từ chối</strong>' + (o.settlementReason ? '<span>Lý do: ' + esc(o.settlementReason) + '</span>' : '') + '</div>';
    }

    var trashBanner = isDeleted
      ? '<div class="rh-alert-strip is-danger"><strong>Đơn đã bị xóa mềm</strong><span>Lý do: ' + esc(o.deletedReason || '—') + ' · Bởi: ' + esc(o.deletedBy || '—') + ' (' + esc(f.dateTimeVN(o.deletedAt)) + ')</span></div>'
      : '';

    var fullPaidBlock = o.fullPaid
      ? '<div class="rh-alert-strip is-success">' +
          '<strong>Full Paid · Tự xác nhận</strong>' +
          '<span>Không qua Payment Check · Công nợ 0 ₫</span>' +
          (o.fullPaidBillUrls && o.fullPaidBillUrls.length
            ? '<div class="rh-bill-links">' +
                o.fullPaidBillUrls.map(function (u, i) {
                  return '<button type="button" class="rh-copy-mini" data-bill-lb="full" data-bill-idx="' + i + '"><span class="ico ico-sm">' + icon('receipt') + '</span><span>Xem Bill ' + (i + 1) + '</span></button>';
                }).join('') +
              '</div>'
            : '') +
        '</div>'
      : '';

    var invalidatedBlock = !o.fullPaid && o.fullPaidInvalidatedAt
      ? '<div class="rh-alert-strip is-warn"><strong>Full Paid đã tự gỡ</strong><span>' + esc(o.fullPaidInvalidatedReason || 'Tổng đơn thay đổi sau khi Full Paid') + '</span></div>'
      : '';

    var unverifiedBlock = o.unverifiedBillUrls && o.unverifiedBillUrls.length
      ? '<div class="rh-alert-strip is-warn">' +
          '<strong>Bill chưa xác minh (' + o.unverifiedBillUrls.length + ')</strong>' +
          '<span>Chưa tính xác minh thanh toán · Chờ kế toán/Sale đối soát</span>' +
          '<div class="rh-bill-links">' +
            o.unverifiedBillUrls.map(function (u, i) {
              return '<button type="button" class="rh-copy-mini" data-bill-lb="unverified" data-bill-idx="' + i + '"><span class="ico ico-sm">' + icon('receipt') + '</span><span>Bill ' + (i + 1) + '</span></button>';
            }).join('') +
          '</div>' +
        '</div>'
      : '';

    var walkInNote = '';
    if (o.isWalkIn) {
      walkInNote = o.walkInPaymentMethod === 'TRANSFER'
        ? (o.paymentVerified
          ? '<div class="rh-alert-strip is-success"><span>Chuyển khoản khách vãng lai · Đã xác minh qua Payment Check (ghi nhận doanh thu cửa hàng, không tính KPI cá nhân &amp; hoa hồng).</span></div>'
          : '<div class="rh-alert-strip is-warn"><span>Chuyển khoản khách vãng lai · Đã ghi nhận doanh thu ngày, chưa xác minh bill (đối chiếu tại Công nợ / Payment Check · không tính KPI cá nhân).</span></div>')
        : '<div class="rh-alert-strip"><span>Tiền mặt tại tiệm · Đã ghi nhận doanh thu cửa hàng theo ngày bán (không tính KPI cá nhân &amp; hoa hồng).</span></div>';
    }

    var createdByHtml = o.createdBy && (!o.saleUsername || f.norm(o.createdBy) !== f.norm(o.saleUsername))
      ? '<div class="rh-kv-item"><span class="rh-kv-label">Người tạo đơn</span><span class="rh-kv-val">' + esc(o.createdByName || o.createdBy) + '</span></div>'
      : '';

    var prev = s.prevStatus(o);
    var next = s.nextStatus(o);

    var leftCol =
      '<div class="rh-drawer-col">' +
        '<section class="rh-drawer-zone" data-drawer-zone="flower">' +
          '<div class="rh-zone-head">' +
            '<span>Đơn hoa &amp; Trạng thái</span>' +
            '<span class="rh-chip num">' + icon('camera', 'ico-sm') + '<span>' + imgs.length + '</span></span>' +
          '</div>' +
          '<div class="rh-ov-sub">' +
            '<span class="rh-stage ' + (STAGE_CLASS[o.status] || 'is-wait') + '"><span class="rh-stage-mark" aria-hidden="true"></span><span>' + esc(o.status) + '</span></span>' +
            (o.bouquetSummary ? '<span class="rh-chip">' + esc(o.bouquetSummary) + '</span>' : '') +
            (o.attention === 'near' ? '<span class="rh-chip rh-chip-warn">Sắp đến giờ</span>' : '') +
            (o.attention === 'late' ? '<span class="rh-chip rh-chip-danger">Trễ giờ</span>' : '') +
            (o.isWalkIn ? '<span class="rh-chip rh-chip-walkin">Khách vãng lai</span>' : '') +
            (o.locked ? '<span class="rh-chip rh-chip-lock">' + icon('lock', 'ico-sm') + '<span>Đã khóa</span></span>' : '') +
          '</div>' +
          thumbsHtml +
          '<div class="rh-drawer-flower-copy">' + f.multiline(o.flower || '—') + '</div>' +
        '</section>' +

        '<section class="rh-drawer-zone" data-drawer-zone="notes">' +
          '<div class="rh-zone-head"><span>Nội dung &amp; Lưu ý</span></div>' +
          (o.note
            ? '<div class="rh-note-box">' +
                '<div class="rh-note-box-head">' +
                  '<span>Lưu ý đơn hàng</span>' +
                  '<button type="button" class="rh-copy-mini" data-copy-field="note" data-copy-label="lưu ý đơn hàng"><span class="ico ico-sm">' + icon('copy') + '</span><span>Copy</span></button>' +
                '</div>' +
                '<div class="rh-note-box-body">' + f.multiline(o.note) + '</div>' +
              '</div>'
            : '') +
          (o.tagNoteFree
            ? '<div class="rh-note-box is-tag">' +
                '<div class="rh-note-box-head">' +
                  '<span>Tag note free</span>' +
                  '<button type="button" class="rh-copy-mini" data-copy-field="tagNoteFree" data-copy-label="Tag note free"><span class="ico ico-sm">' + icon('copy') + '</span><span>Copy</span></button>' +
                '</div>' +
                '<div class="rh-note-box-body">' + f.multiline(o.tagNoteFree) + '</div>' +
              '</div>'
            : '') +
          (!o.note && !o.tagNoteFree ? '<div class="rh-field-hint">Không có lưu ý hay tag note kèm theo.</div>' : '') +
        '</section>' +
      '</div>';

    var rightCol =
      '<div class="rh-drawer-col">' +
        '<section class="rh-drawer-zone" data-drawer-zone="delivery">' +
          '<div class="rh-zone-head"><span>Giao nhận</span></div>' +
          '<div class="rh-kv-grid">' +
            '<div class="rh-kv-item"><span class="rh-kv-label">Thời gian nhận</span><span class="rh-kv-val num">' + esc(f.dateVN(o.date)) + ' · ' + esc(o.time || '—') + '</span></div>' +
            '<div class="rh-kv-item"><span class="rh-kv-label">Hình thức giao</span><span class="rh-kv-val">' + icons().shipping(o.shipping, 'ico-sm') + ' ' + esc(o.shipping || '—') + '</span></div>' +
            '<div class="rh-kv-item is-span2">' +
              '<div class="rh-note-box">' +
                '<div class="rh-note-box-head">' +
                  '<span>Địa chỉ giao hàng</span>' +
                  (o.address ? '<button type="button" class="rh-copy-mini" data-copy-field="address" data-copy-label="địa chỉ giao hàng"><span class="ico ico-sm">' + icon('copy') + '</span><span>Copy</span></button>' : '') +
                '</div>' +
                '<div class="rh-note-box-body">' + (o.address ? f.multiline(o.address) : 'Nhận tại cửa hàng') + '</div>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</section>' +

        '<section class="rh-drawer-zone" data-drawer-zone="customer">' +
          '<div class="rh-zone-head"><span>Khách hàng &amp; Phụ trách</span></div>' +
          '<div class="rh-kv-grid">' +
            '<div class="rh-kv-item"><span class="rh-kv-label">Khách hàng</span><span class="rh-kv-val">' + esc(o.customer || '—') + '</span></div>' +
            '<div class="rh-kv-item">' +
              '<span class="rh-kv-label">' +
                '<span>Số điện thoại</span>' +
                (o.phone ? '<button type="button" class="rh-copy-mini" data-copy-field="phone" data-copy-label="SĐT"><span class="ico ico-sm">' + icon('copy') + '</span><span>Copy</span></button>' : '') +
              '</span>' +
              '<span class="rh-kv-val num">' + esc(o.phone || '—') + '</span>' +
            '</div>' +
            '<div class="rh-kv-item"><span class="rh-kv-label">Nguồn đơn</span><span class="rh-kv-val">' + esc(o.orderSource || 'Chưa ghi nhận') + '</span></div>' +
            '<div class="rh-kv-item"><span class="rh-kv-label">Nhân viên phụ trách</span><span class="rh-kv-val">' + esc(o.sale || '—') + '</span></div>' +
            createdByHtml +
          '</div>' +
        '</section>' +

        (accNotes.length
          ? '<section class="rh-drawer-zone">' +
              '<div class="rh-zone-head"><span>Phụ kiện kèm theo</span></div>' +
              accNotes.join('') +
            '</section>'
          : '') +

        '<section class="rh-drawer-zone" data-drawer-zone="payment">' +
          '<div class="rh-zone-head">' +
            '<span>Tài chính &amp; Thanh toán</span>' +
            '<span class="rh-chip ' + (o.debt ? 'rh-chip-danger' : 'rh-chip-success') + ' num">' + (o.debt ? 'Còn nợ ' + esc(f.vnd(o.debt)) : 'Công nợ 0 ₫') + '</span>' +
          '</div>' +
          '<div class="rh-fin-list">' +
            '<div class="rh-fin-row"><span>Giá hoa</span><strong>' + esc(f.vnd(o.flowerTotal)) + '</strong></div>' +
            accFinRows.join('') +
            '<div class="rh-fin-row"><span>Phí ship</span><strong>' + (o.shipFeePending ? '<span class="rh-chip rh-chip-danger">Chưa nhập</span>' : esc(f.vnd(o.shipFee))) + '</strong></div>' +
            '<div class="rh-fin-row"><span>' + esc(s.paymentLabel(o)) + '</span><strong>' + esc(f.vnd(o.paid)) + '</strong></div>' +
          '</div>' +
          '<div class="rh-fin-total">' +
            '<span>Tổng đơn: ' + esc(f.vnd(o.totalDue)) + '</span>' +
            '<span class="' + (o.debt ? 'is-debt' : 'is-paid') + ' num">Nợ ' + esc(f.vnd(o.debt)) + '</span>' +
          '</div>' +
          fullPaidBlock +
          invalidatedBlock +
          unverifiedBlock +
          walkInNote +
        '</section>' +
      '</div>';

    var primaryKey = 'copy';
    if (isTrashCtx) {
      if (role === 'ADMIN' && isDeleted) primaryKey = 'restore';
    } else if (o.canOperate && next) {
      primaryKey = 'next';
    } else if (o.canSubmitSettlement) {
      primaryKey = 'settle';
    } else if (o.canEdit) {
      primaryKey = 'edit';
    }

    var footUtils =
      '<div class="rh-drawer-foot-utils">' +
        '<button type="button" class="rh-btn ' + (primaryKey === 'copy' ? 'rh-btn-primary' : 'rh-btn-secondary') + '" data-drawer-action="copy" aria-label="Copy thông tin đơn hàng"><span class="ico ico-sm">' + icon('copy') + '</span><span>Copy đơn</span></button>' +
        '<button type="button" class="rh-btn rh-btn-secondary" data-drawer-action="invoice" aria-label="In hóa đơn + QR"><span class="ico ico-sm">' + icon('printer') + '</span><span>In QR</span></button>' +
        (!isTrashCtx && o.canShip && s.isShop(o.shipping)
          ? '<button type="button" class="rh-btn rh-btn-secondary" data-drawer-action="ship" aria-label="' + (o.shipConfirmed ? 'Cập nhật phí ship' : 'Nhập phí ship') + '"><span>Phí ship</span></button>'
          : '') +
        (!isTrashCtx && o.canOperate && prev
          ? '<button type="button" class="rh-btn rh-btn-secondary" data-drawer-status="' + attr(prev) + '" aria-label="Lùi về ' + attr(prev) + '"><span class="ico ico-sm">' + icon('arrowLeft') + '</span><span>' + esc(prev) + '</span></button>'
          : '') +
      '</div>';

    var primaryBtns = [];
    if (isTrashCtx) {
      if (role === 'ADMIN' && isDeleted) {
        primaryBtns.push('<button type="button" class="rh-btn rh-btn-primary" data-drawer-action="restore"><span class="ico ico-sm">' + icon('restore') + '</span><span>Khôi phục đơn</span></button>');
      }
    } else {
      if (o.canEdit) {
        primaryBtns.push('<button type="button" class="rh-btn ' + (primaryKey === 'edit' ? 'rh-btn-primary' : 'rh-btn-secondary') + '" data-drawer-action="edit"><span class="ico ico-sm">' + icon('edit') + '</span><span>Sửa đơn</span></button>');
      }
      if (o.canOperate && next) {
        primaryBtns.push('<button type="button" class="rh-btn rh-btn-primary" data-drawer-status="' + attr(next) + '"><span>' + esc(next) + '</span><span class="ico ico-sm">' + icon('arrowRight') + '</span></button>');
      }
      if (o.canSubmitSettlement) {
        primaryBtns.push('<button type="button" class="rh-btn ' + (primaryKey === 'settle' ? 'rh-btn-primary' : 'rh-btn-secondary') + '" data-drawer-action="settle">Gửi yêu cầu tất toán</button>');
      }
    }
    var footPrimary = primaryBtns.length
      ? '<div class="rh-drawer-foot-primary">' + primaryBtns.join('') + '</div>'
      : '';

    var dangerZone = (!isTrashCtx && o.canDelete)
      ? '<div class="rh-drawer-danger-zone">' +
          '<div class="rh-drawer-danger-copy">' +
            '<strong>Xóa đơn hàng</strong>' +
            '<span>Chuyển đơn vào Thùng rác, dữ liệu vẫn được lưu để khôi phục</span>' +
          '</div>' +
          '<button type="button" class="rh-btn rh-btn-danger-ghost" data-drawer-action="delete"><span class="ico ico-sm">' + icon('trash') + '</span><span>Xóa đơn hàng</span></button>' +
        '</div>'
      : '';

    return {
      header:
        '<div class="rh-ov-head">' +
          '<div class="rh-ov-title-wrap">' +
            '<h2 class="rh-ov-title">' + esc(o.customer || 'Khách vãng lai') + '</h2>' +
            '<div class="rh-ov-sub">' +
              '<span class="num">' + esc(o.id) + '</span>' +
              '<span class="num">' + esc(f.dateVN(o.date)) + ' · ' + esc(o.time || '—') + '</span>' +
              (o.orderSource ? '<span class="rh-chip">' + esc(o.orderSource) + '</span>' : '') +
              (isDeleted ? '<span class="rh-chip rh-chip-danger">Trong Thùng rác</span>' : '') +
            '</div>' +
          '</div>' +
          '<div class="rh-ov-head-actions">' +
            '<button type="button" class="rh-icon-btn" data-ov-close aria-label="Đóng chi tiết">' +
              '<span class="ico ico-sm">' + icon('close') + '</span>' +
            '</button>' +
          '</div>' +
        '</div>',
      jumpBar:
        '<nav class="rh-drawer-jumpbar" aria-label="Nhảy nhanh tới phần đơn">' +
          '<button type="button" class="rh-jump-pill is-active" data-jump-target="flower">Hoa</button>' +
          '<button type="button" class="rh-jump-pill" data-jump-target="notes">Nội dung</button>' +
          '<button type="button" class="rh-jump-pill" data-jump-target="delivery">Giao nhận</button>' +
          '<button type="button" class="rh-jump-pill" data-jump-target="customer">Khách</button>' +
          '<button type="button" class="rh-jump-pill" data-jump-target="payment">Tiền</button>' +
        '</nav>',
      body: trashBanner + settleBanner + '<div class="rh-drawer-grid">' + leftCol + rightCol + '</div>' + dangerZone,
      footer: '<div class="rh-ov-foot is-drawer-foot">' + footUtils + footPrimary + '</div>',
      imgs: imgs
    };
  }

  function openDrawer(id, context) {
    var s = store();
    var o = s && s.getOrderById(id);
    if (!o) {
      toast('Không tìm thấy thông tin đơn hàng.', true);
      return;
    }

    // Replace an existing order drawer in place rather than stacking duplicate drawers
    if (layerStack.length && layerStack[layerStack.length - 1].kind === 'drawer') {
      closeTop();
    }

    var layer = document.createElement('div');
    layer.className = 'rh-ov-layer is-sheet';
    var cleanupScrollSpy = null;

    function paintDrawer(order) {
      if (cleanupScrollSpy) {
        cleanupScrollSpy();
        cleanupScrollSpy = null;
      }
      var parts = buildDrawerContent(order, context || 'orders');
      layer.innerHTML =
        '<aside class="rh-drawer-sheet" role="dialog" aria-modal="true" aria-label="Chi tiết đơn hàng" data-drawer-order-id="' + attr(order.id) + '">' +
          parts.header +
          parts.jumpBar +
          '<div class="rh-ov-body" id="rhDrawerBody">' + parts.body + '</div>' +
          parts.footer +
        '</aside>';

      layer.querySelectorAll('[data-ov-close]').forEach(function (btn) {
        btn.addEventListener('click', closeTop);
      });

      var bodyEl = layer.querySelector('#rhDrawerBody');
      var jumpPills = Array.prototype.slice.call(layer.querySelectorAll('[data-jump-target]'));
      var zones = Array.prototype.slice.call(layer.querySelectorAll('[data-drawer-zone]'));

      function setActivePill(zoneKey) {
        jumpPills.forEach(function (p) {
          p.classList.toggle('is-active', p.getAttribute('data-jump-target') === zoneKey);
        });
      }

      jumpPills.forEach(function (pill) {
        pill.addEventListener('click', function () {
          var zoneKey = pill.getAttribute('data-jump-target');
          setActivePill(zoneKey);
          var target = layer.querySelector('[data-drawer-zone="' + zoneKey + '"]');
          if (target && bodyEl) {
            var top = target.getBoundingClientRect().top - bodyEl.getBoundingClientRect().top + bodyEl.scrollTop - 8;
            bodyEl.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
          } else if (target) {
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        });
      });

      if (bodyEl && zones.length) {
        var spyRaf = 0;
        var updateSpy = function () {
          spyRaf = 0;
          var bodyRect = bodyEl.getBoundingClientRect();
          var activeKey = zones[0].getAttribute('data-drawer-zone');
          if (bodyEl.scrollTop + bodyEl.clientHeight >= bodyEl.scrollHeight - 8) {
            activeKey = zones[zones.length - 1].getAttribute('data-drawer-zone');
          } else {
            for (var zi = 0; zi < zones.length; zi++) {
              if (zones[zi].getBoundingClientRect().top - bodyRect.top <= 48) {
                activeKey = zones[zi].getAttribute('data-drawer-zone');
              }
            }
          }
          setActivePill(activeKey);
        };
        var onDrawerScroll = function () {
          if (!spyRaf) spyRaf = window.requestAnimationFrame(updateSpy);
        };
        bodyEl.addEventListener('scroll', onDrawerScroll, { passive: true });
        cleanupScrollSpy = function () {
          bodyEl.removeEventListener('scroll', onDrawerScroll);
          if (spyRaf) {
            window.cancelAnimationFrame(spyRaf);
            spyRaf = 0;
          }
        };
      }

      layer.querySelectorAll('[data-drawer-lb]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          openLightbox(parts.imgs, Number(btn.getAttribute('data-drawer-lb') || 0));
        });
      });

      layer.querySelectorAll('[data-bill-lb]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var kind = btn.getAttribute('data-bill-lb');
          var idx = Number(btn.getAttribute('data-bill-idx') || 0);
          var urls = kind === 'full' ? (order.fullPaidBillUrls || []) : (order.unverifiedBillUrls || []);
          var billImgs = urls.map(function (u, i) {
            return { thumb: u, full: u, caption: 'Bill thanh toán ' + (i + 1) };
          });
          openLightbox(billImgs, idx);
        });
      });

      layer.querySelectorAll('[data-copy-field]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          copyField(order.id, btn.getAttribute('data-copy-field'), btn.getAttribute('data-copy-label'));
        });
      });

      layer.querySelectorAll('[data-drawer-status]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var target = btn.getAttribute('data-drawer-status');
          var res = s.changeStatus(order.id, target);
          if (res.ok) {
            toast('Đã chuyển sang "' + res.status + '".');
            paintDrawer(res.order);
          } else {
            toast(res.message, true);
          }
        });
      });

      layer.querySelectorAll('[data-drawer-action]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var act = btn.getAttribute('data-drawer-action');
          if (act === 'copy') copyOrder(order.id);
          else if (act === 'invoice') openInvoice(order.id);
          else if (act === 'edit') openOrderForm(order.id);
          else if (act === 'ship') openShipFee(order.id);
          else if (act === 'settle') openSettlement(order.id);
          else if (act === 'delete') openDeleteDialog(order.id);
          else if (act === 'restore') openRestoreDialog(order.id);
        });
      });
    }

    layer.addEventListener('click', function (e) {
      if (e.target === layer) closeTop();
    });

    paintDrawer(o);
    pushLayer('drawer', layer, function () {
      if (cleanupScrollSpy) {
        cleanupScrollSpy();
        cleanupScrollSpy = null;
      }
    }, { orderId: o.id, context: context || 'orders' });
  }

  /* ========================== 2. LIGHTBOX ========================== */
  function openLightbox(images, index) {
    var list = (Array.isArray(images) ? images : []).map(function (item, idx) {
      if (typeof item === 'string') return { thumb: item, full: item, caption: 'Ảnh ' + (idx + 1) };
      return {
        thumb: item.thumb || item.full || item.url || '',
        full: item.full || item.thumb || item.url || '',
        caption: item.caption || ('Ảnh ' + (idx + 1))
      };
    }).filter(function (x) { return !!x.full; });

    if (!list.length) return;
    var curIdx = Math.max(0, Math.min(list.length - 1, Number(index) || 0));
    var zoomed = false;

    var layer = document.createElement('div');
    layer.className = 'rh-ov-layer is-lightbox';

    function renderLb() {
      var item = list[curIdx];
      layer.innerHTML =
        '<div class="rh-lightbox-frame" role="dialog" aria-modal="true" aria-label="Xem ảnh phóng to">' +
          '<div class="rh-lightbox-bar">' +
            '<div><strong class="num">' + (curIdx + 1) + ' / ' + list.length + '</strong> · <span>' + esc(item.caption) + '</span></div>' +
            '<div class="rh-ov-head-actions">' +
              '<button type="button" class="rh-btn rh-btn-sm rh-btn-secondary" id="lbZoomBtn">' +
                '<span class="ico ico-sm">' + icon(zoomed ? 'zoomOut' : 'zoomIn') + '</span><span>' + (zoomed ? 'Thu nhỏ' : 'Phóng to') + '</span>' +
              '</button>' +
              '<button type="button" class="rh-icon-btn" data-lb-close aria-label="Đóng ảnh"><span class="ico ico-sm">' + icon('close') + '</span></button>' +
            '</div>' +
          '</div>' +
          '<div class="rh-lightbox-stage">' +
            '<img id="lbImg" class="' + (zoomed ? 'is-zoomed' : '') + '" src="' + attr(item.full) + '" alt="' + attr(item.caption) + '">' +
          '</div>' +
          (list.length > 1
            ? '<div class="rh-lightbox-nav">' +
                '<button type="button" class="rh-btn rh-btn-secondary" id="lbPrevBtn"><span class="ico ico-sm">' + icon('chevronLeft') + '</span><span>Ảnh trước</span></button>' +
                '<button type="button" class="rh-btn rh-btn-secondary" id="lbNextBtn"><span>Ảnh sau</span><span class="ico ico-sm">' + icon('chevronRight') + '</span></button>' +
              '</div>'
            : '') +
        '</div>';

      var closeBtn = layer.querySelector('[data-lb-close]');
      if (closeBtn) closeBtn.addEventListener('click', closeTop);

      var zoomBtn = layer.querySelector('#lbZoomBtn');
      var imgEl = layer.querySelector('#lbImg');
      function toggleZoom() {
        zoomed = !zoomed;
        if (imgEl) imgEl.classList.toggle('is-zoomed', zoomed);
        if (zoomBtn) {
          zoomBtn.innerHTML = '<span class="ico ico-sm">' + icon(zoomed ? 'zoomOut' : 'zoomIn') + '</span><span>' + (zoomed ? 'Thu nhỏ' : 'Phóng to') + '</span>';
        }
      }
      if (zoomBtn) zoomBtn.addEventListener('click', toggleZoom);
      if (imgEl) imgEl.addEventListener('click', toggleZoom);

      var prevBtn = layer.querySelector('#lbPrevBtn');
      var nextBtn = layer.querySelector('#lbNextBtn');
      if (prevBtn) prevBtn.addEventListener('click', function () { zoomed = false; curIdx = (curIdx - 1 + list.length) % list.length; renderLb(); });
      if (nextBtn) nextBtn.addEventListener('click', function () { zoomed = false; curIdx = (curIdx + 1) % list.length; renderLb(); });
    }

    function onArrowKey(e) {
      if (layerStack[layerStack.length - 1]?.el !== layer) return;
      if (e.key === 'ArrowLeft' && list.length > 1) {
        zoomed = false;
        curIdx = (curIdx - 1 + list.length) % list.length;
        renderLb();
      } else if (e.key === 'ArrowRight' && list.length > 1) {
        zoomed = false;
        curIdx = (curIdx + 1) % list.length;
        renderLb();
      }
    }
    document.addEventListener('keydown', onArrowKey);

    layer.addEventListener('click', function (e) {
      if (e.target === layer) closeTop();
    });

    renderLb();
    pushLayer('lightbox', layer, function () {
      document.removeEventListener('keydown', onArrowKey);
    });
  }

  /* ========================== 3. DATE PICKER ========================== */
  function addDaysIso(iso, n) {
    var p = String(iso).split('-').map(Number);
    var d = new Date(p[0], p[1] - 1, p[2]);
    d.setDate(d.getDate() + n);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function openDatePicker(key, mode) {
    var s = store();
    var f = fmt();
    var st = s.getState();
    var filter = (st.filters && st.filters[key]) || {};
    var isSingle = mode === 'single';
    var today = s.todayISO();
    var start = isSingle ? (filter.date || filter.start || today) : (filter.start || filter.date || today);
    var end = isSingle ? start : (filter.end || start);
    var curMonth = start.slice(0, 7) + '-01';
    var awaitingEnd = false;

    var layer = document.createElement('div');
    layer.className = 'rh-ov-layer';

    function renderCal() {
      var p = curMonth.split('-').map(Number);
      var y = p[0];
      var m = p[1] - 1;
      var firstDay = new Date(y, m, 1);
      var lastDate = new Date(y, m + 1, 0).getDate();
      var offset = (firstDay.getDay() + 6) % 7;

      var cells = [];
      for (var i = 0; i < offset; i++) cells.push('<span></span>');
      for (var d = 1; d <= lastDate; d++) {
        var iso = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
        var isSel = iso === start || iso === end;
        var inRange = !isSingle && start && end && iso > start && iso < end;
        var cls = 'rh-cal-day' + (iso === today ? ' is-today' : '') + (isSel ? ' is-selected' : '') + (inRange ? ' is-in-range' : '');
        cells.push('<button type="button" class="' + cls + '" data-cal-iso="' + iso + '">' + d + '</button>');
      }

      layer.innerHTML =
        '<div class="rh-modal-card rh-modal-sm" role="dialog" aria-modal="true" aria-label="Chọn ngày">' +
          '<div class="rh-ov-head">' +
            '<div class="rh-ov-title-wrap">' +
              '<h2 class="rh-ov-title">' + (isSingle ? 'Chọn ngày' : 'Chọn khoảng ngày') + '</h2>' +
              '<div class="rh-ov-sub">' + (isSingle ? 'Chọn ngày xem dữ liệu' : 'Chọn ngày bắt đầu rồi chọn ngày kết thúc') + '</div>' +
            '</div>' +
            '<button type="button" class="rh-icon-btn" data-cal-close aria-label="Đóng"><span class="ico ico-sm">' + icon('close') + '</span></button>' +
          '</div>' +
          '<div class="rh-ov-body">' +
            '<div class="rh-cal-shortcuts">' +
              '<button type="button" class="rh-btn rh-btn-sm rh-btn-secondary" data-cal-short="today">Hôm nay</button>' +
              '<button type="button" class="rh-btn rh-btn-sm rh-btn-secondary" data-cal-short="tomorrow">Ngày mai</button>' +
              (!isSingle ? '<button type="button" class="rh-btn rh-btn-sm rh-btn-secondary" data-cal-short="week">7 ngày</button><button type="button" class="rh-btn rh-btn-sm rh-btn-secondary" data-cal-short="month">Tháng này</button>' : '') +
            '</div>' +
            '<div class="rh-cal-head">' +
              '<button type="button" class="rh-icon-btn" data-cal-move="-1" aria-label="Tháng trước"><span class="ico ico-sm">' + icon('chevronLeft') + '</span></button>' +
              '<strong>Tháng ' + (m + 1) + ' / ' + y + '</strong>' +
              '<button type="button" class="rh-icon-btn" data-cal-move="1" aria-label="Tháng sau"><span class="ico ico-sm">' + icon('chevronRight') + '</span></button>' +
            '</div>' +
            '<div class="rh-cal-grid">' +
              ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(function (dow) {
                return '<div class="rh-cal-dow">' + dow + '</div>';
              }).join('') +
              cells.join('') +
            '</div>' +
            '<div class="rh-cal-summary num">' +
              '<span>' + esc(f.dateVN(start)) + '</span>' +
              (!isSingle ? '<span>' + (end ? esc(f.dateVN(end)) : 'Chọn ngày kết thúc') + '</span>' : '<span>Một ngày</span>') +
            '</div>' +
          '</div>' +
          '<div class="rh-ov-foot">' +
            '<button type="button" class="rh-btn rh-btn-secondary" data-cal-close>Hủy</button>' +
            '<button type="button" class="rh-btn rh-btn-primary" id="calApplyBtn"' + (!start || (!isSingle && !end) ? ' disabled' : '') + '>Áp dụng</button>' +
          '</div>' +
        '</div>';

      layer.querySelectorAll('[data-cal-close]').forEach(function (b) { b.addEventListener('click', closeTop); });
      layer.querySelectorAll('[data-cal-move]').forEach(function (b) {
        b.addEventListener('click', function () {
          var delta = Number(b.getAttribute('data-cal-move'));
          var dObj = new Date(y, m + delta, 1);
          curMonth = dObj.getFullYear() + '-' + String(dObj.getMonth() + 1).padStart(2, '0') + '-01';
          renderCal();
        });
      });
      layer.querySelectorAll('[data-cal-short]').forEach(function (b) {
        b.addEventListener('click', function () {
          var kind = b.getAttribute('data-cal-short');
          if (kind === 'today') { start = today; end = today; }
          else if (kind === 'tomorrow') { var tm = addDaysIso(today, 1); start = tm; end = tm; }
          else if (kind === 'week') { start = today; end = addDaysIso(today, 6); }
          else if (kind === 'month') {
            var now = new Date();
            start = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-01';
            var last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
            end = last.getFullYear() + '-' + String(last.getMonth() + 1).padStart(2, '0') + '-' + String(last.getDate()).padStart(2, '0');
          }
          awaitingEnd = false;
          curMonth = start.slice(0, 7) + '-01';
          renderCal();
        });
      });
      layer.querySelectorAll('[data-cal-iso]').forEach(function (b) {
        b.addEventListener('click', function () {
          var iso = b.getAttribute('data-cal-iso');
          if (isSingle) {
            start = iso;
            end = iso;
          } else if (!awaitingEnd) {
            start = iso;
            end = '';
            awaitingEnd = true;
          } else {
            if (iso < start) { end = start; start = iso; }
            else { end = iso; }
            awaitingEnd = false;
          }
          renderCal();
        });
      });
      var applyBtn = layer.querySelector('#calApplyBtn');
      if (applyBtn) {
        applyBtn.addEventListener('click', function () {
          var finalEnd = isSingle ? start : (end || start);
          var patch = isSingle ? { date: start, start: start, end: start } : { date: start, start: start, end: finalEnd };
          if (key === 'orders') {
            patch.page = 1;
            if (String((st.filters.orders && st.filters.orders.q) || '').trim()) patch.searchWithinRange = true;
          } else if (key === 'payment') {
            patch.allPending = false;
            patch.page = 1;
          } else if (key === 'production' && String((st.filters.production && st.filters.production.q) || '').trim()) {
            patch.searchWithinRange = true;
          }
          s.setFilter(key, patch);
          closeTop();
        });
      }
    }

    layer.addEventListener('click', function (e) {
      if (e.target === layer) closeTop();
    });

    renderCal();
    pushLayer('datepicker', layer);
  }

  /* ========================== 4. CREATE / EDIT ORDER FORM (3-COL) ========================== */
  function readFilesAsDataUrls(fileList) {
    var arr = Array.from(fileList || []).filter(function (f) {
      return f && (!f.type || f.type.indexOf('image/') === 0);
    });
    return Promise.all(arr.map(function (file) {
      return new Promise(function (resolve) {
        var r = new FileReader();
        r.onload = function () {
          resolve({
            thumb: r.result,
            full: r.result,
            caption: file.name || 'Ảnh đính kèm'
          });
        };
        r.onerror = function () { resolve(null); };
        r.readAsDataURL(file);
      });
    })).then(function (list) {
      return list.filter(Boolean);
    });
  }

  function detectPaymentState(o) {
    if (!o) return { type: 'unpaid', deposit: '' };
    if (o.fullPaid) return { type: 'full_order', deposit: '' };
    var raw = String(o.payment || '');
    if (/full|đủ tiền hoa|du tien hoa/i.test(raw)) return { type: 'full', deposit: '' };
    if (/cọc|coc|đã thanh toán\s*[\d.]+|da thanh toan\s*[\d.]+/i.test(raw)) {
      var m = raw.match(/[\d.]+/);
      return { type: 'deposit', deposit: m ? m[0] : '' };
    }
    return { type: 'unpaid', deposit: '' };
  }

  function openOrderForm(id) {
    var s = store();
    var f = fmt();
    var st = s.getState();
    var existing = id ? s.getOrderById(id) : null;
    if (id && !existing) {
      toast('Không tìm thấy đơn hàng để chỉnh sửa.', true);
      return;
    }
    if (existing && !existing.canEdit) {
      toast(existing.locked ? 'Đơn đã khóa tất toán, không thể sửa.' : 'Bạn chỉ được sửa đơn do mình phụ trách.', true);
      return;
    }

    var isEdit = !!existing;
    var isWalkIn = !!(existing && existing.isWalkIn);
    var sampleImages = existing ? (existing.images || []).slice() : [];
    var billImages = existing && existing.fullPaidBillUrls
      ? existing.fullPaidBillUrls.map(function (u, idx) {
          return { thumb: u, full: u, caption: 'Bill ' + (idx + 1) };
        })
      : [];

    var layer = document.createElement('div');
    layer.className = 'rh-ov-layer is-sheet';

    var payMeta = detectPaymentState(existing);
    var salesOpts = st.salesOptions || ['Huỳnh Xuyến', 'Pu', 'Huỳnh Lan', 'C Mụi'];
    var curSale = existing ? existing.sale : (st.role === 'THO_OPS' ? st.user.name : (st.role === 'SALE' ? st.user.name : salesOpts[0]));
    var curShipping = existing ? existing.shipping : s.SHIPPING_OPTIONS[0];
    var hideAddress = /ghé lấy|khách tự book/i.test(curShipping);

    function formatMoneyInput(el) {
      var d = String(el.value || '').replace(/\D/g, '');
      el.value = d ? new Intl.NumberFormat('vi-VN').format(Number(d)) : '';
    }

    function renderThumbGrid(container, list, kind) {
      if (!container) return;
      if (!list.length) {
        container.innerHTML = '<div class="rh-field-hint">' + (kind === 'sample' ? 'Chưa có ảnh mẫu nào.' : 'Chưa có ảnh bill nào.') + '</div>';
        return;
      }
      container.innerHTML =
        '<div class="rh-upload-thumbs">' +
          list.map(function (img, idx) {
            return (
              '<div class="rh-upload-tile">' +
                '<img src="' + attr(img.thumb || img.full) + '" alt="' + attr(img.caption || 'Ảnh') + '" data-form-lb="' + kind + '" data-idx="' + idx + '">' +
                '<button type="button" class="rh-upload-remove" data-form-remove="' + kind + '" data-idx="' + idx + '" aria-label="Xóa ảnh">' +
                  '<span class="ico ico-sm">' + icon('close') + '</span>' +
                '</button>' +
              '</div>'
            );
          }).join('') +
        '</div>';

      container.querySelectorAll('[data-form-lb]').forEach(function (imgEl) {
        imgEl.addEventListener('click', function () {
          openLightbox(list, Number(imgEl.getAttribute('data-idx') || 0));
        });
      });
      container.querySelectorAll('[data-form-remove]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var idx = Number(btn.getAttribute('data-idx') || 0);
          list.splice(idx, 1);
          renderThumbGrid(container, list, kind);
          syncLiveSummary();
        });
      });
    }

    var stdDisabledAttr = isWalkIn ? ' disabled' : '';
    var wiDisabledAttr = isWalkIn ? '' : ' disabled';

    layer.innerHTML =
      '<form class="rh-order-modal" id="rhOrderForm" novalidate role="dialog" aria-modal="true" aria-label="' + (isEdit ? 'Chỉnh sửa đơn hàng' : 'Tạo đơn hàng mới') + '">' +
        '<div class="rh-ov-head">' +
          '<div class="rh-ov-title-wrap">' +
            '<h2 class="rh-ov-title">' + (isEdit ? (isWalkIn ? 'Chỉnh sửa đơn Khách vãng lai' : 'Chỉnh sửa đơn hàng') : 'Tạo đơn hàng mới') + '</h2>' +
            '<div class="rh-ov-sub" id="orderFormSub">' +
              (isEdit ? '<span class="num">' + esc(existing.id) + '</span><span>' + esc(existing.customer) + '</span>' : '<span>Nhập đầy đủ thông tin đơn hoa, nguồn đơn và thanh toán</span>') +
            '</div>' +
          '</div>' +
          '<button type="button" class="rh-icon-btn" data-form-close aria-label="Đóng biểu mẫu"><span class="ico ico-sm">' + icon('close') + '</span></button>' +
        '</div>' +

        '<div class="rh-ov-body">' +
          (!isEdit
            ? '<div class="rh-mode-toggle" role="radiogroup" aria-label="Loại đơn hàng">' +
                '<label class="rh-mode-opt"><input type="radio" name="orderMode" value="STANDARD"' + (!isWalkIn ? ' checked' : '') + '><span>Đơn thường</span></label>' +
                '<label class="rh-mode-opt"><input type="radio" name="orderMode" value="WALK_IN"' + (isWalkIn ? ' checked' : '') + '><span>Khách vãng lai</span></label>' +
              '</div>'
            : '') +

          '<div id="orderFormFeedback" class="rh-alert-strip is-danger hidden" role="alert"></div>' +

          /* Walk-in mode */
          '<div id="walkInPanel" class="' + (isWalkIn ? '' : 'hidden') + '">' +
            '<div class="rh-walkin-grid">' +
              '<section class="rh-form-section">' +
                '<div class="rh-form-section-head"><span>Ghi nhận nhanh · Khách vãng lai</span></div>' +
                '<div class="rh-field-grid">' +
                  '<div class="rh-field"><label for="wiDate">Ngày bán *</label><input id="wiDate" name="walkInDate" class="rh-input" type="date" value="' + attr(existing ? existing.date : s.todayISO()) + '" required' + wiDisabledAttr + '></div>' +
                  '<div class="rh-field"><label for="wiAmt">Số tiền (VNĐ) *</label><input id="wiAmt" name="walkInAmount" class="rh-input num" inputmode="numeric" placeholder="VD: 350.000" value="' + attr(existing && existing.flowerTotal ? f.num(existing.flowerTotal) : '') + '" required' + wiDisabledAttr + '></div>' +
                  '<div class="rh-field is-span2">' +
                    '<label>Hình thức thanh toán *</label>' +
                    '<div class="rh-radio-row">' +
                      '<label class="rh-radio-card"><input type="radio" name="walkInPay" value="CASH"' + (!existing || existing.walkInPaymentMethod !== 'TRANSFER' ? ' checked' : '') + wiDisabledAttr + '><span>Tiền mặt (CASH)</span></label>' +
                      '<label class="rh-radio-card"><input type="radio" name="walkInPay" value="TRANSFER"' + (existing && existing.walkInPaymentMethod === 'TRANSFER' ? ' checked' : '') + wiDisabledAttr + '><span>Chuyển khoản (TRANSFER)</span></label>' +
                    '</div>' +
                  '</div>' +
                  '<div class="rh-field is-span2"><label for="wiFlower">Mô tả hoa (không bắt buộc)</label><textarea id="wiFlower" name="walkInFlower" class="rh-textarea" placeholder="VD: Bó hồng đỏ 12 bông tại tiệm"' + wiDisabledAttr + '>' + esc(existing ? existing.flower : '') + '</textarea></div>' +
                '</div>' +
              '</section>' +
              '<section class="rh-form-section">' +
                '<div class="rh-form-section-head"><span>Quy tắc ghi nhận mặc định</span></div>' +
                '<div class="rh-alert-strip">' +
                  '<strong>Phụ trách mặc định: C Mụi</strong>' +
                  '<span>Nguồn đơn: Khách ghé tiệm · Hình thức: Ghé lấy · Trạng thái: Đã giao.</span>' +
                  '<span>Người tạo: ' + esc(st.user.name) + ' · Doanh thu tính vào cửa hàng, không tính KPI cá nhân.</span>' +
                '</div>' +
              '</section>' +
            '</div>' +
          '</div>' +

          /* Standard 3-column mode */
          '<div id="standardPanel" class="' + (isWalkIn ? 'hidden' : '') + '">' +
            '<div class="rh-order-3col">' +
              /* Column 1: Customer & Delivery */
              '<div class="rh-form-col">' +
                '<section class="rh-form-section">' +
                  '<div class="rh-form-section-head"><span>01 · Khách hàng</span></div>' +
                  '<div class="rh-field-grid">' +
                    '<div class="rh-field is-span2"><label for="fCustomer">Tên khách hàng *</label><input id="fCustomer" name="customer" class="rh-input" type="text" value="' + attr(existing ? existing.customer : '') + '" required' + stdDisabledAttr + '></div>' +
                    '<div class="rh-field"><label for="fPhone">Số điện thoại</label><input id="fPhone" name="phone" class="rh-input num" type="tel" value="' + attr(existing ? existing.phone : '') + '"' + stdDisabledAttr + '></div>' +
                    '<div class="rh-field"><label for="fSource">Nguồn đơn' + (isEdit ? '' : ' *') + '</label><select id="fSource" name="orderSource" class="rh-select"' + (isEdit ? '' : ' required') + stdDisabledAttr + '><option value="">Chọn nguồn đơn</option>' + s.ORDER_SOURCES.map(function (src) { return '<option value="' + attr(src) + '"' + (existing && existing.orderSource === src ? ' selected' : '') + '>' + esc(src) + '</option>'; }).join('') + '</select></div>' +
                    (st.role !== 'SALE'
                      ? '<div class="rh-field is-span2"><label for="fSale">Sale phụ trách *</label><select id="fSale" name="sale" class="rh-select" required' + stdDisabledAttr + '>' + salesOpts.map(function (x) { return '<option value="' + attr(x) + '"' + (f.norm(x) === f.norm(curSale) ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select></div>'
                      : '<div class="rh-field is-span2"><label>Sale phụ trách</label><input class="rh-input" value="' + attr(st.user.name) + '" readonly disabled></div>') +
                  '</div>' +
                '</section>' +

                '<section class="rh-form-section">' +
                  '<div class="rh-form-section-head"><span>03 · Giao nhận</span></div>' +
                  '<div class="rh-field-grid">' +
                    '<div class="rh-field"><label for="fDate">Ngày nhận *</label><input id="fDate" name="date" class="rh-input" type="date" value="' + attr(existing ? existing.date : s.todayISO()) + '" required' + stdDisabledAttr + '></div>' +
                    '<div class="rh-field"><label for="fTime">Giờ nhận *</label><input id="fTime" name="time" class="rh-input" type="time" value="' + attr(existing ? existing.time : '09:30') + '" required' + stdDisabledAttr + '></div>' +
                    '<div class="rh-field is-span2"><label for="fShipping">Vận chuyển *</label><select id="fShipping" name="shipping" class="rh-select" required' + stdDisabledAttr + '>' + s.SHIPPING_OPTIONS.map(function (opt) { return '<option value="' + attr(opt) + '"' + (curShipping === opt ? ' selected' : '') + '>' + esc(opt) + '</option>'; }).join('') + '</select></div>' +
                    '<div class="rh-field is-span2' + (hideAddress ? ' hidden' : '') + '" id="fAddressWrap"><label for="fAddress">Địa chỉ giao hàng</label><textarea id="fAddress" name="address" class="rh-textarea" placeholder="Số nhà, đường, phường, quận"' + (hideAddress || isWalkIn ? ' disabled' : '') + '>' + esc(existing ? existing.address : '') + '</textarea></div>' +
                  '</div>' +
                '</section>' +
              '</div>' +

              /* Column 2: Flower & Sample Photos */
              '<div class="rh-form-col">' +
                '<section class="rh-form-section">' +
                  '<div class="rh-form-section-head"><span>02 · Đơn hoa &amp; Ảnh mẫu</span></div>' +
                  '<div class="rh-field-grid">' +
                    '<div class="rh-field is-span2"><label for="fBouquet">Tóm tắt số bó (tùy chọn)</label><input id="fBouquet" name="bouquetSummary" class="rh-input" placeholder="VD: 2 bó / 1 giỏ / 1 chậu" value="' + attr(existing ? existing.bouquetSummary : '') + '"' + stdDisabledAttr + '></div>' +
                    '<div class="rh-field is-span2"><label for="fFlower">Mẫu hoa đặt *</label><textarea id="fFlower" name="flower" class="rh-textarea" required placeholder="Mô tả chi tiết loại hoa, tone màu, kiểu dáng"' + stdDisabledAttr + '>' + esc(existing ? existing.flower : '') + '</textarea></div>' +
                    '<div class="rh-field is-span2"><label for="fNote">Lưu ý đơn hàng</label><textarea id="fNote" name="note" class="rh-textarea" placeholder="Lưu ý từ khách hoặc hướng dẫn thợ"' + stdDisabledAttr + '>' + esc(existing ? existing.note : '') + '</textarea></div>' +
                    '<div class="rh-field is-span2"><label for="fTagNote">Tag note free</label><textarea id="fTagNote" name="tagNoteFree" class="rh-textarea" placeholder="Nội dung ghi tag miễn phí"' + stdDisabledAttr + '>' + esc(existing ? existing.tagNoteFree : '') + '</textarea></div>' +
                    '<div class="rh-field is-span2">' +
                      '<label for="fImageFiles">Ảnh mẫu hoa</label>' +
                      '<div class="rh-upload-zone">' +
                        '<input id="fImageFiles" type="file" accept="image/*" multiple' + stdDisabledAttr + '>' +
                        '<span class="rh-field-hint">Chọn nhiều ảnh hoặc dán Ctrl/Cmd + V trực tiếp từ clipboard.</span>' +
                        '<div id="sampleImagesHost"></div>' +
                      '</div>' +
                    '</div>' +
                  '</div>' +
                '</section>' +
              '</div>' +

              /* Column 3: Accessories & Payment */
              '<div class="rh-form-col">' +
                '<section class="rh-form-section">' +
                  '<div class="rh-form-section-head"><span>04 · Phụ kiện</span></div>' +
                  '<div class="rh-acc-list">' +
                    '<div class="rh-acc-item" data-acc-box="card">' +
                      '<div class="rh-acc-head"><label class="rh-acc-check"><input type="checkbox" name="card"' + (existing && existing.card ? ' checked' : '') + stdDisabledAttr + '><span>Thiệp</span></label><span class="rh-acc-meta">10.000 ₫ / thiệp</span></div>' +
                      '<div class="rh-acc-fields' + (existing && existing.card ? '' : ' hidden') + '" data-acc-body="card">' +
                        '<input name="cardQty" type="number" min="1" max="99" class="rh-input num" value="' + (existing && existing.cardQty ? existing.cardQty : 1) + '"' + stdDisabledAttr + '>' +
                        '<input name="cardText" class="rh-input" placeholder="Nội dung thiệp" value="' + attr(existing ? existing.cardText : '') + '"' + stdDisabledAttr + '>' +
                      '</div>' +
                    '</div>' +

                    '<div class="rh-acc-item" data-acc-box="banner">' +
                      '<div class="rh-acc-head"><label class="rh-acc-check"><input type="checkbox" name="banner"' + (existing && existing.banner ? ' checked' : '') + stdDisabledAttr + '><span>Banner</span></label><span class="rh-acc-meta">35.000 ₫ / banner</span></div>' +
                      '<div class="rh-acc-fields' + (existing && existing.banner ? '' : ' hidden') + '" data-acc-body="banner">' +
                        '<input name="bannerQty" type="number" min="1" max="99" class="rh-input num" value="' + (existing && existing.bannerQty ? existing.bannerQty : 1) + '"' + stdDisabledAttr + '>' +
                        '<input name="bannerText" class="rh-input" placeholder="Nội dung banner" value="' + attr(existing ? existing.bannerText : '') + '"' + stdDisabledAttr + '>' +
                      '</div>' +
                    '</div>' +

                    '<div class="rh-acc-item' + (hideAddress ? ' hidden' : '') + '" data-acc-box="ship" id="formShipAccBox">' +
                      '<div class="rh-acc-head"><label class="rh-acc-check"><input type="checkbox" name="shipConfirmed"' + (existing && existing.shipConfirmed ? ' checked' : '') + stdDisabledAttr + '><span>Phí ship (Shop book)</span></label><span class="rh-acc-meta">Nhập thực tế</span></div>' +
                      '<div class="' + (existing && existing.shipConfirmed ? '' : 'hidden') + '" data-acc-body="ship">' +
                        '<input name="shipFee" class="rh-input num" inputmode="numeric" placeholder="VD: 45.000" value="' + attr(existing && existing.shipConfirmed ? f.num(existing.shipFee) : '') + '"' + stdDisabledAttr + '>' +
                      '</div>' +
                    '</div>' +

                    '<div class="rh-acc-item" data-acc-box="paper">' +
                      '<div class="rh-acc-head"><label class="rh-acc-check"><input type="checkbox" name="hasPaper"' + (existing && existing.paperFee > 0 ? ' checked' : '') + stdDisabledAttr + '><span>Thay giấy gói</span></label><span class="rh-acc-meta">Tùy chỉnh</span></div>' +
                      '<div class="rh-acc-fields' + (existing && existing.paperFee > 0 ? '' : ' hidden') + '" data-acc-body="paper">' +
                        '<input name="paperFee" class="rh-input num" inputmode="numeric" placeholder="Phí" value="' + attr(existing && existing.paperFee ? f.num(existing.paperFee) : '') + '"' + stdDisabledAttr + '>' +
                        '<input name="paperText" class="rh-input" placeholder="Mô tả thay giấy" value="' + attr(existing ? existing.paperText : '') + '"' + stdDisabledAttr + '>' +
                      '</div>' +
                    '</div>' +

                    '<div class="rh-acc-item" data-acc-box="charm">' +
                      '<div class="rh-acc-head"><label class="rh-acc-check"><input type="checkbox" name="hasCharm"' + (existing && existing.charmFee > 0 ? ' checked' : '') + stdDisabledAttr + '><span>Đính charm</span></label><span class="rh-acc-meta">Tùy chỉnh</span></div>' +
                      '<div class="rh-acc-fields' + (existing && existing.charmFee > 0 ? '' : ' hidden') + '" data-acc-body="charm">' +
                        '<input name="charmFee" class="rh-input num" inputmode="numeric" placeholder="Phí" value="' + attr(existing && existing.charmFee ? f.num(existing.charmFee) : '') + '"' + stdDisabledAttr + '>' +
                        '<input name="charmText" class="rh-input" placeholder="Mô tả charm" value="' + attr(existing ? existing.charmText : '') + '"' + stdDisabledAttr + '>' +
                      '</div>' +
                    '</div>' +

                    '<div class="rh-acc-item" data-acc-box="vat">' +
                      '<div class="rh-acc-head"><label class="rh-acc-check"><input type="checkbox" name="hasVat"' + (existing && existing.vat > 0 ? ' checked' : '') + stdDisabledAttr + '><span>VAT</span></label><span class="rh-acc-meta">Hóa đơn đỏ</span></div>' +
                      '<div class="' + (existing && existing.vat > 0 ? '' : 'hidden') + '" data-acc-body="vat">' +
                        '<input name="vat" class="rh-input num" inputmode="numeric" placeholder="Phí VAT" value="' + attr(existing && existing.vat ? f.num(existing.vat) : '') + '"' + stdDisabledAttr + '>' +
                      '</div>' +
                    '</div>' +
                  '</div>' +
                '</section>' +

                '<section class="rh-form-section">' +
                  '<div class="rh-form-section-head"><span>05 · Thanh toán</span></div>' +
                  '<div class="rh-field-grid">' +
                    '<div class="rh-field is-span2"><label for="fFlowerTotal">Tiền hoa (VNĐ) *</label><input id="fFlowerTotal" name="flowerTotal" class="rh-input num" inputmode="numeric" placeholder="VD: 1.500.000" value="' + attr(existing && existing.flowerTotal ? f.num(existing.flowerTotal) : '') + '" required' + stdDisabledAttr + '></div>' +
                    '<div class="rh-field is-span2">' +
                      '<label for="fPayType">Trạng thái thanh toán</label>' +
                      '<select id="fPayType" name="paymentType" class="rh-select"' + stdDisabledAttr + '>' +
                        '<option value="unpaid"' + (payMeta.type === 'unpaid' ? ' selected' : '') + '>Chưa thanh toán (0 đ)</option>' +
                        '<option value="deposit"' + (payMeta.type === 'deposit' ? ' selected' : '') + '>Đã cọc / thanh toán một phần</option>' +
                        '<option value="full"' + (payMeta.type === 'full' ? ' selected' : '') + '>Đã thanh toán đủ tiền hoa</option>' +
                        '<option value="full_order"' + (payMeta.type === 'full_order' ? ' selected' : '') + '>Đã thanh toán toàn bộ đơn (Full Paid)</option>' +
                      '</select>' +
                    '</div>' +
                    '<div class="rh-field is-span2' + (payMeta.type === 'deposit' ? '' : ' hidden') + '" id="depositWrap"><label for="fDeposit">Số tiền đã thanh toán (≥50% tiền hoa)</label><input id="fDeposit" name="depositAmount" class="rh-input num" inputmode="numeric" value="' + attr(payMeta.deposit) + '"' + stdDisabledAttr + '></div>' +
                    '<div class="rh-field is-span2' + (payMeta.type === 'full_order' ? '' : ' hidden') + '" id="fullPaidWrap">' +
                      '<div class="rh-alert-strip is-success"><strong>Full Paid</strong><span>Bắt buộc có ảnh mẫu hoa, ảnh bill và phí ship (nếu Shop book).</span></div>' +
                      '<label for="fBillFiles">Ảnh bill thanh toán *</label>' +
                      '<div class="rh-upload-zone">' +
                        '<input id="fBillFiles" type="file" accept="image/*" multiple' + stdDisabledAttr + '>' +
                        '<div id="billImagesHost"></div>' +
                      '</div>' +
                    '</div>' +
                  '</div>' +
                  '<div class="rh-live-summary" id="orderLiveSummary"></div>' +
                '</section>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="rh-ov-foot">' +
          '<button type="button" class="rh-btn rh-btn-secondary" data-form-close>Hủy</button>' +
          '<button type="submit" class="rh-btn rh-btn-primary" id="orderSubmitBtn">' +
            (isEdit ? 'Lưu thay đổi' : (isWalkIn ? 'Ghi nhận đơn vãng lai' : 'Tạo đơn ngay')) +
          '</button>' +
        '</div>' +
      '</form>';

    var form = layer.querySelector('#rhOrderForm');
    var feedbackEl = layer.querySelector('#orderFormFeedback');
    var sampleHost = layer.querySelector('#sampleImagesHost');
    var billHost = layer.querySelector('#billImagesHost');
    var summaryHost = layer.querySelector('#orderLiveSummary');
    var submitBtn = layer.querySelector('#orderSubmitBtn');

    function showError(msg) {
      if (!feedbackEl) return;
      feedbackEl.textContent = msg || '';
      feedbackEl.classList.toggle('hidden', !msg);
      if (msg) feedbackEl.scrollIntoView({ block: 'nearest' });
    }

    function readStandardValues() {
      var val = function (name) {
        var el = form.querySelector('[name="' + name + '"]');
        return el ? el.value : '';
      };
      var checked = function (name) {
        var el = form.querySelector('[name="' + name + '"]');
        return !!(el && el.checked);
      };
      var shipping = val('shipping');
      var shop = s.isShop(shipping);
      var flowerTotal = f.moneyDigits(val('flowerTotal'));
      var card = checked('card');
      var cardQty = card ? Math.max(1, Math.min(99, Number(val('cardQty')) || 1)) : 0;
      var banner = checked('banner');
      var bannerQty = banner ? Math.max(1, Math.min(99, Number(val('bannerQty')) || 1)) : 0;
      var paperFee = checked('hasPaper') ? f.moneyDigits(val('paperFee')) : 0;
      var charmFee = checked('hasCharm') ? f.moneyDigits(val('charmFee')) : 0;
      var vat = checked('hasVat') ? f.moneyDigits(val('vat')) : 0;
      var shipConfirmed = shop && checked('shipConfirmed');
      var shipFee = shipConfirmed ? f.moneyDigits(val('shipFee')) : 0;
      var accTotal = cardQty * 10000 + bannerQty * 35000 + paperFee + charmFee;
      var totalDue = flowerTotal + accTotal + vat + shipFee;
      var payType = val('paymentType');
      var depAmt = f.moneyDigits(val('depositAmount'));
      var estPaid = payType === 'full_order' ? totalDue : (payType === 'full' ? flowerTotal : (payType === 'deposit' ? depAmt : 0));
      var estDebt = Math.max(0, totalDue - estPaid);

      return {
        customer: val('customer'),
        phone: val('phone'),
        orderSource: val('orderSource'),
        sale: val('sale'),
        date: val('date'),
        time: val('time'),
        shipping: shipping,
        address: shop ? val('address') : '',
        bouquetSummary: val('bouquetSummary'),
        flower: val('flower'),
        note: val('note'),
        tagNoteFree: val('tagNoteFree'),
        card: card,
        cardQty: cardQty,
        cardText: card ? val('cardText') : '',
        banner: banner,
        bannerQty: bannerQty,
        bannerText: banner ? val('bannerText') : '',
        paperFee: paperFee,
        paperText: checked('hasPaper') ? val('paperText') : '',
        charmFee: charmFee,
        charmText: checked('hasCharm') ? val('charmText') : '',
        vat: vat,
        shipConfirmed: shipConfirmed,
        shipFee: shipFee,
        flowerTotal: flowerTotal,
        accTotal: accTotal,
        totalDue: totalDue,
        payType: payType,
        depAmt: depAmt,
        estPaid: estPaid,
        estDebt: estDebt
      };
    }

    function syncLiveSummary() {
      if (!summaryHost) return;
      var d = readStandardValues();
      summaryHost.innerHTML =
        '<div class="rh-live-row"><span>Tạm tính tiền hoa</span><strong class="num">' + esc(f.vnd(d.flowerTotal)) + '</strong></div>' +
        '<div class="rh-live-row"><span>Phụ kiện &amp; VAT</span><strong class="num">' + esc(f.vnd(d.accTotal + d.vat)) + '</strong></div>' +
        '<div class="rh-live-row"><span>Phí ship</span><strong class="num">' + (s.isShop(d.shipping) && !d.shipConfirmed ? 'Chưa nhập' : esc(f.vnd(d.shipFee))) + '</strong></div>' +
        '<div class="rh-live-row is-total"><span>Tổng tạm tính</span><strong class="num">' + esc(f.vnd(d.totalDue)) + '</strong></div>' +
        '<div class="rh-live-row"><span>Dự kiến công nợ</span><strong class="num">' + esc(f.vnd(d.estDebt)) + '</strong></div>';
    }

    function syncMode(nextWalkIn) {
      isWalkIn = !!nextWalkIn;
      var wiPanel = layer.querySelector('#walkInPanel');
      var stdPanel = layer.querySelector('#standardPanel');
      if (wiPanel) {
        wiPanel.classList.toggle('hidden', !isWalkIn);
        wiPanel.querySelectorAll('input, select, textarea').forEach(function (el) { el.disabled = !isWalkIn; });
      }
      if (stdPanel) {
        stdPanel.classList.toggle('hidden', isWalkIn);
        stdPanel.querySelectorAll('input, select, textarea').forEach(function (el) {
          if (el.readOnly && el.closest('#standardPanel')) return;
          el.disabled = isWalkIn;
        });
        syncShippingVisibility();
      }
      if (submitBtn && !isEdit) {
        submitBtn.textContent = isWalkIn ? 'Ghi nhận đơn vãng lai' : 'Tạo đơn ngay';
      }
    }

    function syncShippingVisibility() {
      var shipSel = form.querySelector('#fShipping');
      var addrWrap = form.querySelector('#fAddressWrap');
      var addrInput = form.querySelector('#fAddress');
      var shipBox = form.querySelector('#formShipAccBox');
      if (!shipSel) return;
      var hide = /ghé lấy|khách tự book/i.test(shipSel.value || '');
      if (addrWrap) addrWrap.classList.toggle('hidden', hide);
      if (addrInput) addrInput.disabled = hide || isWalkIn;
      if (shipBox) shipBox.classList.toggle('hidden', hide);
      if (hide) {
        var scb = form.querySelector('[name="shipConfirmed"]');
        if (scb && scb.checked) {
          scb.checked = false;
          var sbody = form.querySelector('[data-acc-body="ship"]');
          if (sbody) sbody.classList.add('hidden');
        }
      }
      syncLiveSummary();
    }

    layer.querySelectorAll('[data-form-close]').forEach(function (b) { b.addEventListener('click', closeTop); });

    form.querySelectorAll('input[name="orderMode"]').forEach(function (r) {
      r.addEventListener('change', function () { syncMode(r.value === 'WALK_IN'); });
    });

    form.querySelectorAll('[name="walkInAmount"], [name="flowerTotal"], [name="depositAmount"], [name="shipFee"], [name="paperFee"], [name="charmFee"], [name="vat"]').forEach(function (inp) {
      inp.addEventListener('input', function () {
        formatMoneyInput(inp);
        syncLiveSummary();
      });
    });

    var shipSel = form.querySelector('#fShipping');
    if (shipSel) shipSel.addEventListener('change', syncShippingVisibility);

    var paySel = form.querySelector('#fPayType');
    if (paySel) {
      paySel.addEventListener('change', function () {
        var depWrap = form.querySelector('#depositWrap');
        var fpWrap = form.querySelector('#fullPaidWrap');
        if (depWrap) depWrap.classList.toggle('hidden', paySel.value !== 'deposit');
        if (fpWrap) fpWrap.classList.toggle('hidden', paySel.value !== 'full_order');
        syncLiveSummary();
      });
    }

    form.querySelectorAll('[data-acc-box]').forEach(function (box) {
      var key = box.getAttribute('data-acc-box');
      var cb = box.querySelector('input[type="checkbox"]');
      var body = box.querySelector('[data-acc-body="' + key + '"]');
      if (cb && body) {
        cb.addEventListener('change', function () {
          body.classList.toggle('hidden', !cb.checked);
          box.classList.toggle('is-on', cb.checked);
          syncLiveSummary();
        });
      }
    });

    form.addEventListener('input', syncLiveSummary);

    var sampleInput = form.querySelector('#fImageFiles');
    if (sampleInput) {
      sampleInput.addEventListener('change', function () {
        readFilesAsDataUrls(sampleInput.files).then(function (imgs) {
          imgs.forEach(function (img) { sampleImages.push(img); });
          sampleInput.value = '';
          renderThumbGrid(sampleHost, sampleImages, 'sample');
        });
      });
    }

    var billInput = form.querySelector('#fBillFiles');
    if (billInput) {
      billInput.addEventListener('change', function () {
        readFilesAsDataUrls(billInput.files).then(function (imgs) {
          imgs.forEach(function (img) { billImages.push(img); });
          billInput.value = '';
          renderThumbGrid(billHost, billImages, 'bill');
        });
      });
    }

    activePasteHandler = function (e) {
      if (layerStack[layerStack.length - 1]?.el !== layer || isWalkIn) return;
      var items = Array.from((e.clipboardData && e.clipboardData.items) || []).filter(function (x) {
        return x.type && x.type.indexOf('image/') === 0;
      });
      if (!items.length) return;
      var files = items.map(function (x) { return x.getAsFile(); }).filter(Boolean);
      readFilesAsDataUrls(files).then(function (imgs) {
        imgs.forEach(function (img) { sampleImages.push(img); });
        renderThumbGrid(sampleHost, sampleImages, 'sample');
        toast('Đã nhận ' + imgs.length + ' ảnh mẫu từ clipboard.');
      });
    };
    document.addEventListener('paste', activePasteHandler);

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      showError('');

      var payload;
      if (isWalkIn) {
        var wiAmt = f.moneyDigits((form.querySelector('[name="walkInAmount"]') || {}).value);
        var wiDate = (form.querySelector('[name="walkInDate"]') || {}).value || s.todayISO();
        var wiPayEl = form.querySelector('input[name="walkInPay"]:checked');
        var wiPay = wiPayEl ? wiPayEl.value : 'CASH';
        var wiFlower = (form.querySelector('[name="walkInFlower"]') || {}).value || '';
        payload = {
          orderType: 'WALK_IN',
          isWalkIn: true,
          date: wiDate,
          flowerTotal: wiAmt,
          walkInPaymentMethod: wiPay,
          flower: wiFlower
        };
      } else {
        var d = readStandardValues();
        var paymentText = 'Chưa thanh toán (0 đ)';
        var fullPaidRequested = false;
        if (d.payType === 'deposit') {
          paymentText = 'Đã cọc ' + f.num(d.depAmt) + ' đ';
        } else if (d.payType === 'full') {
          paymentText = 'Đã thanh toán đủ tiền hoa (Full)';
        } else if (d.payType === 'full_order') {
          paymentText = 'Đã thanh toán toàn bộ đơn';
          fullPaidRequested = true;
        }
        payload = {
          orderType: 'STANDARD',
          customer: d.customer,
          phone: d.phone,
          orderSource: d.orderSource,
          sale: d.sale,
          date: d.date,
          time: d.time,
          shipping: d.shipping,
          address: d.address,
          bouquetSummary: d.bouquetSummary,
          flower: d.flower,
          note: d.note,
          tagNoteFree: d.tagNoteFree,
          card: d.card,
          cardQty: d.cardQty,
          cardText: d.cardText,
          banner: d.banner,
          bannerQty: d.bannerQty,
          bannerText: d.bannerText,
          paperFee: d.paperFee,
          paperText: d.paperText,
          charmFee: d.charmFee,
          charmText: d.charmText,
          vat: d.vat,
          shipConfirmed: d.shipConfirmed,
          shipFee: d.shipFee,
          flowerTotal: d.flowerTotal,
          payment: paymentText,
          fullPaidRequested: fullPaidRequested,
          fullPaidBillUrls: billImages.map(function (b) { return b.full || b.thumb; }),
          images: sampleImages.slice()
        };
      }

      var res = isEdit ? s.updateOrder(existing.id, payload) : s.createOrder(payload);
      if (!res || !res.ok) {
        showError((res && res.message) || 'Không thể lưu đơn hàng.');
        return;
      }

      closeTop();
      if (isEdit) {
        toast(res.message || 'Đã lưu thay đổi.');
        if (layerStack.length && layerStack[layerStack.length - 1].kind === 'drawer') {
          var topMeta = layerStack[layerStack.length - 1].meta || {};
          openDrawer(existing.id, topMeta.context || 'orders');
        }
      } else {
        toast(res.message || 'Đã tạo đơn hàng mới.');
        openCreatedSuccessModal(res.order);
      }
    });

    renderThumbGrid(sampleHost, sampleImages, 'sample');
    renderThumbGrid(billHost, billImages, 'bill');
    syncLiveSummary();

    layer.addEventListener('click', function (e) {
      if (e.target === layer) closeTop();
    });

    pushLayer('orderForm', layer, function () {
      if (activePasteHandler) {
        document.removeEventListener('paste', activePasteHandler);
        activePasteHandler = null;
      }
    });
  }

  function openCreatedSuccessModal(order) {
    if (!order) return;
    var s = store();
    var copyStr = s.buildCopyText(order);
    var layer = document.createElement('div');
    layer.className = 'rh-ov-layer';
    layer.innerHTML =
      '<div class="rh-modal-card rh-modal-sm" role="dialog" aria-modal="true" aria-label="Tạo đơn thành công">' +
        '<div class="rh-ov-head">' +
          '<div class="rh-ov-title-wrap">' +
            '<h2 class="rh-ov-title">Đã tạo đơn thành công</h2>' +
            '<div class="rh-ov-sub"><span>' + esc(order.customer) + '</span><span class="num">' + esc(order.id) + '</span></div>' +
          '</div>' +
          '<button type="button" class="rh-icon-btn" data-cs-close aria-label="Đóng"><span class="ico ico-sm">' + icon('close') + '</span></button>' +
        '</div>' +
        '<div class="rh-ov-body">' +
          '<pre class="rh-note-box" style="margin:0;white-space:pre-wrap;max-height:42dvh;overflow:auto">' + esc(copyStr) + '</pre>' +
        '</div>' +
        '<div class="rh-ov-foot">' +
          '<button type="button" class="rh-btn rh-btn-secondary" id="csDetailBtn">Xem chi tiết</button>' +
          '<button type="button" class="rh-btn rh-btn-primary" id="csCopyBtn"><span class="ico ico-sm">' + icon('copy') + '</span><span>Copy thông tin đơn hàng</span></button>' +
        '</div>' +
      '</div>';

    layer.querySelectorAll('[data-cs-close]').forEach(function (b) { b.addEventListener('click', closeTop); });
    layer.querySelector('#csCopyBtn').addEventListener('click', function () {
      copyText(copyStr, 'thông tin đơn hàng');
    });
    layer.querySelector('#csDetailBtn').addEventListener('click', function () {
      closeTop();
      openDrawer(order.id, 'orders');
    });
    layer.addEventListener('click', function (e) {
      if (e.target === layer) closeTop();
    });
    pushLayer('createdSuccess', layer);
  }

  /* ========================== 5. INVOICE + VIETQR VIB ========================== */
  function invoiceData(o) {
    var s = store();
    var f = fmt();
    var lines = [{ label: 'Giá hoa', value: f.vnd(o.flowerTotal) }];
    if (o.card) lines.push({ label: 'Thiệp × ' + o.cardQty, value: f.vnd(o.cardFee) });
    if (o.banner) lines.push({ label: 'Banner × ' + o.bannerQty, value: f.vnd(o.bannerQty * 35000) });
    if (o.charmFee > 0) lines.push({ label: 'Đính charm', value: f.vnd(o.charmFee) });
    if (o.paperFee > 0) lines.push({ label: 'Thay giấy', value: f.vnd(o.paperFee) });
    if (o.vat > 0) lines.push({ label: 'VAT', value: f.vnd(o.vat) });
    lines.push({
      label: 'Phí ship',
      value: o.shipFeePending ? 'Chưa nhập' : f.vnd(o.shipFee),
      pending: !!o.shipFeePending
    });

    var due = Math.max(0, Number(o.debt) || 0);
    var qrUrl =
      'https://img.vietqr.io/image/' +
      INVOICE_BANK.bin + '-' + INVOICE_BANK.account + '-compact2.svg?amount=' +
      encodeURIComponent(due) + '&accountName=' + encodeURIComponent(INVOICE_BANK.name);

    return {
      o: o,
      lines: lines,
      total: o.totalDue,
      paid: o.paid,
      payTag: s.paymentLabel(o),
      due: due,
      qr: qrUrl,
      receiveAt: [f.dateVN(o.date), o.time].filter(Boolean).join(' · ') || '—',
      shippingFull: o.address && !/ghé lấy/i.test(o.shipping) ? (o.shipping + ' · ' + o.address) : (o.shipping || '—')
    };
  }

  function renderInvoiceCanvasAndDownload(data, isShare) {
    var f = fmt();
    var canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 1200;
    var c = canvas.getContext('2d');
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, 900, 1200);
    c.textBaseline = 'top';

    function txt(t, x, y, size, bold, color) {
      c.font = (bold ? 'bold ' : '') + size + 'px "Be Vietnam Pro", Arial, sans-serif';
      c.fillStyle = color || '#191214';
      c.fillText(String(t || ''), x, y);
    }
    function rightTxt(t, xr, y, size, bold, color) {
      c.font = (bold ? 'bold ' : '') + size + 'px "Be Vietnam Pro", Arial, sans-serif';
      c.fillStyle = color || '#191214';
      c.fillText(String(t || ''), xr - c.measureText(String(t || '')).width, y);
    }
    function roundBox(x, y, w, h, r, fill, stroke) {
      c.beginPath();
      c.moveTo(x + r, y);
      c.lineTo(x + w - r, y);
      c.quadraticCurveTo(x + w, y, x + w, y + r);
      c.lineTo(x + w, y + h - r);
      c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      c.lineTo(x + r, y + h);
      c.quadraticCurveTo(x, y + h, x, y + h - r);
      c.lineTo(x, y + r);
      c.quadraticCurveTo(x, y, x + r, y);
      c.closePath();
      if (fill) { c.fillStyle = fill; c.fill(); }
      if (stroke) { c.strokeStyle = stroke; c.lineWidth = 1.5; c.stroke(); }
    }

    function finalize(qrImg) {
      var cs = getComputedStyle(document.documentElement);
      var brandHex = (cs.getPropertyValue('--inv-brand') || '').trim() || '#16524e';
      var dueInkHex = (cs.getPropertyValue('--inv-due-ink') || '').trim() || '#0b3330';

      txt('MEEHOASG', 48, 38, 42, true, brandHex);
      rightTxt('PHIẾU XÁC NHẬN ĐƠN HÀNG', 852, 40, 18, true, '#5c4b4e');
      rightTxt('Mã đơn: ' + data.o.id, 852, 66, 16, false, '#5c4b4e');
      c.fillStyle = brandHex;
      c.fillRect(48, 96, 580, 5);
      c.fillStyle = '#53a0ae';
      c.fillRect(628, 96, 224, 5);

      roundBox(48, 114, 804, 152, 14, '#faf6f4', '#e5d8d6');
      txt('Người nhận', 68, 128, 14, true, '#5c4b4e');
      txt((data.o.customer || 'Khách hàng') + (data.o.phone ? ' · ' + data.o.phone : ''), 68, 150, 22, true, '#191214');
      txt('Ngày giờ nhận', 548, 128, 14, true, '#5c4b4e');
      txt(data.receiveAt, 548, 150, 21, true, '#191214');
      txt('Hình thức: ' + String(data.shippingFull).slice(0, 62), 68, 190, 18, false, '#191214');
      txt('Mẫu hoa: ' + String(data.o.flower || '').slice(0, 62), 68, 224, 19, true, '#191214');

      var fy = 286;
      data.lines.forEach(function (ln) {
        txt(ln.label, 54, fy, 20, false, '#5c4b4e');
        rightTxt(ln.value, 846, fy, 20, true, ln.pending ? '#b45309' : '#191214');
        fy += 34;
      });
      txt('Tổng đơn', 54, fy + 6, 22, true, '#191214');
      rightTxt(f.vnd(data.total), 846, fy + 6, 22, true, '#191214');
      fy += 42;
      txt('Đã thanh toán (' + data.payTag + ')', 54, fy, 20, false, '#5c4b4e');
      rightTxt(f.vnd(data.paid), 846, fy, 20, true, '#191214');
      fy += 42;

      roundBox(48, fy, 804, 54, 12, data.due ? '#fff5ea' : '#ecfdf5', data.due ? '#e7c89c' : '#a7f3d0');
      txt('Còn thanh toán', 68, fy + 14, 24, true, data.due ? dueInkHex : '#15803d');
      rightTxt(f.vnd(data.due), 832, fy + 12, 28, true, data.due ? dueInkHex : '#15803d');

      var top = fy + 74;
      if (data.due) {
        roundBox(48, top, 398, 134, 14, '#faf6f4', '#e5d8d6');
        txt('Chuyển khoản VIB', 68, top + 16, 15, true, '#5c4b4e');
        txt(INVOICE_BANK.label + ' · ' + INVOICE_BANK.account, 68, top + 42, 25, true, brandHex);
        txt(INVOICE_BANK.name, 68, top + 76, 20, true, '#191214');
        txt('Số tiền: ' + f.vnd(data.due), 68, top + 104, 19, true, dueInkHex);

        roundBox(48, top + 150, 398, 142, 12, '#fef3c7', '#d97706');
        txt('Lưu ý quan trọng', 68, top + 164, 16, true, '#78350f');
        txt('Thanh toán xong quý khách vui lòng', 68, top + 194, 19, true, '#78350f');
        txt('gửi ảnh bill để tiệm xác nhận.', 68, top + 224, 19, true, '#78350f');

        roundBox(466, top, 386, 360, 14, '#ffffff', '#e5d8d6');
        if (qrImg) {
          var scale = Math.min(350 / (qrImg.naturalWidth || 350), 330 / (qrImg.naturalHeight || 330));
          var dw = (qrImg.naturalWidth || 320) * scale;
          var dh = (qrImg.naturalHeight || 320) * scale;
          c.drawImage(qrImg, 466 + (386 - dw) / 2, top + (360 - dh) / 2, dw, dh);
        } else {
          txt('VietQR VIB · ' + INVOICE_BANK.account, 520, top + 160, 20, true, brandHex);
        }
      } else {
        roundBox(48, top + 20, 804, 180, 16, '#ecfdf5', '#a7f3d0');
        txt('Đơn hàng đã thanh toán đủ', 240, top + 84, 30, true, '#15803d');
      }

      var thanks = 'MEEHOASG xin cảm ơn Quý khách';
      c.font = 'bold 24px "Be Vietnam Pro", Arial, sans-serif';
      txt(thanks, (900 - c.measureText(thanks).width) / 2, 1148, 24, true, brandHex);

      canvas.toBlob(function (blob) {
        if (!blob) {
          toast('Không tạo được ảnh hóa đơn.', true);
          return;
        }
        var filename = 'Meehoa-' + String(data.o.id || 'hoa-don').replace(/[^a-zA-Z0-9-]/g, '') + '.png';
        if (isShare && navigator.share && navigator.canShare) {
          var file = new File([blob], filename, { type: 'image/png' });
          if (navigator.canShare({ files: [file] })) {
            navigator.share({ files: [file], title: 'Hóa đơn MEEHOASG' }).catch(function () {});
            return;
          }
        }
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
        toast('Đã xuất ảnh hóa đơn PNG.');
      }, 'image/png');
    }

    if (!data.due) {
      finalize(null);
      return;
    }
    var img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = function () { finalize(img); };
    img.onerror = function () { finalize(null); };
    img.src = data.qr;
  }

  function openInvoice(id) {
    var o = store().getOrderById(id);
    if (!o) {
      toast('Không tìm thấy đơn hàng.', true);
      return;
    }
    var f = fmt();
    var data = invoiceData(o);
    var layer = document.createElement('div');
    layer.className = 'rh-ov-layer is-invoice';

    var finHtml = data.lines.map(function (ln) {
      return '<div class="rh-inv-line"><span>' + esc(ln.label) + '</span><strong class="' + (ln.pending ? 'rh-inv-pending' : '') + ' num">' + esc(ln.value) + '</strong></div>';
    }).join('');

    var payZone = data.due
      ? '<div class="rh-inv-pay-grid">' +
          '<div style="display:flex;flex-direction:column;gap:8px">' +
            '<div class="rh-inv-bank">' +
              '<span class="rh-inv-k">Chuyển khoản</span>' +
              '<strong style="display:block">' + INVOICE_BANK.label + ' · ' + INVOICE_BANK.account + '</strong>' +
              '<span style="display:block;font-weight:600">' + INVOICE_BANK.name + '</span>' +
              '<span class="num" style="display:block">Số tiền: ' + esc(f.vnd(data.due)) + '</span>' +
            '</div>' +
            '<div class="rh-inv-note">Thanh toán xong quý khách vui lòng gửi ảnh bill để tiệm xác nhận giao dịch.</div>' +
          '</div>' +
          '<div class="rh-inv-qr">' +
            '<img crossorigin="anonymous" src="' + attr(data.qr) + '" alt="Mã QR chuyển khoản VIB ' + INVOICE_BANK.account + '">' +
          '</div>' +
        '</div>'
      : '<div class="rh-inv-due is-settled"><span>Đơn hàng đã thanh toán đủ</span><strong>0 ₫</strong></div>';

    layer.innerHTML =
      '<div class="rh-invoice-wrap" role="dialog" aria-modal="true" aria-label="Hóa đơn và mã VietQR">' +
        '<div class="rh-invoice-toolbar">' +
          '<button type="button" class="rh-btn rh-btn-secondary" id="invCloseBtn"><span class="ico ico-sm">' + icon('arrowLeft') + '</span><span>Về đơn hàng</span></button>' +
          '<button type="button" class="rh-btn rh-btn-primary" id="invDownloadBtn"><span class="ico ico-sm">' + icon('download') + '</span><span>Tải ảnh PNG</span></button>' +
          '<button type="button" class="rh-btn rh-btn-secondary" id="invShareBtn"><span class="ico ico-sm">' + icon('share') + '</span><span>Chia sẻ</span></button>' +
          '<button type="button" class="rh-btn rh-btn-secondary" id="invPrintBtn"><span class="ico ico-sm">' + icon('printer') + '</span><span>In / PDF</span></button>' +
        '</div>' +
        '<div class="rh-invoice-sheet" id="invoicePrintSheet">' +
          '<div class="rh-inv-head">' +
            '<div class="rh-inv-brand"><span>MEEHOASG</span></div>' +
            '<div style="text-align:right"><strong style="display:block">Phiếu xác nhận đơn hàng</strong><span class="rh-inv-k num">Mã đơn: ' + esc(o.id) + '</span></div>' +
          '</div>' +
          '<div class="rh-inv-meta">' +
            '<div class="rh-inv-meta-grid">' +
              '<div><span class="rh-inv-k">Người nhận</span><span class="rh-inv-v">' + esc(o.customer || 'Khách hàng') + (o.phone ? ' · ' + esc(o.phone) : '') + '</span></div>' +
              '<div><span class="rh-inv-k">Ngày giờ nhận</span><span class="rh-inv-v num">' + esc(data.receiveAt) + '</span></div>' +
            '</div>' +
            '<div><span class="rh-inv-k">Hình thức nhận hoa</span><span class="rh-inv-v">' + esc(data.shippingFull) + '</span></div>' +
            '<div><span class="rh-inv-k">Mẫu hoa</span><span class="rh-inv-v">' + esc(o.flower || 'Hoa theo đơn') + '</span></div>' +
          '</div>' +
          '<div>' +
            finHtml +
            '<div class="rh-inv-line is-sub"><span>Tổng đơn</span><strong class="num">' + esc(f.vnd(data.total)) + '</strong></div>' +
            '<div class="rh-inv-line"><span>Đã thanh toán (' + esc(data.payTag) + ')</span><strong class="num">' + esc(f.vnd(data.paid)) + '</strong></div>' +
          '</div>' +
          '<div class="rh-inv-due' + (data.due ? '' : ' is-settled') + '"><span>Còn thanh toán</span><strong class="num">' + esc(f.vnd(data.due)) + '</strong></div>' +
          payZone +
          '<div class="rh-inv-thanks">MEEHOASG xin cảm ơn Quý khách</div>' +
        '</div>' +
      '</div>';

    layer.querySelector('#invCloseBtn').addEventListener('click', closeTop);
    layer.querySelector('#invDownloadBtn').addEventListener('click', function () { renderInvoiceCanvasAndDownload(data, false); });
    layer.querySelector('#invShareBtn').addEventListener('click', function () { renderInvoiceCanvasAndDownload(data, true); });
    layer.querySelector('#invPrintBtn').addEventListener('click', function () { window.print(); });
    layer.addEventListener('click', function (e) { if (e.target === layer) closeTop(); });

    pushLayer('invoice', layer);
  }

  /* ========================== 6. SHIP FEE & SETTLEMENT ========================== */
  function openShipFee(id) {
    var s = store();
    var f = fmt();
    var o = s.getOrderById(id);
    if (!o || !o.canShip || !s.isShop(o.shipping)) {
      toast('Đơn này không thể nhập phí ship.', true);
      return;
    }

    var layer = document.createElement('div');
    layer.className = 'rh-ov-layer';
    layer.innerHTML =
      '<form class="rh-modal-card rh-modal-sm" id="shipFeeForm" role="dialog" aria-modal="true" aria-label="Phí ship thực tế">' +
        '<div class="rh-ov-head">' +
          '<div class="rh-ov-title-wrap">' +
            '<h2 class="rh-ov-title">' + (o.shipConfirmed ? 'Cập nhật phí ship' : 'Nhập phí ship') + '</h2>' +
            '<div class="rh-ov-sub"><span>' + esc(o.customer) + '</span><span>' + esc(o.shipping) + '</span></div>' +
          '</div>' +
          '<button type="button" class="rh-icon-btn" data-sf-close aria-label="Đóng"><span class="ico ico-sm">' + icon('close') + '</span></button>' +
        '</div>' +
        '<div class="rh-ov-body">' +
          '<div class="rh-field">' +
            '<label for="shipFeeInput">Phí ship thực tế (VNĐ) *</label>' +
            '<input id="shipFeeInput" name="shipFee" class="rh-input num" inputmode="numeric" value="' + attr(o.shipConfirmed ? f.num(o.shipFee) : '') + '" required autofocus>' +
          '</div>' +
          '<div class="rh-alert-strip"><span>Sale phụ trách, Thợ/OPS hoặc Admin đều có thể xác nhận phí ship. Phí sẽ khóa sau khi gửi tất toán.</span></div>' +
        '</div>' +
        '<div class="rh-ov-foot">' +
          '<button type="button" class="rh-btn rh-btn-secondary" data-sf-close>Hủy</button>' +
          '<button type="submit" class="rh-btn rh-btn-primary">Lưu phí ship</button>' +
        '</div>' +
      '</form>';

    var inp = layer.querySelector('#shipFeeInput');
    inp.addEventListener('input', function () {
      var d = String(inp.value || '').replace(/\D/g, '');
      inp.value = d ? new Intl.NumberFormat('vi-VN').format(Number(d)) : '';
    });

    layer.querySelectorAll('[data-sf-close]').forEach(function (b) { b.addEventListener('click', closeTop); });
    layer.querySelector('#shipFeeForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var res = s.saveShipFee(o.id, inp.value);
      if (!res.ok) {
        toast(res.message, true);
        return;
      }
      closeTop();
      toast(res.message);
      if (layerStack.length && layerStack[layerStack.length - 1].kind === 'drawer') {
        var topMeta = layerStack[layerStack.length - 1].meta || {};
        openDrawer(o.id, topMeta.context || 'debt');
      }
    });
    layer.addEventListener('click', function (e) { if (e.target === layer) closeTop(); });

    pushLayer('shipFee', layer);
  }

  function openSettlement(id) {
    var s = store();
    var f = fmt();
    var o = s.getOrderById(id);
    if (!o || !o.canSubmitSettlement) {
      toast('Chỉ người phụ trách đơn đủ điều kiện mới được gửi tất toán.', true);
      return;
    }

    var shop = s.isShop(o.shipping);
    var shipReady = !shop || !!o.shipConfirmed;
    var billImgs = [];

    var layer = document.createElement('div');
    layer.className = 'rh-ov-layer';
    layer.innerHTML =
      '<form class="rh-modal-card rh-modal-sm" id="settlementModalForm" role="dialog" aria-modal="true" aria-label="Gửi yêu cầu tất toán">' +
        '<div class="rh-ov-head">' +
          '<div class="rh-ov-title-wrap">' +
            '<h2 class="rh-ov-title">Gửi yêu cầu tất toán</h2>' +
            '<div class="rh-ov-sub"><span>' + esc(o.customer) + '</span><span class="num">' + esc(o.id) + '</span></div>' +
          '</div>' +
          '<button type="button" class="rh-icon-btn" data-st-close aria-label="Đóng"><span class="ico ico-sm">' + icon('close') + '</span></button>' +
        '</div>' +
        '<div class="rh-ov-body">' +
          (shop
            ? '<div class="rh-alert-strip ' + (shipReady ? 'is-success' : 'is-danger') + '">' +
                '<strong>Phí ship Shop book ship: ' + (shipReady ? esc(f.vnd(o.shipFee)) : 'Chưa nhập') + '</strong>' +
                '<span>' + (shipReady ? 'Đã đủ điều kiện gửi tất toán.' : 'Bắt buộc nhập phí ship thực tế trước khi gửi yêu cầu tất toán.') + '</span>' +
                (!shipReady ? '<div style="margin-top:var(--space-1)"><button type="button" class="rh-btn rh-btn-sm rh-btn-secondary" id="settleQuickShipBtn">Nhập phí ship ngay</button></div>' : '') +
              '</div>'
            : '') +
          '<div class="rh-field">' +
            '<label for="settlementBillFiles">Ảnh bill / chuyển khoản *</label>' +
            '<input id="settlementBillFiles" type="file" accept="image/*" multiple required>' +
            '<span class="rh-field-hint">Cần ít nhất 1 ảnh bill chứng từ chuyển khoản.</span>' +
          '</div>' +
          '<div class="rh-field">' +
            '<label for="settlementNote">Ghi chú đối soát</label>' +
            '<textarea id="settlementNote" name="note" class="rh-textarea" placeholder="Ghi chú thêm cho Admin kiểm tra"></textarea>' +
          '</div>' +
          '<div id="settleFormErr" class="rh-alert-strip is-danger hidden"></div>' +
        '</div>' +
        '<div class="rh-ov-foot">' +
          '<button type="button" class="rh-btn rh-btn-secondary" data-st-close>Hủy</button>' +
          '<button type="submit" class="rh-btn rh-btn-primary" id="settleSubmitBtn"' + (shipReady ? '' : ' disabled') + '>Gửi yêu cầu tất toán</button>' +
        '</div>' +
      '</form>';

    var fileInp = layer.querySelector('#settlementBillFiles');
    var errEl = layer.querySelector('#settleFormErr');
    fileInp.addEventListener('change', function () {
      readFilesAsDataUrls(fileInp.files).then(function (imgs) {
        billImgs = imgs.map(function (x) { return x.full; });
      });
    });

    var qShipBtn = layer.querySelector('#settleQuickShipBtn');
    if (qShipBtn) {
      qShipBtn.addEventListener('click', function () {
        closeTop();
        openShipFee(o.id);
      });
    }

    layer.querySelectorAll('[data-st-close]').forEach(function (b) { b.addEventListener('click', closeTop); });
    layer.querySelector('#settlementModalForm').addEventListener('submit', function (e) {
      e.preventDefault();
      errEl.classList.add('hidden');
      if (!shipReady) {
        errEl.textContent = 'Cần nhập phí ship thực tế trước khi gửi tất toán.';
        errEl.classList.remove('hidden');
        return;
      }
      if (!fileInp.files || !fileInp.files.length) {
        errEl.textContent = 'Vui lòng đính kèm ít nhất một ảnh bill.';
        errEl.classList.remove('hidden');
        return;
      }
      var runSubmit = function (urls) {
        var note = (layer.querySelector('#settlementNote') || {}).value || '';
        var res = s.submitSettlement(o.id, { billUrls: urls, note: note });
        if (!res.ok) {
          errEl.textContent = res.message;
          errEl.classList.remove('hidden');
          return;
        }
        closeTop();
        toast(res.message);
        if (layerStack.length && layerStack[layerStack.length - 1].kind === 'drawer') {
          var topMeta = layerStack[layerStack.length - 1].meta || {};
          openDrawer(o.id, topMeta.context || 'debt');
        }
      };
      if (billImgs.length) runSubmit(billImgs);
      else readFilesAsDataUrls(fileInp.files).then(function (imgs) { runSubmit(imgs.map(function (x) { return x.full; })); });
    });
    layer.addEventListener('click', function (e) { if (e.target === layer) closeTop(); });

    pushLayer('settlement', layer);
  }

  /* ========================== 7. DELETE, RESTORE & REJECT DIALOGS ========================== */
  function openDeleteDialog(id) {
    var s = store();
    var f = fmt();
    var o = s.getOrderById(id);
    if (!o || !o.canDelete) {
      toast('Bạn không có quyền xóa đơn hàng này.', true);
      return;
    }
    var hasPaid = o.paid > 0 || o.fullPaid || o.settled || o.settlementStatus === 'PENDING';

    var layer = document.createElement('div');
    layer.className = 'rh-ov-layer';
    layer.innerHTML =
      '<div class="rh-modal-card rh-modal-sm" role="dialog" aria-modal="true" aria-label="Xác nhận xóa đơn">' +
        '<div class="rh-ov-head">' +
          '<div class="rh-ov-title-wrap">' +
            '<h2 class="rh-ov-title">Xác nhận xóa đơn hàng</h2>' +
            '<div class="rh-ov-sub"><span>' + esc(o.customer) + '</span><span class="num">' + esc(o.id) + '</span></div>' +
          '</div>' +
          '<button type="button" class="rh-icon-btn" data-del-close aria-label="Đóng"><span class="ico ico-sm">' + icon('close') + '</span></button>' +
        '</div>' +
        '<div class="rh-ov-body">' +
          '<p style="font-size:13px;color:var(--mut)">Đơn sẽ được chuyển vào Thùng rác (loại khỏi danh sách vận hành, công nợ, Payment Check và KPI). Dữ liệu gốc vẫn được lưu cho Admin khôi phục.</p>' +
          (hasPaid
            ? '<div class="rh-alert-strip is-warn"><strong>Cảnh báo phát sinh thu tiền (' + esc(f.vnd(o.paid)) + ')</strong><span>Đơn đã có ghi nhận thanh toán hoặc tất toán. Toàn bộ giá trị sẽ bị loại khỏi báo cáo vận hành.</span></div>'
            : '') +
          '<div class="rh-reason-list" role="radiogroup" aria-label="Lý do xóa đơn">' +
            s.DELETE_REASONS.map(function (opt, idx) {
              return (
                '<label class="rh-reason-opt">' +
                  '<input type="radio" name="delReasonCode" value="' + attr(opt.code) + '"' + (idx === 0 ? ' checked' : '') + '>' +
                  '<span>' + esc(opt.label) + '</span>' +
                '</label>'
              );
            }).join('') +
          '</div>' +
          '<div id="delOtherWrap" class="rh-field hidden">' +
            '<label for="delOtherText">Nhập lý do cụ thể *</label>' +
            '<textarea id="delOtherText" class="rh-textarea" placeholder="Nhập lý do xóa đơn (bắt buộc)"></textarea>' +
          '</div>' +
          '<div id="delErr" class="rh-alert-strip is-danger hidden"></div>' +
        '</div>' +
        '<div class="rh-ov-foot">' +
          '<button type="button" class="rh-btn rh-btn-secondary" data-del-close>Hủy</button>' +
          '<button type="button" class="rh-btn rh-btn-danger" id="delConfirmBtn">Xác nhận xóa đơn</button>' +
        '</div>' +
      '</div>';

    var otherWrap = layer.querySelector('#delOtherWrap');
    var otherText = layer.querySelector('#delOtherText');
    var errEl = layer.querySelector('#delErr');

    function syncOther() {
      var checked = layer.querySelector('input[name="delReasonCode"]:checked');
      var isOther = checked && checked.value === 'OTHER';
      otherWrap.classList.toggle('hidden', !isOther);
      if (isOther && otherText) otherText.focus();
      errEl.classList.add('hidden');
    }

    layer.querySelectorAll('input[name="delReasonCode"]').forEach(function (r) {
      r.addEventListener('change', syncOther);
    });
    layer.querySelectorAll('[data-del-close]').forEach(function (b) { b.addEventListener('click', closeTop); });
    layer.querySelector('#delConfirmBtn').addEventListener('click', function () {
      var checked = layer.querySelector('input[name="delReasonCode"]:checked');
      var code = checked ? checked.value : 'CUSTOMER_CANCELLED';
      var preset = s.DELETE_REASONS.find(function (x) { return x.code === code; });
      var reason = code === 'OTHER' ? String(otherText.value || '').trim() : (preset ? preset.label : '');
      if (!reason) {
        errEl.textContent = 'Vui lòng nhập lý do xóa đơn hàng.';
        errEl.classList.remove('hidden');
        if (otherText) otherText.focus();
        return;
      }
      var res = s.softDeleteOrder(o.id, { reasonCode: code, reason: reason });
      if (!res.ok) {
        errEl.textContent = res.message;
        errEl.classList.remove('hidden');
        return;
      }
      closeAll();
      toast(res.message);
    });
    layer.addEventListener('click', function (e) { if (e.target === layer) closeTop(); });

    pushLayer('deleteDialog', layer);
  }

  function openRestoreDialog(id) {
    var s = store();
    var o = s.getOrderById(id);
    if (!o || !o.isDeleted || s.getState().role !== 'ADMIN') {
      toast('Chỉ Admin mới có quyền khôi phục đơn từ Thùng rác.', true);
      return;
    }

    var layer = document.createElement('div');
    layer.className = 'rh-ov-layer';
    layer.innerHTML =
      '<div class="rh-modal-card rh-modal-sm" role="dialog" aria-modal="true" aria-label="Khôi phục đơn hàng">' +
        '<div class="rh-ov-head">' +
          '<div class="rh-ov-title-wrap">' +
            '<h2 class="rh-ov-title">Khôi phục đơn hàng</h2>' +
            '<div class="rh-ov-sub"><span>' + esc(o.customer) + '</span><span class="num">' + esc(o.id) + '</span></div>' +
          '</div>' +
          '<button type="button" class="rh-icon-btn" data-res-close aria-label="Đóng"><span class="ico ico-sm">' + icon('close') + '</span></button>' +
        '</div>' +
        '<div class="rh-ov-body">' +
          '<p style="font-size:13px;color:var(--mut)">Đơn sẽ được khôi phục nguyên bản về danh sách hoạt động, giữ toàn bộ dữ liệu ảnh, thanh toán và lịch sử kiểm toán.</p>' +
          '<div class="rh-field"><label for="restoreNoteInput">Ghi chú khôi phục (tùy chọn)</label><textarea id="restoreNoteInput" class="rh-textarea" placeholder="VD: Khách đặt lại đơn"></textarea></div>' +
        '</div>' +
        '<div class="rh-ov-foot">' +
          '<button type="button" class="rh-btn rh-btn-secondary" data-res-close>Hủy</button>' +
          '<button type="button" class="rh-btn rh-btn-primary" id="resConfirmBtn"><span class="ico ico-sm">' + icon('restore') + '</span><span>Khôi phục đơn</span></button>' +
        '</div>' +
      '</div>';

    layer.querySelectorAll('[data-res-close]').forEach(function (b) { b.addEventListener('click', closeTop); });
    layer.querySelector('#resConfirmBtn').addEventListener('click', function () {
      var note = (layer.querySelector('#restoreNoteInput') || {}).value || '';
      var res = s.restoreOrder(o.id, note);
      if (!res.ok) {
        toast(res.message, true);
        return;
      }
      closeAll();
      toast(res.message);
    });
    layer.addEventListener('click', function (e) { if (e.target === layer) closeTop(); });

    pushLayer('restoreDialog', layer);
  }

  function openRejectDialog(reqIds) {
    var s = store();
    var ids = Array.isArray(reqIds) ? reqIds.slice() : [reqIds];
    if (!ids.length) return;

    var layer = document.createElement('div');
    layer.className = 'rh-ov-layer';
    layer.innerHTML =
      '<div class="rh-modal-card rh-modal-sm" role="dialog" aria-modal="true" aria-label="Từ chối tất toán">' +
        '<div class="rh-ov-head">' +
          '<div class="rh-ov-title-wrap">' +
            '<h2 class="rh-ov-title">Từ chối yêu cầu tất toán</h2>' +
            '<div class="rh-ov-sub"><span class="num">' + ids.length + ' yêu cầu</span></div>' +
          '</div>' +
          '<button type="button" class="rh-icon-btn" data-rej-close aria-label="Đóng"><span class="ico ico-sm">' + icon('close') + '</span></button>' +
        '</div>' +
        '<div class="rh-ov-body">' +
          '<div class="rh-cal-shortcuts">' +
            '<button type="button" class="rh-btn rh-btn-sm rh-btn-secondary" data-rej-preset="Ảnh bill mờ, vui lòng chụp rõ giao dịch">Bill mờ</button>' +
            '<button type="button" class="rh-btn rh-btn-sm rh-btn-secondary" data-rej-preset="Số tiền chuyển khoản chưa khớp tổng đơn">Sai số tiền</button>' +
            '<button type="button" class="rh-btn rh-btn-sm rh-btn-secondary" data-rej-preset="Tài khoản chưa nhận được tiền">Chưa nhận tiền</button>' +
          '</div>' +
          '<div class="rh-field"><label for="rejectReasonInput">Lý do từ chối *</label><textarea id="rejectReasonInput" class="rh-textarea" placeholder="Nhập lý do từ chối bắt buộc" autofocus></textarea></div>' +
          '<div id="rejErr" class="rh-alert-strip is-danger hidden"></div>' +
        '</div>' +
        '<div class="rh-ov-foot">' +
          '<button type="button" class="rh-btn rh-btn-secondary" data-rej-close>Hủy</button>' +
          '<button type="button" class="rh-btn rh-btn-danger" id="rejConfirmBtn">Xác nhận từ chối</button>' +
        '</div>' +
      '</div>';

    var txtEl = layer.querySelector('#rejectReasonInput');
    var errEl = layer.querySelector('#rejErr');
    layer.querySelectorAll('[data-rej-preset]').forEach(function (b) {
      b.addEventListener('click', function () {
        txtEl.value = b.getAttribute('data-rej-preset') || '';
        errEl.classList.add('hidden');
      });
    });
    layer.querySelectorAll('[data-rej-close]').forEach(function (b) { b.addEventListener('click', closeTop); });
    layer.querySelector('#rejConfirmBtn').addEventListener('click', function () {
      var reason = String(txtEl.value || '').trim();
      if (!reason) {
        errEl.textContent = 'Cần nhập lý do từ chối.';
        errEl.classList.remove('hidden');
        txtEl.focus();
        return;
      }
      var res = s.reviewSettlement(ids, 'REJECTED', reason);
      if (!res.ok) {
        errEl.textContent = res.message;
        errEl.classList.remove('hidden');
        return;
      }
      closeTop();
      toast(res.message);
    });
    layer.addEventListener('click', function (e) { if (e.target === layer) closeTop(); });

    pushLayer('rejectDialog', layer);
  }

  /* ========================== 8. MATERIAL, FULL PAID REPORT, USER, R2, ROLE & MOBILE MENU ========================== */
  function openMaterialDrawer(name) {
    var s = store();
    var f = fmt();
    var inv = s.getFlowerInventory({});
    var item = (inv.items || []).find(function (x) { return x.name === name; });
    if (!item) {
      toast('Không tìm thấy dữ liệu nguyên liệu "' + name + '".', true);
      return;
    }

    var layer = document.createElement('div');
    layer.className = 'rh-ov-layer is-sheet';
    layer.innerHTML =
      '<aside class="rh-drawer-sheet" style="max-width:640px" role="dialog" aria-modal="true" aria-label="Danh sách đơn theo loại hoa">' +
        '<div class="rh-ov-head">' +
          '<div class="rh-ov-title-wrap">' +
            '<h2 class="rh-ov-title">' + esc(name) + '</h2>' +
            '<div class="rh-ov-sub"><span class="num">' + item.orders + ' đơn cần loại hoa này</span><span>Đếm theo số đơn</span></div>' +
          '</div>' +
          '<button type="button" class="rh-icon-btn" data-mat-close aria-label="Đóng"><span class="ico ico-sm">' + icon('close') + '</span></button>' +
        '</div>' +
        '<div class="rh-ov-body">' +
          item.orderList.map(function (o) {
            return (
              '<div class="rh-drawer-zone">' +
                '<div class="rh-zone-head">' +
                  '<strong>' + esc(o.customer || 'Khách hàng') + '</strong>' +
                  '<span class="num">' + esc(f.dateVN(o.date)) + ' · ' + esc(o.time || '—') + '</span>' +
                '</div>' +
                '<div class="rh-note-box-body">' + esc(o.flower || '') + '</div>' +
                '<div style="display:flex;justify-content:flex-end">' +
                  '<button type="button" class="rh-btn rh-btn-sm rh-btn-primary" data-mat-order="' + attr(o.id) + '">Mở đơn hàng</button>' +
                '</div>' +
              '</div>'
            );
          }).join('') +
        '</div>' +
        '<div class="rh-ov-foot">' +
          '<button type="button" class="rh-btn rh-btn-secondary" data-mat-close>Đóng</button>' +
        '</div>' +
      '</aside>';

    layer.querySelectorAll('[data-mat-close]').forEach(function (b) { b.addEventListener('click', closeTop); });
    layer.querySelectorAll('[data-mat-order]').forEach(function (b) {
      b.addEventListener('click', function () {
        var orderId = b.getAttribute('data-mat-order');
        closeTop();
        openDrawer(orderId, 'flowers');
      });
    });
    layer.addEventListener('click', function (e) { if (e.target === layer) closeTop(); });

    pushLayer('materialDrawer', layer);
  }

  function exportFullPaidCsv(report) {
    if (!report || !Array.isArray(report.items)) return;
    function csvCell(v) {
      return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    }
    var head = ['Mã đơn', 'Khách', 'Ngày', 'Giờ', 'Sale', 'Tiền hoa', 'Phụ kiện', 'VAT', 'Ship', 'Tổng đơn', 'Đã thu', 'Trạng thái', 'Số bill', 'Số ảnh mẫu', 'Ngoại lệ'];
    var lines = [head.map(csvCell).join(',')];
    report.items.forEach(function (x) {
      lines.push([
        x.id, x.customer, x.date, x.time, x.sale, x.flowerTotal, x.accessoryTotal,
        x.vat, x.shipFee, x.totalDue, x.paidTotal, x.status,
        (x.billUrls || []).length, (x.imageUrls || []).length, x.exception ? 'YES' : ''
      ].map(csvCell).join(','));
    });
    var blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'meehoa-full-paid-' + report.month + '.csv';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    toast('Đã xuất báo cáo CSV.');
  }

  function openFullPaidReport(month) {
    var s = store();
    var f = fmt();
    var report = s.getFullPaidReport(month);
    var layer = document.createElement('div');
    layer.className = 'rh-ov-layer';

    var rowsHtml = (report.items || []).map(function (x) {
      return (
        '<tr>' +
          '<td><button type="button" class="xa-row-name" data-fp-order="' + attr(x.id) + '">' + esc(x.customer) + '</button><div class="rh-field-hint num">' + esc(x.id) + '</div></td>' +
          '<td class="num">' + esc(f.dateVN(x.date)) + ' ' + esc(x.time) + '</td>' +
          '<td>' + esc(x.sale) + '</td>' +
          '<td class="is-num num">' + esc(f.vnd(x.flowerTotal)) + '</td>' +
          '<td class="is-num num">' + esc(f.vnd(x.totalDue)) + '</td>' +
          '<td class="is-num num">' + esc(f.vnd(x.paidTotal)) + '</td>' +
          '<td><span class="rh-chip ' + (x.status === 'FULL_PAID' ? 'rh-chip-success' : 'rh-chip-danger') + '">' + (x.status === 'FULL_PAID' ? 'Full Paid' : 'Đã gỡ') + '</span></td>' +
          '<td>' + ((x.billUrls || []).length ? x.billUrls.map(function (u, i) { return '<button type="button" class="rh-copy-mini" data-fp-lb="' + attr(u) + '">Bill ' + (i + 1) + '</button>'; }).join(' ') : '—') + '</td>' +
          '<td>' + (x.exception ? '<span class="rh-chip rh-chip-danger">Cần kiểm</span>' : '<span class="rh-chip rh-chip-success">OK</span>') + '</td>' +
        '</tr>'
      );
    }).join('');

    layer.innerHTML =
      '<div class="rh-modal-card rh-modal-xl" role="dialog" aria-modal="true" aria-label="Báo cáo Full Paid">' +
        '<div class="rh-ov-head">' +
          '<div class="rh-ov-title-wrap">' +
            '<h2 class="rh-ov-title">Báo cáo Full Paid · ' + esc(report.month) + '</h2>' +
            '<div class="rh-ov-sub"><span class="num">' + (report.summary.active || 0) + ' đơn Full Paid · ' + (report.summary.exceptions || 0) + ' ngoại lệ</span></div>' +
          '</div>' +
          '<div class="rh-ov-head-actions">' +
            '<button type="button" class="rh-btn rh-btn-sm rh-btn-primary" id="fpExportCsvBtn"><span class="ico ico-sm">' + icon('download') + '</span><span>Xuất CSV</span></button>' +
            '<button type="button" class="rh-icon-btn" data-fp-close aria-label="Đóng"><span class="ico ico-sm">' + icon('close') + '</span></button>' +
          '</div>' +
        '</div>' +
        '<div class="rh-ov-body">' +
          '<div class="mod-metrics-3">' +
            '<div class="mod-metric-card"><div class="mod-metric-top"><span>Đơn Full Paid</span></div><strong class="mod-metric-val num">' + (report.summary.active || 0) + '</strong></div>' +
            '<div class="mod-metric-card"><div class="mod-metric-top"><span>Doanh thu hoa</span></div><strong class="mod-metric-val num">' + esc(f.vnd(report.summary.flowerRevenue || 0)) + '</strong></div>' +
            '<div class="mod-metric-card"><div class="mod-metric-top"><span>Tổng đã thu</span></div><strong class="mod-metric-val num">' + esc(f.vnd(report.summary.collected || 0)) + '</strong></div>' +
          '</div>' +
          '<div class="xa-table-wrap">' +
            '<table class="xa-table">' +
              '<thead><tr><th>Đơn hàng</th><th>Nhận</th><th>Sale</th><th class="is-num">Tiền hoa</th><th class="is-num">Tổng đơn</th><th class="is-num">Đã thu</th><th>Trạng thái</th><th>Bill</th><th>Hậu kiểm</th></tr></thead>' +
              '<tbody>' + (rowsHtml || '<tr><td colspan="9">Chưa có đơn Full Paid trong tháng này.</td></tr>') + '</tbody>' +
            '</table>' +
          '</div>' +
        '</div>' +
      '</div>';

    layer.querySelectorAll('[data-fp-close]').forEach(function (b) { b.addEventListener('click', closeTop); });
    layer.querySelector('#fpExportCsvBtn').addEventListener('click', function () { exportFullPaidCsv(report); });
    layer.querySelectorAll('[data-fp-lb]').forEach(function (b) {
      b.addEventListener('click', function () {
        openLightbox([{ thumb: b.getAttribute('data-fp-lb'), full: b.getAttribute('data-fp-lb'), caption: 'Chứng từ Full Paid' }], 0);
      });
    });
    layer.querySelectorAll('[data-fp-order]').forEach(function (b) {
      b.addEventListener('click', function () {
        openDrawer(b.getAttribute('data-fp-order'), 'kpi');
      });
    });
    layer.addEventListener('click', function (e) { if (e.target === layer) closeTop(); });

    pushLayer('fullPaidReport', layer);
  }

  function openUserForm(username) {
    var s = store();
    var usersRes = s.getUsers();
    var existing = username ? (usersRes.items || []).find(function (u) { return u.username === username; }) : null;
    var isEdit = !!existing;
    var employeeOptions = usersRes.employeeOptions || [];

    var layer = document.createElement('div');
    layer.className = 'rh-ov-layer';
    layer.innerHTML =
      '<form class="rh-modal-card rh-modal-sm" id="userModalForm" role="dialog" aria-modal="true" aria-label="' + (isEdit ? 'Chỉnh sửa tài khoản' : 'Thêm tài khoản mới') + '">' +
        '<div class="rh-ov-head">' +
          '<div class="rh-ov-title-wrap">' +
            '<h2 class="rh-ov-title">' + (isEdit ? 'Chỉnh sửa tài khoản' : 'Thêm tài khoản mới') + '</h2>' +
            '<div class="rh-ov-sub">' + (isEdit ? 'Tên đăng nhập được khóa cố định khi chỉnh sửa' : 'Đồng bộ trực tiếp với danh sách Sale') + '</div>' +
          '</div>' +
          '<button type="button" class="rh-icon-btn" data-uf-close aria-label="Đóng"><span class="ico ico-sm">' + icon('close') + '</span></button>' +
        '</div>' +
        '<div class="rh-ov-body">' +
          '<div class="rh-field">' +
            '<label for="ufUsername">Tài khoản *</label>' +
            '<input id="ufUsername" name="username" class="rh-input" value="' + attr(isEdit ? existing.username : '') + '"' + (isEdit ? ' readonly' : ' required') + '>' +
          '</div>' +
          '<div class="rh-field">' +
            '<label for="ufEmployee">Nhân viên hiển thị *</label>' +
            '<select id="ufEmployee" name="employeeName" class="rh-select" required>' +
              '<option value="">Chọn nhân viên</option>' +
              employeeOptions.map(function (n) {
                return '<option value="' + attr(n) + '"' + (isEdit && existing.name === n ? ' selected' : '') + '>' + esc(n) + '</option>';
              }).join('') +
              '<option value="__NEW__">+ Thêm nhân viên mới</option>' +
            '</select>' +
          '</div>' +
          '<div class="rh-field hidden" id="ufNewEmpWrap">' +
            '<label for="ufNewEmp">Tên nhân viên mới *</label>' +
            '<input id="ufNewEmp" name="newEmployeeName" class="rh-input" placeholder="Nhập đúng tên hiển thị trên đơn">' +
          '</div>' +
          '<div class="rh-field">' +
            '<label for="ufRole">Vai trò *</label>' +
            '<select id="ufRole" name="role" class="rh-select">' +
              ['SALE', 'THO_OPS', 'ADMIN'].map(function (r) {
                return '<option value="' + r + '"' + (isEdit && existing.role === r ? ' selected' : '') + '>' + r + '</option>';
              }).join('') +
            '</select>' +
          '</div>' +
          '<div class="rh-field">' +
            '<label for="ufPass">' + (isEdit ? 'Mật khẩu mới (để trống nếu giữ nguyên)' : 'Mật khẩu *') + '</label>' +
            '<input id="ufPass" name="password" type="password" class="rh-input"' + (isEdit ? '' : ' required') + '>' +
          '</div>' +
          '<label class="rh-check-label"><input type="checkbox" name="active"' + (!isEdit || existing.active ? ' checked' : '') + '><span>Tài khoản đang hoạt động</span></label>' +
          '<div id="ufErr" class="rh-alert-strip is-danger hidden"></div>' +
        '</div>' +
        '<div class="rh-ov-foot">' +
          '<button type="button" class="rh-btn rh-btn-secondary" data-uf-close>Hủy</button>' +
          '<button type="submit" class="rh-btn rh-btn-primary">' + (isEdit ? 'Cập nhật tài khoản' : 'Tạo tài khoản') + '</button>' +
        '</div>' +
      '</form>';

    var empSel = layer.querySelector('#ufEmployee');
    var newWrap = layer.querySelector('#ufNewEmpWrap');
    var newInp = layer.querySelector('#ufNewEmp');
    empSel.addEventListener('change', function () {
      var isNew = empSel.value === '__NEW__';
      newWrap.classList.toggle('hidden', !isNew);
      newInp.required = isNew;
      if (isNew) newInp.focus();
    });

    layer.querySelectorAll('[data-uf-close]').forEach(function (b) { b.addEventListener('click', closeTop); });
    layer.querySelector('#userModalForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var errEl = layer.querySelector('#ufErr');
      errEl.classList.add('hidden');
      var nameVal = empSel.value === '__NEW__' ? String(newInp.value || '').trim() : String(empSel.value || '').trim();
      var payload = {
        mode: isEdit ? 'edit' : 'create',
        originalUsername: isEdit ? existing.username : '',
        user: {
          username: layer.querySelector('#ufUsername').value,
          name: nameVal,
          role: layer.querySelector('#ufRole').value,
          active: layer.querySelector('[name="active"]').checked
        }
      };
      var res = s.saveUser(payload);
      if (!res.ok) {
        errEl.textContent = res.message;
        errEl.classList.remove('hidden');
        return;
      }
      closeTop();
      toast(res.message);
    });
    layer.addEventListener('click', function (e) { if (e.target === layer) closeTop(); });

    pushLayer('userForm', layer);
  }

  function openR2PerfModal() {
    var fwStats = NS.fireworks && typeof NS.fireworks.stats === 'function' ? NS.fireworks.stats() : null;
    var metrics = [
      { endpoint: 'getProductionOrders', p50: '18 ms', p95: '34 ms', source: 'R2 Preview (320px JPEG)' },
      { endpoint: 'getOrders', p50: '22 ms', p95: '41 ms', source: 'R2 + Indexed Ledger' },
      { endpoint: 'getDashboardSummary', p50: '14 ms', p95: '28 ms', source: 'Canonical Aggregator' },
      { endpoint: 'getOrder (Detail)', p50: '16 ms', p95: '31 ms', source: 'R2 Full (960px JPEG)' },
      { endpoint: 'getFlowerInventory', p50: '26 ms', p95: '48 ms', source: 'AI Cache + Local Fallback' }
    ];

    var layer = document.createElement('div');
    layer.className = 'rh-ov-layer';
    layer.innerHTML =
      '<div class="rh-modal-card rh-modal-lg" role="dialog" aria-modal="true" aria-label="Hiệu năng R2 và đồ họa">' +
        '<div class="rh-ov-head">' +
          '<div class="rh-ov-title-wrap">' +
            '<h2 class="rh-ov-title">Hiệu năng R2 &amp; Đồ họa Ruby Hybrid</h2>' +
            '<div class="rh-ov-sub"><span>Tiered Liquid Glass · Zero idle rAF · Ảnh nén 320px/960px</span></div>' +
          '</div>' +
          '<button type="button" class="rh-icon-btn" data-r2-close aria-label="Đóng"><span class="ico ico-sm">' + icon('close') + '</span></button>' +
        '</div>' +
        '<div class="rh-ov-body">' +
          (fwStats
            ? '<div class="mod-metrics-3">' +
                '<div class="mod-metric-card"><div class="mod-metric-top"><span>Chế độ pháo hoa</span></div><strong class="mod-metric-val">' + esc(fwStats.mode) + '</strong></div>' +
                '<div class="mod-metric-card"><div class="mod-metric-top"><span>Giới hạn hạt</span></div><strong class="mod-metric-val num">' + fwStats.maxParticles + '</strong></div>' +
                '<div class="mod-metric-card"><div class="mod-metric-top"><span>Idle rAF</span></div><strong class="mod-metric-val">' + (fwStats.rafRunning ? 'Đang nổ' : 'Dừng (0 CPU)') + '</strong></div>' +
              '</div>'
            : '') +
          '<div class="xa-table-wrap">' +
            '<table class="xa-table">' +
              '<thead><tr><th>Luồng dữ liệu</th><th>P50</th><th>P95</th><th>Nguồn tối ưu</th></tr></thead>' +
              '<tbody>' +
                metrics.map(function (m) {
                  return '<tr><td><strong>' + esc(m.endpoint) + '</strong></td><td class="num">' + m.p50 + '</td><td class="num">' + m.p95 + '</td><td>' + esc(m.source) + '</td></tr>';
                }).join('') +
              '</tbody>' +
            '</table>' +
          '</div>' +
        '</div>' +
        '<div class="rh-ov-foot">' +
          '<a class="rh-btn rh-btn-secondary" href="benchmark.html" target="_blank" rel="noopener">Mở Benchmark Harness</a>' +
          '<button type="button" class="rh-btn rh-btn-primary" data-r2-close>Đóng</button>' +
        '</div>' +
      '</div>';

    layer.querySelectorAll('[data-r2-close]').forEach(function (b) { b.addEventListener('click', closeTop); });
    layer.addEventListener('click', function (e) { if (e.target === layer) closeTop(); });
    pushLayer('r2Perf', layer);
  }

  function openRoleModal() {
    var s = store();
    var st = s.getState();
    var users = s.getUsers().items || [];

    var layer = document.createElement('div');
    layer.className = 'rh-ov-layer';
    layer.innerHTML =
      '<div class="rh-modal-card rh-modal-sm" role="dialog" aria-modal="true" aria-label="Đổi vai trò và mô phỏng">' +
        '<div class="rh-ov-head">' +
          '<div class="rh-ov-title-wrap">' +
            '<h2 class="rh-ov-title">Tài khoản &amp; Mô phỏng nhanh</h2>' +
            '<div class="rh-ov-sub"><span>Đang đăng nhập: ' + esc(st.user.name) + ' (' + esc(st.role) + ')</span></div>' +
          '</div>' +
          '<button type="button" class="rh-icon-btn" data-rm-close aria-label="Đóng"><span class="ico ico-sm">' + icon('close') + '</span></button>' +
        '</div>' +
        '<div class="rh-ov-body">' +
          '<div class="rh-field"><label>Chọn tài khoản / vai trò</label></div>' +
          '<div class="rh-reason-list">' +
            users.filter(function (u) { return u.active; }).map(function (u) {
              var active = st.user.username === u.username;
              return (
                '<button type="button" class="rh-btn ' + (active ? 'rh-btn-primary' : 'rh-btn-secondary') + '" data-switch-user="' + attr(u.username) + '" style="justify-content:space-between">' +
                  '<span>' + esc(u.name) + ' (' + esc(u.username) + ')</span>' +
                  '<span class="rh-chip">' + esc(u.role) + '</span>' +
                '</button>'
              );
            }).join('') +
          '</div>' +
          '<div class="rh-field-grid">' +
            '<div class="rh-field"><label for="rmCount">Số đơn mẫu</label><select id="rmCount" class="rh-select">' + [12, 50, 100, 200].map(function (n) { return '<option value="' + n + '"' + (st.datasetSize === n ? ' selected' : '') + '>' + n + ' đơn</option>'; }).join('') + '</select></div>' +
            '<div class="rh-field"><label for="rmTheme">Giao diện</label><select id="rmTheme" class="rh-select"><option value="jade-2027"' + (st.theme !== 'tet-2027' && st.theme !== 'default' ? ' selected' : '') + '>Xanh ngọc</option><option value="tet-2027"' + (st.theme === 'tet-2027' ? ' selected' : '') + '>Đỏ Ruby</option><option value="default"' + (st.theme === 'default' ? ' selected' : '') + '>Quanh năm</option></select></div>' +
            '<div class="rh-field"><label for="rmEffects">Hiệu ứng</label><select id="rmEffects" class="rh-select"><option value="full"' + (st.effects === 'full' ? ' selected' : '') + '>Đầy đủ</option><option value="lite"' + (st.effects === 'lite' ? ' selected' : '') + '>Nhẹ</option><option value="off"' + (st.effects === 'off' ? ' selected' : '') + '>Tắt</option></select></div>' +
            '<div class="rh-field"><label for="rmSim">Trạng thái UI</label><select id="rmSim" class="rh-select"><option value="normal"' + (st.simState === 'normal' ? ' selected' : '') + '>Bình thường</option><option value="loading"' + (st.simState === 'loading' ? ' selected' : '') + '>Loading</option><option value="empty"' + (st.simState === 'empty' ? ' selected' : '') + '>Empty</option><option value="error"' + (st.simState === 'error' ? ' selected' : '') + '>Error</option></select></div>' +
          '</div>' +
        '</div>' +
        '<div class="rh-ov-foot">' +
          '<button type="button" class="rh-btn rh-btn-secondary" id="rmSplashBtn">Xem lại mở app</button>' +
          '<button type="button" class="rh-btn rh-btn-primary" data-rm-close>Xong</button>' +
        '</div>' +
      '</div>';

    layer.querySelectorAll('[data-rm-close]').forEach(function (b) { b.addEventListener('click', closeTop); });
    layer.querySelectorAll('[data-switch-user]').forEach(function (b) {
      b.addEventListener('click', function () {
        var r = s.setRole(b.getAttribute('data-switch-user'));
        closeTop();
        if (r && r.ok) toast('Đang xem vai trò: ' + r.user.name + ' (' + r.user.role + ')');
      });
    });
    layer.querySelector('#rmCount').addEventListener('change', function (e) { s.setDatasetSize(Number(e.target.value)); });
    layer.querySelector('#rmTheme').addEventListener('change', function (e) { s.setTheme(e.target.value); });
    layer.querySelector('#rmEffects').addEventListener('change', function (e) { s.setEffects(e.target.value); });
    layer.querySelector('#rmSim').addEventListener('change', function (e) { s.setSimState(e.target.value); });
    layer.querySelector('#rmSplashBtn').addEventListener('click', function () {
      closeAll();
      if (typeof NS.replaySplash === 'function') NS.replaySplash();
    });
    layer.addEventListener('click', function (e) { if (e.target === layer) closeTop(); });

    pushLayer('roleModal', layer);
  }

  function openMobileMenu() {
    var s = store();
    var st = s.getState();
    var allowed = st.allowedModules || [];
    var LABELS = {
      dashboard: { label: 'Tổng quan', icon: 'dashboard' },
      production: { label: 'Sản xuất', icon: 'production' },
      orders: { label: 'Đơn hàng', icon: 'orders' },
      debt: { label: 'Công nợ', icon: 'debt' },
      payment: { label: 'Payment Check', icon: 'payment' },
      kpi: { label: 'Báo cáo / KPI', icon: 'kpi' },
      flowers: { label: 'Nguyên liệu', icon: 'flowers' },
      admin: { label: 'Cài đặt', icon: 'admin' }
    };

    var nextThemeInfo = st.theme === 'tet-2027'
      ? { next: 'default', label: 'Đổi: Quanh năm', msg: 'Đã bật giao diện Quanh năm.' }
      : st.theme === 'default'
      ? { next: 'jade-2027', label: 'Đổi: Xanh ngọc', msg: 'Đã bật giao diện Xanh ngọc.' }
      : { next: 'tet-2027', label: 'Đổi: Đỏ Ruby', msg: 'Đã bật giao diện Đỏ Ruby.' };

    var layer = document.createElement('div');
    layer.className = 'rh-ov-layer is-sheet';
    layer.innerHTML =
      '<div class="rh-modal-card rh-modal-sm" style="height:auto;max-height:85dvh;border-radius:var(--r-xl) var(--r-xl) 0 0" role="dialog" aria-modal="true" aria-label="Danh mục chức năng">' +
        '<div class="rh-ov-head">' +
          '<div class="rh-ov-title-wrap">' +
            '<h2 class="rh-ov-title">Danh mục vận hành</h2>' +
            '<div class="rh-ov-sub"><span>' + esc(st.user.name) + '</span><span>' + esc(st.role) + '</span></div>' +
          '</div>' +
          '<button type="button" class="rh-icon-btn" data-mm-close aria-label="Đóng"><span class="ico ico-sm">' + icon('close') + '</span></button>' +
        '</div>' +
        '<div class="rh-ov-body">' +
          '<div class="rh-field-grid">' +
            allowed.map(function (modId) {
              var m = LABELS[modId] || { label: modId, icon: 'orders' };
              var active = st.module === modId;
              return (
                '<button type="button" class="rh-btn ' + (active ? 'rh-btn-primary' : 'rh-btn-secondary') + '" data-mm-nav="' + attr(modId) + '" style="min-height:46px;justify-content:flex-start">' +
                  '<span class="ico ico-sm">' + icon(m.icon) + '</span><span>' + esc(m.label) + '</span>' +
                '</button>'
              );
            }).join('') +
          '</div>' +
          '<div style="display:flex;gap:var(--space-2);flex-wrap:wrap">' +
            '<button type="button" class="rh-btn rh-btn-secondary" id="mmRoleBtn"><span class="ico ico-sm">' + icon('user') + '</span><span>Đổi vai trò / Mô phỏng</span></button>' +
            '<button type="button" class="rh-btn rh-btn-secondary" id="mmThemeBtn">' + esc(nextThemeInfo.label) + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    layer.querySelectorAll('[data-mm-close]').forEach(function (b) { b.addEventListener('click', closeTop); });
    layer.querySelectorAll('[data-mm-nav]').forEach(function (b) {
      b.addEventListener('click', function () {
        var mod = b.getAttribute('data-mm-nav');
        closeTop();
        if (typeof NS.navigate === 'function') NS.navigate(mod);
        else s.setModule(mod);
      });
    });
    layer.querySelector('#mmRoleBtn').addEventListener('click', function () {
      closeTop();
      openRoleModal();
    });
    layer.querySelector('#mmThemeBtn').addEventListener('click', function () {
      s.setTheme(nextThemeInfo.next);
      closeTop();
      toast(nextThemeInfo.msg);
    });
    layer.addEventListener('click', function (e) { if (e.target === layer) closeTop(); });

    pushLayer('mobileMenu', layer);
  }

  NS.overlays = {
    openDrawer: openDrawer,
    openOrderForm: openOrderForm,
    openLightbox: openLightbox,
    openDatePicker: openDatePicker,
    openInvoice: openInvoice,
    openShipFee: openShipFee,
    openSettlement: openSettlement,
    openDeleteDialog: openDeleteDialog,
    openRestoreDialog: openRestoreDialog,
    openRejectDialog: openRejectDialog,
    openMaterialDrawer: openMaterialDrawer,
    openFullPaidReport: openFullPaidReport,
    openUserForm: openUserForm,
    openR2PerfModal: openR2PerfModal,
    openRoleModal: openRoleModal,
    openMobileMenu: openMobileMenu,
    closeTop: closeTop,
    closeAll: closeAll,
    copyOrder: copyOrder,
    copyField: copyField
  };
})();

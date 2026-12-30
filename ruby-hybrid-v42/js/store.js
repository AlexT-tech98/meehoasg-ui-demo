/* MEEHOASG OPS V4 — Ruby Hybrid Canonical State, Dataset & Business Rules Store
 * 100% parity with Production OPS (html L1615-2487 & meehoasg-api-core/index.js).
 * Exposes window.MEE_HYBRID.fmt, window.MEE_HYBRID.icons, window.MEE_HYBRID.store.
 */
(function () {
  'use strict';

  var NS = (window.MEE_HYBRID = window.MEE_HYBRID || {});

  /* ========================== FORMATTERS (fmt) ========================== */
  function clean(v) {
    return String(v == null ? '' : v).trim();
  }

  function rawNum(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
    var s = String(v == null ? '0' : v).replace(/[^\d.,-]/g, '');
    if (s.indexOf(',') >= 0 && s.indexOf('.') >= 0) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else if (/^-?\d{1,3}(?:[.,]\d{3})+$/.test(s)) {
      s = s.replace(/[.,]/g, '');
    } else {
      s = s.replace(',', '.');
    }
    var n = Number(s);
    return Number.isFinite(n) ? n : 0;
  }

  function moneyDigits(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0;
    return Number(String(v == null ? '' : v).replace(/\D/g, '')) || 0;
  }

  function vnd(v) {
    return new Intl.NumberFormat('vi-VN').format(Number(v) || 0) + ' ₫';
  }

  function num(v) {
    return new Intl.NumberFormat('vi-VN').format(Number(v) || 0);
  }

  function norm(s) {
    return clean(s)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .toLowerCase()
      .replace(/\s+/g, ' ');
  }

  function saleKey(v) {
    return norm(v).replace(/[^a-z0-9]/g, '');
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function attr(s) {
    return esc(s);
  }

  function multiline(s) {
    return esc(s).replace(/\r?\n/g, '<br>');
  }

  function dateVN(s) {
    if (!s) return '—';
    var str = String(s).trim();
    var p = str.split(/[-/]/);
    if (p.length === 3) {
      if (p[0].length === 4) {
        return p[2].slice(0, 2).padStart(2, '0') + '/' + p[1].padStart(2, '0') + '/' + p[0];
      }
      return p[0].padStart(2, '0') + '/' + p[1].padStart(2, '0') + '/' + p[2].slice(0, 4);
    }
    return str;
  }

  function timeVN(t) {
    var s = String(t || '').trim();
    if (!s) return '';
    var m = s.match(/(\d{1,2}):(\d{2})/);
    if (m) return ('0' + m[1]).slice(-2) + ':' + m[2];
    return s.slice(0, 5);
  }

  function dateTimeVN(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (!Number.isFinite(d.getTime())) return String(iso);
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(d);
  }

  function todayISO() {
    var d = new Date();
    return (
      d.getFullYear() +
      '-' +
      String(d.getMonth() + 1).padStart(2, '0') +
      '-' +
      String(d.getDate()).padStart(2, '0')
    );
  }

  NS.fmt = {
    vnd: vnd,
    num: num,
    rawNum: rawNum,
    moneyDigits: moneyDigits,
    dateVN: dateVN,
    dateTimeVN: dateTimeVN,
    timeVN: timeVN,
    esc: esc,
    attr: attr,
    norm: norm,
    multiline: multiline
  };

  /* ========================== SVG ICONS (icons) ========================== */
  var SVG_PATHS = {
    home: '<path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    dashboard: '<path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    flower: '<circle cx="12" cy="12" r="2.3"/><path d="M12 4.5a2.4 2.4 0 1 1 3.4 3.4A2.4 2.4 0 1 1 19 12a2.4 2.4 0 1 1-3.4 3.4A2.4 2.4 0 1 1 12 19.5a2.4 2.4 0 1 1-3.4-3.4A2.4 2.4 0 1 1 5 12a2.4 2.4 0 1 1 3.4-3.4A2.4 2.4 0 1 1 12 4.5z"/>',
    production: '<circle cx="12" cy="12" r="2.3"/><path d="M12 4.5a2.4 2.4 0 1 1 3.4 3.4A2.4 2.4 0 1 1 19 12a2.4 2.4 0 1 1-3.4 3.4A2.4 2.4 0 1 1 12 19.5a2.4 2.4 0 1 1-3.4-3.4A2.4 2.4 0 1 1 5 12a2.4 2.4 0 1 1 3.4-3.4A2.4 2.4 0 1 1 12 4.5z"/>',
    orders: '<rect x="3" y="4" width="18" height="16" rx="2"/><line x1="7" y1="9" x2="17" y2="9"/><line x1="7" y1="13" x2="13" y2="13"/><line x1="7" y1="17" x2="11" y2="17"/>',
    wallet: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M16 12h4"/><circle cx="16" cy="12" r="1"/>',
    debt: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M16 12h4"/><circle cx="16" cy="12" r="1"/>',
    check: '<circle cx="12" cy="12" r="9"/><polyline points="8.5 12.5 11 15 15.5 9.5"/>',
    payment: '<circle cx="12" cy="12" r="9"/><polyline points="8.5 12.5 11 15 15.5 9.5"/>',
    chart: '<line x1="4" y1="20" x2="20" y2="20"/><rect x="6" y="11" width="3" height="6" rx="0.5"/><rect x="10.5" y="7" width="3" height="10" rx="0.5"/><rect x="15" y="4" width="3" height="13" rx="0.5"/>',
    kpi: '<line x1="4" y1="20" x2="20" y2="20"/><rect x="6" y="11" width="3" height="6" rx="0.5"/><rect x="10.5" y="7" width="3" height="10" rx="0.5"/><rect x="15" y="4" width="3" height="13" rx="0.5"/>',
    leaf: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10z"/><path d="M2 21c0-3 1.9-5.4 5.1-6.5"/>',
    flowers: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10z"/><path d="M2 21c0-3 1.9-5.4 5.1-6.5"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    admin: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    search: '<circle cx="11" cy="11" r="7.5"/><path d="m20 20-3.8-3.8"/>',
    calendar: '<rect x="3" y="4" width="18" height="17" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
    clock: '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 13.5"/>',
    truck: '<rect x="1" y="4" width="14" height="12" rx="1"/><polygon points="15 8 19 8 22 11 22 16 15 16 15 8"/><circle cx="5.5" cy="18" r="2"/><circle cx="18.5" cy="18" r="2"/>',
    pickup: '<path d="M3 10l9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><polyline points="9 21 9 12 15 12 15 21"/>',
    customerBook: '<rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    refresh: '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
    arrowLeft: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="11 18 5 12 11 6"/>',
    arrowRight: '<line x1="5" y1="12" x2="19" y2="12"/><polyline points="13 6 19 12 13 18"/>',
    chevronLeft: '<polyline points="15 18 9 12 15 6"/>',
    chevronRight: '<polyline points="9 18 15 12 9 6"/>',
    chevronDown: '<polyline points="6 9 12 15 18 9"/>',
    chevronUp: '<polyline points="18 15 12 9 6 15"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    tick: '<polyline points="4 12.5 9.5 18 20 6"/>',
    checkCircle: '<circle cx="12" cy="12" r="9"/><polyline points="8.5 12.5 11 15 15.5 9.5"/>',
    close: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    note: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
    tag: '<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
    restore: '<polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
    table: '<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>',
    printer: '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>',
    spark: '<path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    unlock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>',
    phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.58 2.81.7A2 2 0 0 1 22 16.92z"/>',
    zoom: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/>',
    zoomIn: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/>',
    zoomOut: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="8" y1="11" x2="14" y2="11"/>',
    sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
    menu: '<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>',
    more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
    alert: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    ext: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
    pin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>',
    camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
    receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1-2-1z"/><line x1="8" y1="8" x2="16" y2="8"/><line x1="8" y1="12" x2="16" y2="12"/><line x1="8" y1="16" x2="13" y2="16"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
    filter: '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>'
  };

  function svg(name, cls) {
    var body = SVG_PATHS[name] || '';
    if (!body) return '';
    return (
      '<svg class="mee-ico' +
      (cls ? ' ' + attr(cls) : '') +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      body +
      '</svg>'
    );
  }

  function shippingIcon(shipping, cls) {
    var s = String(shipping || '');
    if (/ghé lấy/i.test(s)) return svg('pickup', cls);
    if (/khách tự book/i.test(s)) return svg('customerBook', cls);
    return svg('truck', cls);
  }

  NS.icons = {
    svg: svg,
    shipping: shippingIcon,
    paths: SVG_PATHS
  };

  /* ========================== CONSTANTS & CATALOG ========================== */
  var PRODUCTION_STATUSES = ['Chờ bó', 'Chờ giao', 'Chờ lấy', 'Đã giao'];
  var SHIPPING_OPTIONS = ['Shop book ship', 'Khách tự book', 'Ghé lấy'];
  var ORDER_SOURCES = ['Threads', 'TikTok', 'Page/IG', 'Zalo', 'Google Map', 'Khách ghé tiệm'];
  var DELETE_REASONS = [
    { code: 'CUSTOMER_CANCELLED', label: 'Khách hủy đơn' },
    { code: 'CREATED_BY_MISTAKE', label: 'Tạo nhầm đơn' },
    { code: 'DUPLICATE_ORDER', label: 'Đơn bị trùng' },
    { code: 'OTHER', label: 'Khác (nhập lý do cụ thể)' }
  ];
  var KPI_ERROR_TYPES = [
    { code: 'FOLLOW_ORDER', points: 5, label: 'Không theo sát đơn (-5)' },
    { code: 'WRONG_BRIEF', points: 5, label: 'Brief thiếu / sai thông tin mẫu, đơn (-5)' },
    { code: 'UNAUTHORIZED_DISCOUNT', points: 10, label: 'Tự ý hạ giá hoa (-10)' },
    { code: 'LATE_SETTLEMENT', points: 10, label: 'Chậm tất toán / sót đơn (-10)' },
    { code: 'WRONG_TIME_UPDATE', points: 10, label: 'Note sai thời gian / không cập nhật khi thay đổi (-10)' },
    { code: 'CUSTOMER_ATTITUDE', points: 10, label: 'Cư xử không đúng mực với khách hàng (-10)' }
  ];

  var ROLE_MODULES = {
    ADMIN: ['dashboard', 'production', 'orders', 'debt', 'payment', 'kpi', 'flowers', 'admin'],
    THO_OPS: ['production', 'orders', 'debt', 'kpi', 'flowers'],
    SALE: ['orders', 'debt', 'kpi']
  };
  var ROLE_DEFAULT_MODULE = {
    ADMIN: 'dashboard',
    THO_OPS: 'production',
    SALE: 'orders'
  };

  var INITIAL_USERS = [
    { username: 'khanhadmin', name: 'Tạ Vũ Gia Khanh', role: 'ADMIN', active: true },
    { username: 'thohoa01', name: 'Thợ Hoa Ca Sáng', role: 'THO_OPS', active: true },
    { username: 'pu', name: 'Pu', role: 'SALE', active: true },
    { username: 'cmui', name: 'C Mụi', role: 'SALE', active: true },
    { username: 'huynhxuyen', name: 'Huỳnh Xuyến', role: 'SALE', active: true },
    { username: 'huynhlan', name: 'Huỳnh Lan', role: 'SALE', active: true }
  ];

  var FLOWER_CATALOG = {
    '01': {
      thumb: 'assets/thumbs/flower-01.jpg',
      full: 'assets/full/flower-01.jpg',
      caption: 'Bó hồng Ecuador đỏ rượu phối đào đông'
    },
    '02': {
      thumb: 'assets/thumbs/flower-02.jpg',
      full: 'assets/full/flower-02.jpg',
      caption: 'Giỏ địa lan vàng Tết'
    },
    '03': {
      thumb: 'assets/thumbs/flower-03.jpg',
      full: 'assets/full/flower-03.jpg',
      caption: 'Bó tulip hồng pastel & mao lương'
    },
    '04': {
      thumb: 'assets/thumbs/flower-04.jpg',
      full: 'assets/full/flower-04.jpg',
      caption: 'Cận cảnh tulip hồng & ruy băng lụa'
    },
    '05': {
      thumb: 'assets/thumbs/flower-05.jpg',
      full: 'assets/full/flower-05.jpg',
      caption: 'Giỏ cẩm tú cầu xanh & hồng Ohara'
    },
    '06': {
      thumb: 'assets/thumbs/flower-06.jpg',
      full: 'assets/full/flower-06.jpg',
      caption: 'Chậu lan hồ điệp trắng 7 cành'
    },
    '07': {
      thumb: 'assets/thumbs/flower-07.jpg',
      full: 'assets/full/flower-07.jpg',
      caption: 'Kệ hoa hướng dương khai xuân'
    },
    '08': {
      thumb: 'assets/thumbs/flower-08.jpg',
      full: 'assets/full/flower-08.jpg',
      caption: 'Bình ly kép trắng phối tuyết mai'
    },
    '09': {
      thumb: 'assets/thumbs/flower-09.jpg',
      full: 'assets/full/flower-09.jpg',
      caption: 'Giỏ tầm xuân đỏ & cát tường'
    },
    '10': {
      thumb: 'assets/thumbs/flower-10.jpg',
      full: 'assets/full/flower-10.jpg',
      caption: 'Bó mẫu đơn hồng & thanh liễu'
    }
  };

  function makeImgs(keys) {
    return (keys || []).map(function (k) {
      var item = FLOWER_CATALOG[k];
      if (!item && typeof k === 'string') {
        return { thumb: k, full: k, caption: 'Ảnh mẫu hoa' };
      }
      return { thumb: item.thumb, full: item.full, caption: item.caption };
    });
  }

  /* ========================== CORE BUSINESS LOGIC ========================== */
  function isShop(shipping) {
    return norm(shipping).indexOf('shop') >= 0;
  }

  function cardQtyOf(row) {
    if (!row || !row.card) return 0;
    return Math.max(1, Math.min(99, Math.floor(rawNum(row.cardQty) || 1)));
  }

  function bannerQtyOf(row) {
    if (!row || !row.banner) return 0;
    return Math.max(1, Math.min(99, Math.floor(rawNum(row.bannerQty) || 1)));
  }

  function accessoryTotalOf(row) {
    return (
      cardQtyOf(row) * 10000 +
      bannerQtyOf(row) * 35000 +
      rawNum(row && row.charmFee) +
      rawNum(row && row.paperFee)
    );
  }

  function paidAmount(payment, baseFlower, settledTotal) {
    if (settledTotal > 0) return settledTotal;
    var text = norm(payment);
    if (!text || /chua/.test(text)) return 0;
    if (/full|da tt|da thanh toan (?:du|toan bo)|thanh toan du/.test(text)) return baseFlower;
    var m = text.replace(/\s/g, '').match(/([0-9.,]+)(k|tr|trieu)?/);
    if (!m) return /da thanh toan/.test(text) ? baseFlower : 0;
    var a = rawNum(m[1]);
    if (m[2] === 'tr' || m[2] === 'trieu') a *= 1000000;
    else if (
      m[2] === 'k' ||
      (a > 0 && a <= 1000 && !/\d\s*(?:đ|d|vn[dđ])(?:$|[\s),.])/i.test(text))
    ) {
      a *= 1000;
    }
    return Math.max(0, a);
  }

  function fulfillmentStatus(status, shipping) {
    if (status === 'Đã bó') return shipping === 'Ghé lấy' ? 'Chờ lấy' : 'Chờ giao';
    return status;
  }

  function nextStatus(orderOrStatus) {
    if (!orderOrStatus) return '';
    var target = typeof orderOrStatus === 'string' && findRawOrder(orderOrStatus) ? decorate(findRawOrder(orderOrStatus)) : orderOrStatus;
    var st = typeof target === 'string' ? target : fulfillmentStatus(target.status, target.shipping);
    var shipping = typeof target === 'object' ? target.shipping : '';
    if (st === 'Chờ bó') return shipping === 'Ghé lấy' ? 'Chờ lấy' : 'Chờ giao';
    if (st === 'Đã bó') return shipping === 'Ghé lấy' ? 'Chờ lấy' : 'Chờ giao';
    if (st === 'Chờ giao' || st === 'Chờ lấy') return 'Đã giao';
    return '';
  }

  function prevStatus(orderOrStatus) {
    if (!orderOrStatus) return '';
    var target = typeof orderOrStatus === 'string' && findRawOrder(orderOrStatus) ? decorate(findRawOrder(orderOrStatus)) : orderOrStatus;
    var st = typeof target === 'string' ? target : fulfillmentStatus(target.status, target.shipping);
    var shipping = typeof target === 'object' ? target.shipping : '';
    if (st === 'Đã giao') return shipping === 'Ghé lấy' ? 'Chờ lấy' : 'Chờ giao';
    if (st === 'Chờ giao' || st === 'Chờ lấy' || st === 'Đã bó') return 'Chờ bó';
    return '';
  }

  function paymentLabel(o) {
    if (!o) return 'Chưa thanh toán';
    if (o.fullPaid) return 'Đã thanh toán toàn bộ đơn (Full Paid)';
    if (o.settled) return 'Đã tất toán';
    var raw = String(o.payment || '');
    if (/full|đủ tiền hoa|du tien hoa/i.test(raw)) return 'Đã thanh toán đủ tiền hoa';
    return raw || 'Chưa thanh toán';
  }

  function productionPaymentLabel(o) {
    if (!o) return 'Chưa thanh toán';
    if (o.fullPaid) return 'Đã thanh toán toàn bộ đơn (Full Paid)';
    if (o.settled) return 'Bankful full hoa';
    return paymentLabel(o);
  }

  function buildCopyText(o) {
    if (!o) return '';
    var q = Math.max(1, Number(o.cardQty || 1));
    var accessory = [];
    if (o.card) accessory.push('Thiệp: ' + (o.cardText || '') + ' (' + vnd(q * 10000) + ')');
    if (o.banner) {
      var bq = Math.max(1, Number(o.bannerQty || 1));
      accessory.push('Banner ×' + bq + ': ' + (o.bannerText || '') + ' (' + vnd(bq * 35000) + ')');
    }
    if (Number(o.charmFee)) accessory.push('Charm: ' + (o.charmText || '') + ' (' + vnd(o.charmFee) + ')');
    if (Number(o.paperFee)) accessory.push('Thay giấy: ' + (o.paperText || '') + ' (' + vnd(o.paperFee) + ')');
    var out = [
      'THÔNG TIN ĐƠN HÀNG',
      'Khách hàng: ' + (o.customer || ''),
      'SĐT: ' + (o.phone || ''),
      'Nhận: ' + dateVN(o.date) + (o.time ? ' · ' + timeVN(o.time) : ''),
      '',
      'MẪU HOA',
      o.flower || ''
    ];
    if (String(o.note || '').trim()) out.push('Note: ' + o.note);
    if (String(o.tagNoteFree || '').trim()) out.push('Tag note free: ' + o.tagNoteFree);
    if (accessory.length) out = out.concat(['', 'PHỤ KIỆN']).concat(accessory);
    out = out.concat([
      '',
      'GIAO NHẬN',
      o.shipping || '',
      o.address ? 'Địa chỉ: ' + o.address : '',
      '',
      'THANH TOÁN',
      'Tiền hoa: ' + vnd(o.flowerTotal !== undefined ? o.flowerTotal : o.totalDue),
      'Thanh toán: ' + (o.payment || paymentLabel(o))
    ]);
    return out
      .filter(function (x, i, a) {
        return x !== '' || a[i - 1] !== '';
      })
      .join('\n')
      .trim();
  }

  function resolveSale(rawSale, usersList) {
    var k = saleKey(rawSale);
    if (!k) return { username: '', displayName: 'Chưa gán', known: false, ambiguous: false };
    var i;
    for (i = 0; i < usersList.length; i++) {
      if (saleKey(usersList[i].username) === k) {
        return { username: usersList[i].username, displayName: usersList[i].name, known: true, ambiguous: false };
      }
    }
    for (i = 0; i < usersList.length; i++) {
      if (saleKey(usersList[i].name) === k) {
        return { username: usersList[i].username, displayName: usersList[i].name, known: true, ambiguous: false };
      }
    }
    return { username: '', displayName: clean(rawSale) || 'Chưa gán', known: false, ambiguous: false };
  }

  function extractDepositAmount(payment) {
    var raw = clean(payment);
    if (!raw) return null;
    var n = norm(raw);
    if (/chua|full|du tien hoa|toan bo don|da tt|thanh toan du/.test(n)) return null;
    if (!/(?:coc|da thanh toan)/.test(n)) return null;
    var m = n.replace(/\s/g, '').match(/([0-9.,]+)(k|tr|trieu)?/);
    if (!m) return null;
    var v = rawNum(m[1]);
    if (m[2] === 'tr' || m[2] === 'trieu') v *= 1000000;
    else if (m[2] === 'k') v *= 1000;
    return v;
  }

  /* ========================== STORE STATE ========================== */
  var TODAY = todayISO();
  var MONTH = TODAY.slice(0, 7);
  var EARLY_DAY = MONTH + (TODAY.slice(8, 10) === '02' ? '-03' : '-02');

  var state = {
    role: 'ADMIN',
    user: Object.assign({}, INITIAL_USERS[0]),
    module: 'dashboard',
    datasetSize: 12,
    effects: 'full',
    theme: 'jade-2027',
    simState: 'normal', // 'normal' | 'loading' | 'empty' | 'error'
    privacy: { revenue: false, average: false, debt: false, staff: false },
    filters: {
      dashboard: { start: TODAY, end: TODAY },
      production: { date: TODAY, start: TODAY, end: TODAY, q: '', searchWithinRange: false, statusTab: 'Chờ bó' },
      orders: { start: TODAY, end: TODAY, q: '', searchWithinRange: false, statusTab: 'Tất cả', view: 'hybrid', page: 1, pageSize: 60 },
      debt: { start: TODAY, end: TODAY, sale: '' },
      payment: { status: 'PENDING', allPending: true, start: TODAY, end: TODAY, page: 1, pageSize: 20 },
      kpi: { month: MONTH },
      flowers: { date: TODAY, start: TODAY, end: TODAY }
    },
    prodSelected: new Set(),
    paySelected: new Set(),
    users: INITIAL_USERS.map(function (u) { return Object.assign({}, u); }),
    orders: [],
    settlements: [],
    penalties: [],
    nextSeq: 100
  };

  var listeners = new Set();

  function loadPrivacyForUser(username) {
    var prefs = { revenue: false, average: false, debt: false, staff: false };
    try {
      var saved = JSON.parse(localStorage.getItem('mee-hybrid-privacy:' + username) || '{}');
      ['revenue', 'average', 'debt', 'staff'].forEach(function (k) {
        prefs[k] = saved[k] === true;
      });
    } catch (_) {}
    state.privacy = prefs;
  }

  function savePrivacyForUser(username) {
    try {
      localStorage.setItem('mee-hybrid-privacy:' + username, JSON.stringify(state.privacy));
    } catch (_) {}
  }

  function notify() {
    var snap = getState();
    listeners.forEach(function (fn) {
      try {
        fn(snap);
      } catch (err) {
        console.error('[MEE_HYBRID.store listener error]', err);
      }
    });
  }

  function findSettlementForOrder(orderId) {
    var best = null;
    for (var i = 0; i < state.settlements.length; i++) {
      var s = state.settlements[i];
      if (s.orderId === orderId) {
        if (!best || String(s.createdAt || '') > String(best.createdAt || '')) {
          best = s;
        }
      }
    }
    return best;
  }

  function decorate(row, userOverride) {
    if (!row) return null;
    var activeUser = userOverride || state.user;
    var settlement = findSettlementForOrder(row.id);
    var cQty = cardQtyOf(row);
    var bQty = bannerQtyOf(row);
    var cFee = cQty * 10000;
    var bFee = bQty * 35000;
    var charmFee = rawNum(row.charmFee);
    var paperFee = rawNum(row.paperFee);
    var vat = rawNum(row.vat);
    var acc = cFee + bFee + charmFee + paperFee;
    var hasAccessories = acc > 0;
    var ship = isShop(row.shipping) && row.shipConfirmed ? rawNum(row.shipFee) : 0;
    var flowerTotal = rawNum(row.flowerTotal);
    var base = flowerTotal + acc + vat;
    var totalDue = base + ship;
    var fullPaid = !!row.fullPaid;
    var settled = !!row.settled;
    var verified = settled || fullPaid;
    var paid = fullPaid
      ? rawNum(row.fullPaidTotal) || totalDue
      : paidAmount(row.payment, flowerTotal, settled ? totalDue : 0);
    var ss = fullPaid ? 'AUTO_FULL_PAID' : settlement ? settlement.status : (row.settlementStatus || 'NONE');
    var locked = (settled && !fullPaid) || ss === 'PENDING' || ss === 'APPROVED';
    var isDeleted = !!row.isDeleted;
    var canon = resolveSale(row.sale, state.users);
    var owner = canon.known && !canon.ambiguous && saleKey(canon.username) === saleKey(activeUser.username);
    var orderType = clean(row.orderType) || 'STANDARD';
    var isWalkIn = orderType === 'WALK_IN';
    var wiPay = clean(row.walkInPaymentMethod).toUpperCase();
    var walkInCash = isWalkIn && wiPay === 'CASH';
    var walkInTransfer = isWalkIn && wiPay === 'TRANSFER';
    var status = fulfillmentStatus(row.status, row.shipping);
    var canEdit = !isDeleted && !locked && (activeUser.role !== 'SALE' || owner);
    var canDelete = !isDeleted && (activeUser.role === 'ADMIN' || owner);
    var canShip = !isDeleted && !locked;
    var canOperate = !isDeleted && !locked && (activeUser.role === 'ADMIN' || activeUser.role === 'THO_OPS');
    var canSubmitSettlement = owner && !locked && !fullPaid && status === 'Đã giao' && !isDeleted && !walkInCash;

    var images = Array.isArray(row.images) ? row.images.slice() : makeImgs(row.imageKeys || []);
    var previewUrls = images.map(function (img) { return img.thumb; });
    var imageUrls = images.map(function (img) { return img.full; });
    var fullPaidBillUrls = Array.isArray(row.fullPaidBillUrls) ? row.fullPaidBillUrls.slice() : [];
    var unverifiedBillUrls = Array.isArray(row.unverifiedBillUrls) ? row.unverifiedBillUrls.slice() : [];
    var createdBy = clean(row.createdBy || canon.username);
    var createdByName = createdBy ? resolveSale(createdBy, state.users).displayName : '';
    var debt = verified ? 0 : Math.max(0, totalDue - paid);

    var accPills = [];
    if (row.card) accPills.push('Thiệp' + (cQty > 1 ? ' ×' + cQty : ''));
    if (row.banner) accPills.push('Banner' + (bQty > 1 ? ' ×' + bQty : ''));
    if (charmFee > 0) accPills.push('Charm');
    if (paperFee > 0) accPills.push('Thay giấy');
    if (vat > 0) accPills.push('VAT');

    return {
      id: row.id,
      updatedAt: row.updatedAt || (TODAY + 'T07:00:00+07:00'),
      customer: clean(row.customer) || (isWalkIn ? 'Khách vãng lai' : ''),
      phone: clean(row.phone),
      date: row.date,
      time: timeVN(row.time),
      flower: clean(row.flower),
      bouquetSummary: clean(row.bouquetSummary),
      images: images,
      previewUrls: previewUrls,
      imageUrls: imageUrls,
      driveUrls: previewUrls,
      note: clean(row.note),
      tagNoteFree: clean(row.tagNoteFree),
      orderSource: clean(row.orderSource),
      orderType: orderType,
      isWalkIn: isWalkIn,
      walkInPaymentMethod: wiPay,
      walkInPaymentStatus: walkInCash
        ? 'CASH_RECORDED'
        : walkInTransfer
        ? verified
          ? 'TRANSFER_VERIFIED'
          : ss === 'PENDING'
          ? 'TRANSFER_PENDING_CHECK'
          : 'TRANSFER_UNVERIFIED'
        : '',
      kpiEligible: !isWalkIn && verified,
      createdBy: createdBy,
      createdByName: createdByName,
      shipping: clean(row.shipping),
      address: clean(row.address),
      flowerTotal: flowerTotal,
      payment: clean(row.payment),
      paid: paid,
      sale: canon.displayName,
      saleUsername: canon.username,
      saleAmbiguous: !!canon.ambiguous,
      settled: settled,
      fullPaid: fullPaid,
      fullPaidTotal: rawNum(row.fullPaidTotal),
      fullPaidBillUrls: fullPaidBillUrls,
      unverifiedBillUrls: unverifiedBillUrls,
      fullPaidBy: clean(row.fullPaidBy),
      fullPaidAt: row.fullPaidAt || null,
      fullPaidInvalidatedAt: row.fullPaidInvalidatedAt || null,
      fullPaidInvalidatedReason: clean(row.fullPaidInvalidatedReason),
      paymentVerified: verified,
      verificationMode: fullPaid ? 'FULL_PAID_AUTO' : settled ? 'PAYMENT_CHECK' : '',
      status: status,
      attention: clean(row.attention),
      shipFee: rawNum(row.shipFee),
      shipConfirmed: !!row.shipConfirmed,
      shipFeePending: isShop(row.shipping) && !row.shipConfirmed,
      card: !!row.card,
      cardQty: cQty,
      cardFee: cFee,
      cardText: clean(row.cardText),
      banner: !!row.banner,
      bannerQty: bQty,
      bannerText: clean(row.bannerText),
      charmFee: charmFee,
      charmText: clean(row.charmText),
      paperFee: paperFee,
      paperText: clean(row.paperText),
      vat: vat,
      accessoryTotal: acc,
      accessoryPills: accPills,
      totalDue: totalDue,
      debt: debt,
      hasAccessories: hasAccessories,
      settlementStatus: ss,
      settlementRequestId: settlement ? settlement.requestId : '',
      settlementReason: settlement ? clean(settlement.reason) : '',
      locked: locked,
      isDeleted: isDeleted,
      deletedAt: row.deletedAt || null,
      deletedBy: clean(row.deletedBy),
      deletedByRole: clean(row.deletedByRole),
      deletedReason: clean(row.deletedReason),
      deletedReasonCode: clean(row.deletedReasonCode),
      restoredAt: row.restoredAt || null,
      restoredBy: clean(row.restoredBy),
      deletionHistory: Array.isArray(row.deletionHistory) ? row.deletionHistory.slice() : [],
      canEdit: canEdit,
      canDelete: canDelete,
      canShip: canShip,
      canOperate: canOperate,
      canSubmitSettlement: canSubmitSettlement,
      detailLoaded: true
    };
  }

  /* ========================== DETERMINISTIC DATASET ========================== */
  function buildCoreDataset() {
    var baseOrders = [
      // 1. Minh Anh: 3 bó, 3 photos, ALL accessories (Note + Tag + Thiệp + Banner + Charm + Thay giấy + VAT + Ship + Full Paid + Bill)
      {
        id: 'MEE-270129-A01',
        customer: 'Minh Anh',
        phone: '0908 412 889',
        date: TODAY,
        time: '08:30',
        status: 'Chờ bó',
        attention: 'near',
        shipping: 'Shop book ship',
        address: 'Sảnh lễ tân Deutsches Haus, 33 Lê Duẩn, Q.1, TP.HCM',
        sale: 'Huỳnh Xuyến',
        orderSource: 'Zalo',
        bouquetSummary: '3 bó',
        flower: '3 bó hồng Ecuador đỏ rượu phối đào đông & địa lan vàng',
        note: 'Giao sảnh lễ tân tòa nhà Deutsches Haus, gọi trước 15 phút khi tới nơi.',
        tagNoteFree: 'Chúc mừng năm mới Đinh Mùi 2027 · An khang thịnh vượng',
        card: true,
        cardQty: 2,
        cardText: 'Kính chúc Ban Giám đốc năm mới Đinh Mùi vạn sự hanh thông.',
        banner: true,
        bannerQty: 1,
        bannerText: 'Tân Xuân Như Ý 2027',
        charmFee: 40000,
        charmText: 'Charm cánh bướm ánh vàng',
        paperFee: 50000,
        paperText: 'Giấy Hàn Quốc lụa ngà viền nhũ',
        vat: 200000,
        shipFee: 45000,
        shipConfirmed: true,
        flowerTotal: 4050000,
        payment: 'Đã thanh toán toàn bộ đơn',
        fullPaid: true,
        fullPaidTotal: 4440000,
        fullPaidBillUrls: ['assets/thumbs/bill-sample-1.svg'],
        fullPaidBy: 'huynhxuyen',
        fullPaidAt: TODAY + 'T07:45:00+07:00',
        settled: false,
        images: makeImgs(['01', '02', '09'])
      },
      // 2. Mismatch: 2 bó with 4 photos + Shop book ship with shipFeePending
      {
        id: 'MEE-270129-A02',
        customer: 'Chị Thảo Vy',
        phone: '0918 224 551',
        date: TODAY,
        time: '09:00',
        status: 'Chờ bó',
        shipping: 'Shop book ship',
        address: '118 Pasteur, P. Bến Nghé, Q.1, TP.HCM',
        sale: 'Huỳnh Lan',
        orderSource: 'Page/IG',
        bouquetSummary: '2 bó',
        flower: '2 bó hồng Ecuador phối tầm xuân đỏ & địa lan',
        note: 'Chụp ảnh góc sáng gửi Zalo khách duyệt trước khi giao.',
        tagNoteFree: '',
        card: true,
        cardQty: 1,
        cardText: 'Chúc mừng tân gia đại cát — vạn sự hanh thông',
        banner: false,
        charmFee: 0,
        paperFee: 0,
        vat: 0,
        shipFee: 0,
        shipConfirmed: false,
        flowerTotal: 3200000,
        payment: 'Đã cọc 2.000.000 đ',
        fullPaid: false,
        settled: false,
        images: makeImgs(['01', '02', '09', '07'])
      },
      // 3. Mismatch: 3 bó with 1 photo + zero accessories + Ghé lấy
      {
        id: 'MEE-270129-A03',
        customer: 'Anh Minh Quân',
        phone: '0913 772 304',
        date: TODAY,
        time: '09:30',
        status: 'Chờ bó',
        shipping: 'Ghé lấy',
        address: '',
        sale: 'Pu',
        orderSource: 'Threads',
        bouquetSummary: '3 bó',
        flower: '3 bó tulip hồng pastel Hà Lan & mao lương trắng',
        note: '',
        tagNoteFree: '',
        card: false,
        banner: false,
        charmFee: 0,
        paperFee: 0,
        vat: 0,
        shipFee: 0,
        shipConfirmed: false,
        flowerTotal: 2450000,
        payment: 'Chưa thanh toán (0 đ)',
        fullPaid: false,
        settled: false,
        images: makeImgs(['03'])
      },
      // 4. Khách tự book (no address) + C Mụi order (hidden in KPI for non-Admin/non-cmui)
      {
        id: 'MEE-270129-A04',
        customer: 'Cô Lan Hương',
        phone: '0989 205 117',
        date: TODAY,
        time: '10:15',
        status: 'Chờ bó',
        shipping: 'Khách tự book',
        address: '',
        sale: 'C Mụi',
        orderSource: 'Khách ghé tiệm',
        bouquetSummary: '1 chậu',
        flower: '1 chậu lan hồ điệp trắng 7 cành chậu gốm men ngọc',
        note: 'Bọc lưới bảo vệ cành kỹ trước khi bàn giao shipper.',
        tagNoteFree: '',
        card: false,
        banner: false,
        charmFee: 0,
        paperFee: 0,
        vat: 0,
        shipFee: 0,
        shipConfirmed: false,
        flowerTotal: 2900000,
        payment: 'Đã cọc 1.500.000 đ',
        fullPaid: false,
        settled: false,
        images: makeImgs(['06'])
      },
      // 5. Shop book ship with shipFeePending + late/overdue attention
      {
        id: 'MEE-270129-B01',
        customer: 'Anh Hoàng Nam',
        phone: '0909 551 940',
        date: TODAY,
        time: '07:30',
        status: 'Chờ giao',
        attention: 'late',
        shipping: 'Shop book ship',
        address: '42 Nguyễn Huệ, P. Bến Nghé, Q.1, TP.HCM',
        sale: 'Huỳnh Xuyến',
        orderSource: 'Google Map',
        bouquetSummary: '1 kệ',
        flower: '1 kệ hoa hướng dương khai xuân phối địa lan',
        note: 'Giao cổng phụ thang hàng bảo vệ tòa nhà.',
        tagNoteFree: '',
        card: false,
        banner: true,
        bannerQty: 1,
        bannerText: 'Khai Xuân Đắc Lộc — 2027',
        charmFee: 0,
        paperFee: 0,
        vat: 0,
        shipFee: 0,
        shipConfirmed: false,
        flowerTotal: 1950000,
        payment: 'Đã cọc 1.035.000 đ',
        fullPaid: false,
        settled: false,
        images: makeImgs(['07', '02'])
      },
      // 6. Bankful full hoa (paid flowerTotal, still owes accessories) + Khách tự book (no address)
      {
        id: 'MEE-270129-B02',
        customer: 'Chị Bảo Trân',
        phone: '0918 044 762',
        date: TODAY,
        time: '11:00',
        status: 'Chờ giao',
        shipping: 'Khách tự book',
        address: '',
        sale: 'Pu',
        orderSource: 'TikTok',
        bouquetSummary: '2 bó',
        flower: '2 bó hồng Ohara kem dâu phối cẩm tú cầu & tulip',
        note: 'Tách riêng 2 túi giấy trong suốt, bọc ẩm kỹ phần gốc.',
        tagNoteFree: '',
        card: true,
        cardQty: 2,
        cardText: 'Happy New Year 2027',
        banner: false,
        charmFee: 40000,
        charmText: 'Charm nơ ngọc trai',
        paperFee: 0,
        vat: 0,
        shipFee: 0,
        shipConfirmed: false,
        flowerTotal: 1480000,
        payment: 'Đã thanh toán đủ tiền hoa (Full)',
        fullPaid: false,
        settled: false,
        images: makeImgs(['05', '03', '04'])
      },
      // 7. Ghé lấy + Full Paid + Ambiguous flower description for Nguyên liệu 'Cần rà soát'
      {
        id: 'MEE-270129-C01',
        customer: 'Chị Khánh Linh',
        phone: '0932 109 644',
        date: TODAY,
        time: '13:30',
        status: 'Chờ lấy',
        shipping: 'Ghé lấy',
        address: '',
        sale: 'Huỳnh Xuyến',
        orderSource: 'Page/IG',
        bouquetSummary: '1 bó',
        flower: '1 bó tone trắng kem sang trọng thiết kế riêng theo gu tiệm',
        note: '',
        tagNoteFree: 'Chúc mừng năm mới Bình An',
        card: false,
        banner: false,
        charmFee: 0,
        paperFee: 0,
        vat: 0,
        shipFee: 0,
        shipConfirmed: false,
        flowerTotal: 1750000,
        payment: 'Đã thanh toán toàn bộ đơn',
        fullPaid: true,
        fullPaidTotal: 1750000,
        fullPaidBillUrls: ['assets/thumbs/bill-sample-1.svg'],
        fullPaidBy: 'huynhxuyen',
        fullPaidAt: TODAY + 'T09:10:00+07:00',
        settled: false,
        images: makeImgs(['10', '03'])
      },
      // 8. Đã giao + locked (settlement APPROVED)
      {
        id: 'MEE-270129-D01',
        customer: 'Công ty TNHH An Gia',
        phone: '028 3829 7700',
        date: TODAY,
        time: '07:15',
        status: 'Đã giao',
        shipping: 'Shop book ship',
        address: 'Tầng 12, Saigon Centre, 65 Lê Lợi, Q.1, TP.HCM',
        sale: 'Huỳnh Lan',
        orderSource: 'Zalo',
        bouquetSummary: '2 lẵng',
        flower: '2 lẵng địa lan vàng phối hồng Ecuador đỏ rượu',
        note: 'Xuất hóa đơn điện tử gửi email kế toán.',
        tagNoteFree: '',
        card: false,
        banner: true,
        bannerQty: 2,
        bannerText: 'Công Ty TNHH An Gia Chúc Mừng Tân Xuân',
        charmFee: 0,
        paperFee: 0,
        vat: 368000,
        shipFee: 60000,
        shipConfirmed: true,
        flowerTotal: 4600000,
        payment: 'Đã tất toán',
        fullPaid: false,
        settled: true,
        settlementStatus: 'APPROVED',
        images: makeImgs(['01', '02'])
      },
      // 9. Đã giao + owner Pu + eligible for settlement (canSubmitSettlement: true when Pu)
      {
        id: 'MEE-270129-D02',
        customer: 'Chị Ngọc Diệp',
        phone: '0938 619 520',
        date: TODAY,
        time: '14:00',
        status: 'Đã giao',
        shipping: 'Shop book ship',
        address: '25 Thảo Điền, P. Thảo Điền, TP. Thủ Đức, TP.HCM',
        sale: 'Pu',
        orderSource: 'Zalo',
        bouquetSummary: '1 giỏ',
        flower: '1 giỏ mẫu đơn hồng phối cẩm tú cầu & thanh liễu',
        note: '',
        tagNoteFree: '',
        card: true,
        cardQty: 1,
        cardText: 'Chúc mừng năm mới vạn sự cát tường',
        banner: false,
        charmFee: 0,
        paperFee: 0,
        vat: 0,
        shipFee: 40000,
        shipConfirmed: true,
        flowerTotal: 1620000,
        payment: 'Đã cọc 850.000 đ',
        fullPaid: false,
        settled: false,
        images: makeImgs(['05', '10'])
      },
      // 10. Đã giao + Payment Check PENDING request with billUrls (locked)
      {
        id: 'MEE-270129-D03',
        customer: 'Anh Đức Thịnh',
        phone: '0902 889 125',
        date: TODAY,
        time: '10:45',
        status: 'Đã giao',
        shipping: 'Ghé lấy',
        address: '',
        sale: 'Huỳnh Xuyến',
        orderSource: 'Zalo',
        bouquetSummary: '1 bình',
        flower: '1 bình ly kép trắng phối tuyết mai cao 70cm',
        note: 'Khách ghé lấy đúng giờ, chuẩn bị túi kraft lớn.',
        tagNoteFree: '',
        card: false,
        banner: false,
        charmFee: 0,
        paperFee: 0,
        vat: 0,
        shipFee: 0,
        shipConfirmed: false,
        flowerTotal: 1450000,
        payment: 'Đã cọc 500.000 đ',
        fullPaid: false,
        settled: false,
        settlementStatus: 'PENDING',
        images: makeImgs(['08'])
      },
      // 11. WALK_IN CASH
      {
        id: 'MEE-270129-W01',
        customer: 'Khách vãng lai',
        phone: '',
        date: TODAY,
        time: '11:20',
        status: 'Đã giao',
        shipping: 'Ghé lấy',
        address: '',
        sale: 'C Mụi',
        orderSource: 'Khách ghé tiệm',
        orderType: 'WALK_IN',
        walkInPaymentMethod: 'CASH',
        createdBy: 'thohoa01',
        bouquetSummary: '1 bó',
        flower: '1 bó hồng Ecuador 12 bông mua trực tiếp tại tiệm',
        note: '',
        tagNoteFree: '',
        card: false,
        banner: false,
        charmFee: 0,
        paperFee: 0,
        vat: 0,
        shipFee: 0,
        shipConfirmed: false,
        flowerTotal: 450000,
        payment: 'Đã thanh toán 450.000 đ (Tiền mặt - Khách vãng lai)',
        fullPaid: false,
        settled: false,
        images: makeImgs(['01'])
      },
      // 12. WALK_IN TRANSFER unverified with unverifiedBillUrls
      {
        id: 'MEE-270129-W02',
        customer: 'Khách vãng lai',
        phone: '',
        date: TODAY,
        time: '12:10',
        status: 'Đã giao',
        shipping: 'Ghé lấy',
        address: '',
        sale: 'C Mụi',
        orderSource: 'Khách ghé tiệm',
        orderType: 'WALK_IN',
        walkInPaymentMethod: 'TRANSFER',
        createdBy: 'pu',
        bouquetSummary: '1 giỏ',
        flower: '1 giỏ tầm xuân đỏ phối cát tường tại tiệm',
        note: 'Khách quét QR tại quầy, chờ đối soát bill.',
        tagNoteFree: '',
        card: false,
        banner: false,
        charmFee: 0,
        paperFee: 0,
        vat: 0,
        shipFee: 0,
        shipConfirmed: false,
        flowerTotal: 680000,
        payment: 'Đã thanh toán 680.000 đ (Chuyển khoản - Khách vãng lai)',
        fullPaid: false,
        settled: false,
        unverifiedBillUrls: ['assets/thumbs/bill-sample-2.svg'],
        images: makeImgs(['09'])
      }
    ];

    // Earlier-in-month settled orders so KPI cards & Full Paid report have realistic monthly progress even at count=12
    var monthlyHistoryOrders = [
      {
        id: 'MEE-MONTH-K01',
        customer: 'Tập đoàn Minh Long',
        phone: '028 3811 2233',
        date: EARLY_DAY,
        time: '09:00',
        status: 'Đã giao',
        shipping: 'Shop book ship',
        address: '17 Bà Huyện Thanh Quan, Q.3, TP.HCM',
        sale: 'Huỳnh Xuyến',
        orderSource: 'Zalo',
        bouquetSummary: '4 lẵng',
        flower: '4 lẵng địa lan vàng phối hồng Ecuador & đào đông',
        note: '',
        tagNoteFree: '',
        card: true,
        cardQty: 4,
        cardText: 'Chúc mừng năm mới đại thắng',
        banner: false,
        charmFee: 0,
        paperFee: 0,
        vat: 0,
        shipFee: 80000,
        shipConfirmed: true,
        flowerTotal: 34200000,
        payment: 'Đã tất toán',
        fullPaid: false,
        settled: true,
        settlementStatus: 'APPROVED',
        images: makeImgs(['02', '01'])
      },
      {
        id: 'MEE-MONTH-K02',
        customer: 'Chị Mỹ Duyên',
        phone: '0901 667 889',
        date: EARLY_DAY,
        time: '10:30',
        status: 'Đã giao',
        shipping: 'Ghé lấy',
        address: '',
        sale: 'Pu',
        orderSource: 'Page/IG',
        bouquetSummary: '2 bó',
        flower: '2 bó mẫu đơn hồng & tulip pastel',
        note: '',
        tagNoteFree: '',
        card: false,
        banner: false,
        charmFee: 0,
        paperFee: 0,
        vat: 0,
        shipFee: 0,
        shipConfirmed: false,
        flowerTotal: 19500000,
        payment: 'Đã thanh toán toàn bộ đơn',
        fullPaid: true,
        fullPaidTotal: 19500000,
        fullPaidBillUrls: ['assets/thumbs/bill-sample-1.svg'],
        fullPaidBy: 'pu',
        fullPaidAt: EARLY_DAY + 'T10:35:00+07:00',
        settled: false,
        images: makeImgs(['10', '03'])
      },
      {
        id: 'MEE-MONTH-K03',
        customer: 'Công ty Kiến Á',
        phone: '028 3999 1000',
        date: EARLY_DAY,
        time: '14:00',
        status: 'Đã giao',
        shipping: 'Shop book ship',
        address: '89 Nguyễn Đình Chiểu, Q.3, TP.HCM',
        sale: 'C Mụi',
        orderSource: 'Khách ghé tiệm',
        bouquetSummary: '3 chậu',
        flower: '3 chậu lan hồ điệp trắng 7 cành',
        note: '',
        tagNoteFree: '',
        card: false,
        banner: false,
        charmFee: 0,
        paperFee: 0,
        vat: 0,
        shipFee: 70000,
        shipConfirmed: true,
        flowerTotal: 12800000,
        payment: 'Đã tất toán',
        fullPaid: false,
        settled: true,
        settlementStatus: 'APPROVED',
        images: makeImgs(['06'])
      }
    ];

    // Admin Trash soft-deleted orders (including 1 with paid > 0 for payment audit)
    var trashOrders = [
      {
        id: 'MEE-270129-X01',
        customer: 'Chị Thanh Hà',
        phone: '0903 771 802',
        date: TODAY,
        time: '15:00',
        status: 'Chờ bó',
        shipping: 'Ghé lấy',
        address: '',
        sale: 'Pu',
        orderSource: 'Zalo',
        bouquetSummary: '1 bó',
        flower: '1 bó cát tường trắng phối baby',
        note: '',
        tagNoteFree: '',
        card: false,
        banner: false,
        charmFee: 0,
        paperFee: 0,
        vat: 0,
        shipFee: 0,
        shipConfirmed: false,
        flowerTotal: 1100000,
        payment: 'Chưa thanh toán (0 đ)',
        fullPaid: false,
        settled: false,
        isDeleted: true,
        deletedAt: TODAY + 'T08:40:00+07:00',
        deletedBy: 'pu',
        deletedByRole: 'SALE',
        deletedReasonCode: 'CUSTOMER_CANCELLED',
        deletedReason: 'Khách hủy đơn',
        deletionHistory: [
          {
            id: 'DEL-01',
            eventType: 'DELETE',
            actorUsername: 'pu',
            actorName: 'Pu',
            actorRole: 'SALE',
            reasonCode: 'CUSTOMER_CANCELLED',
            reason: 'Khách hủy đơn',
            occurredAt: TODAY + 'T08:40:00+07:00'
          }
        ],
        images: makeImgs(['09'])
      },
      {
        id: 'MEE-270129-X02',
        customer: 'Anh Quốc Bảo',
        phone: '0907 441 923',
        date: TODAY,
        time: '16:15',
        status: 'Chờ bó',
        shipping: 'Shop book ship',
        address: '72 Lê Thánh Tôn, Q.1, TP.HCM',
        sale: 'Huỳnh Lan',
        orderSource: 'Page/IG',
        bouquetSummary: '2 bó',
        flower: '2 bó hồng Ecuador đỏ rượu',
        note: '',
        tagNoteFree: '',
        card: false,
        banner: false,
        charmFee: 0,
        paperFee: 0,
        vat: 0,
        shipFee: 0,
        shipConfirmed: false,
        flowerTotal: 2200000,
        payment: 'Đã cọc 1.200.000 đ',
        fullPaid: false,
        settled: false,
        isDeleted: true,
        deletedAt: TODAY + 'T09:15:00+07:00',
        deletedBy: 'khanhadmin',
        deletedByRole: 'ADMIN',
        deletedReasonCode: 'CREATED_BY_MISTAKE',
        deletedReason: 'Tạo nhầm đơn',
        deletionHistory: [
          {
            id: 'DEL-02',
            eventType: 'DELETE',
            actorUsername: 'khanhadmin',
            actorName: 'Tạ Vũ Gia Khanh',
            actorRole: 'ADMIN',
            reasonCode: 'CREATED_BY_MISTAKE',
            reason: 'Tạo nhầm đơn',
            occurredAt: TODAY + 'T09:15:00+07:00'
          }
        ],
        images: makeImgs(['01'])
      }
    ];

    return {
      todayOrders: baseOrders,
      monthlyHistoryOrders: monthlyHistoryOrders,
      trashOrders: trashOrders
    };
  }

  var SYNTH_NAMES = [
    'Chị Mai Phương', 'Anh Tuấn Kiệt', 'Chị Thanh Trúc', 'Anh Quang Huy',
    'Cô Kim Chi', 'Chị Hải Yến', 'Anh Nhật Minh', 'Chị Tường Vi',
    'Anh Gia Huy', 'Chị Ngọc Hân', 'Bà Thu Thủy', 'Anh Khắc Tiệp',
    'Chị Đan Thanh', 'Anh Phúc Thịnh', 'Chị Xuân Nghi', 'Công ty Phương Nam',
    'Chị Yến Nhi', 'Anh Quốc Trung', 'Chị Hồng Nhung', 'Anh Tiến Dũng'
  ];
  var SYNTH_FLOWERS = [
    { desc: 'bó hồng Ecuador đỏ rượu phối đào đông', unit: 'bó', keys: ['01', '09'] },
    { desc: 'giỏ địa lan vàng Tết chậu gốm', unit: 'giỏ', keys: ['02'] },
    { desc: 'bó tulip hồng pastel & mao lương trắng', unit: 'bó', keys: ['03', '04'] },
    { desc: 'giỏ cẩm tú cầu xanh phối hồng Ohara', unit: 'giỏ', keys: ['05', '10'] },
    { desc: 'chậu lan hồ điệp trắng 7 cành', unit: 'chậu', keys: ['06'] },
    { desc: 'kệ hoa hướng dương khai xuân', unit: 'kệ', keys: ['07', '02'] },
    { desc: 'bình ly kép trắng phối tuyết mai', unit: 'bình', keys: ['08'] },
    { desc: 'giỏ tầm xuân đỏ & cát tường', unit: 'giỏ', keys: ['09', '01'] },
    { desc: 'bó mẫu đơn hồng & thanh liễu', unit: 'bó', keys: ['10', '03'] }
  ];
  var SYNTH_ADDRS = [
    '19 Nguyễn Trãi, Q.1, TP.HCM',
    '245 Hai Bà Trưng, Q.3, TP.HCM',
    '88 Xuân Thủy, Thảo Điền, TP. Thủ Đức',
    '102 Phan Xích Long, Phú Nhuận, TP.HCM',
    '15 Lê Lợi, Bến Nghé, Q.1, TP.HCM',
    '310 Võ Văn Tần, Q.3, TP.HCM'
  ];
  var SYNTH_HOURS = [
    '07:45', '08:15', '08:45', '09:15', '09:45', '10:30', '11:15', '12:00',
    '13:15', '14:00', '14:45', '15:30', '16:15', '17:00', '18:00', '19:00'
  ];

  function generateDataset(size) {
    var count = Number(size) || 12;
    var core = buildCoreDataset();
    var all = core.todayOrders.slice();
    var salesCycle = ['Huỳnh Xuyến', 'Pu', 'Huỳnh Lan', 'C Mụi'];
    var sourcesCycle = ORDER_SOURCES;

    for (var i = all.length; i < count; i++) {
      var idx = i - core.todayOrders.length;
      var flowerItem = SYNTH_FLOWERS[idx % SYNTH_FLOWERS.length];
      var qtyBouquet = (idx % 3) + 1;
      var photoCount = ((idx + 2) % 4) + 1;
      var imgKeys = [];
      for (var p = 0; p < photoCount; p++) {
        imgKeys.push(String(((idx + p) % 10) + 1).padStart(2, '0'));
      }
      var shipping = SHIPPING_OPTIONS[idx % SHIPPING_OPTIONS.length];
      var rawStatus = idx % 4 === 0 ? 'Chờ bó' : idx % 4 === 1 ? 'Chờ giao' : idx % 4 === 2 ? 'Chờ lấy' : 'Đã giao';
      var status = rawStatus === 'Chờ lấy' && shipping !== 'Ghé lấy'
        ? 'Chờ giao'
        : rawStatus === 'Chờ giao' && shipping === 'Ghé lấy'
        ? 'Chờ lấy'
        : rawStatus;

      var flowerTotal = 650000 + ((idx * 175000) % 2800000);
      var hasCard = idx % 3 === 0;
      var hasBanner = idx % 5 === 0;
      var charmFee = idx % 7 === 0 ? 40000 : 0;
      var paperFee = idx % 9 === 0 ? 50000 : 0;
      var shipConfirmed = shipping === 'Shop book ship' && idx % 2 === 0;
      var shipFee = shipConfirmed ? 35000 + ((idx % 3) * 10000) : 0;
      var accTotal = (hasCard ? 10000 : 0) + (hasBanner ? 35000 : 0) + charmFee + paperFee;
      var totalDue = flowerTotal + accTotal + shipFee;
      var fullPaid = idx % 4 === 0;
      var settled = !fullPaid && status === 'Đã giao' && idx % 3 === 0;
      var isPendingSettle = !fullPaid && !settled && status === 'Đã giao' && idx % 6 === 1;
      var payment = fullPaid
        ? 'Đã thanh toán toàn bộ đơn'
        : settled
        ? 'Đã tất toán'
        : idx % 3 === 1
        ? 'Đã thanh toán đủ tiền hoa (Full)'
        : idx % 2 === 0
        ? 'Đã cọc ' + num(Math.round((flowerTotal * 0.55) / 1000) * 1000) + ' đ'
        : 'Chưa thanh toán (0 đ)';

      var cust = SYNTH_NAMES[idx % SYNTH_NAMES.length] + ' #' + (i + 1);
      var phone = '09' + String((10 + (idx % 89))).padStart(2, '0') + ' ' + String(100 + ((idx * 37) % 899)).padStart(3, '0') + ' ' + String(100 + ((idx * 53) % 899)).padStart(3, '0');

      all.push({
        id: 'MEE-270129-S' + String(i + 1).padStart(3, '0'),
        customer: cust,
        phone: phone,
        date: TODAY,
        time: SYNTH_HOURS[idx % SYNTH_HOURS.length],
        status: status,
        shipping: shipping,
        address: shipping === 'Shop book ship' ? SYNTH_ADDRS[idx % SYNTH_ADDRS.length] : '',
        sale: salesCycle[idx % salesCycle.length],
        orderSource: sourcesCycle[idx % sourcesCycle.length],
        bouquetSummary: qtyBouquet + ' ' + flowerItem.unit,
        flower: qtyBouquet + ' ' + flowerItem.desc,
        note: idx % 3 === 0 ? 'Gọi khách trước 15 phút khi tới nơi.' : '',
        tagNoteFree: idx % 4 === 1 ? 'Chúc mừng năm mới Tân Xuân 2027' : '',
        card: hasCard,
        cardQty: hasCard ? 1 : 0,
        cardText: hasCard ? 'Chúc mừng năm mới an khang thịnh vượng' : '',
        banner: hasBanner,
        bannerQty: hasBanner ? 1 : 0,
        bannerText: hasBanner ? 'Khai Xuân Đắc Lộc' : '',
        charmFee: charmFee,
        charmText: charmFee ? 'Charm lá vàng' : '',
        paperFee: paperFee,
        paperText: paperFee ? 'Giấy lụa cao cấp' : '',
        vat: 0,
        shipFee: shipFee,
        shipConfirmed: shipConfirmed,
        flowerTotal: flowerTotal,
        payment: payment,
        fullPaid: fullPaid,
        fullPaidTotal: fullPaid ? totalDue : 0,
        fullPaidBillUrls: fullPaid ? ['assets/thumbs/bill-sample-1.svg'] : [],
        settled: settled,
        settlementStatus: isPendingSettle ? 'PENDING' : settled ? 'APPROVED' : 'NONE',
        images: makeImgs(imgKeys)
      });
    }

    // Build settlement requests queue
    var settlements = [
      {
        requestId: 'SET-270129-001',
        orderId: 'MEE-270129-D03',
        saleUsername: 'huynhxuyen',
        saleName: 'Huỳnh Xuyến',
        flowerTotal: 1450000,
        accessoryTotal: 0,
        vat: 0,
        shipFee: 0,
        requiredAmount: 950000,
        billUrls: ['assets/thumbs/bill-sample-2.svg'],
        duplicateCount: 0,
        note: 'Khách đã chuyển khoản phần còn lại qua VIB.',
        status: 'PENDING',
        createdAt: TODAY + 'T10:55:00+07:00',
        adminUsername: '',
        adminName: '',
        reviewedAt: null,
        reason: ''
      },
      {
        requestId: 'SET-270129-000',
        orderId: 'MEE-270129-D01',
        saleUsername: 'huynhlan',
        saleName: 'Huỳnh Lan',
        flowerTotal: 4600000,
        accessoryTotal: 70000,
        vat: 368000,
        shipFee: 60000,
        requiredAmount: 5098000,
        billUrls: ['assets/thumbs/bill-sample-1.svg'],
        duplicateCount: 0,
        note: 'Đã nhận chuyển khoản công ty.',
        status: 'APPROVED',
        createdAt: TODAY + 'T07:35:00+07:00',
        adminUsername: 'khanhadmin',
        adminName: 'Tạ Vũ Gia Khanh',
        reviewedAt: TODAY + 'T07:45:00+07:00',
        reason: ''
      }
    ];

    all.forEach(function (o, idx) {
      if (o.settlementStatus === 'PENDING' && o.id !== 'MEE-270129-D03') {
        var reqAmt = Math.max(0, o.flowerTotal + accessoryTotalOf(o) + rawNum(o.vat) + (o.shipConfirmed ? rawNum(o.shipFee) : 0) - paidAmount(o.payment, o.flowerTotal, 0));
        settlements.push({
          requestId: 'SET-270129-' + String(idx + 10).padStart(3, '0'),
          orderId: o.id,
          saleUsername: resolveSale(o.sale, state.users).username,
          saleName: o.sale,
          flowerTotal: o.flowerTotal,
          accessoryTotal: accessoryTotalOf(o),
          vat: rawNum(o.vat),
          shipFee: o.shipConfirmed ? rawNum(o.shipFee) : 0,
          requiredAmount: reqAmt || o.flowerTotal,
          billUrls: ['assets/thumbs/bill-sample-2.svg'],
          duplicateCount: 0,
          note: 'Đã đối soát bill chuyển khoản.',
          status: 'PENDING',
          createdAt: TODAY + 'T' + o.time + ':00+07:00',
          adminUsername: '',
          adminName: '',
          reviewedAt: null,
          reason: ''
        });
      }
    });

    state.orders = all.concat(core.monthlyHistoryOrders, core.trashOrders);
    state.settlements = settlements;
    state.penalties = [
      {
        id: 'KPI-01',
        month: MONTH,
        saleUsername: 'pu',
        saleName: 'Pu',
        date: EARLY_DAY,
        type: 'FOLLOW_ORDER',
        points: 5,
        count: 1,
        totalPoints: 5,
        orderId: 'MEE-MONTH-K02',
        note: 'Quên báo shipper chụp ảnh tại sảnh'
      }
    ];
  }

  /* ========================== FLOWER INGREDIENT CLASSIFIER ========================== */
  function canonicalIngredientName(value) {
    var raw = clean(value).replace(/\s+/g, ' ');
    var n = norm(raw);
    if (!n) return '';
    if (/hong\s*(ecu|ecuador)|ecuador/.test(n)) return 'Hồng Ecuador';
    if (/chiet\s*xa/.test(n)) return 'Chiết xạ';
    if (/\b(ly|li|lily|lilies)\b/.test(n)) {
      if (/son\s*xanh/.test(n)) return /dam/.test(n) ? 'Ly sơn xanh đậm' : 'Ly sơn xanh';
      if (/xanh/.test(n) && /nhuom/.test(n)) return /dam/.test(n) ? 'Ly xanh nhuộm đậm' : 'Ly xanh nhuộm';
      if (/tim\s*pastel/.test(n)) return 'Ly tím pastel';
      if (/xanh\s*mint/.test(n)) return 'Ly xanh mint';
      if (/hong/.test(n)) return 'Ly hồng';
      if (/vang\s*cam/.test(n)) return 'Ly vàng cam';
      if (/kep/.test(n)) return 'Ly kép';
      return 'Ly';
    }
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  }

  function extractFlowersFromText(text) {
    var n = norm(text);
    var out = [];
    function add(name) {
      if (name && out.indexOf(name) < 0) out.push(name);
    }
    var lyMatches = clean(text).match(/(?:^|[\s,+;/])(?:ly|li|lily|lilies)\b(?:\s+(?:sơn|nhuộm|xanh|hồng|vàng|cam|kép|tím|pastel|mint|đậm))*/gi);
    (lyMatches || []).forEach(function (part) {
      add(canonicalIngredientName(part.trim()));
    });
    if (/hong\s*(ecu|ecuador)|ecuador/.test(n)) add('Hồng Ecuador');
    if (/ohara/.test(n)) add('Hồng Ohara');
    if (/dia\s*lan/.test(n)) add('Địa lan');
    if (/lan\s*ho\s*diep|ho\s*diep/.test(n)) add('Lan hồ điệp');
    if (/tulip/.test(n)) add('Tulip');
    if (/mao\s*luong/.test(n)) add('Mao lương');
    if (/cam\s*tu\s*cau/.test(n)) add('Cẩm tú cầu');
    if (/huong\s*duong/.test(n)) add('Hướng dương');
    if (/tuyet\s*mai/.test(n)) add('Tuyết mai');
    if (/tam\s*xuan/.test(n)) add('Tầm xuân');
    if (/cat\s*tuong/.test(n)) add('Cát tường');
    if (/mau\s*don/.test(n)) add('Mẫu đơn');
    if (/thanh\s*lieu/.test(n)) add('Thanh liễu');
    if (/dao\s*dong/.test(n)) add('Đào đông');
    if (/baby/.test(n)) add(/xanh/.test(n) ? 'Baby xanh' : 'Baby');
    if (/chiet\s*xa/.test(n)) add('Chiết xạ');
    if (/\b(phang|phan|carnation)\b/.test(n)) add('Hoa phăng');
    if (/dong\s*tien/.test(n)) add('Đồng tiền');
    return out;
  }

  /* ========================== QUERY HELPERS ========================== */
  function isoInRange(d, start, end) {
    var v = String(d || '');
    return !!v && (!start || v >= start) && (!end || v <= end);
  }

  function orderSearchMatches(o, q) {
    var nq = norm(q);
    if (!nq) return true;
    var hay = norm([o.id, o.customer, o.phone, o.flower, o.sale, o.note, o.tagNoteFree].join(' '));
    return hay.indexOf(nq) >= 0;
  }

  function sortByDateTimeAsc(a, b) {
    var ak = String(a.date || '') + ' ' + String(a.time || '');
    var bk = String(b.date || '') + ' ' + String(b.time || '');
    return ak < bk ? -1 : ak > bk ? 1 : String(a.id).localeCompare(String(b.id));
  }

  function getAllowedModules(roleOverride) {
    var r = roleOverride || state.role;
    return (ROLE_MODULES[r] || ROLE_MODULES.SALE).slice();
  }

  function isModuleAllowed(mod, roleOverride) {
    return getAllowedModules(roleOverride).indexOf(mod) >= 0;
  }

  function getDefaultModule(roleOverride) {
    var r = roleOverride || state.role;
    return ROLE_DEFAULT_MODULE[r] || 'orders';
  }

  function getOrders(opts) {
    var f = Object.assign({}, state.filters.orders, opts || {});
    var start = f.start || TODAY;
    var end = f.end || start;
    var q = clean(f.q);
    var hasQuery = !!q;
    var searchWithinRange = !!f.searchWithinRange;
    var globalSearch = hasQuery && f.globalSearch !== false && !searchWithinRange;
    var rawTab = clean(f.statusTab || 'Tất cả');
    var debtOnly = f.debtOnly === true || rawTab === 'Còn nợ' || rawTab === 'DEBT';
    var statusTab = debtOnly ? 'Còn nợ' : rawTab === 'ALL' ? 'Tất cả' : rawTab;

    var active = state.orders
      .filter(function (o) { return !o.isDeleted; })
      .map(function (o) { return decorate(o); });

    var scoped = active.filter(function (o) {
      if (hasQuery && !orderSearchMatches(o, q)) return false;
      if (!globalSearch && !isoInRange(o.date, start, end)) return false;
      return true;
    });
    scoped.sort(sortByDateTimeAsc);

    var counts = {
      'Tất cả': scoped.length,
      'Chờ bó': 0,
      'Chờ giao': 0,
      'Chờ lấy': 0,
      'Đã giao': 0,
      'Còn nợ': 0
    };
    scoped.forEach(function (o) {
      if (counts[o.status] !== undefined) counts[o.status]++;
      if (o.debt > 0) counts['Còn nợ']++;
    });

    var filtered = scoped.filter(function (o) {
      if (statusTab === 'Tất cả') return true;
      if (statusTab === 'Còn nợ') return o.debt > 0;
      return o.status === statusTab;
    });

    var pageSize = Math.max(12, Math.min(250, Number(f.pageSize) || 60));
    var page = Math.max(1, Number(f.page) || 1);
    var total = filtered.length;
    var sliceEnd = page * pageSize;
    var items = opts && opts.allItems ? filtered : filtered.slice(0, sliceEnd);

    return {
      ok: true,
      range: globalSearch ? null : { start: start, end: end },
      searchScope: globalSearch ? 'ALL_DATES' : 'DATE_RANGE',
      statusTab: statusTab,
      debtOnly: debtOnly,
      page: page,
      pageSize: pageSize,
      total: total,
      scopeTotal: scoped.length,
      counts: counts,
      items: items,
      allFiltered: filtered,
      hasMore: !opts?.allItems && sliceEnd < total
    };
  }

  function getProductionOrders(opts) {
    var f = Object.assign({}, state.filters.production, opts || {});
    var start = f.start || f.date || TODAY;
    var end = f.end || start;
    var q = clean(f.q);
    var hasQuery = !!q;
    var globalSearch = hasQuery && !f.searchWithinRange;

    var orders = state.orders
      .filter(function (o) {
        if (o.isDeleted) return false;
        if ((o.orderType || 'STANDARD') === 'WALK_IN') return false;
        if (hasQuery) {
          if (!orderSearchMatches(o, q)) return false;
          if (!globalSearch && !isoInRange(o.date, start, end)) return false;
          return true;
        }
        return isoInRange(o.date, start, end);
      })
      .map(function (o) { return decorate(o); })
      .sort(sortByDateTimeAsc);

    var counts = { 'Chờ bó': 0, 'Chờ giao': 0, 'Chờ lấy': 0, 'Đã giao': 0 };
    var pending = 0;
    orders.forEach(function (o) {
      if (counts[o.status] !== undefined) counts[o.status]++;
      if (o.status !== 'Đã giao') pending++;
    });

    return {
      ok: true,
      date: start,
      start: start,
      end: end,
      searchScope: globalSearch ? 'ALL_DATES' : 'DATE_RANGE',
      orders: orders,
      counts: counts,
      total: orders.length,
      pending: pending
    };
  }

  function getOrderById(id) {
    if (!id) return null;
    for (var i = 0; i < state.orders.length; i++) {
      if (state.orders[i].id === id) return decorate(state.orders[i]);
    }
    return null;
  }

  function getDashboardSummary(opts) {
    var f = Object.assign({}, state.filters.dashboard, opts || {});
    var start = f.start || TODAY;
    var end = f.end || start;

    var orders = state.orders
      .filter(function (o) { return !o.isDeleted && isoInRange(o.date, start, end); })
      .map(function (o) { return decorate(o); })
      .sort(sortByDateTimeAsc);

    var summary = {
      orders: 0,
      revenue: 0,
      grossRevenue: 0,
      settledRevenue: 0,
      unsettledRevenue: 0,
      walkInOrders: 0,
      walkInRevenue: 0,
      walkInCashRevenue: 0,
      walkInTransferVerifiedRevenue: 0,
      walkInTransferUnverifiedRevenue: 0,
      walkInTransferUnverifiedOrders: 0,
      debt: 0,
      cms: 0,
      'Chờ bó': 0,
      'Chờ giao': 0,
      'Chờ lấy': 0,
      'Đã giao': 0,
      unsettled: 0,
      alerts: 0,
      nearUnpacked: 0,
      packedOverdue: 0
    };

    var cmsEligibleRevenue = 0;
    var daily = new Map();
    var nearUnpacked = [];
    var packedOverdue = [];
    var hourlyMap = new Map();
    var hourlyUnknown = 0;
    var now = Date.now();

    orders.forEach(function (o) {
      summary.orders++;
      summary.grossRevenue += o.flowerTotal;
      summary.debt += o.debt;
      summary[o.status] = (summary[o.status] || 0) + 1;

      if (o.isWalkIn) {
        summary.walkInOrders++;
        summary.walkInRevenue += o.flowerTotal;
        if (o.walkInPaymentMethod === 'CASH') {
          summary.walkInCashRevenue += o.flowerTotal;
        } else if (o.paymentVerified) {
          summary.walkInTransferVerifiedRevenue += o.flowerTotal;
        } else {
          summary.walkInTransferUnverifiedRevenue += o.flowerTotal;
          summary.walkInTransferUnverifiedOrders++;
        }
      }

      if (o.paymentVerified) {
        summary.settledRevenue += o.flowerTotal;
        if (!o.isWalkIn) cmsEligibleRevenue += o.flowerTotal;
      } else {
        summary.unsettledRevenue += o.flowerTotal;
        summary.unsettled++;
      }

      var who = o.saleUsername || saleKey(o.sale) || o.sale;
      var key = o.date + '|' + who;
      var entry = daily.get(key) || {
        date: o.date,
        sale: o.sale,
        saleUsername: o.saleUsername || '',
        orders: 0,
        settledOrders: 0,
        unsettledOrders: 0,
        grossRevenue: 0,
        settledRevenue: 0,
        unsettledRevenue: 0,
        revenue: 0
      };
      entry.orders++;
      entry.grossRevenue += o.flowerTotal;
      if (o.paymentVerified) {
        entry.settledOrders++;
        entry.settledRevenue += o.flowerTotal;
      } else {
        entry.unsettledOrders++;
        entry.unsettledRevenue += o.flowerTotal;
      }
      entry.revenue = entry.settledRevenue;
      daily.set(key, entry);

      var due = Date.parse(o.date + 'T' + (o.time || '00:00') + ':00+07:00');
      if (o.status === 'Chờ bó' && (o.attention === 'near' || (Number.isFinite(due) && due >= now && due - now <= 3600000))) {
        nearUnpacked.push(o);
      }
      if ((o.status === 'Chờ giao' || o.status === 'Chờ lấy') && (o.attention === 'late' || (Number.isFinite(due) && due < now))) {
        packedOverdue.push(o);
      }

      var hm = String(o.time || '').match(/^(\d{1,2}):([0-5]\d)$/);
      if (hm) {
        var h = Number(hm[1]);
        if (h >= 0 && h <= 23) hourlyMap.set(h, (hourlyMap.get(h) || 0) + 1);
        else hourlyUnknown++;
      } else {
        hourlyUnknown++;
      }
    });

    summary.revenue = summary.grossRevenue;
    summary.cms = cmsEligibleRevenue * 0.08;
    summary.nearUnpacked = nearUnpacked.length;
    summary.packedOverdue = packedOverdue.length;
    summary.alerts = summary.nearUnpacked + summary.packedOverdue;

    var salesDaily = Array.from(daily.values()).sort(function (a, b) {
      return (
        a.date.localeCompare(b.date) ||
        b.grossRevenue - a.grossRevenue ||
        a.sale.localeCompare(b.sale, 'vi')
      );
    });

    var hourlyCounts = Array.from(hourlyMap.entries())
      .sort(function (a, b) { return a[0] - b[0]; })
      .map(function (pair) { return { hour: pair[0], count: pair[1] }; });

    return {
      ok: true,
      range: { start: start, end: end },
      summary: summary,
      hourlyCounts: hourlyCounts,
      hourlyUnknown: hourlyUnknown,
      hourlyScope: 'SELECTED_RANGE',
      attentionGroups: {
        nearUnpacked: nearUnpacked.slice(0, 20),
        packedOverdue: packedOverdue.slice(0, 20)
      },
      attention: nearUnpacked.concat(packedOverdue).slice(0, 40),
      salesDaily: salesDaily
    };
  }

  function getDebtReview(opts) {
    var f = Object.assign({}, state.filters.debt, opts || {});
    var start = f.start || TODAY;
    var end = f.end || start;
    var saleFilter = state.role === 'ADMIN' ? saleKey(f.sale) : '';

    var items = state.orders
      .filter(function (o) { return !o.isDeleted && isoInRange(o.date, start, end); })
      .map(function (o) { return decorate(o); })
      .filter(function (o) {
        if (o.paymentVerified) return false;
        if (o.isWalkIn && o.walkInPaymentMethod === 'CASH') return false;
        if (state.role === 'ADMIN') {
          return !saleFilter || saleKey(o.saleUsername || o.sale) === saleFilter;
        }
        return !!o.saleUsername && saleKey(o.saleUsername) === saleKey(state.user.username);
      })
      .sort(sortByDateTimeAsc);

    return {
      ok: true,
      range: { start: start, end: end },
      items: items,
      summary: {
        orders: items.length,
        debt: items.reduce(function (n, o) { return n + o.debt; }, 0),
        shipFeePending: items.filter(function (o) { return o.shipFeePending; }).length
      },
      scope: state.role === 'ADMIN' ? 'ADMIN' : 'SELF',
      fullPaidExcluded: true
    };
  }

  function getSettlementQueue(opts) {
    var f = Object.assign({}, state.filters.payment, opts || {});
    var status = clean(f.status || 'PENDING').toUpperCase();
    var allPending = f.allPending !== false;
    var start = f.start || TODAY;
    var end = f.end || start;
    var page = Math.max(1, Number(f.page) || 1);
    var pageSize = Math.max(10, Math.min(100, Number(f.pageSize) || 20));

    var activeById = new Map();
    state.orders.forEach(function (o) {
      if (!o.isDeleted) activeById.set(o.id, o);
    });

    var filtered = state.settlements
      .filter(function (s) {
        if (status !== 'ALL' && s.status !== status) return false;
        if (!activeById.has(s.orderId)) return false;
        if (!allPending) {
          var d = String(s.createdAt || '').slice(0, 10);
          if (!isoInRange(d, start, end)) return false;
        }
        return true;
      })
      .slice()
      .sort(function (a, b) {
        return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
      });

    var total = filtered.length;
    var totalPages = Math.max(1, Math.ceil(total / pageSize));
    var safePage = Math.min(page, totalPages);
    var offset = (safePage - 1) * pageSize;

    var items = filtered.slice(offset, offset + pageSize).map(function (s) {
      return Object.assign({}, s, {
        order: decorate(activeById.get(s.orderId))
      });
    });

    return {
      ok: true,
      status: status,
      range: allPending ? null : { start: start, end: end },
      allPending: allPending,
      page: safePage,
      pageSize: pageSize,
      total: total,
      totalPages: totalPages,
      hasMore: safePage < totalPages,
      items: items
    };
  }

  function getKpi(monthInput) {
    var month = clean(monthInput || state.filters.kpi.month || MONTH);
    if (!/^\d{4}-\d{2}$/.test(month)) month = MONTH;
    var start = month + '-01';
    var end = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0))
      .toISOString()
      .slice(0, 10);
    var isPrivileged = state.role === 'ADMIN' || saleKey(state.user.username) === 'cmui';

    var grouped = {};
    state.orders.forEach(function (raw) {
      if (raw.isDeleted) return;
      if ((raw.orderType || 'STANDARD') === 'WALK_IN') return;
      if (!(raw.settled || raw.fullPaid)) return;
      if (!isoInRange(raw.date, start, end)) return;

      var canon = resolveSale(raw.sale, state.users);
      var isCmui = canon.username === 'cmui' || saleKey(canon.displayName) === 'cmui';
      if (isCmui && !isPrivileged) return;

      var key = canon.username || 'legacy:' + saleKey(canon.displayName);
      if (!grouped[key]) {
        grouped[key] = {
          sale: canon.displayName,
          username: canon.username,
          revenue: 0,
          orders: 0,
          bigOrders: 0
        };
      }
      var ft = rawNum(raw.flowerTotal);
      grouped[key].revenue += ft;
      grouped[key].orders += 1;
      if (ft >= 500000) grouped[key].bigOrders += 1;
    });

    var monthNum = Number(month.slice(5, 7));
    var holiday = [2, 3, 10, 11].indexOf(monthNum) >= 0;
    var target = holiday ? 50000000 : 38000000;
    var bigTarget = holiday ? 20 : 16;

    var items = Object.keys(grouped).map(function (k) {
      var item = grouped[k];
      var penalty = state.penalties
        .filter(function (p) {
          if (p.month !== month) return false;
          var c = resolveSale(p.saleUsername || p.saleName, state.users);
          return item.username ? c.username === item.username : saleKey(c.displayName) === saleKey(item.sale);
        })
        .reduce(function (n, p) { return n + rawNum(p.totalPoints); }, 0);

      item.operationsScore = Math.max(0, 100 - penalty);
      item.penaltyPoints = penalty;
      item.target = target;
      item.bigTarget = bigTarget;
      item.level1 = holiday ? item.revenue >= target : item.revenue > target;
      item.level2 = item.level1 && item.bigOrders >= bigTarget && item.operationsScore > 80;
      item.rate = item.level2 ? 0.10 : 0.08;
      item.commission = item.revenue * item.rate;
      item.bonus = item.level1 ? 300000 : 0;
      return item;
    });

    items.sort(function (a, b) { return b.revenue - a.revenue; });

    return {
      ok: true,
      month: month,
      holiday: holiday,
      target: target,
      bigTarget: bigTarget,
      items: items,
      penalties: state.penalties.filter(function (p) { return p.month === month; }),
      note: 'Mức 2 = đạt Mức 1 + target đơn ≥500.000đ + KPI vận hành >80. Đơn khách vãng lai không tính KPI cá nhân & hoa hồng.'
    };
  }

  function getFlowerInventory(opts) {
    var f = Object.assign({}, state.filters.flowers, opts || {});
    var start = f.start || f.date || TODAY;
    var end = f.end || start;

    var orders = state.orders
      .filter(function (o) {
        return !o.isDeleted && (o.orderType || 'STANDARD') !== 'WALK_IN' && isoInRange(o.date, start, end);
      })
      .map(function (o) { return decorate(o); })
      .sort(sortByDateTimeAsc);

    if (!orders.length) {
      return {
        ok: true,
        range: { start: start, end: end },
        status: 'empty',
        totalOrders: 0,
        analyzedOrders: 0,
        reviewCount: 0,
        items: [],
        reviewOrders: [],
        aiModel: 'gemini-3.8-flash',
        aiStatus: 'READY'
      };
    }

    var groups = new Map();
    var reviewOrders = [];
    orders.forEach(function (o) {
      var names = extractFlowersFromText(o.flower);
      if (!names.length) {
        reviewOrders.push({
          id: o.id,
          customer: o.customer,
          flower: o.flower,
          date: o.date,
          time: o.time
        });
        return;
      }
      names.forEach(function (name) {
        var key = norm(name);
        var g = groups.get(key) || { name: name, orders: 0, orderList: [] };
        if (!g.orderList.some(function (x) { return x.id === o.id; })) {
          g.orders++;
          g.orderList.push({
            id: o.id,
            customer: o.customer,
            flower: o.flower,
            time: o.time,
            date: o.date
          });
        }
        groups.set(key, g);
      });
    });

    var items = Array.from(groups.values()).sort(function (a, b) {
      return b.orders - a.orders || a.name.localeCompare(b.name, 'vi');
    });

    return {
      ok: true,
      range: { start: start, end: end },
      status: reviewOrders.length ? 'needs_review' : 'ready',
      totalOrders: orders.length,
      analyzedOrders: orders.length,
      reviewCount: reviewOrders.length,
      items: items,
      reviewOrders: reviewOrders,
      aiModel: 'gemini-3.8-flash',
      aiStatus: 'READY'
    };
  }

  function getDeletedOrders(opts) {
    var f = opts || {};
    var q = clean(f.q);
    var paymentAuditOnly = f.paymentAuditOnly === true;
    var page = Math.max(1, Number(f.page) || 1);
    var pageSize = Math.max(10, Math.min(100, Number(f.pageSize) || 40));

    var allDeleted = state.orders
      .filter(function (o) { return !!o.isDeleted; })
      .map(function (o) { return decorate(o); })
      .sort(function (a, b) {
        return String(b.deletedAt || '').localeCompare(String(a.deletedAt || ''));
      });

    var auditItems = allDeleted.filter(function (o) { return o.paid > 0; });
    var paymentAuditSummary = {
      count: auditItems.length,
      totalCollected: auditItems.reduce(function (n, o) { return n + o.paid; }, 0),
      totalDebt: auditItems.reduce(function (n, o) { return n + o.debt; }, 0)
    };

    var filtered = allDeleted.filter(function (o) {
      if (paymentAuditOnly && !(o.paid > 0)) return false;
      if (!q) return true;
      var hay = norm([o.id, o.customer, o.phone, o.flower, o.sale, o.deletedBy, o.deletedReason].join(' '));
      return hay.indexOf(norm(q)) >= 0;
    });

    var total = filtered.length;
    var totalPages = Math.max(1, Math.ceil(total / pageSize));
    var safePage = Math.min(page, totalPages);
    var offset = (safePage - 1) * pageSize;

    var items = filtered.slice(offset, offset + pageSize).map(function (o) {
      return Object.assign({}, o, { hasPaymentAudit: o.paid > 0 });
    });

    return {
      ok: true,
      page: safePage,
      pageSize: pageSize,
      total: total,
      totalPages: totalPages,
      hasMore: safePage < totalPages,
      paymentAuditOnly: paymentAuditOnly,
      paymentAuditSummary: paymentAuditSummary,
      items: items
    };
  }

  function getFullPaidReport(monthInput) {
    var month = clean(monthInput || state.filters.kpi.month || MONTH);
    if (!/^\d{4}-\d{2}$/.test(month)) month = MONTH;
    var start = month + '-01';
    var end = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0))
      .toISOString()
      .slice(0, 10);

    var items = state.orders
      .filter(function (o) {
        return !o.isDeleted && isoInRange(o.date, start, end) && (o.fullPaid || o.fullPaidInvalidatedAt);
      })
      .map(function (o) {
        var d = decorate(o);
        var active = !!d.fullPaid;
        var exception = !d.fullPaidBillUrls.length || !d.imageUrls.length || (!active && !!d.fullPaidInvalidatedAt) || d.totalDue > d.fullPaidTotal;
        return {
          id: d.id,
          customer: d.customer,
          date: d.date,
          time: d.time,
          sale: d.sale,
          saleUsername: d.saleUsername,
          flower: d.flower,
          flowerTotal: d.flowerTotal,
          accessoryTotal: d.accessoryTotal,
          vat: d.vat,
          shipFee: isShop(d.shipping) && d.shipConfirmed ? d.shipFee : 0,
          totalDue: d.totalDue,
          paidTotal: d.fullPaidTotal,
          status: active ? 'FULL_PAID' : 'INVALIDATED',
          fullPaidAt: d.fullPaidAt,
          invalidatedAt: d.fullPaidInvalidatedAt,
          invalidatedReason: d.fullPaidInvalidatedReason,
          billUrls: d.fullPaidBillUrls,
          imageUrls: d.imageUrls,
          exception: exception
        };
      })
      .sort(sortByDateTimeAsc);

    var activeItems = items.filter(function (x) { return x.status === 'FULL_PAID'; });
    return {
      ok: true,
      month: month,
      items: items,
      summary: {
        orders: items.length,
        active: activeItems.length,
        exceptions: items.filter(function (x) { return x.exception; }).length,
        flowerRevenue: activeItems.reduce(function (n, x) { return n + x.flowerTotal; }, 0),
        collected: activeItems.reduce(function (n, x) { return n + x.paidTotal; }, 0)
      }
    };
  }

  function getUsers() {
    return {
      ok: true,
      items: state.users.map(function (u) { return Object.assign({}, u); }),
      employeeOptions: state.users.filter(function (u) { return u.active; }).map(function (u) { return u.name; })
    };
  }

  /* ========================== MUTATIONS ========================== */
  function findRawOrder(id) {
    for (var i = 0; i < state.orders.length; i++) {
      if (state.orders[i].id === id) return state.orders[i];
    }
    return null;
  }

  function setRole(roleOrUser) {
    var key = saleKey(roleOrUser);
    var target = null;
    if (key === 'admin') {
      target = state.users.find(function (u) { return u.role === 'ADMIN' && u.active; });
    } else if (key === 'thoops' || key === 'tho') {
      target = state.users.find(function (u) { return u.role === 'THO_OPS' && u.active; });
    } else if (key === 'sale') {
      target = state.users.find(function (u) { return u.username === 'pu'; }) ||
        state.users.find(function (u) { return u.role === 'SALE' && u.active; });
    } else {
      target = state.users.find(function (u) {
        return saleKey(u.username) === key || saleKey(u.name) === key;
      });
    }
    if (!target) return { ok: false, message: 'Không tìm thấy vai trò/tài khoản.' };
    state.user = Object.assign({}, target);
    state.role = target.role;
    loadPrivacyForUser(target.username);
    if (!isModuleAllowed(state.module, state.role)) {
      state.module = getDefaultModule(state.role);
    }
    state.prodSelected.clear();
    state.paySelected.clear();
    notify();
    return { ok: true, user: Object.assign({}, state.user), module: state.module };
  }

  function setModule(mod) {
    if (!isModuleAllowed(mod)) return false;
    state.module = mod;
    notify();
    return true;
  }

  function setFilter(section, patch) {
    if (!state.filters[section]) state.filters[section] = {};
    Object.assign(state.filters[section], patch || {});
    if (section === 'production' && patch && patch.date && !patch.start) {
      state.filters.production.start = patch.date;
      state.filters.production.end = patch.date;
    }
    notify();
  }

  function setDatasetSize(size) {
    var n = Number(size);
    if ([12, 50, 100, 200].indexOf(n) < 0) n = 12;
    state.datasetSize = n;
    state.prodSelected.clear();
    state.paySelected.clear();
    generateDataset(n);
    notify();
  }

  function setEffects(mode) {
    var m = mode === 'lite' || mode === 'off' ? mode : 'full';
    state.effects = m;
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.setAttribute('data-effects', m);
    }
    if (NS.fireworks && typeof NS.fireworks.setMode === 'function') {
      NS.fireworks.setMode(m);
    }
    notify();
  }

  function setTheme(theme) {
    var t = theme === 'default' ? 'default' : (theme === 'tet-2027' ? 'tet-2027' : 'jade-2027');
    state.theme = t;
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.setAttribute('data-theme', t);
    }
    if (NS.fireworks && typeof NS.fireworks.setTheme === 'function') {
      NS.fireworks.setTheme(t);
    }
    notify();
  }

  function setSimState(sim) {
    state.simState = ['loading', 'empty', 'error'].indexOf(sim) >= 0 ? sim : 'normal';
    notify();
  }

  function togglePrivacy(key) {
    if (key === 'all') {
      var anyOpen = !state.privacy.revenue || !state.privacy.average || !state.privacy.debt || !state.privacy.staff;
      ['revenue', 'average', 'debt', 'staff'].forEach(function (k) {
        state.privacy[k] = anyOpen;
      });
    } else if (state.privacy.hasOwnProperty(key)) {
      state.privacy[key] = !state.privacy[key];
    }
    savePrivacyForUser(state.user.username);
    notify();
  }

  function toggleProdSelect(id, checked) {
    var o = getOrderById(id);
    if (!o || !o.canOperate) return false;
    var want = typeof checked === 'boolean' ? checked : !state.prodSelected.has(id);
    if (want) state.prodSelected.add(id);
    else state.prodSelected.delete(id);
    notify();
    return true;
  }

  function clearProdSelect() {
    state.prodSelected.clear();
    notify();
  }

  function togglePaySelect(reqId, checked) {
    var want = typeof checked === 'boolean' ? checked : !state.paySelected.has(reqId);
    if (want) state.paySelected.add(reqId);
    else state.paySelected.delete(reqId);
    notify();
  }

  function setPaySelectAll(checked, reqIds) {
    if (!checked) {
      if (Array.isArray(reqIds)) {
        reqIds.forEach(function (id) { state.paySelected.delete(id); });
      } else {
        state.paySelected.clear();
      }
    } else {
      var list = Array.isArray(reqIds)
        ? reqIds
        : getSettlementQueue({ status: 'PENDING', page: 1, pageSize: 100 }).items.map(function (x) { return x.requestId; });
      list.forEach(function (id) { state.paySelected.add(id); });
    }
    notify();
  }

  function changeStatus(id, target) {
    var raw = findRawOrder(id);
    if (!raw) return { ok: false, message: 'Không tìm thấy đơn hàng.' };
    var dec = decorate(raw);
    if (!dec.canOperate) {
      return { ok: false, message: dec.locked ? 'Đơn đã khóa / tất toán.' : 'Không có quyền chuyển trạng thái.' };
    }
    var resolved = target === 'Đã bó' ? (dec.shipping === 'Ghé lấy' ? 'Chờ lấy' : 'Chờ giao') : target;
    if (PRODUCTION_STATUSES.indexOf(resolved) < 0) {
      return { ok: false, message: 'Trạng thái không hợp lệ.' };
    }
    raw.status = resolved;
    if (resolved !== 'Chờ bó' && raw.attention === 'near') raw.attention = '';
    if (resolved === 'Đã giao') raw.attention = '';
    raw.updatedAt = new Date().toISOString();
    state.prodSelected.delete(id);
    notify();
    if (resolved === 'Đã giao' && NS.fireworks && typeof NS.fireworks.triggerCelebrate === 'function') {
      NS.fireworks.triggerCelebrate();
    }
    return { ok: true, status: resolved, order: decorate(raw) };
  }

  function bulkChangeStatus(arg1, arg2) {
    var ids, direction;
    if (Array.isArray(arg1)) {
      ids = arg1.slice();
      direction = arg2 || 'forward';
    } else {
      ids = Array.from(state.prodSelected);
      direction = arg1 || 'forward';
    }
    if (!ids.length) return { ok: false, message: 'Chưa chọn đơn.' };

    var selected = ids.map(getOrderById).filter(Boolean);
    if (selected.some(function (o) { return !o.canOperate; })) {
      return { ok: false, message: 'Có đơn đã khóa hoặc không thuộc quyền thao tác.' };
    }
    var statuses = Array.from(new Set(selected.map(function (o) { return o.status; })));
    if (statuses.length !== 1) {
      return { ok: false, message: 'Chỉ chọn các đơn cùng trạng thái để chuyển hàng loạt.' };
    }
    var targets = selected.map(function (o) {
      if (direction === 'back') return prevStatus(o);
      if (direction === 'forward') return nextStatus(o);
      return direction;
    });
    var uniqueTargets = Array.from(new Set(targets));
    if (uniqueTargets.length !== 1) {
      return { ok: false, message: 'Chọn các đơn cùng bước xử lý và cùng hình thức giao/lấy để chuyển hàng loạt.' };
    }
    var target = uniqueTargets[0];
    if (!target) {
      return { ok: false, message: direction === 'back' ? 'Các đơn đã ở trạng thái Chờ bó.' : 'Các đơn đã ở trạng thái Đã giao.' };
    }

    var updated = [];
    selected.forEach(function (o) {
      var raw = findRawOrder(o.id);
      if (raw) {
        raw.status = target;
        if (target !== 'Chờ bó' && raw.attention === 'near') raw.attention = '';
        if (target === 'Đã giao') raw.attention = '';
        raw.updatedAt = new Date().toISOString();
        updated.push(decorate(raw));
      }
      state.prodSelected.delete(o.id);
    });
    notify();
    if (target === 'Đã giao' && NS.fireworks && typeof NS.fireworks.triggerCelebrate === 'function') {
      NS.fireworks.triggerCelebrate();
    }
    return {
      ok: true,
      processed: updated.length,
      target: target,
      orders: updated,
      message: 'Đã chuyển ' + updated.length + ' đơn sang ' + target + '.'
    };
  }

  function normalizeImagesInput(d) {
    if (!d) return [];
    if (Array.isArray(d.images) && d.images.length) {
      return d.images.map(function (img) {
        if (typeof img === 'string') return { thumb: img, full: img, caption: 'Ảnh mẫu hoa' };
        var t = img.thumb || img.url || img.full || '';
        var f = img.full || img.url || img.thumb || '';
        return { thumb: t, full: f, caption: img.caption || 'Ảnh mẫu hoa' };
      }).filter(function (x) { return !!x.thumb; });
    }
    var prev = Array.isArray(d.previewUrls) ? d.previewUrls : [];
    var full = Array.isArray(d.imageUrls) ? d.imageUrls : [];
    var len = Math.max(prev.length, full.length);
    var out = [];
    for (var i = 0; i < len; i++) {
      var thumb = prev[i] || full[i] || '';
      var big = full[i] || prev[i] || '';
      if (thumb) out.push({ thumb: thumb, full: big, caption: 'Ảnh mẫu hoa' });
    }
    return out;
  }

  function validateStandardOrder(input, existingOrder) {
    var customer = clean(input.customer);
    var flower = clean(input.flower);
    var date = clean(input.date) || TODAY;
    var time = timeVN(input.time);
    var shipping = clean(input.shipping) || 'Shop book ship';
    var orderSource = clean(input.orderSource);
    var flowerTotal = moneyDigits(input.flowerTotal);

    if (!customer) return 'Vui lòng nhập Tên khách hàng.';
    if (!flower) return 'Vui lòng nhập Mẫu hoa đặt.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return 'Ngày nhận không hợp lệ.';
    if (!/^\d{2}:\d{2}$/.test(time)) return 'Giờ nhận không hợp lệ.';
    if (SHIPPING_OPTIONS.indexOf(shipping) < 0) return 'Hình thức vận chuyển không hợp lệ.';
    if (!existingOrder && ORDER_SOURCES.indexOf(orderSource) < 0) return 'Vui lòng chọn Nguồn đơn.';
    if (orderSource && ORDER_SOURCES.indexOf(orderSource) < 0) return 'Nguồn đơn không hợp lệ.';
    if (!(flowerTotal > 0)) return 'Tiền hoa phải lớn hơn 0.';

    var dep = extractDepositAmount(input.payment);
    if (dep !== null && dep < flowerTotal * 0.5) {
      return 'Tiền cọc phải đạt tối thiểu 50% tiền hoa.';
    }

    var images = Array.isArray(input.images) ? input.images : [];
    var billUrls = Array.isArray(input.fullPaidBillUrls) ? input.fullPaidBillUrls : [];
    var shipActive = isShop(shipping) && !!input.shipConfirmed;
    if (input.fullPaidRequested || input.fullPaid) {
      if (!images.length) return 'Full Paid bắt buộc có ảnh mẫu hoa.';
      if ((!existingOrder || !existingOrder.fullPaid) && !billUrls.length) {
        return 'Full Paid bắt buộc có ảnh bill thanh toán.';
      }
      if (isShop(shipping) && !shipActive) {
        return 'Full Paid với Shop book ship bắt buộc nhập phí ship.';
      }
    }
    return '';
  }

  function createOrder(input) {
    var d = Object.assign({}, input || {});
    var isWalkIn = clean(d.orderType).toUpperCase() === 'WALK_IN' || d.isWalkIn === true;
    var id = 'MEE-270129-' + String(++state.nextSeq).padStart(3, '0');
    var nowIso = new Date().toISOString();

    if (isWalkIn) {
      var wiDate = clean(d.date) || TODAY;
      var wiTime = timeVN(d.time) || new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
      var wiAmt = moneyDigits(d.flowerTotal);
      var wiPay = clean(d.walkInPaymentMethod || 'CASH').toUpperCase();
      if (!(wiAmt > 0)) return { ok: false, message: 'Số tiền đơn khách vãng lai phải lớn hơn 0.' };
      if (wiPay !== 'CASH' && wiPay !== 'TRANSFER') return { ok: false, message: 'Chọn Tiền mặt hoặc Chuyển khoản.' };

      var rawWi = {
        id: id,
        updatedAt: nowIso,
        customer: 'Khách vãng lai',
        phone: '',
        date: wiDate,
        time: wiTime,
        flower: clean(d.flower) || 'Khách vãng lai mua hoa tại tiệm',
        bouquetSummary: clean(d.bouquetSummary) || '1 bó',
        note: clean(d.note),
        tagNoteFree: '',
        orderSource: 'Khách ghé tiệm',
        orderType: 'WALK_IN',
        walkInPaymentMethod: wiPay,
        createdBy: state.user.username,
        shipping: 'Ghé lấy',
        address: '',
        flowerTotal: wiAmt,
        payment: 'Đã thanh toán ' + num(wiAmt) + ' đ (' + (wiPay === 'CASH' ? 'Tiền mặt' : 'Chuyển khoản') + ' - Khách vãng lai)',
        sale: 'C Mụi',
        status: 'Đã giao',
        settled: false,
        fullPaid: false,
        shipFee: 0,
        shipConfirmed: false,
        card: false,
        banner: false,
        charmFee: 0,
        paperFee: 0,
        vat: 0,
        unverifiedBillUrls: wiPay === 'TRANSFER' ? (Array.isArray(d.unverifiedBillUrls) ? d.unverifiedBillUrls : []) : [],
        images: Array.isArray(d.images) ? d.images : []
      };
      state.orders.push(rawWi);
      notify();
      var decWi = decorate(rawWi);
      return { ok: true, orderId: id, order: decWi, copyText: buildCopyText(decWi), message: 'Đã ghi nhận đơn khách vãng lai.' };
    }

    var images = normalizeImagesInput(d);
    d.images = images;
    var err = validateStandardOrder(d, null);
    if (err) return { ok: false, message: err };

    var shipping = clean(d.shipping) || 'Shop book ship';
    var shipConfirmed = isShop(shipping) && !!d.shipConfirmed;
    var shipFee = shipConfirmed ? moneyDigits(d.shipFee) : 0;
    var flowerTotal = moneyDigits(d.flowerTotal);
    var accTotal = accessoryTotalOf(d);
    var vat = moneyDigits(d.vat);
    var totalDue = flowerTotal + accTotal + vat + shipFee;
    var fullPaid = !!(d.fullPaidRequested || d.fullPaid);
    var saleName = state.role === 'SALE'
      ? state.user.name
      : (clean(d.sale) || (state.role === 'THO_OPS' ? state.user.name : 'Pu'));

    var rawStd = {
      id: id,
      updatedAt: nowIso,
      customer: clean(d.customer),
      phone: clean(d.phone),
      date: clean(d.date) || TODAY,
      time: timeVN(d.time),
      flower: clean(d.flower),
      bouquetSummary: clean(d.bouquetSummary),
      note: clean(d.note),
      tagNoteFree: clean(d.tagNoteFree),
      orderSource: clean(d.orderSource),
      orderType: 'STANDARD',
      walkInPaymentMethod: '',
      createdBy: state.user.username,
      shipping: shipping,
      address: shipping === 'Shop book ship' ? clean(d.address) : '',
      flowerTotal: flowerTotal,
      payment: fullPaid ? 'Đã thanh toán toàn bộ đơn' : (clean(d.payment) || 'Chưa thanh toán (0 đ)'),
      sale: saleName,
      status: 'Chờ bó',
      settled: false,
      fullPaid: fullPaid,
      fullPaidTotal: fullPaid ? totalDue : 0,
      fullPaidBillUrls: fullPaid ? (d.fullPaidBillUrls || []) : [],
      fullPaidBy: fullPaid ? state.user.username : '',
      fullPaidAt: fullPaid ? nowIso : null,
      shipFee: shipFee,
      shipConfirmed: shipConfirmed,
      card: !!d.card,
      cardQty: d.card ? Math.max(1, Number(d.cardQty || 1)) : 0,
      cardText: d.card ? clean(d.cardText) : '',
      banner: !!d.banner,
      bannerQty: d.banner ? Math.max(1, Number(d.bannerQty || 1)) : 0,
      bannerText: d.banner ? clean(d.bannerText) : '',
      charmFee: moneyDigits(d.charmFee),
      charmText: clean(d.charmText),
      paperFee: moneyDigits(d.paperFee),
      paperText: clean(d.paperText),
      vat: vat,
      images: images
    };

    state.orders.push(rawStd);
    notify();
    var decStd = decorate(rawStd);
    return { ok: true, orderId: id, order: decStd, copyText: buildCopyText(decStd), message: 'Đã tạo đơn hàng mới.' };
  }

  function updateOrder(id, patch) {
    var raw = findRawOrder(id);
    if (!raw) return { ok: false, message: 'Không tìm thấy đơn hàng.' };
    var before = decorate(raw);
    if (!before.canEdit) {
      return { ok: false, message: before.locked ? 'Đơn đã khóa tất toán.' : 'Bạn chỉ được sửa đơn do mình phụ trách.' };
    }

    var next = Object.assign({}, raw, patch || {});
    if (patch && (patch.images || patch.previewUrls || patch.imageUrls)) {
      next.images = normalizeImagesInput(patch);
    }
    if (next.orderType !== 'WALK_IN') {
      var err = validateStandardOrder(next, before);
      if (err) return { ok: false, message: err };
    }

    var prevTotal = before.totalDue;
    Object.assign(raw, patch || {});
    if (next.images) raw.images = next.images;
    if (raw.orderType !== 'WALK_IN') {
      if (state.role === 'SALE') raw.sale = before.sale;
      raw.flowerTotal = moneyDigits(raw.flowerTotal);
      raw.charmFee = moneyDigits(raw.charmFee);
      raw.paperFee = moneyDigits(raw.paperFee);
      raw.vat = moneyDigits(raw.vat);
      raw.shipConfirmed = isShop(raw.shipping) && !!raw.shipConfirmed;
      raw.shipFee = raw.shipConfirmed ? moneyDigits(raw.shipFee) : 0;
      if (raw.status === 'Chờ giao' || raw.status === 'Chờ lấy') {
        raw.status = raw.shipping === 'Ghé lấy' ? 'Chờ lấy' : 'Chờ giao';
      }
      var afterAcc = accessoryTotalOf(raw);
      var afterTotal = raw.flowerTotal + afterAcc + raw.vat + (raw.shipConfirmed ? raw.shipFee : 0);
      if (patch && (patch.fullPaidRequested || patch.fullPaid)) {
        raw.fullPaid = true;
        raw.fullPaidTotal = afterTotal;
        raw.payment = 'Đã thanh toán toàn bộ đơn';
        raw.fullPaidInvalidatedAt = null;
        raw.fullPaidInvalidatedReason = '';
      } else if (raw.fullPaid && afterTotal > (raw.fullPaidTotal || prevTotal)) {
        // Production rule: increasing totalDue invalidates Full Paid
        raw.fullPaid = false;
        raw.fullPaidInvalidatedAt = new Date().toISOString();
        raw.fullPaidInvalidatedReason = 'Tổng đơn tăng từ ' + vnd(raw.fullPaidTotal || prevTotal) + ' lên ' + vnd(afterTotal);
        raw.payment = 'Đã thanh toán ' + num(raw.fullPaidTotal || prevTotal) + ' đ';
      }
    } else {
      raw.flowerTotal = moneyDigits(raw.flowerTotal);
      raw.payment = 'Đã thanh toán ' + num(raw.flowerTotal) + ' đ (' + (raw.walkInPaymentMethod === 'CASH' ? 'Tiền mặt' : 'Chuyển khoản') + ' - Khách vãng lai)';
    }

    raw.updatedAt = new Date().toISOString();
    notify();
    return { ok: true, order: decorate(raw), message: 'Đã lưu thay đổi đơn hàng.' };
  }

  function saveShipFee(id, shipFeeVal) {
    var raw = findRawOrder(id);
    if (!raw) return { ok: false, message: 'Không tìm thấy đơn hàng.' };
    var dec = decorate(raw);
    if (!dec.canShip || !isShop(dec.shipping)) {
      return { ok: false, message: 'Đơn này không thể nhập phí ship.' };
    }
    var fee = moneyDigits(shipFeeVal);
    var prevFull = raw.fullPaidTotal || dec.totalDue;
    raw.shipFee = fee;
    raw.shipConfirmed = true;
    var nextTotal = rawNum(raw.flowerTotal) + accessoryTotalOf(raw) + rawNum(raw.vat) + fee;
    if (raw.fullPaid && nextTotal > prevFull) {
      raw.fullPaid = false;
      raw.fullPaidInvalidatedAt = new Date().toISOString();
      raw.fullPaidInvalidatedReason = 'Cập nhật phí ship làm tăng tổng đơn';
      raw.payment = 'Đã thanh toán ' + num(prevFull) + ' đ';
    }
    raw.updatedAt = new Date().toISOString();
    notify();
    return { ok: true, order: decorate(raw), message: 'Đã cập nhật phí ship.' };
  }

  function submitSettlement(id, payload) {
    var raw = findRawOrder(id);
    if (!raw) return { ok: false, message: 'Không tìm thấy đơn hàng.' };
    var dec = decorate(raw);
    if (!dec.canSubmitSettlement) {
      return { ok: false, message: 'Đơn chưa đủ điều kiện gửi yêu cầu tất toán.' };
    }
    var data = payload || {};
    if (isShop(dec.shipping)) {
      if (!dec.shipConfirmed && (data.shipFee === undefined || data.shipFee === '')) {
        return { ok: false, message: 'Shop book ship bắt buộc nhập phí ship thực tế trước khi gửi tất toán.' };
      }
      if (data.shipFee !== undefined && data.shipFee !== '') {
        raw.shipFee = moneyDigits(data.shipFee);
        raw.shipConfirmed = true;
      }
    }
    var bills = Array.isArray(data.billUrls) && data.billUrls.length
      ? data.billUrls.slice()
      : ['assets/thumbs/bill-sample-2.svg'];

    var reqId = 'SET-' + Date.now().toString(36).toUpperCase().slice(-6);
    var updatedDec = decorate(raw);
    state.settlements.unshift({
      requestId: reqId,
      orderId: raw.id,
      saleUsername: updatedDec.saleUsername || state.user.username,
      saleName: updatedDec.sale || state.user.name,
      flowerTotal: updatedDec.flowerTotal,
      accessoryTotal: updatedDec.accessoryTotal,
      vat: updatedDec.vat,
      shipFee: updatedDec.shipFee,
      requiredAmount: updatedDec.debt || updatedDec.totalDue,
      billUrls: bills,
      duplicateCount: state.settlements.filter(function (s) { return s.orderId === raw.id; }).length,
      note: clean(data.note),
      status: 'PENDING',
      createdAt: new Date().toISOString(),
      adminUsername: '',
      adminName: '',
      reviewedAt: null,
      reason: ''
    });
    raw.settlementStatus = 'PENDING';
    raw.updatedAt = new Date().toISOString();
    notify();
    return { ok: true, requestId: reqId, order: decorate(raw), message: 'Đã gửi yêu cầu tất toán.' };
  }

  function reviewSettlement(reqIdOrIds, decision, reason) {
    if (state.role !== 'ADMIN') return { ok: false, message: 'Chỉ Admin được duyệt tất toán.' };
    var ids = Array.isArray(reqIdOrIds) ? reqIdOrIds : [reqIdOrIds];
    var decUpper = clean(decision || 'APPROVED').toUpperCase();
    var cleanReason = clean(reason);
    if (decUpper === 'REJECTED' && !cleanReason) {
      return { ok: false, message: 'Cần nhập lý do từ chối.' };
    }
    var approvedCount = 0;
    var rejectedCount = 0;
    ids.forEach(function (reqId) {
      var req = state.settlements.find(function (s) { return s.requestId === reqId; });
      if (!req || req.status !== 'PENDING') return;
      req.status = decUpper;
      req.adminUsername = state.user.username;
      req.adminName = state.user.name;
      req.reviewedAt = new Date().toISOString();
      req.reason = decUpper === 'REJECTED' ? cleanReason : '';
      var raw = findRawOrder(req.orderId);
      if (raw) {
        if (decUpper === 'APPROVED') {
          raw.settled = true;
          raw.settlementStatus = 'APPROVED';
          raw.payment = 'Đã tất toán';
          approvedCount++;
        } else {
          raw.settled = false;
          raw.settlementStatus = 'REJECTED';
          rejectedCount++;
        }
        raw.updatedAt = new Date().toISOString();
      }
      state.paySelected.delete(reqId);
    });
    notify();
    return {
      ok: true,
      approved: approvedCount,
      rejected: rejectedCount,
      message: decUpper === 'APPROVED' ? 'Đã duyệt ' + approvedCount + ' yêu cầu tất toán.' : 'Đã từ chối yêu cầu tất toán.'
    };
  }

  function softDeleteOrder(id, payload) {
    var raw = findRawOrder(id);
    if (!raw) return { ok: false, message: 'Không tìm thấy đơn hàng.' };
    var dec = decorate(raw);
    if (!dec.canDelete) return { ok: false, message: 'Không có quyền xóa đơn này.' };
    var reason = clean(payload && payload.reason);
    var reasonCode = clean((payload && payload.reasonCode) || 'OTHER').toUpperCase();
    if (!reason) return { ok: false, message: 'Vui lòng nhập lý do xóa đơn hàng.' };

    var nowIso = new Date().toISOString();
    raw.isDeleted = true;
    raw.deletedAt = nowIso;
    raw.deletedBy = state.user.username;
    raw.deletedByRole = state.role;
    raw.deletedReasonCode = reasonCode;
    raw.deletedReason = reason;
    raw.deletionHistory = raw.deletionHistory || [];
    raw.deletionHistory.unshift({
      id: 'DEL-' + Date.now().toString(36),
      eventType: 'DELETE',
      actorUsername: state.user.username,
      actorName: state.user.name,
      actorRole: state.role,
      reasonCode: reasonCode,
      reason: reason,
      occurredAt: nowIso
    });
    state.prodSelected.delete(id);
    notify();
    return { ok: true, order: decorate(raw), message: 'Đã chuyển đơn vào Thùng rác.' };
  }

  function restoreOrder(id, reason) {
    if (state.role !== 'ADMIN') return { ok: false, message: 'Chỉ Admin mới có quyền khôi phục đơn hàng.' };
    var raw = findRawOrder(id);
    if (!raw || !raw.isDeleted) return { ok: false, message: 'Không tìm thấy đơn trong Thùng rác.' };

    var nowIso = new Date().toISOString();
    var note = clean(reason);
    raw.isDeleted = false;
    raw.restoredAt = nowIso;
    raw.restoredBy = state.user.username;
    raw.deletionHistory = raw.deletionHistory || [];
    raw.deletionHistory.unshift({
      id: 'RES-' + Date.now().toString(36),
      eventType: 'RESTORE',
      actorUsername: state.user.username,
      actorName: state.user.name,
      actorRole: state.role,
      reasonCode: 'RESTORE',
      reason: note,
      occurredAt: nowIso
    });
    notify();
    return { ok: true, order: decorate(raw), message: 'Đã khôi phục đơn ' + raw.id + '.' };
  }

  function saveKpiPenalty(payload) {
    if (state.role !== 'ADMIN') return { ok: false, message: 'Chỉ Admin được chấm KPI.' };
    var d = payload || {};
    var month = clean(d.month || state.filters.kpi.month || MONTH);
    var saleName = clean(d.saleName || d.sale);
    if (!saleName) return { ok: false, message: 'Vui lòng chọn Sale.' };
    var errStr = clean(d.error);
    var parts = errStr.split('|');
    var code = parts[0] || clean(d.type) || 'FOLLOW_ORDER';
    var pts = Number(parts[1] || d.points || 5) || 5;
    var count = Math.max(1, Number(d.count) || 1);
    var canon = resolveSale(saleName, state.users);

    state.penalties.unshift({
      id: 'KPI-' + Date.now().toString(36).toUpperCase(),
      month: month,
      saleUsername: canon.username,
      saleName: canon.displayName,
      date: clean(d.date) || TODAY,
      type: code,
      points: pts,
      count: count,
      totalPoints: pts * count,
      orderId: clean(d.orderId),
      note: clean(d.note)
    });
    notify();
    return { ok: true, message: 'Đã lưu phiếu chấm KPI (-' + pts * count + ' điểm).' };
  }

  function saveUser(payload) {
    if (state.role !== 'ADMIN') return { ok: false, message: 'Chỉ Admin được quản lý tài khoản.' };
    var p = payload || {};
    var mode = p.mode === 'edit' ? 'edit' : 'create';
    var u = p.user || p;
    var username = clean(mode === 'edit' ? (p.originalUsername || u.username) : u.username).toLowerCase();
    var name = clean(u.name);
    var role = ['ADMIN', 'THO_OPS', 'SALE'].indexOf(u.role) >= 0 ? u.role : 'SALE';
    var active = u.active !== false;

    if (!username || !/^[a-z0-9_.-]{2,32}$/i.test(username)) {
      return { ok: false, message: 'Tên tài khoản không hợp lệ (2-32 ký tự chữ/số).' };
    }
    if (!name) return { ok: false, message: 'Vui lòng nhập tên hiển thị nhân viên.' };

    var existing = state.users.find(function (x) { return x.username.toLowerCase() === username; });
    if (mode === 'create') {
      if (existing) return { ok: false, message: 'Tài khoản "' + username + '" đã tồn tại.' };
      var created = { username: username, name: name, role: role, active: active };
      state.users.push(created);
      notify();
      return { ok: true, user: Object.assign({}, created), message: 'Đã tạo tài khoản mới.' };
    }

    if (!existing) return { ok: false, message: 'Không tìm thấy tài khoản cần sửa.' };
    existing.name = name;
    existing.role = role;
    existing.active = active;
    if (state.user.username === existing.username) {
      state.user = Object.assign({}, existing);
      state.role = existing.role;
    }
    notify();
    return { ok: true, user: Object.assign({}, existing), message: 'Đã cập nhật tài khoản.' };
  }

  function getState() {
    var allowed = getAllowedModules();
    return {
      role: state.role,
      user: Object.assign({}, state.user),
      module: state.module,
      allowedModules: allowed,
      datasetSize: state.datasetSize,
      effects: state.effects,
      theme: state.theme,
      simState: state.simState,
      privacy: Object.assign({}, state.privacy),
      filters: JSON.parse(JSON.stringify(state.filters)),
      prodSelected: Array.from(state.prodSelected),
      paySelected: Array.from(state.paySelected),
      today: TODAY,
      month: MONTH,
      salesOptions: state.users.filter(function (u) { return u.active; }).map(function (u) { return u.name; })
    };
  }

  /* ========================== BOOT INITIALIZATION ========================== */
  generateDataset(12);
  loadPrivacyForUser(state.user.username);

  NS.store = {
    // Constants
    PRODUCTION_STATUSES: PRODUCTION_STATUSES,
    SHIPPING_OPTIONS: SHIPPING_OPTIONS,
    ORDER_SOURCES: ORDER_SOURCES,
    DELETE_REASONS: DELETE_REASONS,
    KPI_ERROR_TYPES: KPI_ERROR_TYPES,
    FLOWER_CATALOG: FLOWER_CATALOG,
    ROLE_MODULES: ROLE_MODULES,

    // State & subscriptions
    getState: getState,
    subscribe: function (fn) {
      if (typeof fn !== 'function') return function () {};
      listeners.add(fn);
      return function () { listeners.delete(fn); };
    },
    setRole: setRole,
    setModule: setModule,
    getAllowedModules: getAllowedModules,
    isModuleAllowed: isModuleAllowed,
    getDefaultModule: getDefaultModule,
    setFilter: setFilter,
    setDatasetSize: setDatasetSize,
    setEffects: setEffects,
    setTheme: setTheme,
    setSimState: setSimState,
    togglePrivacy: togglePrivacy,
    toggleProdSelect: toggleProdSelect,
    clearProdSelect: clearProdSelect,
    togglePaySelect: togglePaySelect,
    setPaySelectAll: setPaySelectAll,

    // Queries
    getOrders: getOrders,
    getProductionOrders: getProductionOrders,
    getOrderById: getOrderById,
    getDashboardSummary: getDashboardSummary,
    getDebtReview: getDebtReview,
    getSettlementQueue: getSettlementQueue,
    getKpi: getKpi,
    getFlowerInventory: getFlowerInventory,
    getDeletedOrders: getDeletedOrders,
    getFullPaidReport: getFullPaidReport,
    getUsers: getUsers,

    // Mutations
    changeStatus: changeStatus,
    bulkChangeStatus: bulkChangeStatus,
    createOrder: createOrder,
    updateOrder: updateOrder,
    saveShipFee: saveShipFee,
    submitSettlement: submitSettlement,
    reviewSettlement: reviewSettlement,
    softDeleteOrder: softDeleteOrder,
    restoreOrder: restoreOrder,
    saveKpiPenalty: saveKpiPenalty,
    saveUser: saveUser,

    // Canonical Helpers
    decorate: decorate,
    nextStatus: nextStatus,
    prevStatus: prevStatus,
    paymentLabel: paymentLabel,
    productionPaymentLabel: productionPaymentLabel,
    buildCopyText: buildCopyText,
    isShop: isShop,
    todayISO: todayISO
  };
})();

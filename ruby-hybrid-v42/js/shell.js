/* MEEHOASG OPS V4 — Ruby Fresh Hybrid Application Shell
 * Single-layout DOM rendering via matchMedia('(max-width: 960px)'),
 * role-ordered mobile dock, URL parameter bootstrapping, splash & toast host,
 * per-module scrollY preservation, and zero-delay module switching.
 */
(function () {
  'use strict';

  var NS = (window.MEE_HYBRID = window.MEE_HYBRID || {});
  NS.views = NS.views || {};

  var MODULE_META = {
    dashboard: { label: 'Tổng quan', short: 'Tổng quan', icon: 'dashboard' },
    production: { label: 'Sản xuất', short: 'Sản xuất', icon: 'production' },
    orders: { label: 'Đơn hàng', short: 'Đơn hàng', icon: 'orders' },
    debt: { label: 'Công nợ', short: 'Công nợ', icon: 'debt' },
    payment: { label: 'Payment Check', short: 'Duyệt bill', icon: 'payment' },
    kpi: { label: 'Báo cáo / KPI', short: 'KPI', icon: 'kpi' },
    flowers: { label: 'Nguyên liệu', short: 'Kho hoa', icon: 'flowers' },
    admin: { label: 'Cài đặt', short: 'Cài đặt', icon: 'admin' }
  };

  var DOCK_SLOTS = {
    ADMIN: ['dashboard', 'orders', '__create__', 'production', '__more__'],
    THO_OPS: ['production', 'orders', '__create__', 'flowers', '__more__'],
    SALE: ['orders', 'debt', '__create__', 'kpi', '__more__']
  };

  var ROLE_LABELS = {
    ADMIN: 'Admin',
    THO_OPS: 'Thợ / OPS',
    SALE: 'Sale'
  };

  var mq = window.matchMedia('(max-width: 960px)');
  var moduleScrollY = {};
  var activeModule = null;
  var lastChromeKey = '';
  var splashTimers = [];
  var lastBurstAt = 0;
  var isBooted = false;

  function store() { return NS.store; }
  function fmt() { return NS.fmt; }
  function icons() { return NS.icons; }
  function esc(v) { return fmt() ? fmt().esc(v) : String(v == null ? '' : v); }
  function attr(v) { return esc(v); }
  function icon(name, cls) { return icons() ? icons().svg(name, cls) : ''; }

  function isMobile() {
    return !!(mq && mq.matches);
  }

  /* ========================== TOAST ========================== */
  function toast(msg, isError) {
    var host = document.getElementById('toastHost');
    if (!host || !msg) return;
    while (host.children.length >= 3) {
      host.removeChild(host.firstElementChild);
    }
    var el = document.createElement('div');
    el.className = 'rh-toast' + (isError ? ' is-error' : '');
    el.setAttribute('role', isError ? 'alert' : 'status');
    el.innerHTML =
      '<span class="ico ico-sm">' + icon(isError ? 'alert' : 'checkCircle') + '</span>' +
      '<span>' + esc(msg) + '</span>';
    host.appendChild(el);

    setTimeout(function () {
      el.classList.add('is-leaving');
      setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 220);
    }, 3000);
  }

  /* ========================== OPENING SPLASH ========================== */
  function clearSplashTimers() {
    while (splashTimers.length) {
      clearTimeout(splashTimers.pop());
    }
  }

  function syncThemeMeta(theme) {
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'default' ? '#f5f0ea' : theme === 'tet-2027' ? '#713038' : '#147485');
    }
    var sub = document.querySelector('#opening .opening-sub');
    if (sub) {
      sub.textContent = theme === 'default'
        ? 'Chế độ vận hành Quanh năm'
        : theme === 'tet-2027'
        ? 'Tết Đinh Mùi 2027 · Ruby Fresh Hybrid'
        : 'Tết Đinh Mùi 2027 · Xanh Ngọc Hybrid';
    }
    document.title = theme === 'default'
      ? 'MEEHOASG OPS · Vận hành'
      : theme === 'tet-2027'
      ? 'MEEHOASG OPS · Ruby Fresh Hybrid'
      : 'MEEHOASG OPS · Xanh Ngọc Hybrid';
  }

  function dismissSplash(immediate) {
    var el = document.getElementById('opening');
    if (!el) return;
    clearSplashTimers();
    if (immediate) {
      el.classList.remove('is-closing');
      el.classList.add('is-gone');
      return;
    }
    el.classList.remove('is-gone', 'is-closing');
    splashTimers.push(setTimeout(function () {
      el.classList.add('is-closing');
    }, 280));
    splashTimers.push(setTimeout(function () {
      el.classList.add('is-gone');
      var st = store().getState();
      if (st.theme !== 'default' && st.effects !== 'off' && NS.fireworks && typeof NS.fireworks.triggerWelcome === 'function') {
        NS.fireworks.triggerWelcome();
      }
    }, 540));
  }

  function replaySplash() {
    var el = document.getElementById('opening');
    if (!el) return;
    var st = store().getState();
    syncThemeMeta(st.theme);
    clearSplashTimers();
    el.classList.remove('is-gone', 'is-closing');
    el.offsetHeight;
    splashTimers.push(setTimeout(function () {
      el.classList.add('is-closing');
    }, 450));
    splashTimers.push(setTimeout(function () {
      el.classList.add('is-gone');
      var cur = store().getState();
      if (cur.theme !== 'default' && cur.effects !== 'off' && NS.fireworks && typeof NS.fireworks.triggerWelcome === 'function') {
        NS.fireworks.triggerWelcome();
      }
    }, 720));
  }

  /* ========================== URL PARAMS BOOT ========================== */
  function applyUrlParams() {
    var params = new URLSearchParams(window.location.search);
    var s = store();
    if (!s) return { skipSplash: false };

    var role = params.get('role');
    if (role) s.setRole(role);

    var count = params.get('count');
    if (count) s.setDatasetSize(Number(count));

    var theme = params.get('theme');
    if (theme === 'jade-2027' || theme === 'tet-2027' || theme === 'default') {
      s.setTheme(theme);
    }

    var effects = params.get('effects');
    if (effects === 'full' || effects === 'lite' || effects === 'off') {
      s.setEffects(effects);
    } else if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      s.setEffects('off');
    }

    var simState = params.get('simState');
    if (simState === 'normal' || simState === 'loading' || simState === 'empty' || simState === 'error') {
      s.setSimState(simState);
    }

    var ordersView = params.get('ordersView');
    if (ordersView === 'hybrid' || ordersView === 'table') {
      s.setFilter('orders', { view: ordersView });
    }

    var view = params.get('view');
    if (view && s.isModuleAllowed(view)) {
      s.setModule(view);
    }

    return {
      skipSplash: params.get('skipSplash') === '1'
    };
  }

  /* ========================== NAVIGATION ========================== */
  function navigate(mod) {
    var s = store();
    if (!s) return false;
    if (!s.isModuleAllowed(mod)) {
      toast('Tài khoản hiện tại không có quyền truy cập mục này.', true);
      return false;
    }
    var cur = s.getState();
    if (activeModule) {
      moduleScrollY[activeModule] = window.scrollY;
    }
    if (cur.module === mod) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return true;
    }
    if (NS.fireworks && typeof NS.fireworks.pauseTemporarily === 'function') {
      NS.fireworks.pauseTemporarily(260);
    }
    s.setModule(mod);
    return true;
  }

  /* ========================== CHROME BUILDERS ========================== */
  function getNavBadges(st) {
    var s = store();
    var badges = {};
    if (st.role === 'ADMIN' || st.role === 'THO_OPS') {
      if (st.module === 'production' && typeof NS._prodPendingBadge === 'number') {
        badges.production = NS._prodPendingBadge;
      } else {
        badges.production = s.getProductionOrders({}).pending || 0;
        NS._prodPendingBadge = badges.production;
      }
    }
    if (st.role === 'ADMIN') {
      var pay = s.getSettlementQueue({ status: 'PENDING', allPending: true, page: 1, pageSize: 100 });
      badges.payment = pay.total || 0;
    }
    return badges;
  }

  function buildDesktopShell(st, badges) {
    var allowed = st.allowedModules || [];
    var navHtml = allowed.map(function (modId) {
      var meta = MODULE_META[modId] || { label: modId, icon: 'orders' };
      var active = st.module === modId;
      var badge = badges[modId];
      return (
        '<button type="button" class="rh-nav-btn' + (active ? ' is-active' : '') + '" data-nav-mod="' + attr(modId) + '"' + (active ? ' aria-current="page"' : '') + '>' +
          '<span class="ico ico-sm">' + icon(meta.icon) + '</span>' +
          '<span>' + esc(meta.label) + '</span>' +
          (badge ? '<span class="rh-nav-badge num" data-nav-badge="' + attr(modId) + '">' + badge + '</span>' : '') +
        '</button>'
      );
    }).join('');

    var brandTag = st.theme === 'default' ? 'Vận hành' : 'Tết 2027';

    return (
      '<div class="rh-shell-desktop">' +
        '<aside class="rh-sidebar" aria-label="Điều hướng chính">' +
          '<div class="rh-brand">' +
            '<div class="rh-brand-id">' +
              '<span class="rh-brand-mark" aria-hidden="true">M</span>' +
              '<span class="rh-brand-name">meehoa.</span>' +
            '</div>' +
            '<span class="rh-brand-tag">' + esc(brandTag) + '</span>' +
          '</div>' +
          '<button type="button" class="rh-btn rh-btn-primary rh-sidebar-cta" id="shellCreateBtn">' +
            '<span class="ico ico-sm">' + icon('plus') + '</span>' +
            '<span>Tạo đơn mới</span>' +
          '</button>' +
          '<nav class="rh-nav" aria-label="Phân hệ OPS">' + navHtml + '</nav>' +
          '<div class="rh-sidebar-foot">' +
            '<div class="rh-sidebar-controls">' +
              '<label class="rh-ctrl-field">' +
                '<span class="rh-ctrl-label">Vai trò</span>' +
                '<select id="shellRoleSelect" class="rh-select rh-ctrl-select" aria-label="Chọn vai trò">' +
                  '<option value="ADMIN"' + (st.role === 'ADMIN' ? ' selected' : '') + '>Admin</option>' +
                  '<option value="THO_OPS"' + (st.role === 'THO_OPS' ? ' selected' : '') + '>Thợ / OPS</option>' +
                  '<option value="SALE"' + (st.role === 'SALE' ? ' selected' : '') + '>Sale (Pu)</option>' +
                  '<option value="cmui"' + (st.user.username === 'cmui' ? ' selected' : '') + '>Sale (C Mụi)</option>' +
                '</select>' +
              '</label>' +
              '<label class="rh-ctrl-field">' +
                '<span class="rh-ctrl-label">Số đơn</span>' +
                '<select id="shellCountSelect" class="rh-select rh-ctrl-select" aria-label="Số lượng dữ liệu mẫu">' +
                  [12, 50, 100, 200].map(function (n) {
                    return '<option value="' + n + '"' + (st.datasetSize === n ? ' selected' : '') + '>' + n + ' đơn</option>';
                  }).join('') +
                '</select>' +
              '</label>' +
              '<label class="rh-ctrl-field">' +
                '<span class="rh-ctrl-label">Giao diện</span>' +
                '<select id="shellThemeSelect" class="rh-select rh-ctrl-select" aria-label="Chọn giao diện">' +
                  '<option value="jade-2027"' + (st.theme === 'jade-2027' ? ' selected' : '') + '>Xanh ngọc</option>' +
                  '<option value="tet-2027"' + (st.theme === 'tet-2027' ? ' selected' : '') + '>Đỏ Ruby</option>' +
                  '<option value="default"' + (st.theme === 'default' ? ' selected' : '') + '>Quanh năm</option>' +
                '</select>' +
              '</label>' +
              '<label class="rh-ctrl-field">' +
                '<span class="rh-ctrl-label">Hiệu ứng</span>' +
                '<select id="shellEffectsSelect" class="rh-select rh-ctrl-select" aria-label="Chọn mức hiệu ứng">' +
                  '<option value="full"' + (st.effects === 'full' ? ' selected' : '') + '>Đầy đủ</option>' +
                  '<option value="lite"' + (st.effects === 'lite' ? ' selected' : '') + '>Nhẹ</option>' +
                  '<option value="off"' + (st.effects === 'off' ? ' selected' : '') + '>Tắt</option>' +
                '</select>' +
              '</label>' +
            '</div>' +
            '<label class="rh-ctrl-field">' +
              '<span class="rh-ctrl-label">Trạng thái mô phỏng</span>' +
              '<select id="shellSimSelect" class="rh-select rh-ctrl-select" aria-label="Trạng thái mô phỏng">' +
                '<option value="normal"' + (st.simState === 'normal' ? ' selected' : '') + '>Bình thường</option>' +
                '<option value="loading"' + (st.simState === 'loading' ? ' selected' : '') + '>Đang tải (Loading)</option>' +
                '<option value="empty"' + (st.simState === 'empty' ? ' selected' : '') + '>Trống (Empty)</option>' +
                '<option value="error"' + (st.simState === 'error' ? ' selected' : '') + '>Lỗi tải (Error)</option>' +
              '</select>' +
            '</label>' +
            '<button type="button" class="rh-user-btn" id="shellUserBtn" aria-label="Đổi tài khoản vận hành">' +
              '<div class="rh-user-meta">' +
                '<span class="rh-user-name">' + esc(st.user.name) + '</span>' +
                '<span class="rh-user-role">' + esc(ROLE_LABELS[st.role] || st.role) + ' · ' + esc(st.user.username) + '</span>' +
              '</div>' +
              '<span class="ico ico-sm">' + icon('sliders') + '</span>' +
            '</button>' +
          '</div>' +
        '</aside>' +
        '<main id="moduleMain" class="rh-main">' +
          '<div id="simBannerSlot"></div>' +
          '<div id="moduleViewport"></div>' +
        '</main>' +
      '</div>'
    );
  }

  function buildMobileShell(st) {
    var modMeta = MODULE_META[st.module] || { label: st.module, short: st.module, icon: 'orders' };
    var slots = DOCK_SLOTS[st.role] || DOCK_SLOTS.SALE;

    var dockHtml = slots.map(function (slot) {
      if (slot === '__create__') {
        return (
          '<button type="button" class="rh-dock-create" id="dockCreateBtn" aria-label="Tạo đơn mới">' +
            '<span class="ico ico-md">' + icon('plus') + '</span>' +
          '</button>'
        );
      }
      if (slot === '__more__') {
        return (
          '<button type="button" class="rh-dock-btn" id="dockMoreBtn" aria-label="Thêm chức năng">' +
            '<span class="ico ico-sm">' + icon('menu') + '</span>' +
            '<span>Thêm</span>' +
          '</button>'
        );
      }
      var meta = MODULE_META[slot] || { short: slot, icon: 'orders' };
      var active = st.module === slot;
      return (
        '<button type="button" class="rh-dock-btn' + (active ? ' is-active' : '') + '" data-nav-mod="' + attr(slot) + '"' + (active ? ' aria-current="page"' : '') + '>' +
          '<span class="ico ico-sm">' + icon(meta.icon) + '</span>' +
          '<span>' + esc(meta.short) + '</span>' +
        '</button>'
      );
    }).join('');

    return (
      '<div class="rh-shell-mobile">' +
        '<header class="rh-topbar">' +
          '<div class="rh-topbar-left">' +
            '<span class="rh-brand-mark" aria-hidden="true">M</span>' +
            '<span class="rh-topbar-title" id="mobileTopbarTitle">' + esc(modMeta.label) + '</span>' +
          '</div>' +
          '<div class="rh-topbar-actions">' +
            '<button type="button" class="rh-role-pill" id="mobileRoleBtn" aria-label="Đổi vai trò hoặc mô phỏng">' +
              '<span class="ico ico-sm">' + icon('user') + '</span>' +
              '<span>' + esc(ROLE_LABELS[st.role] || st.role) + '</span>' +
            '</button>' +
            '<button type="button" class="rh-icon-btn" id="mobileRefreshBtn" aria-label="Làm mới">' +
              '<span class="ico ico-sm">' + icon('refresh') + '</span>' +
            '</button>' +
          '</div>' +
        '</header>' +
        '<main id="moduleMain" class="rh-main">' +
          '<div id="simBannerSlot"></div>' +
          '<div id="moduleViewport"></div>' +
        '</main>' +
        '<nav id="dock" class="rh-dock" aria-label="Điều hướng nhanh">' + dockHtml + '</nav>' +
      '</div>'
    );
  }

  function openFallbackMoreMenu() {
    var st = store().getState();
    var allowed = st.allowedModules || [];
    var host = document.getElementById('overlayHost');
    if (!host) return;
    host.innerHTML =
      '<div class="rh-backdrop" id="fallbackMoreBg" style="position:fixed;inset:0;z-index:260;background:var(--backdrop);display:grid;place-items:end center;padding:var(--space-3)">' +
        '<div role="dialog" aria-modal="true" aria-label="Menu mở rộng" style="width:100%;max-width:460px;background:var(--glass-overlay);border:1px solid var(--line);border-radius:var(--r-xl);padding:var(--space-4);display:flex;flex-direction:column;gap:var(--space-3)">' +
          '<div style="display:flex;justify-content:space-between;align-items:center">' +
            '<strong>Chức năng & Tùy chọn</strong>' +
            '<button type="button" class="rh-icon-btn" id="fallbackMoreClose" aria-label="Đóng">' + '<span class="ico ico-sm">' + icon('close') + '</span>' + '</button>' +
          '</div>' +
          '<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-2)">' +
            allowed.map(function (m) {
              var meta = MODULE_META[m] || { label: m, icon: 'orders' };
              return '<button type="button" class="rh-btn rh-btn-secondary" data-fb-nav="' + attr(m) + '">' + '<span class="ico ico-sm">' + icon(meta.icon) + '</span><span>' + esc(meta.label) + '</span></button>';
            }).join('') +
          '</div>' +
        '</div>' +
      '</div>';
    document.getElementById('fallbackMoreBg').addEventListener('click', function (e) {
      if (e.target.id === 'fallbackMoreBg') host.innerHTML = '';
    });
    document.getElementById('fallbackMoreClose').addEventListener('click', function () {
      host.innerHTML = '';
    });
    host.querySelectorAll('[data-fb-nav]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        host.innerHTML = '';
        navigate(btn.getAttribute('data-fb-nav'));
      });
    });
  }

  function bindChromeEvents() {
    var root = document.getElementById('appRoot');
    if (!root) return;

    root.querySelectorAll('[data-nav-mod]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        navigate(btn.getAttribute('data-nav-mod'));
      });
    });

    var createBtn = document.getElementById('shellCreateBtn') || document.getElementById('dockCreateBtn');
    if (createBtn) {
      createBtn.addEventListener('click', function () {
        if (NS.overlays && typeof NS.overlays.openOrderForm === 'function') {
          NS.overlays.openOrderForm(null);
        } else {
          toast('Biểu mẫu tạo đơn đang được khởi tạo.');
        }
      });
    }

    var roleSel = document.getElementById('shellRoleSelect');
    if (roleSel) {
      roleSel.addEventListener('change', function (e) {
        var r = store().setRole(e.target.value);
        if (r && r.ok) toast('Đang xem vai trò: ' + r.user.name + ' (' + r.user.role + ')');
      });
    }

    var countSel = document.getElementById('shellCountSelect');
    if (countSel) {
      countSel.addEventListener('change', function (e) {
        store().setDatasetSize(Number(e.target.value));
        toast('Đã chuyển sang bộ dữ liệu ' + e.target.value + ' đơn.');
      });
    }

    var themeSel = document.getElementById('shellThemeSelect');
    if (themeSel) {
      themeSel.addEventListener('change', function (e) {
        var val = e.target.value;
        store().setTheme(val);
        syncThemeMeta(val);
        toast(
          val === 'jade-2027'
            ? 'Đã bật giao diện Tết Đinh Mùi 2027 · Xanh ngọc.'
            : val === 'tet-2027'
            ? 'Đã bật giao diện Tết Đinh Mùi 2027 · Đỏ Ruby.'
            : 'Đã chuyển sang giao diện Quanh năm.'
        );
      });
    }

    var effectsSel = document.getElementById('shellEffectsSelect');
    if (effectsSel) {
      effectsSel.addEventListener('change', function (e) {
        store().setEffects(e.target.value);
        toast('Mức hiệu ứng: ' + (e.target.value === 'full' ? 'Đầy đủ' : e.target.value === 'lite' ? 'Nhẹ' : 'Tắt'));
      });
    }

    var simSel = document.getElementById('shellSimSelect');
    if (simSel) {
      simSel.addEventListener('change', function (e) {
        store().setSimState(e.target.value);
      });
    }

    var userBtn = document.getElementById('shellUserBtn');
    if (userBtn) {
      userBtn.addEventListener('click', function () {
        if (NS.overlays && typeof NS.overlays.openRoleModal === 'function') {
          NS.overlays.openRoleModal();
        }
      });
    }

    var mobileRoleBtn = document.getElementById('mobileRoleBtn');
    if (mobileRoleBtn) {
      mobileRoleBtn.addEventListener('click', function () {
        if (NS.overlays && typeof NS.overlays.openRoleModal === 'function') {
          NS.overlays.openRoleModal();
        } else {
          openFallbackMoreMenu();
        }
      });
    }

    var mobileRefreshBtn = document.getElementById('mobileRefreshBtn');
    if (mobileRefreshBtn) {
      mobileRefreshBtn.addEventListener('click', function () {
        renderNow();
        toast('Đã làm mới dữ liệu.');
      });
    }

    var dockMoreBtn = document.getElementById('dockMoreBtn');
    if (dockMoreBtn) {
      dockMoreBtn.addEventListener('click', function () {
        if (NS.overlays && typeof NS.overlays.openMobileMenu === 'function') {
          NS.overlays.openMobileMenu();
        } else {
          openFallbackMoreMenu();
        }
      });
    }
  }

  function syncChromeState(st, badges) {
    document.querySelectorAll('[data-nav-mod]').forEach(function (btn) {
      var on = btn.getAttribute('data-nav-mod') === st.module;
      btn.classList.toggle('is-active', on);
      if (on) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    Object.keys(badges).forEach(function (k) {
      var el = document.querySelector('[data-nav-badge="' + k + '"]');
      if (el) el.textContent = String(badges[k]);
    });

    var mobileTitle = document.getElementById('mobileTopbarTitle');
    if (mobileTitle) {
      var meta = MODULE_META[st.module] || { label: st.module };
      mobileTitle.textContent = meta.label;
    }

    var simSel = document.getElementById('shellSimSelect');
    if (simSel && simSel.value !== st.simState) simSel.value = st.simState;
    var themeSel = document.getElementById('shellThemeSelect');
    if (themeSel && themeSel.value !== st.theme) themeSel.value = st.theme;
    var effectsSel = document.getElementById('shellEffectsSelect');
    if (effectsSel && effectsSel.value !== st.effects) effectsSel.value = st.effects;
    var countSel = document.getElementById('shellCountSelect');
    if (countSel && Number(countSel.value) !== st.datasetSize) countSel.value = String(st.datasetSize);
    var roleSel = document.getElementById('shellRoleSelect');
    if (roleSel) {
      var desired = st.user.username === 'cmui' ? 'cmui' : st.role;
      if (roleSel.value !== desired) roleSel.value = desired;
    }
  }

  function renderSimBanner(st) {
    var slot = document.getElementById('simBannerSlot');
    if (!slot) return;
    if (st.simState === 'normal') {
      if (slot.firstChild) slot.innerHTML = '';
      return;
    }
    var labels = {
      loading: 'Đang mô phỏng trạng thái Đang tải (Skeleton Loading)',
      empty: 'Đang mô phỏng trạng thái Danh sách trống (Empty State)',
      error: 'Đang mô phỏng trạng thái Lỗi tải dữ liệu (Error State)'
    };
    slot.innerHTML =
      '<div class="rh-state-banner" role="status">' +
        '<span>' + esc(labels[st.simState] || st.simState) + '</span>' +
        '<button type="button" class="rh-btn rh-btn-sm rh-btn-secondary" id="simResetNormalBtn">Khôi phục bình thường</button>' +
      '</div>';
    var btn = document.getElementById('simResetNormalBtn');
    if (btn) {
      btn.addEventListener('click', function () {
        store().setSimState('normal');
      });
    }
  }

  function renderActiveView(st, isModuleChange) {
    var viewport = document.getElementById('moduleViewport');
    if (!viewport) return;

    var activeEl = document.activeElement;
    var focusState = null;
    if (activeEl && activeEl.id && viewport.contains(activeEl)) {
      focusState = {
        id: activeEl.id,
        start: typeof activeEl.selectionStart === 'number' ? activeEl.selectionStart : null,
        end: typeof activeEl.selectionEnd === 'number' ? activeEl.selectionEnd : null
      };
    }

    var savedScrollY = isModuleChange ? (moduleScrollY[st.module] || 0) : window.scrollY;
    var mod = st.module;
    var view = NS.views && NS.views[mod];

    if (typeof view === 'function') {
      view(viewport, st);
    } else if (view && typeof view.render === 'function') {
      view.render(viewport, st);
    } else {
      viewport.innerHTML =
        '<div class="rh-empty-state">' +
          '<span class="ico ico-lg">' + icon((MODULE_META[mod] || {}).icon || 'flower') + '</span>' +
          '<h3>Đang nạp phân hệ ' + esc((MODULE_META[mod] || { label: mod }).label) + '</h3>' +
          '<p>Vui lòng chờ giây lát trong khi mô-đun giao diện hoàn tất khởi tạo.</p>' +
        '</div>';
    }

    if (focusState && !isModuleChange) {
      var nextFocus = document.getElementById(focusState.id);
      if (nextFocus && document.activeElement !== nextFocus) {
        try {
          nextFocus.focus({ preventScroll: true });
          if (focusState.start !== null && typeof nextFocus.setSelectionRange === 'function') {
            nextFocus.setSelectionRange(focusState.start, focusState.end);
          }
        } catch (_) {}
      }
    }

    if (window.scrollY !== savedScrollY) {
      window.scrollTo(0, savedScrollY);
    }
  }

  function renderApp(forceChrome) {
    var s = store();
    if (!s) return;
    var st = s.getState();
    syncThemeMeta(st.theme);

    var mobile = isMobile();
    var chromeKey = [
      mobile ? 'm' : 'd',
      st.role,
      st.user.username,
      st.theme,
      st.effects,
      st.datasetSize
    ].join('|');

    var badges = getNavBadges(st);
    var root = document.getElementById('appRoot');
    if (!root) return;

    var moduleChanged = activeModule !== st.module;

    if (forceChrome || chromeKey !== lastChromeKey || !document.getElementById('moduleViewport')) {
      lastChromeKey = chromeKey;
      root.innerHTML = mobile ? buildMobileShell(st) : buildDesktopShell(st, badges);
      bindChromeEvents();
      activeModule = st.module;
      renderSimBanner(st);
      renderActiveView(st, true);
      return;
    }

    syncChromeState(st, badges);
    activeModule = st.module;
    renderSimBanner(st);
    renderActiveView(st, moduleChanged);
  }

  function renderNow() {
    renderApp(false);
  }

  /* ========================== POINTER MICRO-BURSTS ========================== */
  function bindGlobalInteractions() {
    document.addEventListener('pointerdown', function (e) {
      var s = store();
      if (!s) return;
      var st = s.getState();
      if (st.effects === 'off' || st.theme === 'default') return;
      if (!NS.fireworks || typeof NS.fireworks.triggerBurst !== 'function') return;
      if (e.target && e.target.closest('input, textarea, select, button, a, label, [role="dialog"], .rh-popover')) return;
      var now = Date.now();
      if (now - lastBurstAt < 180) return;
      lastBurstAt = now;
      NS.fireworks.triggerBurst(e.clientX, e.clientY, 'touch');
    }, { passive: true });

    var onMediaChange = function () {
      renderApp(true);
    };
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onMediaChange);
    } else if (typeof mq.addListener === 'function') {
      mq.addListener(onMediaChange);
    }

    var opening = document.getElementById('opening');
    if (opening) {
      opening.addEventListener('click', function () {
        dismissSplash(true);
      });
    }
  }

  /* ========================== BOOT ========================== */
  function boot() {
    if (isBooted) return;
    isBooted = true;

    var bootOpts = applyUrlParams();
    var s = store();
    if (s) {
      s.subscribe(function () {
        renderApp(false);
      });
    }

    bindGlobalInteractions();
    renderApp(true);
    dismissSplash(bootOpts.skipSplash);
  }

  NS.toast = toast;
  NS.navigate = navigate;
  NS.replaySplash = replaySplash;
  NS.isMobile = isMobile;
  NS.renderNow = renderNow;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();

import { state } from '../state/store.js';
import { escapeHtml, getMember } from '../utils/helpers.js';

const FALLBACK_LOGO_SVG = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%23141416'/%3E%3Ctext x='32' y='40' text-anchor='middle' font-family='Arial,sans-serif' font-weight='900' font-size='22' fill='%23fb923c'%3EA%C3%97S%3C/text%3E%3C/svg%3E";

function isDarkModeActive() {
  if (typeof document !== 'undefined' && document.documentElement?.getAttribute('data-theme') === 'dark') {
    return true;
  }
  try {
    return localStorage.getItem('as_theme_mode_2026') === 'dark';
  } catch {
    return false;
  }
}

function getEffectiveLogoSrc() {
  const custom =
    state.customLogoDataUrl ||
    state.customLogoUrl ||
    state.studioLogoUrl ||
    (() => {
      try {
        return localStorage.getItem('as_custom_logo_2026') || '';
      } catch {
        return '';
      }
    })();

  if (
    custom &&
    (custom.startsWith('data:image/') ||
      custom.startsWith('http://') ||
      custom.startsWith('https://') ||
      custom.startsWith('./') ||
      custom.startsWith('/'))
  ) {
    return custom;
  }
  return './assets/logo.png';
}

function readSavedAvatarsMap() {
  try {
    return JSON.parse(localStorage.getItem('as_member_avatars_2026') || '{}') || {};
  } catch {
    return {};
  }
}

function getMemberInitials(m) {
  const parts = String(m?.name || m?.shortLabel || 'AS').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
  }
  return String(m?.shortLabel || m?.name || 'AS').slice(0, 2).toUpperCase();
}

/**
 * Bộ điều khiển Auto-hide Bottom Nav & Brand Header mượt mà trên mọi tab (V5):
 * - Bắt sự kiện scroll ở cấp document (capture: true) nên ăn 100% ở mọi tab (Home, Lịch, Bảng CT, NS Rảnh, CTP, Công nợ).
 * - Dùng WeakMap lưu vị trí cuộn riêng cho từng container cuộn dọc, bỏ qua cuộn ngang và modal.
 * - Khi xoay ngang cuộn xuống: CHỈ trượt ẩn #as-top-brand-bar (dòng ACTION x SAY), giữ nguyên thanh chọn Năm/Tháng ở mọi tab.
 */
if (typeof window !== 'undefined' && !window.__asLandscapeAutoHideV5) {
  window.__asLandscapeAutoHideV5 = true;
  const lastScrollMap = new WeakMap();
  let hideState = false;
  let orientLockUntil = 0;

  function applyChromeHidden(hidden) {
    hideState = Boolean(hidden);
    const nav = document.getElementById('as-bottom-nav');
    const brandBar = document.getElementById('as-top-brand-bar');
    const hdr = document.getElementById('as-top-header');
    const isLandscapeLow = window.innerWidth > window.innerHeight && window.innerHeight <= 520;

    if (nav) {
      nav.classList.toggle('as-nav-hidden', hideState);
      nav.classList.toggle('as-nav-hidden-landscape', hideState);
    }
    if (brandBar) {
      brandBar.classList.toggle('as-brand-hidden', hideState && isLandscapeLow);
    }
    if (hdr) {
      hdr.classList.toggle('as-header-compact-landscape', hideState && isLandscapeLow);
    }
    document.body.classList.toggle('as-ctp-nav-hidden', hideState);
    document.body.classList.toggle('as-nav-hidden-landscape', hideState && isLandscapeLow);
  }

  function syncPhoneLandscapeClass() {
    const isPhoneLandscape =
      window.innerWidth > window.innerHeight &&
      window.innerHeight <= 520 &&
      window.innerWidth <= 960;
    document.body.classList.toggle('as-phone-landscape', isPhoneLandscape);
  }

  function processScrollContainer(el) {
    if (!el || el === document || el === window) return;
    if (typeof el.scrollTop !== 'number') return;
    if (Date.now() < orientLockUntil) return;

    // Bỏ qua các modal/sheet hoặc vùng chỉ cuộn ngang
    if (el.closest?.('.ios-sheet, .as-backdrop-anim, #as-more-drawer-sheet')) return;
    const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
    if (maxScroll <= 24) return;

    const curY = Math.max(0, Math.min(el.scrollTop, maxScroll));
    const prevY = lastScrollMap.get(el);
    lastScrollMap.set(el, curY);
    if (prevY === undefined) return;

    const delta = curY - prevY;
    if (curY <= 16) {
      if (hideState) applyChromeHidden(false);
    } else if (delta > 8) {
      if (!hideState) applyChromeHidden(true);
    } else if (delta < -8) {
      if (hideState) applyChromeHidden(false);
    }
  }

  window.asHandleLandscapeScroll = function (el) {
    processScrollContainer(el);
  };

  // Bắt mọi container cuộn dọc trong app để không tab nào bị sót
  document.addEventListener('scroll', (e) => {
    const target = e.target;
    if (target && target.nodeType === 1) {
      processScrollContainer(target);
    }
  }, { capture: true, passive: true });

  window.asResetNavVisibility = function () {
    applyChromeHidden(false);
  };

  window.asScrollActiveMonthIntoView = function () {
    requestAnimationFrame(() => {
      document.querySelectorAll('.as-month-scroller-sync').forEach(scroller => {
        const active = scroller.querySelector('[data-month-active="1"]');
        if (active && typeof active.scrollIntoView === 'function') {
          try {
            active.scrollIntoView({ behavior: 'instant', inline: 'center', block: 'nearest' });
          } catch {}
        }
      });
    });
  };

  window.asToggleMoreDrawer = function (forceVal) {
    state.moreDrawerOpen = typeof forceVal === 'boolean' ? forceVal : !state.moreDrawerOpen;
    const sheet = document.getElementById('as-more-drawer-sheet');
    const backdrop = document.getElementById('as-more-drawer-backdrop');
    if (sheet && backdrop) {
      backdrop.classList.toggle('hidden', !state.moreDrawerOpen);
      sheet.classList.toggle('hidden', !state.moreDrawerOpen);
      return;
    }
    if (typeof window.renderApp === 'function') window.renderApp();
  };

  const handleViewportShift = () => {
    orientLockUntil = Date.now() + 450;
    syncPhoneLandscapeClass();
    applyChromeHidden(false);
  };

  window.addEventListener('orientationchange', handleViewportShift, { passive: true });
  window.addEventListener('resize', handleViewportShift, { passive: true });
  syncPhoneLandscapeClass();
}

/**
 * Thanh chọn Năm + Tháng thống nhất 100% theo style tab Công nợ:
 * - Pill đen cho Năm (`2026 ▾`)
 * - Pill cam-đỏ cho Tháng đang chọn (`T12`)
 * - Nút chạm cao 28px (dễ bấm bằng ngón tay kể cả khi xoay ngang)
 */
export function renderUnifiedDateBarHtml(mode = 'shows') {
  const visibleYears = (Array.isArray(state.visibleYears) && state.visibleYears.length > 0
    ? state.visibleYears.map(Number).filter(n => !Number.isNaN(n))
    : [2026, 2027]);
  const activeYear = Number(state.selectedYear) || visibleYears[0] || new Date().getFullYear();
  const curYearIdx = visibleYears.indexOf(activeYear);
  const nextYear = visibleYears[(curYearIdx >= 0 ? curYearIdx + 1 : 0) % visibleYears.length];

  const isCtp = mode === 'ctp';
  const isShows = mode === 'shows';
  const activeMonth = isCtp ? Number(state.ctpMonth) : Number(state.selectedMonth);
  const isAllMonths = isShows && Boolean(state.filterAllMonthsInList);

  const onMonthClick = (m) => (isCtp ? `ctpActions.setMonth(${m})` : `appActions.setMonth(${m})`);

  if (typeof window !== 'undefined' && window.asScrollActiveMonthIntoView) {
    window.asScrollActiveMonthIntoView();
  }

  const yearControlHtml = visibleYears.length > 2
    ? `
      <label
        title="Chọn năm"
        style="background-color: var(--hero-bg); color: #ffffff;"
        class="as-unified-year-pill relative h-7 px-2.5 rounded-[8px] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer select-none shrink-0"
      >
        <span>${activeYear}</span>
        <span class="text-[8.5px] opacity-75">▾</span>
        <select
          aria-label="Chọn năm"
          onchange="appActions.setYear(Number(this.value))"
          class="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
        >
          ${visibleYears.map(y => `<option value="${y}" ${y === activeYear ? 'selected' : ''}>${y}</option>`).join('')}
        </select>
      </label>
    `
    : `
      <button
        type="button"
        onclick="appActions.setYear(${nextYear})"
        title="Bấm để đổi ${visibleYears.join(' / ')}"
        style="background-color: var(--hero-bg); color: #ffffff;"
        class="as-unified-year-pill h-7 px-2.5 rounded-[8px] text-[11px] font-extrabold border-0 cursor-pointer inline-flex items-center gap-1 shrink-0 transition active:scale-95"
      >
        <span>${activeYear}</span>
        <span class="text-[8.5px] opacity-75">▾</span>
      </button>
    `;

  return `
    <div class="flex items-center gap-2 min-w-0 w-full tabular-nums">
      ${yearControlHtml}
      <div class="as-month-scroller-sync flex items-center gap-1 overflow-x-auto no-scrollbar flex-1 min-w-0 py-0.5" style="-webkit-overflow-scrolling: touch; touch-action: pan-x;">
        ${isShows ? `
          <button
            type="button"
            onclick="appActions.toggleAllMonths()"
            ${isAllMonths ? 'data-month-active="1"' : ''}
            style="${isAllMonths ? 'background: var(--accent-grad); color: #ffffff;' : 'background: transparent; color: var(--text-primary);'}"
            class="as-unified-month-btn h-7 px-2.5 rounded-[8px] border-0 text-[11px] ${isAllMonths ? 'font-extrabold' : 'font-bold'} whitespace-nowrap shrink-0 cursor-pointer transition"
          >Cả năm</button>
        ` : ''}
        ${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(m => {
          const active = !isAllMonths && activeMonth === m;
          return `
            <button
              type="button"
              onclick="${onMonthClick(m)}"
              ${active ? 'data-month-active="1"' : ''}
              style="${active ? 'background: var(--accent-grad); color: #ffffff;' : 'background: transparent; color: var(--text-secondary);'}"
              class="as-unified-month-btn h-7 px-2 rounded-[8px] border-0 text-[11px] ${active ? 'font-extrabold' : 'font-bold'} whitespace-nowrap shrink-0 cursor-pointer transition"
            >T${m}</button>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

/**
 * Header chung cho các tab con (Lịch, Bảng CT, NS Rảnh, CTP, Công nợ)
 * Tách riêng #as-top-brand-bar (trượt ẩn mượt khi xoay ngang) và #as-top-date-bar (luôn giữ cố định, dễ bấm)
 */
export function renderHeaderHtml(bellCount = 0) {
  const uid = state.currentUserId;
  const curMem = getMember(uid) || { id: uid, name: 'Thành viên', bg: '#141416', text: '#ffffff' };
  const savedAvatars = readSavedAvatarsMap();
  const curProf = state.memberProfiles?.[uid] || {};
  const myAvatarSrc = curProf.avatarUrl || curProf.avatar || savedAvatars[uid] || '';
  const logoSrc = getEffectiveLogoSrc();
  const isDark = isDarkModeActive();
  const targetYear = Number(state.selectedYear) || new Date().getFullYear();
  const bc = state.studioBroadcast;
  const showBroadcast = Boolean(bc && bc.enabled && String(bc.text || '').trim());
  const showDateRowInHeader = state.activeTab === 'shows' && !state.zenFullscreen;

  return `
    <header
      id="as-top-header"
      style="background-color: var(--bg-surface); border-color: var(--border-subtle); font-family: var(--app-font);"
      class="as-sticky-header shrink-0 border-b z-30 tabular-nums"
    >
      ${showBroadcast ? `
        <div
          id="studio-broadcast-banner"
          data-studio-broadcast="1"
          style="background: var(--accent-grad);"
          class="px-3 py-1 text-white text-[11px] font-bold flex items-center justify-between gap-2"
        >
          <span class="truncate">📢 ${escapeHtml(bc.text)}</span>
          <button
            type="button"
            onclick="appActions.dismissBroadcast()"
            aria-label="Ẩn thông báo"
            class="w-5 h-5 rounded-full bg-white/20 text-white text-[10px] font-extrabold border-0 inline-flex items-center justify-center shrink-0 cursor-pointer"
          >✕</button>
        </div>
      ` : ''}

      <div
        id="as-top-brand-bar"
        style="padding-top: max(6px, env(safe-area-inset-top));"
        class="as-top-brand-bar px-3 sm:px-5 pb-1.5 flex items-center justify-between gap-2"
      >
        <div class="flex items-center gap-2.5 min-w-0">
          <div
            onclick="appActions.tapLogoSecret()"
            class="w-8 h-8 rounded-[10px] overflow-hidden shrink-0 cursor-pointer flex items-center justify-center text-white font-extrabold text-[10px]"
            style="background-color: var(--hero-bg);"
          >
            <img
              data-brand-logo="true"
              src="${escapeHtml(logoSrc)}"
              onerror="this.onerror=null;this.src='${FALLBACK_LOGO_SVG}'"
              alt="Action x Say"
              class="w-full h-full object-cover block"
            />
          </div>
          <div class="min-w-0 leading-tight">
            <div class="text-[13px] font-extrabold tracking-tight truncate" style="color: var(--text-primary);">ACTION x SAY</div>
            <div class="text-[10px] font-semibold flex items-center gap-1.5">
              <span style="color: var(--text-secondary);">${targetYear}</span>
              <span class="inline-flex items-center gap-1" style="color: ${state.cloudSynced ? 'var(--ok)' : 'var(--warning)'};">
                <span class="w-1.5 h-1.5 rounded-full shrink-0" style="background-color: ${state.cloudSynced ? 'var(--ok)' : 'var(--warning)'};"></span>
                <span>${state.cloudSynced ? 'Cloud' : 'Local'}</span>
              </span>
            </div>
          </div>
        </div>

        <div class="flex items-center gap-1.5 shrink-0">
          ${state.isAdminMode ? `
            <button
              type="button"
              onclick="appActions.enterBackendPortal()"
              style="background: var(--accent-grad);"
              class="h-7 px-2.5 rounded-full border-0 text-white text-[10px] font-extrabold uppercase tracking-wide inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <i class="fa-solid fa-shield-halved text-[10px]"></i>
              <span>ADMIN</span>
            </button>
          ` : ''}

          <button
            type="button"
            onclick="appActions.toggleThemeMode()"
            style="background-color: var(--bg-subtle); color: var(--text-primary);"
            class="w-8 h-8 rounded-full border-0 text-xs inline-flex items-center justify-center cursor-pointer shrink-0"
            title="Đổi giao diện Sáng / Tối"
          >
            <i class="fa-regular ${isDark ? 'fa-sun text-amber-300' : 'fa-moon'}"></i>
          </button>

          <button
            type="button"
            onclick="holdBellActions.openBellDrawer()"
            style="background-color: var(--bg-subtle); color: var(--text-primary);"
            class="relative w-8 h-8 rounded-full border-0 text-xs inline-flex items-center justify-center cursor-pointer shrink-0"
            title="Lịch giữ chỗ"
          >
            <i class="fa-regular fa-bell"></i>
            ${bellCount > 0 ? `<span style="background: var(--accent-grad);" class="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full text-white text-[9px] font-bold flex items-center justify-center">${bellCount}</span>` : ''}
          </button>

          <button
            type="button"
            onclick="appActions.openCrewPassModal()"
            title="Hồ sơ & Thẻ VIP"
            class="w-8 h-8 rounded-full overflow-hidden shrink-0 cursor-pointer border-0 p-0 font-bold text-[10px] inline-flex items-center justify-center text-white"
            style="background-color: ${escapeHtml(curMem.bg || '#141416')};"
          >
            ${myAvatarSrc
              ? `<img src="${escapeHtml(myAvatarSrc)}" alt="${escapeHtml(curMem.name)}" class="w-full h-full object-cover block" />`
              : escapeHtml(getMemberInitials(curMem))
            }
          </button>
        </div>
      </div>

      ${showDateRowInHeader ? `
        <div id="as-top-date-bar" style="border-color: var(--border-subtle);" class="as-top-date-bar px-3 sm:px-5 py-1.5 border-t flex items-center justify-between gap-2 min-h-[38px]">
          <div class="flex-1 min-w-0">${renderUnifiedDateBarHtml('shows')}</div>
          <button
            type="button"
            onclick="appActions.toggleZenFullscreen()"
            style="background-color: var(--bg-subtle); color: var(--text-secondary);"
            class="as-datebar-show-actions h-7 px-2.5 rounded-[8px] border-0 text-[10.5px] font-bold shrink-0 cursor-pointer whitespace-nowrap"
          >${state.zenFullscreen ? 'Thu gọn' : 'Mở rộng'}</button>
        </div>
      ` : ''}
    </header>
  `;
}

/**
 * Thanh điều hướng dưới đáy (Bottom Nav) + Quick Action Grid (căn giữa, không lệch góc phải)
 */
export function renderBottomNavHtml() {
  const tab = state.activeTab || 'home';
  const moreOpen = Boolean(state.moreDrawerOpen);

  const navBtn = (id, label, iconCls) => {
    const active = tab === id;
    return `
      <button
        type="button"
        onclick="state.moreDrawerOpen=false; appActions.setTab('${id}');"
        style="background-color: ${active ? 'var(--accent-soft)' : 'transparent'}; color: ${active ? 'var(--accent)' : 'var(--text-muted)'};"
        class="flex flex-col items-center justify-center py-1.5 px-0.5 rounded-[12px] border-0 cursor-pointer transition min-w-0"
      >
        <i class="${iconCls} text-[14px]"></i>
        <span class="text-[9px] sm:text-[9.5px] leading-none mt-1 tracking-tighter ${active ? 'font-extrabold' : 'font-semibold'} whitespace-nowrap">${label}</span>
      </button>
    `;
  };

  const quickActions = [
    { icon: 'fa-solid fa-user-check', color: '#059669', bg: 'rgba(16, 185, 129, 0.13)', label: 'Check NS Rảnh', sub: 'Tìm ekip trống', onClick: "window.asToggleMoreDrawer(false); appActions.setTab('free_finder');" },
    { icon: 'fa-solid fa-coins', color: '#d97706', bg: 'rgba(245, 158, 11, 0.14)', label: 'Note chi phí', sub: 'Phát sinh show', onClick: 'window.asToggleMoreDrawer(false); appActions.openQuickExpenseModal();' },
    { icon: 'fa-solid fa-clock', color: '#ea580c', bg: 'rgba(234, 88, 12, 0.13)', label: 'Giữ lịch nhanh', sub: 'Chốt chỗ tạm', onClick: 'window.asToggleMoreDrawer(false); holdBellActions.createQuickHold();' },
    { icon: 'fa-solid fa-ban', color: '#dc2626', bg: 'rgba(220, 38, 38, 0.12)', label: 'Báo bận', sub: 'Lịch cá nhân', onClick: 'window.asToggleMoreDrawer(false); busyActions.openModal();' },
    { icon: 'fa-solid fa-share-nodes', color: '#0284c7', bg: 'rgba(2, 132, 199, 0.13)', label: 'Bàn giao show', sub: 'Call Sheet Zalo', onClick: 'window.asToggleMoreDrawer(false); handoverActions.openModal();' },
    { icon: 'fa-solid fa-id-card', color: '#7c3aed', bg: 'rgba(124, 58, 237, 0.13)', label: 'Thẻ VIP', sub: 'VietQR & Hồ sơ', onClick: 'window.asToggleMoreDrawer(false); appActions.openCrewPassModal();' }
  ];

  return `
    <!-- Quick Action Grid căn giữa phía trên Bottom Nav -->
    <div
      id="as-more-drawer-backdrop"
      onclick="window.asToggleMoreDrawer && window.asToggleMoreDrawer(false)"
      class="${moreOpen ? '' : 'hidden'} fixed inset-0 z-40 bg-black/50 backdrop-blur-[2px]"
    ></div>
    <div
      id="as-more-drawer-sheet"
      style="bottom: calc(68px + env(safe-area-inset-bottom, 0px)); background-color: var(--bg-elevated); border: 1px solid var(--border-default); box-shadow: 0 24px 64px -20px rgba(0,0,0,0.58); font-family: var(--app-font);"
      class="${moreOpen ? '' : 'hidden'} as-more-grid-sheet as-sheet-slide-up fixed left-1/2 -translate-x-1/2 z-50 w-[min(94vw,420px)] rounded-[22px] p-3.5 space-y-2.5 text-[12px]"
    >
      <div class="flex items-center justify-between px-1">
        <div class="flex items-center gap-2">
          <span class="w-1.5 h-3.5 rounded-full" style="background: var(--accent-grad);"></span>
          <span class="text-[11px] font-extrabold uppercase tracking-wider" style="color: var(--text-primary);">Tiện ích nhanh</span>
        </div>
        <button
          type="button"
          onclick="window.asToggleMoreDrawer && window.asToggleMoreDrawer(false)"
          aria-label="Đóng"
          style="background-color: var(--bg-subtle); color: var(--text-secondary);"
          class="w-6 h-6 rounded-full border-0 text-[10px] font-bold inline-flex items-center justify-center cursor-pointer"
        >✕</button>
      </div>

      <div class="as-more-grid-cols grid grid-cols-2 sm:grid-cols-3 gap-2">
        ${quickActions.map(item => `
          <button
            type="button"
            onclick="${item.onClick}"
            style="background-color: var(--bg-subtle); color: var(--text-primary);"
            class="p-2.5 rounded-[14px] border-0 flex items-center sm:flex-col sm:items-start gap-2.5 sm:gap-1.5 text-left cursor-pointer transition active:scale-[0.97] hover:opacity-90"
          >
            <span style="background-color: ${item.bg}; color: ${item.color};" class="w-8 h-8 rounded-[10px] inline-flex items-center justify-center text-[13px] shrink-0">
              <i class="${item.icon}"></i>
            </span>
            <span class="min-w-0 leading-tight">
              <span class="block text-[11.5px] font-extrabold truncate">${item.label}</span>
              <span class="block text-[9.5px] font-medium truncate mt-0.5" style="color: var(--text-muted);">${item.sub}</span>
            </span>
          </button>
        `).join('')}
      </div>
    </div>

    <nav
      id="as-bottom-nav"
      style="padding-bottom: max(6px, env(safe-area-inset-bottom)); background-color: var(--bg-surface); border-color: var(--border-subtle); font-family: var(--app-font);"
      class="as-bottom-nav-wrap fixed bottom-0 left-0 right-0 z-30 border-t px-1.5 sm:px-2 pt-1.5"
    >
      <div class="max-w-2xl mx-auto grid grid-cols-7 items-center gap-0.5 sm:gap-1">
        ${navBtn('home', 'Home', 'fa-solid fa-house')}
        ${navBtn('shows', 'Lịch', 'fa-solid fa-list-ul')}
        ${navBtn('matrix', 'Bảng CT', 'fa-solid fa-calendar-days')}

        <div class="flex items-center justify-center">
          <button
            type="button"
            onclick="state.moreDrawerOpen=false; appActions.openAddModal();"
            aria-label="Nổ show mới"
            style="background: var(--accent-grad); box-shadow: 0 8px 18px -6px rgba(234, 88, 12, 0.65);"
            class="w-11 h-9 rounded-[13px] border-0 text-white text-[15px] inline-flex items-center justify-center cursor-pointer transition active:scale-95"
          >
            <i class="fa-solid fa-bolt"></i>
          </button>
        </div>

        ${navBtn('ctp', 'CTP', 'fa-solid fa-file-invoice-dollar')}
        ${navBtn('owner_stats', 'Công nợ', 'fa-solid fa-wallet')}

        <button
          type="button"
          onclick="window.asToggleMoreDrawer && window.asToggleMoreDrawer()"
          style="background-color: ${moreOpen ? 'var(--accent-soft)' : 'transparent'}; color: ${moreOpen ? 'var(--accent)' : 'var(--text-muted)'};"
          class="flex flex-col items-center justify-center py-1.5 px-0.5 rounded-[12px] border-0 cursor-pointer transition min-w-0"
        >
          <i class="fa-solid fa-bars text-[14px]"></i>
          <span class="text-[9px] sm:text-[9.5px] leading-none mt-1 tracking-tighter ${moreOpen ? 'font-extrabold' : 'font-semibold'} whitespace-nowrap">Thêm</span>
        </button>
      </div>
    </nav>
  `;
}

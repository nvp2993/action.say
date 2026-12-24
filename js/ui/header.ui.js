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
 * Bộ điều khiển Auto-hide Bottom Nav & Header ổn định trên mọi tab (dùng WeakMap theo từng vùng cuộn)
 * Tự động reset trạng thái khi đổi hướng màn hình để tránh nhảy layout trên iOS/Android
 */
if (typeof window !== 'undefined' && !window.__asLandscapeAutoHideV4) {
  window.__asLandscapeAutoHideV4 = true;
  const lastScrollMap = new WeakMap();
  let hideState = false;
  let orientLockUntil = 0;

  function applyChromeHidden(hidden) {
    hideState = Boolean(hidden);
    const nav = document.getElementById('as-bottom-nav');
    const hdr = document.getElementById('as-top-header');
    if (nav) {
      nav.classList.toggle('as-nav-hidden', hideState);
      nav.classList.toggle('as-nav-hidden-landscape', hideState);
    }
    if (hdr) {
      const isLandscapeLow = window.innerWidth > window.innerHeight && window.innerHeight <= 520;
      hdr.classList.toggle('as-header-hidden-landscape', hideState && isLandscapeLow);
    }
    document.body.classList.toggle('as-ctp-nav-hidden', hideState);
  }

  function syncPhoneLandscapeClass() {
    const isPhoneLandscape =
      window.innerWidth > window.innerHeight &&
      window.innerHeight <= 520 &&
      window.innerWidth <= 960;
    document.body.classList.toggle('as-phone-landscape', isPhoneLandscape);
  }

  window.asHandleLandscapeScroll = function (el) {
    if (!el || typeof el.scrollTop !== 'number') return;
    if (Date.now() < orientLockUntil) return;

    const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
    if (maxScroll <= 24) {
      if (hideState) applyChromeHidden(false);
      return;
    }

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
  };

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
    if (window.appActions?.setTab) {
      const sheet = document.getElementById('as-more-drawer-sheet');
      const backdrop = document.getElementById('as-more-drawer-backdrop');
      if (sheet && backdrop) {
        backdrop.classList.toggle('hidden', !state.moreDrawerOpen);
        sheet.classList.toggle('hidden', !state.moreDrawerOpen);
        return;
      }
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
 * Thanh chọn Năm + Tháng thống nhất 1 kiểu tối giản (chữ nhỏ + gạch chân gradient)
 * đồng bộ 100% giữa Lịch, Bảng CT, CTP và Công nợ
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
        style="color: var(--text-primary);"
        class="relative h-6 px-1 text-[11px] font-extrabold inline-flex items-center gap-0.5 cursor-pointer select-none shrink-0"
      >
        <span>${activeYear}</span>
        <span class="text-[9px]" style="color: var(--text-muted);">▾</span>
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
        style="color: var(--text-primary);"
        class="h-6 px-1 text-[11px] font-extrabold border-0 bg-transparent cursor-pointer inline-flex items-center gap-0.5 shrink-0 transition opacity-90 hover:opacity-100"
      >
        <span>${activeYear}</span>
        <span class="text-[9px]" style="color: var(--text-muted);">▾</span>
      </button>
    `;

  return `
    <style>
      .as-unified-month-btn {
        position: relative;
        flex: 0 0 auto;
        white-space: nowrap;
        padding: 2px 2px;
        background: transparent !important;
        border: 0 !important;
        box-shadow: none !important;
      }
      .as-unified-month-btn[data-month-active="1"]::after {
        content: "";
        position: absolute;
        left: 0;
        right: 0;
        bottom: -2px;
        height: 2px;
        border-radius: 9999px;
        background: var(--accent-grad);
      }
    </style>
    <div class="flex items-center gap-2 min-w-0 w-full tabular-nums">
      ${yearControlHtml}
      <span class="h-3.5 w-[1px] shrink-0" style="background-color: var(--border-default);"></span>
      <div class="as-month-scroller-sync flex items-center gap-2 sm:gap-2.5 overflow-x-auto no-scrollbar flex-1 min-w-0 py-0.5" style="-webkit-overflow-scrolling: touch; touch-action: pan-x;">
        ${isShows ? `
          <button
            type="button"
            onclick="appActions.toggleAllMonths()"
            ${isAllMonths ? 'data-month-active="1"' : ''}
            style="color: ${isAllMonths ? 'var(--accent)' : 'var(--text-muted)'};"
            class="as-unified-month-btn h-5 text-[10.5px] ${isAllMonths ? 'font-extrabold' : 'font-semibold'} cursor-pointer transition"
          >Tất cả</button>
        ` : ''}
        ${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(m => {
          const active = !isAllMonths && activeMonth === m;
          return `
            <button
              type="button"
              onclick="${onMonthClick(m)}"
              ${active ? 'data-month-active="1"' : ''}
              style="color: ${active ? 'var(--accent)' : 'var(--text-muted)'};"
              class="as-unified-month-btn h-5 text-[10.5px] ${active ? 'font-extrabold' : 'font-semibold'} cursor-pointer transition"
            >T${m}</button>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

/**
 * Header chung cho các tab con (Lịch, Bảng CT, NS Rảnh, CTP, Công nợ)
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
    <style>
      #as-top-header {
        transition: transform 0.22s ease, opacity 0.2s ease;
      }
      #as-top-header.as-header-hidden-landscape {
        display: none !important;
      }
    </style>
    <header
      id="as-top-header"
      style="padding-top: max(6px, env(safe-area-inset-top)); background-color: var(--bg-surface); border-color: var(--border-subtle); font-family: var(--app-font);"
      class="shrink-0 border-b z-30 tabular-nums"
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

      <div class="px-2.5 sm:px-4 py-1.5 flex items-center justify-between gap-2">
        <div class="flex items-center gap-2 min-w-0">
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
        <div style="border-color: var(--border-subtle);" class="px-2.5 sm:px-4 py-1 border-t flex items-center justify-between gap-2">
          <div class="flex-1 min-w-0">${renderUnifiedDateBarHtml('shows')}</div>
          <button
            type="button"
            onclick="appActions.toggleZenFullscreen()"
            style="background-color: var(--bg-subtle); color: var(--text-secondary);"
            class="as-datebar-show-actions h-6 px-2 rounded-[7px] border-0 text-[10px] font-bold shrink-0 cursor-pointer whitespace-nowrap"
          >${state.zenFullscreen ? 'Thu gọn' : 'Mở rộng'}</button>
        </div>
      ` : ''}
    </header>
  `;
}

/**
 * Thanh điều hướng dưới đáy (Bottom Nav) + Menu Tiện ích thêm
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
        class="flex flex-col items-center justify-center py-1.5 px-1 rounded-[12px] border-0 cursor-pointer transition min-w-0"
      >
        <i class="${iconCls} text-[14px]"></i>
        <span class="text-[9.5px] leading-none mt-1 ${active ? 'font-extrabold' : 'font-semibold'} truncate max-w-full">${label}</span>
      </button>
    `;
  };

  return `
    <style>
      #as-bottom-nav {
        transition: transform 0.22s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.2s ease;
      }
      #as-bottom-nav.as-nav-hidden,
      #as-bottom-nav.as-nav-hidden-landscape {
        transform: translate3d(0, 120%, 0) !important;
        opacity: 0 !important;
        pointer-events: none !important;
      }
    </style>

    <!-- Sheet Tiện ích thêm -->
    <div
      id="as-more-drawer-backdrop"
      onclick="window.asToggleMoreDrawer && window.asToggleMoreDrawer(false)"
      class="${moreOpen ? '' : 'hidden'} fixed inset-0 z-40 bg-black/45 backdrop-blur-[2px]"
    ></div>
    <div
      id="as-more-drawer-sheet"
      style="bottom: calc(68px + env(safe-area-inset-bottom, 0px)); background-color: var(--bg-elevated); border: 1px solid var(--border-default); box-shadow: 0 24px 60px -20px rgba(0,0,0,0.55); font-family: var(--app-font);"
      class="${moreOpen ? '' : 'hidden'} fixed right-3 z-50 w-[240px] rounded-[20px] p-2.5 space-y-1 text-[12px]"
    >
      <div class="px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider" style="color: var(--text-muted);">Tiện ích nhanh</div>
      <button type="button" onclick="window.asToggleMoreDrawer(false); appActions.setTab('free_finder');" style="color: var(--text-primary);" class="w-full px-2.5 py-2 rounded-[11px] border-0 bg-transparent hover:bg-black/5 dark:hover:bg-white/5 flex items-center gap-2.5 text-left font-bold cursor-pointer">
        <i class="fa-solid fa-user-check text-emerald-500 w-4 text-center"></i><span>Check NS Rảnh</span>
      </button>
      <button type="button" onclick="window.asToggleMoreDrawer(false); appActions.openQuickExpenseModal();" style="color: var(--text-primary);" class="w-full px-2.5 py-2 rounded-[11px] border-0 bg-transparent hover:bg-black/5 dark:hover:bg-white/5 flex items-center gap-2.5 text-left font-bold cursor-pointer">
        <i class="fa-solid fa-coins text-amber-500 w-4 text-center"></i><span>Note chi phí nhanh</span>
      </button>
      <button type="button" onclick="window.asToggleMoreDrawer(false); holdBellActions.createQuickHold();" style="color: var(--text-primary);" class="w-full px-2.5 py-2 rounded-[11px] border-0 bg-transparent hover:bg-black/5 dark:hover:bg-white/5 flex items-center gap-2.5 text-left font-bold cursor-pointer">
        <i class="fa-solid fa-clock text-orange-500 w-4 text-center"></i><span>Giữ lịch nhanh</span>
      </button>
      <button type="button" onclick="window.asToggleMoreDrawer(false); busyActions.openModal();" style="color: var(--text-primary);" class="w-full px-2.5 py-2 rounded-[11px] border-0 bg-transparent hover:bg-black/5 dark:hover:bg-white/5 flex items-center gap-2.5 text-left font-bold cursor-pointer">
        <i class="fa-solid fa-ban text-rose-500 w-4 text-center"></i><span>Báo bận cá nhân</span>
      </button>
      <button type="button" onclick="window.asToggleMoreDrawer(false); handoverActions.openModal();" style="color: var(--text-primary);" class="w-full px-2.5 py-2 rounded-[11px] border-0 bg-transparent hover:bg-black/5 dark:hover:bg-white/5 flex items-center gap-2.5 text-left font-bold cursor-pointer">
        <i class="fa-solid fa-share-nodes text-sky-500 w-4 text-center"></i><span>Bàn giao show</span>
      </button>
      <button type="button" onclick="window.asToggleMoreDrawer(false); appActions.openCrewPassModal();" style="color: var(--text-primary);" class="w-full px-2.5 py-2 rounded-[11px] border-0 bg-transparent hover:bg-black/5 dark:hover:bg-white/5 flex items-center gap-2.5 text-left font-bold cursor-pointer">
        <i class="fa-solid fa-id-card text-violet-500 w-4 text-center"></i><span>Thẻ VIP &amp; Hồ sơ</span>
      </button>
    </div>

    <nav
      id="as-bottom-nav"
      style="padding-bottom: max(6px, env(safe-area-inset-bottom)); background-color: var(--bg-surface); border-color: var(--border-subtle); font-family: var(--app-font);"
      class="fixed bottom-0 left-0 right-0 z-30 border-t px-2 pt-1.5"
    >
      <div class="max-w-2xl mx-auto grid grid-cols-7 items-center gap-1">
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
          class="flex flex-col items-center justify-center py-1.5 px-1 rounded-[12px] border-0 cursor-pointer transition min-w-0"
        >
          <i class="fa-solid fa-bars text-[14px]"></i>
          <span class="text-[9.5px] leading-none mt-1 ${moreOpen ? 'font-extrabold' : 'font-semibold'} truncate max-w-full">Thêm</span>
        </button>
      </div>
    </nav>
  `;
}

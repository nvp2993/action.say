import { state } from '../state/store.js';
import { escapeHtml, getMember, getTodayISO } from '../utils/helpers.js';
import { getFilteredShows } from '../services/show.service.js';

const DEFAULT_STUDIO_LOGO = './assets/logo.png';
const FALLBACK_LOGO_SVG = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%230f172a'/%3E%3Ctext x='32' y='40' text-anchor='middle' font-family='Arial,sans-serif' font-weight='900' font-size='22' fill='%23fbbf24'%3EA%C3%97S%3C/text%3E%3C/svg%3E";

const H_SVG = {
  shield: `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/></svg>`,
  note: `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`,
  bell: `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>`,
  clock: `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
  search: `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>`,
  list: `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="18" x="5" y="3" rx="2"/><path d="M9 8h6"/><path d="M9 12h6"/><path d="M9 16h4"/></svg>`
};

function isLandscapePhoneNow() {
  return typeof window !== 'undefined' && window.innerWidth > window.innerHeight && window.innerHeight <= 560 && window.innerWidth <= 960;
}

function getHeaderLogoSrc() {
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
  return DEFAULT_STUDIO_LOGO;
}

export function renderUnifiedDateBarHtml(mode = 'shows') {
  const activeMonth = mode === 'ctp' ? state.ctpMonth : mode === 'owner' ? state.ownerMonth : state.selectedMonth;
  const isAllActive = mode === 'shows' ? state.filterAllMonthsInList : mode === 'owner' ? state.ownerAllMonths : false;
  const showAllBtn = (mode === 'shows' || mode === 'owner');
  const allLabel = mode === 'owner' ? 'Cả năm' : 'Tất cả';
  const allClick = mode === 'owner' ? 'ownerActions.toggleAllMonths()' : 'appActions.toggleAllMonths()';
  const monthClickFn = mode === 'ctp' ? 'ctpActions.setMonth' : mode === 'owner' ? 'ownerActions.setMonth' : 'appActions.setMonth';
  const isExpanded = !!state.zenFullscreen;
  const showZenBtn = (mode === 'shows' || mode === 'matrix' || mode === 'free_finder');

  return `
    <div style="font-family: 'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, sans-serif;" class="as-date-bar-wrap tabular-nums">
      <div class="as-year-pinned">
        ${(state.visibleYears || [2026, 2027]).map(y => `
          <button type="button" onclick="appActions.setYear(${y})" class="as-year-btn ${Number(state.selectedYear) === Number(y) ? 'active' : 'inactive'}">${y}</button>
        `).join('')}
      </div>
      <div class="as-divider-v"></div>
      <div class="as-month-scroller">
        ${showAllBtn ? `<button type="button" onclick="${allClick}" class="as-month-btn ${isAllActive ? 'active' : 'inactive'}">${allLabel}</button>` : ''}
        ${[1,2,3,4,5,6,7,8,9,10,11,12].map(m => `
          <button type="button" onclick="${monthClickFn}(${m})" class="as-month-btn ${!isAllActive && activeMonth === m ? 'active' : 'inactive'}">T${m}</button>
        `).join('')}
      </div>
      ${showZenBtn ? `
        <div class="as-divider-v"></div>
        <button type="button" onclick="appActions.toggleZenFullscreen()" title="${isExpanded ? 'Thu gọn về bình thường' : 'Mở rộng bảng'}" class="shrink-0 h-6 px-2 rounded-[5px] text-[10.5px] font-semibold flex items-center justify-center transition cursor-pointer ${isExpanded ? 'bg-[#38cab3] text-white' : 'bg-[#eef0f7] hover:bg-slate-200 text-[#4d5875]'}">
          <span>${isExpanded ? 'Thu gọn' : 'Mở rộng'}</span>
        </button>
      ` : ''}
    </div>
  `;
}

function getLiveMarqueeKey(badge, sentence) {
  return `${badge}::${sentence.replace(/<[^>]+>/g, '').trim()}`;
}

function isLiveMarqueeDismissed(key) {
  if (!key) return false;
  try {
    return localStorage.getItem('as_live_marquee_dismissed_2026') === key;
  } catch {
    return false;
  }
}

function renderLiveMarqueeHtml() {
  const uid = state.currentUserId;
  const todayIso = getTodayISO();
  const tmr = new Date(); tmr.setDate(tmr.getDate() + 1);
  const tmrIso = `${tmr.getFullYear()}-${String(tmr.getMonth()+1).padStart(2,'0')}-${String(tmr.getDate()).padStart(2,'0')}`;

  const myActive = (state.shows || []).filter(s => s && !s.isCancelled && !s.isHold && (s.memberIds || []).includes(uid));
  const todayShows = myActive.filter(s => s.startDate <= todayIso && s.endDate >= todayIso);
  const tmrShows = myActive.filter(s => s.startDate <= tmrIso && s.endDate >= tmrIso);

  let badge = 'TRỐNG LỊCH', isFree = true, sentence = '';
  if (todayShows.length > 0) {
    badge = 'HÔM NAY'; isFree = false;
    sentence = `Bạn có <b>${todayShows.length} show</b> tại <b class="hl-loc">${escapeHtml(todayShows[0].location)}</b><span class="hl-reminder">— Kiểm tra pin, thẻ nhớ &amp; thiết bị sẵn sàng.</span>`;
  } else if (tmrShows.length > 0) {
    badge = 'NGÀY MAI'; isFree = false;
    sentence = `Ngày mai bạn có <b>${tmrShows.length} show</b> tại <b class="hl-loc">${escapeHtml(tmrShows[0].location)}</b><span class="hl-reminder">— Chuẩn bị thiết bị sẵn sàng.</span>`;
  } else {
    sentence = `Hôm nay &amp; Ngày mai không có show — <b class="hl-crew">Tranh thủ trả deadline hoặc nghỉ ngơi, rủ anh em cà phê lụm job thêm.</b>`;
  }

  const marqueeKey = getLiveMarqueeKey(badge, sentence);
  if (isLiveMarqueeDismissed(marqueeKey)) return '';

  return `
    <div data-live-marquee="true" data-marquee-key="${escapeHtml(marqueeKey)}" class="as-live-banner-upgraded">
      <div class="as-ticker-wrap flex items-center w-full gap-1.5">
        <div class="as-fixed-badge shrink-0 ${isFree ? 'free-mode' : ''}">
          <span class="${isFree ? 'as-green-pulse-dot' : 'as-red-pulse-dot'}"></span>
          <span>${badge}</span>
        </div>
        <div class="as-marquee-viewport flex-1 min-w-0 overflow-hidden">
          <div class="as-marquee-track flex items-center w-max">
            <div class="as-marquee-item whitespace-nowrap shrink-0 pr-8">${sentence}</div>
            <div class="as-marquee-item whitespace-nowrap shrink-0 pr-8">${sentence}</div>
            <div class="as-marquee-item whitespace-nowrap shrink-0 pr-8">${sentence}</div>
          </div>
        </div>
        <button
          type="button"
          onclick="appActions.dismissLiveMarquee()"
          title="Ẩn dòng thông báo"
          aria-label="Ẩn dòng thông báo"
          class="w-5 h-5 rounded-[5px] bg-slate-200/90 hover:bg-slate-300 text-slate-700 text-[10px] font-bold flex items-center justify-center shrink-0 cursor-pointer transition mr-1"
        >✕</button>
      </div>
    </div>
  `;
}

export function renderHeaderHtml(totalAlerts = 0) {
  const curMem = getMember(state.currentUserId);
  const prof = state.memberProfiles?.[state.currentUserId] || {};
  const savedAvatars = JSON.parse(localStorage.getItem('as_member_avatars_2026') || '{}');
  const avatarSrc = prof.avatarUrl || prof.avatar || savedAvatars[state.currentUserId] || '';
  const logoSrc = getHeaderLogoSrc();
  const isExpanded = !!state.zenFullscreen;
  const isShowsTab = state.activeTab === 'shows';
  const isLandscape = isLandscapePhoneNow();
  const filteredShowsCount = isShowsTab ? getFilteredShows().length : 0;

  const uid = state.currentUserId;
  const activeHolds = (state.shows || []).filter(s =>
    s && s.isHold && !s.isCancelled &&
    (s.ownerId === uid || (s.memberIds || []).includes(uid))
  );
  const allHoldsCount = (state.shows || []).filter(s => s && s.isHold && !s.isCancelled).length;
  const alertCount = totalAlerts > 0 ? totalAlerts : activeHolds.length;

  return `
    <header style="padding-top: max(14px, env(safe-area-inset-top)); font-family: 'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, sans-serif;" class="bg-[#22252f] text-white px-2.5 pb-2 shrink-0 border-b border-slate-800 z-30 space-y-1.5 tabular-nums">
      <div class="as-header-top-row flex items-center justify-between gap-2">
        <div class="flex items-center gap-2 min-w-0 shrink-0">
          <div onclick="appActions.tapLogoSecret()" class="w-8 h-8 rounded-[6px] bg-black overflow-hidden flex items-center justify-center shrink-0 border border-slate-700 cursor-pointer active:scale-95">
            <img data-brand-logo="true" src="${escapeHtml(logoSrc)}" onerror="this.onerror=null;this.src='${FALLBACK_LOGO_SVG}'" alt="Action x Say" class="w-full h-full object-cover" />
          </div>
          <div id="as-two-line-brand-title">
            <span class="as-title-top">LỊCH SHOW</span>
            <span class="as-title-bottom-row">
              <span class="as-title-year">${state.selectedYear}</span>
              <span id="as-compact-sync-pill" class="${state.cloudSynced ? 'is-cloud' : 'is-local'}">
                <span class="as-sync-dot"></span>
                <span>${state.cloudSynced ? 'Cloud' : 'Local'}</span>
              </span>
            </span>
          </div>
        </div>

        ${isShowsTab && !isExpanded ? `
          <div class="as-header-center-search hidden items-center flex-1 min-w-0 max-w-md px-1">
            <div class="relative w-full">
              <span class="text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none">${H_SVG.search}</span>
              <input
                id="${isLandscape ? 'search-input-box' : 'search-input-box-landscape'}"
                data-as-search-input="1"
                type="text"
                value="${escapeHtml(state.searchQuery || '')}"
                oninput="window.asSyncSearchSmooth ? window.asSyncSearchSmooth(this.value, this) : appActions.onSearchInput(this.value)"
                placeholder="Tìm Hồ Tràm, Đà Nẵng, Phú Quốc, Golf..."
                class="as-header-search-input w-full h-7 pl-7 pr-2.5 bg-white border border-[#eaedf1] rounded-[5px] text-[11px] text-[#22252f] focus:outline-none focus:border-[#38cab3]"
              />
            </div>
          </div>
        ` : ''}

        <div class="flex items-center gap-1.5 shrink-0">
          ${state.isAdminMode ? `
            <button type="button" onclick="appActions.enterBackendPortal()" class="h-7 px-2.5 rounded-[5px] bg-[#38cab3] hover:bg-[#2eb8a2] text-white text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer">
              ${H_SVG.shield}<span>ADMIN</span>
            </button>
          ` : ''}

          <button
            type="button"
            onclick="appActions.openHoldShowsFilter ? appActions.openHoldShowsFilter() : holdBellActions.openBellDrawer()"
            title="Giữ lịch"
            class="h-7 px-2.5 rounded-[5px] bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer"
          >
            ${H_SVG.clock}
            <span class="hidden sm:inline">Giữ lịch</span>
            <span class="px-1.5 py-0.2 rounded-[4px] bg-[#f7b731] text-[#22252f] text-[10px] font-bold">${allHoldsCount}</span>
          </button>

          <button
            type="button"
            onclick="appActions.openQuickExpenseModal()"
            title="Note phát sinh"
            class="h-7 px-2.5 rounded-[5px] bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer"
          >
            ${H_SVG.note}
            <span>Note phát sinh</span>
          </button>

          <button type="button" id="as-header-bell-btn" onclick="holdBellActions.openBellDrawer()" class="relative h-7 px-2 rounded-[5px] bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 inline-flex items-center justify-center transition cursor-pointer ${alertCount > 0 ? 'has-alert' : ''}" title="Thông báo">
            ${H_SVG.bell}
            ${alertCount > 0 ? `<span id="as-header-bell-badge" style="color: #ffffff !important; background-color: #f34343 !important;" class="absolute -top-1.5 -right-1.5 min-w-[16px] h-[16px] px-1 rounded-full text-white text-[9.5px] font-bold flex items-center justify-center leading-none">${alertCount}</span>` : ''}
          </button>

          <button type="button" onclick="appActions.openCrewPassModal()" title="Thẻ VIP & Hồ sơ" class="flex items-center bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-[5px] p-0.5 cursor-pointer">
            ${avatarSrc
              ? `<img src="${escapeHtml(avatarSrc)}" alt="${escapeHtml(curMem.name)}" class="w-6 h-6 rounded-[4px] object-cover shrink-0" />`
              : `<span style="background-color:${curMem.bg};color:${curMem.text}" class="w-6 h-6 rounded-[4px] text-[10px] font-bold uppercase flex items-center justify-center shrink-0">${escapeHtml((curMem.shortLabel || curMem.name || 'AS').slice(0, 2))}</span>`
            }
          </button>
        </div>
      </div>

      ${!isExpanded ? renderLiveMarqueeHtml() : ''}

      ${!isExpanded && state.readonlyMaintenanceMode ? `
        <div class="bg-[#fffbeb] border border-[#f7b731]/50 text-[#b46905] rounded-[5px] px-3 py-1.5 text-[11px] font-semibold flex items-center gap-1.5">
          ${H_SVG.shield}<span>Hệ thống đang khóa bảo trì (Chế độ chỉ xem)</span>
        </div>
      ` : ''}

      ${!isExpanded && state.studioBroadcast?.enabled && state.studioBroadcast?.text ? `
        <div data-studio-broadcast="true" class="bg-[#fff5f5] border border-[#f34343]/30 text-[#dc2626] rounded-[5px] px-3 py-1.5 text-[11px] font-semibold flex items-center gap-2">
          <span style="color: #ffffff !important; background-color: #f34343 !important;" class="text-white text-[10px] font-bold px-2 py-0.5 rounded-[4px] shrink-0 inline-flex items-center gap-1">${H_SVG.bell}<span>Thông báo</span></span>
          <span class="flex-1 text-[#dc2626] font-semibold">${escapeHtml(state.studioBroadcast.text)}</span>
          <button
            type="button"
            onclick="if(window.appActions?.dismissBroadcast){window.appActions.dismissBroadcast();}else{document.querySelectorAll('[data-studio-broadcast]').forEach(el=>el.style.display='none');}"
            title="Đóng thông báo"
            aria-label="Đóng thông báo"
            class="w-5 h-5 rounded-[4px] bg-rose-100 hover:bg-rose-200 text-[#dc2626] text-[10px] font-bold flex items-center justify-center shrink-0 cursor-pointer transition"
          >✕</button>
        </div>
      ` : ''}

      ${(state.activeTab === 'shows' || state.activeTab === 'matrix' || state.activeTab === 'free_finder') ? `
        <div class="as-header-datebar-tray">
          ${renderUnifiedDateBarHtml(state.activeTab)}
          ${isShowsTab && !isExpanded ? `
            <div class="as-datebar-show-actions hidden items-center gap-1.5 shrink-0">
              <button type="button" onclick="appActions.openZaloTomorrowModal()" class="h-6 px-2.5 rounded-[5px] text-[10px] font-semibold bg-[#38cab3] text-white inline-flex items-center gap-1 shrink-0 whitespace-nowrap">${H_SVG.list}<span>Điểm danh Mai</span></button>
              <button type="button" onclick="appActions.toggleAllMonths()" class="h-6 px-2.5 rounded-[5px] text-[10px] font-semibold border shrink-0 whitespace-nowrap ${state.filterAllMonthsInList ? 'bg-[#22252f] text-white border-[#22252f]' : 'bg-white text-slate-700 border-[#eaedf1]'}">
                ${state.filterAllMonthsInList ? `Tất cả (${(state.shows || []).length})` : `T${state.selectedMonth} (${filteredShowsCount})`}
              </button>
            </div>
          ` : ''}
        </div>
      ` : ''}
    </header>
  `;
}

export function renderBottomNavHtml() {
  const isMatrixOrCrew = state.activeTab === 'matrix' || state.activeTab === 'free_finder';

  return `
    <nav style="padding-bottom: clamp(4px, env(safe-area-inset-bottom), 12px); font-family: 'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, sans-serif;" class="bg-white border-t border-[#eaedf1] px-2 sm:px-6 pt-1.5 shrink-0 z-30">
      <div class="max-w-xl sm:max-w-none mx-auto w-full grid grid-cols-[1fr_auto_1fr] sm:flex sm:items-center sm:justify-around items-center gap-1.5 sm:gap-4">
        <div class="flex items-center justify-around gap-1 min-w-0 sm:contents">
          <button type="button" onclick="appActions.setTab('shows')" class="flex flex-col items-center py-1 px-2 rounded-[5px] whitespace-nowrap transition-colors cursor-pointer ${state.activeTab === 'shows' ? 'text-[#22252f] font-bold bg-[#f8f9fa]' : 'text-slate-500 hover:text-slate-800 font-medium'}">
            <i class="fa-solid fa-table-list text-[14px] transition-colors ${state.activeTab === 'shows' ? 'text-[#38cab3]' : 'text-slate-400'}"></i>
            <span class="text-[9.5px] sm:text-[10.5px] tracking-tight leading-none mt-1">DS SHOW</span>
          </button>
          <button type="button" onclick="appActions.setTab('matrix')" class="flex flex-col items-center py-1 px-2 rounded-[5px] whitespace-nowrap transition-colors cursor-pointer ${isMatrixOrCrew ? 'text-[#22252f] font-bold bg-[#f8f9fa]' : 'text-slate-500 hover:text-slate-800 font-medium'}">
            <i class="fa-solid fa-calendar-days text-[14px] transition-colors ${isMatrixOrCrew ? 'text-[#38cab3]' : 'text-slate-400'}"></i>
            <span class="text-[9.5px] sm:text-[10.5px] tracking-tight leading-none mt-1">CÔNG TÁC T${state.selectedMonth}</span>
          </button>
        </div>

        <button type="button" data-action="open-add-show" onclick="appActions.openAddModal()" class="active:scale-95 bg-[#38cab3] hover:bg-[#2eb8a2] text-white font-bold px-3.5 py-2 rounded-[5px] flex items-center justify-center gap-1 text-[11px] whitespace-nowrap shrink-0 transition cursor-pointer">
          <i class="fa-solid fa-bolt text-[10px]"></i><span>NỔ SHOW</span>
        </button>

        <div class="flex items-center justify-around gap-1 min-w-0 sm:contents">
          <button type="button" onclick="appActions.setTab('ctp')" class="flex flex-col items-center py-1 px-2 rounded-[5px] whitespace-nowrap transition-colors cursor-pointer ${state.activeTab === 'ctp' ? 'text-[#22252f] font-bold bg-[#f8f9fa]' : 'text-slate-500 hover:text-slate-800 font-medium'}">
            <i class="fa-solid fa-file-invoice-dollar text-[14px] transition-colors ${state.activeTab === 'ctp' ? 'text-[#38cab3]' : 'text-slate-400'}"></i>
            <span class="text-[9.5px] sm:text-[10.5px] tracking-tight leading-none mt-1">TÍNH CTP</span>
          </button>
          <button type="button" onclick="appActions.setTab('owner_stats')" class="flex flex-col items-center py-1 px-2 rounded-[5px] whitespace-nowrap transition-colors cursor-pointer ${state.activeTab === 'owner_stats' ? 'text-[#22252f] font-bold bg-[#f8f9fa]' : 'text-slate-500 hover:text-slate-800 font-medium'}">
            <i class="fa-solid fa-wallet text-[14px] transition-colors ${state.activeTab === 'owner_stats' ? 'text-[#38cab3]' : 'text-slate-400'}"></i>
            <span class="text-[9.5px] sm:text-[10.5px] tracking-tight leading-none mt-1">CÔNG NỢ</span>
          </button>
        </div>
      </div>
    </nav>
  `;
}

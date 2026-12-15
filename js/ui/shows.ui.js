import { state } from '../state/store.js';
import { POST_STATUS_OPTIONS } from '../config/constants.js';
import { escapeHtml, formatDayMonth, getMember, renderPillHtml, formatMemberRolesClean } from '../utils/helpers.js';
import { canEditShow, getFilteredShows, getVisiblePartnerText } from '../services/show.service.js';

const SVG_ICONS = {
  search: `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>`,
  checklist: `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="18" x="5" y="3" rx="2"/><path d="M9 8h6"/><path d="M9 12h6"/><path d="M9 16h4"/></svg>`,
  calendarX: `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/><path d="m14 14-4 4"/><path d="m10 14 4 4"/></svg>`,
  bolt: `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg>`,
  close: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`,
  calendarPlus: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/><path d="M12 14v6"/><path d="M9 17h6"/></svg>`,
  users: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  trash: `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>`,
  note: `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`,
  shield: `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/></svg>`,
  bell: `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>`,
  clock: `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`
};

export function renderTopHeaderUtilitiesHtml(options = {}) {
  const holdCount = Number.isFinite(options.holdCount)
    ? options.holdCount
    : (state.shows || []).filter(s => s && !s.isCancelled && s.isHold).length;
  const unreadCount = Number(options.unreadNotificationsCount || state.unreadNotificationsCount || 0);

  return `
    <div class="inline-flex items-center gap-1.5" style="font-family: 'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, sans-serif;">
      <button
        type="button"
        onclick="appActions.openHoldShowsFilter ? appActions.openHoldShowsFilter() : appActions.setFilterHold?.()"
        title="Giữ lịch"
        class="h-7 px-2.5 rounded-[5px] bg-[#f7b731]/15 hover:bg-[#f7b731]/25 text-[#b46905] border border-[#f7b731]/40 text-[11px] font-semibold inline-flex items-center gap-1.5 transition"
      >
        ${SVG_ICONS.clock}
        <span>Giữ lịch</span>
        <span class="px-1.5 py-0.2 rounded-[4px] bg-[#f7b731] text-white text-[10px] font-bold tabular-nums">${holdCount}</span>
      </button>

      <button
        type="button"
        onclick="appActions.openExtraNoteModal ? appActions.openExtraNoteModal() : appActions.openNoteModal?.()"
        title="Note phát sinh"
        class="h-7 px-2.5 rounded-[5px] bg-white hover:bg-[#f8f9fa] text-[#22252f] border border-[#eaedf1] text-[11px] font-semibold inline-flex items-center gap-1.5 transition"
      >
        ${SVG_ICONS.note}
        <span>Note phát sinh</span>
      </button>

      <button
        type="button"
        onclick="appActions.openNotificationsModal ? appActions.openNotificationsModal() : appActions.toggleNotifications?.()"
        title="Thông báo"
        class="relative h-7 px-2.5 rounded-[5px] bg-white hover:bg-[#f8f9fa] text-[#22252f] border border-[#eaedf1] text-[11px] font-semibold inline-flex items-center gap-1.5 transition"
      >
        ${SVG_ICONS.bell}
        <span class="hidden sm:inline">Thông báo</span>
        ${unreadCount > 0 ? `<span class="w-2 h-2 rounded-full bg-[#f34343]"></span>` : ''}
      </button>

      <button
        type="button"
        onclick="appActions.openBackendPortal()"
        title="Admin"
        class="h-7 px-2.5 rounded-[5px] bg-[#22252f] hover:bg-[#343a40] text-white text-[11px] font-semibold inline-flex items-center gap-1.5 transition"
      >
        ${SVG_ICONS.shield}
        <span>Admin</span>
      </button>
    </div>
  `;
}

function isLandscapePhoneNow() {
  return typeof window !== 'undefined' && window.innerWidth > window.innerHeight && window.innerHeight <= 560 && window.innerWidth <= 960;
}

function formatCompactDateRange(startDate, endDate) {
  const s = formatDayMonth(startDate) || '';
  const e = endDate && endDate !== startDate ? (formatDayMonth(endDate) || '') : '';
  if (!s && !e) return '-';
  if (e && e !== s) return `${s} → ${e}`;
  return s;
}

function getShowStatusMeta(sh) {
  if (sh.isCancelled) {
    return {
      key: 'cancelled',
      label: 'Đã hủy',
      badgeCls: 'bg-[#f34343]/12 text-[#dc2626] border border-[#f34343]/25',
      rowCls: 'bg-[#fff5f5] hover:bg-[#fee2e2]/60',
      stickyCls: 'bg-[#fff5f5]'
    };
  }
  if (sh.isHold) {
    return {
      key: 'hold',
      label: 'Giữ lịch',
      badgeCls: 'bg-[#f7b731]/18 text-[#b46905] border border-[#f7b731]/40',
      rowCls: 'bg-[#fffbeb] hover:bg-[#fef3c7]/75',
      stickyCls: 'bg-[#fffbeb]'
    };
  }
  return {
    key: 'confirmed',
    label: 'Đã chốt',
    badgeCls: 'bg-[#38cab3]/14 text-[#1d8f7d] border border-[#38cab3]/30',
    rowCls: 'bg-white hover:bg-[#f8f9fa]',
    stickyCls: 'bg-white'
  };
}

function renderShowsTableSectionHtml(filtered) {
  if (!filtered || filtered.length === 0) {
    return `
      <div id="as-shows-table-region" class="flex-1 flex flex-col items-center justify-center p-6 text-center bg-[#f8f9fa] space-y-3">
        <div class="w-12 h-12 rounded-lg bg-white border border-[#eaedf1] text-slate-400 flex items-center justify-center">
          ${SVG_ICONS.calendarX}
        </div>
        <div class="text-xs font-bold text-slate-500 uppercase tracking-wide">Chưa có dữ liệu</div>
        <button type="button" onclick="appActions.openAddModal('${state.selectedYear}-${String(state.selectedMonth).padStart(2, '0')}-01')" class="px-3.5 py-1.5 rounded-[5px] bg-[#38cab3] hover:bg-[#2eb8a2] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition">
          ${SVG_ICONS.bolt}<span>Nổ Show Mới</span>
        </button>
      </div>
    `;
  }

  return `
    <div id="as-shows-table-region" onscroll="window.asHandleLandscapeScroll && window.asHandleLandscapeScroll(this)" class="flex-1 min-h-0 overflow-auto custom-scroll relative bg-white p-2 sm:p-3">
      <div class="border border-[#eaedf1] rounded-lg overflow-hidden bg-white">
        <table class="w-full sm:table-fixed border-collapse text-xs min-w-[760px] tabular-nums">
          <thead class="sticky top-0 z-20">
            <tr class="bg-white text-[#22252f] font-bold text-[11px]">
              <th class="py-2 px-2 border-r border-b border-[#eaedf1] w-11 text-center">STT</th>
              <th class="sticky left-0 z-20 bg-white py-2 px-2.5 border-r border-b border-[#eaedf1] text-left w-32 sm:w-40">Địa điểm</th>
              <th class="py-2 px-2.5 border-r border-b border-[#eaedf1] text-left w-32 sm:w-40">Tên show - Đối tác</th>
              <th class="py-2 px-2 border-r border-b border-[#eaedf1] text-center w-24 sm:w-28 whitespace-nowrap">Ngày</th>
              <th class="py-2 px-2.5 border-r border-b border-[#eaedf1] text-left min-w-[190px] sm:w-auto">Nhân sự</th>
              <th class="py-2 px-2 border-r border-b border-[#eaedf1] text-center w-20 sm:w-24">Chủ show</th>
              <th class="py-2 px-2 border-r border-b border-[#eaedf1] text-center w-20 sm:w-24">Người tạo</th>
              <th class="py-2 px-2 border-b border-[#eaedf1] text-center w-24 whitespace-nowrap">Trạng thái</th>
            </tr>
          </thead>
          <tbody>
            ${filtered.map((sh, idx) => {
              const owner = getMember(sh.ownerId);
              const creator = getMember(sh.creatorId || sh.ownerId);
              const partner = getVisiblePartnerText(sh);
              const stMeta = getShowStatusMeta(sh);
              const cleanLoc = String(sh.location || '').replace(/^⏳\s*GIỮ LỊCH:\s*/i, '').trim() || sh.location || '-';
              const dateText = formatCompactDateRange(sh.startDate, sh.endDate);
              const postTag = sh.postStatus === 'done'
                ? `<span class="ml-1.5 px-1.5 py-0.2 rounded-[3px] bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9.5px] font-semibold">Xong</span>`
                : sh.postStatus === 'editing'
                ? `<span class="ml-1.5 px-1.5 py-0.2 rounded-[3px] bg-sky-50 text-sky-700 border border-sky-200 text-[9.5px] font-semibold">Đang dựng</span>`
                : '';

              return `
                <tr onclick="appActions.openShowDetail('${escapeHtml(sh.id)}')" class="cursor-pointer transition-colors ${stMeta.rowCls}">
                  <td class="py-2 px-2 border-r border-b border-[#eaedf1] text-center text-[11px] font-semibold text-slate-500">#${String(idx + 1).padStart(2, '0')}</td>
                  <td class="sticky left-0 z-10 ${stMeta.stickyCls} py-2 px-2.5 border-r border-b border-[#eaedf1] font-bold text-[#22252f]">
                    <div class="flex items-center gap-1.5 min-w-0">
                      <span class="w-2 h-2 rounded-full shrink-0 border border-black/15" style="background-color:${sh.color || '#dbeafe'}"></span>
                      <span class="truncate ${sh.isCancelled ? 'line-through text-rose-600' : ''}">${escapeHtml(cleanLoc)}</span>
                      ${postTag}
                    </div>
                  </td>
                  <td class="py-2 px-2.5 border-r border-b border-[#eaedf1] text-slate-600 font-medium truncate">
                    ${partner ? escapeHtml(partner) : '<span class="text-slate-300">-</span>'}
                  </td>
                  <td class="py-2 px-2 border-r border-b border-[#eaedf1] text-center font-semibold text-slate-800 whitespace-nowrap text-[11.5px]">
                    ${escapeHtml(dateText)}
                  </td>
                  <td class="py-2 px-2 border-r border-b border-[#eaedf1] min-w-[190px] sm:w-auto">
                    <div class="flex flex-wrap gap-1">
                      ${(sh.memberIds || []).map(mid => renderPillHtml(mid, 'xs')).join('')}
                      ${(sh.externalCrew || []).map((p, eIdx) => {
                        const extLabel = String(p?.name || '').trim() || `NS ${eIdx + 1}`;
                        return `<span style="background:#343a40;color:#ffffff;" class="inline-flex items-center font-semibold rounded-[4px] px-2 py-0.5 text-[10px]">CTV: ${escapeHtml(extLabel)}</span>`;
                      }).join('')}
                    </div>
                  </td>
                  <td class="py-2 px-2 border-r border-b border-[#eaedf1] text-center truncate">
                    <span class="text-[11px] font-semibold text-slate-700">${escapeHtml(owner.name)}</span>
                  </td>
                  <td class="py-2 px-2 border-r border-b border-[#eaedf1] text-center truncate">
                    <span class="text-[11px] font-medium text-slate-500">${escapeHtml(creator.name)}</span>
                  </td>
                  <td class="py-2 px-2 border-b border-[#eaedf1] text-center whitespace-nowrap">
                    <span class="inline-block px-2 py-0.5 rounded-[4px] text-[10.5px] font-semibold ${stMeta.badgeCls}">
                      ${stMeta.label}
                    </span>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

/* Gọi hàm này trong onSearchInput nếu app đang bị re-render cả thanh search gây giật/mất focus */
export function syncShowsSearchSmooth(nextQuery) {
  state.searchQuery = nextQuery;
  const filtered = getFilteredShows();
  const tableRegion = document.getElementById('as-shows-table-region');
  if (tableRegion) {
    tableRegion.outerHTML = renderShowsTableSectionHtml(filtered);
  }
  const countEl = document.getElementById('as-shows-month-count');
  if (countEl && !state.filterAllMonthsInList) {
    countEl.textContent = `T${state.selectedMonth} (${filtered.length})`;
  }
}

export function renderShowsTabHtml() {
  const filtered = getFilteredShows();
  const isLandscape = isLandscapePhoneNow();
  const searchInputId = isLandscape ? 'search-input-box-portrait' : 'search-input-box';

  return `
    <div style="font-family: 'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, sans-serif;" class="flex-1 flex flex-col min-h-0 bg-[#f8f9fa]">
      ${state.zenFullscreen ? '' : `
        <div class="as-shows-filter-bar bg-white px-2.5 py-2 border-b border-[#eaedf1] shrink-0 space-y-1.5">
          <div class="as-shows-search-row flex items-center gap-1.5">
            <div class="relative flex-1 min-w-0">
              <span class="text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none">${SVG_ICONS.search}</span>
              <input
                id="${searchInputId}"
                data-as-search-input="1"
                type="text"
                value="${escapeHtml(state.searchQuery || '')}"
                oninput="window.asSyncSearchSmooth ? window.asSyncSearchSmooth(this.value) : appActions.onSearchInput(this.value)"
                placeholder="Tìm Hồ Tràm, Đà Nẵng, Phú Quốc, Golf..."
                class="w-full pl-8 pr-2.5 py-1.5 bg-white border border-[#eaedf1] rounded-[5px] text-xs text-[#22252f] placeholder:text-slate-400 focus:outline-none focus:border-[#38cab3]"
              />
            </div>
            <button type="button" onclick="appActions.openZaloTomorrowModal()" class="px-2.5 py-1.5 rounded-[5px] text-[11px] font-semibold bg-[#38cab3] hover:bg-[#2eb8a2] text-white inline-flex items-center gap-1 shrink-0 transition">
              ${SVG_ICONS.checklist}
              <span>Điểm danh Mai</span>
            </button>
            <button type="button" onclick="appActions.toggleAllMonths()" class="px-2.5 py-1.5 rounded-[5px] text-[11px] font-semibold border shrink-0 transition ${state.filterAllMonthsInList ? 'bg-[#22252f] text-white border-[#22252f]' : 'bg-white text-slate-700 border-[#eaedf1] hover:bg-[#f8f9fa]'}">
              <span id="as-shows-month-count">${state.filterAllMonthsInList ? `Tất cả (${state.shows.length})` : `T${state.selectedMonth} (${filtered.length})`}</span>
            </button>
          </div>

          <div class="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5">
            <button type="button" onclick="appActions.setFilterMember('all')" class="px-2.5 py-1 rounded-[5px] text-[10.5px] font-semibold shrink-0 border transition ${state.filterMemberId === 'all' ? 'bg-[#22252f] text-white border-[#22252f]' : 'bg-white text-slate-600 border-[#eaedf1] hover:bg-[#f8f9fa]'}">
              Tất cả (${state.members.length})
            </button>
            ${[...state.members].sort((a, b) => (a.id === state.currentUserId ? -1 : b.id === state.currentUserId ? 1 : 0))
              .map(m => renderPillHtml(m.id, 'xs', `shrink-0 cursor-pointer ${state.filterMemberId === m.id ? 'ring-2 ring-[#38cab3]' : 'opacity-85 hover:opacity-100'}`, `onclick="appActions.setFilterMember('${m.id}')"` )).join('')}
          </div>
        </div>
      `}

      ${renderShowsTableSectionHtml(filtered)}
    </div>
  `;
}

if (typeof window !== 'undefined') {
  window.asSyncSearchSmooth = syncShowsSearchSmooth;
}

export function renderDetailModalHtml() {
  if (!state.detailShowId) return '';
  const sh = state.shows.find(s => s.id === state.detailShowId);
  if (!sh) return '';
  const editable = canEditShow(sh);
  const owner = getMember(sh.ownerId);
  const creator = getMember(sh.creatorId || sh.ownerId);
  const curPost = sh.postStatus || 'pending';
  const stMeta = getShowStatusMeta(sh);
  const dateRange = formatCompactDateRange(sh.startDate, sh.endDate);

  return `
    <div onclick="appActions.closeShowDetail()" style="font-family: 'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, sans-serif;" class="fixed inset-0 z-50 bg-slate-950/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div onclick="event.stopPropagation()" class="ios-sheet bg-white w-full max-w-md rounded-t-xl sm:rounded-xl border border-[#eaedf1] p-4 space-y-3 shadow-xl text-xs">
        <div class="flex items-start justify-between border-b border-[#eaedf1] pb-2.5">
          <div>
            <div class="flex items-center gap-1.5">
              <span class="text-[10.5px] font-semibold bg-[#f8f9fa] border border-[#eaedf1] text-slate-600 px-2 py-0.5 rounded-[4px] tabular-nums">STT #${sh.stt || '-'}</span>
              <span class="px-2 py-0.5 rounded-[4px] text-[10.5px] font-semibold ${stMeta.badgeCls}">${stMeta.label}</span>
            </div>
            <h3 class="text-sm font-bold text-[#22252f] mt-1.5">${escapeHtml(sh.location)}</h3>
            ${getVisiblePartnerText(sh) ? `<p class="text-[11.5px] text-slate-500 mt-0.5">Đối tác: <b class="text-slate-700">${escapeHtml(getVisiblePartnerText(sh))}</b></p>` : ''}
          </div>
          <button type="button" onclick="appActions.closeShowDetail()" class="w-7 h-7 rounded-[5px] bg-[#f8f9fa] hover:bg-slate-100 border border-[#eaedf1] text-slate-600 inline-flex items-center justify-center">${SVG_ICONS.close}</button>
        </div>

        ${sh.isCancelled ? `
          <div class="p-2.5 rounded-lg bg-[#fff5f5] border border-[#f34343]/25 text-[#dc2626] text-[11.5px]">
            <div class="font-bold uppercase text-[10.5px]">Show này đã báo hủy</div>
            <div class="mt-0.5">Lý do: ${escapeHtml(sh.cancelReason || 'Đã hủy lịch')}</div>
          </div>
        ` : ''}

        <div class="flex items-center justify-between text-[11.5px] bg-[#f8f9fa] border border-[#eaedf1] px-3 py-2 rounded-lg font-semibold text-slate-700 tabular-nums">
          <span>Thời gian chạy</span>
          <span class="text-[#22252f] font-bold">${escapeHtml(dateRange)}</span>
        </div>

        <div class="bg-[#f8f9fa] p-3 rounded-lg border border-[#eaedf1] space-y-1.5">
          <div class="text-[10.5px] font-bold text-slate-400 uppercase tracking-wider">Nhân sự &amp; Nhiệm vụ</div>
          <div class="space-y-1 text-xs">
            ${(sh.memberIds || []).map(id => {
              const roleStr = formatMemberRolesClean(sh.roles?.[id]);
              return `<div class="flex items-center gap-1.5 font-semibold text-slate-800"><span>-</span>${renderPillHtml(id, 'xs')}${roleStr ? `<span>-</span><span class="text-slate-600 font-medium">${escapeHtml(roleStr)}</span>` : ''}</div>`;
            }).join('')}
            ${(sh.externalCrew || []).length > 0 ? `
              <div class="border-t border-[#eaedf1] pt-1.5 mt-1.5 space-y-1">
                ${(sh.externalCrew || []).map((p, eIdx) => {
                  const extLabel = String(p?.name || '').trim() || `NS ${eIdx + 1}`;
                  const rStr = Array.isArray(p?.roles) ? p.roles.filter(Boolean).join(', ') : String(p?.roles || '').trim();
                  return `<div class="flex items-center gap-1.5 font-semibold text-slate-800"><span>-</span><span style="background:#343a40;color:#fff;" class="px-2 py-0.5 rounded-[4px] text-[10px] font-semibold">CTV: ${escapeHtml(extLabel)}</span>${rStr ? `<span>-</span><span class="text-slate-600 font-medium">${escapeHtml(rStr)}</span>` : ''}</div>`;
                }).join('')}
              </div>
            ` : ''}
          </div>
        </div>

        <div class="space-y-1.5 pt-1 border-t border-[#eaedf1]">
          <div class="text-[10.5px] font-bold text-slate-400 uppercase tracking-wider">Tiến độ Hậu kỳ</div>
          <div class="grid grid-cols-3 gap-1.5">
            ${POST_STATUS_OPTIONS.map(st => `
              <button type="button" onclick="appActions.updatePostStatus('${sh.id}', '${st.id}')" class="py-1.5 px-2 rounded-[5px] text-[11px] font-semibold border transition ${curPost === st.id ? 'bg-[#38cab3] text-white border-[#38cab3]' : 'bg-white text-slate-600 border-[#eaedf1] hover:bg-[#f8f9fa]'}">${escapeHtml(st.label)}</button>
            `).join('')}
          </div>
        </div>

        <button type="button" onclick="appActions.exportShowToAppleCalendar('${sh.id}')" class="w-full py-2 px-3 bg-white hover:bg-[#f8f9fa] border border-[#eaedf1] text-[#22252f] rounded-[5px] font-semibold text-xs flex items-center justify-center gap-1.5 transition">
          ${SVG_ICONS.calendarPlus}<span>Lưu vào Lịch iPhone (.ics)</span>
        </button>
        <button type="button" onclick="appActions.openCrewManifestModal('${sh.id}')" class="w-full py-2 px-3 bg-[#f8f9fa] hover:bg-slate-100 border border-[#eaedf1] text-[#22252f] rounded-[5px] font-semibold text-xs flex items-center justify-center gap-1.5 transition">
          ${SVG_ICONS.users}<span>Danh sách nhân sự (CCCD / SĐT)</span>
        </button>

        <div class="flex items-center justify-between text-[11px] text-slate-500 pt-1">
          <span>Chủ show: <b class="text-slate-800">${escapeHtml(owner.name)}</b></span>
          <span>Người tạo: <b class="text-slate-800">${escapeHtml(creator.name)}</b></span>
        </div>

        ${editable ? `
          <div class="flex gap-1.5 pt-0.5">
            <button type="button" onclick="appActions.openEditModal('${sh.id}')" class="flex-1 bg-[#38cab3] hover:bg-[#2eb8a2] text-white font-semibold py-2 rounded-[5px] text-xs transition">Chỉnh sửa</button>
            <button type="button" onclick="appActions.toggleCancelShow('${sh.id}')" class="px-3 py-2 rounded-[5px] text-xs font-semibold border transition ${sh.isCancelled ? 'bg-[#38cab3] text-white border-[#38cab3]' : 'bg-[#f7b731]/15 text-[#b46905] border-[#f7b731]/40'}">${sh.isCancelled ? 'Khôi phục' : 'Báo Hủy'}</button>
            <button type="button" onclick="appActions.deleteShow('${sh.id}')" title="Xóa show" class="px-3 py-2 bg-[#f34343] hover:bg-[#dc2626] text-white rounded-[5px] text-xs inline-flex items-center justify-center transition">${SVG_ICONS.trash}</button>
          </div>
        ` : `<div class="bg-[#f8f9fa] border border-[#eaedf1] p-2 rounded-[5px] text-center text-[11px] font-medium text-slate-600">Chỉ Người tạo (${escapeHtml(creator.name)}) hoặc Admin mới được sửa</div>`}
      </div>
    </div>
  `;
}

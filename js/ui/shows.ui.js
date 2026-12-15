import { state } from '../state/store.js';
import { POST_STATUS_OPTIONS } from '../config/constants.js';
import { escapeHtml, formatDayMonth, getMember, formatMemberRolesClean, formatShowDatesSmart } from '../utils/helpers.js';
import { canEditShow, getFilteredShows, getVisiblePartnerText } from '../services/show.service.js';

const SVG = {
  search: `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>`,
  list: `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="18" x="5" y="3" rx="2"/><path d="M9 8h6"/><path d="M9 12h6"/><path d="M9 16h4"/></svg>`,
  empty: `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/><path d="m14 14-4 4"/><path d="m10 14 4 4"/></svg>`,
  bolt: `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg>`,
  close: `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`,
  calPlus: `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/><path d="M12 14v6"/><path d="M9 17h6"/></svg>`,
  users: `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  trash: `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>`
};

function isLandscapePhoneNow() {
  return typeof window !== 'undefined' && window.innerWidth > window.innerHeight && window.innerHeight <= 560 && window.innerWidth <= 960;
}

function parseIsoDateParts(rawDate) {
  if (!rawDate) return null;
  if (rawDate instanceof Date && !Number.isNaN(rawDate.getTime())) {
    return {
      day: rawDate.getDate(),
      month: rawDate.getMonth() + 1,
      year: rawDate.getFullYear()
    };
  }
  const str = String(rawDate).trim();
  const isoMatch = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    return {
      year: Number(isoMatch[1]),
      month: Number(isoMatch[2]),
      day: Number(isoMatch[3])
    };
  }
  const dmyMatch = str.match(/^(\d{1,2})[-/](\d{1,2})(?:[-/](\d{2,4}))?/);
  if (dmyMatch) {
    return {
      day: Number(dmyMatch[1]),
      month: Number(dmyMatch[2]),
      year: dmyMatch[3] ? Number(dmyMatch[3]) : Number(state.selectedYear || new Date().getFullYear())
    };
  }
  return null;
}

function formatCompactDate(startDate, endDate) {
  const sParts = parseIsoDateParts(startDate);
  const eParts = parseIsoDateParts(endDate || startDate);

  if (!sParts) {
    const sFallback = formatDayMonth(startDate) || '';
    const eFallback = endDate && endDate !== startDate ? (formatDayMonth(endDate) || '') : '';
    if (!sFallback && !eFallback) return '-';
    return eFallback && eFallback !== sFallback ? `${sFallback}→${eFallback}` : sFallback;
  }

  if (!eParts || (sParts.day === eParts.day && sParts.month === eParts.month && sParts.year === eParts.year)) {
    return `${sParts.day}/${sParts.month}`;
  }

  if (sParts.month === eParts.month && sParts.year === eParts.year) {
    return `${sParts.day}→${eParts.day}/${sParts.month}`;
  }

  return `${sParts.day}/${sParts.month}→${eParts.day}/${eParts.month}`;
}

function getStatusTextMeta(sh) {
  if (sh.isCancelled) {
    return {
      label: 'Đã hủy',
      textCls: 'text-[#dc2626] font-semibold',
      rowCls: 'bg-[#fff5f5] hover:bg-[#fee2e2]/60',
      stickyBg: '#fff5f5'
    };
  }
  if (sh.isHold) {
    return {
      label: 'Giữ lịch',
      textCls: 'text-[#b46905] font-bold',
      rowCls: 'bg-[#fffbeb] hover:bg-[#fef3c7]/80',
      stickyBg: '#fffbeb'
    };
  }
  return {
    label: 'Đã chốt',
    textCls: 'text-[#1d8f7d] font-semibold',
    rowCls: 'bg-white hover:bg-[#f8f9fa]',
    stickyBg: '#ffffff'
  };
}

function renderFilterMemberPillHtml(member) {
  const isActive = state.filterMemberId === member.id;
  const bg = member.bg || '#334155';
  const color = member.text || '#ffffff';
  const styleStr = isActive
    ? `background:${bg};color:${color};box-shadow:0 0 0 1.5px #22252f;`
    : `background:${bg};color:${color};opacity:0.92;`;

  return `
    <button
      type="button"
      onclick="appActions.setFilterMember('${escapeHtml(member.id)}')"
      style="${styleStr}"
      class="h-[22px] px-2 rounded-[5px] text-[10px] font-bold tracking-wide uppercase whitespace-nowrap inline-flex items-center justify-center shrink-0 cursor-pointer transition hover:opacity-100"
    >${escapeHtml(member.name)}</button>
  `;
}

function renderCrewBadgeInRowHtml(memberId) {
  const m = getMember(memberId);
  return `
    <span
      style="background:${m.bg || '#334155'};color:${m.text || '#ffffff'}"
      class="as-crew-row-pill inline-flex items-center h-[19px] px-2 rounded-[5px] text-[10px] font-bold uppercase tracking-wide whitespace-nowrap shrink-0"
    >${escapeHtml(m.name)}</span>
  `;
}

function renderTableHtml(filtered) {
  if (!filtered || filtered.length === 0) {
    return `
      <div id="as-shows-table-region" class="flex-1 flex flex-col items-center justify-center p-6 text-center bg-[#f8f9fa] space-y-2.5">
        <div class="w-10 h-10 rounded-[5px] bg-white border border-[#eaedf1] text-slate-400 flex items-center justify-center">${SVG.empty}</div>
        <div class="text-[11px] font-bold text-slate-500 uppercase">Chưa có dữ liệu</div>
        <button type="button" onclick="appActions.openAddModal('${state.selectedYear}-${String(state.selectedMonth).padStart(2, '0')}-01')" class="px-3 py-1.5 rounded-[5px] bg-[#38cab3] hover:bg-[#2eb8a2] text-white text-[11px] font-semibold inline-flex items-center gap-1 transition">
          ${SVG.bolt}<span>Nổ Show Mới</span>
        </button>
      </div>
    `;
  }

  return `
    <div
      id="as-shows-table-region"
      onscroll="window.asHandleLandscapeScroll && window.asHandleLandscapeScroll(this)"
      style="overflow-x: auto; overflow-y: auto; -webkit-overflow-scrolling: touch; touch-action: pan-x pan-y;"
      class="flex-1 min-h-0 min-w-0 relative bg-white p-2 sm:p-2.5"
    >
      <style>
        .as-shows-sticky-stt {
          position: sticky;
          left: 0;
          width: 36px;
          min-width: 36px;
          max-width: 36px;
        }
        .as-shows-sticky-loc {
          position: sticky;
          left: 36px;
          width: 132px;
          min-width: 132px;
          max-width: 132px;
          box-shadow: 2px 0 4px -2px rgba(15, 23, 42, 0.08);
        }
        .as-ledger-table {
          min-width: 860px;
        }
        .as-col-partner { width: 140px; }
        .as-col-date { width: 108px; }
        .as-col-crew { min-width: 220px; }
        .as-col-owner { width: 88px; }
        .as-col-creator { width: 88px; }
        .as-col-status { width: 84px; }

        @media (orientation: landscape) and (max-height: 560px) {
          #as-shows-table-region {
            overflow-x: hidden !important;
            padding: 4px 6px !important;
          }
          .as-shows-table-shell {
            display: block !important;
            width: 100% !important;
            min-width: 0 !important;
          }
          .as-ledger-table {
            min-width: 0 !important;
            width: 100% !important;
            table-layout: fixed !important;
            font-size: 10px !important;
          }
          .as-ledger-table th,
          .as-ledger-table td {
            padding: 4px 5px !important;
          }
          .as-shows-sticky-stt {
            position: static !important;
            width: 28px !important;
            min-width: 28px !important;
            max-width: 28px !important;
          }
          .as-shows-sticky-loc {
            position: static !important;
            width: 112px !important;
            min-width: 0 !important;
            max-width: none !important;
            box-shadow: none !important;
          }
          .as-col-partner { width: 106px !important; }
          .as-col-date { width: 84px !important; }
          .as-col-crew { min-width: 0 !important; width: auto !important; }
          .as-col-owner { width: 68px !important; }
          .as-col-creator { width: 68px !important; }
          .as-col-status { width: 64px !important; }
          .as-crew-row-pill {
            height: 17px !important;
            padding: 0 5px !important;
            font-size: 8.5px !important;
          }
          .as-shows-filter-bar {
            display: block !important;
            padding: 4px 8px !important;
          }
          .as-shows-filter-bar > .space-y-1\\.5 > * + *,
          .as-shows-filter-bar .space-y-1\\.5 {
            gap: 4px !important;
          }
          .as-datebar-show-actions {
            display: none !important;
          }
        }
      </style>

      <div class="as-shows-table-shell inline-block min-w-full border border-[#dce2ea] rounded-[6px] overflow-hidden bg-white align-top">
        <table class="as-ledger-table w-full border-collapse text-[11px] tabular-nums">
          <thead class="sticky top-0 z-20">
            <tr class="bg-[#f1f4f9] text-[#22252f] font-bold text-[11px] border-b border-[#dce2ea]">
              <th class="as-shows-sticky-stt z-30 bg-[#f1f4f9] py-2 px-1 border-r border-[#dce2ea] text-center whitespace-nowrap">STT</th>
              <th class="as-shows-sticky-loc z-30 bg-[#f1f4f9] py-2 px-2.5 border-r border-[#dce2ea] text-left whitespace-nowrap">Địa điểm</th>
              <th class="as-col-partner py-2 px-2.5 border-r border-[#dce2ea] bg-[#f1f4f9] text-left whitespace-nowrap">Tên show - Đối tác</th>
              <th class="as-col-date py-2 px-2 border-r border-[#dce2ea] bg-[#f1f4f9] text-center whitespace-nowrap">Ngày</th>
              <th class="as-col-crew py-2 px-2 border-r border-[#dce2ea] bg-[#f1f4f9] text-left whitespace-nowrap">Nhân sự</th>
              <th class="as-col-owner py-2 px-2 border-r border-[#dce2ea] bg-[#f1f4f9] text-center whitespace-nowrap">Chủ show</th>
              <th class="as-col-creator py-2 px-2 border-r border-[#dce2ea] bg-[#f1f4f9] text-center whitespace-nowrap">Người tạo</th>
              <th class="as-col-status py-2 px-2 bg-[#f1f4f9] text-center whitespace-nowrap">Trạng thái</th>
            </tr>
          </thead>
          <tbody>
            ${filtered.map((sh, idx) => {
              const owner = getMember(sh.ownerId);
              const creator = getMember(sh.creatorId || sh.ownerId);
              const partner = getVisiblePartnerText(sh);
              const st = getStatusTextMeta(sh);
              const cleanLoc = String(sh.location || '').replace(/^⏳\s*GIỮ LỊCH:\s*/i, '').trim() || sh.location || '-';
              const dateStr = formatShowDatesSmart(sh);
              const postText = sh.postStatus === 'done'
                ? `<span class="ml-1 text-[10px] font-semibold text-[#1d8f7d]">(Xong)</span>`
                : sh.postStatus === 'editing'
                ? `<span class="ml-1 text-[10px] font-semibold text-[#0284c7]">(Đang dựng)</span>`
                : '';

              return `
                <tr onclick="appActions.openShowDetail('${escapeHtml(sh.id)}')" class="cursor-pointer transition-colors ${st.rowCls}">
                  <td style="background-color:${st.stickyBg};${sh.isHold ? 'box-shadow: inset 3px 0 0 #f7b731;' : ''}" class="as-shows-sticky-stt z-10 py-1.5 px-1 border-r border-b border-[#eaedf1] text-center text-[11px] text-slate-500 font-semibold">${idx + 1}</td>
                  <td style="background-color:${st.stickyBg};" class="as-shows-sticky-loc z-10 py-1.5 px-2.5 border-r border-b border-[#dce2ea] font-bold text-[#22252f]">
                    <div class="flex items-center gap-1.5 min-w-0">
                      <span class="w-2 h-2 rounded-full shrink-0 border border-black/15" style="background-color:${sh.color || '#dbeafe'}"></span>
                      <span class="truncate ${sh.isCancelled ? 'line-through text-[#dc2626]' : ''}">${escapeHtml(cleanLoc)}</span>
                      ${postText}
                    </div>
                  </td>
                  <td class="as-col-partner py-1.5 px-2.5 border-r border-b border-[#eaedf1] text-slate-600 truncate">
                    ${partner ? escapeHtml(partner) : '<span class="text-slate-300">-</span>'}
                  </td>
                  <td class="as-col-date py-1.5 px-2 border-r border-b border-[#eaedf1] text-center font-semibold text-slate-800 whitespace-nowrap">
                    ${escapeHtml(dateStr)}
                  </td>
                  <td class="as-col-crew py-1.5 px-2 border-r border-b border-[#eaedf1]">
                    <div class="flex flex-wrap gap-1">
                      ${(sh.memberIds || []).map(mid => renderCrewBadgeInRowHtml(mid)).join('')}
                      ${(sh.externalCrew || []).map((p, eIdx) => {
                        const extLabel = String(p?.name || '').trim() || `NS ${eIdx + 1}`;
                        return `<span class="as-crew-row-pill inline-flex items-center h-[19px] px-2 rounded-[5px] bg-[#eef0f7] text-[#22252f] text-[10px] font-semibold whitespace-nowrap shrink-0">CTV: ${escapeHtml(extLabel)}</span>`;
                      }).join('')}
                    </div>
                  </td>
                  <td class="as-col-owner py-1.5 px-2 border-r border-b border-[#eaedf1] text-center truncate">
                    <span class="font-semibold text-slate-700">${escapeHtml(owner.name)}</span>
                  </td>
                  <td class="as-col-creator py-1.5 px-2 border-r border-b border-[#eaedf1] text-center truncate">
                    <span class="text-slate-500">${escapeHtml(creator.name)}</span>
                  </td>
                  <td class="as-col-status py-1.5 px-2 border-b border-[#eaedf1] text-center whitespace-nowrap">
                    <span class="${st.textCls}">${st.label}</span>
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

function preserveSearchFocusAndCaret(inputEl, valueStr) {
  if (!inputEl) return;
  const start = typeof inputEl.selectionStart === 'number' ? inputEl.selectionStart : valueStr.length;
  const end = typeof inputEl.selectionEnd === 'number' ? inputEl.selectionEnd : valueStr.length;
  if (inputEl.value !== valueStr) {
    inputEl.value = valueStr;
  }
  if (document.activeElement !== inputEl) {
    inputEl.focus({ preventScroll: true });
  }
  try {
    inputEl.setSelectionRange(start, end);
  } catch {}
}

export function syncShowsSearchSmooth(nextQuery, sourceEl = null) {
  const val = String(nextQuery ?? '');
  state.searchQuery = val;
  const filtered = getFilteredShows();
  const tableRegion = document.getElementById('as-shows-table-region');
  if (tableRegion) {
    tableRegion.outerHTML = renderTableHtml(filtered);
  }
  const countEl = document.getElementById('as-shows-month-count');
  if (countEl && !state.filterAllMonthsInList) {
    countEl.textContent = `T${state.selectedMonth} (${filtered.length})`;
  }
  const targetInput = sourceEl || document.querySelector('input[data-as-search-input="1"]');
  preserveSearchFocusAndCaret(targetInput, val);
}

export function renderShowsTabHtml() {
  const filtered = getFilteredShows();
  const isLandscape = isLandscapePhoneNow();
  const searchId = isLandscape ? 'search-input-box-portrait' : 'search-input-box';
  const sortedFilterMembers = [...state.members].sort((a, b) =>
    a.id === state.currentUserId ? -1 : b.id === state.currentUserId ? 1 : 0
  );

  return `
    <div style="font-family: 'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, sans-serif;" class="flex-1 flex flex-col min-h-0 min-w-0 bg-[#f8f9fa]">
      ${state.zenFullscreen ? '' : `
        <div class="as-shows-filter-bar bg-white px-2.5 py-1.5 border-b border-[#eaedf1] shrink-0 space-y-1.5">
          <div class="as-shows-search-row flex items-center gap-1.5">
            <div class="relative flex-1 min-w-0">
              <span class="text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none">${SVG.search}</span>
              <input
                id="${searchId}"
                data-as-search-input="1"
                type="text"
                value="${escapeHtml(state.searchQuery || '')}"
                oninput="window.asSyncSearchSmooth(this.value, this)"
                placeholder="Tìm Hồ Tràm, Đà Nẵng, Phú Quốc, Golf..."
                class="w-full h-7 pl-7 pr-2.5 bg-white border border-[#dce2ea] rounded-[5px] text-[11px] text-[#22252f] placeholder:text-slate-400 focus:outline-none focus:border-[#38cab3]"
              />
            </div>
            <button type="button" onclick="appActions.openZaloTomorrowModal()" class="h-7 px-2.5 rounded-[5px] text-[11px] font-semibold bg-[#38cab3] hover:bg-[#2eb8a2] text-white inline-flex items-center gap-1 shrink-0 whitespace-nowrap transition cursor-pointer">
              ${SVG.list}
              <span>Điểm danh Mai</span>
            </button>
            <button type="button" onclick="appActions.toggleAllMonths()" class="h-7 px-2.5 rounded-[5px] text-[11px] font-semibold border shrink-0 whitespace-nowrap transition cursor-pointer ${state.filterAllMonthsInList ? 'bg-[#22252f] text-white border-[#22252f]' : 'bg-white text-[#22252f] border-[#dce2ea] hover:bg-[#f8f9fa]'}">
              <span id="as-shows-month-count">${state.filterAllMonthsInList ? `Tất cả (${state.shows.length})` : `T${state.selectedMonth} (${filtered.length})`}</span>
            </button>
          </div>

          <div style="display: flex !important; -webkit-overflow-scrolling: touch; touch-action: pan-x;" class="as-member-filter-strip flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5 min-w-0">
            <button
              type="button"
              onclick="appActions.setFilterMember('all')"
              class="h-[22px] px-2.5 rounded-[5px] text-[10px] font-bold uppercase tracking-wide whitespace-nowrap shrink-0 cursor-pointer transition ${
                state.filterMemberId === 'all'
                  ? 'bg-[#22252f] text-white'
                  : 'bg-[#eef0f7] text-[#22252f] hover:bg-slate-200'
              }"
            >Tất cả (${state.members.length})</button>
            ${sortedFilterMembers.map(m => renderFilterMemberPillHtml(m)).join('')}
          </div>
        </div>
      `}

      ${renderTableHtml(filtered)}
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
  const st = getStatusTextMeta(sh);
  const dateRange = formatShowDatesSmart(sh);

  return `
    <div onclick="appActions.closeShowDetail()" style="font-family: 'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, sans-serif;" class="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4 tabular-nums">
      <div onclick="event.stopPropagation()" class="ios-sheet bg-white w-full max-w-md rounded-t-[10px] sm:rounded-[6px] border border-[#dce2ea] shadow-2xl flex flex-col max-h-[90dvh] overflow-hidden text-[11.5px] text-[#22252f]">
        <div class="flex items-start justify-between gap-2.5 px-3.5 py-2.5 bg-[#22252f] text-white border-b border-slate-800 shrink-0">
          <div class="min-w-0">
            <div class="flex items-center gap-2">
              <span class="px-1.5 py-0.5 rounded-[4px] bg-[#38cab3] text-[#22252f] text-[9.5px] font-bold">STT ${sh.stt || '-'}</span>
              <span class="text-[10.5px] font-semibold text-slate-300">${st.label}</span>
            </div>
            <h3 class="text-xs sm:text-[13px] font-bold text-white mt-1 truncate">${escapeHtml(sh.location)}</h3>
            ${getVisiblePartnerText(sh) ? `<p class="text-[10.5px] text-slate-300 mt-0.5 truncate">Đối tác: <b class="text-white">${escapeHtml(getVisiblePartnerText(sh))}</b></p>` : ''}
          </div>
          <button type="button" onclick="appActions.closeShowDetail()" aria-label="Đóng" style="border-radius: 5px !important;" class="w-7 h-7 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 inline-flex items-center justify-center shrink-0 cursor-pointer">${SVG.close}</button>
        </div>

        <div style="-webkit-overflow-scrolling: touch;" class="flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scroll p-3.5 sm:p-4 space-y-2.5 bg-white">
          ${sh.isCancelled ? `
            <div class="p-2 rounded-[5px] bg-[#fff5f5] border border-[#f34343]/25 text-[#dc2626] text-[11px]">
              <div class="font-bold uppercase text-[10px]">Show này đã báo hủy</div>
              <div class="mt-0.5">Lý do: ${escapeHtml(sh.cancelReason || 'Đã hủy lịch')}</div>
            </div>
          ` : ''}

          <div class="flex items-center justify-between text-[11px] bg-[#f8f9fa] border border-[#eaedf1] px-2.5 py-1.5 rounded-[5px] text-slate-600">
            <span>Ngày chạy</span>
            <span class="text-[#22252f] font-bold">${escapeHtml(dateRange)}</span>
          </div>

          <div class="bg-[#f8f9fa] p-2.5 rounded-[5px] border border-[#eaedf1] space-y-1.5">
            <div class="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Nhân sự &amp; Nhiệm vụ</div>
            <div class="space-y-1 text-[11px]">
              ${(sh.memberIds || []).map(id => {
                const roleStr = formatMemberRolesClean(sh.roles?.[id]);
                return `<div class="flex items-center gap-1.5 text-slate-800"><span>-</span>${renderCrewBadgeInRowHtml(id)}${roleStr ? `<span>-</span><span class="text-slate-600">${escapeHtml(roleStr)}</span>` : ''}</div>`;
              }).join('')}
              ${(sh.externalCrew || []).length > 0 ? `
                <div class="border-t border-[#eaedf1] pt-1.5 mt-1.5 space-y-1">
                  ${(sh.externalCrew || []).map((p, eIdx) => {
                    const extLabel = String(p?.name || '').trim() || `NS ${eIdx + 1}`;
                    const rStr = Array.isArray(p?.roles) ? p.roles.filter(Boolean).join(', ') : String(p?.roles || '').trim();
                    return `<div class="flex items-center gap-1.5 text-slate-800"><span>-</span><span class="px-2 py-0.5 rounded-[5px] bg-[#eef0f7] text-[#22252f] text-[10px] font-semibold">CTV: ${escapeHtml(extLabel)}</span>${rStr ? `<span>-</span><span class="text-slate-600">${escapeHtml(rStr)}</span>` : ''}</div>`;
                  }).join('')}
                </div>
              ` : ''}
            </div>
          </div>

          <div class="space-y-1 pt-1 border-t border-[#eaedf1]">
            <div class="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Tiến độ Hậu kỳ</div>
            <div class="grid grid-cols-3 gap-1.5">
              ${POST_STATUS_OPTIONS.map(stOpt => `
                <button type="button" onclick="appActions.updatePostStatus('${sh.id}', '${stOpt.id}')" class="py-1.5 px-2 rounded-[5px] text-[11px] font-semibold border cursor-pointer transition ${curPost === stOpt.id ? 'bg-[#38cab3] text-white border-[#38cab3]' : 'bg-white text-slate-600 border-[#eaedf1] hover:bg-[#f8f9fa]'}">${escapeHtml(stOpt.label)}</button>
              `).join('')}
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            <button type="button" onclick="appActions.exportShowToAppleCalendar('${sh.id}')" class="py-1.5 px-2.5 bg-white hover:bg-[#f8f9fa] border border-[#dce2ea] text-[#22252f] rounded-[5px] font-semibold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer transition">
              ${SVG.calPlus}<span>Lịch iPhone (.ics)</span>
            </button>
            <button type="button" onclick="appActions.openCrewManifestModal('${sh.id}')" class="py-1.5 px-2.5 bg-[#f8f9fa] hover:bg-slate-100 border border-[#dce2ea] text-[#22252f] rounded-[5px] font-semibold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer transition">
              ${SVG.users}<span>DS CCCD / SĐT</span>
            </button>
          </div>

          <div class="flex items-center justify-between text-[10.5px] text-slate-500 pt-0.5">
            <span>Chủ show: <b class="text-slate-700">${escapeHtml(owner.name)}</b></span>
            <span>Người tạo: <b class="text-slate-700">${escapeHtml(creator.name)}</b></span>
          </div>
        </div>

        <div style="padding-bottom: max(10px, env(safe-area-inset-bottom));" class="px-3.5 sm:px-4 pt-2.5 border-t border-[#eaedf1] bg-[#f8f9fa] shrink-0">
          ${editable ? `
            <div class="flex gap-1.5">
              <button type="button" onclick="appActions.openEditModal('${sh.id}')" class="flex-1 bg-[#38cab3] hover:bg-[#2eb8a2] text-white font-bold py-1.5 rounded-[5px] text-[11px] cursor-pointer transition">Chỉnh sửa</button>
              <button type="button" onclick="appActions.toggleCancelShow('${sh.id}')" class="px-2.5 py-1.5 rounded-[5px] text-[11px] font-semibold border cursor-pointer transition ${sh.isCancelled ? 'bg-[#38cab3] text-white border-[#38cab3]' : 'bg-[#f7b731]/15 text-[#b46905] border-[#f7b731]/40'}">${sh.isCancelled ? 'Khôi phục' : 'Báo Hủy'}</button>
              <button type="button" onclick="appActions.deleteShow('${sh.id}')" title="Xóa show" class="px-2.5 py-1.5 bg-[#f34343] hover:bg-[#dc2626] text-white rounded-[5px] text-[11px] inline-flex items-center justify-center cursor-pointer transition">${SVG.trash}</button>
            </div>
          ` : `<div class="bg-white border border-[#eaedf1] py-1.5 px-2 rounded-[5px] text-center text-[10.5px] text-slate-600">Chỉ Người tạo (${escapeHtml(creator.name)}) hoặc Admin mới được sửa</div>`}
        </div>
      </div>
    </div>
  `;
}

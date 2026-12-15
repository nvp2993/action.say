import { state } from '../state/store.js';
import { escapeHtml, getSortedMembers } from '../utils/helpers.js';
import { getActiveNonCancelledShows } from '../services/show.service.js';

const M_SVG = {
  expand: `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`,
  collapse: `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`
};

export function getMatrixData() {
  const daysInMonth = new Date(state.selectedYear, state.selectedMonth, 0).getDate();
  const matrix = {};
  for (let d = 1; d <= daysInMonth; d++) {
    matrix[d] = {};
    state.members.forEach(m => { matrix[d][m.id] = []; });
  }
  getActiveNonCancelledShows().forEach(sh => {
    if (!sh.startDate || !sh.endDate) return;
    const start = new Date(sh.startDate + 'T00:00:00');
    const end = new Date(sh.endDate + 'T00:00:00');
    for (let dt = new Date(start); dt <= end; dt.setDate(dt.getDate() + 1)) {
      if (dt.getFullYear() === state.selectedYear && (dt.getMonth() + 1) === state.selectedMonth) {
        const day = dt.getDate();
        (sh.memberIds || []).forEach(mid => {
          if (matrix[day]?.[mid]) matrix[day][mid].push(sh);
        });
      }
    }
  });
  return { daysInMonth, matrix };
}

export function renderMatrixTabHtml() {
  const { daysInMonth, matrix } = getMatrixData();
  const cols = getSortedMembers();
  const compact = !!state.compactMatrix;
  const yearsList = state.visibleYears || [2026, 2027];

  return `
    <div style="font-family: 'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, sans-serif;" class="flex-1 flex flex-col min-h-0 min-w-0 bg-[#f8f9fa] tabular-nums">
      <div class="bg-white px-2 py-1.5 border-b border-[#eaedf1] shrink-0 space-y-1.5">
        <!-- DÒNG 1: FULL 1 DÒNG CHO 2 TAB BẢNG CÔNG TÁC / NHÂN SỰ RẢNH -->
        <div class="grid grid-cols-2 gap-1.5 p-0.5 rounded-[5px] bg-[#f1f4f9] border border-[#eaedf1]">
          <button
            type="button"
            onclick="appActions.setTab('matrix')"
            style="border-radius: 5px !important;"
            class="h-6 px-2.5 text-[10.5px] font-bold uppercase tracking-wide whitespace-nowrap transition cursor-pointer bg-[#38cab3] text-white text-center"
          >Bảng công tác</button>
          <button
            type="button"
            onclick="appActions.setTab('free_finder')"
            style="border-radius: 5px !important;"
            class="h-6 px-2.5 text-[10.5px] font-semibold uppercase tracking-wide whitespace-nowrap transition cursor-pointer text-[#22252f] hover:bg-white/80 text-center"
          >Nhân sự rảnh</button>
        </div>

        <!-- DÒNG 2: 2026 | 2027 + CÁC THÁNG T1..T12 + CUỐI DÒNG ICON ĐỘ RỘNG CỘT -->
        <div class="flex items-center gap-1.5 min-w-0">
          <div class="flex items-center gap-1 shrink-0">
            ${yearsList.map(y => {
              const actY = Number(state.selectedYear) === Number(y);
              return `<button type="button" onclick="appActions.setYear(${Number(y)})" style="border-radius: 5px !important;" class="h-6 px-2 text-[10.5px] font-bold shrink-0 cursor-pointer transition ${actY ? 'bg-[#22252f] text-white border border-[#22252f]' : 'bg-white text-[#22252f] border border-[#d5dbe3] hover:bg-slate-100'}">${Number(y)}</button>`;
            }).join('')}
          </div>

          <span class="h-4 w-[1px] bg-[#dce2ea] shrink-0"></span>

          <div style="-webkit-overflow-scrolling: touch; touch-action: pan-x;" class="flex items-center gap-1 min-w-0 flex-1 overflow-x-auto no-scrollbar">
            ${[1,2,3,4,5,6,7,8,9,10,11,12].map(m => {
              const actM = Number(state.selectedMonth) === m;
              return `<button type="button" onclick="appActions.setMonth(${m})" style="border-radius: 5px !important;" class="h-6 px-2 text-[10.5px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition ${actM ? 'bg-[#38cab3] text-white font-bold' : 'text-[#22252f] hover:bg-[#f1f4f9]'}">T${m}</button>`;
            }).join('')}
          </div>

          <button
            type="button"
            onclick="appActions.toggleCompactMatrix()"
            title="${compact ? 'Mở rộng cột' : 'Thu gọn cột'}"
            aria-label="${compact ? 'Mở rộng cột' : 'Thu gọn cột'}"
            style="border-radius: 5px !important;"
            class="w-6 h-6 shrink-0 inline-flex items-center justify-center transition cursor-pointer ${compact ? 'bg-[#38cab3] text-white border border-[#38cab3]' : 'bg-[#f1f4f9] hover:bg-slate-200 text-[#22252f] border border-[#dce2ea]'}"
          >${compact ? M_SVG.expand : M_SVG.collapse}</button>
        </div>
      </div>

      <!-- BẢNG CÔNG TÁC (VUỐT NGANG & DỌC MƯỢT TRÊN IPHONE 13 PRO) -->
      <div
        onscroll="window.asHandleLandscapeScroll && window.asHandleLandscapeScroll(this)"
        style="overflow-x: auto; overflow-y: auto; -webkit-overflow-scrolling: touch; touch-action: pan-x pan-y;"
        class="as-matrix-scroll-wrap flex-1 min-h-0 min-w-0 relative bg-white p-2 sm:p-2.5"
      >
        <div class="inline-block min-w-full border border-[#dce2ea] rounded-[6px] overflow-hidden bg-white align-top">
          <table style="min-width: ${compact ? '780px' : '1120px'};" class="as-matrix-table w-full border-collapse select-none table-fixed text-[11px]">
            <thead class="sticky top-0 z-20">
              <tr class="bg-[#f1f4f9] text-[#22252f] border-b border-[#dce2ea]">
                <th class="sticky left-0 z-30 bg-[#e8edf5] border-r border-[#dce2ea] py-2 px-1 text-center font-bold text-[10.5px] w-11">NGÀY</th>
                ${cols.map(mem => `<th style="width:${compact ? '58px' : '86px'};" class="as-matrix-th-member border-r border-[#dce2ea] last:border-r-0 font-bold uppercase text-center bg-[#f1f4f9] text-[#22252f] py-2 px-1 ${compact ? 'text-[9.5px]' : 'text-[10.5px]'} truncate">${escapeHtml(mem.shortLabel || mem.name)}</th>`).join('')}
              </tr>
            </thead>
            <tbody>
              ${Array.from({ length: daysInMonth }, (_, i) => i + 1).map(day => {
                const dateStr = `${state.selectedYear}-${String(state.selectedMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const safeDateStr = escapeHtml(dateStr);
                const dow = new Date(dateStr + 'T00:00:00').getDay();
                const isWeekend = dow === 0 || dow === 6;

                return `
                  <tr class="border-b border-[#eaedf1] last:border-b-0">
                    <td ondblclick="holdBellActions.openQuickHoldSheet('${safeDateStr}')" title="Nháy đúp để Giữ lịch nhanh" class="sticky left-0 z-10 border-r border-[#dce2ea] text-center font-bold ${isWeekend ? 'bg-[#fffbeb] text-[#b46905]' : 'bg-white text-[#22252f]'} py-1.5 text-[10.5px] cursor-pointer">${day}</td>
                    ${cols.map(mem => {
                      const safeMemId = escapeHtml(String(mem.id || ''));
                      const cellShows = matrix[day]?.[mem.id] || [];
                      const first = cellShows[0];
                      const safeFirstId = first ? escapeHtml(String(first.id || '')) : '';
                      const bg = first ? (first.isHold ? '#fffbeb' : (first.color || '#dbeafe')) : 'transparent';
                      const cls = first?.isHold ? 'border-l-2 border-l-[#f7b731]' : '';
                      const clickAttr = first
                        ? (cellShows.length === 1
                          ? `onclick="appActions.openShowDetail('${safeFirstId}')"`
                          : `onclick="appActions.openDayShowsPicker('${safeDateStr}', '${safeMemId}')"`)
                        : `onclick="appActions.openAddModal('${safeDateStr}', '${safeMemId}')"`;

                      return `
                        <td ${clickAttr} style="background-color:${bg};" class="border-r border-[#eaedf1] last:border-r-0 cursor-pointer px-1 py-1 text-[10px] leading-tight align-top hover:brightness-98 transition ${cls}">
                          ${first ? (cellShows.length === 1
                            ? `<div class="font-semibold text-[#22252f] break-words line-clamp-2">${escapeHtml(String(first.location || '').replace(/^⏳\s*GIỮ LỊCH:\s*/i, '').trim() || first.location)}</div>`
                            : `<span class="inline-block px-1.5 py-0.2 rounded-[4px] bg-[#22252f] text-white font-bold text-[8.5px] mb-0.5">${cellShows.length} SHOW</span>${cellShows.map((s, k) => `<div class="font-semibold text-[#22252f] truncate">${k + 1}. ${escapeHtml(String(s.location || '').replace(/^⏳\s*GIỮ LỊCH:\s*/i, '').trim() || s.location)}</div>`).join('')}`
                          ) : ''}
                        </td>
                      `;
                    }).join('')}
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

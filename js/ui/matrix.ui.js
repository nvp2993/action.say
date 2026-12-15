import { state } from '../state/store.js';
import { escapeHtml, getSortedMembers } from '../utils/helpers.js';
import { getActiveNonCancelledShows } from '../services/show.service.js';

const M_SVG = {
  calendar: `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/></svg>`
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
  const isFreeFinder = state.activeTab === 'free_finder';

  return `
    <div style="font-family: 'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, sans-serif;" class="flex-1 flex flex-col min-h-0 bg-[#f8f9fa] tabular-nums">
      <!-- DẢI CHUYỂN TAB BẢNG CÔNG TÁC / NHÂN SỰ RẢNH + ĐIỀU KHIỂN CỘT -->
      <div class="as-matrix-subbar bg-white px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 border-b border-[#eaedf1] shrink-0">
        <div class="flex items-center gap-2 flex-wrap">
          <div class="inline-flex p-0.5 rounded-[5px] bg-[#eef0f7] text-[11px] font-semibold">
            <button
              type="button"
              onclick="appActions.setTab('matrix')"
              class="h-6 px-2.5 rounded-[4px] inline-flex items-center gap-1.5 transition cursor-pointer ${
                !isFreeFinder
                  ? 'bg-[#38cab3] text-white font-bold'
                  : 'text-[#4d5875] hover:text-[#22252f]'
              }"
            >
              ${M_SVG.calendar}
              <span>Bảng công tác</span>
            </button>
            <button
              type="button"
              onclick="appActions.setTab('free_finder')"
              class="h-6 px-2.5 rounded-[4px] inline-flex items-center gap-1.5 transition cursor-pointer ${
                isFreeFinder
                  ? 'bg-[#38cab3] text-white font-bold'
                  : 'text-[#4d5875] hover:text-[#22252f]'
              }"
            >
              <span class="w-1.5 h-1.5 rounded-full ${isFreeFinder ? 'bg-white' : 'bg-[#38cab3]'}"></span>
              <span>Nhân sự rảnh</span>
            </button>
          </div>
          <span class="text-[11px] font-bold text-[#22252f] hidden sm:inline">
            Tháng ${state.selectedMonth}/${state.selectedYear}
          </span>
        </div>

        <button
          type="button"
          onclick="appActions.toggleCompactMatrix()"
          class="h-6 px-2.5 rounded-[5px] bg-[#eef0f7] hover:bg-slate-200 text-[#22252f] text-[10.5px] font-semibold transition cursor-pointer"
        >${compact ? 'Rộng cột' : 'Thu gọn cột'}</button>
      </div>

      <!-- BẢNG CÔNG TÁC KẺ Ô SẠCH -->
      <div onscroll="window.asHandleLandscapeScroll && window.asHandleLandscapeScroll(this)" class="flex-1 min-h-0 overflow-auto custom-scroll relative bg-white p-2 sm:p-2.5">
        <div class="border border-[#eaedf1] rounded-[6px] overflow-hidden bg-white">
          <table class="as-matrix-table w-full border-collapse select-none table-fixed text-[11px]">
            <thead class="sticky top-0 z-20">
              <tr class="bg-white text-[#22252f] border-b border-[#eaedf1]">
                <th class="sticky left-0 z-30 bg-[#f8f9fa] border-r border-[#eaedf1] py-1.5 px-1 text-center font-bold text-[10px] w-10">NGÀY</th>
                ${cols.map(mem => `<th style="width:${compact ? '56px' : '84px'};" class="as-matrix-th-member border-r border-[#eaedf1] font-bold uppercase text-center bg-white py-1.5 px-0.5 ${compact ? 'text-[9.5px]' : 'text-[10.5px]'} truncate">${escapeHtml(mem.shortLabel || mem.name)}</th>`).join('')}
              </tr>
            </thead>
            <tbody>
              ${Array.from({ length: daysInMonth }, (_, i) => i + 1).map(day => {
                const dateStr = `${state.selectedYear}-${String(state.selectedMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const dow = new Date(dateStr + 'T00:00:00').getDay();
                const isWeekend = dow === 0 || dow === 6;
                return `
                  <tr class="border-b border-[#eaedf1] last:border-b-0">
                    <td ondblclick="holdBellActions.openQuickHoldSheet('${dateStr}')" title="Nháy đúp để Giữ lịch nhanh" class="sticky left-0 z-10 border-r border-[#eaedf1] text-center font-bold ${isWeekend ? 'bg-[#fffbeb] text-[#b46905]' : 'bg-white text-[#22252f]'} py-1.5 text-[10.5px] cursor-pointer">${day}</td>
                    ${cols.map(mem => {
                      const cellShows = matrix[day]?.[mem.id] || [];
                      const first = cellShows[0];
                      const bg = first ? (first.isHold ? '#fffbeb' : (first.color || '#dbeafe')) : 'transparent';
                      const cls = first?.isHold ? 'border-l-2 border-l-[#f7b731]' : '';
                      const clickAttr = first
                        ? (cellShows.length === 1
                          ? `onclick="appActions.openShowDetail('${first.id}')"`
                          : `onclick="appActions.openDayShowsPicker('${dateStr}', '${mem.id}')"`)
                        : `onclick="appActions.openAddModal('${dateStr}', '${mem.id}')"`;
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

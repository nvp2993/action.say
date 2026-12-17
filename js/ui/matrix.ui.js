import { state } from '../state/store.js';
import { escapeHtml, getSortedMembers, expandContiguousDates } from '../utils/helpers.js';
import { getActiveNonCancelledShows } from '../services/show.service.js';
import { renderUnifiedDateBarHtml } from './header.ui.js';

/**
 * Thanh chuyển tab dùng chung cho cả "BẢNG CÔNG TÁC" và "NHÂN SỰ RẢNH".
 * Giữ cố định vị trí cụm nút bên trái và chiều cao thanh để khi bấm chuyển tab
 * hoàn toàn không bị nhảy layout trên cả Desktop lẫn Mobile.
 */
export function renderWorkSubHeaderHtml(activeTab = 'matrix', rightControlsHtml = '') {
  const isMatrix = activeTab === 'matrix';
  const isCrew = activeTab === 'free_finder';

  return `
    <div
      style="font-family: 'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, sans-serif;"
      class="as-work-subbar bg-[#f8f9fa] border-b border-[#dce2ea] px-2.5 sm:px-3 py-1.5 shrink-0 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 min-h-[42px]"
    >
      <!-- Cụm chuyển tab cố định bên trái -->
      <div class="inline-flex items-center p-0.5 rounded-[5px] bg-[#edf0f5] border border-[#dce2ea] shrink-0">
        <button
          type="button"
          onclick="appActions.setTab('matrix')"
          class="h-7 px-2.5 sm:px-3 rounded-[4px] text-[10px] sm:text-[10.5px] font-bold uppercase tracking-tight transition cursor-pointer whitespace-nowrap ${
            isMatrix
              ? 'bg-[#38cab3] text-white shadow-2xs'
              : 'text-slate-600 hover:text-[#181a20]'
          }"
        >BẢNG CÔNG TÁC</button>
        <button
          type="button"
          onclick="appActions.setTab('free_finder')"
          class="h-7 px-2.5 sm:px-3 rounded-[4px] text-[10px] sm:text-[10.5px] font-bold uppercase tracking-tight transition cursor-pointer whitespace-nowrap ${
            isCrew
              ? 'bg-[#38cab3] text-white shadow-2xs'
              : 'text-slate-600 hover:text-[#181a20]'
          }"
        >NHÂN SỰ RẢNH</button>
      </div>

      <!-- Cụm bộ lọc bên phải (Tháng/Năm cho Matrix hoặc Từ/Đến cho Nhân sự rảnh) -->
      <div class="flex items-center justify-end gap-1.5 min-w-0 flex-1 overflow-x-auto no-scrollbar">
        ${rightControlsHtml}
      </div>
    </div>
  `;
}

/**
 * Lấy danh sách ngày chạy của từng thành viên trong show
 * (hỗ trợ cả lịch liên tục, lịch cách ngày và đổi ngày lẻ theo nhân sự).
 */
function resolveMemberDatesForMatrix(sh, mid) {
  const showDates = Array.isArray(sh?.activeDates) && sh.activeDates.length > 0
    ? sh.activeDates
    : (sh?.startDate ? expandContiguousDates(sh.startDate, sh.endDate || sh.startDate) : []);

  const customMemDates = sh?.memberDates?.[mid];
  if (Array.isArray(customMemDates) && customMemDates.length > 0) {
    return customMemDates.filter(d => showDates.includes(d));
  }
  return showDates;
}

export function getMatrixData() {
  const year = Number(state.selectedYear);
  const month = Number(state.selectedMonth);
  const daysInMonth = new Date(year, month, 0).getDate();
  const matrix = {};

  for (let d = 1; d <= daysInMonth; d++) {
    matrix[d] = {};
    (state.members || []).forEach(m => {
      matrix[d][m.id] = [];
    });
  }

  getActiveNonCancelledShows().forEach(sh => {
    if (!sh || !sh.startDate) return;
    (sh.memberIds || []).forEach(mid => {
      const dates = resolveMemberDatesForMatrix(sh, mid);
      dates.forEach(iso => {
        const parts = String(iso || '').split('-').map(Number);
        if (parts.length !== 3) return;
        const [y, m, d] = parts;
        if (y === year && m === month && matrix[d]?.[mid]) {
          matrix[d][mid].push(sh);
        }
      });
    });
  });

  return { daysInMonth, matrix };
}

export function renderMatrixTabHtml() {
  const { daysInMonth, matrix } = getMatrixData();
  const cols = getSortedMembers();
  const compact = Boolean(state.compactMatrix);
  const colMinWidth = compact ? 58 : 82;

  const rightControlsHtml = `
    <div class="flex items-center gap-1.5 min-w-0 max-w-full">
      <div class="min-w-0 overflow-x-auto no-scrollbar">
        ${renderUnifiedDateBarHtml('matrix')}
      </div>
      <button
        type="button"
        onclick="appActions.toggleCompactMatrix()"
        title="${compact ? 'Mở rộng độ rộng cột' : 'Thu gọn độ rộng cột'}"
        class="sm:hidden h-7 px-2 rounded-[4px] bg-white hover:bg-slate-100 border border-[#dce2ea] text-[#181a20] text-[9.5px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition"
      >${compact ? 'Rộng' : 'Gọn'}</button>
    </div>
  `;

  return `
    <div
      style="font-family: 'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, sans-serif;"
      class="flex-1 flex flex-col min-h-0 bg-white tabular-nums"
    >
      ${renderWorkSubHeaderHtml('matrix', rightControlsHtml)}

      <!-- Khung cuộn ngang/dọc riêng biệt để Sticky cột NGÀY hoạt động chuẩn trên iOS & Android -->
      <div
        id="as-matrix-scroll-wrap"
        onscroll="window.asHandleLandscapeScroll && window.asHandleLandscapeScroll(this)"
        style="-webkit-overflow-scrolling: touch;"
        class="flex-1 min-h-0 w-full overflow-auto overscroll-x-contain custom-scroll relative bg-white"
      >
        <table
          style="border-collapse: separate; border-spacing: 0; width: max-content; min-width: 100%;"
          class="as-matrix-table select-none table-fixed"
        >
          <thead>
            <tr>
              <!-- Ô góc trái trên: Sticky cả top & left -->
              <th
                style="position: sticky; top: 0; left: 0; z-index: 30; width: 42px; min-width: 42px; max-width: 42px; box-shadow: 2px 0 6px -2px rgba(15, 23, 42, 0.14);"
                class="bg-[#f1f4f9] text-[#181a20] border-r border-b border-[#cbd5e1] py-2 px-1 text-center font-bold text-[9.5px] uppercase tracking-tight"
              >NGÀY</th>

              ${cols.map(mem => `
                <th
                  style="position: sticky; top: 0; z-index: 20; min-width: ${colMinWidth}px; width: ${colMinWidth}px;"
                  class="as-matrix-th-member bg-[#f8f9fa] text-[#181a20] border-r border-b border-[#cbd5e1] font-bold uppercase text-center py-2 px-1 ${compact ? 'text-[9px]' : 'text-[10px]'} truncate"
                >${escapeHtml(mem.shortLabel || mem.name)}</th>
              `).join('')}
            </tr>
          </thead>

          <tbody>
            ${Array.from({ length: daysInMonth }, (_, i) => i + 1).map(day => {
              const dateStr = `${state.selectedYear}-${String(state.selectedMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const dow = new Date(dateStr + 'T00:00:00').getDay();
              const isWeekend = dow === 0 || dow === 6;

              return `
                <tr>
                  <!-- Cột NGÀY: luôn dính chặt bên trái khi cuộn ngang trên điện thoại -->
                  <td
                    ondblclick="holdBellActions.openQuickHoldSheet('${dateStr}')"
                    title="Nháy đúp để Giữ lịch nhanh"
                    style="position: sticky; left: 0; z-index: 15; width: 42px; min-width: 42px; max-width: 42px; box-shadow: 2px 0 6px -2px rgba(15, 23, 42, 0.12);"
                    class="border-r border-b border-[#cbd5e1] text-center align-middle font-bold text-[10px] py-1.5 cursor-pointer ${
                      isWeekend
                        ? 'bg-[#fffbeb] text-[#e11d48]'
                        : 'bg-white text-[#181a20]'
                    }"
                  >${day}</td>

                  ${cols.map(mem => {
                    const cellShows = matrix[day]?.[mem.id] || [];
                    const first = cellShows[0];
                    const bg = first ? (first.isHold ? '#fef3c7' : (first.color || '#dbeafe')) : '#ffffff';
                    const cls = first?.isHold ? 'as-is-hold-cell' : '';
                    const clickAttr = first
                      ? (cellShows.length === 1
                        ? `onclick="appActions.openShowDetail('${escapeHtml(first.id)}')"`
                        : `onclick="appActions.openDayShowsPicker('${dateStr}', '${escapeHtml(mem.id)}')"`)
                      : `onclick="appActions.openAddModal('${dateStr}', '${escapeHtml(mem.id)}')"`;

                    return `
                      <td
                        ${clickAttr}
                        style="background-color: ${bg}; min-width: ${colMinWidth}px; width: ${colMinWidth}px;"
                        class="border-r border-b border-[#e5e9f0] cursor-pointer px-1 py-1 align-middle text-center h-[30px] sm:h-[32px] transition-opacity hover:opacity-90 ${cls}"
                      >
                        ${first ? (
                          cellShows.length === 1
                            ? `<div class="w-full flex items-center justify-center text-center font-semibold text-[#181a20] text-[9px] sm:text-[10px] leading-tight break-words line-clamp-2">${escapeHtml(first.location)}</div>`
                            : `
                              <div class="w-full flex flex-col items-center justify-center gap-0.5 text-center">
                                <span class="inline-flex items-center justify-center px-1 py-[1px] rounded-[3px] bg-[#181a20] text-white font-bold text-[7px] sm:text-[7.5px] leading-none whitespace-nowrap tracking-tight">
                                  ${cellShows.length} SHOW
                                </span>
                                <div class="w-full space-y-[1px]">
                                  ${cellShows.map((s, k) => `<div class="font-semibold text-[#181a20] text-[8px] sm:text-[8.5px] leading-tight truncate text-center">${k + 1}. ${escapeHtml(s.location)}</div>`).join('')}
                                </div>
                              </div>
                            `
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
  `;
}

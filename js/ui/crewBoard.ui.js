import { state } from '../state/store.js';
import { escapeHtml } from '../utils/helpers.js';
import { getBusyMembersMap } from '../services/show.service.js';

function formatIsoToDmy(isoStr) {
  const m = String(isoStr || '').trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!m) return '--/--/----';
  const yyyy = m[1];
  const mm = String(m[2]).padStart(2, '0');
  const dd = String(m[3]).padStart(2, '0');
  return `${dd}/${mm}/${yyyy}`;
}

function getDayNumberFromIso(isoStr) {
  const m = String(isoStr || '').trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!m) return '--';
  return String(Number(m[3]));
}

function normalizeLocationKey(rawLabel) {
  const cleaned = String(rawLabel || '')
    .replace(/^⏳\s*GIỮ LỊCH:\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 'Có lịch';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function readSavedAvatarsSafe() {
  try {
    return JSON.parse(localStorage.getItem('as_member_avatars_2026') || '{}') || {};
  } catch {
    return {};
  }
}

export function renderCrewBoardTabHtml() {
  const busyMap = getBusyMembersMap(state.checkStart, state.checkEnd);
  const savedAvatars = readSavedAvatarsSafe();

  const sortedMembers = [...(state.members || [])].sort((a, b) => {
    const aBusy = !!busyMap[a.id];
    const bBusy = !!busyMap[b.id];
    if (aBusy !== bBusy) return aBusy ? 1 : -1;
    if (a.id === state.currentUserId) return -1;
    if (b.id === state.currentUserId) return 1;
    return (Number(a.order) || 99) - (Number(b.order) || 99);
  });

  const freeList = sortedMembers.filter(m => !busyMap[m.id]);
  const busyList = sortedMembers.filter(m => !!busyMap[m.id]);
  const totalCount = sortedMembers.length;
  const freePct = totalCount > 0 ? Math.round((freeList.length / totalCount) * 100) : 0;

  const locationGroupMap = new Map();
  busyList.forEach(m => {
    const rawLabels = Array.isArray(busyMap[m.id]) ? busyMap[m.id] : [];
    const labels = rawLabels.length ? rawLabels : ['Có lịch'];
    labels.forEach(lbl => {
      const locName = normalizeLocationKey(lbl);
      const groupKey = locName.toLowerCase();
      if (!locationGroupMap.has(groupKey)) {
        locationGroupMap.set(groupKey, { location: locName, members: [] });
      }
      const entry = locationGroupMap.get(groupKey);
      if (!entry.members.some(x => x.id === m.id)) {
        entry.members.push(m);
      }
    });
  });

  const busyByLocation = Array.from(locationGroupMap.values()).sort(
    (a, b) => b.members.length - a.members.length || a.location.localeCompare(b.location, 'vi')
  );

  const startDmy = formatIsoToDmy(state.checkStart);
  const endDmy = formatIsoToDmy(state.checkEnd);
  const startDayNum = getDayNumberFromIso(state.checkStart);
  const endDayNum = getDayNumberFromIso(state.checkEnd);

  const renderAvatarBox = (m) => {
    const prof = state.memberProfiles?.[m.id] || {};
    const avatarSrc = prof.avatarUrl || prof.avatar || savedAvatars[m.id] || '';
    if (avatarSrc) {
      return `<img src="${escapeHtml(avatarSrc)}" alt="${escapeHtml(m.name)}" class="as-cb-ava w-9 h-9 rounded-[5px] object-cover border border-[#dce2ea] shrink-0" />`;
    }
    return `
      <span style="background-color:${m.bg || '#334155'};color:${m.text || '#ffffff'}" class="as-cb-ava w-9 h-9 rounded-[5px] text-[11px] font-bold uppercase flex items-center justify-center shrink-0">
        ${escapeHtml((m.shortLabel || m.name || 'AS').slice(0, 2))}
      </span>
    `;
  };

  const statCards = [
    { label: 'TỔNG NHÂN SỰ', val: `${totalCount} người`, wrapCls: 'bg-[#181a20] border-[#181a20] text-white', labelCls: 'text-slate-300', valCls: 'text-[#fbbf24]' },
    { label: 'SẴN SÀNG ĐI SHOW', val: `${freeList.length} rảnh`, wrapCls: 'bg-white border-[#dce2ea] text-[#181a20]', labelCls: 'text-slate-400', valCls: 'text-[#0f766e]' },
    { label: 'ĐANG CÓ LỊCH', val: `${busyList.length} bận`, wrapCls: 'bg-white border-[#dce2ea] text-[#181a20]', labelCls: 'text-slate-400', valCls: 'text-[#b45309]' },
    { label: 'TỶ LỆ RẢNH', val: `${freePct}%`, wrapCls: 'bg-white border-[#dce2ea] text-[#181a20]', labelCls: 'text-slate-400', valCls: 'text-[#181a20]' }
  ];

  return `
    <div
      style="font-family: 'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, sans-serif;"
      class="flex-1 flex flex-col min-h-0 bg-[#f4f6f9] text-xs tabular-nums"
    >
      <!-- Thanh công cụ ngữ cảnh: Nút Quay lại Bảng + Bộ chọn khoảng ngày rộng rãi -->
      <div class="as-work-subbar bg-[#f8f9fa] border-b border-[#dce2ea] px-2.5 sm:px-3 py-1.5 shrink-0 flex items-center justify-between gap-1.5 min-h-[40px]">
        <button
          type="button"
          onclick="appActions.setTab('matrix')"
          class="h-7 px-2 sm:px-2.5 rounded-[5px] bg-white hover:bg-slate-100 border border-[#dce2ea] text-[#181a20] text-[10px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition"
        >
          <span>←</span>
          <span class="sm:hidden">Quay lại</span>
          <span class="hidden sm:inline">Quay lại Bảng</span>
        </button>

        <div class="flex items-center justify-end min-w-0 flex-1 overflow-x-auto no-scrollbar">
          <div class="inline-flex items-center gap-1 sm:gap-1.5 h-7 px-1.5 sm:px-2 bg-white border border-[#dce2ea] rounded-[5px] shrink-0">
            <div class="flex items-center gap-1">
              <span class="text-[9px] sm:text-[9.5px] font-bold text-slate-400 uppercase">Từ</span>
              <span class="font-mono font-bold text-[10px] sm:text-[10.5px] text-[#181a20] tabular-nums">${escapeHtml(startDmy)}</span>
              <label class="relative w-5 h-5 rounded-[4px] bg-[#f1f4f9] hover:bg-slate-200 border border-[#dce2ea] flex items-center justify-center cursor-pointer shrink-0" title="Chọn từ ngày">
                <span class="font-mono font-bold text-[9px] text-[#181a20] tabular-nums pointer-events-none">${escapeHtml(startDayNum)}</span>
                <input
                  type="date"
                  aria-label="Từ ngày"
                  value="${escapeHtml(state.checkStart)}"
                  onchange="appActions.setCheckDate('checkStart', this.value)"
                  class="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                />
              </label>
            </div>
            <span class="text-slate-400 font-bold text-[10px]">→</span>
            <div class="flex items-center gap-1">
              <span class="text-[9px] sm:text-[9.5px] font-bold text-slate-400 uppercase">Đến</span>
              <span class="font-mono font-bold text-[10px] sm:text-[10.5px] text-[#181a20] tabular-nums">${escapeHtml(endDmy)}</span>
              <label class="relative w-5 h-5 rounded-[4px] bg-[#f1f4f9] hover:bg-slate-200 border border-[#dce2ea] flex items-center justify-center cursor-pointer shrink-0" title="Chọn đến ngày">
                <span class="font-mono font-bold text-[9px] text-[#181a20] tabular-nums pointer-events-none">${escapeHtml(endDayNum)}</span>
                <input
                  type="date"
                  aria-label="Đến ngày"
                  min="${escapeHtml(state.checkStart)}"
                  value="${escapeHtml(state.checkEnd)}"
                  onchange="appActions.setCheckDate('checkEnd', this.value)"
                  class="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                />
              </label>
            </div>
          </div>
        </div>
      </div>

      <!-- Layout 2 cột đồng bộ trên Desktop -->
      <div class="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[290px_minmax(0,1fr)]">
        <!-- Sidebar Desktop -->
        <aside class="hidden lg:flex flex-col gap-2.5 p-3 bg-[#f8f9fa] border-r border-[#dce2ea] overflow-y-auto custom-scroll">
          <div class="bg-white p-3 rounded-[6px] border border-[#dce2ea] space-y-2 text-[11px]">
            <div class="flex items-center justify-between gap-1">
              <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Tổng quan quân số</span>
              <span class="font-mono font-bold text-[#181a20]">${totalCount} thành viên</span>
            </div>
            <div class="grid grid-cols-2 gap-1.5">
              <div class="px-2.5 py-1.5 rounded-[5px] bg-[#f8f9fa] border border-[#eaedf1] flex items-center justify-between">
                <span class="text-slate-500 font-medium">Sẵn sàng</span>
                <span class="font-mono font-bold text-[#0f766e]">${freeList.length}</span>
              </div>
              <div class="px-2.5 py-1.5 rounded-[5px] bg-[#f8f9fa] border border-[#eaedf1] flex items-center justify-between">
                <span class="text-slate-500 font-medium">Đang bận</span>
                <span class="font-mono font-bold text-[#b45309]">${busyList.length}</span>
              </div>
            </div>
            <div class="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden flex">
              <div style="width:${freePct}%" class="bg-[#38cab3] h-full transition-all"></div>
              <div style="width:${100 - freePct}%" class="bg-[#f59e0b] h-full transition-all"></div>
            </div>
          </div>

          <div class="bg-white p-3 rounded-[6px] border border-[#dce2ea] space-y-2">
            <div class="flex items-center justify-between gap-1">
              <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Chạm nhanh nổ show</span>
              <span class="font-mono font-bold text-[10px] text-[#0f766e]">${freeList.length} rảnh</span>
            </div>
            ${freeList.length === 0 ? `
              <div class="text-[11px] text-slate-400 py-2 text-center">Toàn bộ ekip đều kín lịch</div>
            ` : `
              <div class="flex flex-wrap gap-1">
                ${freeList.map(m => `
                  <button
                    type="button"
                    onclick="appActions.openAddModal('${escapeHtml(state.checkStart)}', '${escapeHtml(m.id)}')"
                    class="h-6 px-2 rounded-[4px] bg-[#f8f9fa] hover:bg-[#f0fdfa] border border-[#dce2ea] hover:border-[#38cab3] text-[10px] font-semibold text-[#181a20] hover:text-[#0f766e] cursor-pointer transition"
                  >+ ${escapeHtml(m.name)}</button>
                `).join('')}
              </div>
            `}
          </div>

          <div class="bg-white p-3 rounded-[6px] border border-[#dce2ea] space-y-2">
            <div class="flex items-center justify-between gap-1">
              <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Lịch bận theo địa điểm</span>
              <span class="font-mono font-bold text-[10px] text-[#b45309]">${busyByLocation.length} địa điểm</span>
            </div>
            ${busyByLocation.length === 0 ? `
              <div class="text-[11px] text-[#0f766e] font-semibold py-2 px-2.5 rounded-[5px] bg-[#f8f9fa] border border-[#eaedf1]">
                ✓ Không có thành viên nào trùng lịch
              </div>
            ` : `
              <div class="space-y-1.5">
                ${busyByLocation.map(grp => `
                  <div class="px-2.5 py-1.5 rounded-[5px] bg-[#f8f9fa] border border-[#eaedf1] space-y-1">
                    <div class="flex items-center justify-between gap-2">
                      <span class="font-bold text-[11px] text-[#181a20] truncate">${escapeHtml(grp.location)}</span>
                      <span class="px-1.5 py-0.5 rounded-[4px] bg-[#fffbeb] border border-[#fde68a] font-mono font-bold text-[9.5px] text-[#b45309] shrink-0">${grp.members.length} người</span>
                    </div>
                    <div class="flex flex-wrap gap-1">
                      ${grp.members.map(mem => `
                        <span class="px-1.5 py-0.5 rounded-[4px] bg-white border border-[#dce2ea] text-[10px] font-semibold text-slate-700">${escapeHtml(mem.name)}</span>
                      `).join('')}
                    </div>
                  </div>
                `).join('')}
              </div>
            `}
          </div>
        </aside>

        <!-- Main Content -->
        <div id="crew-board-scroll-list" onscroll="window.asHandleLandscapeScroll && window.asHandleLandscapeScroll(this)" class="flex-1 min-h-0 overflow-y-auto custom-scroll px-3 sm:px-4 pb-3">
          <div class="as-cb-content-inner max-w-6xl mx-auto space-y-2.5">
            <!-- Sticky 4 Stat Cards -->
            <div class="as-cb-stats-col sticky top-0 z-20 grid grid-cols-2 sm:grid-cols-4 gap-2 bg-[#f4f6f9] -mx-3 sm:-mx-4 px-3 sm:px-4 pt-2.5 pb-2 border-b border-[#e5e9f0]">
              ${statCards.map(c => `
                <div class="as-cb-stat-card px-3 py-1.5 rounded-[6px] border transition ${c.wrapCls}">
                  <span class="text-[9px] font-bold uppercase tracking-wider block truncate ${c.labelCls}">${c.label}</span>
                  <span class="as-cb-stat-val font-bold font-mono tabular-nums text-xs sm:text-sm mt-0.5 block ${c.valCls}">${c.val}</span>
                </div>
              `).join('')}
            </div>

            <div class="as-cb-split-board min-w-0 space-y-2.5">
              <!-- Section 1: Ekip sẵn sàng -->
              <section class="as-cb-sec-free bg-white rounded-[6px] border border-[#dce2ea] p-3 space-y-2">
                <div class="as-cb-sec-head flex items-center justify-between gap-2 pb-1.5 border-b border-[#eaedf1]">
                  <div class="flex items-center gap-2 min-w-0">
                    <span class="w-2 h-2 rounded-full bg-[#38cab3] inline-block shrink-0"></span>
                    <h3 class="font-bold text-xs text-[#181a20] uppercase tracking-tight truncate">Ekip sẵn sàng (${freeList.length}/${totalCount})</h3>
                  </div>
                  <span class="as-cb-sec-hint text-[10px] font-medium text-slate-400 shrink-0">Chạm thẻ để nổ show</span>
                </div>

                ${freeList.length === 0 ? `
                  <div class="py-5 text-center text-[11px] text-slate-400 bg-[#f8f9fa] rounded-[5px] border border-dashed border-[#dce2ea]">
                    Không có nhân sự rảnh trong khoảng ngày này.
                  </div>
                ` : `
                  <div class="as-cb-member-grid grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
                    ${freeList.map(m => `
                      <button
                        type="button"
                        onclick="appActions.openAddModal('${escapeHtml(state.checkStart)}', '${escapeHtml(m.id)}')"
                        class="as-cb-member-card as-cb-card-free p-2 rounded-[5px] bg-[#f8f9fa] hover:bg-[#f0fdfa] border border-[#dce2ea] hover:border-[#38cab3] flex items-center justify-between gap-2 text-left cursor-pointer transition"
                      >
                        <div class="flex items-center gap-2 min-w-0">
                          ${renderAvatarBox(m)}
                          <div class="min-w-0">
                            <div class="as-cb-mem-name font-bold text-[11.5px] text-[#181a20] uppercase truncate">${escapeHtml(m.name)}</div>
                            <div class="as-cb-free-sub text-[10px] font-semibold text-[#0f766e]">Sẵn sàng</div>
                          </div>
                        </div>
                        <span class="as-cb-badge px-2 py-0.5 rounded-[4px] bg-white border border-[#dce2ea] text-[10px] font-bold text-[#181a20] shrink-0">+ Show</span>
                      </button>
                    `).join('')}
                  </div>
                `}
              </section>

              <!-- Section 2: Ekip đang có lịch -->
              <section class="as-cb-sec-busy bg-white rounded-[6px] border border-[#dce2ea] p-3 space-y-2">
                <div class="as-cb-sec-head flex items-center justify-between gap-2 pb-1.5 border-b border-[#eaedf1]">
                  <div class="flex items-center gap-2 min-w-0">
                    <span class="w-2 h-2 rounded-full bg-[#f59e0b] inline-block shrink-0"></span>
                    <h3 class="font-bold text-xs text-[#181a20] uppercase tracking-tight truncate">Ekip đang có lịch (${busyList.length}/${totalCount})</h3>
                  </div>
                  <span class="as-cb-sec-hint text-[10px] font-medium text-slate-400 shrink-0">Lịch trùng ngày</span>
                </div>

                ${busyList.length === 0 ? `
                  <div class="py-5 text-center text-[11px] text-[#0f766e] font-semibold bg-[#f8f9fa] rounded-[5px] border border-dashed border-[#dce2ea]">
                    ✓ Tất cả nhân sự đều đang rảnh.
                  </div>
                ` : `
                  <div class="as-cb-member-grid grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
                    ${busyList.map(m => {
                      const showLabels = busyMap[m.id] || [];
                      const firstShow = showLabels[0] || 'Có lịch';
                      const extraCount = showLabels.length > 1 ? ` (+${showLabels.length - 1})` : '';
                      return `
                        <div class="as-cb-member-card as-cb-card-busy p-2 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] flex items-center justify-between gap-2">
                          <div class="flex items-center gap-2 min-w-0">
                            ${renderAvatarBox(m)}
                            <div class="min-w-0">
                              <div class="as-cb-mem-name font-bold text-[11.5px] text-[#181a20] uppercase truncate">${escapeHtml(m.name)}</div>
                              <div class="as-cb-busy-loc text-[10.5px] font-medium text-slate-600 truncate" title="${escapeHtml(showLabels.join(', '))}">
                                ${escapeHtml(firstShow + extraCount)}
                              </div>
                            </div>
                          </div>
                          <span class="as-cb-badge px-2 py-0.5 rounded-[4px] bg-[#fffbeb] border border-[#fde68a] text-[#b45309] text-[10px] font-bold shrink-0">Đi show</span>
                        </div>
                      `;
                    }).join('')}
                  </div>
                `}
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

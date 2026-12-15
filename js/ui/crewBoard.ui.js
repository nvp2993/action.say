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

export function renderCrewBoardTabHtml() {
  const busyMap = getBusyMembersMap(state.checkStart, state.checkEnd);
  const savedAvatars = JSON.parse(localStorage.getItem('as_member_avatars_2026') || '{}');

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
      return `<img src="${escapeHtml(avatarSrc)}" alt="${escapeHtml(m.name)}" class="w-9 h-9 rounded-[5px] object-cover border border-[#eaedf1] shrink-0" />`;
    }
    return `
      <span style="background-color:${m.bg || '#334155'};color:${m.text || '#ffffff'}" class="w-9 h-9 rounded-[5px] text-[11px] font-bold uppercase flex items-center justify-center shrink-0">
        ${escapeHtml((m.shortLabel || m.name || 'AS').slice(0, 2))}
      </span>
    `;
  };

  const statCards = [
    { label: 'TỔNG NHÂN SỰ', val: `${totalCount} người`, wrapCls: 'bg-[#22252f] border-[#22252f] text-white', labelCls: 'text-slate-300', valCls: 'text-[#f7b731]' },
    { label: 'SẴN SÀNG ĐI SHOW', val: `${freeList.length} rảnh`, wrapCls: 'bg-white border-[#eaedf1] text-[#22252f]', labelCls: 'text-slate-400', valCls: 'text-[#1d8f7d]' },
    { label: 'ĐANG CÓ LỊCH', val: `${busyList.length} bận`, wrapCls: 'bg-white border-[#eaedf1] text-[#22252f]', labelCls: 'text-slate-400', valCls: 'text-[#b46905]' },
    { label: 'TỶ LỆ RẢNH', val: `${freePct}%`, wrapCls: 'bg-white border-[#eaedf1] text-[#22252f]', labelCls: 'text-slate-400', valCls: 'text-[#22252f]' }
  ];

  return `
    <div style="font-family: 'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, sans-serif;" class="flex-1 flex flex-col min-h-0 bg-[#f8f9fa] text-[11px] tabular-nums">
      <!-- 1. THANH TAB BẢNG CÔNG TÁC / NHÂN SỰ RẢNH (ẨN CỤM CHỌN THÁNG NĂM) -->
      <div class="bg-white px-2.5 pt-1.5 border-b border-[#eaedf1] flex items-center justify-between gap-2 shrink-0">
        <div class="flex items-center gap-1">
          <button
            type="button"
            onclick="appActions.setTab('matrix')"
            class="h-7 px-3 rounded-t-[5px] border border-b-0 text-[11px] font-semibold transition cursor-pointer bg-[#f8f9fa] hover:bg-slate-100 text-[#4d5875] border-[#eaedf1]"
          >Bảng công tác</button>
          <button
            type="button"
            onclick="appActions.setTab('free_finder')"
            class="h-7 px-3 rounded-t-[5px] border border-b-0 text-[11px] font-bold transition cursor-pointer bg-[#38cab3] text-white border-[#38cab3]"
          >Nhân sự rảnh</button>
        </div>

        <span class="text-[11px] font-semibold text-slate-500 hidden sm:inline pb-1">
          ${escapeHtml(startDmy)} → ${escapeHtml(endDmy)}
        </span>
      </div>

      <!-- 2. TOP BAR CHỌN KHOẢNG NGÀY -->
      <div class="bg-white px-3 py-2 border-b border-[#eaedf1] shrink-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div class="leading-none shrink-0">
          <div class="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Action &amp; Say • Crew Board</div>
          <h2 class="font-bold text-xs text-[#22252f] uppercase tracking-tight mt-0.5">Nhân sự rảnh / bận</h2>
        </div>

        <div class="bg-[#f8f9fa] rounded-[5px] border border-[#eaedf1] px-2.5 py-1 flex items-center justify-between gap-2 w-full sm:w-auto">
          <div class="min-w-0 flex items-center gap-1.5">
            <span class="text-[10px] font-semibold text-slate-400 uppercase shrink-0">Từ</span>
            <span class="font-bold text-[11px] text-[#22252f] truncate">${escapeHtml(startDmy)}</span>
            <label class="relative w-5 h-5 rounded-[4px] bg-white hover:bg-slate-100 border border-[#eaedf1] flex items-center justify-center cursor-pointer shrink-0" title="Chọn từ ngày">
              <span class="font-bold text-[10px] text-slate-700 pointer-events-none">${escapeHtml(startDayNum)}</span>
              <input
                type="date"
                aria-label="Từ ngày"
                value="${escapeHtml(state.checkStart)}"
                onchange="appActions.setCheckDate('checkStart', this.value)"
                class="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
              />
            </label>
          </div>
          <span class="text-slate-400 font-semibold shrink-0">→</span>
          <div class="min-w-0 flex items-center gap-1.5">
            <span class="text-[10px] font-semibold text-slate-400 uppercase shrink-0">Đến</span>
            <span class="font-bold text-[11px] text-[#22252f] truncate">${escapeHtml(endDmy)}</span>
            <label class="relative w-5 h-5 rounded-[4px] bg-white hover:bg-slate-100 border border-[#eaedf1] flex items-center justify-center cursor-pointer shrink-0" title="Chọn đến ngày">
              <span class="font-bold text-[10px] text-slate-700 pointer-events-none">${escapeHtml(endDayNum)}</span>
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

      <!-- 3. LAYOUT 2 CỘT -->
      <div class="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)]">
        <aside class="hidden lg:flex flex-col gap-2.5 p-3 bg-[#f8f9fa] border-r border-[#eaedf1] overflow-y-auto custom-scroll">
          <div class="bg-white p-3 rounded-[6px] border border-[#eaedf1] space-y-2">
            <div class="flex items-center justify-between gap-1">
              <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Tổng quan quân số</span>
              <span class="font-bold text-[#22252f]">${totalCount} thành viên</span>
            </div>
            <div class="grid grid-cols-2 gap-1.5">
              <div class="px-2.5 py-1.5 rounded-[5px] bg-[#f8f9fa] border border-[#eaedf1] flex items-center justify-between">
                <span class="text-slate-500">Sẵn sàng</span>
                <span class="font-bold text-[#1d8f7d]">${freeList.length}</span>
              </div>
              <div class="px-2.5 py-1.5 rounded-[5px] bg-[#f8f9fa] border border-[#eaedf1] flex items-center justify-between">
                <span class="text-slate-500">Đang bận</span>
                <span class="font-bold text-[#b46905]">${busyList.length}</span>
              </div>
            </div>
            <div class="w-full h-1.5 rounded-full bg-[#eaedf1] overflow-hidden flex">
              <div style="width:${freePct}%" class="bg-[#38cab3] h-full transition-all"></div>
              <div style="width:${100 - freePct}%" class="bg-[#f7b731] h-full transition-all"></div>
            </div>
          </div>

          <div class="bg-white p-3 rounded-[6px] border border-[#eaedf1] space-y-2">
            <div class="flex items-center justify-between gap-1">
              <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Chạm nhanh nổ show</span>
              <span class="font-bold text-[10.5px] text-[#1d8f7d]">${freeList.length} rảnh</span>
            </div>
            ${freeList.length === 0 ? `
              <div class="text-[11px] text-slate-400 py-2 text-center">Toàn bộ ekip đều kín lịch</div>
            ` : `
              <div class="flex flex-wrap gap-1.5">
                ${freeList.map(m => `
                  <button
                    type="button"
                    onclick="appActions.openAddModal('${escapeHtml(state.checkStart)}', '${escapeHtml(m.id)}')"
                    class="h-6 px-2.5 rounded-[5px] bg-[#f8f9fa] hover:bg-[#38cab3]/12 border border-[#eaedf1] hover:border-[#38cab3]/40 text-[10.5px] font-semibold text-[#22252f] transition cursor-pointer"
                  >+ ${escapeHtml(m.name)}</button>
                `).join('')}
              </div>
            `}
          </div>

          <div class="bg-white p-3 rounded-[6px] border border-[#eaedf1] space-y-2">
            <div class="flex items-center justify-between gap-1">
              <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Lịch bận theo địa điểm</span>
              <span class="font-bold text-[10.5px] text-[#b46905]">${busyByLocation.length} địa điểm</span>
            </div>
            ${busyByLocation.length === 0 ? `
              <div class="text-[11px] text-[#1d8f7d] font-semibold py-2 px-2.5 rounded-[5px] bg-[#f8f9fa] border border-[#eaedf1]">
                Không có thành viên nào trùng lịch
              </div>
            ` : `
              <div class="space-y-1.5">
                ${busyByLocation.map(grp => `
                  <div class="px-2.5 py-1.5 rounded-[5px] bg-[#f8f9fa] border border-[#eaedf1] space-y-1">
                    <div class="flex items-center justify-between gap-2">
                      <span class="font-bold text-[11px] text-[#22252f] truncate">${escapeHtml(grp.location)}</span>
                      <span class="px-1.5 py-0.5 rounded-[4px] bg-white border border-[#eaedf1] font-bold text-[10px] text-[#b46905] shrink-0">${grp.members.length} người</span>
                    </div>
                    <div class="flex flex-wrap gap-1">
                      ${grp.members.map(mem => `
                        <span class="px-2 py-0.5 rounded-[4px] bg-white border border-[#eaedf1] text-[10px] font-semibold text-slate-700">${escapeHtml(mem.name)}</span>
                      `).join('')}
                    </div>
                  </div>
                `).join('')}
              </div>
            `}
          </div>
        </aside>

        <div id="crew-board-scroll-list" onscroll="window.asHandleLandscapeScroll && window.asHandleLandscapeScroll(this)" class="flex-1 min-h-0 overflow-y-auto custom-scroll px-3 sm:px-4 pb-3">
          <div class="max-w-6xl mx-auto space-y-2.5">
            <div class="sticky top-0 z-20 grid grid-cols-2 sm:grid-cols-4 gap-2 bg-[#f8f9fa] -mx-3 sm:-mx-4 px-3 sm:px-4 pt-2 pb-2 border-b border-[#eaedf1]">
              ${statCards.map(c => `
                <div class="px-3 py-1.5 rounded-[6px] border ${c.wrapCls}">
                  <span class="text-[10px] font-bold uppercase tracking-wider block truncate ${c.labelCls}">${c.label}</span>
                  <span class="font-bold text-xs sm:text-sm mt-0.5 block ${c.valCls}">${c.val}</span>
                </div>
              `).join('')}
            </div>

            <div class="min-w-0 space-y-2.5">
              <section class="bg-white rounded-[6px] border border-[#eaedf1] p-3 space-y-2">
                <div class="flex items-center justify-between gap-2 pb-1.5 border-b border-[#eaedf1]">
                  <div class="flex items-center gap-2 min-w-0">
                    <span class="w-2 h-2 rounded-full bg-[#38cab3] inline-block shrink-0"></span>
                    <h3 class="font-bold text-[11.5px] text-[#22252f] uppercase tracking-wide truncate">Ekip sẵn sàng (${freeList.length}/${totalCount})</h3>
                  </div>
                  <span class="text-[10.5px] text-slate-400 shrink-0">Chạm thẻ để nổ show</span>
                </div>

                ${freeList.length === 0 ? `
                  <div class="py-5 text-center text-[11px] text-slate-400 bg-[#f8f9fa] rounded-[5px] border border-[#eaedf1]">
                    Không có nhân sự rảnh trong khoảng ngày này.
                  </div>
                ` : `
                  <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
                    ${freeList.map(m => `
                      <button
                        type="button"
                        onclick="appActions.openAddModal('${escapeHtml(state.checkStart)}', '${escapeHtml(m.id)}')"
                        class="p-2 rounded-[5px] bg-[#f8f9fa] hover:bg-[#38cab3]/10 border border-[#eaedf1] hover:border-[#38cab3]/40 flex items-center justify-between gap-2 text-left transition cursor-pointer"
                      >
                        <div class="flex items-center gap-2 min-w-0">
                          ${renderAvatarBox(m)}
                          <div class="min-w-0">
                            <div class="font-bold text-[11.5px] text-[#22252f] uppercase truncate">${escapeHtml(m.name)}</div>
                            <div class="text-[10.5px] font-semibold text-[#1d8f7d] mt-0.5">Sẵn sàng</div>
                          </div>
                        </div>
                        <span class="h-6 px-2 rounded-[5px] bg-white border border-[#eaedf1] text-[10.5px] font-semibold text-[#22252f] inline-flex items-center shrink-0">+ Show</span>
                      </button>
                    `).join('')}
                  </div>
                `}
              </section>

              <section class="bg-white rounded-[6px] border border-[#eaedf1] p-3 space-y-2">
                <div class="flex items-center justify-between gap-2 pb-1.5 border-b border-[#eaedf1]">
                  <div class="flex items-center gap-2 min-w-0">
                    <span class="w-2 h-2 rounded-full bg-[#f7b731] inline-block shrink-0"></span>
                    <h3 class="font-bold text-[11.5px] text-[#22252f] uppercase tracking-wide truncate">Ekip đang có lịch (${busyList.length}/${totalCount})</h3>
                  </div>
                  <span class="text-[10.5px] text-slate-400 shrink-0">Lịch trùng ngày</span>
                </div>

                ${busyList.length === 0 ? `
                  <div class="py-5 text-center text-[11px] text-[#1d8f7d] font-semibold bg-[#f8f9fa] rounded-[5px] border border-[#eaedf1]">
                    Tất cả nhân sự đều đang rảnh.
                  </div>
                ` : `
                  <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
                    ${busyList.map(m => {
                      const showLabels = busyMap[m.id] || [];
                      const firstShow = showLabels[0] || 'Có lịch';
                      const extraCount = showLabels.length > 1 ? ` (+${showLabels.length - 1})` : '';
                      return `
                        <div class="p-2 rounded-[5px] bg-[#f8f9fa] border border-[#eaedf1] flex items-center justify-between gap-2">
                          <div class="flex items-center gap-2 min-w-0">
                            ${renderAvatarBox(m)}
                            <div class="min-w-0">
                              <div class="font-bold text-[11.5px] text-[#22252f] uppercase truncate">${escapeHtml(m.name)}</div>
                              <div class="text-[10.5px] text-slate-600 truncate mt-0.5" title="${escapeHtml(showLabels.join(', '))}">
                                ${escapeHtml(firstShow + extraCount)}
                              </div>
                            </div>
                          </div>
                          <span class="h-6 px-2 rounded-[5px] bg-[#f7b731]/15 border border-[#f7b731]/35 text-[#b46905] text-[10.5px] font-semibold inline-flex items-center shrink-0">Đi show</span>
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

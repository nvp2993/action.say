// ... existing code ...
const PAGE_SIZE_SHOWS = 100;
const DEFAULT_TIMELINE_PAGE_SIZE = 50;

const CREW_DISTINCT_PALETTE = [
// ... existing code ...
const ICONS = {
  dashboard: `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M10 3H4a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V4a1 1 0 0 0-1-1zM9 9H5V5h4v4zm11-6h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V4a1 1 0 0 0-1-1zm-1 6h-4V5h4v4zm-9 4H4a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-6a1 1 0 0 0-1-1zm-1 6H5v-4h4v4zm8-6c-2.206 0-4 1.794-4 4s1.794 4 4 4 4-1.794 4-4-1.794-4-4-4zm0 6c-1.103 0-2-.897-2-2s.897-2 2-2 2 .897 2 2-.897 2-2 2z"/></svg>`,
  activity: `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.486 2 2 6.486 2 12s4.486 10 10 10 10-4.486 10-10S17.514 2 12 2zm0 18c-4.411 0-8-3.589-8-8s3.589-8 8-8 8 3.589 8 8-3.589 8-8 8z"/><path d="M13 7h-2v6h6v-2h-4z"/></svg>`,
  users: `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M16.604 11.048a5.67 5.67 0 0 0 .751-3.44c-.179-1.784-1.175-3.361-2.803-4.44l-1.105 1.666c1.119.742 1.8 1.799 1.918 2.974a3.693 3.693 0 0 1-1.072 2.986l-1.192 1.192 1.618.475C18.951 13.701 19 17.957 19 18h2c0-1.789-.956-5.285-4.396-6.952z"/><path d="M9.5 12c2.206 0 4-1.794 4-4s-1.794-4-4-4-4 1.794-4 4 1.794 4 4 4zm0-6c1.103 0 2 .897 2 2s-.897 2-2 2-2-.897-2-2 .897-2 2-2zm1.5 7H8c-3.309 0-6 2.691-6 6v1h2v-1c0-2.206 1.794-4 4-4h3c2.206 0 4 1.794 4 4v1h2v-1c0-3.309-2.691-6-6-6z"/></svg>`,
  layers: `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M22 7.999a1 1 0 0 0-.516-.874l-9.022-5a1.003 1.003 0 0 0-.968 0l-8.978 4.96a1 1 0 0 0-.003 1.748l9.022 5.04a.995.995 0 0 0 .973.001l8.978-5A1 1 0 0 0 22 7.999zm-9.977 3.855L5.06 7.965l6.917-3.822 6.964 3.859-6.918 3.852z"/><path d="M20.515 11.126 12 15.856l-8.515-4.73-.971 1.748 9 5a1 1 0 0 0 .971 0l9-5-.97-1.748z"/><path d="M20.515 15.126 12 19.856l-8.515-4.73-.971 1.748 9 5a1 1 0 0 0 .971 0l9-5-.97-1.748z"/></svg>`,
  shield: `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M20.995 6.9a.998.998 0 0 0-.548-.795l-8-4a1 1 0 0 0-.895 0l-8 4a1.002 1.002 0 0 0-.547.795c-.011.107-.961 10.767 8.589 15.014a.987.987 0 0 0 .812 0c9.55-4.247 8.6-14.906 8.589-15.014zM12 19.897C5.231 16.625 4.911 9.642 4.966 7.635L12 4.118l7.029 3.515c.037 1.989-.328 9.018-7.029 12.264z"/><path d="m11 12.586-2.293-2.293-1.414 1.414L11 15.414l5.707-5.707-1.414-1.414z"/></svg>`,
  bag: `<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M5 22h14c1.103 0 2-.897 2-2V9a1 1 0 0 0-1-1h-3V7c0-2.757-2.243-5-5-5S7 4.243 7 7v1H4a1 1 0 0 0-1 1v11c0 1.103.897 2 2 2zM9 7c0-1.654 1.346-3 3-3s3 1.346 3 3v1H9V7zm-4 3h2v2h2v-2h6v2h2v-2h2l.002 10H5V10z"/></svg>`,
// ... existing code ...
function formatCreatedTime(ts) {
  if (!ts || Number(ts) <= 0) return '';
  const d = new Date(Number(ts));
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/**
 * Điều khiển tự động ẩn/hiện Bottom Nav Admin khi vuốt lên/xuống trên mobile
 * và làm mới mượt mà bộ lọc Timeline không làm mất con trỏ gõ chữ.
 */
if (typeof window !== 'undefined' && !window.__asAdminDockBound) {
  window.__asAdminDockBound = true;
  const adminLastScroll = new WeakMap();

  window.asHandleAdminDockScroll = function (el) {
    const dock = document.getElementById('as-admin-mobile-dock');
    if (!dock || !el || typeof el.scrollTop !== 'number') return;

    const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
    if (maxScroll <= 16) {
      dock.classList.remove('translate-y-[125%]', 'opacity-0', 'pointer-events-none');
      return;
    }

    const st = Math.max(0, Math.min(el.scrollTop, maxScroll));
    const prev = adminLastScroll.get(el) ?? st;
    const delta = st - prev;
    adminLastScroll.set(el, st);

    if (st <= 14 || delta < -6) {
      dock.classList.remove('translate-y-[125%]', 'opacity-0', 'pointer-events-none');
    } else if (delta > 6) {
      dock.classList.add('translate-y-[125%]', 'opacity-0', 'pointer-events-none');
    }
  };

  window.asRefreshAdminTimeline = function (refocusId = '') {
    let caretPos = null;
    if (refocusId) {
      const active = document.getElementById(refocusId);
      if (active && typeof active.selectionStart === 'number') {
        caretPos = active.selectionStart;
      }
    }
    if (window.adminProActions?.setAdminSearch) {
      window.adminProActions.setAdminSearch(state.adminSearch || '');
    }
    if (refocusId) {
      requestAnimationFrame(() => {
        const nextInp = document.getElementById(refocusId);
        if (nextInp) {
          nextInp.focus({ preventScroll: true });
          if (caretPos !== null) {
            try { nextInp.setSelectionRange(caretPos, caretPos); } catch {}
          }
        }
      });
    }
  };
}

function getFilteredAdminShows() {
// ... existing code ...
function buildCombinedTimelineItems() {
  const rawLogs = Array.isArray(state.activityLogs) ? state.activityLogs : [];

  const fromLogs = rawLogs.map((l, idx) => {
    const rawTs = Number(l?.ts || l?.timestamp || l?.createdAt || 0);
    return {
      id: l?.id || `log_${idx}`,
      actor: String(l?.actor || 'Thành viên').trim() || 'Thành viên',
      text: String(l?.text || '').trim(),
      time: String(l?.time || '').trim(),
      ts: rawTs > 0 ? rawTs : (Date.now() - idx * 1000),
      source: 'log'
    };
  }).filter(item => item.text);

  const fromShows = [...(state.shows || [])]
    .filter(s => s && getShowCreatedTimestamp(s) > 0)
    .map(sh => {
      const updatedTs = Number(sh?.updatedAt) || 0;
      const createdTs = Number(sh?.createdAt) || 0;
      const ts = getShowCreatedTimestamp(sh);
      const isEdited = updatedTs > 0 && createdTs > 0 && updatedTs > createdTs + 15000;
      const dayKey = getCreatedDayKey(ts);
      const timeStr = formatCreatedTime(ts);
      const [, m, d] = dayKey.split('-');
      const dateShort = dayKey !== 'unknown' ? `${Number(d)}/${Number(m)}` : '';
      const creatorId = sh.creatorId || sh.createdBy || sh.ownerId;
      const actor = creatorId ? getMember(creatorId).name : 'Hệ thống';
      const prefix = sh.isCancelled
        ? 'Hủy show'
        : sh.isHold
        ? 'Giữ lịch'
        : isEdited
        ? 'Cập nhật show'
        : 'Tạo show';

      return {
        id: `show_${sh.id}_${ts}`,
        actor,
        text: `${prefix}: ${sh.location || ''}${sh.partner ? ` (${sh.partner})` : ''} • chạy ${formatDayMonth(sh.startDate)}`,
        time: `${timeStr} ${dateShort}`.trim(),
        ts,
        source: 'show',
        showId: sh.id
      };
    });

  // Gộp toàn bộ lịch sử log + show, không cắt 25 bản ghi
  const merged = [...fromLogs, ...fromShows];
  merged.sort((a, b) => (b.ts || 0) - (a.ts || 0));
  return merged;
}

function renderActivityTimelineCardHtml() {
  const allItems = buildCombinedTimelineItems();
  const q = String(state.adminLogSearch || '').trim().toLowerCase();
  const actorFilter = state.adminLogActor || 'all';
  const sourceFilter = state.adminLogSource || 'all';
  const pageSize = Number(state.adminLogPageSize) || DEFAULT_TIMELINE_PAGE_SIZE;

  const actorOptions = Array.from(new Set(allItems.map(i => i.actor).filter(Boolean)))
    .sort((a, b) => a.localeCompare(b, 'vi'));

  const filtered = allItems.filter(item => {
    if (sourceFilter !== 'all' && item.source !== sourceFilter) return false;
    if (actorFilter !== 'all' && item.actor !== actorFilter) return false;
    if (!q) return true;
    const hay = `${item.actor} ${item.text} ${item.time}`.toLowerCase();
    return hay.includes(q);
  });

  const totalItems = filtered.length;
  const effectiveSize = pageSize >= 9999 ? Math.max(1, totalItems) : pageSize;
  const totalPages = Math.max(1, Math.ceil(totalItems / effectiveSize));
  const curPage = Math.min(Math.max(1, Number(state.adminLogPage) || 1), totalPages);
  const startIdx = (curPage - 1) * effectiveSize;
  const pageItems = filtered.slice(startIdx, startIdx + effectiveSize);
  const ringColors = ['#f34343', '#38cab3', '#22c55e', '#f59e0b', '#38bdf8', '#ec4899', '#6366f1'];

  // Rút gọn dải số trang nếu nhiều trang
  const visiblePages = [];
  for (let p = 1; p <= totalPages; p++) {
    if (p === 1 || p === totalPages || Math.abs(p - curPage) <= 1) {
      visiblePages.push(p);
    } else if (visiblePages[visiblePages.length - 1] !== '...') {
      visiblePages.push('...');
    }
  }

  return `
    <div class="bg-white rounded-xl p-4 sm:p-5 border border-[#eaedf1] shadow-2xs flex flex-col space-y-3">
      ${renderSectionHeadingHtml(`Timeline lịch sử chỉnh sửa (${totalItems}/${allItems.length})`, `
        <span class="text-[11px] text-slate-400">Trang ${curPage}/${totalPages}</span>
      `)}

      <div class="flex flex-wrap items-center gap-2">
        <div class="relative flex-1 min-w-[180px]">
          <input
            id="adm-log-search-inp"
            type="text"
            value="${escapeHtml(state.adminLogSearch || '')}"
            oninput="state.adminLogSearch = this.value; state.adminLogPage = 1; window.asRefreshAdminTimeline && window.asRefreshAdminTimeline('adm-log-search-inp');"
            placeholder="Tìm người sửa, địa điểm, thao tác..."
            class="w-full h-8 pl-8 pr-3 rounded-[5px] bg-white border border-[#eaedf1] text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#38cab3]"
          />
          <span class="text-slate-400 absolute left-2.5 top-2">${ICONS.search}</span>
        </div>

        <select
          onchange="state.adminLogActor = this.value; state.adminLogPage = 1; window.asRefreshAdminTimeline && window.asRefreshAdminTimeline();"
          class="h-8 px-2.5 rounded-[5px] bg-[#f8f9fa] border border-[#eaedf1] text-xs font-semibold text-slate-700 cursor-pointer focus:outline-none focus:border-[#38cab3]"
        >
          <option value="all" ${actorFilter === 'all' ? 'selected' : ''}>Tất cả nhân sự</option>
          ${actorOptions.map(name => `<option value="${escapeHtml(name)}" ${actorFilter === name ? 'selected' : ''}>${escapeHtml(name)}</option>`).join('')}
        </select>

        <select
          onchange="state.adminLogSource = this.value; state.adminLogPage = 1; window.asRefreshAdminTimeline && window.asRefreshAdminTimeline();"
          class="h-8 px-2.5 rounded-[5px] bg-[#f8f9fa] border border-[#eaedf1] text-xs font-semibold text-slate-700 cursor-pointer focus:outline-none focus:border-[#38cab3]"
        >
          <option value="all" ${sourceFilter === 'all' ? 'selected' : ''}>Tất cả nguồn</option>
          <option value="log" ${sourceFilter === 'log' ? 'selected' : ''}>Nhật ký chỉnh sửa</option>
          <option value="show" ${sourceFilter === 'show' ? 'selected' : ''}>Lịch sử Show</option>
        </select>

        <select
          onchange="state.adminLogPageSize = Number(this.value) || 50; state.adminLogPage = 1; window.asRefreshAdminTimeline && window.asRefreshAdminTimeline();"
          class="h-8 px-2.5 rounded-[5px] bg-white border border-[#eaedf1] text-xs font-semibold text-slate-700 cursor-pointer focus:outline-none focus:border-[#38cab3]"
        >
          <option value="30" ${pageSize === 30 ? 'selected' : ''}>30 / trang</option>
          <option value="50" ${pageSize === 50 ? 'selected' : ''}>50 / trang</option>
          <option value="100" ${pageSize === 100 ? 'selected' : ''}>100 / trang</option>
          <option value="9999" ${pageSize >= 9999 ? 'selected' : ''}>Hiện tất cả</option>
        </select>
      </div>

      <div class="max-h-[520px] overflow-y-auto custom-scroll pt-2 pr-1">
        ${pageItems.length === 0 ? `
          <div class="text-slate-400 py-10 text-center text-xs">Không tìm thấy lịch sử hoạt động phù hợp</div>
        ` : `
          <ol class="relative border-l border-[#eaedf1] ml-2.5 space-y-3">
            ${pageItems.map((item, idx) => {
              const ringColor = ringColors[(startIdx + idx) % ringColors.length];
              const isLog = item.source === 'log';
              return `
                <li class="ml-4 ${item.showId ? 'cursor-pointer hover:bg-[#f8f9fa] -mx-1.5 px-1.5 py-1 rounded-[5px] transition-colors' : 'py-0.5'}" ${item.showId ? `onclick="adminProActions.openInspectShow('${escapeHtml(item.showId)}')"` : ''}>
                  <span style="border-color: ${ringColor};" class="absolute -left-[6px] mt-1.5 w-2.5 h-2.5 rounded-full bg-white border-[2px]"></span>
                  <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-1.5 min-w-0">
                      <span class="text-xs font-bold text-[#22252f] truncate">${escapeHtml(item.actor)}</span>
                      <span class="px-1.5 py-[1px] rounded-[3px] text-[9px] font-bold shrink-0 ${isLog ? 'bg-[#38cab3]/15 text-[#22a08c]' : 'bg-[#eef0f7] text-slate-500'}">
                        ${isLog ? 'Log' : 'Show'}
                      </span>
                    </div>
                    <span class="text-[10.5px] text-slate-400 shrink-0">${escapeHtml(item.time)}</span>
                  </div>
                  <p class="text-[11px] text-slate-600 mt-0.5 leading-snug">${escapeHtml(item.text)}</p>
                </li>
              `;
            }).join('')}
          </ol>
        `}
      </div>

      ${totalPages > 1 ? `
        <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#eaedf1] text-xs tabular-nums">
          <span class="text-[11px] text-slate-400">
            Hiển thị ${startIdx + 1}–${Math.min(totalItems, startIdx + effectiveSize)} / ${totalItems} bản ghi
          </span>
          <div class="flex items-center gap-1">
            <button
              type="button"
              ${curPage <= 1 ? 'disabled' : ''}
              onclick="state.adminLogPage = ${curPage - 1}; window.asRefreshAdminTimeline && window.asRefreshAdminTimeline();"
              class="px-2.5 h-7 rounded-[4px] border border-[#eaedf1] text-[11px] font-semibold transition ${curPage <= 1 ? 'bg-slate-50 text-slate-300 cursor-not-allowed' : 'bg-white hover:bg-slate-50 text-slate-700'}"
            >‹</button>
            ${visiblePages.map(p => p === '...'
              ? `<span class="px-1.5 text-slate-400 text-[11px]">…</span>`
              : `<button
                  type="button"
                  onclick="state.adminLogPage = ${p}; window.asRefreshAdminTimeline && window.asRefreshAdminTimeline();"
                  class="min-w-[28px] h-7 px-2 rounded-[4px] text-[11px] font-bold transition ${
                    p === curPage
                      ? 'bg-[#38cab3] text-white'
                      : 'bg-white hover:bg-slate-50 text-slate-600 border border-[#eaedf1]'
                  }"
                >${p}</button>`
            ).join('')}
            <button
              type="button"
              ${curPage >= totalPages ? 'disabled' : ''}
              onclick="state.adminLogPage = ${curPage + 1}; window.asRefreshAdminTimeline && window.asRefreshAdminTimeline();"
              class="px-2.5 h-7 rounded-[4px] border border-[#eaedf1] text-[11px] font-semibold transition ${curPage >= totalPages ? 'bg-slate-50 text-slate-300 cursor-not-allowed' : 'bg-white hover:bg-slate-50 text-slate-700'}"
            >›</button>
          </div>
        </div>
      ` : ''}
    </div>
  `;
}

function renderAdminInspectModalHtml() {
// ... existing code ...
/* ================= TỔNG QUAN (CHỈ CÒN 4 Ô KPI + THI ĐUA EKIP) ================= */
function renderOverviewTabHtml(membersSorted) {
  const allShows = Array.isArray(state.shows) ? state.shows : [];
  const validShows = allShows.filter(s => s && !s.isCancelled && !s.isHold);
  const holdCount = allShows.filter(s => s && !s.isCancelled && s.isHold).length;
  const totalShowsCount = validShows.length;

  const now = new Date();
  const todayKey = getLocalDateKey(now);
  const curYear = now.getFullYear();
  const curMonth = now.getMonth() + 1;
  const monthPrefix = `${curYear}-${String(curMonth).padStart(2, '0')}-`;

  const addedTodayCount = allShows.filter(s => {
    const ts = getShowCreatedTimestamp(s);
    return ts > 0 && getCreatedDayKey(ts) === todayKey;
  }).length;

  const thisMonthShows = validShows.filter(s => {
    const start = String(s.startDate || '');
    const end = String(s.endDate || s.startDate || '');
    return start.startsWith(monthPrefix) || end.startsWith(monthPrefix);
  });

  const completedThisMonthCount = thisMonthShows.filter(s => {
    const end = String(s.endDate || s.startDate || '');
    return end && end < todayKey;
  }).length;

  const upcomingThisMonthCount = thisMonthShows.filter(s => {
    const end = String(s.endDate || s.startDate || '');
    return end && end >= todayKey;
  }).length;

  const runningTodayCount = validShows.filter(s => {
    const start = String(s.startDate || '');
    const end = String(s.endDate || s.startDate || '');
    return start && start <= todayKey && end >= todayKey;
  }).length;

  const completedPct = thisMonthShows.length ? Math.round((completedThisMonthCount / thisMonthShows.length) * 100) : 0;

  return `
    <div class="space-y-4 tabular-nums">
      <div class="bg-white rounded-xl border border-[#eaedf1] shadow-2xs overflow-hidden">
        <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#eaedf1]">
          <div class="p-4 flex items-center gap-3.5">
            <div class="w-10 h-10 rounded-full bg-[#38cab3] text-white flex items-center justify-center shrink-0">
              ${ICONS.bag}
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between gap-2">
                <span class="text-[11.5px] text-slate-500 truncate">Show chính thức</span>
                <span class="px-2 py-0.5 rounded-full bg-[#38cab3]/15 text-[#22a08c] font-semibold text-[10px] shrink-0">+${holdCount} giữ lịch</span>
              </div>
              <div class="text-base font-extrabold text-[#22252f] mt-1">${totalShowsCount.toLocaleString('vi-VN')}</div>
            </div>
          </div>

          <div class="p-4 flex items-center gap-3.5">
            <div class="w-10 h-10 rounded-full bg-[#f7b731] text-white flex items-center justify-center shrink-0">
              ${ICONS.bolt}
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between gap-2">
                <span class="text-[11.5px] text-slate-500 truncate">Đã nhập hôm nay</span>
                <span class="px-2 py-0.5 rounded-full bg-[#f34343]/15 text-[#e11d48] font-semibold text-[10px] shrink-0">${Number(todayKey.split('-')[2])}/${curMonth}</span>
              </div>
              <div class="text-base font-extrabold text-[#22252f] mt-1">${addedTodayCount.toLocaleString('vi-VN')}</div>
            </div>
          </div>

          <div class="p-4 flex items-center gap-3.5">
            <div class="w-10 h-10 rounded-full bg-[#f34343] text-white flex items-center justify-center shrink-0">
              ${ICONS.external}
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between gap-2">
                <span class="text-[11.5px] text-slate-500 truncate">Đã chạy T${curMonth}/${curYear}</span>
                <span class="px-2 py-0.5 rounded-full bg-[#38cab3]/15 text-[#22a08c] font-semibold text-[10px] shrink-0">${completedPct}%</span>
              </div>
              <div class="text-base font-extrabold text-[#22252f] mt-1">${completedThisMonthCount} <span class="text-[11px] font-normal text-slate-400">/ ${thisMonthShows.length}</span></div>
            </div>
          </div>

          <div class="p-4 flex items-center gap-3.5">
            <div class="w-10 h-10 rounded-full bg-[#45aaf2] text-white flex items-center justify-center shrink-0">
              ${ICONS.card}
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between gap-2">
                <span class="text-[11.5px] text-slate-500 truncate">Sắp chạy T${curMonth}/${curYear}</span>
                <span class="px-2 py-0.5 rounded-full bg-[#38cab3]/15 text-[#22a08c] font-semibold text-[10px] shrink-0">Hôm nay: ${runningTodayCount}</span>
              </div>
              <div class="text-base font-extrabold text-[#22252f] mt-1">${upcomingThisMonthCount.toLocaleString('vi-VN')}</div>
            </div>
          </div>
        </div>
      </div>

      ${renderCrewLeaderboardHtml(membersSorted)}
    </div>
  `;
}

/* ================= HOẠT ĐỘNG (TIMELINE LỊCH SỬ + DANH SÁCH TOÀN BỘ SHOW) ================= */
function renderActivityTabHtml(filteredShows) {
  const todayKey = getLocalDateKey(new Date());
  return `
    <div class="space-y-4 tabular-nums">
      ${renderActivityTimelineCardHtml()}
      ${renderShowSummaryTableHtml(filteredShows, todayKey)}
    </div>
  `;
}

/* ================= NHÂN SỰ ================= */
// ... existing code ...
  const navGroups = [
    {
      heading: 'MAIN',
      items: [
        { id: 'overview', label: 'Tổng Quan', icon: ICONS.dashboard },
        { id: 'activity', label: 'Hoạt Động', icon: ICONS.activity }
      ]
    },
    {
      heading: 'QUẢN LÝ',
      items: [
        { id: 'crew',    label: 'Nhân Sự',   icon: ICONS.users },
        { id: 'pricing', label: 'Thiết Lập', icon: ICONS.layers }
      ]
    },
    {
      heading: 'HỆ THỐNG',
      items: [
        { id: 'system',  label: 'Hệ Thống',  icon: ICONS.shield }
      ]
    }
  ];

  const flatTabs = navGroups.flatMap(g => g.items);

  let bodyHtml = '';
  if (curAdminTab === 'activity') bodyHtml = renderActivityTabHtml(filteredShows);
  else if (curAdminTab === 'crew') bodyHtml = renderCrewTabHtml(membersSorted);
  else if (curAdminTab === 'pricing') bodyHtml = renderPricingAndColorsTabHtml();
  else if (curAdminTab === 'system') bodyHtml = renderSystemTabHtml();
  else bodyHtml = renderOverviewTabHtml(membersSorted);

  return `
// ... existing code ...
        <!-- NỘI DUNG CUỘN (TỰ ẨN/HIỆN BOTTOM DOCK KHI VUỐT) -->
        <div
          id="as-admin-scroll-body"
          onscroll="window.asHandleAdminDockScroll && window.asHandleAdminDockScroll(this)"
          class="flex-1 min-h-0 overflow-y-auto custom-scroll p-3.5 sm:p-6 text-xs pb-20 lg:pb-12"
        >
          <div class="max-w-7xl mx-auto">
            ${bodyHtml}
          </div>
        </div>
      </div>

      <!-- MOBILE FLOATING BOTTOM DOCK GỌN THẤP, BO GÓC ĐỒNG BỘ & TỰ ẨN KHI VUỐT -->
      <div
        id="as-admin-mobile-dock"
        role="navigation"
        aria-label="Điều hướng Admin"
        style="padding-bottom: max(6px, env(safe-area-inset-bottom));"
        class="lg:hidden fixed bottom-0 left-0 right-0 z-40 px-2.5 pt-1 pointer-events-none transition-all duration-200 ease-out"
      >
        <div class="pointer-events-auto max-w-md mx-auto bg-white/95 backdrop-blur-md border border-[#dce2ea] rounded-[10px] shadow-[0_8px_24px_-8px_rgba(15,23,42,0.18)] px-1 py-1 grid grid-cols-5 gap-0.5">
          ${flatTabs.map(t => {
            const isAct = curAdminTab === t.id;
            return `
              <button
                type="button"
                onclick="adminProActions.setAdminTab('${t.id}')"
                class="relative flex flex-col items-center justify-center py-1 px-0.5 rounded-[6px] transition-all cursor-pointer active:scale-95 ${
                  isAct
                    ? 'bg-[#f1f5f9] text-[#181a20] font-bold'
                    : 'text-[#94a3b8] hover:text-slate-600 font-medium'
                }"
              >
                <span class="${isAct ? 'text-[#181a20]' : 'text-[#94a3b8]'}">${t.icon}</span>
                <span class="text-[9.5px] leading-none mt-1 tracking-tight truncate max-w-full">${t.label}</span>
                ${isAct ? `<span class="w-3 h-[2px] rounded-full bg-[#38cab3] mt-0.5"></span>` : `<span class="w-3 h-[2px] mt-0.5 opacity-0"></span>`}
              </button>
            `;
          }).join('')}
        </div>
      </div>

      ${renderAdminInspectModalHtml()}
    </div>
  `;
}

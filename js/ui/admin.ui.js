import { state } from '../state/store.js';
import { escapeHtml, getMember, getTodayISO, formatDayMonth } from '../utils/helpers.js';

const DEFAULT_COLOR_GROUPS = [
  { id: 'def_vungtau', label: 'Biển / Vũng Tàu / Hồ Tràm', fallbackKw: 'vung tau, ho tram, long hai, phan thiet, mui ne', fallbackColor: '#bae6fd' },
  { id: 'def_dalat', label: 'Đà Lạt / Tây Nguyên', fallbackKw: 'da lat, bao loc, mang den, buon ma thuot', fallbackColor: '#fbcfe8' },
  { id: 'def_mientay', label: 'Miền Tây / Phú Quốc', fallbackKw: 'can tho, phu quoc, ben tre, tien giang, soc trang, an giang', fallbackColor: '#bbf7d0' },
  { id: 'def_mientrung', label: 'Miền Trung (Đà Nẵng / Nha Trang)', fallbackKw: 'nha trang, da nang, hoi an, quy nhon, phu yen, hue', fallbackColor: '#fed7aa' },
  { id: 'def_hcm', label: 'Nội thành TP.HCM / Sự kiện', fallbackKw: 'sg, sai gon, hcm, quan 1, quan 7, thu duc, landmark', fallbackColor: '#e2e8f0' }
];

function getLocalIsoFromTimestamp(ts) {
  const num = Number(ts);
  if (!num || Number.isNaN(num) || num <= 0) return '';
  const d = new Date(num);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatTimeFromTimestamp(ts) {
  const num = Number(ts);
  if (!num || Number.isNaN(num) || num <= 0) return '';
  const d = new Date(num);
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function renderAdminLoginHtml() {
  const inp = state.adminLoginInput || { email: '', password: '', error: '' };
  return `
    <div class="flex-1 min-h-0 flex items-center justify-center bg-[#f4f6fa] p-4">
      <div class="w-full max-w-md bg-white rounded-3xl border border-slate-200/90 shadow-xl p-6 sm:p-8 space-y-5">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-3">
            <div class="w-11 h-11 rounded-2xl bg-[#38cab3]/15 text-[#0d9488] flex items-center justify-center font-black text-lg">
              <i class="fa-solid fa-shield-halved"></i>
            </div>
            <div>
              <h2 class="font-black text-base text-slate-900 uppercase tracking-tight">Studio Control</h2>
              <p class="text-[11px] text-slate-500">Đăng nhập quản trị Action &amp; Say</p>
            </div>
          </div>
          <button type="button" onclick="appActions.exitBackendPortal()" class="px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] transition">
            ← Về App
          </button>
        </div>

        ${inp.error ? `
          <div class="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
            ⚠️ ${escapeHtml(inp.error)}
          </div>
        ` : ''}

        <div class="space-y-3">
          <div>
            <label class="block text-[11px] font-bold text-slate-600 mb-1">Email Quản trị</label>
            <input
              type="email"
              value="${escapeHtml(inp.email || '')}"
              oninput="state.adminLoginInput.email = this.value"
              onkeydown="if(event.key==='Enter') adminProActions.submitBackendAdminLogin()"
              placeholder="admin@actionsay.vn"
              class="w-full h-10 px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 focus:bg-white focus:border-[#38cab3] focus:outline-none"
            />
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-600 mb-1">Mật khẩu</label>
            <input
              type="password"
              value="${escapeHtml(inp.password || '')}"
              oninput="state.adminLoginInput.password = this.value"
              onkeydown="if(event.key==='Enter') adminProActions.submitBackendAdminLogin()"
              placeholder="••••••••"
              class="w-full h-10 px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 focus:bg-white focus:border-[#38cab3] focus:outline-none"
            />
          </div>
        </div>

        <button
          type="button"
          onclick="adminProActions.submitBackendAdminLogin()"
          class="w-full py-3 rounded-2xl bg-[#38cab3] hover:bg-[#2eb8a2] text-white font-black text-xs uppercase tracking-wide shadow-sm transition"
        >
          Đăng nhập Studio Control
        </button>
      </div>
    </div>
  `;
}

function renderOverviewTabHtml(todayIso) {
  const allShows = Array.isArray(state.shows) ? state.shows : [];
  const officialShows = allShows.filter(s => s && !s.isCancelled && !s.isHold);
  const holdShows = allShows.filter(s => s && !s.isCancelled && s.isHold);
  const cancelledShows = allShows.filter(s => s && s.isCancelled);

  // Chỉ tính show có createdAt thực tế rơi vào ngày hôm nay (loại bỏ show import cũ không có createdAt)
  const createdTodayShows = allShows.filter(s => {
    if (!s || !s.createdAt) return false;
    return getLocalIsoFromTimestamp(s.createdAt) === todayIso;
  });

  const now = new Date();
  const curYear = now.getFullYear();
  const curMonth = now.getMonth() + 1;

  const thisMonthOfficial = officialShows.filter(s => {
    if (!s.startDate) return false;
    const [y, m] = s.startDate.split('-').map(Number);
    return y === curYear && m === curMonth;
  });

  const finishedThisMonth = thisMonthOfficial.filter(s => (s.endDate || s.startDate) < todayIso);
  const activeOrUpcomingThisMonth = thisMonthOfficial.filter(s => (s.endDate || s.startDate) >= todayIso);
  const runningTodayCount = officialShows.filter(s => s.startDate && s.startDate <= todayIso && (s.endDate || s.startDate) >= todayIso).length;

  // Cấu hình Bảng xếp hạng thi đua
  const perfMode = state.adminPerfMode === 'year' ? 'year' : 'month';
  const perfYear = Number(state.adminPerfYear) || Number(state.selectedYear) || curYear;
  const perfMonth = Number(state.adminPerfMonth) || curMonth;

  const perfScopedShows = officialShows.filter(s => {
    if (!s.startDate) return false;
    const [y, m] = s.startDate.split('-').map(Number);
    if (perfMode === 'year') return y === perfYear;
    return y === perfYear && m === perfMonth;
  });

  const members = [...(state.members || [])].sort((a, b) => (Number(a.order) || 99) - (Number(b.order) || 99));
  const leaderboard = members.map(m => {
    let showCount = 0;
    let ownerCount = 0;
    perfScopedShows.forEach(s => {
      if (Array.isArray(s.memberIds) && s.memberIds.includes(m.id)) showCount++;
      if (s.ownerId === m.id) ownerCount++;
    });
    return { ...m, showCount, ownerCount };
  }).sort((a, b) => b.showCount - a.showCount || b.ownerCount - a.ownerCount);

  const maxShowCount = Math.max(1, ...leaderboard.map(x => x.showCount));
  const totalCrewTurns = leaderboard.reduce((sum, x) => sum + x.showCount, 0);

  // Dữ liệu Timeline hoạt động gần đây (Nowa Right Widget)
  const activityLogs = Array.isArray(state.studioActivityLogs) ? state.studioActivityLogs : [];
  const recentCreated = allShows
    .filter(s => s && Number(s.createdAt) > 0)
    .sort((a, b) => Number(b.createdAt) - Number(a.createdAt))
    .slice(0, 7);

  const dotColors = ['bg-[#38cab3]', 'bg-amber-400', 'bg-rose-500', 'bg-sky-500', 'bg-indigo-500', 'bg-emerald-500'];

  // Lọc bảng danh sách show bên dưới
  const searchKw = String(state.adminSearch || '').trim().toLowerCase();
  const tableFilter = state.adminOverviewTableFilter || 'all';

  const sortedShows = [...allShows].sort((a, b) => {
    const ca = Number(a?.createdAt) || 0;
    const cb = Number(b?.createdAt) || 0;
    if (ca !== cb) return cb - ca;
    return (Number(b?.stt) || 0) - (Number(a?.stt) || 0);
  });

  const filteredTableShows = sortedShows.filter(sh => {
    if (!sh) return false;
    const createdIso = getLocalIsoFromTimestamp(sh.createdAt);
    if (tableFilter === 'today' && createdIso !== todayIso) return false;
    if (tableFilter === 'month') {
      const [y, m] = String(sh.startDate || '').split('-').map(Number);
      if (y !== curYear || m !== curMonth) return false;
    }
    if (tableFilter === 'hold' && !sh.isHold) return false;
    if (tableFilter === 'cancelled' && !sh.isCancelled) return false;

    if (!searchKw) return true;
    const ownerName = getMember(sh.ownerId).name.toLowerCase();
    const crewNames = (sh.memberIds || []).map(id => getMember(id).name.toLowerCase()).join(' ');
    const hay = `${sh.stt || ''} ${sh.location || ''} ${sh.partner || ''} ${ownerName} ${crewNames}`.toLowerCase();
    return hay.includes(searchKw);
  });

  const yearsList = Array.isArray(state.visibleYears) && state.visibleYears.length ? state.visibleYears : [2025, 2026, 2027];

  return `
    <div class="space-y-4">
      <!-- 1. NOWA UNIFIED 4-KPI CARD STRIP -->
      <div class="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
        <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
          <!-- KPI 1 -->
          <div class="p-4 flex items-center gap-3.5">
            <div class="w-11 h-11 rounded-full bg-[#38cab3] text-white flex items-center justify-center shadow-sm shrink-0">
              <i class="fa-solid fa-clapperboard text-sm"></i>
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between gap-1.5">
                <span class="text-[11px] font-bold text-slate-500 truncate">Show chính thức</span>
                <span class="px-2 py-0.5 rounded-full bg-[#38cab3]/12 text-[#0f766e] font-bold text-[10px] shrink-0">
                  +${holdShows.length} giữ lịch
                </span>
              </div>
              <div class="flex items-baseline gap-2 mt-1">
                <span class="text-xl font-black text-slate-900 font-mono tabular-nums">${officialShows.length}</span>
                <span class="text-[10.5px] text-slate-400">(${allShows.length} tổng bản ghi${cancelledShows.length ? `, ${cancelledShows.length} hủy` : ''})</span>
              </div>
            </div>
          </div>

          <!-- KPI 2 -->
          <div class="p-4 flex items-center gap-3.5">
            <div class="w-11 h-11 rounded-full bg-amber-400 text-white flex items-center justify-center shadow-sm shrink-0">
              <i class="fa-solid fa-bolt text-sm"></i>
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between gap-1.5">
                <span class="text-[11px] font-bold text-slate-500 truncate">Nhập mới hôm nay</span>
                <span class="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-bold text-[10px] shrink-0">
                  ${formatDayMonth(todayIso)}
                </span>
              </div>
              <div class="flex items-baseline gap-2 mt-1">
                <span class="text-xl font-black text-slate-900 font-mono tabular-nums">${createdTodayShows.length}</span>
                <span class="text-[10.5px] text-slate-400">show nổ trong ngày</span>
              </div>
            </div>
          </div>

          <!-- KPI 3 -->
          <div class="p-4 flex items-center gap-3.5">
            <div class="w-11 h-11 rounded-full bg-rose-500 text-white flex items-center justify-center shadow-sm shrink-0">
              <i class="fa-solid fa-circle-check text-sm"></i>
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between gap-1.5">
                <span class="text-[11px] font-bold text-slate-500 truncate">Đã chạy T${curMonth}/${curYear}</span>
                <span class="px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 font-bold text-[10px] shrink-0">
                  ${thisMonthOfficial.length ? Math.round((finishedThisMonth.length / thisMonthOfficial.length) * 100) : 0}% tháng
                </span>
              </div>
              <div class="flex items-baseline gap-2 mt-1">
                <span class="text-xl font-black text-slate-900 font-mono tabular-nums">${finishedThisMonth.length}</span>
                <span class="text-[10.5px] text-slate-400">/ ${thisMonthOfficial.length} show tháng này</span>
              </div>
            </div>
          </div>

          <!-- KPI 4 -->
          <div class="p-4 flex items-center gap-3.5">
            <div class="w-11 h-11 rounded-full bg-sky-500 text-white flex items-center justify-center shadow-sm shrink-0">
              <i class="fa-solid fa-calendar-week text-sm"></i>
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between gap-1.5">
                <span class="text-[11px] font-bold text-slate-500 truncate">Sắp chạy T${curMonth}/${curYear}</span>
                <span class="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10px] shrink-0">
                  Hôm nay: ${runningTodayCount}
                </span>
              </div>
              <div class="flex items-baseline gap-2 mt-1">
                <span class="text-xl font-black text-slate-900 font-mono tabular-nums">${activeOrUpcomingThisMonth.length}</span>
                <span class="text-[10.5px] text-slate-400">show từ nay đến cuối tháng</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 2. NOWA 12-COL SPLIT: LEADERBOARD (8 COLS) + ACTIVITY TIMELINE (4 COLS) -->
      <div class="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <!-- LEFT 8 COLS: BẢNG XẾP HẠNG THI ĐUA EKIP -->
        <div class="xl:col-span-8 bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 sm:p-5 flex flex-col justify-between space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-100 pb-3.5">
            <div>
              <h3 class="font-black text-sm text-slate-900 uppercase tracking-tight">🏆 Bảng xếp hạng thi đua ekip (${members.length} người)</h3>
              <p class="text-[11px] text-slate-500 mt-0.5">
                ${perfMode === 'year' ? `Năm ${perfYear}` : `Tháng ${perfMonth}/${perfYear}`} • <b>${perfScopedShows.length}</b> show chính thức • <b>${totalCrewTurns}</b> lượt nhân sự
              </p>
            </div>

            <div class="flex items-center gap-2 flex-wrap">
              <div class="inline-flex p-0.5 rounded-xl bg-slate-100 border border-slate-200/80">
                <button
                  type="button"
                  onclick="adminProActions.setPerfPeriodMode('month')"
                  class="px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${perfMode === 'month' ? 'bg-[#38cab3] text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'}"
                >Theo Tháng</button>
                <button
                  type="button"
                  onclick="adminProActions.setPerfPeriodMode('year')"
                  class="px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${perfMode === 'year' ? 'bg-[#38cab3] text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'}"
                >Theo Năm</button>
              </div>

              ${perfMode === 'month' ? `
                <select onchange="adminProActions.setPerfPeriodValue(this.value)" class="h-8 px-2.5 rounded-xl bg-white border border-slate-200 text-[11px] font-bold text-slate-800 focus:outline-none focus:border-[#38cab3]">
                  ${Array.from({ length: 12 }, (_, i) => i + 1).map(m => `
                    <option value="${m}" ${perfMonth === m ? 'selected' : ''}>Tháng ${m}/${perfYear}</option>
                  `).join('')}
                </select>
              ` : `
                <select onchange="adminProActions.setPerfPeriodValue(this.value)" class="h-8 px-2.5 rounded-xl bg-white border border-slate-200 text-[11px] font-bold text-slate-800 focus:outline-none focus:border-[#38cab3]">
                  ${yearsList.map(y => `
                    <option value="${y}" ${perfYear === Number(y) ? 'selected' : ''}>Năm ${y}</option>
                  `).join('')}
                </select>
              `}
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            ${leaderboard.map((m, idx) => {
              const pct = Math.round((m.showCount / maxShowCount) * 100);
              const isTop1 = idx === 0 && m.showCount > 0;
              const isTop3 = idx < 3 && m.showCount > 0;
              return `
                <div class="p-3 rounded-xl border transition ${isTop1 ? 'bg-amber-50/40 border-amber-300/80' : 'bg-[#f8fafc] border-slate-200/70 hover:bg-white'}">
                  <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-1.5 min-w-0">
                      <span class="w-5 h-5 rounded-md text-[10px] font-mono font-black flex items-center justify-center shrink-0 ${
                        isTop1 ? 'bg-amber-400 text-slate-950' : isTop3 ? 'bg-[#38cab3]/20 text-[#0f766e]' : 'bg-slate-200/80 text-slate-600'
                      }">#${idx + 1}</span>
                      <span class="px-2 py-0.5 rounded-full text-[10px] font-black text-white truncate" style="background-color: ${escapeHtml(m.bg || '#334155')}">
                        ${escapeHtml(m.name)}
                      </span>
                      ${isTop1 ? `<span class="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[9px] font-black shrink-0">MVP</span>` : ''}
                    </div>
                    <div class="text-right shrink-0">
                      <span class="font-mono font-black text-xs text-slate-900">${m.showCount}</span>
                      <span class="text-[10px] text-slate-400">show</span>
                    </div>
                  </div>
                  <div class="mt-2 h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
                    <div class="h-full rounded-full transition-all duration-300 ${isTop1 ? 'bg-amber-400' : 'bg-[#38cab3]'}" style="width: ${pct}%"></div>
                  </div>
                  <div class="mt-1.5 flex items-center justify-between text-[10px] text-slate-500">
                    <span>Chủ show: <b class="text-slate-700">${m.ownerCount}</b></span>
                    <span class="font-mono">${pct}%</span>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <!-- RIGHT 4 COLS: NOWA TIMELINE WIDGET -->
        <div class="xl:col-span-4 bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 sm:p-5 flex flex-col">
          <div class="flex items-center justify-between border-b border-slate-100 pb-3.5 shrink-0">
            <div>
              <h3 class="font-black text-sm text-slate-900 uppercase tracking-tight">Nhật ký &amp; Show mới nổ</h3>
              <p class="text-[11px] text-slate-500 mt-0.5">Cập nhật theo thời gian thực</p>
            </div>
            <span class="px-2.5 py-1 rounded-full bg-[#38cab3]/12 text-[#0f766e] text-[10px] font-extrabold">Live</span>
          </div>

          <div class="flex-1 min-h-0 overflow-y-auto custom-scroll pt-3.5 pr-1">
            ${recentCreated.length === 0 && activityLogs.length === 0 ? `
              <div class="py-10 text-center text-xs text-slate-400">Chưa có lịch sử hoạt động mới</div>
            ` : `
              <ol class="relative border-l-2 border-slate-100 ml-2.5 space-y-3.5">
                ${recentCreated.map((sh, i) => {
                  const dotCls = dotColors[i % dotColors.length];
                  const owner = getMember(sh.ownerId);
                  const createdIso = getLocalIsoFromTimestamp(sh.createdAt);
                  const timeStr = formatTimeFromTimestamp(sh.createdAt);
                  const whenLabel = createdIso === todayIso ? `Hôm nay • ${timeStr}` : `${formatDayMonth(createdIso)} • ${timeStr}`;
                  return `
                    <li onclick="adminProActions.openInspectShow('${escapeHtml(sh.id)}')" class="ml-4 cursor-pointer group">
                      <span class="absolute -left-[7px] mt-1 w-3 h-3 rounded-full ring-4 ring-white ${dotCls}"></span>
                      <div class="flex items-center justify-between gap-2">
                        <span class="text-[11px] font-extrabold text-slate-900 group-hover:text-[#0d9488] truncate">
                          ${escapeHtml(sh.location)}
                        </span>
                        <span class="text-[10px] font-mono text-slate-400 shrink-0">${whenLabel}</span>
                      </div>
                      <p class="text-[10.5px] text-slate-500 mt-0.5 truncate">
                        Chạy ngày <b class="text-slate-700">${formatDayMonth(sh.startDate)}</b> • Chủ: <b class="text-slate-700">${escapeHtml(owner.name)}</b>
                      </p>
                    </li>
                  `;
                }).join('')}
              </ol>
            `}
          </div>
        </div>
      </div>

      <!-- 3. NOWA DATA TABLE: DANH SÁCH SHOW CHI TIẾT -->
      <div class="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 sm:p-5 space-y-3.5">
        <div class="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h3 class="font-black text-sm text-slate-900 uppercase tracking-tight">📋 Danh sách toàn bộ Show (${filteredTableShows.length})</h3>
            <p class="text-[11px] text-slate-500 mt-0.5">Phân tách rõ show mới nhập trực tiếp trên app và dữ liệu import cũ</p>
          </div>

          <div class="flex items-center gap-2 flex-wrap">
            <div class="inline-flex p-0.5 rounded-xl bg-slate-100 border border-slate-200/80 text-[10.5px]">
              ${[
                { id: 'all', label: `Tất cả (${allShows.length})` },
                { id: 'today', label: `Hôm nay (${createdTodayShows.length})` },
                { id: 'month', label: `T${curMonth} (${thisMonthOfficial.length})` },
                { id: 'hold', label: `Giữ lịch (${holdShows.length})` }
              ].map(tab => `
                <button
                  type="button"
                  onclick="state.adminOverviewTableFilter='${tab.id}'; window.appActions.setTab(state.activeTab);"
                  class="px-2.5 py-1 rounded-lg font-bold transition ${tableFilter === tab.id ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'}"
                >${tab.label}</button>
              `).join('')}
            </div>

            <div class="relative">
              <input
                type="text"
                value="${escapeHtml(state.adminSearch || '')}"
                oninput="adminProActions.setAdminSearch(this.value)"
                placeholder="Tìm địa điểm, chủ show, ekip..."
                class="h-8 w-56 sm:w-64 pl-8 pr-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-900 focus:bg-white focus:border-[#38cab3] focus:outline-none"
              />
              <i class="fa-solid fa-magnifying-glass text-slate-400 text-[11px] absolute left-2.5 top-2.5"></i>
            </div>
          </div>
        </div>

        <div class="overflow-x-auto border border-slate-200/90 rounded-2xl">
          <table class="w-full text-left border-collapse text-xs">
            <thead class="bg-[#f8fafc] text-slate-500 font-extrabold text-[10px] uppercase border-b border-slate-200">
              <tr>
                <th class="py-2.5 px-3 text-center w-14">STT</th>
                <th class="py-2.5 px-3 whitespace-nowrap">Ngày chạy</th>
                <th class="py-2.5 px-3">Địa điểm / Khách hàng</th>
                <th class="py-2.5 px-3 whitespace-nowrap">Chủ show</th>
                <th class="py-2.5 px-3">Ê-kíp tham gia</th>
                <th class="py-2.5 px-3 whitespace-nowrap">Nguồn nhập</th>
                <th class="py-2.5 px-3 text-right whitespace-nowrap">Thao tác</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${filteredTableShows.length === 0 ? `
                <tr>
                  <td colspan="7" class="py-10 text-center text-slate-400 font-semibold">Không tìm thấy show phù hợp</td>
                </tr>
              ` : filteredTableShows.slice(0, 120).map((sh, idx) => {
                const owner = getMember(sh.ownerId);
                const createdIso = getLocalIsoFromTimestamp(sh.createdAt);
                const createdTime = formatTimeFromTimestamp(sh.createdAt);
                const dateRange = sh.endDate && sh.endDate !== sh.startDate
                  ? `${formatDayMonth(sh.startDate)} → ${formatDayMonth(sh.endDate)}`
                  : formatDayMonth(sh.startDate);
                const crewText = (sh.memberIds || []).map(id => getMember(id).name).join(', ');

                let sourceBadge = `<span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-bold">Import cũ</span>`;
                if (createdIso === todayIso) {
                  sourceBadge = `<span class="px-2 py-0.5 rounded-full bg-[#38cab3]/15 text-[#0f766e] text-[10px] font-extrabold">Hôm nay • ${createdTime}</span>`;
                } else if (createdIso) {
                  sourceBadge = `<span class="px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 text-[10px] font-bold">${formatDayMonth(createdIso)} • ${createdTime}</span>`;
                }

                return `
                  <tr class="hover:bg-slate-50/90 transition ${sh.isCancelled ? 'bg-rose-50/40 opacity-70' : ''}">
                    <td class="py-2.5 px-3 text-center font-mono text-slate-400 font-bold">#${sh.stt || idx + 1}</td>
                    <td class="py-2.5 px-3 font-mono font-bold text-slate-800 whitespace-nowrap">${dateRange}</td>
                    <td class="py-2.5 px-3">
                      <div class="flex items-center gap-1.5 flex-wrap">
                        <span class="font-extrabold text-slate-900 ${sh.isCancelled ? 'line-through text-rose-600' : ''}">${escapeHtml(sh.location)}</span>
                        ${sh.partner ? `<span class="text-slate-500 text-[11px]">(${escapeHtml(sh.partner)})</span>` : ''}
                        ${sh.isHold ? `<span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-black">GIỮ LỊCH</span>` : ''}
                        ${sh.isCancelled ? `<span class="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9px] font-black">ĐÃ HỦY</span>` : ''}
                      </div>
                    </td>
                    <td class="py-2.5 px-3 whitespace-nowrap">
                      <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold text-white" style="background-color: ${escapeHtml(owner.bg || '#334155')}">
                        ${escapeHtml(owner.name)}
                      </span>
                    </td>
                    <td class="py-2.5 px-3 text-slate-600 text-[11px] max-w-xs truncate" title="${escapeHtml(crewText)}">
                      ${escapeHtml(crewText || '-')}
                    </td>
                    <td class="py-2.5 px-3 whitespace-nowrap">${sourceBadge}</td>
                    <td class="py-2.5 px-3 text-right whitespace-nowrap">
                      <div class="inline-flex items-center gap-1">
                        <button type="button" onclick="adminProActions.openInspectShow('${escapeHtml(sh.id)}')" class="px-2.5 py-1 rounded-lg bg-[#38cab3]/15 hover:bg-[#38cab3] text-[#0f766e] hover:text-white font-bold text-[10.5px] transition">
                          Xem
                        </button>
                        <button type="button" onclick="adminProActions.deleteShowFromAdmin('${escapeHtml(sh.id)}')" class="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white font-bold text-[10.5px] transition">
                          Xóa
                        </button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
        ${filteredTableShows.length > 120 ? `
          <div class="text-center text-[11px] text-slate-400">Đang hiển thị 120 show đầu tiên. Dùng ô tìm kiếm để lọc nhanh show cũ hơn.</div>
        ` : ''}
      </div>
    </div>
  `;
}

function renderMembersTabHtml() {
  const members = [...(state.members || [])].sort((a, b) => (Number(a.order) || 99) - (Number(b.order) || 99));
  const legalMap = state.officialLegalNames || {};
  const pinHints = state.memberPinHints || {};

  return `
    <div class="space-y-4">
      <div class="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 class="font-black text-sm text-slate-900 uppercase tracking-tight">👥 Quản lý Nhân sự Ekip (${members.length} thành viên)</h3>
          <p class="text-[11px] text-slate-500 mt-0.5">Chỉnh tên hiển thị, họ tên pháp lý xuất Bill, màu badge, thứ tự cột và mã PIN đăng nhập</p>
        </div>
        <button
          type="button"
          onclick="adminProActions.toggleAddMemberForm()"
          class="px-4 py-2 rounded-xl bg-[#38cab3] hover:bg-[#2eb8a2] text-white font-black text-xs shadow-2xs transition"
        >
          ${state.adminAddMemberOpen ? '✕ Đóng form' : '+ Thêm nhân sự mới'}
        </button>
      </div>

      ${state.adminAddMemberOpen ? `
        <div class="bg-white rounded-2xl border-2 border-[#38cab3] shadow-md p-4 sm:p-5 space-y-3">
          <h4 class="font-black text-xs text-slate-900 uppercase">Thêm thành viên mới</h4>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label class="block text-[10.5px] font-bold text-slate-500 mb-1">Tên gọi ngắn (trên lịch) *</label>
              <input id="adm-add-name" type="text" placeholder="VD: Minh Anh" class="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold" />
            </div>
            <div>
              <label class="block text-[10.5px] font-bold text-slate-500 mb-1">Họ tên đầy đủ (In Hoa)</label>
              <input id="adm-add-legal" type="text" placeholder="NGUYỄN MINH ANH" class="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold uppercase" />
            </div>
            <div>
              <label class="block text-[10.5px] font-bold text-slate-500 mb-1">Màu thẻ tên</label>
              <input id="adm-add-color" type="color" value="#0f766e" class="w-full h-9 p-1 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer" />
            </div>
            <div>
              <label class="block text-[10.5px] font-bold text-slate-500 mb-1">Thứ tự cột</label>
              <input id="adm-add-order" type="number" value="${members.length + 1}" class="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono font-bold" />
            </div>
          </div>
          <div class="flex justify-end gap-2">
            <button type="button" onclick="adminProActions.toggleAddMemberForm()" class="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs">Hủy</button>
            <button type="button" onclick="adminProActions.addNewMember()" class="px-5 py-2 rounded-xl bg-slate-900 text-amber-300 font-black text-xs">💾 Tạo nhân sự</button>
          </div>
        </div>
      ` : ''}

      <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
        ${members.map(m => {
          const isEditing = state.adminEditMemberId === m.id;
          const legal = legalMap[m.id] || state.memberProfiles?.[m.id]?.fullName || '';
          const pin = pinHints[m.id] || '1234';
          const prof = state.memberProfiles?.[m.id] || {};

          return `
            <div class="bg-white rounded-2xl border ${isEditing ? 'border-[#38cab3] ring-2 ring-[#38cab3]/20' : 'border-slate-200/80'} shadow-2xs p-4 space-y-3">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2.5 min-w-0">
                  <span class="w-8 h-8 rounded-xl text-white font-black text-xs flex items-center justify-center shrink-0" style="background-color: ${escapeHtml(m.bg || '#334155')}">
                    #${m.order || '-'}
                  </span>
                  <div class="min-w-0">
                    <div class="font-black text-sm text-slate-900 truncate">${escapeHtml(m.name)}</div>
                    <div class="text-[10.5px] text-slate-500 truncate">${escapeHtml(legal || 'Chưa cập nhật tên pháp lý')}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onclick="adminProActions.toggleEditMember('${escapeHtml(m.id)}')"
                  class="px-2.5 py-1 rounded-lg ${isEditing ? 'bg-slate-900 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'} font-bold text-[10.5px] shrink-0 transition"
                >
                  ${isEditing ? 'Đóng' : '✎ Sửa'}
                </button>
              </div>

              ${!isEditing ? `
                <div class="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                  <span>PIN gợi nhớ: <b class="font-mono text-slate-800">${escapeHtml(pin)}</b></span>
                  <span>SĐT: <b class="font-mono text-slate-700">${escapeHtml(prof.phone || '-')}</b></span>
                </div>
              ` : `
                <div class="pt-2.5 border-t border-slate-100 space-y-2.5 text-[11px]">
                  <div class="grid grid-cols-2 gap-2">
                    <div>
                      <label class="block text-[10px] font-bold text-slate-400 mb-0.5">Tên gọi</label>
                      <input id="adm-ed-name-${escapeHtml(m.id)}" type="text" value="${escapeHtml(m.name)}" class="w-full h-8 px-2.5 rounded-lg bg-slate-50 border border-slate-200 font-bold text-slate-900" />
                    </div>
                    <div>
                      <label class="block text-[10px] font-bold text-slate-400 mb-0.5">Thứ tự &amp; Màu</label>
                      <div class="flex items-center gap-1.5">
                        <input id="adm-ed-ord-${escapeHtml(m.id)}" type="number" value="${m.order || 99}" class="w-16 h-8 px-2 rounded-lg bg-slate-50 border border-slate-200 font-mono font-bold text-center" />
                        <input id="adm-ed-col-${escapeHtml(m.id)}" type="color" value="${escapeHtml(m.bg || '#334155')}" class="flex-1 h-8 p-0.5 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer" />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label class="block text-[10px] font-bold text-slate-400 mb-0.5">Họ tên đầy đủ (Bill / Danh sách)</label>
                    <input id="adm-ed-legal-${escapeHtml(m.id)}" type="text" value="${escapeHtml(legal)}" class="w-full h-8 px-2.5 rounded-lg bg-slate-50 border border-slate-200 font-bold uppercase text-slate-900" />
                  </div>

                  <div>
                    <label class="block text-[10px] font-bold text-slate-400 mb-0.5">Mã PIN (4 số)</label>
                    <div class="flex items-center gap-1.5">
                      <input id="adm-ed-pin-${escapeHtml(m.id)}" type="text" maxlength="4" value="${escapeHtml(pin)}" class="w-20 h-8 px-2.5 rounded-lg bg-slate-50 border border-slate-200 font-mono font-black text-center" />
                      <button type="button" onclick="adminProActions.copyAuthPassForMember('${escapeHtml(m.id)}')" class="px-2 h-8 rounded-lg bg-indigo-50 text-indigo-700 font-bold text-[10px]">Copy Pass Auth</button>
                      <button type="button" onclick="adminProActions.resetMemberPinDefault('${escapeHtml(m.id)}')" class="px-2 h-8 rounded-lg bg-slate-100 text-slate-600 font-bold text-[10px]">Reset 1234</button>
                    </div>
                  </div>

                  <div class="flex items-center justify-between gap-2 pt-1">
                    <button type="button" onclick="adminProActions.deleteMemberFromAdmin('${escapeHtml(m.id)}')" class="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-[10.5px]">🗑️ Xóa</button>
                    <button type="button" onclick="adminProActions.saveMemberAllInOne('${escapeHtml(m.id)}')" class="px-4 py-1.5 rounded-lg bg-[#38cab3] hover:bg-[#2eb8a2] text-white font-black text-[11px]">💾 Lưu thay đổi</button>
                  </div>
                </div>
              `}
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function renderSettingsTabHtml() {
  const r = state.ctpRatesConfig || {};
  const rules = Array.isArray(state.customColorRules) ? state.customColorRules : [];
  const swatches = ['#bae6fd', '#fbcfe8', '#bbf7d0', '#fed7aa', '#fde68a', '#ddd6fe', '#fecdd3', '#e2e8f0'];

  return `
    <div class="space-y-4">
      <!-- 1. ĐƠN GIÁ CTP MẶC ĐỊNH -->
      <div class="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 sm:p-5 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h3 class="font-black text-sm text-slate-900 uppercase tracking-tight">💰 Đơn giá CTP mặc định toàn team</h3>
            <p class="text-[11px] text-slate-500 mt-0.5">Tự động áp dụng khi tick nhiệm vụ trong tab CTP &amp; Công nợ</p>
          </div>
          <button type="button" onclick="adminProActions.saveCtpRates()" class="px-4 py-2 rounded-xl bg-[#38cab3] hover:bg-[#2eb8a2] text-white font-black text-xs shadow-2xs transition">
            💾 Lưu đơn giá CTP
          </button>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          ${[
            { id: 'adm-r-quay1', label: 'Quay (Show 1 ngày)', val: r.quay1Day ?? 1500000 },
            { id: 'adm-r-quayN', label: 'Quay (Nhiều ngày / ngày)', val: r.quayMultiDay ?? 1200000 },
            { id: 'adm-r-chup1', label: 'Chụp (Show 1 ngày)', val: r.chup1Day ?? 1500000 },
            { id: 'adm-r-chupN', label: 'Chụp (Nhiều ngày / ngày)', val: r.chupMultiDay ?? 1200000 },
            { id: 'adm-r-dung', label: 'Dựng Video', val: r.dung ?? 1000000 },
            { id: 'adm-r-flycam', label: 'Flycam', val: r.flycam ?? 1000000 },
            { id: 'adm-r-lamhinh', label: 'Làm hình / Retouch', val: r.lamhinh ?? 300000 },
            { id: 'adm-r-gimbal', label: 'Phụ cấp Gimbal', val: r.gimbal ?? 200000 }
          ].map(item => `
            <div class="p-3 rounded-xl bg-[#f8fafc] border border-slate-200/80 space-y-1">
              <label class="block text-[10.5px] font-bold text-slate-500">${item.label}</label>
              <input
                id="${item.id}"
                type="text"
                inputmode="numeric"
                value="${Number(item.val).toLocaleString('vi-VN')}"
                class="w-full h-8 px-2.5 rounded-lg bg-white border border-slate-200 font-mono font-black text-slate-900 text-right focus:border-[#38cab3] focus:outline-none"
              />
            </div>
          `).join('')}
        </div>
      </div>

      <!-- 2. LOGO & BẢNG MÀU ĐỊA ĐIỂM -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div class="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 sm:p-5 space-y-3">
          <h3 class="font-black text-sm text-slate-900 uppercase tracking-tight">🖼️ Logo Studio</h3>
          <p class="text-[11px] text-slate-500">Hiển thị trên Header và icon ứng dụng của cả team</p>
          <div class="p-4 rounded-2xl bg-[#f8fafc] border border-dashed border-slate-300 flex flex-col items-center justify-center gap-3">
            <img data-brand-logo="true" src="./assets/logo.png" alt="Logo" class="w-16 h-16 rounded-2xl object-contain bg-white p-1.5 border border-slate-200 shadow-2xs" />
            <input id="adm-logo-file-input" type="file" accept="image/*" onchange="adminProActions.handleLogoUpload(this)" class="hidden" />
            <div class="flex items-center gap-2">
              <button type="button" onclick="adminProActions.triggerLogoUpload()" class="px-3 py-1.5 rounded-xl bg-slate-900 text-white font-bold text-[11px]">Tải ảnh mới</button>
              <button type="button" onclick="adminProActions.resetLogoDefault()" class="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-[11px]">Mặc định</button>
            </div>
          </div>
        </div>

        <div class="lg:col-span-8 bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 sm:p-5 space-y-3.5">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 class="font-black text-sm text-slate-900 uppercase tracking-tight">🎨 Bảng màu nhận diện địa điểm</h3>
              <p class="text-[11px] text-slate-500 mt-0.5">Tự động tô màu dòng show theo từ khóa địa điểm</p>
            </div>
            <button type="button" onclick="adminProActions.saveAndApplyColors()" class="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-black text-[11px] transition">
              🎨 Lưu &amp; Áp dụng tất cả show
            </button>
          </div>

          <div class="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-[#f8fafc] border border-slate-200/80">
            <input id="adm-new-col-kw" type="text" placeholder="Từ khóa địa điểm (VD: Bình Dương, Cần Giờ)..." class="flex-1 min-w-[180px] h-8 px-3 rounded-lg bg-white border border-slate-200 text-xs font-semibold" />
            <input id="adm-new-col-hex" type="color" value="${escapeHtml(state.adminNewColorHex || '#bae6fd')}" class="w-10 h-8 p-0.5 rounded-lg bg-white border border-slate-200 cursor-pointer" />
            <div class="flex items-center gap-1">
              ${swatches.map(hex => `
                <button type="button" onclick="adminProActions.pickNewColorSwatch('${hex}')" class="w-5 h-5 rounded-full border border-slate-300" style="background-color: ${hex}"></button>
              `).join('')}
            </div>
            <button type="button" onclick="adminProActions.addColorRule()" class="px-3 h-8 rounded-lg bg-[#38cab3] text-white font-black text-xs">+ Thêm</button>
          </div>

          <div class="space-y-2 max-h-64 overflow-y-auto custom-scroll pr-1">
            ${DEFAULT_COLOR_GROUPS.map(def => {
              const override = rules.find(x => x?.id === def.id);
              const kw = override ? override.keyword : def.fallbackKw;
              const col = override ? override.color : def.fallbackColor;
              return `
                <div class="flex items-center gap-2 p-2 rounded-xl border border-slate-200/80 bg-white">
                  <input type="color" value="${escapeHtml(col)}" onchange="adminProActions.updateDefaultColorGroup('${def.id}', 'color', this.value, '${escapeHtml(def.fallbackKw)}', '${def.fallbackColor}')" class="w-8 h-8 p-0.5 rounded-lg border border-slate-200 cursor-pointer shrink-0" />
                  <div class="flex-1 min-w-0">
                    <div class="text-[10px] font-bold text-slate-400">${escapeHtml(def.label)}</div>
                    <input type="text" value="${escapeHtml(kw)}" oninput="adminProActions.updateDefaultColorGroup('${def.id}', 'keyword', this.value, '${escapeHtml(def.fallbackKw)}', '${def.fallbackColor}')" class="w-full text-xs font-semibold text-slate-800 bg-transparent focus:outline-none" />
                  </div>
                  ${override ? `<button type="button" onclick="adminProActions.resetDefaultColorGroup('${def.id}')" class="px-2 py-1 rounded bg-slate-100 text-[10px] font-bold text-slate-600">Reset</button>` : ''}
                </div>
              `;
            }).join('')}

            ${rules.filter(rItem => !DEFAULT_COLOR_GROUPS.some(d => d.id === rItem?.id)).map((rule) => {
              const realIdx = rules.indexOf(rule);
              return `
                <div class="flex items-center gap-2 p-2 rounded-xl border border-slate-200/80 bg-[#f8fafc]">
                  <input type="color" value="${escapeHtml(rule.color || '#bae6fd')}" onchange="adminProActions.updateColorRule(${realIdx}, 'color', this.value)" class="w-8 h-8 p-0.5 rounded-lg border border-slate-200 cursor-pointer shrink-0" />
                  <input type="text" value="${escapeHtml(rule.keyword || '')}" oninput="adminProActions.updateColorRule(${realIdx}, 'keyword', this.value)" class="flex-1 min-w-0 text-xs font-bold text-slate-900 bg-white px-2.5 h-8 rounded-lg border border-slate-200" />
                  <button type="button" onclick="adminProActions.removeColorRule(${realIdx})" class="w-7 h-7 rounded-lg bg-rose-50 text-rose-600 font-bold text-xs">✕</button>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderSystemTabHtml() {
  const lockYear = Number(state.adminLockViewYear) || Number(state.selectedYear) || 2026;
  const lockedMonths = state.lockedMonths || {};
  const visibleYears = Array.isArray(state.visibleYears) ? state.visibleYears : [2025, 2026, 2027];
  const bc = state.studioBroadcast || { enabled: false, text: '' };
  const trash = Array.isArray(state.deletedShowsTrash) ? state.deletedShowsTrash : [];

  return `
    <div class="space-y-4">
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <!-- 1. KHÓA BẢO TRÌ & NĂM HIỂN THỊ -->
        <div class="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 sm:p-5 space-y-4">
          <h3 class="font-black text-sm text-slate-900 uppercase tracking-tight">🛡️ Vận hành &amp; Phân quyền dữ liệu</h3>

          <div class="p-3.5 rounded-2xl bg-[#f8fafc] border border-slate-200/80 flex items-center justify-between gap-3">
            <div>
              <div class="font-extrabold text-xs text-slate-900">Chế độ Khóa bảo trì (Read-only)</div>
              <div class="text-[11px] text-slate-500 mt-0.5">Chặn nổ show / sửa lịch tạm thời khi đang kiểm kê dữ liệu</div>
            </div>
            <button
              type="button"
              onclick="adminProActions.toggleMaintenanceMode()"
              class="px-3.5 py-2 rounded-xl font-black text-xs transition shrink-0 ${
                state.readonlyMaintenanceMode ? 'bg-rose-600 text-white' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              }"
            >
              ${state.readonlyMaintenanceMode ? '🔒 Đang Khóa' : '🟢 Đang Mở'}
            </button>
          </div>

          <div class="space-y-2">
            <div class="text-[11px] font-bold text-slate-600">Các năm hiển thị trên thanh chọn lịch:</div>
            <div class="flex flex-wrap gap-2">
              {[2025, 2026, 2027, 2028].map(y => {
                const active = visibleYears.includes(y);
                return `
                  <button
                    type="button"
                    onclick="adminProActions.toggleYear(${y})"
                    class="px-3.5 py-1.5 rounded-xl font-mono font-black text-xs border transition ${
                      active ? 'bg-[#38cab3] border-[#38cab3] text-white' : 'bg-white border-slate-200 text-slate-500'
                    }"
                  >${active ? '✓ ' : ''}${y}</button>
                `;
              })}
            </div>
          </div>

          <div class="space-y-2 pt-2 border-t border-slate-100">
            <div class="text-[11px] font-bold text-slate-600">📢 Phát thông báo chạy đầu App cho cả team:</div>
            <div class="flex items-center gap-2">
              <input id="adm-broadcast-inp" type="text" value="${escapeHtml(bc.text || '')}" placeholder="VD: Anh em chốt CTP tháng này trước 20h tối nay nhé!" class="flex-1 h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold" />
              <button type="button" onclick="adminProActions.publishBroadcast()" class="px-3.5 h-9 rounded-xl bg-slate-900 text-amber-300 font-black text-xs shrink-0">Phát</button>
              ${bc.enabled ? `<button type="button" onclick="adminProActions.disableBroadcast()" class="px-2.5 h-9 rounded-xl bg-rose-50 text-rose-600 font-bold text-xs shrink-0">Tắt</button>` : ''}
            </div>
          </div>
        </div>

        <!-- 2. KHÓA SỔ THÁNG & BACKUP -->
        <div class="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 sm:p-5 space-y-4">
          <div class="flex items-center justify-between">
            <h3 class="font-black text-sm text-slate-900 uppercase tracking-tight">🔒 Khóa sổ theo tháng</h3>
            <select onchange="adminProActions.setLockViewYear(this.value)" class="h-8 px-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold">
              ${[2025, 2026, 2027].map(y => `<option value="${y}" ${lockYear === y ? 'selected' : ''}>Năm ${y}</option>`).join('')}
            </select>
          </div>

          <div class="grid grid-cols-4 sm:grid-cols-6 gap-2">
            ${Array.from({ length: 12 }, (_, i) => i + 1).map(m => {
              const isLocked = Boolean(lockedMonths[`${lockYear}-${m}`]);
              return `
                <button
                  type="button"
                  onclick="adminProActions.toggleLockMonthAdmin(${m})"
                  class="py-2 px-2 rounded-xl border text-center font-mono font-black text-xs transition ${
                    isLocked ? 'bg-rose-50 border-rose-300 text-rose-700' : 'bg-[#f8fafc] border-slate-200/80 text-slate-700 hover:bg-white'
                  }"
                >
                  ${isLocked ? '🔒' : '🔓'} T${m}
                </button>
              `;
            }).join('')}
          </div>

          <div class="pt-3 border-t border-slate-100 space-y-2">
            <div class="text-[11px] font-bold text-slate-600">💾 Sao lưu &amp; Khôi phục dữ liệu Cloud (.JSON):</div>
            <input id="adm-restore-json-input" type="file" accept=".json" onchange="adminProActions.handleRestoreJsonFile(this)" class="hidden" />
            <div class="flex flex-wrap gap-2">
              <button type="button" onclick="adminProActions.exportFullJsonBackup()" class="px-3.5 py-2 rounded-xl bg-[#38cab3] text-white font-black text-xs">⬇️ Tải file Backup .JSON</button>
              <button type="button" onclick="adminProActions.copyFullJsonToClipboard()" class="px-3.5 py-2 rounded-xl bg-slate-100 text-slate-800 font-bold text-xs">📋 Copy JSON</button>
              <button type="button" onclick="adminProActions.triggerRestoreJsonFile()" class="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-extrabold text-xs">⬆️ Khôi phục từ .JSON</button>
            </div>
          </div>
        </div>
      </div>

      <!-- 3. THÙNG RÁC SHOW ĐÃ XÓA -->
      <div class="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 sm:p-5 space-y-3">
        <h3 class="font-black text-sm text-slate-900 uppercase tracking-tight">🗑️ Thùng rác Show đã xóa (${trash.length})</h3>
        ${trash.length === 0 ? `
          <div class="text-xs text-slate-400 py-4 text-center bg-[#f8fafc] rounded-xl border border-dashed border-slate-200">Thùng rác trống</div>
        ` : `
          <div class="divide-y divide-slate-100">
            ${trash.map(sh => `
              <div class="py-2.5 flex items-center justify-between gap-3">
                <div>
                  <div class="font-extrabold text-xs text-slate-900">${escapeHtml(sh.location)} <span class="font-mono text-slate-500">(${formatDayMonth(sh.startDate)})</span></div>
                  <div class="text-[10.5px] text-slate-500">Chủ show: ${escapeHtml(getMember(sh.ownerId).name)}</div>
                </div>
                <button type="button" onclick="adminProActions.restoreDeletedShow('${escapeHtml(sh.id)}')" class="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white font-bold text-xs transition">
                  ♻️ Khôi phục
                </button>
              </div>
            `).join('')}
          </div>
        `}
      </div>
    </div>
  `;
}

function renderInspectShowModalHtml() {
  const id = state.adminInspectShowId;
  if (!id) return '';
  const sh = (state.shows || []).find(s => s && s.id === id);
  if (!sh) return '';

  const owner = getMember(sh.ownerId);
  const crewList = (sh.memberIds || []).map(mid => {
    const m = getMember(mid);
    const roles = Array.isArray(sh.roles?.[mid]) ? sh.roles[mid].join(', ') : '';
    return roles ? `${m.name} (${roles})` : m.name;
  });

  return `
    <div onclick="adminProActions.closeInspectShow()" class="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div onclick="event.stopPropagation()" class="bg-white w-full max-w-lg rounded-3xl p-5 space-y-4 shadow-2xl text-xs">
        <div class="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <span class="px-2 py-0.5 rounded-full bg-[#38cab3]/15 text-[#0f766e] font-mono font-black text-[10px]">SHOW #${sh.stt || '-'}</span>
            <h3 class="font-black text-base text-slate-900 mt-1">${escapeHtml(sh.location)}</h3>
            ${sh.partner ? `<p class="text-slate-500 text-xs">Khách hàng: <b>${escapeHtml(sh.partner)}</b></p>` : ''}
          </div>
          <button type="button" onclick="adminProActions.closeInspectShow()" class="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 font-bold text-slate-600">✕</button>
        </div>

        <div class="grid grid-cols-2 gap-2.5 bg-[#f8fafc] p-3.5 rounded-2xl border border-slate-200/80">
          <div>
            <span class="text-[10px] font-bold text-slate-400 uppercase block">Thời gian</span>
            <span class="font-mono font-black text-slate-900">${formatDayMonth(sh.startDate)}${sh.endDate && sh.endDate !== sh.startDate ? ` → ${formatDayMonth(sh.endDate)}` : ''}</span>
          </div>
          <div>
            <span class="text-[10px] font-bold text-slate-400 uppercase block">Chủ show</span>
            <span class="font-black text-slate-900">${escapeHtml(owner.name)}</span>
          </div>
          <div class="col-span-2">
            <span class="text-[10px] font-bold text-slate-400 uppercase block">Ê-kíp tham gia</span>
            <span class="font-semibold text-slate-800">${escapeHtml(crewList.join(' • ') || 'Chưa phân công')}</span>
          </div>
        </div>

        <div class="flex items-center justify-between gap-2 pt-1">
          <button type="button" onclick="adminProActions.deleteShowFromAdmin('${escapeHtml(sh.id)}')" class="px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white font-black text-xs transition">
            🗑️ Xóa show này
          </button>
          <button type="button" onclick="adminProActions.closeInspectShow()" class="px-5 py-2.5 rounded-xl bg-slate-900 text-white font-black text-xs">
            Đóng
          </button>
        </div>
      </div>
    </div>
  `;
}

export function renderAdminPortalHtml() {
  if (!state.isAdminMode) {
    return renderAdminLoginHtml();
  }

  const activeTab = state.adminTab || 'overview';
  const todayIso = getTodayISO();
  const totalShowsCount = (state.shows || []).length;

  const navItems = [
    { id: 'overview', label: 'Tổng Quan', icon: 'fa-chart-pie' },
    { id: 'members', label: 'Nhân Sự', icon: 'fa-users' },
    { id: 'settings', label: 'Thiết Lập', icon: 'fa-sliders' },
    { id: 'system', label: 'Hệ Thống', icon: 'fa-shield-halved' }
  ];

  let bodyHtml = '';
  if (activeTab === 'members') bodyHtml = renderMembersTabHtml();
  else if (activeTab === 'settings') bodyHtml = renderSettingsTabHtml();
  else if (activeTab === 'system') bodyHtml = renderSystemTabHtml();
  else bodyHtml = renderOverviewTabHtml(todayIso);

  return `
    <div class="flex-1 min-h-0 flex flex-col lg:flex-row bg-[#f4f6fa] text-slate-900 overflow-hidden">
      <!-- NOWA VERTICAL LEFT SIDEBAR (DESKTOP) -->
      <aside class="hidden lg:flex w-60 shrink-0 bg-white border-r border-slate-200/80 flex-col justify-between">
        <div class="p-4 space-y-5">
          <div class="flex items-center gap-2.5 px-2 pt-1">
            <img data-brand-logo="true" src="./assets/logo.png" alt="Action x Say" class="w-9 h-9 rounded-xl object-contain bg-slate-900 p-1 shrink-0" />
            <div class="min-w-0">
              <div class="font-black text-sm text-slate-900 tracking-tight truncate">STUDIO CONTROL</div>
              <div class="text-[10px] font-bold text-[#0d9488] truncate">Action &amp; Say Admin</div>
            </div>
          </div>

          <div class="space-y-1">
            <div class="px-2.5 pb-1 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Menu Quản Trị</div>
            ${navItems.map(item => {
              const isAct = activeTab === item.id;
              return `
                <button
                  type="button"
                  onclick="adminProActions.setAdminTab('${item.id}')"
                  class="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs transition ${
                    isAct
                      ? 'bg-[#38cab3]/15 text-[#0f766e] font-black shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-semibold'
                  }"
                >
                  <i class="fa-solid ${item.icon} w-4 text-center ${isAct ? 'text-[#38cab3]' : 'text-slate-400'}"></i>
                  <span>${item.label}</span>
                </button>
              `;
            }).join('')}
          </div>
        </div>

        <div class="p-4 border-t border-slate-100 space-y-2">
          <button type="button" onclick="adminProActions.exportFullJsonBackup()" class="w-full py-2 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 transition">
            <i class="fa-solid fa-download"></i>
            <span>Backup JSON</span>
          </button>
          <button type="button" onclick="appActions.exitBackendPortal()" class="w-full py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition">
            <span>← Quay lại Lịch Show</span>
          </button>
        </div>
      </aside>

      <!-- MAIN RIGHT SHELL -->
      <div class="flex-1 min-w-0 min-h-0 flex flex-col">
        <!-- NOWA TOP HEADER BAR -->
        <header class="bg-white border-b border-slate-200/80 px-3.5 sm:px-6 py-2.5 shrink-0 flex items-center justify-between gap-3">
          <div class="flex items-center gap-2.5 min-w-0">
            <img data-brand-logo="true" src="./assets/logo.png" alt="Logo" class="lg:hidden w-8 h-8 rounded-xl object-contain bg-slate-900 p-1 shrink-0" />
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <h1 class="font-black text-sm sm:text-base text-slate-900 tracking-tight truncate">STUDIO CONTROL</h1>
                <span class="hidden sm:inline-flex px-2 py-0.5 rounded-full bg-[#38cab3]/15 text-[#0f766e] font-mono font-bold text-[10px]">
                  ${totalShowsCount} Shows
                </span>
              </div>
              <p class="text-[10.5px] text-slate-400 hidden sm:block">Action Media x Say Studios • Hệ thống điều hành trung tâm</p>
            </div>
          </div>

          <div class="flex items-center gap-2 shrink-0">
            <button type="button" onclick="adminProActions.exportFullJsonBackup()" class="lg:hidden px-2.5 py-1.5 rounded-full bg-amber-400 text-slate-950 font-black text-[10.5px]">
              Backup
            </button>
            <button type="button" onclick="appActions.logoutAdminToNormalUser()" class="px-3 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200/80 font-bold text-[11px] transition">
              Đăng xuất Admin
            </button>
            <button type="button" onclick="appActions.exitBackendPortal()" class="px-3.5 py-1.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white font-black text-[11px] transition">
              ← Về App
            </button>
          </div>
        </header>

        <!-- MOBILE HORIZONTAL NAV PILLS -->
        <div class="lg:hidden bg-white border-b border-slate-200/80 px-3 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          ${navItems.map(item => {
            const isAct = activeTab === item.id;
            return `
              <button
                type="button"
                onclick="adminProActions.setAdminTab('${item.id}')"
                class="px-3.5 py-1.5 rounded-full text-xs whitespace-nowrap flex items-center gap-1.5 transition ${
                  isAct ? 'bg-[#38cab3] text-white font-black shadow-2xs' : 'bg-slate-100 text-slate-600 font-bold'
                }"
              >
                <i class="fa-solid ${item.icon} text-[11px]"></i>
                <span>${item.label}</span>
              </button>
            `;
          }).join('')}
        </div>

        <!-- SCROLLABLE CONTENT AREA -->
        <main class="flex-1 min-h-0 overflow-y-auto custom-scroll p-3.5 sm:p-6">
          <div class="max-w-7xl mx-auto">
            ${bodyHtml}
          </div>
        </main>
      </div>

      ${renderInspectShowModalHtml()}
    </div>
  `;
}

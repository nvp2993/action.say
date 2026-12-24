// ... existing code ...
function renderZaloTomorrowModalHtml() {
  if (!state.zaloTomorrowModal) return '';
  const tomorrowIso = getTomorrowISO();
  const activeShows = getTomorrowShowsList();

  return `
    <div
      onclick="appActions.closeZaloTomorrowModal()"
      style="font-family: var(--app-font);"
      class="as-backdrop-anim as-modal-backdrop-wrap fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4 tabular-nums"
    >
      <div
        onclick="event.stopPropagation()"
        style="background-color: var(--bg-elevated); color: var(--text-primary); box-shadow: 0 28px 70px -24px rgba(0, 0, 0, 0.55);"
        class="as-sheet-slide-up ios-sheet w-full max-w-md rounded-t-[26px] sm:rounded-[22px] flex flex-col max-h-[86dvh] overflow-hidden text-[12px]"
      >
        <div style="background-color: var(--bg-subtle); border-color: var(--border-subtle);" class="as-modal-header-bar flex items-center justify-between gap-2.5 px-5 py-3.5 border-b shrink-0">
          <div class="flex items-center gap-2.5 min-w-0">
// ... existing code ...
        <div style="padding-bottom: max(12px, env(safe-area-inset-bottom)); background-color: var(--bg-subtle); border-color: var(--border-subtle);" class="as-modal-footer-bar px-4 sm:px-5 pt-3 border-t shrink-0 flex items-center gap-2">
          <button
            type="button"
            onclick="appActions.copyZaloTomorrowText()"
            style="background: var(--accent-grad);"
            class="flex-1 h-10 rounded-[12px] border-0 text-white font-extrabold text-[12px] inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
          >Copy gửi Zalo</button>
          <button
            type="button"
            onclick="appActions.closeZaloTomorrowModal()"
            style="background-color: var(--bg-surface); color: var(--text-primary);"
            class="h-10 px-4 rounded-[12px] border-0 font-bold text-[12px] cursor-pointer transition shrink-0"
          >Đóng</button>
        </div>
      </div>
    </div>
  `;
}
// ... existing code ...
  setTab(tab) {
    state.moreDrawerOpen = false;
    window.asResetNavVisibility?.();
    document.body.classList.remove('as-ctp-nav-hidden', 'as-nav-hidden-landscape');
    const order = ['home', 'shows', 'matrix', 'free_finder', 'ctp', 'owner_stats'];
// ... existing code ...
  openAddModal(date = null, memId = null) {
    if (state.readonlyMaintenanceMode && !state.isAdminMode) return showToast('🛡️ Hệ thống đang khóa bảo trì!', 'error');
    const d = date || getTodayISO();
    state.formModal = {
      mode: 'add', showId: null, location: '', partner: '', hidePartner: false,
      dateMode: 'single', startDate: d, endDate: d, activeDates: [d], splitPickerCursor: d,
      _prevStartDate: d,
      memberIds: [memId || state.currentUserId], roles: {}, memberDates: {}, memberDateOpen: {}, externalCrew: [],
      ownerId: state.currentUserId, creatorId: state.currentUserId, error: '',
      step: 1, saving: false, successSummary: null, _animateIn: true
    };
    renderApp();
  },
  openEditModal(id) {
    const sh = state.shows.find(s => s.id === id);
    if (!sh || !canEditShow(sh)) return showToast('Không có quyền sửa show này!', 'error');
    state.detailShowId = null;
    const existingDates = getShowActiveDates(sh);
    const isSplit = !isContiguousIsoList(existingDates);
    const initDateMode = isSplit ? 'split' : (existingDates.length <= 1 ? 'single' : 'range');
    const initStart = existingDates[0] || sh.startDate;
    state.formModal = {
      mode: 'edit', showId: sh.id, stt: sh.stt, location: sh.location,
      partner: sh.partner || '', hidePartner: !!sh.hidePartner,
      dateMode: initDateMode,
      startDate: initStart,
      endDate: existingDates[existingDates.length - 1] || sh.endDate,
      activeDates: existingDates,
      splitPickerCursor: existingDates[existingDates.length - 1] || sh.startDate,
      _prevStartDate: initStart,
      memberIds: [...(sh.memberIds || [])],
      roles: JSON.parse(JSON.stringify(sh.roles || {})),
      // Giữ nguyên lịch ngày lẻ của từng nhân sự khi chỉnh sửa show nhiều ngày
      memberDates: JSON.parse(JSON.stringify(sh.memberDates || {})),
      memberDateOpen: {},
      externalCrew: (sh.externalCrew || []).map((p, i) => ({
        name: p?.name || `NS ${i + 1}`,
        roles: Array.isArray(p?.roles) ? [...p.roles] : []
      })),
      ownerId: sh.ownerId, creatorId: sh.creatorId || sh.ownerId, error: '',
      step: 1, saving: false, successSummary: null, _animateIn: true
    };
    renderApp();
  },
// ... existing code ...
  toggleFormMember(mid) {
    const f = state.formModal; if (!f || f.saving) return;
    const i = f.memberIds.indexOf(mid);
    if (i >= 0) {
      f.memberIds.splice(i, 1);
      if (f.memberDateOpen && mid in f.memberDateOpen) delete f.memberDateOpen[mid];
    } else {
      f.memberIds.push(mid);
    }
    renderApp();
  },
// ... existing code ...
  openCrewPassModal() {
    state.crewPassModal = true;
    state.isEditingCrewProfile = false;
    state.crewProfileDirectEdit = false;
    state.vipCardFlipped = false;
    renderApp();
  },
  openEditCrewProfileModal() {
    state.crewPassModal = true;
    state.isEditingCrewProfile = true;
    // Ghi nhận mở thẳng từ menu Sửa thông tin để bấm Hủy/✕/Lưu đóng luôn modal
    state.crewProfileDirectEdit = true;
    state.vipCardFlipped = false;
    renderApp();
  },
  openLeaderboardModal() {
    state.crewPassModal = true;
    state.isEditingCrewProfile = false;
    state.crewProfileDirectEdit = false;
    state.vipCardFlipped = true;
    state.vipLeaderboardPeriod = 'month';
    renderApp();
  },
  closeCrewPassModal() {
    state.crewPassModal = false;
    state.isEditingCrewProfile = false;
    state.crewProfileDirectEdit = false;
    renderApp();
  },
  toggleEditCrewProfile(v) {
    if (!v && state.crewProfileDirectEdit) {
      state.crewPassModal = false;
      state.isEditingCrewProfile = false;
      state.crewProfileDirectEdit = false;
    } else {
      state.isEditingCrewProfile = v;
    }
    renderApp();
  },
  toggleVipInfoHidden() { state.vipInfoHidden = !state.vipInfoHidden; localStorage.setItem('as_vip_info_hidden', state.vipInfoHidden ? '1' : '0'); renderApp(); },
  async saveMyMemberProfile() {
    const fullName = document.getElementById('prof-fullname')?.value.trim() || '';
    await saveMyProfileToCloud(state.currentUserId, {
      ...state.memberProfiles[state.currentUserId],
      fullName,
      cccd: document.getElementById('prof-cccd')?.value.trim() || '',
      dob: document.getElementById('prof-dob')?.value.trim() || '',
      phone: document.getElementById('prof-phone')?.value.trim() || '',
      title: document.getElementById('prof-title')?.value.trim() || '',
      bankBin: document.getElementById('prof-bank-bin')?.value || '970436',
      bankAcc: (document.getElementById('prof-bank-acc')?.value || '').replace(/\s+/g, '')
    });
    if (fullName) {
      state.officialLegalNames = { ...(state.officialLegalNames || {}), [state.currentUserId]: fullName.toUpperCase() };
      await saveOfficialLegalName(state.currentUserId, fullName.toUpperCase());
    }
    if (state.crewProfileDirectEdit) {
      state.crewPassModal = false;
      state.isEditingCrewProfile = false;
      state.crewProfileDirectEdit = false;
    } else {
      state.isEditingCrewProfile = false;
    }
    renderApp();
    showToast('✅ Đã lưu Hồ sơ & VietQR lên Cloud!');
  },
// ... existing code ...
  submitAddCustomShow() {
    const location = (document.getElementById('ctp-ext-loc')?.value || '').trim();
    const partner = (document.getElementById('ctp-ext-partner')?.value || '').trim();
    const startDate = document.getElementById('ctp-ext-start')?.value || `${state.selectedYear}-${String(state.ctpMonth).padStart(2, '0')}-01`;
    const rawEndDate = document.getElementById('ctp-ext-end')?.value || startDate;
    const endDate = rawEndDate < startDate ? startDate : rawEndDate;
    const ownerId = document.getElementById('ctp-ext-owner')?.value || state.currentUserId;
// ... existing code ...
  async submitQuickHold() {
    const hm = state.holdComposerModal;
    if (!hm) return;
    const startDate = document.getElementById('hold-start-date')?.value || getTodayISO();
    const rawEndDate = document.getElementById('hold-end-date')?.value || startDate;
    const endDate = rawEndDate < startDate ? startDate : rawEndDate;
    const ownerId = document.getElementById('hold-owner-id')?.value || state.currentUserId;
// ... existing code ...
function renderBusyModalHtml() {
  const bm = state.busyModal;
  if (!bm) return '';
  const uid = state.currentUserId;
  const startVal = bm.startDate || getTodayISO();
  const endVal = bm.endDate || startVal;
  const calIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-slate-400 shrink-0 pointer-events-none"><rect width="18" height="18" x="3" y="4" rx="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/></svg>`;

  const myBusyList = (state.shows || [])
    .filter(s => s && s.isPersonalBusy && !s.isCancelled && s.ownerId === uid)
    .sort((a, b) => String(a.startDate || '').localeCompare(String(b.startDate || '')));

  return `
    <div onclick="busyActions.closeModal()" style="font-family: var(--app-font);" class="as-backdrop-anim as-modal-backdrop-wrap fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4 tabular-nums">
      <div onclick="event.stopPropagation()" style="background-color: var(--bg-elevated); color: var(--text-primary); box-shadow: 0 28px 70px -24px rgba(0, 0, 0, 0.55);" class="as-sheet-slide-up ios-sheet w-full max-w-md rounded-t-[26px] sm:rounded-[22px] flex flex-col max-h-[88dvh] overflow-hidden text-[12px]">
        <div style="background-color: var(--bg-subtle); border-color: var(--border-subtle);" class="as-modal-header-bar flex items-center justify-between px-5 py-3.5 border-b shrink-0">
          <div class="flex items-center gap-2.5 min-w-0">
            <span style="background: linear-gradient(135deg, #f43f5e 0%, #e11d48 100%);" class="px-2.5 py-1 rounded-full text-white text-[9.5px] font-extrabold uppercase shrink-0">BÁO BẬN</span>
            <div class="min-w-0">
              <h3 class="font-extrabold text-[14.5px] truncate">Lịch bận cá nhân</h3>
              <p style="color: var(--text-secondary);" class="text-[10.5px] truncate">Không hiện DS Show • Không tính CTP &amp; Công nợ</p>
            </div>
          </div>
          <button type="button" onclick="busyActions.closeModal()" style="background-color: var(--bg-surface); color: var(--text-secondary);" class="w-8 h-8 rounded-full border-0 text-xs font-bold inline-flex items-center justify-center cursor-pointer shrink-0">✕</button>
        </div>

        <div style="-webkit-overflow-scrolling: touch;" class="p-4 sm:p-5 space-y-3.5 overflow-y-auto overscroll-contain custom-scroll flex-1 min-h-0">
          <div class="grid grid-cols-2 gap-2.5">
// ... existing code ...
  return `
    <div onclick="handoverActions.closeModal()" style="font-family: var(--app-font);" class="as-backdrop-anim as-modal-backdrop-wrap fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4 tabular-nums">
      <div onclick="event.stopPropagation()" style="background-color: var(--bg-elevated); color: var(--text-primary); box-shadow: 0 28px 70px -24px rgba(0, 0, 0, 0.55);" class="as-sheet-slide-up ios-sheet w-full max-w-md rounded-t-[26px] sm:rounded-[22px] flex flex-col max-h-[90dvh] overflow-hidden text-[12px]">
        <div style="background-color: var(--bg-subtle); border-color: var(--border-subtle);" class="as-modal-header-bar flex items-center justify-between px-5 py-3.5 border-b shrink-0">
          <div class="flex items-center gap-2.5 min-w-0">
            <span style="background: var(--accent-grad);" class="px-2.5 py-1 rounded-full text-[9.5px] font-extrabold text-white uppercase shrink-0">BÀN GIAO</span>
            <div class="min-w-0">
              <h3 class="font-extrabold text-[14.5px] truncate">Bàn giao show</h3>
              <p style="color: var(--text-secondary);" class="text-[10.5px] truncate">Giờ có mặt, địa điểm/Maps, liên hệ, Lead &amp; ekip</p>
            </div>
          </div>
          <button type="button" onclick="handoverActions.closeModal()" style="background-color: var(--bg-surface); color: var(--text-secondary);" class="w-8 h-8 rounded-full border-0 text-xs font-bold inline-flex items-center justify-center cursor-pointer shrink-0">✕</button>
        </div>

        <div style="-webkit-overflow-scrolling: touch;" class="p-4 sm:p-5 space-y-3 overflow-y-auto overscroll-contain custom-scroll flex-1 min-h-0">
          ${activeShows.length === 0 ? `
// ... existing code ...
        <div style="padding-bottom: max(12px, env(safe-area-inset-bottom)); background-color: var(--bg-subtle); border-color: var(--border-subtle);" class="as-modal-footer-bar px-4 sm:px-5 pt-3 border-t grid grid-cols-3 gap-2 shrink-0">
          <button type="button" onclick="handoverActions.copyPhonesOnly()" style="background-color: var(--bg-surface); color: var(--text-primary);" class="h-10 rounded-[12px] border-0 text-[11.5px] font-bold cursor-pointer">Copy SĐT</button>
// ... existing code ...

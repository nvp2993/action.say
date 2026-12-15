import { state } from '../state/store.js';
import { ROLE_OPTIONS } from '../config/constants.js';
import { escapeHtml, getMember, formatDayMonth, buildVietQrUrl, getBankName, formatCompactMoneyPlain, expandContiguousDates, formatShowDatesSmart } from '../utils/helpers.js';
import { getBusyMembersMap, getVisiblePartnerText } from '../services/show.service.js';
import { getCombinedCtpShows, ensureOwnerFinRecord, calculateOwnerShowMetrics } from '../services/finance.service.js';

const M_SVG = {
  warn: `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>`,
  close: `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`,
  bell: `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>`,
  plus: `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>`,
  copy: `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>`,
  camera: `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>`,
  trash: `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>`
};

function renderModalHeaderHtml({ badge = '', title = '', subtitle = '', onClose = '', tone = 'light' }) {
  const accentBar = tone === 'amber'
    ? 'bg-[#f7b731]'
    : tone === 'rose'
    ? 'bg-[#e11d48]'
    : 'bg-[#38cab3]';

  return `
    <div class="flex items-center justify-between gap-2.5 px-4 py-3 bg-[#f4f6f9] border-b border-[#dce2ea] shrink-0">
      <div class="flex items-center gap-2.5 min-w-0">
        <span class="w-[3.5px] h-7 rounded-full ${accentBar} shrink-0"></span>
        <div class="min-w-0">
          <div class="flex items-center gap-1.5 min-w-0">
            ${badge ? `<span class="px-1.5 py-0.5 rounded-[4px] bg-[#22252f] text-white text-[9px] font-bold uppercase tracking-wide shrink-0">${escapeHtml(badge)}</span>` : ''}
            <h3 class="font-bold text-[13px] sm:text-[14px] text-[#181a20] leading-tight truncate">${escapeHtml(title)}</h3>
          </div>
          ${subtitle ? `<p class="text-[10.5px] font-medium text-slate-500 mt-0.5 truncate">${subtitle}</p>` : ''}
        </div>
      </div>
      <button
        type="button"
        onclick="${onClose}"
        aria-label="Đóng"
        style="border-radius: 5px !important;"
        class="w-7 h-7 bg-white hover:bg-slate-100 border border-[#dce2ea] text-[#22252f] inline-flex items-center justify-center shrink-0 cursor-pointer transition"
      >${M_SVG.close}</button>
    </div>
  `;
}

function renderModalShellHtml({
  onBackdropClick = '',
  maxWidthCls = 'max-w-md',
  headerHtml = '',
  bodyHtml = '',
  footerHtml = ''
}) {
  return `
    <div
      ${onBackdropClick ? `onclick="${onBackdropClick}"` : ''}
      style="font-family: 'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, sans-serif;"
      class="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4 tabular-nums"
    >
      <div
        onclick="event.stopPropagation()"
        class="ios-sheet bg-white w-full ${maxWidthCls} rounded-t-[10px] sm:rounded-[6px] border border-[#dce2ea] shadow-2xl flex flex-col max-h-[90dvh] overflow-hidden text-[11.5px] text-[#22252f]"
      >
        ${headerHtml}
        <div style="-webkit-overflow-scrolling: touch;" class="flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scroll p-3.5 sm:p-4 space-y-3 bg-white">
          ${bodyHtml}
        </div>
        ${footerHtml ? `
          <div style="padding-bottom: max(10px, env(safe-area-inset-bottom));" class="px-3.5 sm:px-4 pt-2.5 border-t border-[#eaedf1] bg-[#f8f9fa] shrink-0">
            ${footerHtml}
          </div>
        ` : ''}
      </div>
    </div>
  `;
}

function renderSplitMiniCalendarHtml(f) {
  const cursor = f.splitPickerCursor || f.startDate || new Date().toISOString().slice(0, 10);
  const [y, m] = cursor.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const firstDow = new Date(y, m - 1, 1).getDay();
  const leadingBlanks = firstDow === 0 ? 6 : firstDow - 1;
  const pickedSet = new Set(Array.isArray(f.activeDates) ? f.activeDates : []);
  const sortedDates = Array.from(pickedSet).sort();

  const cells = [];
  for (let i = 0; i < leadingBlanks; i++) cells.push(`<span class="h-7"></span>`);
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const isSelected = pickedSet.has(iso);
    cells.push(`
      <button
        type="button"
        onclick="appActions.toggleSplitDateInForm('${iso}')"
        class="h-7 rounded-[4px] text-[11px] font-semibold transition cursor-pointer flex items-center justify-center ${
          isSelected
            ? 'bg-[#22252f] text-white font-bold ring-1 ring-[#38cab3]'
            : 'bg-white hover:bg-[#f1f4f9] text-[#22252f] border border-[#eaedf1]'
        }"
      >${d}</button>
    `);
  }

  return `
    <div class="p-2.5 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] space-y-2">
      <div class="flex items-center justify-between">
        <button type="button" onclick="appActions.shiftSplitCalendarMonth(-1)" class="w-6 h-6 rounded-[4px] bg-white border border-[#dce2ea] text-xs font-bold text-[#22252f] cursor-pointer">‹</button>
        <span class="text-[11px] font-bold uppercase tracking-wider text-[#22252f]">Tháng ${m} / ${y}</span>
        <button type="button" onclick="appActions.shiftSplitCalendarMonth(1)" class="w-6 h-6 rounded-[4px] bg-white border border-[#dce2ea] text-xs font-bold text-[#22252f] cursor-pointer">›</button>
      </div>
      <div class="grid grid-cols-7 gap-1 text-center text-[9.5px] font-bold text-slate-400">
        <span>T2</span><span>T3</span><span>T4</span><span>T5</span><span>T6</span><span>T7</span><span class="text-rose-500">CN</span>
      </div>
      <div class="grid grid-cols-7 gap-1">${cells.join('')}</div>
      <div class="pt-1.5 border-t border-[#eaedf1] flex flex-wrap items-center gap-1">
        <span class="text-[10px] font-bold text-slate-500 mr-1">Đã chọn (${sortedDates.length} ngày):</span>
        ${sortedDates.map(iso => `
          <button type="button" onclick="appActions.toggleSplitDateInForm('${iso}')" class="h-5 px-1.5 rounded-[4px] bg-[#38cab3]/15 border border-[#38cab3]/40 text-[#0f766e] text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer">
            <span>${escapeHtml(formatDayMonth(iso))}</span><span class="text-[9px] opacity-75">✕</span>
          </button>
        `).join('')}
      </div>
    </div>
  `;
}

export function renderToastHtml() {
  if (!state.toast) return '';
  const isErr = state.toast.type === 'error';
  return `
    <div style="font-family: 'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, sans-serif; top: max(12px, env(safe-area-inset-top));" class="fixed left-1/2 -translate-x-1/2 z-[70] pointer-events-none px-3 w-full max-w-sm flex justify-center">
      <div class="px-3 py-1.5 rounded-[5px] border text-[11px] font-semibold shadow-lg ${
        isErr
          ? 'bg-[#fff5f5] border-[#f34343]/40 text-[#dc2626]'
          : 'bg-[#22252f] border-slate-700 text-white'
      }">
        ${escapeHtml(state.toast.message || '')}
      </div>
    </div>
  `;
}

export function renderPinModalHtml() {
  const pm = state.pinModal || { step: 'select', selectedId: null, pinInput: '', error: '', loading: false };
  const savedAvatars = JSON.parse(localStorage.getItem('as_member_avatars_2026') || '{}');

  if (pm.step === 'pin' && pm.selectedId) {
    const m = getMember(pm.selectedId);
    const prof = state.memberProfiles?.[pm.selectedId] || {};
    const av = prof.avatarUrl || prof.avatar || savedAvatars[pm.selectedId] || '';

    const bodyHtml = `
      <div class="flex flex-col items-center text-center py-2 space-y-2">
        ${av
          ? `<img src="${escapeHtml(av)}" alt="${escapeHtml(m.name)}" class="w-12 h-12 rounded-[6px] object-cover border border-[#eaedf1]" />`
          : `<span style="background:${m.bg || '#334155'};color:${m.text || '#ffffff'}" class="w-12 h-12 rounded-[6px] text-sm font-bold uppercase flex items-center justify-center">${escapeHtml((m.shortLabel || m.name || 'AS').slice(0, 2))}</span>`
        }
        <div class="font-bold text-xs text-[#22252f] uppercase">${escapeHtml(m.name)}</div>
        <input
          type="password"
          inputmode="numeric"
          maxlength="4"
          autocomplete="one-time-code"
          value="${escapeHtml(pm.pinInput || '')}"
          oninput="appActions.handleNativePinInput(this.value)"
          placeholder="••••"
          autofocus
          class="w-36 h-10 text-center tracking-[0.45em] text-base font-bold bg-[#f8f9fa] border border-[#dce2ea] rounded-[5px] text-[#22252f] focus:outline-none focus:border-[#38cab3] focus:bg-white"
        />
        ${pm.error ? `<div class="text-[11px] font-semibold text-[#dc2626]">${escapeHtml(pm.error)}</div>` : ''}
        ${pm.loading ? `<div class="text-[11px] font-semibold text-[#1d8f7d]">Đang xác thực PIN...</div>` : ''}
      </div>
    `;

    const footerHtml = `
      <button type="button" onclick="appActions.backToSelectMemberPin()" class="w-full py-2 rounded-[5px] bg-white hover:bg-slate-100 border border-[#dce2ea] text-[#22252f] font-semibold text-[11px] cursor-pointer transition">
        ← Chọn nhân sự khác
      </button>
    `;

    return renderModalShellHtml({
      maxWidthCls: 'max-w-xs',
      headerHtml: renderModalHeaderHtml({
        badge: 'PIN 4 SỐ',
        title: `Đăng nhập ${m.name}`,
        onClose: 'appActions.backToSelectMemberPin()'
      }),
      bodyHtml,
      footerHtml
    });
  }

  const bodyHtml = `
    <div class="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
      ${(state.members || []).map(m => {
        const prof = state.memberProfiles?.[m.id] || {};
        const av = prof.avatarUrl || prof.avatar || savedAvatars[m.id] || '';
        return `
          <button
            type="button"
            onclick="appActions.chooseMemberForPin('${escapeHtml(m.id)}')"
            class="p-2 rounded-[5px] bg-[#f8f9fa] hover:bg-[#38cab3]/10 border border-[#eaedf1] hover:border-[#38cab3]/40 flex flex-col items-center gap-1 text-center cursor-pointer transition"
          >
            ${av
              ? `<img src="${escapeHtml(av)}" alt="${escapeHtml(m.name)}" class="w-8 h-8 rounded-[5px] object-cover border border-[#eaedf1]" />`
              : `<span style="background:${m.bg || '#334155'};color:${m.text || '#ffffff'}" class="w-8 h-8 rounded-[5px] text-[10px] font-bold uppercase flex items-center justify-center">${escapeHtml((m.shortLabel || m.name || 'AS').slice(0, 2))}</span>`
            }
            <span class="text-[10.5px] font-bold text-[#22252f] truncate w-full">${escapeHtml(m.name)}</span>
          </button>
        `;
      }).join('')}
    </div>
  `;

  return renderModalShellHtml({
    maxWidthCls: 'max-w-md',
    headerHtml: renderModalHeaderHtml({
      badge: 'ACTION & SAY',
      title: 'Chọn nhân sự đăng nhập',
      subtitle: 'Chạm vào tên để nhập mã PIN 4 số',
      onClose: 'appActions.enterBackendPortal()'
    }),
    bodyHtml,
    footerHtml: `
      <div class="flex items-center justify-between text-[10.5px] text-slate-500">
        <span>Ekip ${(state.members || []).length} thành viên</span>
        <button type="button" onclick="appActions.enterBackendPortal()" class="font-bold text-[#22252f] hover:underline cursor-pointer">Cổng Admin →</button>
      </div>
    `
  });
}

function renderSwitchHtml({ checked = false, onclick = '', label = '', activeBg = 'bg-[#e11d48]' }) {
  return `
    <button
      type="button"
      role="switch"
      aria-checked="${checked ? 'true' : 'false'}"
      onclick="${onclick}"
      class="inline-flex items-center gap-1.5 cursor-pointer select-none shrink-0 bg-transparent border-0 p-0"
    >
      ${label ? `<span class="text-[10px] font-semibold ${checked ? 'text-[#181a20]' : 'text-slate-500'}">${escapeHtml(label)}</span>` : ''}
      <span class="relative inline-flex items-center w-7 h-4 rounded-full transition-colors ${checked ? activeBg : 'bg-[#dce2ea]'}">
        <span class="w-3 h-3 rounded-full bg-white shadow-xs transition-transform ${checked ? 'translate-x-3.5' : 'translate-x-0.5'}"></span>
      </span>
    </button>
  `;
}

export function renderFormModalHtml() {
  const f = state.formModal;
  if (!f) return '';
  const isEdit = f.mode === 'edit';
  const isSplit = f.dateMode === 'split';
  const activeDates = isSplit
    ? Array.from(new Set(f.activeDates || [])).sort()
    : expandContiguousDates(f.startDate, f.endDate || f.startDate);
  const busyMap = activeDates.length
    ? getBusyMembersMap(activeDates[0], activeDates[activeDates.length - 1], isEdit ? f.showId : null, activeDates, f.memberDates)
    : {};
  const stripLeadingEmoji = (txt) => String(txt || '').replace(/^[^\p{L}\p{N}]+/u, '').trim();
  const headerSubtitle = formatShowDatesSmart({ startDate: f.startDate, endDate: f.endDate, activeDates });

  const bodyHtml = `
    ${f.error ? `
      <div class="px-2.5 py-1.5 rounded-[5px] bg-[#fff1f2] border border-[#fda4af] text-[#be123c] font-semibold text-[10.5px] flex items-center gap-1.5">
        <span class="shrink-0">${M_SVG.warn}</span>
        <span class="truncate">${escapeHtml(f.error)}</span>
      </div>
    ` : ''}

    <!-- ĐỊA ĐIỂM / TÊN SHOW -->
    <div class="space-y-1">
      <label class="block text-[10px] font-bold uppercase tracking-wide text-slate-500">Địa điểm / Tên Show *</label>
      <input
        type="text"
        value="${escapeHtml(f.location || '')}"
        oninput="appActions.updateFormField('location', this.value)"
        placeholder="VD: Hồ Tràm, Đà Nẵng, Phú Quốc..."
        class="w-full h-8 px-2.5 rounded-[5px] bg-white border border-[#dce2ea] focus:border-[#22252f] text-[11.5px] font-semibold text-[#181a20] focus:outline-none"
      />
    </div>

    <!-- ĐỐI TÁC / KHÁCH HÀNG -->
    <div class="space-y-1">
      <div class="flex items-center justify-between gap-2">
        <label class="block text-[10px] font-bold uppercase tracking-wide text-slate-500">Đối tác / Khách hàng</label>
        <label class="inline-flex items-center gap-1.5 text-[10px] font-semibold text-slate-500 cursor-pointer select-none">
          <input type="checkbox" ${f.hidePartner ? 'checked' : ''} onchange="appActions.updateFormField('hidePartner', this.checked)" class="rounded accent-[#22252f]" />
          <span>Ẩn đối tác</span>
        </label>
      </div>
      <input
        type="text"
        value="${escapeHtml(f.partner || '')}"
        oninput="appActions.updateFormField('partner', this.value)"
        placeholder="Tên công ty hoặc khách hàng..."
        class="w-full h-8 px-2.5 rounded-[5px] bg-white border border-[#dce2ea] focus:border-[#22252f] text-[11.5px] text-[#181a20] focus:outline-none"
      />
    </div>

    <!-- THỜI GIAN + SWITCH KHÔNG LIÊN TỤC -->
    <div class="space-y-1.5 pt-2 border-t border-[#eaedf1]">
      <div class="flex items-center justify-between gap-2">
        <span class="text-[10px] font-bold uppercase tracking-wide text-[#181a20]">Thời gian (${activeDates.length} ngày)</span>
        ${renderSwitchHtml({
          checked: isSplit,
          onclick: `appActions.setFormDateMode('${isSplit ? 'range' : 'split'}')`,
          label: 'Lịch Không liên tục',
          activeBg: 'bg-[#38cab3]'
        })}
      </div>

      ${isSplit ? renderSplitMiniCalendarHtml(f) : `
        <div class="grid grid-cols-2 gap-1.5">
          <div class="flex items-stretch h-8 rounded-[5px] border border-[#dce2ea] focus-within:border-[#22252f] bg-white overflow-hidden min-w-0">
            <span class="px-2 bg-[#f1f4f9] border-r border-[#dce2ea] text-[9.5px] font-bold uppercase text-slate-500 flex items-center shrink-0">Từ</span>
            <input
              type="date"
              value="${escapeHtml(f.startDate || '')}"
              onchange="appActions.updateFormField('startDate', this.value)"
              class="flex-1 min-w-0 px-1.5 bg-white text-[11px] font-semibold text-[#181a20] focus:outline-none"
            />
          </div>
          <div class="flex items-stretch h-8 rounded-[5px] border border-[#dce2ea] focus-within:border-[#22252f] bg-white overflow-hidden min-w-0">
            <span class="px-2 bg-[#f1f4f9] border-r border-[#dce2ea] text-[9.5px] font-bold uppercase text-slate-500 flex items-center shrink-0">Đến</span>
            <input
              type="date"
              min="${escapeHtml(f.startDate || '')}"
              value="${escapeHtml(f.endDate || f.startDate || '')}"
              onchange="appActions.updateFormField('endDate', this.value)"
              class="flex-1 min-w-0 px-1.5 bg-white text-[11px] font-semibold text-[#181a20] focus:outline-none"
            />
          </div>
        </div>
      `}
    </div>

    <!-- CHỦ SHOW -->
    <div class="space-y-1">
      <label class="block text-[10px] font-bold uppercase tracking-wide text-slate-500">Chủ show</label>
      <select onchange="appActions.updateFormField('ownerId', this.value)" class="w-full h-8 px-2.5 rounded-[5px] bg-white border border-[#dce2ea] focus:border-[#22252f] text-[11px] font-semibold text-[#181a20] focus:outline-none">
        ${(state.members || []).map(m => `<option value="${escapeHtml(m.id)}" ${f.ownerId === m.id ? 'selected' : ''}>${escapeHtml(m.name)}</option>`).join('')}
      </select>
    </div>

    <!-- NHÂN SỰ & VAI TRÒ -->
    <div class="p-2 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] space-y-2">
      <div class="flex items-center justify-between gap-2">
        <span class="text-[10px] font-bold uppercase tracking-wide text-[#181a20]">Nhân sự &amp; Vai trò (${(f.memberIds || []).length})</span>
        <div class="flex items-center gap-1">
          <button type="button" onclick="appActions.selectOnlyMeInForm()" class="h-5 px-2 rounded-[4px] bg-white hover:bg-slate-100 border border-[#dce2ea] text-[9.5px] font-semibold text-[#22252f] cursor-pointer">Chỉ mình tôi</button>
          <button type="button" onclick="appActions.selectAllMembersInForm()" class="h-5 px-2 rounded-[4px] bg-white hover:bg-slate-100 border border-[#dce2ea] text-[9.5px] font-semibold text-[#22252f] cursor-pointer">Cả ekip</button>
        </div>
      </div>

      <!-- PILL TÊN NHÂN SỰ THU NHỎ TỐI ĐA -->
      <div class="flex flex-wrap gap-1">
        ${(state.members || []).map(m => {
          const picked = (f.memberIds || []).includes(m.id);
          const bg = m.bg || '#22252f';
          const text = m.text || '#ffffff';
          return `
            <button
              type="button"
              onclick="appActions.toggleFormMember('${escapeHtml(m.id)}')"
              style="${picked ? `background:${bg};color:${text};border-color:${bg};` : `border-left: 2.5px solid ${bg};`}"
              class="h-[24px] px-2 rounded-[4px] text-[9.5px] font-bold uppercase border transition cursor-pointer inline-flex items-center ${picked ? 'shadow-2xs' : 'bg-white text-[#22252f] border-[#dce2ea] hover:bg-slate-50'}"
            >${escapeHtml(m.name)}</button>
          `;
        }).join('')}
      </div>

      <!-- CHI TIẾT TỪNG NGƯỜI (SIÊU GỌN 2-3 TẦNG) -->
      ${(f.memberIds || []).length > 0 ? `
        <div class="space-y-1.5 pt-1.5 border-t border-[#eaedf1]">
          ${(f.memberIds || []).map(mid => {
            const m = getMember(mid);
            const curRoles = Array.isArray(f.roles?.[mid]) ? f.roles[mid] : [];
            const busyShows = busyMap[mid] || [];
            const memDates = Array.isArray(f.memberDates?.[mid]) && f.memberDates[mid].length > 0
              ? f.memberDates[mid].filter(d => activeDates.includes(d))
              : activeDates;
            const isPartialDays = activeDates.length > 1 && memDates.length < activeDates.length;
            const isDateOpen = activeDates.length > 1 && (f.memberDateOpen?.[mid] !== undefined ? Boolean(f.memberDateOpen[mid]) : isPartialDays);

            return `
              <div class="p-2 rounded-[5px] bg-white border ${busyShows.length > 0 ? 'border-[#fda4af]' : 'border-[#dce2ea]'} space-y-1.5">
                <!-- TẦNG 1: TÊN + CẢNH BÁO TRÙNG (1 DÒNG) | SWITCH ĐỔI NGÀY -->
                <div class="flex items-center justify-between gap-1.5 min-w-0">
                  <div class="flex items-center gap-1.5 min-w-0 flex-1">
                    <span style="background:${m.bg || '#334155'};color:${m.text || '#ffffff'};" class="h-[20px] px-1.5 rounded-[4px] text-[9.5px] font-bold uppercase inline-flex items-center shrink-0">${escapeHtml(m.name)}</span>
                    ${isPartialDays ? `<span class="px-1.5 py-0.5 rounded-[4px] bg-[#38cab3]/15 text-[#0f766e] text-[9px] font-bold shrink-0">${memDates.length}/${activeDates.length}d</span>` : ''}
                    ${busyShows.length > 0 ? `
                      <span title="Trùng lịch: ${escapeHtml(busyShows.join(', '))}" class="h-[20px] px-1.5 rounded-[4px] bg-[#fff1f2] border border-[#fda4af] text-[#be123c] text-[9.5px] font-semibold inline-flex items-center gap-1 min-w-0 max-w-full">
                        <span class="shrink-0">${M_SVG.warn}</span>
                        <span class="truncate">Trùng lịch: <b>${escapeHtml(busyShows.join(', '))}</b></span>
                      </span>
                    ` : (isPartialDays && !isDateOpen ? `<span class="text-[9.5px] font-semibold text-slate-500 truncate">${escapeHtml(formatShowDatesSmart({ activeDates: memDates }))}</span>` : '')}
                  </div>
                  ${activeDates.length > 1 ? renderSwitchHtml({
                    checked: isDateOpen,
                    onclick: `appActions.toggleMemberDateSwitch('${escapeHtml(mid)}', ${!isDateOpen})`,
                    label: 'Đổi ngày',
                    activeBg: 'bg-[#22252f]'
                  }) : ''}
                </div>

                <!-- TẦNG 2: HÀNG VAI TRÒ MẢNH -->
                <div class="flex items-center gap-1 flex-wrap">
                  ${(ROLE_OPTIONS || []).map(r => {
                    const roleId = typeof r === 'string' ? r : r.id;
                    const roleLabel = stripLeadingEmoji(typeof r === 'string' ? r : r.label);
                    const active = curRoles.includes(roleId);
                    return `<button type="button" onclick="appActions.toggleMemberRole('${escapeHtml(mid)}', '${escapeHtml(roleId)}')" class="h-[22px] px-1.5 rounded-[4px] text-[9.5px] font-semibold border cursor-pointer transition ${active ? 'bg-[#38cab3] text-[#181a20] border-[#38cab3] font-bold' : 'bg-[#f8f9fa] text-slate-600 border-[#dce2ea] hover:bg-slate-100'}">${escapeHtml(roleLabel)}</button>`;
                  }).join('')}
                </div>

                <!-- TẦNG 3: DÃY NGÀY ĐI (CHỈ HIỆN KHI BẬT SWITCH) -->
                ${isDateOpen ? `
                  <div class="pt-1.5 border-t border-dashed border-[#eaedf1] flex flex-wrap items-center gap-1">
                    <span class="text-[9.5px] font-bold uppercase text-slate-400 mr-0.5">NGÀY ĐI:</span>
                    ${activeDates.map(iso => {
                      const on = memDates.includes(iso);
                      return `<button type="button" onclick="appActions.toggleMemberDateInForm('${escapeHtml(mid)}', '${iso}')" class="h-[20px] px-1.5 rounded-[4px] text-[9.5px] font-bold border cursor-pointer transition ${on ? 'bg-[#22252f] text-white border-[#22252f]' : 'bg-[#f8f9fa] text-slate-400 border-[#eaedf1] line-through'}">${escapeHtml(formatDayMonth(iso))}</button>`;
                    }).join('')}
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}
        </div>
      ` : ''}
    </div>

    <!-- NHÂN SỰ NGOÀI / CTV -->
    <div class="p-2 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] space-y-1.5">
      <div class="flex items-center justify-between">
        <span class="text-[10px] font-bold uppercase tracking-wide text-[#181a20]">Nhân sự ngoài / CTV</span>
        <button type="button" onclick="appActions.addExternalCrewDraft()" class="h-5 px-2 rounded-[4px] bg-white hover:bg-slate-100 border border-[#dce2ea] text-[9.5px] font-semibold text-[#22252f] inline-flex items-center gap-1 cursor-pointer">${M_SVG.plus}<span>Thêm CTV</span></button>
      </div>
      ${(f.externalCrew || []).map((ext, idx) => {
        const extRoles = Array.isArray(ext?.roles) ? ext.roles : [];
        return `
          <div class="p-2 rounded-[5px] bg-white border border-[#dce2ea] space-y-1.5">
            <div class="flex items-center gap-1.5">
              <input type="text" value="${escapeHtml(ext?.name || '')}" oninput="appActions.updateExternalCrewName(${idx}, this.value)" placeholder="Tên CTV / freelancer..." class="flex-1 min-w-0 h-7 px-2 rounded-[4px] bg-[#f8f9fa] border border-[#dce2ea] text-[11px] font-semibold focus:outline-none focus:border-[#22252f]" />
              <button type="button" onclick="appActions.removeExternalCrewDraft(${idx})" class="h-7 px-2 rounded-[4px] bg-[#fff1f2] text-[#be123c] text-[10.5px] font-bold cursor-pointer">✕</button>
            </div>
            <div class="flex flex-wrap gap-1">
              ${(ROLE_OPTIONS || []).map(r => {
                const roleId = typeof r === 'string' ? r : r.id;
                const roleLabel = stripLeadingEmoji(typeof r === 'string' ? r : r.label);
                const active = extRoles.includes(roleId);
                return `<button type="button" onclick="appActions.toggleExternalCrewRole(${idx}, '${escapeHtml(roleId)}')" class="h-[22px] px-1.5 rounded-[4px] text-[9.5px] font-semibold border cursor-pointer transition ${active ? 'bg-[#38cab3] text-[#181a20] border-[#38cab3] font-bold' : 'bg-[#f8f9fa] text-slate-600 border-[#dce2ea]'}">${escapeHtml(roleLabel)}</button>`;
              }).join('')}
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;

  const footerHtml = `
    <div class="flex items-center gap-2">
      <button type="button" onclick="appActions.closeFormModal()" class="px-3.5 py-2 rounded-[5px] bg-white hover:bg-slate-100 border border-[#dce2ea] text-[#22252f] font-semibold text-[11px] cursor-pointer transition">Hủy</button>
      <button type="button" onclick="appActions.saveShowForm()" class="flex-1 py-2 rounded-[5px] ${isEdit ? 'bg-[#38cab3] hover:bg-[#2eb8a2] text-[#181a20]' : 'bg-[#e11d48] hover:bg-[#be123c] text-white'} font-bold text-[11.5px] cursor-pointer transition">
        ${isEdit ? 'Lưu thay đổi' : '⚡ Nổ Show Ngay'}
      </button>
    </div>
  `;

  return renderModalShellHtml({
    maxWidthCls: 'max-w-lg',
    headerHtml: renderModalHeaderHtml({
      title: isEdit ? `Sửa show: ${f.location || ''}` : 'Tạo show mới',
      subtitle: `${escapeHtml(headerSubtitle)} (${activeDates.length} ngày)`,
      onClose: 'appActions.closeFormModal()',
      tone: isEdit ? 'light' : 'rose'
    }),
    bodyHtml,
    footerHtml
  });
}

export function renderCrewPassModalHtml() {
  if (!state.crewPassModal) return '';
  const uid = state.currentUserId;
  const m = getMember(uid);
  const prof = state.memberProfiles?.[uid] || {};
  const savedAvatars = JSON.parse(localStorage.getItem('as_member_avatars_2026') || '{}');
  const avatarSrc = prof.avatarUrl || prof.avatar || savedAvatars[uid] || '';
  const hidden = Boolean(state.vipInfoHidden);
  const fullName = (state.officialLegalNames?.[uid] || prof.fullName || m.name || '').toUpperCase();
  const maskVal = (val) => (hidden ? '••••••••' : (val || '-'));

  const bodyHtml = state.isEditingCrewProfile ? `
    <div class="space-y-2">
      <div class="space-y-1">
        <label class="block text-[10px] font-bold uppercase text-slate-500">Họ và tên (in trên bill / CCCD)</label>
        <input id="prof-fullname" type="text" value="${escapeHtml(prof.fullName || fullName)}" class="w-full h-8 px-2.5 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] text-[11px] font-semibold" />
      </div>
      <div class="grid grid-cols-2 gap-2">
        <div class="space-y-1">
          <label class="block text-[10px] font-bold uppercase text-slate-500">Số CCCD</label>
          <input id="prof-cccd" type="text" value="${escapeHtml(prof.cccd || '')}" class="w-full h-8 px-2.5 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] text-[11px]" />
        </div>
        <div class="space-y-1">
          <label class="block text-[10px] font-bold uppercase text-slate-500">Ngày sinh</label>
          <input id="prof-dob" type="text" value="${escapeHtml(prof.dob || '')}" placeholder="DD/MM/YYYY" class="w-full h-8 px-2.5 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] text-[11px]" />
        </div>
      </div>
      <div class="grid grid-cols-2 gap-2">
        <div class="space-y-1">
          <label class="block text-[10px] font-bold uppercase text-slate-500">Số điện thoại</label>
          <input id="prof-phone" type="text" value="${escapeHtml(prof.phone || '')}" class="w-full h-8 px-2.5 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] text-[11px]" />
        </div>
        <div class="space-y-1">
          <label class="block text-[10px] font-bold uppercase text-slate-500">Vị trí / Chức danh</label>
          <input id="prof-title" type="text" value="${escapeHtml(prof.title || '')}" class="w-full h-8 px-2.5 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] text-[11px]" />
        </div>
      </div>
      <div class="grid grid-cols-2 gap-2">
        <div class="space-y-1">
          <label class="block text-[10px] font-bold uppercase text-slate-500">Ngân hàng (BIN)</label>
          <select id="prof-bank-bin" class="w-full h-8 px-2 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] text-[11px] font-semibold">
            ${[['970436','Vietcombank'],['970415','VietinBank'],['970418','BIDV'],['970407','Techcombank'],['970422','MB Bank'],['970416','ACB'],['970432','VPBank'],['970423','TPBank'],['970403','Sacombank'],['970441','VIB']].map(([bin, bName]) => `<option value="${bin}" ${(prof.bankBin || '970436') === bin ? 'selected' : ''}>${bName}</option>`).join('')}
          </select>
        </div>
        <div class="space-y-1">
          <label class="block text-[10px] font-bold uppercase text-slate-500">Số tài khoản</label>
          <input id="prof-bank-acc" type="text" value="${escapeHtml(prof.bankAcc || '')}" class="w-full h-8 px-2.5 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] text-[11px] font-semibold" />
        </div>
      </div>
    </div>
  ` : `
    <div class="flex items-center justify-between gap-2.5 p-2.5 rounded-[5px] bg-[#f8f9fa] border border-[#eaedf1]">
      <div class="flex items-center gap-2.5 min-w-0">
        <div class="relative shrink-0">
          ${avatarSrc
            ? `<img src="${escapeHtml(avatarSrc)}" alt="${escapeHtml(m.name)}" class="w-11 h-11 rounded-[5px] object-cover border border-[#eaedf1]" />`
            : `<span style="background:${m.bg || '#334155'};color:${m.text || '#ffffff'}" class="w-11 h-11 rounded-[5px] text-xs font-bold uppercase flex items-center justify-center">${escapeHtml((m.shortLabel || m.name || 'AS').slice(0, 2))}</span>`
          }
          <button type="button" onclick="appActions.triggerVipAvatarUpload()" title="Đổi ảnh" class="w-5 h-5 rounded-[4px] bg-[#22252f] text-white flex items-center justify-center absolute -bottom-1 -right-1 cursor-pointer">${M_SVG.camera}</button>
          <input id="vip-avatar-file-input" type="file" accept="image/*" onchange="appActions.handleVipAvatarUpload(this)" class="hidden" />
        </div>
        <div class="min-w-0">
          <div class="font-bold text-xs text-[#22252f] truncate">${escapeHtml(fullName)}</div>
          <div class="text-[10.5px] text-slate-500 truncate">${escapeHtml(prof.title || m.name)}</div>
        </div>
      </div>
      <div class="flex items-center gap-1 shrink-0">
        <button type="button" onclick="appActions.toggleVipInfoHidden()" class="h-6 px-2 rounded-[5px] bg-white border border-[#dce2ea] text-[10px] font-semibold cursor-pointer">${hidden ? 'Hiện' : 'Ẩn'}</button>
        <button type="button" onclick="appActions.toggleEditCrewProfile(true)" class="h-6 px-2 rounded-[5px] bg-white border border-[#dce2ea] text-[10px] font-bold cursor-pointer">Sửa</button>
      </div>
    </div>

    <div class="p-2.5 rounded-[5px] bg-white border border-[#eaedf1] space-y-1 text-[11px]">
      <div class="flex justify-between"><span class="text-slate-400">CCCD:</span><span class="font-semibold">${escapeHtml(maskVal(prof.cccd))}</span></div>
      <div class="flex justify-between"><span class="text-slate-400">Ngày sinh:</span><span class="font-semibold">${escapeHtml(maskVal(prof.dob))}</span></div>
      <div class="flex justify-between"><span class="text-slate-400">SĐT:</span><span class="font-semibold">${escapeHtml(maskVal(prof.phone))}</span></div>
      <div class="flex justify-between"><span class="text-slate-400">Ngân hàng:</span><span class="font-semibold">${escapeHtml(getBankName(prof.bankBin))}</span></div>
      <div class="flex justify-between"><span class="text-slate-400">Số TK:</span><span class="font-bold text-[#1d8f7d]">${escapeHtml(maskVal(prof.bankAcc))}</span></div>
    </div>

    ${(!hidden && prof.bankAcc) ? `
      <div class="flex justify-center pt-1">
        <img src="${buildVietQrUrl(prof.bankBin, prof.bankAcc)}" alt="VietQR" class="w-28 h-28 object-contain rounded-[5px] border border-[#eaedf1] p-1 bg-white" />
      </div>
    ` : ''}
  `;

  const footerHtml = state.isEditingCrewProfile ? `
    <div class="flex items-center gap-2">
      <button type="button" onclick="appActions.toggleEditCrewProfile(false)" class="px-3 py-2 rounded-[5px] bg-white border border-[#dce2ea] text-[11px] font-semibold cursor-pointer">Hủy</button>
      <button type="button" onclick="appActions.saveMyMemberProfile()" class="flex-1 py-2 rounded-[5px] bg-[#38cab3] text-white font-bold text-[11px] cursor-pointer">Lưu Hồ Sơ</button>
    </div>
  ` : `
    <div class="grid grid-cols-3 gap-1.5">
      <button type="button" onclick="appActions.copyVipInfoText()" class="py-1.5 px-2 rounded-[5px] bg-white border border-[#dce2ea] text-[10.5px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer">${M_SVG.copy}<span>Copy</span></button>
      <button type="button" onclick="appActions.openSelfChangePinModal()" class="py-1.5 px-2 rounded-[5px] bg-white border border-[#dce2ea] text-[10.5px] font-semibold cursor-pointer">Đổi PIN</button>
      <button type="button" onclick="appActions.switchMemberFromVipCard()" class="py-1.5 px-2 rounded-[5px] bg-[#fff5f5] text-[#dc2626] text-[10.5px] font-bold cursor-pointer">Đổi người</button>
    </div>
  `;

  return renderModalShellHtml({
    onBackdropClick: 'appActions.closeCrewPassModal()',
    maxWidthCls: 'max-w-sm',
    headerHtml: renderModalHeaderHtml({
      badge: 'THẺ VIP',
      title: `Hồ sơ ${m.name}`,
      onClose: 'appActions.closeCrewPassModal()'
    }),
    bodyHtml,
    footerHtml
  });
}

export function renderCtpCustomShowModalHtml() {
  const m = state.ctpCustomShowModal;
  if (!m) return '';

  const bodyHtml = `
    <div class="space-y-1">
      <label class="block text-[10px] font-bold uppercase text-slate-500">Địa điểm / Tên Show *</label>
      <input id="ctp-ext-loc" type="text" value="${escapeHtml(m.location || '')}" placeholder="VD: Quay lẻ Sài Gòn..." class="w-full h-8 px-2.5 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] text-[11px] font-semibold focus:outline-none focus:border-[#38cab3]" />
    </div>
    <div class="space-y-1">
      <label class="block text-[10px] font-bold uppercase text-slate-500">Ghi chú / Đối tác</label>
      <input id="ctp-ext-partner" type="text" value="${escapeHtml(m.partner || '')}" class="w-full h-8 px-2.5 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] text-[11px] focus:outline-none focus:border-[#38cab3]" />
    </div>
    <div class="grid grid-cols-2 gap-2">
      <div class="space-y-1">
        <label class="block text-[10px] font-bold uppercase text-slate-500">Từ ngày</label>
        <input id="ctp-ext-start" type="date" value="${escapeHtml(m.startDate || '')}" class="w-full h-8 px-2 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] text-[11px] font-semibold" />
      </div>
      <div class="space-y-1">
        <label class="block text-[10px] font-bold uppercase text-slate-500">Đến ngày</label>
        <input id="ctp-ext-end" type="date" value="${escapeHtml(m.endDate || m.startDate || '')}" class="w-full h-8 px-2 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] text-[11px] font-semibold" />
      </div>
    </div>
    <div class="space-y-1">
      <label class="block text-[10px] font-bold uppercase text-slate-500">Chủ show</label>
      <select id="ctp-ext-owner" class="w-full h-8 px-2.5 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] text-[11px] font-semibold">
        ${(state.members || []).map(mem => `<option value="${escapeHtml(mem.id)}" ${m.ownerId === mem.id ? 'selected' : ''}>${escapeHtml(mem.name)}</option>`).join('')}
      </select>
    </div>
  `;

  return renderModalShellHtml({
    maxWidthCls: 'max-w-md',
    headerHtml: renderModalHeaderHtml({
      badge: 'SHOW NGOÀI',
      title: 'Thêm show ngoài lịch vào CTP',
      onClose: 'ctpActions.closeAddCustomShowModal()'
    }),
    bodyHtml,
    footerHtml: `
      <div class="flex items-center gap-2">
        <button type="button" onclick="ctpActions.closeAddCustomShowModal()" class="px-3 py-2 rounded-[5px] bg-white border border-[#dce2ea] text-[11px] font-semibold cursor-pointer">Hủy</button>
        <button type="button" onclick="ctpActions.submitAddCustomShow()" class="flex-1 py-2 rounded-[5px] bg-[#38cab3] text-white font-bold text-[11px] cursor-pointer">Thêm vào bảng CTP</button>
      </div>
    `
  });
}

export function renderHoldComposerModalHtml() {
  const hm = state.holdComposerModal;
  if (!hm) return '';
  const selectedIds = Array.isArray(hm.memberIds) ? hm.memberIds : [];

  const bodyHtml = `
    <div class="grid grid-cols-2 gap-2">
      <div class="space-y-1">
        <label class="block text-[10px] font-bold uppercase text-slate-500">Từ ngày</label>
        <input id="hold-start-date" type="date" value="${escapeHtml(hm.startDate || '')}" class="w-full h-8 px-2 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] text-[11px] font-semibold" />
      </div>
      <div class="space-y-1">
        <label class="block text-[10px] font-bold uppercase text-slate-500">Đến ngày</label>
        <input id="hold-end-date" type="date" value="${escapeHtml(hm.endDate || hm.startDate || '')}" class="w-full h-8 px-2 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] text-[11px] font-semibold" />
      </div>
    </div>
    <div class="space-y-1">
      <label class="block text-[10px] font-bold uppercase text-slate-500">Chủ show</label>
      <select id="hold-owner-id" class="w-full h-8 px-2.5 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] text-[11px] font-semibold">
        ${(state.members || []).map(m => `<option value="${escapeHtml(m.id)}" ${hm.ownerId === m.id ? 'selected' : ''}>${escapeHtml(m.name)}</option>`).join('')}
      </select>
    </div>
    <div class="space-y-1">
      <label class="block text-[10px] font-bold uppercase text-slate-500">Nhân sự giữ chỗ</label>
      <div class="flex flex-wrap gap-1 p-2 rounded-[5px] bg-[#f8f9fa] border border-[#eaedf1]">
        ${(state.members || []).map(m => {
          const picked = selectedIds.includes(m.id);
          return `<button type="button" onclick="holdBellActions.toggleHoldMember('${escapeHtml(m.id)}')" class="h-6 px-2 rounded-[5px] text-[10px] font-bold uppercase border cursor-pointer transition ${picked ? 'bg-[#f7b731] text-[#22252f] border-[#f7b731]' : 'bg-white text-slate-600 border-[#dce2ea]'}">${escapeHtml(m.name)}</button>`;
        }).join('')}
      </div>
    </div>
    <div class="space-y-1">
      <label class="block text-[10px] font-bold uppercase text-slate-500">Ghi chú giữ lịch</label>
      <input id="hold-note-inp" type="text" value="${escapeHtml(hm.note || '')}" placeholder="VD: Đang chốt lịch quay Đà Lạt..." class="w-full h-8 px-2.5 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] text-[11px] focus:outline-none focus:border-[#38cab3]" />
    </div>
  `;

  return renderModalShellHtml({
    maxWidthCls: 'max-w-md',
    headerHtml: renderModalHeaderHtml({
      badge: 'GIỮ LỊCH',
      title: 'Tạo lịch giữ chỗ tạm',
      onClose: 'holdBellActions.closeHoldComposer()',
      tone: 'amber'
    }),
    bodyHtml,
    footerHtml: `
      <div class="flex items-center gap-2">
        <button type="button" onclick="holdBellActions.closeHoldComposer()" class="px-3 py-2 rounded-[5px] bg-white border border-[#dce2ea] text-[11px] font-semibold cursor-pointer">Hủy</button>
        <button type="button" onclick="holdBellActions.submitQuickHold()" class="flex-1 py-2 rounded-[5px] bg-[#f7b731] text-[#22252f] font-bold text-[11px] cursor-pointer">Lưu Giữ Lịch</button>
      </div>
    `
  });
}

export function renderHoldBellModalHtml() {
  if (!state.holdBellModalOpen) return '';
  const uid = state.currentUserId;
  const activeHolds = (state.shows || []).filter(s =>
    s && s.isHold && !s.isCancelled &&
    (s.ownerId === uid || (s.memberIds || []).includes(uid))
  );

  const bodyHtml = activeHolds.length === 0 ? `
    <div class="py-8 text-center text-[11px] text-slate-400 bg-[#f8f9fa] rounded-[5px] border border-[#eaedf1]">
      Không có lịch giữ chỗ nào đang mở.
    </div>
  ` : activeHolds.map(h => {
    const owner = getMember(h.ownerId);
    const crewNames = (h.memberIds || []).map(mid => getMember(mid).name).join(', ');
    return `
      <div class="p-2.5 rounded-[5px] bg-[#fffbeb] border border-[#f7b731]/50 flex items-start justify-between gap-2">
        <div class="min-w-0">
          <div class="font-bold text-[11.5px] text-[#22252f] truncate">${escapeHtml(String(h.location || '').replace(/^⏳\s*GIỮ LỊCH:\s*/i, '').trim() || h.location)}</div>
          <div class="text-[10.5px] text-slate-600 mt-0.5">${escapeHtml(formatShowDatesSmart(h))} • Chủ: <b>${escapeHtml(owner.name)}</b></div>
          ${crewNames ? `<div class="text-[10px] text-[#b46905] font-semibold mt-0.5 truncate">NS: ${escapeHtml(crewNames)}</div>` : ''}
        </div>
        <button type="button" onclick="holdBellActions.releaseHold('${escapeHtml(h.id)}')" class="h-6 px-2 rounded-[4px] bg-white hover:bg-[#fff5f5] border border-[#dce2ea] text-[10px] font-bold text-[#dc2626] shrink-0 cursor-pointer">Gỡ</button>
      </div>
    `;
  }).join('');

  return renderModalShellHtml({
    onBackdropClick: 'holdBellActions.closeBellDrawer()',
    maxWidthCls: 'max-w-md',
    headerHtml: renderModalHeaderHtml({
      badge: 'THÔNG BÁO',
      title: `Lịch giữ chỗ (${activeHolds.length})`,
      onClose: 'holdBellActions.closeBellDrawer()',
      tone: 'amber'
    }),
    bodyHtml,
    footerHtml: `
      <div class="flex items-center gap-2">
        <button type="button" onclick="holdBellActions.createQuickHold()" class="flex-1 py-2 rounded-[5px] bg-[#f7b731] text-[#22252f] font-bold text-[11px] cursor-pointer">+ Giữ lịch nhanh</button>
        <button type="button" onclick="holdBellActions.closeBellDrawer()" class="px-3.5 py-2 rounded-[5px] bg-white border border-[#dce2ea] text-[11px] font-semibold cursor-pointer">Đóng</button>
      </div>
    `
  });
}

export function renderCrewManifestModalHtml() {
  if (!state.crewManifestShowId) return '';
  const sh = (state.shows || []).find(s => s.id === state.crewManifestShowId);
  if (!sh) return '';

  const defaultText = [
    ...(sh.memberIds || []).map((mid, i) => {
      const p = state.memberProfiles?.[mid] || {};
      const name = (state.officialLegalNames?.[mid] || p.fullName || getMember(mid).name).toUpperCase();
      return `${i + 1}. ${name} | CCCD: ${p.cccd || 'Chưa cập nhật'} | SĐT: ${p.phone || '-'}`;
    }),
    ...(sh.externalCrew || []).map((ext, j) => {
      const extName = String(ext?.name || '').trim().toUpperCase() || `NS ${j + 1}`;
      const roleText = Array.isArray(ext?.roles) && ext.roles.length > 0 ? ` (${ext.roles.join(', ')})` : '';
      return `${(sh.memberIds || []).length + j + 1}. ${extName}${roleText} | CCCD: ${ext?.cccd || 'Chưa cập nhật'} | SĐT: ${ext?.phone || '-'}`;
    })
  ].join('
');

  const draftVal = typeof state.crewManifestDraft === 'string' ? state.crewManifestDraft : defaultText;

  const bodyHtml = `
    <div class="text-[10.5px] text-slate-500">Show: <b class="text-[#22252f]">${escapeHtml(sh.location)}</b> (${escapeHtml(formatShowDatesSmart(sh))})</div>
    <textarea
      id="crew-manifest-textarea"
      rows="7"
      oninput="appActions.updateCrewManifestDraft(this.value)"
      class="w-full p-2.5 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] focus:border-[#38cab3] text-[11px] leading-relaxed text-[#22252f] focus:outline-none"
    >${escapeHtml(draftVal)}</textarea>
  `;

  return renderModalShellHtml({
    onBackdropClick: 'appActions.closeCrewManifestModal()',
    maxWidthCls: 'max-w-md',
    headerHtml: renderModalHeaderHtml({
      badge: 'NHÂN SỰ',
      title: 'Danh sách nhân sự (CCCD / SĐT)',
      onClose: 'appActions.closeCrewManifestModal()'
    }),
    bodyHtml,
    footerHtml: `
      <div class="flex items-center gap-1.5">
        <button type="button" onclick="appActions.resetCrewManifestDraft('${escapeHtml(sh.id)}')" class="px-2.5 py-2 rounded-[5px] bg-white border border-[#dce2ea] text-[10.5px] font-semibold cursor-pointer">Khôi phục</button>
        <button type="button" onclick="appActions.copyCrewManifestText('${escapeHtml(sh.id)}')" class="flex-1 py-2 rounded-[5px] bg-[#38cab3] text-white font-bold text-[11px] cursor-pointer">Copy danh sách</button>
      </div>
    `
  });
}

export function renderClientDebtBillModalHtml() {
  const dbm = state.clientDebtBillModal;
  if (!dbm) return '';
  const clientFilter = dbm.clientFilter || 'all';
  const visibleRows = clientFilter === 'all' ? (dbm.rows || []) : (dbm.rows || []).filter(r => r.clientKey === clientFilter);
  const totalPrice = visibleRows.reduce((s, r) => s + (Number(r.clientPrice) || 0), 0);
  const totalPaid = visibleRows.reduce((s, r) => s + (Number(r.depositPaid) || 0), 0);
  const totalRemaining = visibleRows.reduce((s, r) => s + (Number(r.remaining) || 0), 0);

  const bodyHtml = `
    ${(dbm.clients || []).length > 1 ? `
      <div class="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
        <button type="button" onclick="ownerActions.setClientDebtFilter('all')" class="h-6 px-2.5 rounded-[5px] text-[10px] font-bold shrink-0 cursor-pointer ${clientFilter === 'all' ? 'bg-[#22252f] text-white' : 'bg-[#f8f9fa] border border-[#dce2ea] text-[#22252f]'}">Tất cả (${(dbm.rows || []).length})</button>
        ${(dbm.clients || []).map(c => `<button type="button" onclick="ownerActions.setClientDebtFilter('${escapeHtml(c.key)}')" class="h-6 px-2.5 rounded-[5px] text-[10px] font-semibold shrink-0 cursor-pointer ${clientFilter === c.key ? 'bg-[#38cab3] text-white font-bold' : 'bg-[#f8f9fa] border border-[#dce2ea] text-[#22252f]'}">${escapeHtml(c.label)} (${c.count})</button>`).join('')}
      </div>
    ` : ''}

    <div class="overflow-x-auto border border-[#dce2ea] rounded-[5px]">
      <table class="w-full min-w-[520px] border-collapse text-[10.5px]">
        <thead class="bg-[#f1f4f9] text-[#22252f] font-bold border-b border-[#dce2ea]">
          <tr>
            <th class="py-1.5 px-2 text-left">Show / Khách</th>
            <th class="py-1.5 px-2 text-left">Nội dung</th>
            <th class="py-1.5 px-2 text-right">Báo giá</th>
            <th class="py-1.5 px-2 text-right">Đã thu</th>
            <th class="py-1.5 px-2 text-right">Còn nợ</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-[#eaedf1]">
          ${visibleRows.map(r => `
            <tr>
              <td class="py-1.5 px-2 font-semibold">${escapeHtml(r.dateLabel)} • ${escapeHtml(r.title)}</td>
              <td class="py-1.5 px-1.5">
                <input type="text" value="${escapeHtml(r.content || '')}" oninput="ownerActions.updateClientDebtRowContent('${escapeHtml(r.showId)}', this.value)" placeholder="Ghi nội dung..." class="w-full h-6 px-1.5 rounded-[4px] bg-[#f8f9fa] border border-[#eaedf1] text-[10.5px]" />
              </td>
              <td class="py-1.5 px-2 text-right font-semibold">${Number(r.clientPrice || 0).toLocaleString('vi-VN')}đ</td>
              <td class="py-1.5 px-2 text-right text-[#1d8f7d] font-semibold">${Number(r.depositPaid || 0).toLocaleString('vi-VN')}đ</td>
              <td class="py-1.5 px-2 text-right text-[#dc2626] font-bold">${Number(r.remaining || 0).toLocaleString('vi-VN')}đ</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>

    <div class="p-2.5 rounded-[5px] bg-[#f8f9fa] border border-[#eaedf1] flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
      <span>Báo giá: ${totalPrice.toLocaleString('vi-VN')}đ</span>
      <span class="text-[#1d8f7d]">Đã thu: ${totalPaid.toLocaleString('vi-VN')}đ</span>
      <span class="text-[#dc2626]">Còn nợ: ${totalRemaining.toLocaleString('vi-VN')}đ</span>
    </div>
  `;

  return renderModalShellHtml({
    onBackdropClick: 'ownerActions.closeClientDebtBill()',
    maxWidthCls: 'max-w-2xl',
    headerHtml: renderModalHeaderHtml({
      badge: 'CÔNG NỢ KHÁCH',
      title: `Bảng công nợ (${dbm.periodLabel || ''})`,
      subtitle: `Phụ trách: <b class="text-white">${escapeHtml(dbm.ownerName || '')}</b>`,
      onClose: 'ownerActions.closeClientDebtBill()'
    }),
    bodyHtml,
    footerHtml: `
      <div class="grid grid-cols-2 gap-2">
        <button type="button" onclick="ownerActions.captureClientDebtBill()" class="py-2 rounded-[5px] bg-[#f7b731] text-[#22252f] font-bold text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer">${M_SVG.camera}<span>Xuất Ảnh Bill</span></button>
        <button type="button" onclick="ownerActions.copyClientDebtText()" class="py-2 rounded-[5px] bg-[#38cab3] text-white font-bold text-[11px] cursor-pointer">Copy Gửi Khách</button>
      </div>
    `
  });
}

export function renderQuickExpenseModalHtml() {
  const q = state.quickExpenseModal;
  if (!q) return '';
  const uid = state.currentUserId;
  const d = new Date();
  const todayIso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const addDays = (iso, n) => {
    const m = String(iso || '').match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (!m) return iso;
    const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + n);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  };

  const activeShows = (state.shows || []).filter(sh => {
    if (!sh || sh.isCancelled || sh.isHold || !sh.startDate) return false;
    return sh.startDate <= todayIso && addDays(sh.endDate || sh.startDate, 1) >= todayIso &&
      (sh.ownerId === uid || (Array.isArray(sh.memberIds) && sh.memberIds.includes(uid)));
  });

  const drafts = Array.isArray(q.drafts) && q.drafts.length ? q.drafts : [{ id: '', title: '', amountRaw: '' }];
  const selectedShow = activeShows.find(s => s.id === q.showId) || activeShows[0] || null;
  const participantIds = Array.from(new Set([
    ...(Array.isArray(selectedShow?.memberIds) ? selectedShow.memberIds : []),
    ...(selectedShow?.ownerId ? [selectedShow.ownerId] : []),
    ...(uid ? [uid] : [])
  ].filter(Boolean)));
  const activePayerId = participantIds.includes(q.payerId)
    ? q.payerId
    : (participantIds.includes(uid) ? uid : (participantIds[0] || uid));

  const bodyHtml = activeShows.length === 0 ? `
    <div class="py-8 text-center text-[11px] text-slate-500 bg-[#f8f9fa] rounded-[5px] border border-[#eaedf1]">
      Hiện không có show nào đang chạy trong hôm nay/quá hạn 1 ngày để ghi phát sinh nhanh.
    </div>
  ` : `
    <div class="space-y-1">
      <label class="block text-[10px] font-bold uppercase text-slate-500">Chọn show</label>
      <select onchange="appActions.selectQuickExpenseShow(this.value)" class="w-full h-8 px-2.5 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] text-[11px] font-semibold">
        ${activeShows.map(sh => `<option value="${escapeHtml(sh.id)}" ${q.showId === sh.id ? 'selected' : ''}>${escapeHtml(sh.location)} (${escapeHtml(formatShowDatesSmart(sh))})</option>`).join('')}
      </select>
    </div>

    <div class="space-y-1.5">
      <label class="block text-[10px] font-bold uppercase tracking-wide text-slate-500">Người chi</label>
      <div class="flex flex-wrap gap-1.5 p-2 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea]">
        ${participantIds.map(pid => {
          const pm = getMember(pid);
          if (!pm) return '';
          const picked = activePayerId === pid;
          const bg = pm.bg || '#22252f';
          const text = pm.text || '#ffffff';
          return `
            <button
              type="button"
              onclick="appActions.selectQuickExpensePayer('${escapeHtml(pid)}')"
              style="${picked ? `background:${bg};color:${text};border-color:${bg};` : `border-left: 3px solid ${bg};`}"
              class="h-[26px] px-2.5 rounded-[5px] text-[10.5px] font-bold uppercase border transition cursor-pointer inline-flex items-center ${picked ? 'shadow-xs' : 'bg-white text-[#22252f] border-[#dce2ea] hover:bg-slate-50'}"
            >${escapeHtml(pm.name)}</button>
          `;
        }).join('')}
      </div>
    </div>

    <div class="space-y-1.5">
      <div class="flex items-center justify-between">
        <span class="text-[10px] font-bold uppercase text-slate-500">Khoản chi phát sinh</span>
        <button type="button" onclick="appActions.addQuickExpenseDraft()" class="h-6 px-2 rounded-[5px] bg-[#f1f4f9] border border-[#dce2ea] text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer">${M_SVG.plus}<span>Thêm dòng</span></button>
      </div>
      ${drafts.map((row, idx) => `
        <div class="flex items-center gap-1.5">
          <input
            id="quick-exp-title-${idx}"
            type="text"
            value="${escapeHtml(row.title || '')}"
            oninput="appActions.updateQuickExpenseDraft(${idx}, 'title', this.value)"
            placeholder="Nội dung (VD: Gửi xe, Ăn trưa...)"
            class="flex-1 min-w-0 h-8 px-2 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] text-[11px] font-semibold focus:outline-none focus:border-[#38cab3]"
          />
          <input
            id="quick-exp-amount-${idx}"
            type="text"
            inputmode="decimal"
            value="${escapeHtml(row.amountRaw || '')}"
            oninput="appActions.updateQuickExpenseDraft(${idx}, 'amountRaw', this.value)"
            placeholder="100k"
            class="w-24 shrink-0 h-8 px-2 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] text-[11px] font-bold text-right focus:outline-none focus:border-[#38cab3]"
          />
          ${drafts.length > 1 || row.id ? `<button type="button" onclick="appActions.removeQuickExpenseDraft(${idx})" class="w-7 h-8 rounded-[5px] bg-[#fff5f5] text-[#dc2626] font-bold text-[11px] cursor-pointer">✕</button>` : ''}
        </div>
      `).join('')}
    </div>
  `;

  return renderModalShellHtml({
    maxWidthCls: 'max-w-md',
    headerHtml: renderModalHeaderHtml({
      badge: 'PHÁT SINH',
      title: 'Note chi phí phát sinh',
      onClose: 'appActions.closeQuickExpenseModal()',
      tone: 'amber'
    }),
    bodyHtml,
    footerHtml: `
      <div class="flex items-center gap-2">
        <button type="button" onclick="appActions.closeQuickExpenseModal()" class="px-3 py-2 rounded-[5px] bg-white border border-[#dce2ea] text-[11px] font-semibold cursor-pointer">Đóng</button>
        <button type="button" ${q.isSubmitting ? 'disabled' : ''} onclick="appActions.submitQuickExpense()" class="flex-1 py-2 rounded-[5px] bg-[#f7b731] text-[#22252f] font-bold text-[11px] cursor-pointer disabled:opacity-60">
          ${q.isSubmitting ? 'Đang lưu...' : 'Lưu Phát Sinh'}
        </button>
      </div>
    `
  });
}

export function renderDayShowsPickerModalHtml() {
  const picker = state.dayShowsPickerModal;
  if (!picker || !Array.isArray(picker.showIds) || !picker.showIds.length) return '';
  const list = picker.showIds
    .map(id => (state.shows || []).find(s => s && s.id === id))
    .filter(Boolean);
  if (!list.length) return '';

  const memLabel = picker.memberId ? getMember(picker.memberId).name : '';

  const bodyHtml = list.map(sh => {
    const partner = getVisiblePartnerText(sh);
    return `
      <button
        type="button"
        onclick="appActions.closeDayShowsPicker(); appActions.openShowDetail('${escapeHtml(sh.id)}');"
        class="w-full p-2.5 rounded-[5px] bg-[#f8f9fa] hover:bg-[#38cab3]/10 border border-[#eaedf1] hover:border-[#38cab3]/40 text-left flex items-center justify-between gap-2 cursor-pointer transition"
      >
        <div class="min-w-0">
          <div class="font-bold text-[11.5px] text-[#22252f] truncate">${escapeHtml(sh.location)}</div>
          <div class="text-[10.5px] text-slate-500 truncate">${escapeHtml(formatShowDatesSmart(sh))}${partner ? ` • ${escapeHtml(partner)}` : ''}</div>
        </div>
        <span class="text-[10.5px] font-bold text-[#1d8f7d] shrink-0">Xem →</span>
      </button>
    `;
  }).join('');

  return renderModalShellHtml({
    onBackdropClick: 'appActions.closeDayShowsPicker()',
    maxWidthCls: 'max-w-sm',
    headerHtml: renderModalHeaderHtml({
      badge: formatDayMonth(picker.dateStr),
      title: memLabel ? `Show của ${memLabel}` : 'Danh sách show trong ngày',
      onClose: 'appActions.closeDayShowsPicker()'
    }),
    bodyHtml,
    footerHtml: `
      <button type="button" onclick="appActions.closeDayShowsPicker()" class="w-full py-2 rounded-[5px] bg-white border border-[#dce2ea] text-[11px] font-semibold cursor-pointer">Đóng</button>
    `
  });
}

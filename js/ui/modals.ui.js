import { state } from '../state/store.js';
import { ROLE_OPTIONS } from '../config/constants.js';
import {
  escapeHtml,
  getMember,
  formatDayMonth,
  buildVietQrUrl,
  getBankName,
  formatCompactMoneyPlain,
  expandContiguousDates,
  formatShowDatesSmart
} from '../utils/helpers.js';
import { getBusyMembersMap, getVisiblePartnerText } from '../services/show.service.js';
import {
  getCombinedCtpShows,
  ensureOwnerFinRecord,
  calculateOwnerShowMetrics
} from '../services/finance.service.js';

const M_SVG = {
  warn: `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>`,
  close: `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`,
  bell: `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>`,
  plus: `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>`,
  copy: `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>`,
  camera: `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>`,
  trash: `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>`,
  check: `<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>`,
  calendar: `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-slate-400 shrink-0 pointer-events-none"><rect width="18" height="18" x="3" y="4" rx="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/></svg>`
};

function formatIsoToDmy(isoStr) {
  const m = String(isoStr || '').trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!m) return '--/--/----';
  return `${String(m[3]).padStart(2, '0')}/${String(m[2]).padStart(2, '0')}/${m[1]}`;
}

function getShortMemberLabel(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    const first = parts[0].charAt(0).toUpperCase();
    const second = parts[1].charAt(0).toUpperCase() + parts[1].slice(1);
    return `${first}.${second}`;
  }
  return parts[0] || '';
}

function getMemberInitials(m) {
  const parts = String(m?.name || m?.shortLabel || 'AS').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
  }
  return String(m?.shortLabel || m?.name || 'AS').slice(0, 2).toUpperCase();
}

function readSavedAvatarsMap() {
  try {
    return JSON.parse(localStorage.getItem('as_member_avatars_2026') || '{}') || {};
  } catch {
    return {};
  }
}

function renderSwitchHtml(checked, onclickStr, label, activeBg = 'bg-[#38cab3]') {
  const bgCls = checked ? activeBg : 'bg-[#cbd5e1]';
  const knobCls = checked ? 'translate-x-3.5' : 'translate-x-0.5';
  const labelCls = checked ? 'text-[#181a20] font-semibold' : 'text-slate-500 font-medium';
  return `
    <button
      type="button"
      role="switch"
      aria-checked="${checked ? 'true' : 'false'}"
      onclick="${onclickStr}"
      class="inline-flex items-center gap-1.5 cursor-pointer select-none shrink-0 bg-transparent border-0 p-0"
    >
      <span class="text-[10.5px] ${labelCls}">${escapeHtml(label)}</span>
      <span class="relative inline-flex items-center w-7 h-4 rounded-full transition-colors ${bgCls}">
        <span class="w-3 h-3 rounded-full bg-white shadow-xs transition-transform ${knobCls}"></span>
      </span>
    </button>
  `;
}

function renderModalHeaderHtml({ badge = '', title = '', subtitle = '', onClose = '', tone = 'light' }) {
  const accentBar = tone === 'amber'
    ? 'bg-[#f7b731]'
    : tone === 'rose'
    ? 'bg-[#e11d48]'
    : 'bg-[#38cab3]';

  return `
    <div class="flex items-center justify-between gap-2.5 px-4 py-2.5 bg-[#f4f6f9] border-b border-[#dce2ea] shrink-0">
      <div class="flex items-center gap-2.5 min-w-0">
        <span class="w-[3.5px] h-7 rounded-[2px] ${accentBar} shrink-0"></span>
        <div class="min-w-0">
          <div class="flex items-center gap-1.5 min-w-0">
            ${badge ? `<span class="px-1.5 py-0.5 rounded-[4px] bg-[#22252f] text-white text-[9px] font-bold uppercase tracking-wide shrink-0">${escapeHtml(badge)}</span>` : ''}
            <h3 class="font-bold text-[13px] sm:text-[13.5px] text-[#181a20] leading-tight truncate">${escapeHtml(title)}</h3>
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
  footerHtml = '',
  bodyNoPadding = false,
  alwaysCenter = false
}) {
  const bodyWrapCls = bodyNoPadding
    ? 'flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scroll bg-white'
    : 'flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scroll p-3.5 sm:p-4 space-y-3 bg-white';

  const backdropAlignCls = alwaysCenter
    ? 'items-center p-3 sm:p-4'
    : 'items-end sm:items-center p-0 sm:p-4';

  const sheetRadiusCls = alwaysCenter
    ? 'rounded-[10px] sm:rounded-[6px] max-h-[86dvh]'
    : 'rounded-t-[10px] sm:rounded-[6px] max-h-[90dvh]';

  return `
    <style>
      @keyframes asBackdropFadeIn {
        from { opacity: 0; }
        to { opacity: 1; }
      }
      @keyframes asSheetSlideUp {
        from {
          opacity: 0;
          transform: translate3d(0, 36px, 0) scale(0.975);
        }
        to {
          opacity: 1;
          transform: translate3d(0, 0, 0) scale(1);
        }
      }
      .as-backdrop-anim {
        animation: asBackdropFadeIn 0.32s cubic-bezier(0.16, 1, 0.3, 1) both;
      }
      .as-sheet-slide-up {
        animation: asSheetSlideUp 0.42s cubic-bezier(0.16, 1, 0.3, 1) both;
        will-change: transform, opacity;
      }
      @media (prefers-reduced-motion: reduce) {
        .as-backdrop-anim,
        .as-sheet-slide-up {
          animation: none !important;
        }
      }
      @media (orientation: landscape) and (max-height: 520px) {
        .as-backdrop-anim {
          padding-left: max(14px, env(safe-area-inset-left)) !important;
          padding-right: max(14px, env(safe-area-inset-right)) !important;
          padding-top: max(6px, env(safe-area-inset-top)) !important;
          padding-bottom: max(6px, env(safe-area-inset-bottom)) !important;
        }
        .as-sheet-slide-up {
          max-height: 100% !important;
          border-radius: 8px !important;
        }
        .as-sheet-slide-up > div:first-child {
          padding-top: 6px !important;
          padding-bottom: 6px !important;
        }
        .as-form-landscape-aside {
          padding: 8px 10px !important;
          gap: 6px !important;
        }
        .as-form-landscape-work {
          padding: 8px 10px !important;
        }
        .as-form-crew-grid {
          display: flex !important;
          overflow-x: auto !important;
          gap: 6px !important;
          padding-bottom: 2px;
        }
        .as-form-crew-grid > button {
          flex: 0 0 42px !important;
        }
        .as-modal-footer-bar {
          padding-top: 6px !important;
          padding-bottom: 6px !important;
        }
      }
    </style>
    <div
      ${onBackdropClick ? `onclick="${onBackdropClick}"` : ''}
      style="font-family: 'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, sans-serif;"
      class="as-backdrop-anim fixed inset-0 z-50 bg-slate-950/60 flex justify-center ${backdropAlignCls} tabular-nums"
    >
      <div
        onclick="event.stopPropagation()"
        class="as-sheet-slide-up ios-sheet bg-white w-full ${maxWidthCls} ${sheetRadiusCls} border border-[#dce2ea] shadow-2xl flex flex-col overflow-hidden text-[11.5px] text-[#22252f]"
      >
        ${headerHtml}
        <div style="-webkit-overflow-scrolling: touch;" class="${bodyWrapCls}">
          ${bodyHtml}
        </div>
        ${footerHtml ? `
          <div style="padding-bottom: max(10px, env(safe-area-inset-bottom));" class="as-modal-footer-bar px-3.5 sm:px-4 pt-2.5 border-t border-[#eaedf1] bg-[#f8f9fa] shrink-0">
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
  for (let i = 0; i < leadingBlanks; i++) cells.push(`<span class="h-6"></span>`);
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const isSelected = pickedSet.has(iso);
    cells.push(`
      <button
        type="button"
        onclick="appActions.toggleSplitDateInForm('${iso}')"
        class="h-6 rounded-[4px] border text-[10.5px] transition cursor-pointer flex items-center justify-center ${
          isSelected
            ? 'bg-[#22252f] text-white font-bold border-[#22252f]'
            : 'bg-white hover:bg-[#f4f6f9] text-[#181a20] border-[#eaedf1] font-medium'
        }"
      >${d}</button>
    `);
  }

  return `
    <div class="p-2 rounded-[5px] bg-white border border-[#dce2ea] space-y-1.5">
      <div class="flex items-center justify-between px-0.5">
        <button type="button" onclick="appActions.shiftSplitCalendarMonth(-1)" class="w-6 h-6 rounded-[4px] bg-[#f8f9fa] hover:bg-slate-100 border border-[#dce2ea] text-xs font-bold text-[#22252f] cursor-pointer">‹</button>
        <span class="text-[10.5px] font-bold text-[#181a20]">Tháng ${m} / ${y}</span>
        <button type="button" onclick="appActions.shiftSplitCalendarMonth(1)" class="w-6 h-6 rounded-[4px] bg-[#f8f9fa] hover:bg-slate-100 border border-[#dce2ea] text-xs font-bold text-[#22252f] cursor-pointer">›</button>
      </div>
      <div class="grid grid-cols-7 gap-1 text-center text-[9.5px] font-bold text-slate-400">
        <span>T2</span><span>T3</span><span>T4</span><span>T5</span><span>T6</span><span>T7</span><span class="text-[#e11d48]">CN</span>
      </div>
      <div class="grid grid-cols-7 gap-1">${cells.join('')}</div>
      <div class="pt-1.5 border-t border-[#eaedf1] flex flex-wrap items-center gap-1">
        ${sortedDates.map(iso => `
          <button type="button" onclick="appActions.toggleSplitDateInForm('${iso}')" class="h-5 px-1.5 rounded-[4px] bg-[#f0fdfa] border border-[#99f6e4] text-[#0f766e] text-[9.5px] font-bold inline-flex items-center gap-1 cursor-pointer">
            <span>${escapeHtml(formatDayMonth(iso))}</span><span class="text-[8.5px]">✕</span>
          </button>
        `).join('')}
      </div>
    </div>
  `;
}

// ============================================================================
// 1. TOAST
// ============================================================================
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

// ============================================================================
// 2. ĐĂNG NHẬP PIN (Dark Studio Pass Header + Lưới Avatar)
// ============================================================================
export function renderPinModalHtml() {
  const pm = state.pinModal || { step: 'select', selectedId: null, pinInput: '', error: '', loading: false };
  const savedAvatars = readSavedAvatarsMap();

  if (pm.step === 'pin' && pm.selectedId) {
    const m = getMember(pm.selectedId);
    const prof = state.memberProfiles?.[pm.selectedId] || {};
    const av = prof.avatarUrl || prof.avatar || savedAvatars[pm.selectedId] || '';

    const bodyHtml = `
      <div class="flex flex-col items-center text-center py-2 space-y-2.5">
        ${av
          ? `<img src="${escapeHtml(av)}" alt="${escapeHtml(m.name)}" class="w-12 h-12 rounded-[6px] object-cover border border-[#dce2ea]" />`
          : `<span style="background:${m.bg || '#334155'};color:${m.text || '#ffffff'}" class="w-12 h-12 rounded-[6px] text-sm font-bold uppercase flex items-center justify-center">${escapeHtml(getMemberInitials(m))}</span>`
        }
        <div class="font-bold text-xs text-[#181a20] uppercase">${escapeHtml(m.name)}</div>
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

    return renderModalShellHtml({
      maxWidthCls: 'max-w-xs',
      alwaysCenter: true,
      headerHtml: `
        <div class="flex items-center justify-between gap-2.5 px-4 py-2.5 bg-[#141821] text-white border-b border-slate-800 shrink-0">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-[3.5px] h-6 rounded-[2px] bg-[#38cab3] shrink-0"></span>
            <div class="flex items-center gap-1.5 min-w-0">
              <span class="px-1.5 py-0.5 rounded-[4px] bg-[#38cab3] text-[#141821] text-[8.5px] font-extrabold uppercase shrink-0">PIN 4 SỐ</span>
              <h3 class="font-bold text-[13px] text-white truncate">${escapeHtml(m.name)}</h3>
            </div>
          </div>
          <button type="button" onclick="appActions.backToSelectMemberPin()" aria-label="Đóng" class="w-7 h-7 rounded-[5px] bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 inline-flex items-center justify-center shrink-0 cursor-pointer">${M_SVG.close}</button>
        </div>
      `,
      bodyHtml,
      footerHtml: `
        <button type="button" onclick="appActions.backToSelectMemberPin()" class="w-full py-2 rounded-[5px] bg-white hover:bg-slate-100 border border-[#dce2ea] text-[#22252f] font-semibold text-[11px] cursor-pointer transition">
          ← Chọn nhân sự khác
        </button>
      `
    });
  }

  const bodyHtml = `
    <div class="grid grid-cols-3 sm:grid-cols-4 gap-2">
      ${(state.members || []).map(m => {
        const prof = state.memberProfiles?.[m.id] || {};
        const av = prof.avatarUrl || prof.avatar || savedAvatars[m.id] || '';
        return `
          <button
            type="button"
            onclick="appActions.chooseMemberForPin('${escapeHtml(m.id)}')"
            class="group p-2 rounded-[6px] bg-[#f8f9fa] hover:bg-white border border-[#dce2ea] hover:border-[#181a20] hover:shadow-xs flex flex-col items-center gap-1.5 text-center cursor-pointer transition"
          >
            ${av
              ? `<img src="${escapeHtml(av)}" alt="${escapeHtml(m.name)}" class="w-9 h-9 rounded-[5px] object-cover border border-[#dce2ea] group-hover:scale-105 transition-transform" />`
              : `<span style="background:${m.bg || '#334155'};color:${m.text || '#ffffff'}" class="w-9 h-9 rounded-[5px] text-[10.5px] font-extrabold uppercase flex items-center justify-center group-hover:scale-105 transition-transform">${escapeHtml(getMemberInitials(m))}</span>`
            }
            <span class="text-[10.5px] font-bold text-[#181a20] truncate w-full">${escapeHtml(m.name)}</span>
          </button>
        `;
      }).join('')}
    </div>
  `;

  return renderModalShellHtml({
    maxWidthCls: 'max-w-md',
    alwaysCenter: true,
    headerHtml: `
      <div class="flex items-center justify-between gap-2.5 px-4 py-3 bg-[#141821] text-white border-b border-slate-800 shrink-0">
        <div class="flex items-center gap-2.5 min-w-0">
          <span class="w-[3.5px] h-7 rounded-[2px] bg-[#38cab3] shrink-0"></span>
          <div class="min-w-0">
            <div class="flex items-center gap-1.5">
              <span class="px-1.5 py-0.5 rounded-[4px] bg-[#38cab3] text-[#141821] text-[9px] font-extrabold uppercase tracking-wider shrink-0">ACTION × SAY</span>
              <h3 class="font-bold text-[13.5px] text-white leading-tight truncate">Chọn nhân sự đăng nhập</h3>
            </div>
            <p class="text-[10.5px] text-slate-400 mt-0.5 truncate">Chạm vào avatar của bạn để nhập mã PIN 4 số</p>
          </div>
        </div>
        <button
          type="button"
          onclick="appActions.enterBackendPortal()"
          aria-label="Đóng"
          class="w-7 h-7 rounded-[5px] bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 inline-flex items-center justify-center shrink-0 cursor-pointer transition"
        >${M_SVG.close}</button>
      </div>
    `,
    bodyHtml,
    footerHtml: `
      <div class="flex items-center justify-between text-[10.5px] text-slate-500">
        <span>Ekip ${(state.members || []).length} thành viên</span>
        <button type="button" onclick="appActions.enterBackendPortal()" class="font-bold text-[#22252f] hover:underline cursor-pointer">Cổng Admin →</button>
      </div>
    `
  });
}

// ============================================================================
// 3. TẠO / SỬA SHOW (Studio Pass + Ô + CTV thứ 14 + Tối ưu xoay ngang)
// ============================================================================
export function renderFormModalHtml() {
  const f = state.formModal;
  if (!f) return '';
  const isEdit = Boolean(f.id);
  const savedAvatars = readSavedAvatarsMap();
  const sortedMembers = [...(state.members || [])].sort((a, b) =>
    String(a?.name || '').localeCompare(String(b?.name || ''), 'vi')
  );
  const memberOrderMap = new Map(sortedMembers.map((m, i) => [m.id, i]));

  const isSplit = f.dateMode === 'split';
  const activeDates = isSplit
    ? Array.from(new Set(Array.isArray(f.activeDates) ? f.activeDates : [f.startDate].filter(Boolean))).sort()
    : expandContiguousDates(f.startDate, f.endDate || f.startDate);

  const selectedIds = [...(f.memberIds || [])].sort(
    (a, b) => (memberOrderMap.get(a) ?? 99) - (memberOrderMap.get(b) ?? 99)
  );
  const externalCrew = Array.isArray(f.externalCrew) ? f.externalCrew : [];
  const busyMap = activeDates.length
    ? getBusyMembersMap(activeDates[0], activeDates[activeDates.length - 1], f.id || null)
    : {};
  const conflictCount = selectedIds.filter(id => Array.isArray(busyMap[id]) && busyMap[id].length > 0).length;

  const subtitleStr = activeDates.length <= 1
    ? `${formatDayMonth(activeDates[0] || f.startDate)} (1 ngày)`
    : `${formatShowDatesSmart({ activeDates, startDate: activeDates[0], endDate: activeDates[activeDates.length - 1] })} (${activeDates.length} ngày)`;

  const dateInputsHtml = isSplit
    ? renderSplitMiniCalendarHtml(f)
    : `
      <div class="grid grid-cols-2 gap-1.5">
        <label title="Chọn ngày bắt đầu" class="relative flex items-stretch h-8 rounded-[5px] border border-[#dce2ea] hover:border-[#94a3b8] focus-within:border-[#181a20] bg-white overflow-hidden min-w-0 cursor-pointer transition select-none">
          <span class="px-1.5 bg-[#f1f4f9] border-r border-[#dce2ea] text-[9.5px] font-bold uppercase text-slate-500 flex items-center shrink-0">Từ</span>
          <span class="flex-1 min-w-0 px-1.5 flex items-center justify-between gap-1">
            <span class="text-[11px] font-bold text-[#181a20] tracking-tight tabular-nums whitespace-nowrap">${escapeHtml(formatIsoToDmy(f.startDate))}</span>
            ${M_SVG.calendar}
          </span>
          <input type="date" value="${escapeHtml(f.startDate || '')}" onchange="appActions.updateFormField('startDate', this.value)" class="absolute inset-0 opacity-0 cursor-pointer w-full h-full" />
        </label>
        <label title="Chọn ngày kết thúc" class="relative flex items-stretch h-8 rounded-[5px] border border-[#dce2ea] hover:border-[#94a3b8] focus-within:border-[#181a20] bg-white overflow-hidden min-w-0 cursor-pointer transition select-none">
          <span class="px-1.5 bg-[#f1f4f9] border-r border-[#dce2ea] text-[9.5px] font-bold uppercase text-slate-500 flex items-center shrink-0">Đến</span>
          <span class="flex-1 min-w-0 px-1.5 flex items-center justify-between gap-1">
            <span class="text-[11px] font-bold text-[#181a20] tracking-tight tabular-nums whitespace-nowrap">${escapeHtml(formatIsoToDmy(f.endDate || f.startDate))}</span>
            ${M_SVG.calendar}
          </span>
          <input type="date" min="${escapeHtml(f.startDate || '')}" value="${escapeHtml(f.endDate || f.startDate || '')}" onchange="appActions.updateFormField('endDate', this.value)" class="absolute inset-0 opacity-0 cursor-pointer w-full h-full" />
        </label>
      </div>
    `;

  const sidebarHtml = `
    <aside class="as-form-landscape-aside bg-[#f6f7f9] border-b lg:border-b-0 lg:border-r border-[#dce2ea] p-3.5 flex flex-col gap-2.5 lg:gap-3">
      ${f.error ? `<div class="px-2.5 py-1.5 rounded-[5px] bg-[#fff1f2] border border-[#fda4af] text-[#be123c] font-semibold text-[10.5px]">${escapeHtml(f.error)}</div>` : ''}

      <div class="space-y-1">
        <label class="block text-[10.5px] font-bold text-[#181a20]">Địa điểm / Tên show <span class="text-[#e11d48]">*</span></label>
        <input
          type="text"
          value="${escapeHtml(f.location || '')}"
          oninput="appActions.updateFormField('location', this.value)"
          placeholder="VD: Hồ Tràm, Đà Nẵng, Phú Quốc..."
          class="w-full h-8 px-2.5 rounded-[5px] bg-white border border-[#dce2ea] focus:border-[#181a20] text-[11.5px] font-semibold text-[#181a20] focus:outline-none"
        />
      </div>

      <div class="space-y-1">
        <div class="flex items-center justify-between gap-2">
          <label class="block text-[10.5px] font-semibold text-slate-600">Đối tác / Khách hàng</label>
          <label class="inline-flex items-center gap-1.5 text-[10px] font-medium text-slate-500 cursor-pointer select-none">
            <input type="checkbox" ${f.hidePartner ? 'checked' : ''} onchange="appActions.toggleFormHidePartner(this.checked)" class="rounded accent-[#181a20]" />
            <span>Ẩn đối tác</span>
          </label>
        </div>
        <input
          type="text"
          value="${escapeHtml(f.partner || '')}"
          oninput="appActions.updateFormField('partner', this.value)"
          placeholder="Tên công ty hoặc khách hàng..."
          class="w-full h-8 px-2.5 rounded-[5px] bg-white border border-[#dce2ea] focus:border-[#181a20] text-[11.5px] text-[#181a20] focus:outline-none"
        />
      </div>

      <div class="pt-2 border-t border-[#e5e7eb] space-y-1.5">
        <div class="flex items-center justify-between gap-2">
          <span class="text-[10.5px] font-bold text-[#181a20]">Thời gian (${activeDates.length} ngày)</span>
          ${renderSwitchHtml(isSplit, 'appActions.toggleFormDateMode()', 'Cách ngày', 'bg-[#38cab3]')}
        </div>
        ${dateInputsHtml}
      </div>

      <div class="space-y-1">
        <label class="block text-[10.5px] font-semibold text-slate-600">Chủ show</label>
        <select onchange="appActions.updateFormField('ownerId', this.value)" class="w-full h-8 px-2.5 rounded-[5px] bg-white border border-[#dce2ea] focus:border-[#181a20] text-[11px] font-semibold text-[#181a20] focus:outline-none">
          ${sortedMembers.map(m => `<option value="${escapeHtml(m.id)}" ${f.ownerId === m.id ? 'selected' : ''}>${escapeHtml(m.name)}</option>`).join('')}
        </select>
      </div>

      <div class="hidden lg:block mt-auto p-2.5 rounded-[5px] bg-white border border-[#dce2ea] space-y-1 text-[10.5px]">
        <div class="flex items-center justify-between text-slate-600">
          <span>Tổng thời lượng</span>
          <span class="font-bold text-[#181a20]">${activeDates.length} ngày</span>
        </div>
        <div class="flex items-center justify-between text-slate-600">
          <span>Nhân sự</span>
          <span class="font-bold text-[#181a20]">${selectedIds.length} NS${externalCrew.length ? ` + ${externalCrew.length} CTV` : ''}</span>
        </div>
        ${conflictCount > 0
          ? `<div class="flex items-center justify-between text-[#be123c] font-semibold"><span>Trạng thái</span><span class="px-1.5 py-0.5 rounded-[4px] bg-[#fff1f2] border border-[#fda4af] text-[9.5px] font-bold">Trùng ${conflictCount} người</span></div>`
          : `<div class="flex items-center justify-between text-slate-400"><span>Trạng thái</span><span class="font-semibold text-[#0f766e]">Sẵn sàng</span></div>`
        }
      </div>
    </aside>
  `;

  const avatarTilesHtml = sortedMembers.map(m => {
    const picked = selectedIds.includes(m.id);
    const conflicts = busyMap[m.id] || [];
    const hasConflict = conflicts.length > 0;
    const prof = state.memberProfiles?.[m.id] || {};
    const av = prof.avatarUrl || prof.avatar || savedAvatars[m.id] || '';
    const shortName = getShortMemberLabel(m.name);

    return `
      <button
        type="button"
        onclick="appActions.toggleMemberInForm('${escapeHtml(m.id)}')"
        title="${escapeHtml(m.name)}${hasConflict ? ` (Trùng: ${escapeHtml(conflicts.join(', '))})` : ''}"
        class="group flex flex-col items-center gap-1 cursor-pointer bg-transparent border-0 p-0.5 min-w-0 focus:outline-none"
      >
        <span
          style="${av ? '' : `background:${picked ? (m.bg || '#181a20') : '#f1f5f9'};color:${picked ? (m.text || '#ffffff') : '#475569'};`}"
          class="relative inline-flex items-center justify-center w-[31px] h-[31px] rounded-[5px] text-[10px] font-bold transition-all ${
            picked
              ? 'ring-2 ring-[#181a20] ring-offset-1 shadow-xs opacity-100'
              : 'border border-[#dce2ea] opacity-80 hover:opacity-100'
          }"
        >
          ${av
            ? `<img src="${escapeHtml(av)}" alt="${escapeHtml(m.name)}" class="w-full h-full object-cover rounded-[4px]" />`
            : `${escapeHtml(getMemberInitials(m))}`
          }
          ${picked ? `<span class="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-[#10b981] text-white border-[1.5px] border-white flex items-center justify-center shadow-xs">${M_SVG.check}</span>` : ''}
          ${hasConflict ? `<span class="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#e11d48] border-[1.5px] border-white"></span>` : ''}
        </span>
        <span class="text-[9px] leading-none truncate w-full text-center transition-colors ${picked ? 'text-[#181a20] font-bold' : 'text-slate-500 font-medium'}">${escapeHtml(shortName)}</span>
      </button>
    `;
  }).join('');

  const ctvTileHtml = `
    <button
      type="button"
      onclick="appActions.addExternalCrewInForm()"
      title="Thêm CTV / nhân sự ngoài"
      class="group flex flex-col items-center gap-1 cursor-pointer bg-transparent border-0 p-0.5 min-w-0 focus:outline-none"
    >
      <span class="relative inline-flex items-center justify-center w-[31px] h-[31px] rounded-[5px] border border-dashed transition-all ${
        externalCrew.length > 0
          ? 'border-[#0f766e] bg-[#f0fdfa] text-[#0f766e]'
          : 'border-[#94a3b8] bg-[#f8f9fa] text-slate-500 group-hover:border-[#181a20] group-hover:text-[#181a20] group-hover:bg-white'
      }">
        ${M_SVG.plus}
        ${externalCrew.length > 0 ? `<span class="absolute -top-1 -right-1 min-w-[14px] h-3.5 px-1 rounded-full bg-[#0f766e] text-white border-[1.5px] border-white text-[8.5px] font-bold flex items-center justify-center shadow-xs">${externalCrew.length}</span>` : ''}
      </span>
      <span class="text-[9px] leading-none truncate w-full text-center transition-colors ${externalCrew.length > 0 ? 'text-[#0f766e] font-bold' : 'text-slate-500 group-hover:text-[#181a20] font-medium'}">CTV</span>
    </button>
  `;

  const crewCardsHtml = selectedIds.length === 0 && externalCrew.length === 0
    ? `<div class="py-4 px-3 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] text-center text-[11px] text-slate-500">Chạm vào Avatar bên trên để chọn nhân sự hoặc bấm <b>+ CTV</b> để thêm freelancer.</div>`
    : selectedIds.map(mid => {
        const m = getMember(mid);
        const prof = state.memberProfiles?.[mid] || {};
        const av = prof.avatarUrl || prof.avatar || savedAvatars[mid] || '';
        const curRoles = Array.isArray(f.roles?.[mid]) ? f.roles[mid] : [];
        const conflicts = busyMap[mid] || [];
        const conflictText = conflicts.length ? conflicts.join(', ') : '';
        const rawMemDates = Array.isArray(f.memberDates?.[mid]) && f.memberDates[mid].length
          ? f.memberDates[mid].filter(d => activeDates.includes(d))
          : activeDates;
        const memDates = rawMemDates.length ? rawMemDates : activeDates;
        const isPartial = activeDates.length > 1 && memDates.length < activeDates.length;
        const isDateOpen = activeDates.length > 1 && (f.memberDateOpen?.[mid] !== undefined ? Boolean(f.memberDateOpen[mid]) : isPartial);
        const cardBorderCls = conflictText ? 'border-[#fda4af] bg-[#fff1f2]/25' : 'border-[#dce2ea] bg-white';

        const roleBtns = (ROLE_OPTIONS || ['Quay', 'Chụp', 'Dựng', 'Flycam', 'Đèn']).map(role => {
          const active = curRoles.includes(role);
          return `
            <button
              type="button"
              onclick="appActions.toggleRoleInForm('${escapeHtml(mid)}', '${escapeHtml(role)}')"
              class="h-[21px] px-1.5 sm:px-2 rounded-[4px] border text-[9.5px] sm:text-[10px] leading-none whitespace-nowrap transition cursor-pointer inline-flex items-center justify-center ${
                active
                  ? 'bg-[#38cab3] text-[#181a20] border-[#38cab3] font-bold'
                  : 'bg-[#f4f6f9] text-slate-600 border-[#e2e8f0] hover:bg-white font-medium'
              }"
            >${escapeHtml(role)}</button>
          `;
        }).join('');

        const dayRowHtml = isDateOpen
          ? `
            <div class="px-2.5 py-1.5 bg-[#f8f9fa] border-t border-[#eaedf1] flex flex-wrap items-center gap-1">
              <span class="text-[9.5px] font-bold uppercase tracking-wide text-slate-400 mr-1">Ngày đi</span>
              ${activeDates.map(iso => {
                const on = memDates.includes(iso);
                return `
                  <button
                    type="button"
                    onclick="appActions.toggleMemberDayInForm('${escapeHtml(mid)}', '${iso}')"
                    class="h-[20px] px-1.5 rounded-[4px] border text-[9.5px] transition cursor-pointer ${
                      on
                        ? 'bg-[#22252f] text-white border-[#22252f] font-bold'
                        : 'bg-white text-slate-400 border-[#dce2ea] line-through font-medium'
                    }"
                  >${escapeHtml(formatDayMonth(iso))}</button>
                `;
              }).join('')}
            </div>
          `
          : '';

        return `
          <div class="rounded-[6px] border ${cardBorderCls} overflow-hidden shadow-[0_1px_2px_rgba(24,26,32,0.03)] transition hover:border-[#cbd5e1]">
            <div class="flex items-stretch min-w-0">
              <div
                class="relative w-11 sm:w-[52px] shrink-0 flex items-center justify-center select-none overflow-hidden"
                style="${av ? 'background:#181a20;' : `background: linear-gradient(145deg, ${m.bg || '#334155'} 0%, #181a20 155%);`}"
              >
                ${av
                  ? `<img src="${escapeHtml(av)}" alt="${escapeHtml(m.name)}" class="w-full h-full object-cover" />`
                  : `<span class="relative z-10 text-[12px] font-extrabold tracking-tight" style="color:${m.text || '#ffffff'}">${escapeHtml(getMemberInitials(m))}</span>`
                }
                ${conflictText ? `<span title="Trùng lịch" class="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#fb7185] ring-2 ring-white/80"></span>` : ''}
              </div>
              <div class="flex-1 min-w-0 px-2 sm:px-2.5 py-1.5 sm:py-2 flex flex-col justify-between gap-1.5">
                <div class="flex items-center justify-between gap-1.5 min-w-0">
                  <div class="flex items-center gap-1.5 min-w-0 flex-1">
                    <span class="font-extrabold text-[12px] text-[#181a20] tracking-tight leading-tight shrink-0">${escapeHtml(m.name)}</span>
                    ${isPartial ? `<span class="px-1.5 py-[2px] rounded-[4px] bg-[#f0fdfa] border border-[#99f6e4] text-[#0f766e] text-[9px] font-bold leading-none shrink-0">${memDates.length}/${activeDates.length}d</span>` : ''}
                    ${conflictText ? `<span title="Trùng: ${escapeHtml(conflictText)}" class="px-1.5 py-[2px] rounded-[4px] bg-[#fff1f2] border border-[#fda4af] text-[#be123c] text-[9px] font-semibold leading-none truncate">Trùng: ${escapeHtml(conflictText)}</span>` : ''}
                  </div>
                  <div class="flex items-center gap-1.5 shrink-0">
                    ${activeDates.length > 1 ? renderSwitchHtml(isDateOpen, `appActions.toggleMemberDateOpenInForm('${escapeHtml(mid)}')`, 'Đổi ngày', 'bg-[#22252f]') : ''}
                    <button type="button" onclick="appActions.toggleMemberInForm('${escapeHtml(mid)}')" title="Bỏ chọn" class="w-5 h-5 rounded-[4px] bg-transparent hover:bg-[#ffe4e6] text-slate-400 hover:text-[#be123c] text-[10px] font-bold inline-flex items-center justify-center cursor-pointer transition">✕</button>
                  </div>
                </div>
                <div class="flex items-center gap-1 flex-wrap">${roleBtns}</div>
              </div>
            </div>
            ${dayRowHtml}
          </div>
        `;
      }).join('');

  const ctvCardsHtml = externalCrew.map((ext, idx) => {
    const extRoleBtns = (ROLE_OPTIONS || ['Quay', 'Chụp', 'Dựng', 'Flycam', 'Đèn']).map(role => {
      const active = Array.isArray(ext.roles) && ext.roles.includes(role);
      return `
        <button
          type="button"
          onclick="appActions.toggleExternalCrewRoleInForm(${idx}, '${escapeHtml(role)}')"
          class="h-[21px] px-1.5 sm:px-2 rounded-[4px] border text-[9.5px] sm:text-[10px] leading-none whitespace-nowrap transition cursor-pointer inline-flex items-center justify-center ${
            active
              ? 'bg-[#38cab3] text-[#181a20] border-[#38cab3] font-bold'
              : 'bg-[#f4f6f9] text-slate-600 border-[#e2e8f0] hover:bg-white font-medium'
          }"
        >${escapeHtml(role)}</button>
      `;
    }).join('');

    return `
      <div class="rounded-[6px] border border-dashed border-[#94a3b8] bg-white overflow-hidden shadow-[0_1px_2px_rgba(24,26,32,0.03)]">
        <div class="flex items-stretch min-w-0">
          <div class="w-11 sm:w-[52px] shrink-0 flex flex-col items-center justify-center select-none bg-[#f1f5f9] border-r border-dashed border-[#cbd5e1] text-slate-600">
            <span class="text-[10.5px] font-extrabold leading-none">CTV</span>
            <span class="text-[8.5px] font-bold text-slate-400 mt-0.5">#${idx + 1}</span>
          </div>
          <div class="flex-1 min-w-0 px-2 sm:px-2.5 py-1.5 sm:py-2 flex flex-col justify-between gap-1.5">
            <div class="flex items-center justify-between gap-1.5 min-w-0">
              <input
                type="text"
                value="${escapeHtml(ext.name || '')}"
                oninput="appActions.updateExternalCrewNameInForm(${idx}, this.value)"
                placeholder="Nhập tên CTV / freelancer..."
                class="flex-1 min-w-0 h-6 px-2 rounded-[4px] bg-[#f8f9fa] focus:bg-white border border-[#dce2ea] focus:border-[#181a20] text-[11px] font-bold text-[#181a20] focus:outline-none"
              />
              <button type="button" onclick="appActions.removeExternalCrewInForm(${idx})" title="Xóa CTV" class="w-5 h-5 rounded-[4px] bg-transparent hover:bg-[#ffe4e6] text-slate-400 hover:text-[#be123c] text-[10px] font-bold inline-flex items-center justify-center cursor-pointer transition shrink-0">✕</button>
            </div>
            <div class="flex items-center gap-1 flex-wrap">${extRoleBtns}</div>
          </div>
        </div>
      </div>
    `;
  }).join('');

  const workspaceHtml = `
    <section class="as-form-landscape-work bg-white p-3.5 sm:p-4 space-y-3 min-w-0">
      <div class="space-y-2">
        <div class="flex items-center justify-between gap-2">
          <span class="text-[11px] font-bold text-[#181a20]">Nhân sự tham gia (${selectedIds.length}${externalCrew.length ? ` + ${externalCrew.length} CTV` : ''})</span>
          <div class="flex items-center gap-1">
            <button type="button" onclick="appActions.selectOnlyMeInForm()" class="h-6 px-2 rounded-[4px] bg-[#f4f6f9] hover:bg-[#e5e9f0] border border-[#dce2ea] text-[10px] font-semibold text-[#181a20] cursor-pointer transition">Chỉ mình tôi</button>
            <button type="button" onclick="appActions.selectAllCrewInForm()" class="h-6 px-2 rounded-[4px] bg-[#f4f6f9] hover:bg-[#e5e9f0] border border-[#dce2ea] text-[10px] font-semibold text-[#181a20] cursor-pointer transition">Cả ekip</button>
          </div>
        </div>
        <div class="as-form-crew-grid grid grid-cols-7 lg:grid-cols-[repeat(14,minmax(0,1fr))] gap-x-1 gap-y-2">
          ${avatarTilesHtml}
          ${ctvTileHtml}
        </div>
      </div>

      <div class="space-y-1.5 pt-2.5 border-t border-[#eaedf1]">
        ${crewCardsHtml}
        ${ctvCardsHtml}
      </div>
    </section>
  `;

  return renderModalShellHtml({
    onBackdropClick: 'appActions.closeFormModal()',
    maxWidthCls: 'max-w-[1040px]',
    bodyNoPadding: true,
    headerHtml: renderModalHeaderHtml({
      title: isEdit ? 'Chỉnh sửa show' : 'Tạo show mới',
      subtitle: escapeHtml(subtitleStr),
      onClose: 'appActions.closeFormModal()',
      tone: 'rose'
    }),
    bodyHtml: `<div class="grid grid-cols-1 lg:grid-cols-[330px_minmax(0,1fr)] min-h-full">${sidebarHtml}${workspaceHtml}</div>`,
    footerHtml: `
      <div class="flex items-center gap-2">
        <button type="button" onclick="appActions.closeFormModal()" class="h-8 px-4 rounded-[5px] bg-white hover:bg-slate-100 border border-[#dce2ea] text-[#181a20] font-semibold text-[11px] cursor-pointer transition shrink-0">Hủy</button>
        <button type="button" onclick="appActions.submitShowForm()" class="flex-1 h-8 rounded-[5px] bg-[#e11d48] hover:bg-[#be123c] text-white font-bold text-[11.5px] cursor-pointer transition">
          ${isEdit ? 'Lưu thay đổi' : '⚡ Nổ Show Ngay'}
        </button>
      </div>
    `
  });
}

// ============================================================================
// 4. THẺ VIP & HỒ SƠ NHÂN SỰ (Black Gold Metallic Edition)
// ============================================================================
export function renderCrewPassModalHtml() {
  if (!state.crewPassModalOpen) return '';
  const uid = state.currentUserId;
  const m = getMember(uid);
  const prof = state.memberProfiles?.[uid] || {};
  const savedAvatars = readSavedAvatarsMap();
  const avatarSrc = prof.avatarUrl || prof.avatar || savedAvatars[uid] || '';
  const hidden = Boolean(state.hideProfileInfo);
  const isFlipped = Boolean(state.vipCardFlipped);
  const isEditing = Boolean(state.editingProfileMode);

  const maskVal = (val) => {
    const s = String(val || '').trim();
    if (!s) return 'Chưa cập nhật';
    if (!hidden) return s;
    return s.length <= 4 ? '••••' : `${'•'.repeat(Math.max(4, s.length - 4))}${s.slice(-4)}`;
  };

  const countMap = {};
  (state.members || []).forEach(mem => { countMap[mem.id] = 0; });
  (state.shows || []).forEach(sh => {
    if (!sh || sh.isCancelled || sh.isHold) return;
    (sh.memberIds || []).forEach(mid => {
      if (countMap[mid] !== undefined) countMap[mid]++;
    });
  });

  const ranking = [...(state.members || [])]
    .map(mem => ({ mem, count: countMap[mem.id] || 0 }))
    .sort((a, b) => b.count - a.count || String(a.mem.name).localeCompare(String(b.mem.name), 'vi'));

  const myRankIdx = ranking.findIndex(r => r.mem.id === uid);
  const myRank = myRankIdx >= 0 ? myRankIdx + 1 : '-';
  const activeShowsCount = countMap[uid] || 0;
  const fullName = prof.fullName || m.name || 'Thành viên';
  const cardBg = m.bg || '#334155';
  const cardText = m.text || '#ffffff';

  const frontCardHtml = `
    <div
      onclick="appActions.toggleVipCardFlip()"
      title="Chạm vào thẻ để lật xem Bảng Xếp Hạng Thi Đua"
      style="background: linear-gradient(135deg, #1b1f2a 0%, #0d1017 52%, #292011 100%); box-shadow: inset 0 1px 0 rgba(251, 191, 36, 0.25), 0 12px 26px -10px rgba(0, 0, 0, 0.55);"
      class="${isFlipped ? 'hidden' : 'block'} relative overflow-hidden p-3.5 rounded-[8px] text-white border border-amber-400/40 space-y-3 cursor-pointer select-none"
    >
      <div class="pointer-events-none absolute inset-0 opacity-[0.07]" style="background-image: repeating-linear-gradient(-45deg, #fbbf24 0px, #fbbf24 1px, transparent 1px, transparent 9px);"></div>
      <div class="pointer-events-none absolute -top-12 -right-10 w-36 h-36 rounded-full bg-amber-400/15 blur-2xl"></div>

      <div class="relative z-10 flex items-center justify-between gap-2">
        <span class="px-2 py-0.5 rounded-[4px] bg-gradient-to-r from-amber-300/20 to-amber-500/10 border border-amber-300/45 text-amber-200 text-[9px] font-black uppercase tracking-[0.12em]">ACTION × SAY • VIP PASS</span>
        <span class="px-2 py-0.5 rounded-[4px] bg-amber-400/15 border border-amber-400/40 text-amber-300 text-[10px] font-mono font-extrabold">#${myRank}</span>
      </div>

      <div class="relative z-10 flex items-center gap-3">
        <div class="relative shrink-0" onclick="event.stopPropagation()">
          ${avatarSrc
            ? `<img src="${escapeHtml(avatarSrc)}" alt="${escapeHtml(m.name)}" class="w-13 h-13 rounded-[6px] object-cover ring-2 ring-amber-400/70" />`
            : `<span style="background:${cardBg};color:${cardText}" class="w-13 h-13 rounded-[6px] text-xs font-black uppercase flex items-center justify-center ring-2 ring-amber-400/70">${escapeHtml(getMemberInitials(m))}</span>`
          }
          <button type="button" onclick="appActions.triggerVipAvatarUpload()" title="Đổi ảnh" class="w-5 h-5 rounded-[4px] bg-[#141821] text-amber-300 flex items-center justify-center absolute -bottom-1 -right-1 border border-amber-400/50 cursor-pointer">${M_SVG.camera}</button>
          <input id="vip-avatar-file-input" type="file" accept="image/*" onchange="appActions.handleVipAvatarUpload(this)" class="hidden" />
        </div>
        <div class="min-w-0 flex-1">
          <div class="font-black text-[14.5px] text-amber-50 uppercase tracking-tight truncate">${escapeHtml(fullName)}</div>
          <div class="text-[10.5px] text-amber-200/70 font-medium truncate">${escapeHtml(prof.title || 'Media Crew')}</div>
          <div class="flex items-center gap-1.5 mt-1.5 flex-wrap">
            <span style="background:${cardBg};color:${cardText}" class="px-1.5 py-0.5 rounded-[4px] text-[9px] font-black uppercase">${escapeHtml(m.name)}</span>
            <span class="px-1.5 py-0.5 rounded-[4px] bg-white/10 border border-white/15 text-amber-200 font-mono text-[9px] font-bold">${activeShowsCount} SHOWS</span>
          </div>
        </div>
      </div>

      <div class="relative z-10 p-2.5 rounded-[6px] bg-black/35 border border-amber-400/25 flex items-center justify-between gap-2.5 backdrop-blur-xs">
        <div class="min-w-0 space-y-0.5 text-[10.5px]">
          <div class="text-[9px] font-black uppercase tracking-wider text-amber-300">VIETQR NHẬN CTP</div>
          <div class="font-bold text-white truncate">${escapeHtml(getBankName(prof.bankBin))}</div>
          <div class="font-mono font-black text-[#38cab3] text-[12px] tracking-wide truncate">${escapeHtml(maskVal(prof.bankAcc))}</div>
          <div class="font-bold text-slate-300 text-[10px] uppercase truncate">${escapeHtml(fullName)}</div>
        </div>
        ${(!hidden && prof.bankAcc) ? `
          <div class="p-1.5 rounded-[6px] bg-white shadow-sm shrink-0">
            <img src="${buildVietQrUrl(prof.bankBin, prof.bankAcc)}" alt="VietQR" class="w-20 h-20 object-contain" />
          </div>
        ` : `
          <div class="w-20 h-20 rounded-[6px] bg-slate-800/80 border border-slate-700 flex items-center justify-center text-[10px] font-bold text-slate-400 shrink-0">QR ẨN</div>
        `}
      </div>

      <div class="relative z-10 pt-1 border-t border-amber-400/20 text-center text-[10px] font-semibold text-amber-300/90">
        Chạm vào thẻ để lật xem Bảng Xếp Hạng Thi Đua
      </div>
    </div>
  `;

  const backCardHtml = `
    <div
      onclick="appActions.toggleVipCardFlip()"
      style="background: linear-gradient(135deg, #1b1f2a 0%, #0d1017 100%);"
      class="${isFlipped ? 'block' : 'hidden'} p-3.5 rounded-[8px] text-white border border-amber-400/40 space-y-2.5 cursor-pointer select-none"
    >
      <div class="flex items-center justify-between">
        <span class="text-[10px] font-black uppercase tracking-wider text-amber-300">Bảng Xếp Hạng Chạy Show</span>
        <span class="text-[10px] text-slate-400">Chạm để quay lại</span>
      </div>
      <div class="space-y-1 max-h-56 overflow-y-auto custom-scroll pr-0.5">
        ${ranking.map((item, idx) => `
          <div class="flex items-center justify-between px-2.5 py-1.5 rounded-[5px] ${item.mem.id === uid ? 'bg-amber-400/15 border border-amber-400/40' : 'bg-white/5 border border-white/5'} text-[11px]">
            <div class="flex items-center gap-2 min-w-0">
              <span class="w-5 text-center font-mono font-extrabold ${idx < 3 ? 'text-amber-300' : 'text-slate-400'}">#${idx + 1}</span>
              <span class="font-bold truncate ${item.mem.id === uid ? 'text-amber-100' : 'text-slate-200'}">${escapeHtml(item.mem.name)}</span>
            </div>
            <span class="font-mono font-bold text-[#38cab3]">${item.count} show</span>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  const infoSectionHtml = isEditing
    ? `
      <div class="p-3 rounded-[6px] bg-[#f8f9fa] border border-[#dce2ea] space-y-2">
        <div class="text-[10px] font-bold uppercase text-slate-500">Cập nhật hồ sơ cá nhân</div>
        <input id="prof-fullname" type="text" value="${escapeHtml(prof.fullName || '')}" placeholder="Họ và tên đầy đủ" class="w-full h-8 px-2.5 rounded-[5px] bg-white border border-[#dce2ea] text-[11px]" />
        <input id="prof-title" type="text" value="${escapeHtml(prof.title || '')}" placeholder="Vai trò (VD: Media Crew, Quay phim...)" class="w-full h-8 px-2.5 rounded-[5px] bg-white border border-[#dce2ea] text-[11px]" />
        <div class="grid grid-cols-2 gap-1.5">
          <input id="prof-cccd" type="text" value="${escapeHtml(prof.cccd || '')}" placeholder="Số CCCD" class="w-full h-8 px-2.5 rounded-[5px] bg-white border border-[#dce2ea] text-[11px]" />
          <input id="prof-dob" type="text" value="${escapeHtml(prof.dob || '')}" placeholder="Ngày sinh (DD/MM/YYYY)" class="w-full h-8 px-2.5 rounded-[5px] bg-white border border-[#dce2ea] text-[11px]" />
        </div>
        <input id="prof-phone" type="text" value="${escapeHtml(prof.phone || '')}" placeholder="Số điện thoại" class="w-full h-8 px-2.5 rounded-[5px] bg-white border border-[#dce2ea] text-[11px]" />
        <div class="grid grid-cols-2 gap-1.5">
          <input id="prof-bank-bin" type="text" value="${escapeHtml(prof.bankBin || '')}" placeholder="Mã BIN ngân hàng (VD: 970407)" class="w-full h-8 px-2.5 rounded-[5px] bg-white border border-[#dce2ea] text-[11px]" />
          <input id="prof-bank-acc" type="text" value="${escapeHtml(prof.bankAcc || '')}" placeholder="Số tài khoản" class="w-full h-8 px-2.5 rounded-[5px] bg-white border border-[#dce2ea] text-[11px]" />
        </div>
        <div class="flex items-center gap-1.5 pt-1">
          <button type="button" onclick="appActions.closeEditProfileForm()" class="px-3 py-1.5 rounded-[5px] bg-white border border-[#dce2ea] text-[11px] font-semibold cursor-pointer">Hủy</button>
          <button type="button" onclick="appActions.saveMyProfile()" class="flex-1 py-1.5 rounded-[5px] bg-[#38cab3] text-[#181a20] font-bold text-[11px] cursor-pointer">Lưu hồ sơ</button>
        </div>
      </div>
    `
    : `
      <div class="p-3 rounded-[6px] bg-white border border-[#dce2ea] space-y-2">
        <div class="flex items-center justify-between gap-2 pb-1.5 border-b border-[#eaedf1]">
          <div class="flex items-center gap-1.5">
            <span class="text-[10px] font-bold uppercase text-slate-400">INFO</span>
            <button type="button" onclick="appActions.toggleHideProfileInfo()" class="h-5 px-1.5 rounded-[4px] bg-[#f8f9fa] hover:bg-slate-100 border border-[#dce2ea] text-[9.5px] font-semibold text-slate-600 cursor-pointer">${hidden ? 'Hiện' : 'Ẩn'}</button>
          </div>
          <div class="flex items-center gap-1">
            <button type="button" onclick="appActions.copyMyProfileInfo()" class="h-6 px-2 rounded-[4px] bg-white hover:bg-[#f8f9fa] border border-[#dce2ea] text-[10px] font-semibold text-[#181a20] inline-flex items-center gap-1 cursor-pointer">${M_SVG.copy}<span>Copy</span></button>
            <button type="button" onclick="appActions.openEditProfileForm()" class="h-6 px-2 rounded-[4px] bg-white hover:bg-[#f8f9fa] border border-[#dce2ea] text-[10px] font-semibold text-[#181a20] cursor-pointer">Sửa</button>
            <button type="button" onclick="appActions.openChangePinPrompt()" class="h-6 px-2 rounded-[4px] bg-white hover:bg-[#f8f9fa] border border-[#dce2ea] text-[10px] font-semibold text-[#181a20] cursor-pointer">Đổi PIN</button>
          </div>
        </div>
        <div class="space-y-1.5 text-[11px]">
          <div class="flex items-center justify-between"><span class="text-slate-500">CCCD</span><span class="font-mono font-bold text-[#181a20]">${escapeHtml(maskVal(prof.cccd))}</span></div>
          <div class="flex items-center justify-between"><span class="text-slate-500">Ngày sinh</span><span class="font-mono font-bold text-[#181a20]">${escapeHtml(maskVal(prof.dob))}</span></div>
          <div class="flex items-center justify-between"><span class="text-slate-500">Điện thoại</span><span class="font-mono font-bold text-[#181a20]">${escapeHtml(maskVal(prof.phone))}</span></div>
        </div>
      </div>
    `;

  return renderModalShellHtml({
    onBackdropClick: 'appActions.closeCrewPassModal()',
    maxWidthCls: 'max-w-md',
    alwaysCenter: true,
    headerHtml: renderModalHeaderHtml({
      badge: 'THẺ VIP',
      title: `Hồ sơ ${m.name}`,
      onClose: 'appActions.closeCrewPassModal()',
      tone: 'light'
    }),
    bodyHtml: `${frontCardHtml}${backCardHtml}${infoSectionHtml}`,
    footerHtml: `
      <div class="grid grid-cols-2 gap-2">
        <button type="button" onclick="appActions.openSwitchMemberModal()" class="py-2 rounded-[5px] bg-white hover:bg-slate-100 border border-[#dce2ea] text-[#181a20] font-bold text-[11px] cursor-pointer transition">Đổi Nhân Sự</button>
        <button type="button" onclick="appActions.logoutMember()" class="py-2 rounded-[5px] bg-[#fff1f2] hover:bg-[#ffe4e6] border border-[#fda4af] text-[#be123c] font-bold text-[11px] cursor-pointer transition">Đăng xuất</button>
      </div>
    `
  });
}

// ============================================================================
// 5. THÊM SHOW NGOÀI LỊCH VÀO BẢNG TÍNH CTP
// ============================================================================
export function renderCtpCustomShowModalHtml() {
  if (!state.ctpCustomShowModalOpen) return '';
  const defaultDate = `${state.selectedYear}-${String(state.ctpMonth || state.selectedMonth).padStart(2, '0')}-01`;
  const sortedMembers = [...(state.members || [])].sort((a, b) =>
    String(a?.name || '').localeCompare(String(b?.name || ''), 'vi')
  );

  const bodyHtml = `
    <div class="space-y-1">
      <label class="block text-[10px] font-bold uppercase text-slate-500">Tên show / Công việc ngoài lịch *</label>
      <input id="ctp-custom-loc" type="text" placeholder="VD: Dựng clip highlight, Quay thêm..." class="w-full h-8 px-2.5 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] text-[11px] focus:outline-none focus:border-[#38cab3]" />
    </div>
    <div class="grid grid-cols-2 gap-2">
      <div class="space-y-1">
        <label class="block text-[10px] font-bold uppercase text-slate-500">Ngày chạy</label>
        <label class="relative flex items-stretch h-8 rounded-[5px] border border-[#dce2ea] bg-white overflow-hidden cursor-pointer select-none">
          <span class="flex-1 min-w-0 px-2 flex items-center justify-between gap-1">
            <span id="ctp-custom-date-dmy" class="text-[11px] font-bold text-[#181a20] tabular-nums">${escapeHtml(formatIsoToDmy(defaultDate))}</span>
            ${M_SVG.calendar}
          </span>
          <input id="ctp-custom-date" type="date" value="${escapeHtml(defaultDate)}" onchange="const p=this.value.split('-');const el=document.getElementById('ctp-custom-date-dmy');if(el&&p.length===3)el.textContent=p[2]+'/'+p[1]+'/'+p[0];" class="absolute inset-0 opacity-0 cursor-pointer w-full h-full" />
        </label>
      </div>
      <div class="space-y-1">
        <label class="block text-[10px] font-bold uppercase text-slate-500">Chủ show (Sếp)</label>
        <select id="ctp-custom-owner" class="w-full h-8 px-2 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] text-[11px] font-semibold">
          ${sortedMembers.map(m => `<option value="${escapeHtml(m.id)}" ${m.id === state.currentUserId ? 'selected' : ''}>${escapeHtml(m.name)}</option>`).join('')}
        </select>
      </div>
    </div>
  `;

  return renderModalShellHtml({
    onBackdropClick: 'ctpActions.closeCtpCustomShowModal()',
    maxWidthCls: 'max-w-sm',
    alwaysCenter: true,
    headerHtml: renderModalHeaderHtml({
      badge: 'CTP',
      title: 'Thêm show ngoài lịch',
      onClose: 'ctpActions.closeCtpCustomShowModal()',
      tone: 'light'
    }),
    bodyHtml,
    footerHtml: `
      <div class="flex items-center gap-2">
        <button type="button" onclick="ctpActions.closeCtpCustomShowModal()" class="px-3 py-2 rounded-[5px] bg-white border border-[#dce2ea] text-[11px] font-semibold cursor-pointer">Hủy</button>
        <button type="button" onclick="ctpActions.submitCtpCustomShow()" class="flex-1 py-2 rounded-[5px] bg-[#38cab3] text-[#181a20] font-bold text-[11px] cursor-pointer">Thêm vào CTP</button>
      </div>
    `
  });
}

// ============================================================================
// 6. TẠO LỊCH GIỮ CHỖ TẠM (Ngày Từ | Đến chuẩn + Lưới Avatar)
// ============================================================================
export function renderHoldComposerModalHtml() {
  const hm = state.holdComposerModal;
  if (!hm) return '';
  const selectedIds = Array.isArray(hm.memberIds) ? hm.memberIds : [];
  const savedAvatars = readSavedAvatarsMap();
  const sortedMembers = [...(state.members || [])].sort((a, b) =>
    String(a?.name || '').localeCompare(String(b?.name || ''), 'vi')
  );
  const startVal = hm.startDate || '';
  const endVal = hm.endDate || hm.startDate || '';

  const bodyHtml = `
    <div class="space-y-1.5">
      <label class="block text-[10px] font-bold uppercase text-slate-500">Thời gian giữ chỗ</label>
      <div class="grid grid-cols-2 gap-1.5">
        <label title="Chọn ngày bắt đầu" class="relative flex items-stretch h-8 rounded-[5px] border border-[#dce2ea] hover:border-[#94a3b8] focus-within:border-[#181a20] bg-white overflow-hidden min-w-0 cursor-pointer transition select-none">
          <span class="px-1.5 bg-[#f1f4f9] border-r border-[#dce2ea] text-[9.5px] font-bold uppercase text-slate-500 flex items-center shrink-0">Từ</span>
          <span class="flex-1 min-w-0 px-1.5 flex items-center justify-between gap-1">
            <span id="hold-start-dmy" class="text-[11px] font-bold text-[#181a20] tracking-tight tabular-nums whitespace-nowrap">${escapeHtml(formatIsoToDmy(startVal))}</span>
            ${M_SVG.calendar}
          </span>
          <input
            id="hold-start-date"
            type="date"
            value="${escapeHtml(startVal)}"
            onchange="const p=this.value.split('-');const el=document.getElementById('hold-start-dmy');if(el&&p.length===3)el.textContent=p[2]+'/'+p[1]+'/'+p[0];"
            class="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
          />
        </label>

        <label title="Chọn ngày kết thúc" class="relative flex items-stretch h-8 rounded-[5px] border border-[#dce2ea] hover:border-[#94a3b8] focus-within:border-[#181a20] bg-white overflow-hidden min-w-0 cursor-pointer transition select-none">
          <span class="px-1.5 bg-[#f1f4f9] border-r border-[#dce2ea] text-[9.5px] font-bold uppercase text-slate-500 flex items-center shrink-0">Đến</span>
          <span class="flex-1 min-w-0 px-1.5 flex items-center justify-between gap-1">
            <span id="hold-end-dmy" class="text-[11px] font-bold text-[#181a20] tracking-tight tabular-nums whitespace-nowrap">${escapeHtml(formatIsoToDmy(endVal))}</span>
            ${M_SVG.calendar}
          </span>
          <input
            id="hold-end-date"
            type="date"
            value="${escapeHtml(endVal)}"
            onchange="const p=this.value.split('-');const el=document.getElementById('hold-end-dmy');if(el&&p.length===3)el.textContent=p[2]+'/'+p[1]+'/'+p[0];"
            class="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
          />
        </label>
      </div>
    </div>

    <div class="space-y-1">
      <label class="block text-[10px] font-bold uppercase text-slate-500">Chủ show</label>
      <select id="hold-owner-id" class="w-full h-8 px-2.5 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] text-[11px] font-semibold text-[#181a20]">
        ${sortedMembers.map(m => `<option value="${escapeHtml(m.id)}" ${hm.ownerId === m.id ? 'selected' : ''}>${escapeHtml(m.name)}</option>`).join('')}
      </select>
    </div>

    <div class="space-y-1.5">
      <label class="block text-[10px] font-bold uppercase text-slate-500">Nhân sự giữ chỗ (${selectedIds.length})</label>
      <div class="grid grid-cols-7 gap-x-1 gap-y-2 p-2 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea]">
        ${sortedMembers.map(m => {
          const picked = selectedIds.includes(m.id);
          const prof = state.memberProfiles?.[m.id] || {};
          const av = prof.avatarUrl || prof.avatar || savedAvatars[m.id] || '';
          const shortName = getShortMemberLabel(m.name);
          return `
            <button
              type="button"
              onclick="holdBellActions.toggleHoldMember('${escapeHtml(m.id)}')"
              title="${escapeHtml(m.name)}"
              class="flex flex-col items-center gap-1 cursor-pointer bg-transparent border-0 p-0.5 min-w-0 focus:outline-none"
            >
              <span
                style="${av ? '' : (picked ? `background:${m.bg || '#f7b731'};color:${m.text || '#181a20'};` : 'background:#ffffff;color:#475569;')}"
                class="relative inline-flex items-center justify-center w-[31px] h-[31px] rounded-[5px] text-[10px] font-bold transition-all ${
                  picked
                    ? 'ring-2 ring-[#f7b731] ring-offset-1 shadow-xs opacity-100'
                    : 'border border-[#dce2ea] opacity-80 hover:opacity-100'
                }"
              >
                ${av
                  ? `<img src="${escapeHtml(av)}" alt="${escapeHtml(m.name)}" class="w-full h-full object-cover rounded-[4px]" />`
                  : `${escapeHtml(getMemberInitials(m))}`
                }
                ${picked ? `<span class="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-[#f7b731] text-[#181a20] border-[1.5px] border-white flex items-center justify-center shadow-xs">${M_SVG.check}</span>` : ''}
              </span>
              <span class="text-[9px] leading-none truncate w-full text-center ${picked ? 'text-[#181a20] font-bold' : 'text-slate-500 font-medium'}">${escapeHtml(shortName)}</span>
            </button>
          `;
        }).join('')}
      </div>
    </div>

    <div class="space-y-1">
      <label class="block text-[10px] font-bold uppercase text-slate-500">Ghi chú giữ lịch</label>
      <input id="hold-note-inp" type="text" value="${escapeHtml(hm.note || '')}" placeholder="VD: Đang chốt lịch quay Đà Lạt..." class="w-full h-8 px-2.5 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] text-[11px] focus:outline-none focus:border-[#38cab3]" />
    </div>
  `;

  return renderModalShellHtml({
    onBackdropClick: 'holdBellActions.closeHoldComposer()',
    maxWidthCls: 'max-w-md',
    alwaysCenter: true,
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

// ============================================================================
// 7. CHUÔNG THÔNG BÁO GIỮ CHỖ
// ============================================================================
export function renderHoldBellModalHtml() {
  if (!state.holdBellDrawerOpen) return '';
  const uid = state.currentUserId;
  const activeHolds = (state.shows || []).filter(s =>
    s && s.isHold && !s.isCancelled &&
    (state.isAdminMode || s.ownerId === uid || (s.memberIds || []).includes(uid))
  );

  const bodyHtml = activeHolds.length === 0
    ? `<div class="py-6 text-center text-[11px] text-slate-400 bg-[#f8f9fa] rounded-[5px] border border-[#eaedf1]">Hiện không có lịch giữ chỗ nào đang mở.</div>`
    : `<div class="space-y-2">
        ${activeHolds.map(sh => {
          const owner = getMember(sh.ownerId);
          const cleanLoc = String(sh.location || '').replace(/^⏳\s*GIỮ LỊCH:\s*/i, '').trim() || 'Giữ lịch tạm';
          return `
            <div class="p-2.5 rounded-[6px] bg-[#fffbeb] border border-[#fde68a] space-y-1.5">
              <div class="flex items-center justify-between gap-2">
                <span class="font-bold text-[12px] text-[#181a20] truncate">${escapeHtml(cleanLoc)}</span>
                <span class="px-1.5 py-0.5 rounded-[4px] bg-white border border-[#fde68a] text-[10px] font-bold text-[#b45309] shrink-0">${escapeHtml(formatShowDatesSmart(sh))}</span>
              </div>
              <div class="text-[10.5px] text-slate-600">Chủ show: <b class="text-[#181a20]">${escapeHtml(owner.name)}</b> • Ekip: ${(sh.memberIds || []).map(id => escapeHtml(getMember(id).name)).join(', ')}</div>
              <div class="flex items-center gap-1.5 pt-1">
                <button type="button" onclick="holdBellActions.convertHoldToOfficial('${escapeHtml(sh.id)}')" class="flex-1 py-1.5 rounded-[4px] bg-[#38cab3] text-[#181a20] font-bold text-[10.5px] cursor-pointer">Chốt Show</button>
                <button type="button" onclick="holdBellActions.releaseHoldShow('${escapeHtml(sh.id)}')" class="px-2.5 py-1.5 rounded-[4px] bg-white border border-[#fda4af] text-[#be123c] font-semibold text-[10.5px] cursor-pointer">Gỡ giữ chỗ</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>`;

  return renderModalShellHtml({
    onBackdropClick: 'holdBellActions.closeBellDrawer()',
    maxWidthCls: 'max-w-md',
    alwaysCenter: true,
    headerHtml: renderModalHeaderHtml({
      badge: 'THÔNG BÁO',
      title: `Lịch giữ chỗ (${activeHolds.length})`,
      onClose: 'holdBellActions.closeBellDrawer()',
      tone: 'amber'
    }),
    bodyHtml,
    footerHtml: `
      <div class="flex items-center gap-2">
        <button type="button" onclick="holdBellActions.openQuickHoldSheet()" class="flex-1 py-2 rounded-[5px] bg-[#f7b731] text-[#181a20] font-bold text-[11px] cursor-pointer">+ Tạo lịch giữ chỗ</button>
        <button type="button" onclick="holdBellActions.closeBellDrawer()" class="px-4 py-2 rounded-[5px] bg-white border border-[#dce2ea] text-[11px] font-semibold cursor-pointer">Đóng</button>
      </div>
    `
  });
}

// ============================================================================
// 8. DANH SÁCH CCCD / SĐT NHÂN SỰ ĐI SHOW
// ============================================================================
export function renderCrewManifestModalHtml() {
  if (!state.crewManifestShowId) return '';
  const sh = (state.shows || []).find(s => s.id === state.crewManifestShowId);
  if (!sh) return '';

  const rowsHtml = (sh.memberIds || []).map((mid, idx) => {
    const m = getMember(mid);
    const prof = state.memberProfiles?.[mid] || {};
    return `
      <div class="p-2.5 rounded-[5px] bg-[#f8f9fa] border border-[#eaedf1] space-y-1 text-[11px]">
        <div class="font-bold text-[#181a20]">${idx + 1}. ${escapeHtml(prof.fullName || m.name)} <span class="font-normal text-slate-400">(${escapeHtml(m.name)})</span></div>
        <div class="grid grid-cols-3 gap-1 text-[10.5px] text-slate-600">
          <div>CCCD: <b class="text-[#181a20]">${escapeHtml(prof.cccd || '-')}</b></div>
          <div>NS: <b class="text-[#181a20]">${escapeHtml(prof.dob || '-')}</b></div>
          <div>SĐT: <b class="text-[#181a20]">${escapeHtml(prof.phone || '-')}</b></div>
        </div>
      </div>
    `;
  }).join('');

  return renderModalShellHtml({
    onBackdropClick: 'appActions.closeCrewManifestModal()',
    maxWidthCls: 'max-w-md',
    alwaysCenter: true,
    headerHtml: renderModalHeaderHtml({
      badge: 'NHÂN SỰ',
      title: sh.location || 'Danh sách CCCD / SĐT',
      subtitle: `${formatShowDatesSmart(sh)} • ${(sh.memberIds || []).length} thành viên`,
      onClose: 'appActions.closeCrewManifestModal()',
      tone: 'light'
    }),
    bodyHtml: rowsHtml || `<div class="py-5 text-center text-slate-400">Chưa có nhân sự nào trong show.</div>`,
    footerHtml: `
      <div class="flex items-center gap-2">
        <button type="button" onclick="appActions.copyCrewManifestText('${escapeHtml(sh.id)}')" class="flex-1 py-2 rounded-[5px] bg-[#38cab3] text-[#181a20] font-bold text-[11px] inline-flex items-center justify-center gap-1.5 cursor-pointer">${M_SVG.copy}<span>Copy DS gửi khách</span></button>
        <button type="button" onclick="appActions.closeCrewManifestModal()" class="px-4 py-2 rounded-[5px] bg-white border border-[#dce2ea] text-[11px] font-semibold cursor-pointer">Đóng</button>
      </div>
    `
  });
}

// ============================================================================
// 9. BẢNG CÔNG NỢ KHÁCH HÀNG (Hết lặp chữ + Lọc đối tác dạng <select>)
// ============================================================================
export function renderClientDebtBillModalHtml() {
  const modal = state.clientDebtBillModal;
  if (!modal) return '';

  const ownerId = modal.ownerId || state.ownerFilterId || state.currentUserId;
  const owner = getMember(ownerId);
  const ownerProf = state.memberProfiles?.[ownerId] || {};
  const ownerFullName = ownerProf.fullName || owner.name;
  const year = Number(modal.year || state.selectedYear);
  const month = Number(modal.month || state.ownerMonth || state.selectedMonth);
  const allMonths = Boolean(modal.allMonths ?? state.ownerAllMonths);
  const partnerFilter = modal.partnerFilter || 'all';

  const ownerShows = (state.shows || []).filter(sh => {
    if (!sh || sh.isCancelled || sh.isHold) return false;
    if (sh.ownerId !== ownerId) return false;
    const dStr = String(sh.startDate || '');
    if (!dStr.startsWith(`${year}-`)) return false;
    if (!allMonths) {
      const mNum = Number(dStr.split('-')[1]);
      if (mNum !== month) return false;
    }
    return true;
  });

  const partnerCounts = new Map();
  ownerShows.forEach(sh => {
    const pName = String(getVisiblePartnerText(sh) || 'Khách lẻ').trim();
    partnerCounts.set(pName, (partnerCounts.get(pName) || 0) + 1);
  });
  const partnerOptions = Array.from(partnerCounts.entries()).sort((a, b) => a[0].localeCompare(b[0], 'vi'));

  const filteredShows = partnerFilter === 'all'
    ? ownerShows
    : ownerShows.filter(sh => String(getVisiblePartnerText(sh) || 'Khách lẻ').trim() === partnerFilter);

  let sumQuote = 0;
  let sumPaid = 0;
  let sumDebt = 0;

  const rowsHtml = filteredShows.map(sh => {
    const rec = ensureOwnerFinRecord(sh.id);
    const metrics = calculateOwnerShowMetrics(sh, rec);
    const quote = Number(metrics?.quote || 0);
    const paid = Number(metrics?.paid || 0);
    const debt = Math.max(0, quote - paid);
    sumQuote += quote;
    sumPaid += paid;
    sumDebt += debt;
    const partnerLabel = String(getVisiblePartnerText(sh) || '').trim();

    return `
      <tr class="border-b border-[#eaedf1] last:border-b-0">
        <td class="py-2 px-2.5 font-bold text-[#181a20]">
          ${escapeHtml(formatDayMonth(sh.startDate))} • ${escapeHtml(sh.location)}${partnerLabel ? ` <span class="font-medium text-slate-400">(${escapeHtml(partnerLabel)})</span>` : ''}
        </td>
        <td class="py-1.5 px-2">
          <input
            type="text"
            value="${escapeHtml(rec?.clientBillNote || '')}"
            oninput="ownerActions.updateClientDebtNote('${escapeHtml(sh.id)}', this.value)"
            placeholder="Ghi nội dung..."
            class="w-full h-7 px-2 rounded-[4px] bg-[#f8f9fa] border border-[#dce2ea] text-[10.5px] focus:outline-none focus:bg-white focus:border-[#38cab3]"
          />
        </td>
        <td class="py-2 px-2 text-right font-bold text-[#181a20] whitespace-nowrap">${escapeHtml(formatCompactMoneyPlain(quote))}</td>
        <td class="py-2 px-2 text-right font-bold text-[#0f766e] whitespace-nowrap">${escapeHtml(formatCompactMoneyPlain(paid))}</td>
        <td class="py-2 px-2.5 text-right font-extrabold text-[#dc2626] whitespace-nowrap">${escapeHtml(formatCompactMoneyPlain(debt))}</td>
      </tr>
    `;
  }).join('');

  const periodLabel = allMonths ? `Cả năm ${year}` : `Tháng ${month}/${year}`;

  const bodyHtml = `
    <div id="client-debt-bill-capture" class="space-y-2.5">
      <div class="flex items-center justify-between gap-2">
        <label class="text-[10.5px] font-bold text-slate-500 uppercase shrink-0">Lọc khách hàng</label>
        <select
          onchange="ownerActions.setClientDebtPartner(this.value)"
          class="flex-1 max-w-xs h-8 px-2.5 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] text-[11px] font-semibold text-[#181a20] focus:outline-none focus:border-[#38cab3]"
        >
          <option value="all" ${partnerFilter === 'all' ? 'selected' : ''}>Tất cả khách hàng (${ownerShows.length} show)</option>
          ${partnerOptions.map(([pName, cnt]) => `
            <option value="${escapeHtml(pName)}" ${partnerFilter === pName ? 'selected' : ''}>${escapeHtml(pName)} (${cnt} show)</option>
          `).join('')}
        </select>
      </div>

      <div class="border border-[#dce2ea] rounded-[6px] overflow-x-auto bg-white">
        <table class="w-full min-w-[520px] border-collapse text-[11px]">
          <thead>
            <tr class="bg-[#f1f4f9] border-b border-[#dce2ea] text-[#181a20] font-bold">
              <th class="py-2 px-2.5 text-left">Show / Khách</th>
              <th class="py-2 px-2 text-left w-40">Nội dung</th>
              <th class="py-2 px-2 text-right">Báo giá</th>
              <th class="py-2 px-2 text-right">Đã thu</th>
              <th class="py-2 px-2.5 text-right">Còn nợ</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml || `<tr><td colspan="5" class="py-6 text-center text-slate-400">Không có công nợ trong kỳ này.</td></tr>`}
          </tbody>
        </table>
      </div>

      <div class="p-2.5 rounded-[6px] bg-[#f8f9fa] border border-[#dce2ea] flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span class="font-bold text-[#181a20]">Báo giá: ${escapeHtml(formatCompactMoneyPlain(sumQuote))}</span>
        <span class="font-bold text-[#0f766e]">Đã thu: ${escapeHtml(formatCompactMoneyPlain(sumPaid))}</span>
        <span class="font-extrabold text-[#dc2626]">Còn nợ: ${escapeHtml(formatCompactMoneyPlain(sumDebt))}</span>
      </div>
    </div>
  `;

  return renderModalShellHtml({
    onBackdropClick: 'ownerActions.closeClientDebtBillModal()',
    maxWidthCls: 'max-w-2xl',
    alwaysCenter: true,
    headerHtml: renderModalHeaderHtml({
      title: `Công nợ khách hàng (${periodLabel})`,
      subtitle: `Phụ trách: <b class="text-[#181a20]">${escapeHtml(ownerFullName)}</b>`,
      onClose: 'ownerActions.closeClientDebtBillModal()',
      tone: 'light'
    }),
    bodyHtml,
    footerHtml: `
      <div class="grid grid-cols-2 gap-2">
        <button type="button" onclick="ownerActions.exportClientDebtBillImage()" class="py-2 rounded-[5px] bg-[#f7b731] hover:bg-[#e5a620] text-[#181a20] font-bold text-[11px] inline-flex items-center justify-center gap-1.5 cursor-pointer transition">${M_SVG.camera}<span>Xuất Ảnh Bill</span></button>
        <button type="button" onclick="ownerActions.copyClientDebtBillText()" class="py-2 rounded-[5px] bg-[#38cab3] hover:bg-[#2eb8a2] text-white font-bold text-[11px] inline-flex items-center justify-center gap-1.5 cursor-pointer transition">${M_SVG.copy}<span>Copy Gửi Khách</span></button>
      </div>
    `
  });
}

// ============================================================================
// 10. NOTE CHI PHÍ PHÁT SINH (Hiện giữa màn hình)
// ============================================================================
export function renderQuickExpenseModalHtml() {
  if (!state.quickExpenseModalOpen) return '';
  const uid = state.currentUserId;
  const monthShows = getCombinedCtpShows
    ? getCombinedCtpShows(uid, state.selectedYear, state.selectedMonth)
    : (state.shows || []).filter(s => s && !s.isCancelled && (s.memberIds || []).includes(uid));

  const bodyHtml = `
    <div class="space-y-1">
      <label class="block text-[10px] font-bold uppercase text-slate-500">Chọn show phát sinh</label>
      <select id="qe-show-id" class="w-full h-8 px-2.5 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] text-[11px] font-semibold text-[#181a20]">
        ${monthShows.map(s => `<option value="${escapeHtml(s.id)}">${escapeHtml(formatDayMonth(s.startDate))} • ${escapeHtml(s.location)}</option>`).join('')}
      </select>
    </div>
    <div class="space-y-1">
      <label class="block text-[10px] font-bold uppercase text-slate-500">Nội dung chi phí</label>
      <input id="qe-label-inp" type="text" placeholder="VD: Grab, gửi xe, ăn uống, mua pin..." class="w-full h-8 px-2.5 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] text-[11px] focus:outline-none focus:border-[#38cab3]" />
    </div>
    <div class="space-y-1">
      <label class="block text-[10px] font-bold uppercase text-slate-500">Số tiền (nghìn đồng — VD: 150 = 150k)</label>
      <input id="qe-amount-inp" type="number" inputmode="numeric" placeholder="VD: 150" class="w-full h-8 px-2.5 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] text-[11px] font-bold focus:outline-none focus:border-[#38cab3]" />
    </div>
  `;

  return renderModalShellHtml({
    onBackdropClick: 'appActions.closeQuickExpenseModal()',
    maxWidthCls: 'max-w-sm',
    alwaysCenter: true,
    headerHtml: renderModalHeaderHtml({
      badge: 'PHÁT SINH',
      title: 'Note chi phí phát sinh',
      onClose: 'appActions.closeQuickExpenseModal()',
      tone: 'amber'
    }),
    bodyHtml,
    footerHtml: `
      <div class="flex items-center gap-2">
        <button type="button" onclick="appActions.closeQuickExpenseModal()" class="px-3 py-2 rounded-[5px] bg-white border border-[#dce2ea] text-[11px] font-semibold cursor-pointer">Hủy</button>
        <button type="button" onclick="appActions.submitQuickExpense()" class="flex-1 py-2 rounded-[5px] bg-[#f7b731] text-[#22252f] font-bold text-[11px] cursor-pointer">Lưu Phát Sinh</button>
      </div>
    `
  });
}

// ============================================================================
// 11. CHỌN SHOW TRÙNG NGÀY TRÊN MATRIX (Fix triệt để lỗi 0 show trùng ngày)
// ============================================================================
export function renderDayShowsPickerModalHtml() {
  const picker = state.dayShowsPickerModal;
  if (!picker) return '';

  const dateStr = picker.dateStr || picker.date || '';
  const memberId = picker.memberId || '';
  const member = memberId ? getMember(memberId) : null;

  let showsList = Array.isArray(picker.shows) && picker.shows.length > 0 ? picker.shows : [];
  if (showsList.length === 0 && dateStr) {
    showsList = (state.shows || []).filter(sh => {
      if (!sh || sh.isCancelled) return false;
      if (memberId && !(sh.memberIds || []).includes(memberId)) return false;
      const baseDates = Array.isArray(sh.activeDates) && sh.activeDates.length > 0
        ? sh.activeDates
        : (sh.startDate ? expandContiguousDates(sh.startDate, sh.endDate || sh.startDate) : []);
      const memDates = memberId && Array.isArray(sh.memberDates?.[memberId]) && sh.memberDates[memberId].length > 0
        ? sh.memberDates[memberId]
        : baseDates;
      return memDates.includes(dateStr);
    });
  }

  const bodyHtml = showsList.length === 0
    ? `<div class="py-6 text-center text-[11px] text-slate-400 bg-[#f8f9fa] rounded-[5px] border border-[#eaedf1]">Không có show nào trong ngày này.</div>`
    : `<div class="space-y-1.5">
        ${showsList.map((sh, idx) => {
          const owner = getMember(sh.ownerId);
          const partner = getVisiblePartnerText(sh);
          return `
            <button
              type="button"
              onclick="appActions.closeDayShowsPicker(); appActions.openShowDetail('${escapeHtml(sh.id)}')"
              class="w-full p-2.5 rounded-[6px] bg-white hover:bg-[#f0fdfa] border border-[#dce2ea] hover:border-[#38cab3] flex items-center justify-between gap-2 text-left cursor-pointer transition"
            >
              <div class="min-w-0">
                <div class="flex items-center gap-1.5">
                  <span class="px-1.5 py-0.5 rounded-[4px] bg-[#181a20] text-[#38cab3] text-[9.5px] font-extrabold shrink-0">#${idx + 1}</span>
                  <span class="font-bold text-[12px] text-[#181a20] truncate">${escapeHtml(sh.location)}</span>
                </div>
                <div class="text-[10.5px] text-slate-500 mt-0.5 truncate">
                  Chủ show: <b class="text-[#181a20]">${escapeHtml(owner.name)}</b>${partner ? ` • ${escapeHtml(partner)}` : ''}
                </div>
              </div>
              <span class="text-[10px] font-bold text-[#0f766e] shrink-0">Xem →</span>
            </button>
          `;
        }).join('')}
      </div>`;

  return renderModalShellHtml({
    onBackdropClick: 'appActions.closeDayShowsPicker()',
    maxWidthCls: 'max-w-sm',
    alwaysCenter: true,
    headerHtml: renderModalHeaderHtml({
      badge: dateStr ? formatDayMonth(dateStr) : 'SHOW',
      title: member ? `Show của ${member.name}` : 'Chọn show trong ngày',
      subtitle: `${showsList.length} show trùng ngày`,
      onClose: 'appActions.closeDayShowsPicker()',
      tone: 'light'
    }),
    bodyHtml,
    footerHtml: `
      <button type="button" onclick="appActions.closeDayShowsPicker()" class="w-full py-2 rounded-[5px] bg-white hover:bg-slate-100 border border-[#dce2ea] text-[#181a20] font-semibold text-[11px] cursor-pointer">
        Đóng
      </button>
    `
  });
}

// ============================================================================
// 12. ĐIỂM DANH NGÀY MAI (Studio Pass Siêu Gọn)
// ============================================================================
export function renderZaloTomorrowModalHtml() {
  if (!state.zaloTomorrowModalOpen) return '';
  const tmr = new Date();
  tmr.setDate(tmr.getDate() + 1);
  const tmrIso = `${tmr.getFullYear()}-${String(tmr.getMonth() + 1).padStart(2, '0')}-${String(tmr.getDate()).padStart(2, '0')}`;

  const list = (state.shows || []).filter(sh => {
    if (!sh || sh.isCancelled || sh.isHold) return false;
    const dates = Array.isArray(sh.activeDates) && sh.activeDates.length > 0
      ? sh.activeDates
      : (sh.startDate ? expandContiguousDates(sh.startDate, sh.endDate || sh.startDate) : []);
    return dates.includes(tmrIso);
  });

  const bodyHtml = list.length === 0
    ? `<div class="py-7 px-4 rounded-[6px] bg-[#f8f9fa] border border-[#dce2ea] text-center text-[11px] text-slate-500">Ngày mai (${escapeHtml(formatDayMonth(tmrIso))}) chưa có show chính thức nào.</div>`
    : `<div class="space-y-1.5">
        ${list.map((sh, idx) => {
          const owner = getMember(sh.ownerId);
          const partner = getVisiblePartnerText(sh);
          const crewRows = (sh.memberIds || []).map(mid => {
            const mem = getMember(mid);
            const rawRoles = sh.roles?.[mid];
            const rolesArr = Array.isArray(rawRoles)
              ? rawRoles.filter(Boolean)
              : (typeof rawRoles === 'string' && rawRoles.trim() ? rawRoles.split(',').map(x => x.trim()).filter(Boolean) : []);
            return `
              <div class="flex items-center justify-between gap-2 py-1 border-t border-[#f1f5f9] first:border-t-0">
                <span class="font-bold text-[11px] text-[#181a20] truncate">${escapeHtml(mem.name)}</span>
                ${rolesArr.length
                  ? `<div class="flex items-center gap-1 flex-wrap justify-end">${rolesArr.map(r => `<span class="px-1.5 py-[2px] rounded-[4px] bg-[#38cab3] text-[#181a20] text-[9px] font-bold leading-none">${escapeHtml(r)}</span>`).join('')}</div>`
                  : `<span class="text-[9.5px] font-medium text-slate-400">Chưa gắn vai trò</span>`
                }
              </div>
            `;
          }).join('');

          return `
            <div class="rounded-[6px] border border-[#dce2ea] bg-white overflow-hidden">
              <div class="flex items-stretch min-w-0">
                <div class="w-9 shrink-0 bg-[#181a20] text-[#38cab3] flex items-center justify-center font-extrabold text-[11px] select-none">#${idx + 1}</div>
                <div class="flex-1 min-w-0 px-2.5 py-2 space-y-1">
                  <div class="flex items-baseline justify-between gap-2">
                    <div class="font-extrabold text-[12px] text-[#181a20] truncate">${escapeHtml(sh.location)}${partner ? ` <span class="font-medium text-slate-400">(${escapeHtml(partner)})</span>` : ''}</div>
                    <span class="text-[10px] text-slate-500 shrink-0">Chủ: <b class="text-[#181a20]">${escapeHtml(owner.name)}</b></span>
                  </div>
                  <div>${crewRows}</div>
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>`;

  return renderModalShellHtml({
    onBackdropClick: 'appActions.closeZaloTomorrowModal()',
    maxWidthCls: 'max-w-md',
    alwaysCenter: true,
    headerHtml: renderModalHeaderHtml({
      badge: `NGÀY MAI • ${formatDayMonth(tmrIso)}`,
      title: 'Điểm danh ngày mai',
      subtitle: `${list.length} show chính thức đang chạy`,
      onClose: 'appActions.closeZaloTomorrowModal()',
      tone: 'light'
    }),
    bodyHtml,
    footerHtml: `
      <div class="flex items-center gap-2">
        <button type="button" onclick="appActions.copyZaloTomorrowText()" class="flex-1 h-8 rounded-[5px] bg-[#38cab3] hover:bg-[#2eb8a2] text-white font-bold text-[11px] inline-flex items-center justify-center gap-1.5 cursor-pointer transition">${M_SVG.copy}<span>Copy gửi Zalo</span></button>
        <button type="button" onclick="appActions.closeZaloTomorrowModal()" class="h-8 px-4 rounded-[5px] bg-white hover:bg-slate-100 border border-[#dce2ea] text-[#181a20] font-semibold text-[11px] cursor-pointer transition">Đóng</button>
      </div>
    `
  });
}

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
  alwaysCenter = false,
  noAnim = false
}) {
  const bodyWrapCls = bodyNoPadding
    ? 'flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scroll bg-white'
    : 'flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scroll p-3.5 sm:p-4 space-y-3 bg-white';

  const backdropAlignCls = alwaysCenter
    ? 'items-center p-3 sm:p-4'
    : 'items-end sm:items-center p-0 sm:p-4';

  const sheetRadiusCls = alwaysCenter
    ? 'rounded-[10px] sm:rounded-[6px] max-h-[85dvh]'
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
        animation: asBackdropFadeIn 0.22s ease-out both;
      }
      .as-sheet-slide-up {
        animation: asSheetSlideUp 0.26s cubic-bezier(0.16, 1, 0.3, 1) both;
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
      style="font-family: 'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, sans-serif;${noAnim ? ' animation: none !important;' : ''}"
      class="as-backdrop-anim fixed inset-0 z-50 bg-slate-950/60 flex justify-center ${backdropAlignCls} tabular-nums"
    >
      <div
        onclick="event.stopPropagation()"
        ${noAnim ? 'style="animation: none !important;"' : ''}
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
  const savedAvatars = readSavedAvatarsMap();
  const membersList = Array.isArray(state.members) ? state.members : [];
  const customLogo =
    state.customLogoDataUrl ||
    state.customLogoUrl ||
    state.studioLogoUrl ||
    (() => {
      try {
        return localStorage.getItem('as_custom_logo_2026') || '';
      } catch {
        return '';
      }
    })();

  const logoSrc =
    customLogo &&
    (customLogo.startsWith('data:image/') ||
      customLogo.startsWith('http://') ||
      customLogo.startsWith('https://') ||
      customLogo.startsWith('./') ||
      customLogo.startsWith('/'))
      ? customLogo
      : './assets/logo.png';
  const fallbackLogoSvg = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='10' fill='%230f172a'/%3E%3Ctext x='32' y='40' text-anchor='middle' font-family='Arial,sans-serif' font-weight='900' font-size='22' fill='%23fbbf24'%3EA%C3%97S%3C/text%3E%3C/svg%3E";
  const escapedFallbackLogoSvg = escapeHtml(fallbackLogoSvg);

  const renderTileArt = (m, isPinView = false) => {
    const prof = state.memberProfiles?.[m.id] || {};
    const av = prof.avatarUrl || prof.avatar || savedAvatars[m.id] || '';
    if (av) {
      return `<img src="${escapeHtml(av)}" alt="${escapeHtml(m.name)}" loading="lazy" decoding="async" class="w-full h-full object-cover block" />`;
    }
    const bgTop = m.bg || '#334155';
    return `
      <div style="background: linear-gradient(160deg, ${bgTop} 0%, #0f172a 135%); color: ${m.text || '#ffffff'};" class="w-full h-full flex items-center justify-center">
        <span class="${isPinView ? 'text-base' : 'text-[13px] sm:text-[15px]'} font-extrabold tracking-tight ${isPinView ? '' : '-mt-1.5'}">${escapeHtml(getMemberInitials(m))}</span>
      </div>
    `;
  };

  const renderSidebarHtml = (activeMember = null) => `
    <aside class="bg-[#0e131d] text-white p-5 sm:p-7 flex flex-col justify-between gap-6 border-b sm:border-b-0 sm:border-r border-slate-800 shrink-0">
      <div class="flex items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0">
          <img
            data-brand-logo="true"
            src="${escapeHtml(logoSrc)}"
            onerror="this.onerror=null;this.src='${escapedFallbackLogoSvg}';"
            alt="Action x Say"
            class="w-9 h-9 sm:w-10 sm:h-10 rounded-[6px] border border-white/15 object-cover shrink-0 bg-slate-900"
          />
          <div class="min-w-0">
            <div class="text-[10px] font-bold uppercase tracking-[0.18em] text-[#38cab3] truncate">ACTION × SAY</div>
            <div class="text-[11px] text-slate-400 truncate">Ekip ${membersList.length} thành viên</div>
          </div>
        </div>
        <button
          type="button"
          onclick="appActions.enterBackendPortal()"
          class="h-7 px-3 rounded-[5px] bg-white/10 hover:bg-white/15 border border-white/15 text-[10.5px] font-bold text-[#5eead4] cursor-pointer shrink-0 transition"
        >Admin →</button>
      </div>

      <div class="space-y-3 my-auto">
        <div class="w-8 h-[3px] bg-[#38cab3]"></div>
        <h1 class="text-[24px] sm:text-[32px] font-black tracking-tight leading-[1.12]">
          ${activeMember ? escapeHtml(activeMember.name) : 'Chọn hồ sơ<br/>của bạn.'}
        </h1>
        <p class="text-[12.5px] sm:text-[13.5px] text-slate-300/85 leading-relaxed max-w-[300px]">
          Chạm trực tiếp vào avatar và nhập mã PIN để đăng nhập.
        </p>
      </div>

      <div class="hidden sm:flex items-center justify-between pt-4 border-t border-white/10 text-[11px] text-slate-400">
        <span>Xác thực PIN 4 số</span>
        <button type="button" onclick="appActions.enterBackendPortal()" class="font-bold text-slate-200 hover:text-white cursor-pointer">Cổng Admin →</button>
      </div>
    </aside>
  `;

  if (pm.step === 'pin' && pm.selectedId) {
    const m = getMember(pm.selectedId);

    return `
      <div
        style="font-family: 'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, sans-serif; padding-top: env(safe-area-inset-top); padding-bottom: env(safe-area-inset-bottom);"
        class="fixed inset-0 w-screen h-[100dvh] z-50 flex flex-col sm:grid sm:grid-cols-[340px_minmax(0,1fr)] bg-[#f4f6f9] text-[#181a20] overflow-y-auto sm:overflow-hidden tabular-nums"
      >
        ${renderSidebarHtml(m)}

        <section class="relative flex-1 flex flex-col items-center justify-center p-6 sm:p-10 bg-[#f4f6f9] overflow-hidden">
          <div class="pointer-events-none absolute -right-4 bottom-[-18px] text-[110px] sm:text-[180px] font-black leading-none tracking-tighter text-slate-900/[0.045] select-none whitespace-nowrap">
            CREW
          </div>

          <div class="relative z-10 w-full max-w-[300px] flex flex-col items-center text-center space-y-4">
            <div class="w-16 h-16 rounded-[6px] overflow-hidden border border-[#cbd5e1] shadow-xs shrink-0">
              ${renderTileArt(m, true)}
            </div>
            <div class="space-y-0.5">
              <div class="font-extrabold text-[15px] text-[#181a20] uppercase">${escapeHtml(m.name)}</div>
              <div class="text-[11.5px] text-slate-500">Chạm trực tiếp vào avatar và nhập mã PIN để đăng nhập.</div>
            </div>
            <input
              type="password"
              inputmode="numeric"
              maxlength="4"
              autocomplete="one-time-code"
              value="${escapeHtml(pm.pinInput || '')}"
              oninput="appActions.handleNativePinInput(this.value)"
              placeholder="••••"
              autofocus
              class="w-40 h-11 text-center tracking-[0.45em] text-lg font-bold bg-white border border-[#cbd5e1] rounded-[6px] text-[#181a20] focus:outline-none focus:border-[#0f766e]"
            />
            ${pm.error ? `<div class="text-[11.5px] font-semibold text-rose-600">${escapeHtml(pm.error)}</div>` : ''}
            ${pm.loading ? `<div class="text-[11.5px] font-semibold text-[#0f766e]">Đang xác thực PIN...</div>` : ''}
            <button
              type="button"
              onclick="appActions.backToSelectMemberPin()"
              class="w-full h-9 rounded-[5px] bg-white hover:bg-slate-100 border border-[#cbd5e1] text-[#181a20] font-semibold text-[11.5px] cursor-pointer transition"
            >
              ← Chọn nhân sự khác
            </button>
          </div>
        </section>
      </div>
    `;
  }

  const renderMemberTile = (m, idx) => `
    <button
      type="button"
      onclick="appActions.chooseMemberForPin('${escapeHtml(m.id)}')"
      class="aspect-square cursor-pointer text-left group relative rounded-[6px] overflow-hidden border border-slate-900/15 bg-[#0f172a] transition-transform duration-150 hover:-translate-y-0.5 active:scale-95"
    >
      ${renderTileArt(m, false)}
      <span class="pointer-events-none absolute top-1 left-1 px-1 py-[1px] rounded-[3px] bg-black/55 text-white/90 text-[7.5px] sm:text-[8px] font-mono font-bold leading-none">#${String(idx + 1).padStart(2, '0')}</span>
      <div class="pointer-events-none absolute inset-x-0 bottom-0 pt-5 pb-1 px-1.5 bg-gradient-to-t from-black/85 via-black/40 to-transparent">
        <span class="block text-[9.5px] sm:text-[11px] font-extrabold text-white tracking-tight truncate">${escapeHtml(m.name)}</span>
      </div>
    </button>
  `;

  const row1 = membersList.slice(0, 5);
  const row2 = membersList.slice(5, 10);
  const row3 = membersList.slice(10);
  const row3Cols = Math.min(5, Math.max(1, row3.length));
  const row3WidthCls = row3.length === 3 ? 'w-[60%]' : 'w-full';

  return `
    <div
      style="font-family: 'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, sans-serif; padding-top: env(safe-area-inset-top); padding-bottom: env(safe-area-inset-bottom);"
      class="fixed inset-0 w-screen h-[100dvh] z-50 flex flex-col sm:grid sm:grid-cols-[340px_minmax(0,1fr)] bg-[#f4f6f9] text-[#181a20] overflow-y-auto sm:overflow-hidden tabular-nums"
    >
      ${renderSidebarHtml(null)}

      <section class="relative flex-1 flex flex-col justify-center px-4 sm:px-10 py-5 sm:py-8 bg-[#f4f6f9] overflow-hidden">
        <!-- Chữ CREW chìm nền bên phải -->
        <div class="pointer-events-none absolute -right-4 bottom-[-18px] text-[110px] sm:text-[180px] font-black leading-none tracking-tighter text-slate-900/[0.045] select-none whitespace-nowrap">
          CREW
        </div>

        <div class="relative z-10 w-full max-w-[560px] space-y-3">
          <div class="sm:hidden space-y-1">
            <div class="text-[13px] font-extrabold text-[#181a20]">Chọn hồ sơ của bạn</div>
            <div class="text-[11.5px] text-slate-500">Chạm trực tiếp vào avatar và nhập mã PIN để đăng nhập.</div>
          </div>

          <!-- Mobile: lưới 3 cột -->
          <div class="grid sm:hidden grid-cols-3 gap-2.5 w-full">
            ${membersList.map((m, i) => renderMemberTile(m, i)).join('')}
          </div>

          <!-- Desktop: lưới 5-5-3 căn trái -->
          <div class="hidden sm:flex flex-col gap-3 w-full">
            ${row1.length ? `<div class="grid grid-cols-5 gap-3 w-full">${row1.map((m, i) => renderMemberTile(m, i)).join('')}</div>` : ''}
            ${row2.length ? `<div class="grid grid-cols-5 gap-3 w-full">${row2.map((m, i) => renderMemberTile(m, i + 5)).join('')}</div>` : ''}
            ${row3.length ? `<div class="grid grid-cols-${row3Cols} gap-3 ${row3WidthCls} self-start">${row3.map((m, i) => renderMemberTile(m, i + 10)).join('')}</div>` : ''}
          </div>
        </div>
      </section>
    </div>
  `;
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
              style="${picked ? `background:${bg};color:${text};border-color:${bg};` : ''}"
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
    onBackdropClick: 'appActions.closeQuickExpenseModal()',
    maxWidthCls: 'max-w-md',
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

  const bodyHtml = list.map((sh, idx) => {
    const partner = getVisiblePartnerText(sh);
    const owner = getMember(sh.ownerId);
    const crewRowsHtml = (sh.memberIds || []).map(mid => {
      const m = getMember(mid);
      const rolesArr = Array.isArray(sh.roles?.[mid]) ? sh.roles[mid].filter(Boolean) : [];
      const isFocusMem = picker.memberId && mid === picker.memberId;
      return `
        <div class="flex items-center justify-between gap-2 py-1 border-t border-[#f1f5f9] first:border-t-0">
          <span class="text-[11px] truncate ${isFocusMem ? 'font-bold text-[#0f766e]' : 'font-medium text-[#1e293b]'}">${escapeHtml(m.name)}</span>
          ${rolesArr.length
            ? `<div class="flex items-center gap-1 flex-wrap justify-end">${rolesArr.map(r => `<span class="px-1.5 py-[2px] rounded-[4px] bg-[#f0fdfa] border border-[#ccfbf1] text-[#0f766e] text-[9.5px] font-semibold leading-none">${escapeHtml(r)}</span>`).join('')}</div>`
            : `<span class="text-[10px] text-slate-400">Chưa gắn vai trò</span>`
          }
        </div>
      `;
    }).join('');

    const extRowsHtml = (sh.externalCrew || []).map((p, eIdx) => {
      const label = String(p?.name || '').trim() || `NS ${eIdx + 1}`;
      const rolesArr = Array.isArray(p?.roles) ? p.roles.filter(Boolean) : [];
      return `
        <div class="flex items-center justify-between gap-2 py-1 border-t border-[#f1f5f9]">
          <span class="text-[11px] font-medium text-[#0f766e] truncate">CTV: ${escapeHtml(label)}</span>
          ${rolesArr.length
            ? `<div class="flex items-center gap-1 flex-wrap justify-end">${rolesArr.map(r => `<span class="px-1.5 py-[2px] rounded-[4px] bg-[#f1f5f9] border border-[#e2e8f0] text-slate-600 text-[9.5px] font-semibold leading-none">${escapeHtml(r)}</span>`).join('')}</div>`
            : `<span class="text-[10px] text-slate-400">Freelancer</span>`
          }
        </div>
      `;
    }).join('');

    return `
      <div
        onclick="appActions.closeDayShowsPicker(); appActions.openShowDetail('${escapeHtml(sh.id)}');"
        class="w-full p-2.5 rounded-[6px] bg-white hover:bg-[#f8fafc] border border-[#e2e8f0] hover:border-[#38cab3] text-left space-y-1.5 cursor-pointer transition"
      >
        <div class="flex items-start justify-between gap-2">
          <div class="flex items-start gap-2 min-w-0">
            <span class="w-5 h-5 mt-0.5 rounded-[4px] bg-[#f1f5f9] border border-[#e2e8f0] text-slate-600 text-[10px] font-bold inline-flex items-center justify-center shrink-0">${idx + 1}</span>
            <div class="min-w-0">
              <div class="font-bold text-[12px] text-[#181a20] leading-snug truncate">
                ${escapeHtml(sh.location)}${partner ? ` <span class="font-normal text-slate-400">(${escapeHtml(partner)})</span>` : ''}
              </div>
              <div class="text-[10px] text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                <span class="font-semibold text-[#0f766e]">${escapeHtml(formatShowDatesSmart(sh))}</span>
                <span class="text-slate-300">•</span>
                <span>Chủ: <b class="text-[#181a20] font-semibold">${escapeHtml(owner.name)}</b></span>
              </div>
            </div>
          </div>
          <span class="text-[10px] font-semibold text-[#0f766e] shrink-0 mt-0.5">Chi tiết →</span>
        </div>

        <div class="pl-7 pt-1 border-t border-[#f1f5f9]">
          ${crewRowsHtml}${extRowsHtml}
          ${(!crewRowsHtml && !extRowsHtml) ? `<div class="text-[10.5px] text-slate-400 italic">Chưa phân công nhân sự</div>` : ''}
        </div>
      </div>
    `;
  }).join('');

  return renderModalShellHtml({
    onBackdropClick: 'appActions.closeDayShowsPicker()',
    maxWidthCls: 'max-w-md',
    alwaysCenter: true,
    headerHtml: renderModalHeaderHtml({
      badge: formatDayMonth(picker.dateStr),
      title: memLabel ? `Show của ${memLabel}` : 'Danh sách show trong ngày',
      subtitle: `${list.length} show trùng ngày • Chạm thẻ để mở chi tiết`,
      onClose: 'appActions.closeDayShowsPicker()'
    }),
    bodyHtml,
    footerHtml: `
      <button type="button" onclick="appActions.closeDayShowsPicker()" class="w-full py-2 rounded-[5px] bg-white hover:bg-slate-100 border border-[#dce2ea] text-[11px] font-semibold cursor-pointer transition">Đóng</button>
    `
  });
}

export function renderMaintenanceScreenHtml() {
  const customLogo =
    state.customLogoDataUrl ||
    state.customLogoUrl ||
    state.studioLogoUrl ||
    (() => {
      try {
        return localStorage.getItem('as_custom_logo_2026') || '';
      } catch {
        return '';
      }
    })();

  const logoSrc =
    customLogo &&
    (customLogo.startsWith('data:image/') ||
      customLogo.startsWith('http://') ||
      customLogo.startsWith('https://') ||
      customLogo.startsWith('./') ||
      customLogo.startsWith('/'))
      ? customLogo
      : './assets/logo.png';

  const fallbackSvg = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%230f172a'/%3E%3Ctext x='32' y='40' text-anchor='middle' font-family='Arial,sans-serif' font-weight='900' font-size='22' fill='%23fbbf24'%3EA%C3%97S%3C/text%3E%3C/svg%3E";
  const customMaintNote = String(state.studioBroadcast?.maintenanceNote || '').trim();
  const broadcastNote = state.studioBroadcast?.enabled && state.studioBroadcast?.text
    ? String(state.studioBroadcast.text).trim()
    : '';
  const noteText = customMaintNote || broadcastNote;

  return `
    <style>
      .as-maint-poster-grid {
        background-color: #f6f7f9;
        background-image:
          linear-gradient(to right, rgba(15, 23, 42, 0.045) 1px, transparent 1px),
          linear-gradient(to bottom, rgba(15, 23, 42, 0.045) 1px, transparent 1px);
        background-size: 28px 28px;
      }
      @keyframes asMaintBlink {
        0%, 100% { opacity: 1; transform: scale(1); }
        50% { opacity: 0.3; transform: scale(0.85); }
      }
      .as-maint-dot-blink {
        animation: asMaintBlink 1.3s ease-in-out infinite;
      }
    </style>
    <div
      style="font-family: 'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, sans-serif; padding-top: max(20px, env(safe-area-inset-top)); padding-bottom: max(20px, env(safe-area-inset-bottom));"
      class="as-maint-poster-grid fixed inset-0 z-[65] text-[#181a20] flex flex-col justify-between px-6 sm:px-10 overflow-hidden select-none tabular-nums"
    >
      <!-- Watermark chữ lớn chìm nền -->
      <div class="pointer-events-none absolute -right-6 top-1/2 -translate-y-1/2 font-black text-[110px] sm:text-[170px] leading-none text-slate-900/[0.04] tracking-tighter whitespace-nowrap">
        STANDBY
      </div>

      <!-- Top brand -->
      <div class="relative z-10 w-full max-w-5xl mx-auto flex items-center justify-between gap-2">
        <div class="flex items-center gap-2.5">
          <div class="w-8 h-8 rounded-[6px] bg-[#181a20] border border-[#dce2ea] overflow-hidden flex items-center justify-center shrink-0">
            <img
              data-brand-logo="true"
              src="${escapeHtml(logoSrc)}"
              onerror="this.onerror=null;this.src='${escapeHtml(fallbackSvg)}'"
              alt="Action x Say"
              class="w-full h-full object-cover"
            />
          </div>
          <span class="text-[11px] font-extrabold tracking-[0.12em] uppercase text-[#181a20]">Action × Say</span>
        </div>

        <span class="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#b45309]">
          <span class="w-2 h-2 rounded-full bg-[#f59e0b] as-maint-dot-blink"></span>
          <span>Maintenance</span>
        </span>
      </div>

      <!-- Nội dung chính kiểu Studio Poster -->
      <div class="relative z-10 w-full max-w-5xl mx-auto my-auto">
        <div class="max-w-lg space-y-4">
          <div class="w-10 h-1 bg-[#0f766e]"></div>

          <h1 class="text-[30px] sm:text-[42px] font-black tracking-tight leading-[1.06] text-[#181a20]">
            Hệ thống đang<br/>tạm nghỉ chút.
          </h1>

          <p class="text-[13px] sm:text-[14px] text-slate-500 font-medium leading-relaxed">
            Đang cập nhật hệ thống - Vui lòng quay lại sau vài phút.
          </p>

          ${noteText ? `
            <div class="inline-flex items-center gap-2 px-3 py-1.5 rounded-[5px] bg-white border border-[#dce2ea] text-[11.5px] font-semibold text-[#181a20] shadow-2xs max-w-full">
              <span class="w-1.5 h-1.5 rounded-full bg-[#0f766e] shrink-0"></span>
              <span class="break-words">${escapeHtml(noteText)}</span>
            </div>
          ` : ''}

          <div class="pt-1 flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onclick="appActions.checkMaintenanceStatus()"
              class="h-9 px-5 rounded-[5px] bg-[#181a20] hover:bg-slate-800 text-white font-bold text-[11.5px] cursor-pointer transition"
            >Kiểm tra lại</button>
            <button
              type="button"
              onclick="appActions.enterBackendPortal()"
              class="h-9 px-3.5 rounded-[5px] bg-white hover:bg-slate-50 border border-[#dce2ea] text-slate-600 hover:text-[#181a20] font-semibold text-[11px] cursor-pointer transition"
            >Quản trị viên →</button>
          </div>
        </div>
      </div>

      <!-- Bottom bar -->
      <div class="relative z-10 w-full max-w-5xl mx-auto flex items-center justify-between text-[10.5px] text-slate-400 font-medium">
        <span>Action Media × Say Studios</span>
        <span>Tự động mở lại</span>
      </div>
    </div>
  `;
}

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

  // Mã hóa dấu nháy đơn thành %27 để không làm vỡ chuỗi JS trong thuộc tính onerror
  const fallbackLogoSvg = "data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 64 64%27%3E%3Crect width=%2764%27 height=%2764%27 rx=%2710%27 fill=%27%230f172a%27/%3E%3Ctext x=%2732%27 y=%2740%27 text-anchor=%27middle%27 font-family=%27Arial,sans-serif%27 font-weight=%27900%27 font-size=%2722%27 fill=%27%23fbbf24%27%3EA%C3%97S%3C/text%3E%3C/svg%3E";

  // Nền ảnh kiểu 2 (Máy quay) phủ sương sáng dịu để avatar luôn nổi bật và nhẹ máy
  const cameraBgUrl = 'https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?auto=format&fit=crop&w=1600&q=75';
  const photoStageStyle = `background-color: #eef2f6; background-image: linear-gradient(135deg, rgba(244, 246, 249, 0.84) 0%, rgba(238, 243, 248, 0.74) 55%, rgba(226, 242, 239, 0.80) 100%), url('${cameraBgUrl}'); background-size: cover; background-position: center; background-repeat: no-repeat;`;

  const renderTileArt = (m, isPinCard = false) => {
    const prof = state.memberProfiles?.[m.id] || {};
    const av = prof.avatarUrl || prof.avatar || savedAvatars[m.id] || '';
    if (av) {
      return `<img src="${escapeHtml(av)}" alt="${escapeHtml(m.name)}" loading="lazy" decoding="async" class="w-full h-full object-cover block" />`;
    }
    const bgTop = m.bg || '#334155';
    return `
      <div style="background: linear-gradient(155deg, ${bgTop} 0%, #0b0f17 145%); color: ${m.text || '#ffffff'};" class="w-full h-full flex items-center justify-center">
        <span class="${isPinCard ? 'text-xl' : 'text-[14px] md:text-[17px] -mt-2'} font-extrabold tracking-tight">${escapeHtml(getMemberInitials(m))}</span>
      </div>
    `;
  };

  const renderMemberTile = (m, idx, sizeCls) => `
    <button
      type="button"
      onclick="appActions.chooseMemberForPin('${escapeHtml(m.id)}')"
      class="as-pin-crew-tile ${sizeCls} shrink-0 cursor-pointer text-left group"
    >
      ${renderTileArt(m, false)}
      <span class="pointer-events-none absolute top-1.5 left-1.5 px-1 py-[1px] rounded-[3px] bg-black/50 text-white/90 text-[7px] md:text-[8px] font-mono font-bold leading-none">#${String(idx + 1).padStart(2, '0')}</span>
      <div class="pointer-events-none absolute inset-x-0 bottom-0 pt-5 pb-1.5 px-1.5 md:px-2 bg-gradient-to-t from-black/80 via-black/40 to-transparent">
        <span class="block text-[9.5px] md:text-[11px] font-extrabold text-white tracking-tight truncate">${escapeHtml(m.name)}</span>
      </div>
    </button>
  `;

  // Giao diện nhập mã PIN trực tiếp ngay trong cùng khung panel (không nhảy kích thước)
  const renderInlinePinHtml = () => {
    const m = getMember(pm.selectedId) || { id: pm.selectedId, name: 'Nhân sự', bg: '#334155', text: '#ffffff' };
    const memIdx = membersList.findIndex(item => item.id === pm.selectedId);
    const curPin = String(pm.pinInput || '');
    const len = curPin.length;

    return `
      <div class="as-pin-fade flex-1 flex flex-col justify-between min-h-[280px] md:min-h-0">
        <!-- Thanh tiêu đề đồng bộ với bước chọn lưới (chỉ hiện trên Desktop) -->
        <div class="hidden md:flex items-center justify-between gap-3 pb-3.5 mb-4 border-b border-slate-900/10">
          <button
            type="button"
            onclick="appActions.backToSelectMemberPin()"
            class="inline-flex items-center gap-1.5 text-[11.5px] font-bold text-slate-600 hover:text-[#0f766e] cursor-pointer transition bg-transparent border-0 p-0"
          >
            <span>←</span>
            <span>Chọn nhân sự khác</span>
          </button>
          ${memIdx >= 0 ? `<span class="text-[10.5px] font-mono font-bold text-slate-500">#${String(memIdx + 1).padStart(2, '0')}</span>` : ''}
        </div>

        <!-- Nội dung nhập PIN căn giữa cân đối -->
        <div class="my-auto py-3 flex flex-col items-center text-center space-y-5">
          <div class="flex flex-col items-center gap-2.5">
            <div class="w-[76px] h-[76px] md:w-[88px] md:h-[88px] rounded-[8px] overflow-hidden shadow-[0_14px_28px_-12px_rgba(15,23,42,0.35)] shrink-0">
              ${renderTileArt(m, true)}
            </div>
            <div class="space-y-0.5">
              <div class="font-black text-[17px] md:text-[19px] text-[#181a20] uppercase tracking-tight leading-tight">${escapeHtml(m.name)}</div>
              <div class="text-[11.5px] text-slate-500 font-medium">Nhập mã PIN 4 số để tiếp tục</div>
            </div>
          </div>

          <!-- 4 ô mã PIN trực quan + input số phủ lên để gõ/chạm mượt trên cả Desktop & Mobile -->
          <div class="relative inline-flex items-center gap-2.5 md:gap-3">
            ${[0, 1, 2, 3].map(i => {
              const filled = i < len;
              const isCurrent = i === Math.min(len, 3);
              return `
                <div
                  data-pin-slot="${i}"
                  class="w-12 h-12 md:w-14 md:h-14 rounded-[8px] bg-white/95 border flex items-center justify-center shadow-[0_2px_8px_-3px_rgba(15,23,42,0.12)] transition-all ${
                    pm.error
                      ? 'border-rose-400 bg-rose-50/70'
                      : filled
                        ? 'border-[#0f766e] ring-2 ring-[#0f766e]/15'
                        : isCurrent
                          ? 'border-slate-400'
                          : 'border-slate-200/90'
                  }"
                >
                  <span data-pin-dot="1" class="w-2.5 h-2.5 rounded-full transition-all ${filled ? 'bg-[#0f766e] scale-100' : 'bg-slate-200 scale-75'}"></span>
                </div>
              `;
            }).join('')}

            <input
              id="as-inline-pin-field"
              type="password"
              inputmode="numeric"
              maxlength="4"
              autocomplete="one-time-code"
              aria-label="Nhập mã PIN 4 số"
              value="${escapeHtml(curPin)}"
              oninput="const c=this.value.replace(/[^0-9]/g,'').slice(0,4);this.value=c;document.querySelectorAll('[data-pin-slot]').forEach((slot,i)=>{const f=i<c.length;const cur=i===Math.min(c.length,3);slot.className='w-12 h-12 md:w-14 md:h-14 rounded-[8px] bg-white/95 border flex items-center justify-center shadow-[0_2px_8px_-3px_rgba(15,23,42,0.12)] transition-all '+(f?'border-[#0f766e] ring-2 ring-[#0f766e]/15':cur?'border-slate-400':'border-slate-200/90');const dot=slot.querySelector('[data-pin-dot]');if(dot)dot.className='w-2.5 h-2.5 rounded-full transition-all '+(f?'bg-[#0f766e] scale-100':'bg-slate-200 scale-75');});appActions.handleNativePinInput(c);"
              autofocus
              class="absolute inset-0 w-full h-full opacity-0 cursor-text"
            />
          </div>

          <div class="min-h-[20px] flex items-center justify-center">
            ${pm.error
              ? `<span class="px-2.5 py-1 rounded-[5px] bg-rose-50 border border-rose-200 text-[11px] font-semibold text-rose-600">${escapeHtml(pm.error)}</span>`
              : pm.loading
                ? `<span class="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#0f766e]"><span class="w-2 h-2 rounded-full bg-[#0f766e] animate-pulse"></span>Đang xác thực mã PIN...</span>`
                : `<span class="text-[11px] text-slate-600 font-medium">Chạm vào các ô để nhập mật khẩu</span>`
            }
          </div>

          <!-- Nút bấm Chọn nhân sự khác riêng cho Mobile, nằm ngay dưới ô nhập PIN -->
          <div class="md:hidden w-full max-w-[240px] pt-1">
            <button
              type="button"
              onclick="appActions.backToSelectMemberPin()"
              class="w-full h-10 px-4 rounded-[8px] bg-white/90 hover:bg-white active:scale-[0.98] border border-slate-900/12 shadow-[0_8px_20px_-10px_rgba(15,23,42,0.28)] text-[#181a20] font-bold text-[12px] inline-flex items-center justify-center gap-2 cursor-pointer transition"
            >
              <span class="text-[#0f766e]">←</span>
              <span>Chọn nhân sự khác</span>
            </button>
          </div>
        </div>

        <div class="hidden md:flex pt-3 border-t border-slate-900/10 items-center justify-center">
          <span class="text-[10.5px] text-slate-500 font-medium">Tự động đăng nhập khi đủ 4 chữ số</span>
        </div>
      </div>
    `;
  };

  // Mobile: chia hàng so le 3 - 2 - 3 - 2 - 3 căn giữa (13 nhân sự khớp tròn 5 hàng)
  const mobileRows = [];
  let mCursor = 0;
  let mRowIdx = 0;
  while (mCursor < membersList.length) {
    const rowSize = mRowIdx % 2 === 0 ? 3 : 2;
  // Mobile: chia hàng Ziczac #10: 3(trái) - 3(phải) - 3(trái) - 4(giữa) (13 nhân sự)
  const mobileZigzagRows = [
    { startIdx: 0, items: membersList.slice(0, 3), alignCls: 'justify-start' },
    { startIdx: 3, items: membersList.slice(3, 6), alignCls: 'justify-end' },
    { startIdx: 6, items: membersList.slice(6, 9), alignCls: 'justify-start' },
    { startIdx: 9, items: membersList.slice(9, 13), alignCls: 'justify-center' }
  ].filter(row => row.items.length > 0);

  // Desktop: chia hàng 5 - 5 - 3 căn trái
  const desktopRows = [];
  for (let i = 0; i < membersList.length; i += 5) {
    desktopRows.push({
      startIdx: i,
      items: membersList.slice(i, i + 5)
    });
  }

  const isPinStep = pm.step === 'pin' && Boolean(pm.selectedId);

  return `
    <style>
      .as-pin-sidebar-dark {
        background:
          radial-gradient(circle at 12% 10%, rgba(56, 202, 179, 0.18), transparent 48%),
          radial-gradient(circle at 88% 92%, rgba(251, 191, 36, 0.07), transparent 44%),
          linear-gradient(165deg, #0b0f17 0%, #111827 100%);
      }
      .as-pin-art-stroke {
        color: transparent;
        -webkit-text-stroke: 1.5px rgba(15, 23, 42, 0.13);
      }
      .as-pin-crew-tile {
        position: relative;
        border-radius: 6px;
        overflow: hidden;
        border: 0;
        background-color: transparent;
        box-shadow: 0 6px 16px -6px rgba(15, 23, 42, 0.28);
        transition: transform 0.14s ease, box-shadow 0.14s ease;
      }
      .as-pin-crew-tile:hover {
        transform: translateY(-2px);
        box-shadow: 0 14px 26px -10px rgba(15, 23, 42, 0.42), 0 0 0 2px rgba(15, 118, 110, 0.35);
      }
      .as-pin-crew-tile:active {
        transform: scale(0.96);
      }
      @keyframes asPinFadeSlide {
        from { opacity: 0; transform: translateY(6px); }
        to { opacity: 1; transform: translateY(0); }
      }
      .as-pin-fade {
        animation: asPinFadeSlide 0.18s ease-out both;
      }
    </style>

    <div
      style="font-family: 'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, sans-serif; padding-top: env(safe-area-inset-top); padding-bottom: env(safe-area-inset-bottom);"
      class="fixed inset-0 w-screen h-[100dvh] z-50 flex flex-col md:grid md:grid-cols-[360px_minmax(0,1fr)] lg:grid-cols-[440px_minmax(0,1fr)] xl:grid-cols-[480px_minmax(0,1fr)] bg-[#0b0f17] overflow-hidden tabular-nums"
    >
      <!-- Sidebar trái (Desktop) / Header trên (Mobile) -->
      <aside class="as-pin-sidebar-dark relative z-10 text-white px-5 pt-5 pb-4 md:p-9 lg:p-12 flex flex-col justify-between gap-3.5 md:gap-6 border-b md:border-b-0 md:border-r border-slate-800 shrink-0">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-3 md:gap-3.5 min-w-0">
            <img
              data-brand-logo="true"
              src="${escapeHtml(logoSrc)}"
              onerror="this.onerror=null;this.src='${fallbackLogoSvg}';"
              alt="Action x Say"
              class="w-10 h-10 md:w-12 md:h-12 lg:w-14 lg:h-14 rounded-[8px] border border-white/15 object-cover shrink-0 bg-slate-900 shadow-sm"
            />
            <span class="text-[11.5px] md:text-[13px] font-extrabold uppercase tracking-[0.2em] text-[#38cab3] truncate">ACTION × SAY</span>
          </div>
        </div>

        <div class="space-y-1.5 md:space-y-4 md:my-auto">
          <div class="w-7 md:w-9 h-[2.5px] md:h-[3px] bg-[#38cab3]"></div>
          <h1 class="text-[20px] md:text-[34px] lg:text-[38px] font-black tracking-tight leading-[1.1] text-white">
            <span class="md:hidden">Chọn hồ sơ của bạn.</span>
            <span class="hidden md:inline">Chọn hồ sơ<br/>của bạn.</span>
          </h1>
          <p class="text-[11.5px] md:text-[13.5px] text-slate-300/80 leading-relaxed md:max-w-[320px]">
            Chạm trực tiếp vào avatar và nhập mã PIN để đăng nhập.
          </p>
        </div>

        <div class="hidden md:flex items-center justify-between pt-4 border-t border-white/10 text-[11.5px] text-slate-400">
          <span>Ekip ${membersList.length} thành viên</span>
          <button
            type="button"
            onclick="appActions.enterBackendPortal()"
            class="h-7 px-3 rounded-[5px] bg-white/10 hover:bg-white/15 border border-white/15 text-[11px] font-bold text-[#5eead4] cursor-pointer transition"
          >Admin →</button>
        </div>
      </aside>

      <!-- Vùng phải (Desktop) / Dưới (Mobile): Nền ảnh Máy quay + Viewfinder Corners + Chữ CREW 2 lớp -->
      <section style="${photoStageStyle}" class="relative flex-1 min-h-0 flex flex-col justify-between overflow-y-auto custom-scroll text-[#181a20]">
        <!-- 4 góc khung ngắm Viewfinder mảnh trên Desktop -->
        <span class="hidden md:block pointer-events-none absolute top-6 left-6 w-5 h-5 border-t-2 border-l-2 border-slate-900/20"></span>
        <span class="hidden md:block pointer-events-none absolute top-6 right-6 w-5 h-5 border-t-2 border-r-2 border-slate-900/20"></span>
        <span class="hidden md:block pointer-events-none absolute bottom-6 left-6 w-5 h-5 border-b-2 border-l-2 border-slate-900/20"></span>
        <span class="hidden md:block pointer-events-none absolute bottom-6 right-6 w-5 h-5 border-b-2 border-r-2 border-slate-900/20"></span>

        <!-- Dấu hiệu góc trên trái (Desktop) -->
        <div class="hidden md:flex pointer-events-none select-none absolute top-7 left-10 items-center gap-2 text-[10px] font-mono font-bold tracking-[0.22em] text-slate-900/35 uppercase">
          <span class="w-4 h-[1.5px] bg-[#0f766e]/50"></span>
          <span>CREW ROSTER // ${state.selectedYear || 2026}</span>
        </div>

        <!-- Cụm chữ CREW nghệ thuật 2 lớp -->
        <div class="pointer-events-none select-none absolute -right-2 md:right-12 bottom-7 md:bottom-5 leading-none tracking-tighter">
          <div class="relative">
            <span class="block text-[74px] md:text-[156px] lg:text-[184px] font-black uppercase text-slate-900/[0.048]">CREW</span>
            <span class="as-pin-art-stroke absolute -top-2 -left-1.5 md:-top-3.5 md:-left-2.5 text-[74px] md:text-[156px] lg:text-[184px] font-black uppercase">CREW</span>
          </div>
        </div>

        <div class="relative z-10 flex-1 flex flex-col justify-center md:items-center px-5 md:px-10 py-4 md:py-10">
          <!-- Khung kính mờ cố định kích thước trên Desktop để không bị nhảy size khi chuyển sang bước nhập PIN -->
          <div class="w-full md:w-[554px] lg:w-[630px] xl:w-[670px] md:min-h-[396px] lg:min-h-[446px] xl:min-h-[472px] flex flex-col md:bg-white/60 md:backdrop-blur-md md:border md:border-white/80 md:rounded-[12px] md:px-7 md:py-6 lg:px-8 lg:py-7 md:shadow-[0_24px_60px_-24px_rgba(15,23,42,0.18)]">
            ${isPinStep ? renderInlinePinHtml() : `
              <!-- Thanh tiêu đề nhỏ phía trên lưới (chỉ hiện trên Desktop) -->
              <div class="hidden md:flex items-center justify-between gap-4 pb-4 mb-4 border-b border-slate-900/10">
                <div class="flex items-center gap-2">
                  <span class="w-2 h-2 rounded-full bg-[#0f766e]"></span>
                  <span class="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#181a20]">Danh sách nhân sự</span>
                </div>
                <span class="text-[11px] font-semibold text-slate-500">${membersList.length} hồ sơ</span>
              </div>

              <!-- Mobile: xếp Ziczac #10 (3 trái - 3 phải - 3 trái - 4 giữa), bỏ nút Admin -->
              <div class="flex md:hidden flex-col gap-2.5 w-full max-w-[336px] mx-auto">
                ${mobileZigzagRows.map(row => `
                  <div class="flex items-center ${row.alignCls} gap-2.5 w-full">
                    ${row.items.map((m, idx) => renderMemberTile(m, row.startIdx + idx, 'w-[74px] h-[74px]')).join('')}
                  </div>
                `).join('')}
              </div>

              <!-- Desktop: lưới 5-5-3 căn trái -->
              <div class="hidden md:flex flex-col gap-3.5 lg:gap-4 w-fit my-auto">
                ${desktopRows.map(row => `
                  <div class="flex items-center gap-3.5 lg:gap-4">
                    ${row.items.map((m, idx) => renderMemberTile(m, row.startIdx + idx, 'w-[88px] h-[88px] lg:w-[100px] lg:h-[100px] xl:w-[108px] xl:h-[108px]')).join('')}
                  </div>
                `).join('')}
              </div>
            `}
          </div>
        </div>

        <!-- Chân trang Mobile gọn sạch -->
        <div class="md:hidden relative z-10 px-5 py-3 border-t border-slate-900/10 flex items-center justify-between text-[10.5px] text-slate-600 font-medium shrink-0">
          <span>Ekip ${membersList.length} thành viên</span>
        </div>
      </section>
    </div>
  `;
}

function renderSwitchHtml({ checked = false, onclick = '', label = '', activeBg = 'bg-[#38cab3]' }) {
  return `
    <button
      type="button"
      role="switch"
      aria-checked="${checked ? 'true' : 'false'}"
      onclick="${onclick}"
      class="inline-flex items-center gap-1.5 cursor-pointer select-none shrink-0 bg-transparent border-0 p-0"
    >
      ${label ? `<span class="text-[10.5px] ${checked ? 'text-[#181a20] font-semibold' : 'text-slate-500 font-medium'}">${escapeHtml(label)}</span>` : ''}
      <span class="relative inline-flex items-center w-7 h-4 rounded-full transition-colors ${checked ? activeBg : 'bg-[#cbd5e1]'}">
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
  const savedAvatars = readSavedAvatarsMap();

  const sortedMembers = [...(state.members || [])].sort((a, b) =>
    String(a?.name || '').localeCompare(String(b?.name || ''), 'vi')
  );
  const alphaOrderMap = new Map(sortedMembers.map((m, idx) => [m.id, idx]));
  const selectedIds = [...(f.memberIds || [])].sort(
    (a, b) => (alphaOrderMap.get(a) ?? 999) - (alphaOrderMap.get(b) ?? 999)
  );
  const conflictCount = selectedIds.filter(mid => (busyMap[mid] || []).length > 0).length;
  const externalCrewList = Array.isArray(f.externalCrew) ? f.externalCrew : [];
  const desktopCols = Math.max(2, (sortedMembers.length || 13) + 1);

  const sidebarHtml = `
    <aside class="as-form-landscape-aside bg-[#f6f7f9] border-b md:border-b-0 md:border-r border-[#dce2ea] p-3.5 flex flex-col gap-2.5 md:gap-3">
      ${f.error ? `
        <div class="px-2.5 py-1.5 rounded-[5px] bg-[#fff1f2] border border-[#fda4af] text-[#be123c] font-semibold text-[10.5px] flex items-center gap-1.5">
          <span class="shrink-0">${M_SVG.warn}</span>
          <span class="truncate">${escapeHtml(f.error)}</span>
        </div>
      ` : ''}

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
            <input type="checkbox" ${f.hidePartner ? 'checked' : ''} onchange="appActions.updateFormField('hidePartner', this.checked)" class="rounded accent-[#181a20]" />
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

      <div class="pt-2.5 border-t border-[#e5e7eb] space-y-1.5">
        <div class="flex items-center justify-between gap-2">
          <span class="text-[10.5px] font-bold text-[#181a20]">Thời gian (${activeDates.length} ngày)</span>
          ${renderSwitchHtml({
            checked: isSplit,
            onclick: `appActions.setFormDateMode('${isSplit ? 'range' : 'split'}')`,
            label: 'Cách ngày',
            activeBg: 'bg-[#38cab3]'
          })}
        </div>

        ${isSplit ? renderSplitMiniCalendarHtml(f) : `
          <div class="grid grid-cols-2 gap-1.5">
            <label
              title="Chọn ngày bắt đầu"
              class="relative flex items-stretch h-8 rounded-[5px] border border-[#dce2ea] hover:border-[#94a3b8] focus-within:border-[#181a20] bg-white overflow-hidden min-w-0 cursor-pointer transition select-none"
            >
              <span class="px-1.5 bg-[#f1f4f9] border-r border-[#dce2ea] text-[9.5px] font-bold uppercase text-slate-500 flex items-center shrink-0">Từ</span>
              <span class="flex-1 min-w-0 px-1.5 flex items-center justify-between gap-1">
                <span class="text-[11px] font-bold text-[#181a20] tracking-tight tabular-nums whitespace-nowrap">${escapeHtml(formatIsoToDmy(f.startDate))}</span>
                ${M_SVG.calendar}
              </span>
              <input
                type="date"
                aria-label="Từ ngày"
                value="${escapeHtml(f.startDate || '')}"
                onchange="appActions.updateFormField('startDate', this.value)"
                class="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
              />
            </label>

            <label
              title="Chọn ngày kết thúc"
              class="relative flex items-stretch h-8 rounded-[5px] border border-[#dce2ea] hover:border-[#94a3b8] focus-within:border-[#181a20] bg-white overflow-hidden min-w-0 cursor-pointer transition select-none"
            >
              <span class="px-1.5 bg-[#f1f4f9] border-r border-[#dce2ea] text-[9.5px] font-bold uppercase text-slate-500 flex items-center shrink-0">Đến</span>
              <span class="flex-1 min-w-0 px-1.5 flex items-center justify-between gap-1">
                <span class="text-[11px] font-bold text-[#181a20] tracking-tight tabular-nums whitespace-nowrap">${escapeHtml(formatIsoToDmy(f.endDate || f.startDate))}</span>
                ${M_SVG.calendar}
              </span>
              <input
                type="date"
                aria-label="Đến ngày"
                min="${escapeHtml(f.startDate || '')}"
                value="${escapeHtml(f.endDate || f.startDate || '')}"
                onchange="appActions.updateFormField('endDate', this.value)"
                class="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
              />
            </label>
          </div>
        `}
      </div>

      <div class="space-y-1">
        <label class="block text-[10.5px] font-semibold text-slate-600">Chủ show</label>
        <select onchange="appActions.updateFormField('ownerId', this.value)" class="w-full h-8 px-2.5 rounded-[5px] bg-white border border-[#dce2ea] focus:border-[#181a20] text-[11px] font-semibold text-[#181a20] focus:outline-none">
          ${sortedMembers.map(m => `<option value="${escapeHtml(m.id)}" ${f.ownerId === m.id ? 'selected' : ''}>${escapeHtml(m.name)}</option>`).join('')}
        </select>
      </div>

      <div class="hidden md:block mt-auto p-2.5 rounded-[5px] bg-white border border-[#dce2ea] space-y-1 text-[10.5px]">
        <div class="flex items-center justify-between text-slate-600">
          <span>Tổng thời lượng</span>
          <span class="font-bold text-[#181a20]">${activeDates.length} ngày</span>
        </div>
        <div class="flex items-center justify-between text-slate-600">
          <span>Nhân sự</span>
          <span class="font-bold text-[#181a20]">${selectedIds.length} NS${externalCrewList.length ? ` + ${externalCrewList.length} CTV` : ''}</span>
        </div>
        ${conflictCount > 0 ? `
          <div class="flex items-center justify-between text-[#be123c] font-semibold">
            <span>Trạng thái</span>
            <span class="px-1.5 py-0.5 rounded-[4px] bg-[#fff1f2] border border-[#fda4af] text-[9.5px] font-bold">Trùng ${conflictCount} người</span>
          </div>
        ` : `
          <div class="flex items-center justify-between text-slate-400">
            <span>Trạng thái</span>
            <span class="font-semibold text-[#0f766e]">Sẵn sàng</span>
          </div>
        `}
      </div>
    </aside>
  `;

  const avatarItemsHtml = sortedMembers.map(m => {
    const picked = selectedIds.includes(m.id);
    const busyShows = busyMap[m.id] || [];
    const hasConflict = busyShows.length > 0;
    const prof = state.memberProfiles?.[m.id] || {};
    const av = prof.avatarUrl || prof.avatar || savedAvatars[m.id] || '';
    const bg = m.bg || '#334155';
    const text = m.text || '#ffffff';
    const shortName = getShortMemberLabel(m.name);

    return `
      <button
        type="button"
        onclick="appActions.toggleFormMember('${escapeHtml(m.id)}')"
        title="${escapeHtml(m.name)}${hasConflict ? ` (Trùng: ${escapeHtml(busyShows.join(', '))})` : ''}"
        class="group flex flex-col items-center gap-1 cursor-pointer bg-transparent border-0 p-0.5 min-w-0 focus:outline-none"
      >
        <span
          style="${av ? '' : (picked ? `background:${bg};color:${text};` : `background:#f1f5f9;color:#334155;`)}"
          class="relative inline-flex items-center justify-center w-[31px] h-[31px] md:w-[32px] md:h-[32px] rounded-[5px] text-[10px] font-bold transition-all ${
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
      onclick="appActions.addExternalCrewDraft()"
      title="Thêm CTV / nhân sự ngoài"
      class="group flex flex-col items-center gap-1 cursor-pointer bg-transparent border-0 p-0.5 min-w-0 focus:outline-none"
    >
      <span class="relative inline-flex items-center justify-center w-[31px] h-[31px] md:w-[32px] md:h-[32px] rounded-[5px] border border-dashed transition-all ${
        externalCrewList.length > 0
          ? 'border-[#0f766e] bg-[#f0fdfa] text-[#0f766e]'
          : 'border-[#94a3b8] bg-[#f8f9fa] text-slate-500 group-hover:border-[#181a20] group-hover:text-[#181a20] group-hover:bg-white'
      }">
        ${M_SVG.plus}
        ${externalCrewList.length > 0 ? `
          <span class="absolute -top-1 -right-1 min-w-[14px] h-3.5 px-1 rounded-full bg-[#0f766e] text-white border-[1.5px] border-white text-[8.5px] font-bold flex items-center justify-center shadow-xs">${externalCrewList.length}</span>
        ` : ''}
      </span>
      <span class="text-[9px] leading-none truncate w-full text-center transition-colors ${externalCrewList.length > 0 ? 'text-[#0f766e] font-bold' : 'text-slate-500 group-hover:text-[#181a20] font-medium'}">CTV</span>
    </button>
  `;

  const hasAnyCrew = selectedIds.length > 0 || externalCrewList.length > 0;
  const detailCardsHtml = !hasAnyCrew ? `
    <div class="py-4 px-3 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] text-center text-[11px] text-slate-500">
      Chạm vào Avatar bên trên để chọn nhân sự hoặc bấm <b>+ CTV</b> để thêm freelancer.
    </div>
  ` : selectedIds.map(mid => {
    const m = getMember(mid);
    const prof = state.memberProfiles?.[mid] || {};
    const av = prof.avatarUrl || prof.avatar || savedAvatars[mid] || '';
    const curRoles = Array.isArray(f.roles?.[mid]) ? f.roles[mid] : [];
    const busyShows = busyMap[mid] || [];
    const memDates = Array.isArray(f.memberDates?.[mid]) && f.memberDates[mid].length > 0
      ? f.memberDates[mid].filter(d => activeDates.includes(d))
      : activeDates;
    const isPartialDays = activeDates.length > 1 && memDates.length < activeDates.length;
    const isDateOpen = activeDates.length > 1 && (f.memberDateOpen?.[mid] !== undefined ? Boolean(f.memberDateOpen[mid]) : isPartialDays);

    return `
      <div class="rounded-[6px] border ${busyShows.length > 0 ? 'border-[#fda4af] bg-[#fff1f2]/25' : 'border-[#dce2ea] bg-white'} overflow-hidden shadow-[0_1px_2px_rgba(24,26,32,0.03)] transition hover:border-[#cbd5e1]">
        <div class="flex items-stretch min-w-0">
          <div
            style="${av ? '' : `background: linear-gradient(145deg, ${m.bg || '#334155'} 0%, #181a20 145%);`}"
            class="relative w-11 sm:w-[52px] shrink-0 flex items-center justify-center select-none overflow-hidden"
          >
            ${av ? `
              <img src="${escapeHtml(av)}" alt="${escapeHtml(m.name)}" class="w-full h-full object-cover" />
            ` : `
              <span class="absolute inset-0 opacity-15 pointer-events-none" style="background-image: repeating-linear-gradient(-45deg, #ffffff 0px, #ffffff 1px, transparent 1px, transparent 7px);"></span>
              <span style="color:${m.text || '#ffffff'}" class="relative z-10 text-[12px] sm:text-[13px] font-extrabold tracking-tight drop-shadow-xs">${escapeHtml(getMemberInitials(m))}</span>
            `}
            ${busyShows.length > 0 ? `<span title="Trùng lịch" class="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#fb7185] ring-2 ring-white/80 z-10"></span>` : ''}
          </div>

          <div class="flex-1 min-w-0 px-2 sm:px-2.5 py-1.5 sm:py-2 flex flex-col justify-between gap-1.5">
            <div class="flex items-center justify-between gap-1.5 min-w-0">
              <div class="flex items-center gap-1.5 min-w-0 flex-1">
                <span class="font-extrabold text-[12px] text-[#181a20] tracking-tight leading-tight shrink-0">${escapeHtml(m.name)}</span>
                ${isPartialDays ? `<span class="px-1.5 py-[2px] rounded-[4px] bg-[#f0fdfa] border border-[#99f6e4] text-[#0f766e] text-[9px] font-bold leading-none shrink-0">${memDates.length}/${activeDates.length}d</span>` : ''}
                ${busyShows.length > 0 ? `
                  <span title="Trùng lịch: ${escapeHtml(busyShows.join(', '))}" class="px-1.5 py-[2px] rounded-[4px] bg-[#fff1f2] border border-[#fda4af] text-[#be123c] text-[9px] font-semibold leading-none inline-flex items-center gap-1 min-w-0 truncate">
                    <span class="shrink-0">${M_SVG.warn}</span>
                    <span class="truncate">Trùng: ${escapeHtml(busyShows.join(', '))}</span>
                  </span>
                ` : (isPartialDays && !isDateOpen ? `<span class="text-[9.5px] font-semibold text-slate-500 truncate">${escapeHtml(formatShowDatesSmart({ activeDates: memDates }))}</span>` : '')}
              </div>

              <div class="flex items-center gap-1.5 shrink-0">
                ${activeDates.length > 1 ? renderSwitchHtml({
                  checked: isDateOpen,
                  onclick: `appActions.toggleMemberDateSwitch('${escapeHtml(mid)}', ${!isDateOpen})`,
                  label: 'Đổi ngày',
                  activeBg: 'bg-[#22252f]'
                }) : ''}
                <button type="button" onclick="appActions.toggleFormMember('${escapeHtml(mid)}')" title="Bỏ chọn ${escapeHtml(m.name)}" class="w-5 h-5 rounded-[4px] bg-transparent hover:bg-[#ffe4e6] text-slate-400 hover:text-[#be123c] text-[10px] font-bold inline-flex items-center justify-center cursor-pointer transition">✕</button>
              </div>
            </div>

            <div class="flex items-center gap-1 flex-wrap">
              ${(ROLE_OPTIONS || []).map(r => {
                const roleId = typeof r === 'string' ? r : r.id;
                const roleLabel = stripLeadingEmoji(typeof r === 'string' ? r : r.label);
                const active = curRoles.includes(roleId);
                return `<button type="button" onclick="appActions.toggleMemberRole('${escapeHtml(mid)}', '${escapeHtml(roleId)}')" class="h-[21px] px-1.5 sm:px-2 rounded-[4px] border text-[9.5px] sm:text-[10px] leading-none whitespace-nowrap cursor-pointer transition inline-flex items-center justify-center ${active ? 'bg-[#38cab3] text-[#181a20] border-[#38cab3] font-bold' : 'bg-[#f4f6f9] text-slate-600 border-[#e2e8f0] hover:bg-white font-medium'}">${escapeHtml(roleLabel)}</button>`;
              }).join('')}
            </div>
          </div>
        </div>

        ${isDateOpen ? `
          <div class="px-2.5 py-1.5 bg-[#f8f9fa] border-t border-[#eaedf1] flex flex-wrap items-center gap-1">
            <span class="text-[9.5px] font-bold uppercase tracking-wide text-slate-400 mr-1">Ngày đi</span>
            ${activeDates.map(iso => {
              const on = memDates.includes(iso);
              return `<button type="button" onclick="appActions.toggleMemberDateInForm('${escapeHtml(mid)}', '${iso}')" class="h-[20px] px-1.5 rounded-[4px] border text-[9.5px] cursor-pointer transition ${on ? 'bg-[#22252f] text-white border-[#22252f] font-bold' : 'bg-white text-slate-400 border-[#dce2ea] line-through font-medium'}">${escapeHtml(formatDayMonth(iso))}</button>`;
            }).join('')}
          </div>
        ` : ''}
      </div>
    `;
  }).join('');

  const externalCrewCardsHtml = externalCrewList.map((ext, idx) => {
    const extRoles = Array.isArray(ext?.roles) ? ext.roles : [];
    return `
      <div class="rounded-[6px] border border-dashed border-[#94a3b8] bg-white overflow-hidden shadow-[0_1px_2px_rgba(24,26,32,0.03)] transition hover:border-[#64748b]">
        <div class="flex items-stretch min-w-0">
          <div class="relative w-11 sm:w-[52px] shrink-0 flex flex-col items-center justify-center select-none overflow-hidden bg-[#f1f5f9] border-r border-dashed border-[#cbd5e1] text-slate-600">
            <span class="text-[10.5px] sm:text-[11px] font-extrabold tracking-tight leading-none">CTV</span>
            <span class="text-[8.5px] font-bold text-slate-400 mt-0.5">#${idx + 1}</span>
          </div>
          <div class="flex-1 min-w-0 px-2 sm:px-2.5 py-1.5 sm:py-2 flex flex-col justify-between gap-1.5">
            <div class="flex items-center justify-between gap-1.5 min-w-0">
              <input
                type="text"
                value="${escapeHtml(ext?.name || '')}"
                oninput="appActions.updateExternalCrewName(${idx}, this.value)"
                placeholder="Nhập tên CTV / freelancer..."
                class="flex-1 min-w-0 h-6 px-2 rounded-[4px] bg-[#f8f9fa] focus:bg-white border border-[#dce2ea] focus:border-[#181a20] text-[11px] font-bold text-[#181a20] focus:outline-none"
              />
              <button type="button" onclick="appActions.removeExternalCrewDraft(${idx})" title="Xóa CTV" class="w-5 h-5 rounded-[4px] bg-transparent hover:bg-[#ffe4e6] text-slate-400 hover:text-[#be123c] text-[10px] font-bold inline-flex items-center justify-center cursor-pointer transition shrink-0">✕</button>
            </div>
            <div class="flex items-center gap-1 flex-wrap">
              ${(ROLE_OPTIONS || []).map(r => {
                const roleId = typeof r === 'string' ? r : r.id;
                const roleLabel = stripLeadingEmoji(typeof r === 'string' ? r : r.label);
                const active = extRoles.includes(roleId);
                return `<button type="button" onclick="appActions.toggleExternalCrewRole(${idx}, '${escapeHtml(roleId)}')" class="h-[21px] px-1.5 sm:px-2 rounded-[4px] border text-[9.5px] sm:text-[10px] leading-none whitespace-nowrap cursor-pointer transition inline-flex items-center justify-center ${active ? 'bg-[#38cab3] text-[#181a20] border-[#38cab3] font-bold' : 'bg-[#f4f6f9] text-slate-600 border-[#e2e8f0] hover:bg-white font-medium'}">${escapeHtml(roleLabel)}</button>`;
              }).join('')}
            </div>
          </div>
        </div>
      </div>
    `;
  }).join('');

  const workspaceHtml = `
    <section class="as-form-landscape-work bg-white p-3.5 sm:p-4 space-y-3 min-w-0">
      <div class="space-y-2">
        <div class="flex items-center justify-between gap-2">
          <span class="text-[11px] font-bold text-[#181a20]">Nhân sự tham gia (${selectedIds.length}${externalCrewList.length ? ` + ${externalCrewList.length} CTV` : ''})</span>
          <div class="flex items-center gap-1">
            <button type="button" onclick="appActions.selectOnlyMeInForm()" class="h-6 px-2 rounded-[4px] bg-[#f4f6f9] hover:bg-[#e5e9f0] border border-[#dce2ea] text-[10px] font-semibold text-[#181a20] cursor-pointer transition">Chỉ mình tôi</button>
            <button type="button" onclick="appActions.selectAllMembersInForm()" class="h-6 px-2 rounded-[4px] bg-[#f4f6f9] hover:bg-[#e5e9f0] border border-[#dce2ea] text-[10px] font-semibold text-[#181a20] cursor-pointer transition">Cả ekip</button>
          </div>
        </div>

        <style>@media (min-width: 768px) { .as-form-crew-grid { grid-template-columns: repeat(var(--as-crew-cols, 14), minmax(0, 1fr)) !important; } }</style>
        <div class="as-form-crew-grid grid grid-cols-7 gap-x-1 gap-y-2 md:gap-1" style="--as-crew-cols:${desktopCols};">
          ${avatarItemsHtml}${ctvTileHtml}
        </div>
      </div>

      <div class="space-y-1.5 pt-2.5 border-t border-[#eaedf1]">
        ${detailCardsHtml}${externalCrewCardsHtml}
      </div>
    </section>
  `;

  const bodyHtml = `
    <div class="flex flex-col md:grid md:grid-cols-[330px_minmax(0,1fr)] lg:grid-cols-[350px_minmax(0,1fr)] min-h-full">
      ${sidebarHtml}
      ${workspaceHtml}
    </div>
  `;

  const footerHtml = `
    <div class="flex items-center gap-2">
      <button type="button" onclick="appActions.closeFormModal()" class="h-8 px-4 rounded-[5px] bg-white hover:bg-slate-100 border border-[#dce2ea] text-[#181a20] font-semibold text-[11px] cursor-pointer transition shrink-0">Hủy</button>
      <button type="button" onclick="appActions.saveShowForm()" class="flex-1 h-8 rounded-[5px] ${isEdit ? 'bg-[#38cab3] hover:bg-[#2eb8a2] text-[#181a20]' : 'bg-[#e11d48] hover:bg-[#be123c] text-white'} font-bold text-[11.5px] cursor-pointer transition">
        ${isEdit ? 'Lưu thay đổi' : '⚡ Nổ Show Ngay'}
      </button>
    </div>
  `;

  return renderModalShellHtml({
    maxWidthCls: 'max-w-[1060px]',
    bodyNoPadding: true,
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
  const savedAvatars = readSavedAvatarsMap();
  const avatarSrc = prof.avatarUrl || prof.avatar || savedAvatars[uid] || '';
  const hidden = Boolean(state.vipInfoHidden);
  const isFlipped = Boolean(state.vipCardFlipped);
  const periodMode = state.vipLeaderboardPeriod === 'year' ? 'year' : 'month';
  const fullName = (state.officialLegalNames?.[uid] || prof.fullName || m.name || '').toUpperCase();
  const maskVal = (val) => (hidden ? '••••••••' : (val || '-'));
  const cardBg = m.bg || '#22252f';
  const cardText = m.text || '#ffffff';

  const activeShowsCount = (state.shows || []).filter(s =>
    s && !s.isCancelled && !s.isHold && (s.memberIds || []).includes(uid)
  ).length;

  const sortedAllMembers = [...(state.members || [])].sort((a, b) => (Number(a.order) || 99) - (Number(b.order) || 99));
  const myRankIdx = sortedAllMembers.findIndex(x => x.id === uid);
  const myRank = myRankIdx >= 0 ? myRankIdx + 1 : 1;

  const boardMembers = (state.members || []).map((mem, idx) => {
    const cnt = (state.shows || []).filter(s => {
      if (!s || s.isCancelled || s.isHold || !(s.memberIds || []).includes(mem.id) || !s.startDate) return false;
      const [y, mo] = String(s.startDate).split('-').map(Number);
      if (periodMode === 'year') return y === Number(state.selectedYear || 2026);
      return y === Number(state.selectedYear || 2026) && mo === Number(state.selectedMonth || (new Date().getMonth() + 1));
    }).length;
    return {
      id: mem.id,
      name: mem.name,
      bg: mem.bg || '#334155',
      text: mem.text || '#ffffff',
      order: Number(mem.order) || (idx + 1),
      count: cnt
    };
  }).sort((a, b) => b.count - a.count || a.order - b.order);

  const periodLabel = periodMode === 'year'
    ? `Năm ${state.selectedYear || 2026}`
    : `Tháng ${state.selectedMonth || (new Date().getMonth() + 1)}/${state.selectedYear || 2026}`;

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
          <input id="prof-title" type="text" value="${escapeHtml(prof.title || '')}" placeholder="Cam.Op" class="w-full h-8 px-2.5 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] text-[11px]" />
        </div>
      </div>
      <div class="grid grid-cols-2 gap-2">
        <div class="space-y-1">
          <label class="block text-[10px] font-bold uppercase text-slate-500">Ngân hàng (BIN)</label>
          <select id="prof-bank-bin" class="w-full h-8 px-2 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] text-[11px] font-semibold">
            ${[['970436','Vietcombank'],['970415','VietinBank'],['970418','BIDV'],['970407','Techcombank'],['970422','MB Bank'],['970416','ACB'],['970432','VPBank'],['970423','TPBank'],['970403','Sacombank'],['970441','VIB']].map(([bin, bName]) => `<option value="${bin}" ${(prof.bankBin || '970407') === bin ? 'selected' : ''}>${bName}</option>`).join('')}
          </select>
        </div>
        <div class="space-y-1">
          <label class="block text-[10px] font-bold uppercase text-slate-500">Số tài khoản</label>
          <input id="prof-bank-acc" type="text" value="${escapeHtml(prof.bankAcc || '')}" class="w-full h-8 px-2.5 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] text-[11px] font-semibold" />
        </div>
      </div>
    </div>
  ` : `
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
            ? `<img src="${escapeHtml(avatarSrc)}" alt="${escapeHtml(m.name)}" class="w-12 h-12 rounded-[6px] object-cover ring-2 ring-amber-400/70" />`
            : `<span style="background:${cardBg};color:${cardText}" class="w-12 h-12 rounded-[6px] text-xs font-black uppercase flex items-center justify-center ring-2 ring-amber-400/70">${escapeHtml(getMemberInitials(m))}</span>`
          }
          <button type="button" onclick="appActions.triggerVipAvatarUpload()" title="Đổi ảnh" class="w-5 h-5 rounded-[4px] bg-[#141821] text-amber-300 flex items-center justify-center absolute -bottom-1 -right-1 border border-amber-400/50 cursor-pointer">${M_SVG.camera}</button>
          <input id="vip-avatar-file-input" type="file" accept="image/*" onchange="appActions.handleVipAvatarUpload(this)" class="hidden" />
        </div>
        <div class="min-w-0 flex-1">
          <div class="font-black text-[14.5px] text-amber-50 uppercase tracking-tight truncate">${escapeHtml(fullName)}</div>
          <div class="text-[10.5px] text-amber-200/70 font-medium truncate">${escapeHtml(prof.title || 'Cam.Op')}</div>
          <div class="flex items-center gap-1.5 mt-1 flex-wrap">
            <span style="background:${cardBg};color:${cardText}" class="px-1.5 py-0.5 rounded-[4px] text-[9px] font-black uppercase">${escapeHtml(m.name)}</span>
            <span class="px-1.5 py-0.5 rounded-[4px] bg-white/10 border border-white/15 text-amber-200 font-mono text-[9px] font-bold">${activeShowsCount} SHOWS</span>
          </div>
        </div>
      </div>

      <div class="relative z-10 p-2.5 rounded-[6px] bg-black/35 border border-amber-400/25 flex items-center justify-between gap-2.5">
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

    <div class="${isFlipped ? 'block' : 'hidden'} p-3 rounded-[8px] bg-[#141821] text-white border border-amber-400/40 space-y-2.5">
      <div class="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
        <div class="min-w-0">
          <div class="font-black text-xs text-amber-300 uppercase tracking-tight truncate">BẢNG VÀNG THI ĐUA</div>
          <div class="text-[10px] text-slate-400 truncate">Action Media • Say Studios</div>
        </div>
        <button type="button" onclick="appActions.toggleVipCardFlip()" class="h-6 px-2 rounded-[4px] bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] font-bold text-white cursor-pointer shrink-0">
          ← Thẻ VIP
        </button>
      </div>

      <div class="flex items-center justify-between gap-1.5">
        <div class="inline-flex items-center gap-1 p-0.5 rounded-[5px] bg-slate-800 border border-slate-700">
          <button type="button" onclick="appActions.setVipLeaderboardPeriod('month')" class="h-5 px-2 rounded-[4px] text-[10px] font-bold cursor-pointer ${periodMode === 'month' ? 'bg-amber-400 text-slate-950' : 'text-slate-300'}">${escapeHtml(periodMode === 'year' ? `Tháng ${state.selectedMonth || (new Date().getMonth() + 1)}/${state.selectedYear || 2026}` : periodLabel)}</button>
          <button type="button" onclick="appActions.setVipLeaderboardPeriod('year')" class="h-5 px-2 rounded-[4px] text-[10px] font-bold cursor-pointer ${periodMode === 'year' ? 'bg-amber-400 text-slate-950' : 'text-slate-300'}">Năm ${state.selectedYear || 2026}</button>
        </div>
        <span class="text-[10px] font-mono text-slate-400">${(state.members || []).length} thành viên</span>
      </div>

      <div class="max-h-48 overflow-y-auto custom-scroll space-y-1 pr-0.5">
        ${boardMembers.map((item, idx) => {
          const rankNo = idx + 1;
          const isMe = item.id === uid;
          return `
            <div class="px-2.5 py-1.5 rounded-[5px] ${isMe ? 'bg-amber-400/15 border border-amber-400/40' : 'bg-[#1b212e] border border-slate-800'} flex items-center justify-between gap-2 text-[11px]">
              <div class="flex items-center gap-2 min-w-0">
                <span class="font-mono font-black text-[10px] w-5 text-center shrink-0 ${rankNo <= 3 ? 'text-amber-300' : 'text-slate-400'}">#${rankNo}</span>
                <span style="background:${item.bg};color:${item.text}" class="px-1.5 py-0.5 rounded-[4px] text-[9.5px] font-black uppercase truncate">${escapeHtml(item.name)}</span>
                ${rankNo === 1 ? `<span class="px-1.5 py-0.2 rounded bg-amber-400 text-slate-950 text-[8.5px] font-black uppercase shrink-0">MVP</span>` : ''}
              </div>
              <span class="font-mono font-black text-[#38cab3] shrink-0">${item.count} show</span>
            </div>
          `;
        }).join('')}
      </div>
    </div>

    <div class="p-2.5 rounded-[6px] bg-[#f8f9fa] border border-[#dce2ea] space-y-1.5 text-[11px]">
      <div class="flex items-center justify-between gap-1.5 pb-1.5 border-b border-[#eaedf1]">
        <div class="flex items-center gap-1">
          <span class="text-[10px] font-black uppercase text-slate-500">INFO</span>
          <button type="button" onclick="appActions.toggleVipInfoHidden()" class="h-5 px-1.5 rounded-[4px] bg-white border border-[#dce2ea] text-[9.5px] font-semibold text-slate-600 cursor-pointer">${hidden ? 'Hiện' : 'Ẩn'}</button>
        </div>
        <div class="flex items-center gap-1">
          <button type="button" onclick="appActions.copyVipInfoText()" class="h-6 px-2 rounded-[4px] bg-white hover:bg-slate-100 border border-[#dce2ea] text-[#22252f] text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer">${M_SVG.copy}<span>Copy</span></button>
          <button type="button" onclick="appActions.toggleEditCrewProfile(true)" class="h-6 px-2 rounded-[4px] bg-white hover:bg-slate-100 border border-[#dce2ea] text-[#22252f] text-[10px] font-bold cursor-pointer">Sửa</button>
          <button type="button" onclick="appActions.openSelfChangePinModal()" class="h-6 px-2 rounded-[4px] bg-white hover:bg-slate-100 border border-[#dce2ea] text-[#22252f] text-[10px] font-semibold cursor-pointer">Đổi PIN</button>
        </div>
      </div>
      <div class="flex justify-between gap-2"><span class="text-slate-500 shrink-0">CCCD</span><span class="font-mono font-semibold text-[#181a20] truncate">${escapeHtml(maskVal(prof.cccd))}</span></div>
      <div class="flex justify-between gap-2"><span class="text-slate-500 shrink-0">Ngày sinh</span><span class="font-mono font-semibold text-[#181a20] truncate">${escapeHtml(maskVal(prof.dob))}</span></div>
      <div class="flex justify-between gap-2"><span class="text-slate-500 shrink-0">Điện thoại</span><span class="font-mono font-semibold text-[#181a20] truncate">${escapeHtml(maskVal(prof.phone))}</span></div>
    </div>
  `;

  const footerHtml = state.isEditingCrewProfile ? `
    <div class="flex items-center gap-2">
      <button type="button" onclick="appActions.toggleEditCrewProfile(false)" class="px-3 py-2 rounded-[5px] bg-white border border-[#dce2ea] text-[11px] font-semibold cursor-pointer">Hủy</button>
      <button type="button" onclick="appActions.saveMyMemberProfile()" class="flex-1 py-2 rounded-[5px] bg-[#38cab3] text-[#181a20] font-bold text-[11px] cursor-pointer">Lưu Hồ Sơ</button>
    </div>
  ` : `
    <div class="grid grid-cols-2 gap-2">
      <button type="button" onclick="appActions.switchMemberFromVipCard()" class="py-2 px-2.5 rounded-[5px] bg-white hover:bg-slate-100 border border-[#dce2ea] text-[#22252f] text-[11px] font-bold cursor-pointer">Đổi Nhân Sự</button>
      <button type="button" onclick="appActions.logoutMember()" class="py-2 px-2.5 rounded-[5px] bg-[#fff1f2] hover:bg-[#ffe4e6] border border-[#fda4af] text-[#be123c] text-[11px] font-bold cursor-pointer">Đăng xuất</button>
    </div>
  `;

  return renderModalShellHtml({
    onBackdropClick: 'appActions.closeCrewPassModal()',
    maxWidthCls: 'max-w-sm',
    alwaysCenter: true,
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
    alwaysCenter: true,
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
      <select id="hold-owner-id" class="w-full h-8 px-2.5 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] text-[11px] font-semibold">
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
  ].join('\n');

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
    alwaysCenter: true,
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

  const prof = state.memberProfiles?.[state.currentUserId] || {};
  const bankHolderName = (state.officialLegalNames?.[state.currentUserId] || prof.fullName || dbm.ownerName || '').trim().toUpperCase();
  const qrUrl = prof.bankAcc ? buildVietQrUrl(prof.bankBin, prof.bankAcc) : '';
  const noAnim = Boolean(dbm._skipAnim);

  return `
    <div
      onclick="ownerActions.closeClientDebtBill()"
      style="font-family: 'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, sans-serif;${noAnim ? ' animation: none !important;' : ''}"
      class="as-backdrop-anim fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-3 sm:p-4 tabular-nums"
    >
      <div
        onclick="event.stopPropagation()"
        id="client-debt-bill-capture-area"
        ${noAnim ? 'style="animation: none !important;"' : ''}
        class="as-sheet-slide-up bg-white w-full max-w-2xl rounded-[8px] sm:rounded-[6px] border border-[#dce2ea] text-[11.5px] text-[#22252f] shadow-2xl flex flex-col max-h-[88dvh] overflow-hidden"
      >
        <div class="as-debt-bill-head flex items-center justify-between gap-2.5 px-4 py-2.5 bg-[#f4f6f9] border-b border-[#dce2ea] shrink-0">
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="w-[3.5px] h-7 rounded-[2px] bg-[#38cab3] shrink-0"></span>
            <div class="min-w-0">
              <h3 class="font-bold text-[13px] sm:text-[13.5px] text-[#181a20] leading-tight truncate">Công nợ khách hàng (${escapeHtml(dbm.periodLabel || '')})</h3>
              <p class="text-[10.5px] font-medium text-slate-500 mt-0.5 truncate">Phụ trách: <b class="text-[#181a20]">${escapeHtml(dbm.ownerName || '')}</b></p>
            </div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            ${(dbm.clients || []).length > 1 ? `
              <select
                onchange="ownerActions.setClientDebtFilter(this.value)"
                class="h-7 px-2 rounded-[5px] bg-white border border-[#dce2ea] text-[10.5px] font-semibold text-[#181a20] max-w-[165px] sm:max-w-[220px] focus:outline-none focus:border-[#38cab3]"
              >
                <option value="all" ${clientFilter === 'all' ? 'selected' : ''}>Tất cả khách (${(dbm.rows || []).length} show)</option>
                ${(dbm.clients || []).map(c => `<option value="${escapeHtml(c.key)}" ${clientFilter === c.key ? 'selected' : ''}>${escapeHtml(c.label)} (${c.count} show)</option>`).join('')}
              </select>
            ` : ''}
            <button
              type="button"
              onclick="ownerActions.closeClientDebtBill()"
              aria-label="Đóng"
              style="border-radius: 5px !important;"
              class="w-7 h-7 bg-white hover:bg-slate-100 border border-[#dce2ea] text-[#181a20] inline-flex items-center justify-center shrink-0 cursor-pointer transition"
            >${M_SVG.close}</button>
          </div>
        </div>

        <div class="as-debt-bill-body flex-1 min-h-0 flex flex-col p-3.5 sm:p-4 gap-3 overflow-hidden bg-white">
          <div class="as-debt-bill-left flex-1 min-h-0 flex flex-col gap-2.5 overflow-hidden">
            <div style="-webkit-overflow-scrolling: touch;" class="as-debt-bill-table-wrap flex-1 min-h-0 overflow-auto custom-scroll border border-[#dce2ea] rounded-[5px]">
              <table class="w-full min-w-[520px] border-collapse text-[10.5px]">
                <thead class="sticky top-0 bg-[#f1f4f9] text-[#22252f] font-bold border-b border-[#dce2ea]">
                  <tr>
                    <th class="py-1.5 px-2 text-left">Show / Khách</th>
                    <th class="py-1.5 px-2 text-left">Nội dung</th>
                    <th class="py-1.5 px-2 text-right">Báo giá</th>
                    <th class="py-1.5 px-2 text-right">Đã thu</th>
                    <th class="py-1.5 px-2 text-right">Còn lại</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-[#eaedf1] bg-white">
                  ${visibleRows.map(r => `
                    <tr>
                      <td class="py-1.5 px-2 font-semibold text-[#181a20]">${escapeHtml(r.dateLabel)} • ${escapeHtml(r.title)}</td>
                      <td class="py-1.5 px-1.5">
                        <input type="text" value="${escapeHtml(r.content || '')}" oninput="ownerActions.updateClientDebtRowContent('${escapeHtml(r.showId)}', this.value)" placeholder="Ghi nội dung..." class="w-full h-6 px-1.5 rounded-[4px] bg-[#f8f9fa] border border-[#eaedf1] text-[10.5px]" />
                      </td>
                      <td class="py-1.5 px-2 text-right font-semibold whitespace-nowrap">${Number(r.clientPrice || 0).toLocaleString('vi-VN')}đ</td>
                      <td class="py-1.5 px-2 text-right text-[#1d8f7d] font-semibold whitespace-nowrap">${Number(r.depositPaid || 0).toLocaleString('vi-VN')}đ</td>
                      <td class="py-1.5 px-2 text-right text-[#dc2626] font-bold whitespace-nowrap">${Number(r.remaining || 0).toLocaleString('vi-VN')}đ</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>

            <div class="p-2.5 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea] flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold shrink-0">
              <span>Báo giá: ${totalPrice.toLocaleString('vi-VN')}đ</span>
              <span class="text-[#1d8f7d]">Đã thu: ${totalPaid.toLocaleString('vi-VN')}đ</span>
              <span class="text-[#dc2626]">Còn nợ: ${totalRemaining.toLocaleString('vi-VN')}đ</span>
            </div>
          </div>

          <div class="as-debt-bill-right flex flex-col gap-2.5 shrink-0">
            ${qrUrl ? `
              <div class="as-debt-bill-qr flex items-center justify-between gap-2.5 p-2.5 sm:p-3 rounded-[6px] bg-[#f8f9fa] border border-[#dce2ea] shrink-0">
                <div class="text-[10.5px] sm:text-[11px] space-y-0.5 min-w-0">
                  <div class="font-bold text-[#181a20] uppercase whitespace-nowrap">Quét mã VietQR</div>
                  <div class="truncate text-slate-600">Ngân hàng: <b class="text-[#181a20]">${escapeHtml(getBankName(prof.bankBin))}</b></div>
                  <div class="truncate text-slate-600">Chủ TK: <b class="uppercase text-[#181a20]">${escapeHtml(bankHolderName)}</b></div>
                  <div class="truncate text-slate-600">Số TK: <b class="text-[#0f766e]">${escapeHtml(prof.bankAcc)}</b></div>
                </div>
                <img src="${qrUrl}" alt="VietQR" class="vietqr-img-el w-20 h-20 sm:w-24 sm:h-24 object-contain bg-white p-1 rounded-[5px] border border-[#dce2ea] shrink-0" />
              </div>
            ` : ''}

            <div style="padding-bottom: max(4px, env(safe-area-inset-bottom));" class="as-debt-bill-actions pt-2 border-t border-[#eaedf1] grid grid-cols-2 gap-2 shrink-0">
              <button type="button" onclick="ownerActions.captureClientDebtBill()" class="h-8 rounded-[5px] bg-[#f7b731] hover:bg-[#e5a620] text-[#181a20] font-bold text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer transition">${M_SVG.camera}<span>Xuất Ảnh Bill</span></button>
              <button type="button" onclick="ownerActions.copyClientDebtText()" class="h-8 rounded-[5px] bg-[#38cab3] hover:bg-[#2eb8a2] text-white font-bold text-[11px] cursor-pointer transition">Copy Gửi Khách</button>
            </div>
          </div>
        </div>
      </div>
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

  // Mã hóa dấu nháy đơn thành %27 để tránh lỗi cú pháp JS khi onerror kích hoạt
  const fallbackSvg = "data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 64 64%27%3E%3Crect width=%2764%27 height=%2764%27 rx=%2714%27 fill=%27%230f172a%27/%3E%3Ctext x=%2732%27 y=%2740%27 text-anchor=%27middle%27 font-family=%27Arial,sans-serif%27 font-weight=%27900%27 font-size=%2722%27 fill=%27%23fbbf24%27%3EA%C3%97S%3C/text%3E%3C/svg%3E";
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
              onerror="this.onerror=null;this.src='${fallbackSvg}';"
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

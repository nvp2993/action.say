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

  const renderTileArt = (m, isPinView = false) => {
    const prof = state.memberProfiles?.[m.id] || {};
    const av = prof.avatarUrl || prof.avatar || savedAvatars[m.id] || '';
    if (av) {
      return `<img src="${escapeHtml(av)}" alt="${escapeHtml(m.name)}" class="w-full h-full object-cover block" />`;
    }
    const bgTop = m.bg || '#334155';
    return `
      <div style="background: linear-gradient(160deg, ${bgTop} 0%, #090c12 135%); color: ${m.text || '#ffffff'};" class="w-full h-full flex items-center justify-center">
        <span class="${isPinView ? 'text-base' : 'text-[13px] sm:text-[16px]'} font-extrabold tracking-tight ${isPinView ? '' : '-mt-2'}">${escapeHtml(getMemberInitials(m))}</span>
      </div>
    `;
  };

  if (pm.step === 'pin' && pm.selectedId) {
    const m = getMember(pm.selectedId);

    const bodyHtml = `
      <div class="flex flex-col items-center text-center py-3 space-y-3 max-w-[260px] mx-auto">
        <div class="w-16 h-16 rounded-[6px] overflow-hidden border border-[#dce2ea] shadow-sm shrink-0">
          ${renderTileArt(m, true)}
        </div>
        <div class="space-y-0.5">
          <div class="font-extrabold text-[13.5px] text-[#181a20] uppercase">${escapeHtml(m.name)}</div>
          <div class="text-[11px] text-slate-500">Chạm ô dưới để nhập mã PIN 4 số</div>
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
          class="w-36 h-10 text-center tracking-[0.45em] text-base font-bold bg-white border border-[#dce2ea] rounded-[6px] text-[#181a20] focus:outline-none focus:border-[#38cab3]"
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
      footerHtml
    });
  }

  const renderMemberTile = (m, idx) => {
    const glowHex = String(m.bg || '#38cab3').replace(/'/g, '');
    return `
      <button
        type="button"
        onmouseenter="const g=document.getElementById('as-pin-ambient-glow');if(g)g.style.background='radial-gradient(circle at 72% 48%, ${glowHex}66, transparent 58%)';"
        onfocus="const g=document.getElementById('as-pin-ambient-glow');if(g)g.style.background='radial-gradient(circle at 72% 48%, ${glowHex}66, transparent 58%)';"
        onclick="appActions.chooseMemberForPin('${escapeHtml(m.id)}')"
        class="as-pin-tile aspect-square cursor-pointer text-left group"
      >
        ${renderTileArt(m, false)}
        <span class="pointer-events-none absolute top-1 left-1 px-1 py-[1px] rounded-[3px] bg-black/50 text-white/85 group-hover:text-[#5eead4] text-[7px] sm:text-[7.5px] font-mono font-bold leading-none transition-colors">#${String(idx + 1).padStart(2, '0')}</span>
        <div class="pointer-events-none absolute inset-x-0 bottom-0 pt-5 sm:pt-6 pb-1 sm:pb-1.5 px-1.5 bg-gradient-to-t from-black/85 via-black/40 to-transparent">
          <span class="block text-[9px] sm:text-[10.5px] font-extrabold text-white tracking-tight truncate">${escapeHtml(m.name)}</span>
        </div>
      </button>
    `;
  };

  const row1 = membersList.slice(0, 5);
  const row2 = membersList.slice(5, 10);
  const row3 = membersList.slice(10);

  return `
    <style>
      .as-pin-backdrop {
        background:
          radial-gradient(circle at 80% 15%, rgba(56, 202, 179, 0.14), transparent 45%),
          linear-gradient(to right, rgba(15, 23, 42, 0.03) 1px, transparent 1px),
          linear-gradient(to bottom, rgba(15, 23, 42, 0.03) 1px, transparent 1px),
          #eef1f5;
        background-size: 100% 100%, 28px 28px, 28px 28px, 100% 100%;
      }
      .as-pin-seamless-bg {
        background:
          radial-gradient(circle at 8% 12%, rgba(56, 202, 179, 0.18), transparent 42%),
          linear-gradient(108deg, #090c12 0%, #0f1520 32%, #1d2636 62%, #2c384e 100%);
        position: relative;
        overflow: hidden;
      }
      .as-pin-ambient-glow {
        position: absolute;
        inset: 0;
        pointer-events: none;
        opacity: 0.72;
        transition: background 0.35s ease, opacity 0.25s ease;
        background: radial-gradient(circle at 72% 48%, rgba(56, 202, 179, 0.28), transparent 56%);
      }
      .as-pin-roster-grid:hover .as-pin-tile:not(:hover) {
        opacity: 0.62;
        filter: saturate(0.75);
        transform: scale(0.985);
      }
      .as-pin-tile {
        position: relative;
        border-radius: 6px;
        overflow: hidden;
        border: 1px solid rgba(255, 255, 255, 0.14);
        box-shadow: 0 2px 6px -2px rgba(15, 23, 42, 0.28);
        transition: transform 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease, opacity 0.16s ease, filter 0.16s ease;
      }
      .as-pin-tile:hover {
        transform: translateY(-3px) scale(1.03);
        border-color: #38cab3;
        box-shadow: 0 14px 28px -12px rgba(15, 23, 42, 0.6), 0 0 0 1px rgba(56, 202, 179, 0.55);
        z-index: 10;
      }
      .as-pin-tile:active { transform: scale(0.96); }
    </style>

    <div
      style="font-family: 'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, sans-serif; padding-top: max(12px, env(safe-area-inset-top)); padding-bottom: max(12px, env(safe-area-inset-bottom));"
      class="as-backdrop-anim as-pin-backdrop fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto tabular-nums"
    >
      <div
        onmouseleave="const g=document.getElementById('as-pin-ambient-glow');if(g)g.style.background='radial-gradient(circle at 72% 48%, rgba(56, 202, 179, 0.28), transparent 56%)';"
        class="as-sheet-slide-up relative w-full max-w-[390px] sm:max-w-[920px] sm:min-h-[430px] rounded-[8px] border border-white/15 overflow-hidden shadow-2xl as-pin-seamless-bg text-white flex flex-col sm:grid sm:grid-cols-[290px_minmax(0,1fr)] sm:items-center p-3.5 sm:p-6 gap-3 sm:gap-6 my-auto"
      >
        <div id="as-pin-ambient-glow" class="as-pin-ambient-glow"></div>

        <!-- Watermark lớn chìm nền kiểu STANDBY -->
        <div class="pointer-events-none absolute -right-4 sm:-right-6 bottom-[-10px] sm:bottom-[-18px] text-[92px] sm:text-[158px] font-black leading-none tracking-tighter text-white/[0.06] select-none whitespace-nowrap">
          CREW
        </div>

        <!-- Cột trái / Header Mobile: Logo + Tiêu đề + Hướng dẫn -->
        <div class="relative z-10 flex flex-col justify-between sm:h-full gap-2.5 sm:gap-0 sm:py-1 shrink-0">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2 sm:gap-3 min-w-0">
              <img
                data-brand-logo="true"
                src="${escapeHtml(logoSrc)}"
                onerror="this.onerror=null;this.src='${fallbackLogoSvg}'"
                alt="Action x Say"
                class="w-8 h-8 sm:w-9 sm:h-9 rounded-[6px] border border-white/15 object-cover shrink-0 bg-slate-900"
              />
              <div class="text-[9.5px] sm:text-[10px] font-bold uppercase tracking-[0.16em] sm:tracking-[0.18em] text-[#38cab3] truncate">ACTION × SAY</div>
            </div>
            <button type="button" onclick="appActions.enterBackendPortal()" class="sm:hidden h-6 px-2.5 rounded-[5px] bg-white/10 hover:bg-white/15 border border-white/10 text-[10px] font-bold text-[#5eead4] cursor-pointer shrink-0 transition">Admin →</button>
          </div>

          <div class="space-y-1 sm:space-y-2.5 sm:my-auto sm:py-4">
            <div class="w-7 h-[2.5px] bg-[#38cab3]"></div>
            <h1 class="text-[18px] sm:text-[24px] font-black tracking-tight leading-[1.15] sm:leading-[1.12]">
              Chọn hồ sơ<br class="hidden sm:inline" /> của bạn.
            </h1>
            <p class="text-[11px] sm:text-[12px] text-slate-400 leading-snug sm:leading-relaxed">
              Chạm trực tiếp vào avatar để nhập mã PIN 4 số và mở khóa lịch quay.
            </p>
          </div>

          <div class="hidden sm:flex items-center justify-between gap-2 pt-3 border-t border-white/10 text-[10.5px] text-slate-400">
            <span>Ekip ${membersList.length} thành viên</span>
            <button type="button" onclick="appActions.enterBackendPortal()" class="h-6 px-2.5 rounded-[5px] bg-white/10 hover:bg-white/15 border border-white/10 text-[10px] font-bold text-[#5eead4] cursor-pointer transition">Admin →</button>
          </div>
        </div>

        <!-- Cột phải / Lưới 5-5-3 căn trái -->
        <div class="relative z-10 flex items-center justify-center w-full">
          <div class="as-pin-roster-grid relative z-10 flex flex-col gap-1.5 sm:gap-2.5 w-full max-w-[340px] sm:max-w-[490px] mx-auto">
            ${row1.length ? `<div class="grid grid-cols-5 gap-1.5 sm:gap-2.5 w-full">${row1.map((m, i) => renderMemberTile(m, i)).join('')}</div>` : ''}
            ${row2.length ? `<div class="grid grid-cols-5 gap-1.5 sm:gap-2.5 w-full">${row2.map((m, i) => renderMemberTile(m, i + 5)).join('')}</div>` : ''}
            ${row3.length ? `<div class="grid grid-cols-${Math.min(5, Math.max(1, row3.length))} gap-1.5 sm:gap-2.5 ${row3.length === 3 ? 'w-[60%]' : 'w-full'} self-start">${row3.map((m, i) => renderMemberTile(m, i + 10)).join('')}</div>` : ''}
          </div>
        </div>

        <!-- Chân modal Mobile -->
        <div class="sm:hidden relative z-10 pt-2.5 border-t border-white/10 flex items-center justify-between text-[10px] text-slate-400 shrink-0">
          <span>Ekip ${membersList.length} thành viên</span>
          <button type="button" onclick="appActions.enterBackendPortal()" class="font-bold text-slate-200 hover:text-white cursor-pointer">Admin →</button>
        </div>
      </div>
    </div>
  `;
}

function renderSwitchHtml({ checked = false, onclick = '', label = '', activeBg = 'bg-[#38cab3]' }) {
// ... existing code ...

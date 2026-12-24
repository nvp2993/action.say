import { state } from '../state/store.js';
import {
  escapeHtml,
  getMember,
  getTodayISO,
  formatDayMonth,
  getShowActiveDates,
  getShowDays,
  formatShowDatesSmart,
  showToast
} from '../utils/helpers.js';
import {
  getActiveNonCancelledShows,
  getVisiblePartnerText,
  saveHeroSocialToCloud
} from '../services/show.service.js';

const FALLBACK_LOGO_SVG = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%23141416'/%3E%3Ctext x='32' y='40' text-anchor='middle' font-family='Arial,sans-serif' font-weight='900' font-size='22' fill='%23fb923c'%3EA%C3%97S%3C/text%3E%3C/svg%3E";

// Danh sách kênh nhạc mặc định cho Studio Vinyl (hỗ trợ phát trực tiếp qua YouTube Embed)
const DEFAULT_VINYL_TRACKS = [
  {
    id: 'def_lofi_1',
    title: 'Lofi Hip Hop Radio — Dựng Đêm',
    artist: 'Action × Say · Beats to Edit',
    tag: 'Chill Dựng',
    url: 'https://www.youtube.com/watch?v=jfKfPfyJRdk',
    isDefault: true
  },
  {
    id: 'def_synth_2',
    title: 'Synthwave Radio — Chạy Deadline',
    artist: 'Action × Say · Late Night Cut',
    tag: 'Focus',
    url: 'https://www.youtube.com/watch?v=4xDzrJKXOOY',
    isDefault: true
  },
  {
    id: 'def_jazz_3',
    title: 'Coffee Shop Jazz — Sáng Nhẹ Nhàng',
    artist: 'Action × Say · Morning Vibe',
    tag: 'Cà Phê',
    url: 'https://www.youtube.com/watch?v=Dx5qFachd3A',
    isDefault: true
  }
];

// Danh sách gợi ý cho Góc Chill / Thư giãn
const CHILL_IDEAS = [
  { icon: 'fa-mug-hot', text: 'Làm ly cà phê sữa đá, ngồi tám chuyện gear mới cùng anh em.' },
  { icon: 'fa-battery-full', text: 'Sạc đầy pin máy, format thẻ nhớ, kiểm tra ND filter cho show kế tiếp.' },
  { icon: 'fa-bowl-food', text: 'Tranh thủ ngày trống rủ ekip làm bữa ăn ngon nạp lại năng lượng.' },
  { icon: 'fa-film', text: 'Cày một bộ phim điện ảnh hoặc xem MV mới để nạp cảm hứng góc máy.' },
  { icon: 'fa-person-walking', text: 'Rời màn hình dựng một chút, ra ngoài hít thở cho đỡ mỏi mắt.' }
];

// Thứ tự 7 chế độ Hero để xác định chiều trượt trái / phải
const HERO_MODE_ORDER = ['birthday', 'boom', 'notes', 'passport', 'vinyl', 'chill', 'show'];

// Biến cục bộ quản lý trình phát nhạc nổi (nằm ngoài #app để chuyển tab nhạc không bị tắt)
let _vinylPlayerActive = false;
let _vinylPlayerMinimized = false;
let _vinylCurrentTrackKey = '';

function isDarkModeActive() {
  if (typeof document !== 'undefined' && document.documentElement?.getAttribute('data-theme') === 'dark') {
    return true;
  }
  try {
    return localStorage.getItem('as_theme_mode_2026') === 'dark';
  } catch {
    return false;
  }
}

function getEffectiveLogoSrc() {
  const custom =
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

  if (
    custom &&
    (custom.startsWith('data:image/') ||
      custom.startsWith('http://') ||
      custom.startsWith('https://') ||
      custom.startsWith('./') ||
      custom.startsWith('/'))
  ) {
    return custom;
  }
  return './assets/logo.png';
}

function readSavedAvatarsMap() {
  try {
    return JSON.parse(localStorage.getItem('as_member_avatars_2026') || '{}') || {};
  } catch {
    return {};
  }
}

function getMemberInitials(m) {
  const parts = String(m?.name || m?.shortLabel || 'AS').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
  }
  return String(m?.shortLabel || m?.name || 'AS').slice(0, 2).toUpperCase();
}

/**
 * Tự tính màu chữ có độ tương phản cao trên nền avatar pastel/đậm
 */
function getContrastTextColor(hexColor) {
  const clean = String(hexColor || '').trim().replace('#', '');
  if (!/^[0-9a-fA-F]{3}$|^[0-9a-fA-F]{6}$/.test(clean)) return '#ffffff';
  const full = clean.length === 3
    ? clean.split('').map(c => c + c).join('')
    : clean;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luma > 0.64 ? '#14151a' : '#ffffff';
}

/**
 * Chuẩn hóa hiển thị tên địa điểm (viết hoa gọn các mã ngắn như SG, HCM)
 */
function formatLocationDisplay(raw) {
  const clean = String(raw || '').replace(/^⏳\s*GIỮ LỊCH:\s*/i, '').trim();
  if (!clean) return 'Chưa có địa điểm';
  if (/^(sg|hcm|tphcm|hn|dl|vt)$/i.test(clean)) return clean.toUpperCase();
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

function formatDateRangeShort(sh) {
  const dates = getShowActiveDates(sh);
  if (!dates.length) return formatDayMonth(sh?.startDate);
  if (dates.length === 1) return formatDayMonth(dates[0]);
  const first = dates[0].split('-').map(Number);
  const last = dates[dates.length - 1].split('-').map(Number);
  if (first[0] === last[0] && first[1] === last[1]) {
    return `${first[2]}–${last[2]}/${first[1]}`;
  }
  return `${first[2]}/${first[1]}–${last[2]}/${last[1]}`;
}

function addDaysIso(isoStr, delta) {
  const parts = String(isoStr || '').split('-').map(Number);
  if (parts.length !== 3) return isoStr;
  const dt = new Date(parts[0], parts[1] - 1, parts[2] + delta);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

function diffDaysIso(fromIso, toIso) {
  const a = new Date(`${fromIso}T00:00:00`).getTime();
  const b = new Date(`${toIso}T00:00:00`).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.round((b - a) / 86400000);
}

function getBellAlertsCount() {
  const uid = state.currentUserId;
  if (!uid) return 0;
  return (state.shows || []).filter(s =>
    s && s.isHold && !s.isPersonalBusy && !s.isCancelled &&
    (s.ownerId === uid || (s.memberIds || []).includes(uid))
  ).length;
}

/**
 * Tách thành viên có sinh nhật hôm nay dựa theo memberProfiles[id].dob
 */
function getBirthdayMembersToday(todayIso) {
  const [, tm, td] = String(todayIso || '').split('-').map(Number);
  if (!tm || !td) return [];
  return (state.members || []).filter(m => {
    const rawDob = String(state.memberProfiles?.[m.id]?.dob || '').trim();
    if (!rawDob) return false;
    const dmy = rawDob.match(/^(\d{1,2})[-/.](\d{1,2})/);
    if (dmy) return Number(dmy[1]) === td && Number(dmy[2]) === tm;
    const ymd = rawDob.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
    if (ymd) return Number(ymd[3]) === td && Number(ymd[2]) === tm;
    return false;
  });
}

/**
 * Lấy các show chính thức mới được tạo trong hôm nay (phục vụ thẻ Vừa Nổ Show)
 */
function getBoomShowsToday(todayIso) {
  return (state.shows || []).filter(sh => {
    if (!sh || sh.isCancelled || sh.isHold || sh.isPersonalBusy) return false;
    const ts = Number(sh.createdAt || 0);
    if (!ts) return false;
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return false;
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return iso === todayIso;
  }).sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
}

function formatTimeAgo(ts) {
  const diffMin = Math.max(1, Math.floor((Date.now() - Number(ts || 0)) / 60000));
  if (diffMin < 60) return `${diffMin} phút trước`;
  const h = Math.floor(diffMin / 60);
  if (h < 24) return `${h} giờ trước`;
  return 'Hôm nay';
}

/**
 * Hợp nhất danh sách nhạc anh em đóng góp + 3 kênh mặc định
 */
function getAllVinylTracks() {
  const custom = Array.isArray(state.heroSocial?.vinylTracks) ? state.heroSocial.vinylTracks : [];
  return [...custom, ...DEFAULT_VINYL_TRACKS];
}

/**
 * Phân tích link YouTube / Spotify để lấy URL Embed và nhãn nguồn sang trọng
 */
function parseMusicEmbedMeta(rawUrl) {
  const url = String(rawUrl || '').trim();
  if (!url) return { platform: 'link', label: 'Mở bản gốc', icon: 'fa-solid fa-arrow-up-right-from-square', embedUrl: '' };

  // YouTube watch / youtu.be / shorts / live
  const ytMatch = url.match(/(?:youtube\.com\/(?:watch\?v=|live\/|shorts\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  if (ytMatch) {
    return {
      platform: 'youtube',
      label: 'YouTube',
      icon: 'fa-brands fa-youtube',
      embedUrl: `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1&rel=0`
    };
  }

  // Spotify track / playlist / album / episode
  const spMatch = url.match(/open\.spotify\.com\/(?:intl-[a-z]+\/)?(track|playlist|album|episode)\/([a-zA-Z0-9]+)/);
  if (spMatch) {
    return {
      platform: 'spotify',
      label: 'Spotify',
      icon: 'fa-brands fa-spotify',
      embedUrl: `https://open.spotify.com/embed/${spMatch[1]}/${spMatch[2]}?utm_source=generator&theme=0`
    };
  }

  if (/soundcloud\.com/i.test(url)) {
    return { platform: 'soundcloud', label: 'SoundCloud', icon: 'fa-brands fa-soundcloud', embedUrl: '' };
  }

  return { platform: 'link', label: 'Mở bản gốc', icon: 'fa-solid fa-arrow-up-right-from-square', embedUrl: '' };
}

/**
 * Bắn pháo giấy nhẹ (canvas ngắn tự dọn dẹp)
 */
function fireHeroConfetti(originX, originY) {
  if (typeof document === 'undefined') return;
  let cv = document.getElementById('as-hero-confetti-cv');
  if (!cv) {
    cv = document.createElement('canvas');
    cv.id = 'as-hero-confetti-cv';
    cv.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:95;';
    document.body.appendChild(cv);
  }
  cv.width = window.innerWidth;
  cv.height = window.innerHeight;
  const ctx = cv.getContext('2d');
  if (!ctx) return;

  const cx = originX || window.innerWidth * 0.5;
  const cy = originY || window.innerHeight * 0.28;
  const colors = ['#f97316', '#ef4444', '#facc15', '#38bdf8', '#34d399', '#a855f7'];
  const parts = Array.from({ length: 48 }, (_, i) => {
    const a = Math.random() * Math.PI * 2;
    const s = 2.8 + Math.random() * 7.5;
    return {
      x: cx,
      y: cy,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - 3.6,
      size: 4 + Math.random() * 4.5,
      color: colors[i % colors.length],
      rot: Math.random() * 360,
      vr: (Math.random() - 0.5) * 14,
      life: 1
    };
  });

  function step() {
    ctx.clearRect(0, 0, cv.width, cv.height);
    let alive = false;
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.23;
      p.vx *= 0.99;
      p.rot += p.vr;
      p.life -= 0.018;
      if (p.life <= 0) {
        parts.splice(i, 1);
        continue;
      }
      alive = true;
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.translate(p.x, p.y);
      ctx.rotate((p.rot * Math.PI) / 180);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.62);
      ctx.restore();
    }
    if (alive) requestAnimationFrame(step);
    else cv.remove();
  }
  requestAnimationFrame(step);
}

/**
 * Mount / cập nhật trình phát nhạc nổi (độc lập ngoài #app để nhạc vẫn chạy khi đổi tab)
 */
function syncGlobalVinylPlayer(track) {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById('as-global-vinyl-player');

  if (!_vinylPlayerActive || !track) {
    if (existing) existing.remove();
    _vinylCurrentTrackKey = '';
    return;
  }

  const meta = parseMusicEmbedMeta(track.url);
  if (!meta.embedUrl) {
    if (existing) existing.remove();
    _vinylPlayerActive = false;
    _vinylCurrentTrackKey = '';
    if (track.url) {
      window.open(track.url, '_blank', 'noopener');
    }
    return;
  }

  const trackKey = `${track.id || track.title}|${meta.embedUrl}`;
  const isSpotify = meta.platform === 'spotify';

  if (existing && _vinylCurrentTrackKey === trackKey) {
    const bodyEl = existing.querySelector('[data-vp-body="1"]');
    const minBtn = existing.querySelector('[data-vp-min="1"]');
    if (bodyEl) bodyEl.style.display = _vinylPlayerMinimized ? 'none' : 'block';
    if (minBtn) minBtn.innerHTML = _vinylPlayerMinimized ? '<i class="fa-solid fa-chevron-up"></i>' : '<i class="fa-solid fa-chevron-down"></i>';
    return;
  }

  _vinylCurrentTrackKey = trackKey;
  if (existing) existing.remove();

  const wrap = document.createElement('div');
  wrap.id = 'as-global-vinyl-player';
  wrap.style.cssText = [
    'position:fixed',
    'right:14px',
    'bottom:calc(74px + env(safe-area-inset-bottom, 0px))',
    'z-index:55',
    'width:min(316px, calc(100vw - 28px))',
    'border-radius:16px',
    'overflow:hidden',
    'background:#15151b',
    'color:#f4f4f6',
    'border:1px solid rgba(255,255,255,0.14)',
    'box-shadow:0 20px 50px -16px rgba(0,0,0,0.75)',
    'font-family:var(--app-font)'
  ].join(';');

  wrap.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;background:rgba(255,255,255,0.05);border-bottom:1px solid rgba(255,255,255,0.08);">
      <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">
        <span style="width:22px;height:22px;border-radius:999px;background:linear-gradient(135deg,#fb923c,#ef4444);display:inline-flex;align-items:center;justify-content:center;font-size:10px;color:#fff;flex-shrink:0;">
          <i class="fa-solid fa-compact-disc fa-spin"></i>
        </span>
        <div style="min-width:0;line-height:1.2;">
          <div style="font-size:11px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(track.title)}</div>
          <div style="font-size:9.5px;color:#a1a1aa;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(track.artist || 'Studio Vinyl')}</div>
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:4px;flex-shrink:0;">
        <button type="button" onclick="window.asHomeHeroActions?.nextVinylTrack()" title="Bài tiếp" style="width:24px;height:24px;border-radius:7px;border:0;background:rgba(255,255,255,0.1);color:#fff;font-size:10px;cursor:pointer;">
          <i class="fa-solid fa-forward-step"></i>
        </button>
        <button type="button" data-vp-min="1" onclick="window.asHomeHeroActions?.toggleVinylMinimize()" title="Thu gọn / Mở rộng" style="width:24px;height:24px;border-radius:7px;border:0;background:rgba(255,255,255,0.1);color:#fff;font-size:10px;cursor:pointer;">
          <i class="fa-solid ${_vinylPlayerMinimized ? 'fa-chevron-up' : 'fa-chevron-down'}"></i>
        </button>
        <button type="button" onclick="window.asHomeHeroActions?.stopVinylPlayer()" title="Tắt nhạc" style="width:24px;height:24px;border-radius:7px;border:0;background:rgba(239,68,68,0.22);color:#fca5a5;font-size:10px;cursor:pointer;">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>
    </div>
    <div data-vp-body="1" style="display:${_vinylPlayerMinimized ? 'none' : 'block'};background:#0b0b0e;">
      <iframe
        src="${escapeHtml(meta.embedUrl)}"
        style="width:100%;height:${isSpotify ? '152px' : '168px'};border:0;display:block;"
        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
        loading="lazy"
      ></iframe>
    </div>
  `;

  document.body.appendChild(wrap);
}

/**
 * Đăng ký các action tương tác cho 7 chế độ Hero lên window
 */
if (typeof window !== 'undefined' && !window.__asHomeHeroActionsV3) {
  window.__asHomeHeroActionsV3 = true;

  window.asHomeHeroActions = {
    setMode(nextMode) {
      const prevMode = state.homeHeroMode || '';
      if (prevMode && prevMode !== nextMode) {
        const prevIdx = HERO_MODE_ORDER.indexOf(prevMode);
        const nextIdx = HERO_MODE_ORDER.indexOf(nextMode);
        state._heroSlideDir = nextIdx < prevIdx ? 'left' : 'right';
        if (prevMode !== 'show') state.homeHeroLastFunMode = prevMode;
      } else {
        state._heroSlideDir = '';
      }
      state.homeHeroMode = nextMode;
      window.renderApp?.();
    },
    pickHeroShow(idx) {
      state.homeHeroShowIdx = Number(idx) || 0;
      window.renderApp?.();
    },
    nextChillIdea() {
      state.homeChillIdx = ((Number(state.homeChillIdx) || 0) + 1) % CHILL_IDEAS.length;
      window.renderApp?.();
    },
    toggleCandles(ev) {
      state.homeBdayCandlesLit = state.homeBdayCandlesLit === false ? true : false;
      if (state.homeBdayCandlesLit === false) {
        fireHeroConfetti(ev?.clientX, ev?.clientY);
        showToast('Chúc điều ước tuổi mới thành hiện thực!');
      }
      window.renderApp?.();
    },
    async toggleHeroReact(bucketKey, reactKey, ev) {
      const uid = state.currentUserId;
      if (!uid) return;
      const social = (state.heroSocial && typeof state.heroSocial === 'object') ? state.heroSocial : {};
      const reactsMap = JSON.parse(JSON.stringify(social.reacts || {}));
      if (!reactsMap[bucketKey]) reactsMap[bucketKey] = {};
      if (!Array.isArray(reactsMap[bucketKey][reactKey])) reactsMap[bucketKey][reactKey] = [];

      const arr = reactsMap[bucketKey][reactKey];
      const idx = arr.indexOf(uid);
      if (idx >= 0) {
        arr.splice(idx, 1);
      } else {
        arr.push(uid);
        fireHeroConfetti(ev?.clientX, ev?.clientY);
      }
      await saveHeroSocialToCloud({ reacts: reactsMap });
      window.renderApp?.();
    },
    burstParty(ev) {
      fireHeroConfetti(ev?.clientX, ev?.clientY);
      showToast('Chúc mừng cả team nổ show!');
    },
    openNoteModal() {
      state.homeNoteModalOpen = true;
      window.renderApp?.();
      requestAnimationFrame(() => document.getElementById('as-hero-note-inp')?.focus());
    },
    closeNoteModal() {
      state.homeNoteModalOpen = false;
      window.renderApp?.();
    },
    async saveMyNote() {
      const uid = state.currentUserId;
      if (!uid) return;
      const text = String(document.getElementById('as-hero-note-inp')?.value || '').trim().slice(0, 48);
      const social = (state.heroSocial && typeof state.heroSocial === 'object') ? state.heroSocial : {};
      const notesMap = { ...(social.notes || {}) };
      if (text) {
        notesMap[uid] = { text, updatedAt: Date.now() };
      } else {
        delete notesMap[uid];
      }
      state.homeNoteModalOpen = false;
      await saveHeroSocialToCloud({ notes: notesMap });
      window.renderApp?.();
      showToast(text ? 'Đã đăng Note 24h!' : 'Đã gỡ Note của bạn');
    },
    scrollCrewNotes(dx) {
      const el = document.getElementById('as-crew-notes-scroller');
      if (el) el.scrollBy({ left: dx, behavior: 'smooth' });
    },
    selectPassportCity(cityName) {
      state.homePassportCity = cityName;
      window.renderApp?.();
    },
    filterShowsByPassportCity(cityName) {
      if (!cityName) return;
      state.searchQuery = cityName;
      state.filterAllMonthsInList = true;
      window.appActions?.setTab('shows');
    },
    toggleVinylPlay() {
      const tracks = getAllVinylTracks();
      const idx = (Number(state.homeVinylIdx) || 0) % tracks.length;
      const cur = tracks[idx];
      if (!cur) return;
      _vinylPlayerActive = !_vinylPlayerActive;
      _vinylPlayerMinimized = false;
      syncGlobalVinylPlayer(cur);
      window.renderApp?.();
    },
    selectVinylTrack(idx, autoPlay = true) {
      const tracks = getAllVinylTracks();
      if (!tracks.length) return;
      const nextIdx = ((Number(idx) || 0) % tracks.length + tracks.length) % tracks.length;
      state.homeVinylIdx = nextIdx;
      if (autoPlay) {
        _vinylPlayerActive = true;
        _vinylPlayerMinimized = false;
        syncGlobalVinylPlayer(tracks[nextIdx]);
      }
      window.renderApp?.();
    },
    nextVinylTrack() {
      const tracks = getAllVinylTracks();
      if (!tracks.length) return;
      const nextIdx = ((Number(state.homeVinylIdx) || 0) + 1) % tracks.length;
      state.homeVinylIdx = nextIdx;
      if (_vinylPlayerActive) {
        syncGlobalVinylPlayer(tracks[nextIdx]);
      }
      window.renderApp?.();
    },
    toggleVinylMinimize() {
      _vinylPlayerMinimized = !_vinylPlayerMinimized;
      const tracks = getAllVinylTracks();
      syncGlobalVinylPlayer(tracks[(Number(state.homeVinylIdx) || 0) % tracks.length]);
    },
    stopVinylPlayer() {
      _vinylPlayerActive = false;
      syncGlobalVinylPlayer(null);
      window.renderApp?.();
    },
    openVinylAddModal() {
      state.homeVinylAddModalOpen = true;
      window.renderApp?.();
      requestAnimationFrame(() => document.getElementById('as-vinyl-title-inp')?.focus());
    },
    closeVinylAddModal() {
      state.homeVinylAddModalOpen = false;
      window.renderApp?.();
    },
    async saveVinylTrack() {
      const title = String(document.getElementById('as-vinyl-title-inp')?.value || '').trim();
      const url = String(document.getElementById('as-vinyl-url-inp')?.value || '').trim();
      const tag = String(document.getElementById('as-vinyl-tag-inp')?.value || '').trim() || 'Chill Dựng';
      if (!title) return showToast('Vui lòng nhập tên bài hát!', 'error');
      if (!url) return showToast('Vui lòng dán link YouTube hoặc Spotify!', 'error');

      const uid = state.currentUserId;
      const me = getMember(uid);
      const social = (state.heroSocial && typeof state.heroSocial === 'object') ? state.heroSocial : {};
      const list = Array.isArray(social.vinylTracks) ? [...social.vinylTracks] : [];
      const newTrack = {
        id: `tr_${Date.now()}`,
        title: title.slice(0, 64),
        artist: `${me.name} góp nhạc`,
        addedBy: uid,
        tag: tag.slice(0, 18),
        url,
        createdAt: Date.now()
      };
      list.unshift(newTrack);

      state.homeVinylAddModalOpen = false;
      state.homeVinylIdx = 0;
      await saveHeroSocialToCloud({ vinylTracks: list.slice(0, 40) });
      _vinylPlayerActive = true;
      _vinylPlayerMinimized = false;
      syncGlobalVinylPlayer(newTrack);
      window.renderApp?.();
      showToast('Đã thêm bài vào Studio Vinyl!');
    },
    openVinylPlaylistModal() {
      state.homeVinylPlaylistOpen = true;
      window.renderApp?.();
    },
    closeVinylPlaylistModal() {
      state.homeVinylPlaylistOpen = false;
      window.renderApp?.();
    },
    async deleteVinylTrack(trackId) {
      if (!trackId) return;
      const social = (state.heroSocial && typeof state.heroSocial === 'object') ? state.heroSocial : {};
      const list = Array.isArray(social.vinylTracks) ? social.vinylTracks.filter(t => t && t.id !== trackId) : [];
      await saveHeroSocialToCloud({ vinylTracks: list });
      state.homeVinylIdx = 0;
      window.renderApp?.();
      showToast('Đã xóa bài khỏi Playlist');
    }
  };
}

/**
 * Styles riêng cho khối 7 chế độ Hero (hiệu ứng trượt, chiều cao đồng nhất, Pop-out nghệ thuật)
 */
const HERO_STYLES_HTML = `
  <style>
    .as-hero-v2 {
      position: relative;
      border-radius: 22px;
      overflow: hidden;
      border: 1px solid var(--border-subtle);
      box-shadow: var(--shadow-card);
      min-height: 262px;
      transition: background 0.28s ease, border-color 0.28s ease;
    }
    .as-hero-v2.is-popout {
      overflow: visible;
      background: transparent !important;
      border-color: transparent !important;
      box-shadow: none !important;
    }
    .as-hero-bg-layer {
      position: absolute;
      inset: 0;
      border-radius: 22px;
      overflow: hidden;
      border: 1px solid var(--border-subtle);
      box-shadow: var(--shadow-card);
      pointer-events: none;
      z-index: 0;
      transition: background 0.28s ease, border-color 0.28s ease;
    }
    .as-hero-pop-art {
      transition: transform 0.28s cubic-bezier(0.16, 1, 0.3, 1), filter 0.28s ease;
    }
    .as-hero-pop-art:hover {
      transform: translateY(-4px) rotate(-2deg) scale(1.04);
    }
    @media (min-width: 640px) {
      .as-hero-v2 {
        min-height: 256px;
      }
    }

    /* Nền từng chế độ Hero (Light Mode) */
    .as-hero-surface-birthday {
      background:
        radial-gradient(circle at 86% 24%, rgba(251, 146, 60, 0.25), transparent 50%),
        radial-gradient(circle at 12% 90%, rgba(244, 63, 94, 0.14), transparent 48%),
        linear-gradient(135deg, #ffffff 0%, #fff7ed 56%, #fff1f2 100%);
    }
    .as-hero-surface-boom {
      background:
        radial-gradient(circle at 86% 22%, rgba(249, 115, 22, 0.22), transparent 50%),
        radial-gradient(circle at 12% 92%, rgba(245, 158, 11, 0.14), transparent 48%),
        linear-gradient(135deg, #ffffff 0%, #fff8f1 58%, #fff3e6 100%);
    }
    .as-hero-surface-notes {
      background:
        radial-gradient(circle at 88% 18%, rgba(56, 189, 248, 0.16), transparent 48%),
        linear-gradient(135deg, #ffffff 0%, #f8fafc 100%);
    }
    .as-hero-surface-passport {
      background:
        radial-gradient(circle at 84% 22%, rgba(99, 102, 241, 0.15), transparent 50%),
        linear-gradient(135deg, #ffffff 0%, #f5f7ff 100%);
    }
    .as-hero-surface-vinyl {
      background:
        radial-gradient(circle at 82% 52%, rgba(234, 88, 12, 0.28), transparent 52%),
        linear-gradient(135deg, #1b1820 0%, #141418 58%, #1e1615 100%);
      border-color: rgba(255, 255, 255, 0.10) !important;
      color: #f4f5f8;
    }
    .as-hero-surface-chill {
      background:
        radial-gradient(circle at 86% 22%, rgba(16, 185, 129, 0.19), transparent 52%),
        radial-gradient(circle at 12% 90%, rgba(56, 189, 248, 0.12), transparent 48%),
        linear-gradient(135deg, #ffffff 0%, #ecfdf5 62%, #f0fdfa 100%);
    }
    .as-hero-surface-show {
      background:
        radial-gradient(circle at 88% 20%, rgba(249, 115, 22, 0.16), transparent 48%),
        linear-gradient(135deg, #ffffff 0%, #fffaf5 100%);
    }

    /* Nền từng chế độ Hero (Dark Mode) */
    html[data-theme="dark"] .as-hero-surface-birthday {
      background:
        radial-gradient(circle at 86% 24%, rgba(251, 146, 60, 0.28), transparent 50%),
        radial-gradient(circle at 12% 90%, rgba(244, 63, 94, 0.18), transparent 50%),
        linear-gradient(145deg, #24151f 0%, #16141d 55%, #1f1515 100%);
    }
    html[data-theme="dark"] .as-hero-surface-boom {
      background:
        radial-gradient(circle at 86% 22%, rgba(249, 115, 22, 0.26), transparent 50%),
        radial-gradient(circle at 12% 92%, rgba(220, 38, 38, 0.16), transparent 50%),
        linear-gradient(145deg, #211615 0%, #16151c 56%, #1f1714 100%);
    }
    html[data-theme="dark"] .as-hero-surface-notes {
      background:
        radial-gradient(circle at 88% 18%, rgba(56, 189, 248, 0.16), transparent 48%),
        linear-gradient(145deg, #171922 0%, #14151b 100%);
    }
    html[data-theme="dark"] .as-hero-surface-passport {
      background:
        radial-gradient(circle at 84% 22%, rgba(129, 140, 248, 0.22), transparent 50%),
        linear-gradient(145deg, #171828 0%, #14151c 100%);
    }
    html[data-theme="dark"] .as-hero-surface-chill {
      background:
        radial-gradient(circle at 86% 22%, rgba(52, 211, 153, 0.20), transparent 52%),
        radial-gradient(circle at 12% 90%, rgba(56, 189, 248, 0.14), transparent 48%),
        linear-gradient(145deg, #0f211e 0%, #13181f 58%, #121e1c 100%);
    }
    html[data-theme="dark"] .as-hero-surface-show {
      background:
        radial-gradient(circle at 88% 20%, rgba(249, 115, 22, 0.18), transparent 48%),
        linear-gradient(145deg, #1a1a22 0%, #14151b 100%);
    }

    @keyframes asHeroSlideRight {
      from { opacity: 0; transform: translate3d(18px, 0, 0); }
      to { opacity: 1; transform: translate3d(0, 0, 0); }
    }
    @keyframes asHeroSlideLeft {
      from { opacity: 0; transform: translate3d(-18px, 0, 0); }
      to { opacity: 1; transform: translate3d(0, 0, 0); }
    }
    @keyframes asVinylSpin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
    @keyframes asBdayFlame {
      0%, 100% { transform: scaleY(1) rotate(-2deg); }
      50% { transform: scaleY(1.16) rotate(3deg); }
    }
    @keyframes asBdaySmoke {
      0% { transform: translateY(0) scale(0.8); opacity: 0.7; }
      100% { transform: translateY(-12px) scale(1.25); opacity: 0; }
    }
    @keyframes asShowDotPulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.45; transform: scale(1.25); }
    }

    .as-hero-slide-right { animation: asHeroSlideRight 0.22s cubic-bezier(0.16, 1, 0.3, 1) both; }
    .as-hero-slide-left { animation: asHeroSlideLeft 0.22s cubic-bezier(0.16, 1, 0.3, 1) both; }
    .as-bday-flame { transform-box: fill-box; transform-origin: bottom center; animation: asBdayFlame 0.9s ease-in-out infinite; }
    .as-bday-smoke { animation: asBdaySmoke 1.7s ease-out infinite; }
    .as-show-dot-pulse { animation: asShowDotPulse 1.6s ease-in-out infinite; }

    .as-crew-note-bubble {
      position: relative;
      background-color: var(--bg-surface);
      border: 1px solid var(--border-default);
      box-shadow: 0 6px 16px -8px rgba(15, 23, 42, 0.16);
    }
    .as-crew-note-bubble::after {
      content: "";
      position: absolute;
      bottom: -4px;
      left: 16px;
      width: 7px;
      height: 7px;
      border-radius: 999px;
      background-color: inherit;
      border-right: 1px solid var(--border-default);
      border-bottom: 1px solid var(--border-default);
    }

    .as-vinyl-disc {
      width: 78px;
      height: 78px;
      border-radius: 9999px;
      background:
        radial-gradient(circle at center, #141418 0 18%, transparent 18.5%),
        repeating-radial-gradient(circle at center, #1d1d24 0 2px, #111115 2px 4.5px);
      box-shadow: 0 14px 30px -10px rgba(0, 0, 0, 0.72), inset 0 0 0 1px rgba(255, 255, 255, 0.12);
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      animation: asVinylSpin 10s linear infinite;
    }
    @media (min-width: 640px) {
      .as-vinyl-disc {
        width: 118px;
        height: 118px;
      }
    }
    @media (min-width: 1280px) {
      .as-vinyl-disc {
        width: 140px;
        height: 140px;
      }
    }
    .as-vinyl-disc.is-paused { animation-play-state: paused; }
    .as-vinyl-disc::before {
      content: "";
      position: absolute;
      inset: 0;
      border-radius: 9999px;
      background: conic-gradient(from 35deg, transparent 0 18%, rgba(255, 255, 255, 0.12) 26%, transparent 36% 68%, rgba(255, 255, 255, 0.08) 76%, transparent 88%);
      pointer-events: none;
    }
    .as-vinyl-label {
      width: 36%;
      height: 36%;
      border-radius: 9999px;
      background: var(--accent-grad);
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.25);
    }
    .as-vinyl-label::after {
      content: "";
      width: 24%;
      height: 24%;
      border-radius: 9999px;
      background: #141418;
    }
  </style>
`;

function renderCrewAvatarStack(memberIds, savedAvatars) {
  const list = Array.isArray(memberIds) ? memberIds.slice(0, 4) : [];
  if (!list.length) return '';
  return `
    <div class="flex items-center -space-x-1.5 shrink-0">
      ${list.map(mid => {
        const m = getMember(mid);
        const prof = state.memberProfiles?.[mid] || {};
        const av = prof.avatarUrl || prof.avatar || savedAvatars[mid] || '';
        const bg = m.bg || '#27272a';
        const fg = getContrastTextColor(bg);
        return av
          ? `<img src="${escapeHtml(av)}" alt="${escapeHtml(m.name)}" class="w-6 h-6 rounded-full object-cover ring-2" style="--tw-ring-color: var(--bg-surface);" />`
          : `<span class="w-6 h-6 rounded-full text-[8.5px] font-black inline-flex items-center justify-center ring-2" style="background-color:${escapeHtml(bg)};color:${fg};--tw-ring-color:var(--bg-surface);">${escapeHtml(getMemberInitials(m))}</span>`;
      }).join('')}
    </div>
  `;
}

/**
 * Render khối Hero 7 chế độ theo quy luật 3 tầng:
 * 1. Sinh nhật -> 2. Vừa Nổ Show -> 3. Crew Notes / Studio Vinyl / Góc Chill / Studio Passport -> 7. Thẻ Show
 */
function renderHeroSectionHtml({
  uid,
  curMem,
  todayIso,
  savedAvatars,
  freeCrewCount,
  myUpcomingShows,
  myRunningToday
}) {
  const bdayMembers = getBirthdayMembersToday(todayIso);
  const boomShows = getBoomShowsToday(todayIso);
  const social = (state.heroSocial && typeof state.heroSocial === 'object') ? state.heroSocial : {};
  const rawNotes = social.notes || {};
  const nowMs = Date.now();

  // Lọc các Crew Notes còn hạn 24h
  const activeNotesMap = {};
  Object.entries(rawNotes).forEach(([mid, item]) => {
    if (item && String(item.text || '').trim() && (nowMs - Number(item.updatedAt || 0)) <= 86400000) {
      activeNotesMap[mid] = item;
    }
  });
  const hasRecentNotes = Object.keys(activeNotesMap).length > 0;

  // Chọn chế độ mặc định theo quy luật 3 tầng khi người dùng chưa bấm đổi tay
  let mode = state.homeHeroMode || '';
  const availableModes = [
    ...(bdayMembers.length ? ['birthday'] : []),
    ...(boomShows.length ? ['boom'] : []),
    'notes',
    'passport',
    'vinyl',
    'chill'
  ];

  if (!mode || (mode !== 'show' && !availableModes.includes(mode))) {
    const hour = new Date().getHours();
    if (bdayMembers.length > 0) mode = 'birthday';
    else if (boomShows.length > 0) mode = 'boom';
    else if (hasRecentNotes) mode = 'notes';
    else if (hour >= 20 || hour < 5) mode = 'vinyl';
    else if (!myRunningToday) mode = 'chill';
    else mode = 'passport';
    state.homeHeroMode = mode;
  }

  const slideAnimCls = state._heroSlideDir === 'left'
    ? 'as-hero-slide-left'
    : state._heroSlideDir === 'right'
      ? 'as-hero-slide-right'
      : '';
  state._heroSlideDir = '';

  const nextShow = myUpcomingShows[0] || null;
  const nextDiff = nextShow ? diffDaysIso(todayIso, nextShow.startDate) : 99;
  const isUrgentShow = Boolean(myRunningToday || (nextShow && nextDiff <= 1));
  const showSwitchLabel = myRunningToday
    ? 'Show hôm nay'
    : (nextShow && nextDiff === 1)
      ? 'Show mai'
      : `Xem show (${myUpcomingShows.length})`;

  const isDarkSurface = mode === 'vinyl';
  const switchToShowBtn = `
    <button
      type="button"
      onclick="window.asHomeHeroActions?.setMode('show')"
      style="${isDarkSurface ? 'background: rgba(255,255,255,0.10); color: #f4f5f8; border: 1px solid rgba(255,255,255,0.13);' : 'background-color: var(--bg-surface); color: var(--text-primary); border: 1px solid var(--border-subtle);'}"
      class="h-7 px-3 rounded-full text-[10.5px] font-extrabold cursor-pointer inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap transition active:scale-95"
    >
      ${isUrgentShow ? `<span class="w-1.5 h-1.5 rounded-full as-show-dot-pulse shrink-0" style="background-color: var(--accent);"></span>` : ''}
      <span>${escapeHtml(showSwitchLabel)}</span>
      <i class="fa-solid fa-arrow-right text-[9.5px]" style="color: ${isDarkSurface ? '#fb923c' : 'var(--accent)'};"></i>
    </button>
  `;

  // Thanh icon đơn sắc chuyển nhanh giữa các thẻ vui ở góc dưới trái
  const modeIconMeta = {
    birthday: { icon: 'fa-cake-candles', label: 'Sinh nhật' },
    boom: { icon: 'fa-bolt', label: 'Nổ Show' },
    notes: { icon: 'fa-comment-dots', label: 'Crew Notes' },
    passport: { icon: 'fa-map-location-dot', label: 'Passport' },
    vinyl: { icon: 'fa-compact-disc', label: 'Vinyl' },
    chill: { icon: 'fa-mug-hot', label: 'Góc Chill' }
  };

  const miniSwitcherHtml = `
    <div class="flex items-center gap-1 shrink-0">
      ${availableModes.map(mKey => {
        const act = mode === mKey;
        const meta = modeIconMeta[mKey];
        return `
          <button
            type="button"
            onclick="window.asHomeHeroActions?.setMode('${mKey}')"
            title="${meta.label}"
            aria-label="${meta.label}"
            style="${act
              ? (isDarkSurface ? 'background: rgba(251,146,60,0.24); color: #fb923c; border: 1px solid rgba(251,146,60,0.6);' : 'background-color: var(--accent-soft); color: var(--accent); border: 1px solid var(--accent);')
              : (isDarkSurface ? 'background: rgba(255,255,255,0.08); color: #a1a1aa; border: 1px solid transparent;' : 'background-color: var(--bg-subtle); color: var(--text-muted); border: 1px solid transparent;')
            }"
            class="w-7 h-7 rounded-full text-[11px] inline-flex items-center justify-center cursor-pointer transition active:scale-95"
          >
            <i class="fa-solid ${meta.icon}"></i>
          </button>
        `;
      }).join('')}
    </div>
  `;

  // ==================== 1. SINH NHẬT ====================
  if (mode === 'birthday' && bdayMembers.length > 0) {
    const bMem = bdayMembers[0];
    const isSelf = bMem.id === uid;
    const candlesLit = state.homeBdayCandlesLit !== false;
    const bucketKey = `bday_${todayIso}_${bMem.id}`;
    const bucket = social.reacts?.[bucketKey] || {};
    const reactDefs = [
      { key: 'cake', icon: 'fa-cake-candles' },
      { key: 'fire', icon: 'fa-fire' },
      { key: 'champagne', icon: 'fa-champagne-glasses' },
      { key: 'heart', icon: 'fa-heart' }
    ];

    return `
      ${HERO_STYLES_HTML}
      <section class="as-hero-v2 as-hero-surface-birthday h-full flex flex-col justify-between p-4 sm:p-5">
        <div class="${slideAnimCls} flex-1 flex flex-col justify-between min-h-0">
          <div class="flex items-center justify-between gap-2 flex-nowrap">
            <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold inline-flex items-center gap-1.5 truncate" style="background-color: var(--accent-soft); color: var(--accent);">
              <i class="fa-solid fa-cake-candles text-[9.5px]"></i>
              <span>${isSelf ? 'Sinh nhật của bạn' : 'Sinh nhật hôm nay'} · ${escapeHtml(formatDayMonth(todayIso))}</span>
            </span>
            ${switchToShowBtn}
          </div>

          <div class="my-2 grid grid-cols-[minmax(0,1fr)_96px] sm:grid-cols-[minmax(0,1fr)_148px] gap-3 items-center lg:pl-6">
            <div class="space-y-1.5 min-w-0">
              <h2 class="text-[20px] sm:text-[26px] font-black tracking-tight leading-[1.14]">
                Chúc mừng sinh nhật <span style="color: var(--accent);">${escapeHtml(bMem.name)}</span>!
              </h2>
              <p class="text-[12px] leading-relaxed line-clamp-2" style="color: var(--text-secondary);">
                Tuổi mới tay máy vững vàng, flycam bay êm và kèo show nổ rần rần nha!
              </p>
              <div class="pt-1 flex items-center gap-1.5 flex-wrap">
                ${reactDefs.map(r => {
                  const arr = Array.isArray(bucket[r.key]) ? bucket[r.key] : [];
                  const act = arr.includes(uid);
                  return `
                    <button
                      type="button"
                      onclick="window.asHomeHeroActions?.toggleHeroReact('${escapeHtml(bucketKey)}', '${r.key}', event)"
                      style="background:${act ? 'var(--accent-soft)' : 'var(--bg-surface)'}; border:1px solid ${act ? 'var(--accent)' : 'var(--border-subtle)'}; color:${act ? 'var(--accent)' : 'var(--text-primary)'};"
                      class="h-7 px-2.5 rounded-[9px] text-[11px] font-extrabold cursor-pointer inline-flex items-center gap-1.5 transition active:scale-95"
                    >
                      <i class="fa-solid ${r.icon} text-[10px]"></i>
                      <span>${arr.length}</span>
                    </button>
                  `;
                }).join('')}
              </div>
            </div>

            <div onclick="window.asHomeHeroActions?.toggleCandles(event)" title="Chạm bánh để thổi nến" class="flex flex-col items-center justify-center cursor-pointer select-none">
              <svg viewBox="0 0 200 132" fill="none" class="w-[94px] sm:w-[140px] h-auto drop-shadow-[0_10px_20px_rgba(234,88,12,0.22)]">
                <defs>
                  <radialGradient id="asBdayAura" cx="50%" cy="38%" r="50%">
                    <stop offset="0%" stop-color="#fbbf24" stop-opacity="${candlesLit ? '0.45' : '0.10'}"/>
                    <stop offset="100%" stop-color="#f97316" stop-opacity="0"/>
                  </radialGradient>
                </defs>
                <ellipse cx="100" cy="54" rx="76" ry="50" fill="url(#asBdayAura)"/>
                <ellipse cx="100" cy="118" rx="66" ry="8.5" fill="rgba(120,53,15,0.14)"/>
                <rect x="46" y="76" width="108" height="40" rx="11" fill="#ea580c"/>
                <path d="M46 86 Q59 96 73 86 T100 86 T127 86 T154 86 V76 H46 Z" fill="#fff7ed"/>
                <rect x="62" y="49" width="76" height="29" rx="9" fill="#f97316"/>
                <path d="M62 58 Q75 67 88 58 T113 58 T138 58 V49 H62 Z" fill="#fef3c7"/>
                <rect x="79" y="28" width="6" height="21" rx="2" fill="#38bdf8"/>
                <rect x="97" y="23" width="6" height="26" rx="2" fill="#f43f5e"/>
                <rect x="115" y="28" width="6" height="21" rx="2" fill="#a855f7"/>
                ${candlesLit ? `
                  <g class="as-bday-flame"><ellipse cx="82" cy="21" rx="4.5" ry="7" fill="#f97316"/><ellipse cx="82" cy="23" rx="2.2" ry="4" fill="#fef08a"/></g>
                  <g class="as-bday-flame" style="animation-delay:-0.3s"><ellipse cx="100" cy="15" rx="5" ry="8" fill="#f97316"/><ellipse cx="100" cy="17.5" rx="2.5" ry="4.5" fill="#fef08a"/></g>
                  <g class="as-bday-flame" style="animation-delay:-0.6s"><ellipse cx="118" cy="21" rx="4.5" ry="7" fill="#f97316"/><ellipse cx="118" cy="23" rx="2.2" ry="4" fill="#fef08a"/></g>
                ` : `
                  <circle class="as-bday-smoke" cx="82" cy="22" r="3.5" fill="#94a3b8"/>
                  <circle class="as-bday-smoke" cx="100" cy="16" r="4" fill="#94a3b8" style="animation-delay:-0.4s"/>
                  <circle class="as-bday-smoke" cx="118" cy="22" r="3.5" fill="#94a3b8" style="animation-delay:-0.8s"/>
                `}
              </svg>
              <span class="text-[9.5px] font-bold mt-0.5" style="color: var(--text-muted);">${candlesLit ? 'Chạm thổi nến' : 'Đã ước'}</span>
            </div>
          </div>

          <div class="pt-2.5 flex items-center justify-between gap-2" style="border-top: 1px solid var(--border-subtle);">
            ${miniSwitcherHtml}
            <button type="button" onclick="window.asHomeHeroActions?.toggleCandles(event)" class="text-[11px] font-extrabold bg-transparent border-0 cursor-pointer inline-flex items-center gap-1" style="color: var(--accent);">
              <i class="fa-solid ${candlesLit ? 'fa-wind' : 'fa-fire'} text-[10px]"></i>
              <span>${candlesLit ? 'Thổi nến' : 'Thắp lại'}</span>
            </button>
          </div>
        </div>
      </section>
    `;
  }

  // ==================== 2. VỪA NỔ SHOW HÔM NAY ====================
  if (mode === 'boom' && boomShows.length > 0) {
    const isMulti = boomShows.length > 1;
    const topShow = boomShows[0];
    const totalDays = boomShows.reduce((s, sh) => s + Math.max(1, Number(getShowDays(sh) || 1)), 0);
    const bucketKey = `boom_${todayIso}`;
    const bucket = social.reacts?.[bucketKey] || {};
    const reactDefs = [
      { key: 'fire', icon: 'fa-fire' },
      { key: 'money', icon: 'fa-sack-dollar' },
      { key: 'cheers', icon: 'fa-champagne-glasses' },
      { key: 'clap', icon: 'fa-hands-clapping' }
    ];

    return `
      ${HERO_STYLES_HTML}
      <section class="as-hero-v2 as-hero-surface-boom h-full flex flex-col justify-between p-4 sm:p-5">
        <div class="${slideAnimCls} flex-1 flex flex-col justify-between min-h-0">
          <div class="flex items-center justify-between gap-2 flex-nowrap">
            <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold inline-flex items-center gap-1.5 truncate" style="background-color: var(--accent-soft); color: var(--accent);">
              <i class="fa-solid fa-bolt text-[9px]"></i>
              <span>${isMulti ? `Team nổ lớn hôm nay` : `Vừa nổ · ${formatTimeAgo(topShow.createdAt)}`}</span>
            </span>
            ${switchToShowBtn}
          </div>

          <div class="my-2.5 space-y-2.5 lg:pl-6">
            <div class="flex items-center justify-between gap-4">
              <div class="min-w-0 space-y-1">
                ${isMulti ? `
                  <h2 class="text-[20px] sm:text-[26px] font-black tracking-tight leading-[1.14]">
                    Cả team nổ <span style="color: var(--accent);">${boomShows.length} show</span> hôm nay!
                  </h2>
                  <p class="text-[12px]" style="color: var(--text-secondary);">
                    Quá cháy luôn anh em ơi — tổng cộng <b style="color: var(--text-primary);">${totalDays} ngày set</b> vừa được chốt.
                  </p>
                ` : `
                  <h2 class="text-[20px] sm:text-[26px] font-black tracking-tight leading-[1.14] truncate">
                    Kèo mới vừa nổ: <span style="color: var(--accent);">${escapeHtml(formatLocationDisplay(topShow.location))}</span>!
                  </h2>
                  <p class="text-[12px]" style="color: var(--text-secondary);">
                    ${escapeHtml(formatDateRangeShort(topShow))} (${getShowDays(topShow)}n) · ${(topShow.memberIds || []).length + (topShow.externalCrew || []).length} nhân sự cùng chiến.
                  </p>
                `}
              </div>

              <div class="hidden sm:block text-right leading-none shrink-0 pr-2">
                <div class="text-[40px] font-black tracking-tighter" style="color: var(--accent);">+${boomShows.length}</div>
                <div class="text-[9.5px] font-extrabold uppercase tracking-wider mt-0.5" style="color: var(--text-muted);">show hôm nay</div>
              </div>
            </div>

            <!-- Dải chip địa điểm 1 dòng gọn (không hiện chủ show) -->
            <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              ${boomShows.slice(0, 6).map(sh => `
                <button
                  type="button"
                  onclick="appActions.openShowDetail('${escapeHtml(sh.id)}')"
                  style="background-color: var(--bg-surface); border: 1px solid var(--border-subtle); color: var(--text-primary);"
                  class="h-7 px-2.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer"
                >
                  <span class="w-1.5 h-1.5 rounded-full shrink-0" style="background-color: var(--accent);"></span>
                  <span>${escapeHtml(formatLocationDisplay(sh.location))}</span>
                  <span class="text-[10px]" style="color: var(--text-muted);">${escapeHtml(formatDateRangeShort(sh))}</span>
                </button>
              `).join('')}
            </div>

            <div class="flex items-center gap-1.5 flex-wrap">
              ${reactDefs.map(r => {
                const arr = Array.isArray(bucket[r.key]) ? bucket[r.key] : [];
                const act = arr.includes(uid);
                return `
                  <button
                    type="button"
                    onclick="window.asHomeHeroActions?.toggleHeroReact('${escapeHtml(bucketKey)}', '${r.key}', event)"
                    style="background:${act ? 'var(--accent-soft)' : 'var(--bg-surface)'}; border:1px solid ${act ? 'var(--accent)' : 'var(--border-subtle)'}; color:${act ? 'var(--accent)' : 'var(--text-primary)'};"
                    class="h-7 px-2.5 rounded-[9px] text-[11px] font-extrabold cursor-pointer inline-flex items-center gap-1.5 transition active:scale-95"
                  >
                    <i class="fa-solid ${r.icon} text-[10px]"></i>
                    <span>${arr.length}</span>
                  </button>
                `;
              }).join('')}
            </div>
          </div>

          <div class="pt-2.5 flex items-center justify-between gap-2" style="border-top: 1px solid var(--border-subtle);">
            ${miniSwitcherHtml}
            <button type="button" onclick="window.asHomeHeroActions?.burstParty(event)" class="text-[11px] font-extrabold bg-transparent border-0 cursor-pointer inline-flex items-center gap-1" style="color: var(--accent);">
              <i class="fa-solid fa-wand-magic-sparkles text-[10px]"></i>
              <span>Bắn pháo</span>
            </button>
          </div>
        </div>
      </section>
    `;
  }

  // ==================== 3. CREW NOTES (VUỐT NGANG + KÉO CHUỘT + TƯƠNG PHẢN CHUẨN) ====================
  if (mode === 'notes') {
    const membersOrdered = [...(state.members || [])].sort((a, b) => {
      if (a.id === uid) return -1;
      if (b.id === uid) return 1;
      const aHas = Boolean(activeNotesMap[a.id]);
      const bHas = Boolean(activeNotesMap[b.id]);
      if (aHas !== bHas) return aHas ? -1 : 1;
      return String(a.name || '').localeCompare(String(b.name || ''), 'vi');
    });
    const sharingCount = Object.keys(activeNotesMap).length;

    return `
      ${HERO_STYLES_HTML}
      <section class="as-hero-v2 as-hero-surface-notes h-full flex flex-col justify-between p-4 sm:p-5">
        <div class="${slideAnimCls} flex-1 flex flex-col justify-between min-h-0">
          <div class="flex items-center justify-between gap-2 flex-nowrap">
            <div class="flex items-center gap-2 min-w-0">
              <span class="w-2 h-2 rounded-full shrink-0" style="background-color: var(--ok);"></span>
              <span class="text-[13px] font-extrabold truncate">Crew Notes</span>
              <span class="hidden sm:inline text-[10.5px] font-semibold" style="color: var(--text-muted);">· 24h tự xóa</span>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <button type="button" onclick="window.asHomeHeroActions?.openNoteModal()" style="background: var(--accent-grad);" class="h-7 px-2.5 rounded-full border-0 text-white text-[10.5px] font-extrabold cursor-pointer whitespace-nowrap">
                + Note
              </button>
              ${switchToShowBtn}
            </div>
          </div>

          <div class="relative my-auto">
            <div
              id="as-crew-notes-scroller"
              onmousedown="if(event.button!==0)return;const el=this;el.dataset.drag='1';el.dataset.sx=event.pageX;el.dataset.sl=el.scrollLeft;el.dataset.moved='0';el.style.cursor='grabbing';"
              onmousemove="const el=this;if(el.dataset.drag!=='1')return;const dx=event.pageX-Number(el.dataset.sx||0);if(Math.abs(dx)>4)el.dataset.moved='1';el.scrollLeft=Number(el.dataset.sl||0)-dx;"
              onmouseup="const el=this;el.dataset.drag='0';el.style.cursor='grab';setTimeout(()=>{el.dataset.moved='0';},0);"
              onmouseleave="this.dataset.drag='0';this.style.cursor='grab';"
              style="-webkit-overflow-scrolling: touch; touch-action: pan-x; cursor: grab;"
              class="flex items-end gap-2.5 overflow-x-auto no-scrollbar py-2.5 pr-6 select-none"
            >
              ${membersOrdered.map(m => {
                const isMe = m.id === uid;
                const noteObj = activeNotesMap[m.id];
                const prof = state.memberProfiles?.[m.id] || {};
                const av = prof.avatarUrl || prof.avatar || savedAvatars[m.id] || '';
                const avBg = m.bg || '#27272a';
                const avFg = getContrastTextColor(avBg);
                const noteText = noteObj ? noteObj.text : '';
                return `
                  <button
                    type="button"
                    onclick="if(this.parentElement?.dataset?.moved==='1')return; ${isMe ? 'window.asHomeHeroActions?.openNoteModal()' : (noteText ? `showToast('${escapeHtml(m.name)}: ${escapeHtml(noteText).replace(/'/g, "\\'")}')` : `showToast('${escapeHtml(m.name)} chưa đăng Note hôm nay')`)}"
                    class="flex flex-col items-center gap-1.5 shrink-0 bg-transparent border-0 p-0 cursor-pointer group"
                    style="width: ${noteText ? '104px' : '64px'};"
                  >
                    ${noteText ? `
                      <div class="as-crew-note-bubble w-full rounded-[12px] px-2.5 py-1.5 text-[10.5px] font-bold leading-snug text-left line-clamp-2" style="color: var(--text-primary);">
                        ${escapeHtml(noteText)}
                      </div>
                    ` : `<div class="h-3"></div>`}
                    <div class="relative mt-0.5">
                      <span
                        class="w-11 h-11 rounded-full text-[11.5px] font-black flex items-center justify-center overflow-hidden transition group-hover:scale-105"
                        style="background-color:${escapeHtml(avBg)}; color:${avFg}; ${isMe ? 'box-shadow: 0 0 0 2px var(--accent);' : 'box-shadow: inset 0 0 0 1px rgba(0,0,0,0.08);'}"
                      >
                        ${av
                          ? `<img src="${escapeHtml(av)}" alt="${escapeHtml(m.name)}" class="w-full h-full object-cover block" />`
                          : escapeHtml(getMemberInitials(m))
                        }
                      </span>
                      ${isMe ? `<span class="w-4 h-4 rounded-full text-white text-[10px] font-black flex items-center justify-center absolute -bottom-0.5 -right-0.5" style="background: var(--accent-grad);">+</span>` : ''}
                    </div>
                    <span class="text-[10.5px] font-bold truncate max-w-full" style="color: ${isMe ? 'var(--accent)' : 'var(--text-secondary)'};">${isMe ? 'Bạn' : escapeHtml(m.name)}</span>
                  </button>
                `;
              }).join('')}
            </div>

            <button
              type="button"
              onclick="window.asHomeHeroActions?.scrollCrewNotes(220)"
              aria-label="Cuộn xem thêm"
              style="background-color: var(--bg-surface); color: var(--text-primary); border: 1px solid var(--border-subtle);"
              class="hidden sm:flex w-7 h-7 rounded-full absolute right-0 top-1/2 -translate-y-1/2 items-center justify-center text-[11px] font-black cursor-pointer shadow-md"
            ><i class="fa-solid fa-chevron-right text-[10px]"></i></button>
          </div>

          <div class="pt-2.5 flex items-center justify-between gap-2 text-[10.5px]" style="border-top: 1px solid var(--border-subtle); color: var(--text-muted);">
            ${miniSwitcherHtml}
            <span class="font-bold shrink-0" style="color: var(--ok);">${sharingCount}/${(state.members || []).length} đang chia sẻ</span>
          </div>
        </div>
      </section>
    `;
  }

  // ==================== 4. STUDIO PASSPORT (NÉN GỌN KHÍT CHIỀU CAO) ====================
  if (mode === 'passport') {
    const yearNum = Number(state.selectedYear) || new Date().getFullYear();
    const yearShows = getActiveNonCancelledShows().filter(s =>
      !s.isHold && !s.isPersonalBusy && String(s.startDate || '').startsWith(`${yearNum}-`)
    );
    const locMap = new Map();
    let totalDaysSet = 0;
    yearShows.forEach(sh => {
      totalDaysSet += Math.max(1, Number(getShowDays(sh) || 1));
      const locName = formatLocationDisplay(sh.location);
      const key = locName.toLowerCase();
      if (!locMap.has(key)) locMap.set(key, { name: locName, count: 0 });
      locMap.get(key).count++;
    });
    const topLocs = Array.from(locMap.values()).sort((a, b) => b.count - a.count).slice(0, 10);
    const activeCity = (state.homePassportCity && topLocs.some(c => c.name === state.homePassportCity))
      ? state.homePassportCity
      : (topLocs[0]?.name || '');

    return `
      ${HERO_STYLES_HTML}
      <section class="as-hero-v2 as-hero-surface-passport h-full flex flex-col justify-between p-4 sm:p-5">
        <div class="${slideAnimCls} flex-1 flex flex-col justify-between min-h-0">
          <div class="flex items-center justify-between gap-2 flex-nowrap">
            <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold inline-flex items-center gap-1.5 truncate" style="background-color: rgba(99, 102, 241, 0.14); color: #6366f1;">
              <i class="fa-solid fa-map-location-dot text-[9.5px]"></i>
              <span>Studio Passport · ${yearNum}</span>
            </span>
            ${switchToShowBtn}
          </div>

          <div class="my-2 space-y-2.5 lg:pl-6">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <h2 class="text-[18.5px] sm:text-[24px] font-black tracking-tight leading-[1.18] min-w-0">
                Ekip đã đi qua <span style="color: #6366f1;">${locMap.size} địa điểm</span> năm ${yearNum}.
              </h2>

              <div class="inline-grid grid-cols-3 divide-x rounded-[12px] py-1.5 px-1 shrink-0" style="background-color: var(--bg-surface); border: 1px solid var(--border-subtle); --tw-divide-color: var(--border-subtle);">
                <div class="px-2.5 sm:px-3 text-center">
                  <div class="text-[15.5px] sm:text-[17px] font-black leading-none" style="color: #6366f1;">${locMap.size}</div>
                  <div class="text-[9px] font-bold mt-0.5" style="color: var(--text-muted);">Điểm đến</div>
                </div>
                <div class="px-2.5 sm:px-3 text-center">
                  <div class="text-[15.5px] sm:text-[17px] font-black leading-none" style="color: var(--accent);">${yearShows.length}</div>
                  <div class="text-[9px] font-bold mt-0.5" style="color: var(--text-muted);">Dự án</div>
                </div>
                <div class="px-2.5 sm:px-3 text-center">
                  <div class="text-[15.5px] sm:text-[17px] font-black leading-none" style="color: var(--ok);">${totalDaysSet}</div>
                  <div class="text-[9px] font-bold mt-0.5" style="color: var(--text-muted);">Ngày set</div>
                </div>
              </div>
            </div>

            <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              ${topLocs.length === 0 ? `<span class="text-[11px]" style="color: var(--text-muted);">Chưa có địa điểm trong năm ${yearNum}</span>` : topLocs.map(c => {
                const act = activeCity === c.name;
                return `
                  <button
                    type="button"
                    onclick="window.asHomeHeroActions?.selectPassportCity('${escapeHtml(c.name.replace(/'/g, "\\'"))}')"
                    class="h-7 px-2.5 rounded-full text-[10.5px] font-extrabold cursor-pointer shrink-0 whitespace-nowrap transition"
                    style="background:${act ? '#6366f1' : 'var(--bg-surface)'}; color:${act ? '#ffffff' : 'var(--text-primary)'}; border:1px solid ${act ? '#6366f1' : 'var(--border-subtle)'};"
                  >${escapeHtml(c.name)} <span class="opacity-70">×${c.count}</span></button>
                `;
              }).join('')}
            </div>
          </div>

          <div class="pt-2 flex items-center justify-between gap-2 text-[11px] flex-nowrap" style="border-top: 1px solid var(--border-subtle);">
            ${miniSwitcherHtml}
            ${activeCity ? `
              <button type="button" onclick="window.asHomeHeroActions?.filterShowsByPassportCity('${escapeHtml(activeCity.replace(/'/g, "\\'"))}')" class="font-extrabold bg-transparent border-0 cursor-pointer shrink-0 whitespace-nowrap inline-flex items-center gap-1" style="color: #6366f1;">
                <span>Lọc ${escapeHtml(activeCity)}</span>
                <i class="fa-solid fa-arrow-right text-[9px]"></i>
              </button>
            ` : `<span style="color: var(--text-muted);">Hành trình ${yearNum}</span>`}
          </div>
        </div>
      </section>
    `;
  }

  // ==================== 5. STUDIO VINYL (PHÁT TRỰC TIẾP + PLAYLIST DESKTOP + ĐĨA TO) ====================
  if (mode === 'vinyl') {
    const tracks = getAllVinylTracks();
    const curIdx = (Number(state.homeVinylIdx) || 0) % tracks.length;
    const tr = tracks[curIdx] || DEFAULT_VINYL_TRACKS[0];
    const embedMeta = parseMusicEmbedMeta(tr.url);
    const isPlaying = _vinylPlayerActive;
    const previewTracks = tracks.slice(0, 3);

    return `
      ${HERO_STYLES_HTML}
      <section class="as-hero-v2 as-hero-surface-vinyl h-full flex flex-col justify-between p-4 sm:p-5">
        <div class="${slideAnimCls} flex-1 flex flex-col justify-between min-h-0">
          <div class="flex items-center justify-between gap-2 flex-nowrap">
            <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-white/10 text-orange-300 inline-flex items-center gap-1.5 truncate">
              <i class="fa-solid fa-compact-disc ${isPlaying ? 'fa-spin' : ''} text-[10px]"></i>
              <span>Studio Vinyl · ${escapeHtml(tr.tag || 'Chill Dựng')}</span>
            </span>
            ${switchToShowBtn}
          </div>

          <div class="flex items-center justify-between gap-3 sm:gap-6 my-2.5 lg:pl-8 xl:pl-12">
            <div class="min-w-0 flex-1 space-y-1.5 sm:space-y-2">
              <div class="text-[10.5px] sm:text-[11px] font-semibold text-zinc-400 truncate">${escapeHtml(tr.artist || 'Action × Say')}</div>
              <h2 class="text-[17.5px] sm:text-[24px] font-black tracking-tight leading-tight text-white line-clamp-2">
                ${escapeHtml(tr.title)}
              </h2>
              <div class="flex items-center gap-1.5 pt-1 flex-wrap">
                <button
                  type="button"
                  onclick="window.asHomeHeroActions?.toggleVinylPlay()"
                  style="background: var(--accent-grad);"
                  class="h-8 px-3 sm:px-3.5 rounded-[10px] border-0 text-white text-[11px] font-extrabold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <i class="fa-solid ${isPlaying ? 'fa-stop' : 'fa-play'} text-[9.5px]"></i>
                  <span>${isPlaying ? 'Dừng phát' : 'Phát nhạc'}</span>
                </button>
                <button
                  type="button"
                  onclick="window.asHomeHeroActions?.nextVinylTrack()"
                  class="h-8 px-2.5 sm:px-3 rounded-[10px] bg-white/10 hover:bg-white/15 border border-white/15 text-white text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                >
                  <span>Đổi bài</span>
                  <i class="fa-solid fa-forward-step text-[9.5px]"></i>
                </button>
                <a
                  href="${escapeHtml(tr.url || '#')}"
                  target="_blank"
                  rel="noopener"
                  class="h-8 px-2.5 sm:px-3 rounded-[10px] bg-white/10 hover:bg-white/15 border border-white/15 text-white text-[11px] font-bold no-underline inline-flex items-center gap-1.5"
                >
                  <i class="${embedMeta.icon} text-[11px]"></i>
                  <span>${escapeHtml(embedMeta.label)}</span>
                </a>
              </div>
            </div>

            <!-- Cột Playlist chờ phát ở khoảng giữa trên màn hình rộng (Desktop) -->
            <div class="hidden xl:flex flex-col gap-1 w-[240px] shrink-0 pl-4 border-l border-white/10">
              <div class="text-[9px] font-extrabold uppercase tracking-wider text-zinc-500 px-1.5 mb-0.5">Danh sách phát (${tracks.length})</div>
              ${previewTracks.map((item, idx) => {
                const act = idx === curIdx;
                return `
                  <button
                    type="button"
                    onclick="window.asHomeHeroActions?.selectVinylTrack(${idx}, true)"
                    class="w-full px-2 py-1.5 rounded-[9px] border-0 text-left flex items-center gap-2 cursor-pointer transition ${act ? 'bg-white/12 text-white' : 'bg-transparent hover:bg-white/5 text-zinc-400'}"
                  >
                    <i class="fa-solid ${act && isPlaying ? 'fa-volume-high text-orange-400' : 'fa-play text-[8.5px] opacity-60'} shrink-0"></i>
                    <span class="text-[11px] ${act ? 'font-extrabold' : 'font-semibold'} truncate flex-1">${escapeHtml(item.title)}</span>
                  </button>
                `;
              }).join('')}
            </div>

            <!-- Đĩa Vinyl xoay phóng to nằm ngoài cùng bên phải -->
            <div onclick="window.asHomeHeroActions?.toggleVinylPlay()" title="Chạm đĩa để phát / dừng nhạc" class="shrink-0 cursor-pointer xl:-mr-2">
              <div class="as-vinyl-disc ${isPlaying ? '' : 'is-paused'}">
                <div class="as-vinyl-label"></div>
              </div>
            </div>
          </div>

          <div class="pt-2.5 flex items-center justify-between gap-2 text-[11px] border-t border-white/10">
            ${miniSwitcherHtml}
            <div class="flex items-center gap-3 shrink-0">
              <button type="button" onclick="window.asHomeHeroActions?.openVinylPlaylistModal()" class="font-bold text-zinc-300 hover:text-white bg-transparent border-0 cursor-pointer inline-flex items-center gap-1">
                <i class="fa-solid fa-list-ul text-[10px]"></i>
                <span>Playlist (${tracks.length})</span>
              </button>
              <button type="button" onclick="window.asHomeHeroActions?.openVinylAddModal()" class="font-extrabold text-orange-300 bg-transparent border-0 cursor-pointer">+ Góp nhạc</button>
            </div>
          </div>
        </div>
      </section>
    `;
  }

  // ==================== 6. GÓC CHILL / THƯ GIÃN (DỜI TEXT VÀO TRONG + HÌNH POP-OUT TO GÓC DƯỚI PHẢI) ====================
  if (mode === 'chill') {
    const idea = CHILL_IDEAS[(Number(state.homeChillIdx) || 0) % CHILL_IDEAS.length];
    const nextShowTimingText = !nextShow
      ? 'Đang trống'
      : myRunningToday
        ? 'Hôm nay'
        : nextDiff === 1
          ? 'Ngày mai'
          : `Còn ${nextDiff} ngày`;

    return `
      ${HERO_STYLES_HTML}
      <section class="as-hero-v2 is-popout h-full flex flex-col justify-between p-4 sm:p-5">
        <div class="as-hero-bg-layer as-hero-surface-chill"></div>

        <!-- Hình minh họa tách cà phê lớn Pop-out góc dưới bên phải (Desktop) -->
        <div
          onclick="window.asHomeHeroActions?.nextChillIdea()"
          title="Chạm tách cà phê để đổi gợi ý"
          class="as-hero-pop-art hidden lg:flex items-end justify-end absolute -right-3 -bottom-5 z-20 cursor-pointer select-none -rotate-[5deg]"
        >
          <svg viewBox="0 0 180 146" fill="none" class="w-[172px] xl:w-[214px] h-auto drop-shadow-[0_20px_28px_rgba(6,95,70,0.28)]">
            <defs>
              <radialGradient id="asChillGlow" cx="50%" cy="56%" r="50%">
                <stop offset="0%" stop-color="#34d399" stop-opacity="0.38"/>
                <stop offset="100%" stop-color="#38bdf8" stop-opacity="0"/>
              </radialGradient>
              <linearGradient id="asCupGrad" x1="42" y1="54" x2="132" y2="122" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stop-color="#10b981"/>
                <stop offset="55%" stop-color="#059669"/>
                <stop offset="100%" stop-color="#065f46"/>
              </linearGradient>
              <linearGradient id="asCoffeeTop" x1="52" y1="50" x2="120" y2="66" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stop-color="#92400e"/>
                <stop offset="100%" stop-color="#451a03"/>
              </linearGradient>
            </defs>
            <ellipse cx="90" cy="80" rx="74" ry="52" fill="url(#asChillGlow)"/>
            <path class="as-bday-smoke" d="M68 42 C63 30 74 22 69 11" stroke="#34d399" stroke-width="3" stroke-linecap="round"/>
            <path class="as-bday-smoke" d="M88 38 C83 25 95 17 90 5" stroke="#10b981" stroke-width="3" stroke-linecap="round" style="animation-delay:-0.5s;"/>
            <path class="as-bday-smoke" d="M108 42 C103 30 114 22 109 11" stroke="#38bdf8" stroke-width="2.6" stroke-linecap="round" style="animation-delay:-1s;"/>
            <ellipse cx="88" cy="128" rx="60" ry="11" fill="rgba(6, 95, 70, 0.22)"/>
            <ellipse cx="88" cy="122" rx="54" ry="9" fill="#ffffff" fill-opacity="0.95"/>
            <path d="M124 68 C146 68 148 99 122 103" stroke="#059669" stroke-width="9" stroke-linecap="round"/>
            <path d="M46 58 H130 L123 106 C120 116 110 122 88 122 C66 122 56 116 53 106 Z" fill="url(#asCupGrad)"/>
            <ellipse cx="88" cy="58" rx="42" ry="9.5" fill="#ecfdf5"/>
            <ellipse cx="88" cy="59.5" rx="35" ry="6.5" fill="url(#asCoffeeTop)"/>
            <path d="M59 70 L63 104" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round" opacity="0.30"/>
            <circle cx="26" cy="90" r="5" fill="#34d399" opacity="0.5"/>
            <circle cx="154" cy="50" r="3.8" fill="#38bdf8" opacity="0.55"/>
          </svg>
        </div>

        <div class="${slideAnimCls} relative z-10 flex-1 flex flex-col justify-between min-h-0">
          <div class="flex items-center justify-between gap-2 flex-nowrap">
            <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold inline-flex items-center gap-1.5 truncate" style="background-color: var(--ok-soft); color: var(--ok);">
              <i class="fa-solid fa-mug-hot text-[9.5px]"></i>
              <span>${myRunningToday ? 'Góc thư giãn' : 'Hôm nay trống lịch'} · ${freeCrewCount} NS rảnh</span>
            </span>
            ${switchToShowBtn}
          </div>

          <div class="my-2 flex items-center justify-between gap-4 sm:gap-6 lg:pl-8 xl:pl-12 lg:pr-[176px] xl:pr-[220px]">
            <div class="min-w-0 flex-1 space-y-2">
              <h2 class="text-[20px] sm:text-[26px] font-black tracking-tight leading-[1.15]" style="color: var(--text-primary);">
                Thư giãn chút, <span style="color: var(--ok);">${escapeHtml(curMem.name)}</span>.
              </h2>
              <p class="text-[12px] font-medium leading-relaxed max-w-[420px] line-clamp-2 flex items-start gap-2" style="color: var(--text-secondary);">
                <i class="fa-solid ${idea.icon} text-[11px] mt-1 shrink-0" style="color: var(--ok);"></i>
                <span>${escapeHtml(idea.text)}</span>
              </p>
              <div class="flex items-center gap-2 pt-0.5 flex-wrap">
                <button type="button" onclick="window.asHomeHeroActions?.nextChillIdea()" style="background-color: var(--bg-surface); color: var(--text-primary); border: 1px solid var(--border-subtle);" class="h-8 px-3 rounded-[10px] text-[11px] font-extrabold cursor-pointer inline-flex items-center gap-1.5">
                  <i class="fa-solid fa-shuffle text-[10px]" style="color: var(--ok);"></i>Đổi gợi ý khác
                </button>
                <button type="button" onclick="appActions.openAddModal('${escapeHtml(todayIso)}')" style="background: var(--accent-grad);" class="h-8 px-3 rounded-[10px] border-0 text-white text-[11px] font-extrabold cursor-pointer">
                  + Lên kèo show
                </button>
              </div>
            </div>

            <!-- Thông tin Show kế tiếp rõ nghĩa, đẩy sát vào trung tâm hơn nhờ hình lớn góc phải -->
            <button
              type="button"
              onclick="window.asHomeHeroActions?.setMode('show')"
              class="hidden sm:block text-right pl-5 border-l bg-transparent border-y-0 border-r-0 cursor-pointer shrink-0 transition hover:opacity-85"
              style="border-color: var(--border-subtle);"
            >
              <div class="text-[9.5px] font-extrabold uppercase tracking-wider" style="color: var(--text-muted);">Show kế tiếp</div>
              <div class="text-[21px] sm:text-[25px] font-black leading-tight mt-0.5 whitespace-nowrap" style="color: var(--ok);">
                ${escapeHtml(nextShowTimingText)}
              </div>
              <div class="text-[11px] font-bold truncate max-w-[136px] mt-0.5" style="color: var(--text-secondary);">
                ${nextShow ? escapeHtml(formatLocationDisplay(nextShow.location)) : 'Chưa có lịch mới'}
              </div>
            </button>
          </div>

          <div class="pt-2.5 flex items-center justify-between gap-2 lg:pr-[168px] xl:pr-[210px]" style="border-top: 1px solid var(--border-subtle);">
            ${miniSwitcherHtml}
            <span class="text-[10.5px] font-semibold truncate" style="color: var(--text-muted);">${escapeHtml(formatDayMonth(todayIso))} · Action × Say</span>
          </div>
        </div>
      </section>
    `;
  }

  // ==================== 7. THẺ SHOW SẮP TỚI (DỜI TEXT VÀO TRONG + HÌNH CINEMA POP-OUT TO GÓC DƯỚI PHẢI) ====================
  const backTarget = (state.homeHeroLastFunMode && availableModes.includes(state.homeHeroLastFunMode))
    ? state.homeHeroLastFunMode
    : availableModes[0];
  const backMeta = modeIconMeta[backTarget] || { icon: 'fa-mug-hot', label: 'Quay lại' };
  const backBtnHtml = `
    <button
      type="button"
      onclick="window.asHomeHeroActions?.setMode('${backTarget}')"
      style="background-color: var(--bg-subtle); color: var(--text-secondary); border: 1px solid var(--border-subtle);"
      class="h-7 px-2.5 rounded-full text-[10.5px] font-extrabold cursor-pointer inline-flex items-center gap-1.5 shrink-0"
    >
      <i class="fa-solid fa-arrow-left text-[9px]"></i>
      <i class="fa-solid ${backMeta.icon} text-[10px]" style="color: var(--accent);"></i>
      <span>${escapeHtml(backMeta.label)}</span>
    </button>
  `;

  if (!myUpcomingShows.length) {
    return `
      ${HERO_STYLES_HTML}
      <section class="as-hero-v2 as-hero-surface-show h-full flex flex-col justify-between p-4 sm:p-5">
        <div class="${slideAnimCls} flex-1 flex flex-col justify-between min-h-0">
          <div class="flex items-center justify-between gap-2">${backBtnHtml}</div>
          <div class="my-auto py-4 text-center space-y-2">
            <div class="text-[16px] font-extrabold" style="color: var(--text-primary);">Hiện chưa có show sắp tới</div>
            <button type="button" onclick="appActions.openAddModal('${escapeHtml(todayIso)}')" style="background: var(--accent-grad);" class="h-9 px-4 rounded-[11px] border-0 text-white text-[11.5px] font-extrabold cursor-pointer">+ Nổ Show Mới</button>
          </div>
          <div class="pt-2.5 flex items-center justify-between gap-2" style="border-top: 1px solid var(--border-subtle);">${miniSwitcherHtml}</div>
        </div>
      </section>
    `;
  }

  const showIdx = Math.min(Math.max(0, Number(state.homeHeroShowIdx) || 0), myUpcomingShows.length - 1);
  const sh = myUpcomingShows[showIdx] || myUpcomingShows[0];
  const activeDates = getShowActiveDates(sh);
  const isRunning = activeDates.includes(todayIso);
  const diffDays = diffDaysIso(todayIso, sh.startDate);
  const brief = sh.handoverBrief || {};
  const hasCallSheet = Boolean(brief.callTime || brief.meetingPlace || brief.contactPhone);
  const isOwnerOfShow = sh.ownerId === uid || state.isAdminMode;
  const crewIds = Array.from(new Set([...(sh.memberIds || []), ...(sh.ownerId ? [sh.ownerId] : [])]));
  const weather = typeof window !== 'undefined' && window.asGetShowWeather
    ? window.asGetShowWeather(sh.location, sh.startDate)
    : null;

  const mapsQuery = encodeURIComponent(brief.meetingPlace || sh.location || '');
  const mapsHref = /^https?:\/\//i.test(String(brief.meetingPlace || '').trim())
    ? String(brief.meetingPlace).trim()
    : `https://www.google.com/maps/search/?api=1&query=${mapsQuery}`;
  const cleanPhone = String(brief.contactPhone || '').replace(/[^0-9+]/g, '');
  const telHref = cleanPhone ? `tel:${cleanPhone}` : '';

  return `
    ${HERO_STYLES_HTML}
    <section class="as-hero-v2 is-popout h-full flex flex-col justify-between p-4 sm:p-5">
      <div class="as-hero-bg-layer as-hero-surface-show"></div>

      <!-- Hình minh họa máy quay Cinema lớn Pop-out góc dưới bên phải (Desktop) -->
      <div class="as-hero-pop-art hidden xl:flex items-end justify-end absolute -right-3 -bottom-5 z-20 select-none pointer-events-none -rotate-[4deg]">
        <svg viewBox="0 0 216 138" fill="none" class="w-[224px] h-auto drop-shadow-[0_20px_28px_rgba(234,88,12,0.22)]">
          <defs>
            <radialGradient id="asShowCamGlow" cx="50%" cy="54%" r="50%">
              <stop offset="0%" stop-color="#f97316" stop-opacity="0.34"/>
              <stop offset="100%" stop-color="#dc2626" stop-opacity="0"/>
            </radialGradient>
            <linearGradient id="asCamBody" x1="34" y1="44" x2="146" y2="112" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#27272a"/>
              <stop offset="100%" stop-color="#141418"/>
            </linearGradient>
            <linearGradient id="asCamAccent" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#fb923c"/>
              <stop offset="100%" stop-color="#dc2626"/>
            </linearGradient>
          </defs>
          <ellipse cx="108" cy="76" rx="88" ry="52" fill="url(#asShowCamGlow)"/>
          <path d="M18 32 V20 H30 M186 20 H198 V32 M198 106 V118 H186 M30 118 H18 V106" stroke="#f97316" stroke-width="2.4" stroke-linecap="round" opacity="0.48"/>
          <ellipse cx="106" cy="120" rx="66" ry="8" fill="rgba(20,20,22,0.18)"/>
          <path d="M62 52 V38 C62 34 65 31 69 31 H106 C110 31 113 34 113 38 V52" stroke="#3f3f46" stroke-width="7.5" stroke-linecap="round"/>
          <rect x="40" y="50" width="98" height="62" rx="15" fill="url(#asCamBody)"/>
          <circle class="as-show-dot-pulse" cx="57" cy="65" r="4.5" fill="#ef4444"/>
          <rect x="68" y="62.5" width="26" height="5" rx="2.5" fill="#ffffff" opacity="0.24"/>
          <rect x="52" y="80" width="52" height="19" rx="6" fill="#ffffff" opacity="0.09"/>
          <rect x="136" y="59" width="20" height="44" rx="5" fill="#3f3f46"/>
          <path d="M156 62 L182 52 V110 L156 100 Z" fill="url(#asCamAccent)"/>
          <ellipse cx="182" cy="81" rx="5.5" ry="26" fill="#18181b" opacity="0.35"/>
          <circle cx="118" cy="81" r="13" fill="#18181b" stroke="#fb923c" stroke-width="2.8"/>
          <circle cx="115" cy="78" r="3.6" fill="#38bdf8" opacity="0.9"/>
        </svg>
      </div>

      <div class="${slideAnimCls} relative z-10 flex-1 flex flex-col justify-between min-h-0">
        <!-- Góc trái chỉ còn nút quay lại, bỏ hẳn chữ lặp Còn X ngày -->
        <div class="flex items-center justify-between gap-2 flex-nowrap">
          ${backBtnHtml}
          <button type="button" onclick="appActions.openShowDetail('${escapeHtml(sh.id)}')" class="text-[11px] font-extrabold bg-transparent border-0 cursor-pointer inline-flex items-center gap-1 shrink-0 whitespace-nowrap" style="color: var(--accent);">
            <span>Chi tiết</span>
            <i class="fa-solid fa-arrow-up-right-from-square text-[9px]"></i>
          </button>
        </div>

        <!-- Thân tối giản: dời text trái sâu vào trong + cụm Đếm ngược/nút cân sát hình Cinema Pop-out -->
        <div class="my-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-5 lg:pl-8 xl:pl-12 xl:pr-[228px]">
          <div class="min-w-0 flex-1 space-y-1.5">
            <h2 onclick="appActions.openShowDetail('${escapeHtml(sh.id)}')" class="text-[21px] sm:text-[28px] font-black tracking-tight leading-[1.12] truncate cursor-pointer" style="color: var(--text-primary);">
              ${escapeHtml(formatLocationDisplay(sh.location))}
            </h2>

            <div class="text-[11.5px] sm:text-[12px] font-semibold flex items-center gap-2 flex-wrap" style="color: var(--text-secondary);">
              <span>${escapeHtml(formatDateRangeShort(sh))} (${activeDates.length || 1}n)</span>
              ${weather ? `<span class="opacity-35">·</span><span>${escapeHtml(weather.text.split('·')[0].trim())}${weather.rain ? `, ${escapeHtml(weather.rain.toLowerCase())}` : ''}</span>` : ''}
            </div>

            <div class="flex items-center gap-2 pt-0.5">
              ${renderCrewAvatarStack(crewIds, savedAvatars)}
              <span class="text-[11px] sm:text-[11.5px] font-semibold truncate" style="color: var(--text-muted);">${crewIds.length} nhân sự</span>
            </div>
          </div>

          <div class="flex sm:flex-col items-center sm:items-end justify-between gap-2 w-full sm:w-auto shrink-0">
            <div class="text-left sm:text-right leading-none">
              <div class="text-[9px] sm:text-[9.5px] font-extrabold uppercase tracking-wider" style="color: var(--text-muted);">
                ${brief.callTime ? 'Giờ có mặt' : (isRunning ? 'Trạng thái' : 'Đếm ngược')}
              </div>
              <div class="text-[22px] sm:text-[32px] font-black tracking-tight mt-0.5" style="color: var(--text-primary);">
                ${brief.callTime ? escapeHtml(brief.callTime) : (isRunning ? 'Hôm nay' : (diffDays === 1 ? 'Ngày mai' : `${String(Math.max(0, diffDays)).padStart(2, '0')} ngày`))}
              </div>
            </div>

            <div class="flex items-center gap-1.5">
              ${hasCallSheet ? `
                <a href="${escapeHtml(mapsHref)}" target="_blank" rel="noopener" style="background-color: var(--bg-subtle); color: var(--text-primary); border: 1px solid var(--border-subtle);" class="h-7 sm:h-8 px-2.5 rounded-[9px] sm:rounded-[10px] text-[10.5px] sm:text-[11px] font-bold inline-flex items-center no-underline">Maps</a>
                ${telHref ? `<a href="${escapeHtml(telHref)}" style="background-color: var(--bg-subtle); color: var(--text-primary); border: 1px solid var(--border-subtle);" class="h-7 sm:h-8 px-2.5 rounded-[9px] sm:rounded-[10px] text-[10.5px] sm:text-[11px] font-bold inline-flex items-center no-underline">Gọi</a>` : ''}
                <button type="button" onclick="appActions.openQuickExpenseModal()" style="background: var(--accent-grad);" class="h-7 sm:h-8 px-2.5 sm:px-3 rounded-[9px] sm:rounded-[10px] border-0 text-[10.5px] sm:text-[11px] font-extrabold text-white cursor-pointer">+ Chi phí</button>
              ` : `
                ${isOwnerOfShow ? `
                  <button type="button" onclick="appActions.openCallSheetFromHome('${escapeHtml(sh.id)}')" style="background-color: var(--bg-subtle); color: var(--accent); border: 1px solid var(--border-subtle);" class="h-7 sm:h-8 px-2.5 sm:px-3 rounded-[9px] sm:rounded-[10px] text-[10.5px] sm:text-[11px] font-extrabold cursor-pointer">+ Call Sheet</button>
                ` : `
                  <a href="${escapeHtml(mapsHref)}" target="_blank" rel="noopener" style="background-color: var(--bg-subtle); color: var(--text-primary); border: 1px solid var(--border-subtle);" class="h-7 sm:h-8 px-2.5 rounded-[9px] sm:rounded-[10px] text-[10.5px] sm:text-[11px] font-bold inline-flex items-center no-underline">Maps</a>
                `}
                <button type="button" onclick="appActions.openQuickExpenseModal()" style="background: var(--accent-grad);" class="h-7 sm:h-8 px-2.5 sm:px-3 rounded-[9px] sm:rounded-[10px] border-0 text-[10.5px] sm:text-[11px] font-extrabold text-white cursor-pointer">+ Chi phí</button>
              `}
            </div>
          </div>
        </div>

        <div class="pt-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar xl:pr-[220px]" style="border-top: 1px solid var(--border-subtle);">
          ${myUpcomingShows.slice(0, 6).map((item, idx) => {
            const act = idx === showIdx;
            const isOwn = item.ownerId === uid;
            return `
              <button
                type="button"
                onclick="window.asHomeHeroActions?.pickHeroShow(${idx})"
                class="h-7 px-2.5 rounded-full text-[11px] border-0 cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition"
                style="background:${act ? 'var(--accent-soft)' : 'transparent'}; color:${act ? 'var(--accent)' : 'var(--text-muted)'}; font-weight:${act ? '800' : '600'};"
              >
                <span class="w-1.5 h-1.5 rounded-full shrink-0" style="background:${isOwn ? 'var(--accent)' : '#38bdf8'}; opacity:${act ? '1' : '0.45'};"></span>
                <span>${escapeHtml(formatLocationDisplay(item.location))}</span>
                <span class="text-[10px] opacity-70">${escapeHtml(formatDateRangeShort(item))}</span>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    </section>
  `;
}

/**
 * Các Modal phụ trợ cho Hero (Viết Crew Note, Góp nhạc Vinyl, Danh sách phát Playlist)
 */
function renderHeroModalsHtml() {
  const uid = state.currentUserId;
  const social = (state.heroSocial && typeof state.heroSocial === 'object') ? state.heroSocial : {};
  let html = '';

  if (state.homeNoteModalOpen) {
    const myNote = social.notes?.[uid]?.text || '';
    html += `
      <div onclick="window.asHomeHeroActions?.closeNoteModal()" class="as-backdrop-anim fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4">
        <div onclick="event.stopPropagation()" style="background-color: var(--bg-elevated); color: var(--text-primary); border: 1px solid var(--border-default);" class="as-sheet-slide-up w-full max-w-[360px] rounded-[22px] p-5 space-y-3.5 shadow-2xl">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-[14px] font-extrabold">Viết Crew Note (tự xóa sau 24h)</h3>
            <button type="button" onclick="window.asHomeHeroActions?.closeNoteModal()" style="background-color: var(--bg-subtle); color: var(--text-secondary);" class="w-7 h-7 rounded-full border-0 text-xs cursor-pointer">✕</button>
          </div>
          <input
            id="as-hero-note-inp"
            type="text"
            maxlength="48"
            value="${escapeHtml(myNote)}"
            placeholder="VD: Đang ở Q1, ai rảnh cà phê không?"
            onkeydown="if(event.key==='Enter'){event.preventDefault();window.asHomeHeroActions?.saveMyNote();}"
            style="background-color: var(--bg-subtle); color: var(--text-primary);"
            class="w-full h-10 px-3.5 rounded-[12px] border-0 text-[12.5px] font-semibold focus:outline-none"
          />
          <div class="flex items-center gap-2">
            <button type="button" onclick="window.asHomeHeroActions?.closeNoteModal()" style="background-color: var(--bg-subtle); color: var(--text-primary);" class="h-9 px-4 rounded-[11px] border-0 text-[12px] font-bold cursor-pointer">Hủy</button>
            <button type="button" onclick="window.asHomeHeroActions?.saveMyNote()" style="background: var(--accent-grad);" class="flex-1 h-9 rounded-[11px] border-0 text-white text-[12px] font-extrabold cursor-pointer">Đăng Note</button>
          </div>
        </div>
      </div>
    `;
  }

  if (state.homeVinylAddModalOpen) {
    html += `
      <div onclick="window.asHomeHeroActions?.closeVinylAddModal()" class="as-backdrop-anim fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4">
        <div onclick="event.stopPropagation()" style="background-color: var(--bg-elevated); color: var(--text-primary); border: 1px solid var(--border-default);" class="as-sheet-slide-up w-full max-w-[380px] rounded-[22px] p-5 space-y-3 shadow-2xl">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-[14px] font-extrabold">Góp nhạc vào Studio Vinyl</h3>
            <button type="button" onclick="window.asHomeHeroActions?.closeVinylAddModal()" style="background-color: var(--bg-subtle); color: var(--text-secondary);" class="w-7 h-7 rounded-full border-0 text-xs cursor-pointer">✕</button>
          </div>
          <div class="space-y-2.5">
            <input id="as-vinyl-title-inp" type="text" maxlength="64" placeholder="Tên bài hát / Playlist..." style="background-color: var(--bg-subtle); color: var(--text-primary);" class="w-full h-10 px-3.5 rounded-[12px] border-0 text-[12px] font-semibold focus:outline-none" />
            <input id="as-vinyl-url-inp" type="url" placeholder="Dán link YouTube hoặc Spotify..." style="background-color: var(--bg-subtle); color: var(--text-primary);" class="w-full h-10 px-3.5 rounded-[12px] border-0 text-[12px] font-medium focus:outline-none" />
            <input id="as-vinyl-tag-inp" type="text" maxlength="18" placeholder="Thể loại (VD: Chill Dựng, Roadtrip...)" style="background-color: var(--bg-subtle); color: var(--text-primary);" class="w-full h-10 px-3.5 rounded-[12px] border-0 text-[12px] font-medium focus:outline-none" />
          </div>
          <div class="flex items-center gap-2 pt-1">
            <button type="button" onclick="window.asHomeHeroActions?.closeVinylAddModal()" style="background-color: var(--bg-subtle); color: var(--text-primary);" class="h-9 px-4 rounded-[11px] border-0 text-[12px] font-bold cursor-pointer">Hủy</button>
            <button type="button" onclick="window.asHomeHeroActions?.saveVinylTrack()" style="background: var(--accent-grad);" class="flex-1 h-9 rounded-[11px] border-0 text-white text-[12px] font-extrabold cursor-pointer">Thêm &amp; Phát ngay</button>
          </div>
        </div>
      </div>
    `;
  }

  if (state.homeVinylPlaylistOpen) {
    const tracks = getAllVinylTracks();
    const curIdx = (Number(state.homeVinylIdx) || 0) % tracks.length;
    html += `
      <div onclick="window.asHomeHeroActions?.closeVinylPlaylistModal()" class="as-backdrop-anim fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4">
        <div onclick="event.stopPropagation()" style="background-color: var(--bg-elevated); color: var(--text-primary); border: 1px solid var(--border-default);" class="as-sheet-slide-up w-full max-w-md rounded-t-[24px] sm:rounded-[22px] max-h-[84dvh] flex flex-col overflow-hidden shadow-2xl">
          <div style="background-color: var(--bg-subtle); border-color: var(--border-subtle);" class="px-5 py-3.5 border-b flex items-center justify-between gap-2 shrink-0">
            <div>
              <h3 class="text-[14px] font-extrabold">Playlist Studio Vinyl (${tracks.length})</h3>
              <p class="text-[10.5px]" style="color: var(--text-muted);">Bấm vào bất kỳ bài nào để phát trực tiếp</p>
            </div>
            <button type="button" onclick="window.asHomeHeroActions?.closeVinylPlaylistModal()" style="background-color: var(--bg-surface); color: var(--text-secondary);" class="w-8 h-8 rounded-full border-0 text-xs cursor-pointer">✕</button>
          </div>

          <div class="flex-1 min-h-0 overflow-y-auto custom-scroll p-4 space-y-2">
            ${tracks.map((tr, idx) => {
              const act = idx === curIdx;
              const meta = parseMusicEmbedMeta(tr.url);
              const canDel = !tr.isDefault && (tr.addedBy === uid || state.isAdminMode);
              return `
                <div style="background-color: ${act ? 'var(--accent-soft)' : 'var(--bg-subtle)'};" class="p-2.5 rounded-[13px] flex items-center justify-between gap-2.5">
                  <button
                    type="button"
                    onclick="window.asHomeHeroActions?.selectVinylTrack(${idx}, true); window.asHomeHeroActions?.closeVinylPlaylistModal();"
                    class="flex items-center gap-2.5 min-w-0 flex-1 bg-transparent border-0 p-0 text-left cursor-pointer"
                  >
                    <span style="background: ${act ? 'var(--accent-grad)' : 'var(--bg-surface)'}; color: ${act ? '#fff' : 'var(--text-primary)'};" class="w-8 h-8 rounded-[10px] inline-flex items-center justify-center text-[11px] shrink-0">
                      <i class="fa-solid ${act && _vinylPlayerActive ? 'fa-volume-high' : 'fa-play'}"></i>
                    </span>
                    <div class="min-w-0">
                      <div class="text-[12px] font-extrabold truncate" style="color: var(--text-primary);">${escapeHtml(tr.title)}</div>
                      <div class="text-[10px] truncate" style="color: var(--text-secondary);">${escapeHtml(tr.artist || 'Action × Say')} · ${escapeHtml(tr.tag || 'Chill')}</div>
                    </div>
                  </button>

                  <div class="flex items-center gap-1 shrink-0">
                    <a href="${escapeHtml(tr.url || '#')}" target="_blank" rel="noopener" title="${escapeHtml(meta.label)}" style="background-color: var(--bg-surface); color: var(--text-secondary);" class="w-7 h-7 rounded-[8px] inline-flex items-center justify-center text-[11px] no-underline">
                      <i class="${meta.icon}"></i>
                    </a>
                    ${canDel ? `
                      <button type="button" onclick="window.asHomeHeroActions?.deleteVinylTrack('${escapeHtml(tr.id)}')" title="Xóa bài" style="background-color: var(--danger-soft); color: var(--danger);" class="w-7 h-7 rounded-[8px] border-0 inline-flex items-center justify-center text-[10.5px] cursor-pointer">
                        <i class="fa-solid fa-trash"></i>
                      </button>
                    ` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          <div style="background-color: var(--bg-subtle); border-color: var(--border-subtle);" class="px-4 py-3 border-t flex items-center gap-2 shrink-0">
            <button type="button" onclick="window.asHomeHeroActions?.closeVinylPlaylistModal(); window.asHomeHeroActions?.openVinylAddModal();" style="background: var(--accent-grad);" class="flex-1 h-9 rounded-[11px] border-0 text-white text-[12px] font-extrabold cursor-pointer">+ Góp thêm bài mới</button>
          </div>
        </div>
      </div>
    `;
  }

  return html;
}

/**
 * Chọn chủ đề thẻ Ngày trống theo cài đặt Admin hoặc tự động theo tháng
 */
function resolveEmptyDaySeasonMeta(selectedIso) {
  const rawCfg = state.studioBroadcast?.homeSeasonTheme || state.themeConfig?.homeSeasonTheme || (() => {
    try { return localStorage.getItem('as_home_season_theme_2026') || 'auto'; } catch { return 'auto'; }
  })();
  const month = Number(String(selectedIso || '').split('-')[1]) || (new Date().getMonth() + 1);
  let theme = rawCfg;
  if (theme === 'auto') {
    if (month === 12) theme = 'christmas';
    else if (month === 1 || month === 2) theme = 'tet';
    else if (month === 9) theme = 'midautumn';
    else if (month === 10) theme = 'halloween';
    else if (month >= 6 && month <= 8) theme = 'summer';
    else theme = 'none';
  }

  const map = {
    christmas: { tag: 'NOEL', highlight: 'thơ mộng', quote: 'Gió mùa lướt qua trường quay vắng — rủ ekip làm ly cà phê nóng, giữ nhịp cho cú bứt tốc kế tiếp.' },
    tet: { tag: 'KHAI XUÂN', highlight: 'rực rỡ', quote: 'Đầu năm thảnh thơi — nạp đầy năng lượng sẵn sàng rước kèo lớn về cho cả team!' },
    midautumn: { tag: 'TRUNG THU', highlight: 'đoàn viên', quote: 'Trăng rằm sáng tỏ — nghỉ tay thưởng trà, chờ những thước phim đỉnh cao tiếp theo.' },
    halloween: { tag: 'HALLOWEEN', highlight: 'bí ẩn', quote: 'Phim trường yên ắng bất thường — tranh thủ sạc pin, bảo dưỡng thiết bị trước mùa cao điểm.' },
    summer: { tag: 'MÙA HÈ', highlight: 'biển gọi', quote: 'Trời xanh nắng vàng — kiểm tra ND filter và flycam sẵn sàng nhận kèo biển đảo!' },
    none: { tag: 'NGÀY TRỐNG', highlight: 'thư thái', quote: 'Hôm nay chưa có lịch quay dựng — bấm Cứu đói để lên kèo mới hoặc nghỉ ngơi dưỡng sức.' }
  };
  return map[theme] || map.none;
}

/**
 * Render toàn bộ Trang Chủ (Home)
 */
export function renderHomeTabHtml() {
  const uid = state.currentUserId;
  const curMem = getMember(uid) || { id: uid, name: 'Thành viên', bg: '#141416', text: '#ffffff' };
  const savedAvatars = readSavedAvatarsMap();
  const curProf = state.memberProfiles?.[uid] || {};
  const myAvatarSrc = curProf.avatarUrl || curProf.avatar || savedAvatars[uid] || '';
  const logoSrc = getEffectiveLogoSrc();
  const isDark = isDarkModeActive();
  const bellCount = getBellAlertsCount();
  const todayIso = getTodayISO();
  const todayParts = todayIso.split('-').map(Number);

  const selectedDate = state.homeSelectedDate || todayIso;
  const calYear = Number(state.homeCalYear) || todayParts[0];
  const calMonth = Number(state.homeCalMonth) || todayParts[1];
  const prevMonth = calMonth === 1 ? 12 : calMonth - 1;
  const prevYear = calMonth === 1 ? calYear - 1 : calYear;
  const nextMonth = calMonth === 12 ? 1 : calMonth + 1;
  const nextYear = calMonth === 12 ? calYear + 1 : calYear;
  const showTodayBtn = selectedDate !== todayIso || calYear !== todayParts[0] || calMonth !== todayParts[1];

  const allValidShows = getActiveNonCancelledShows().filter(s => !s.isPersonalBusy);
  const officialShows = allValidShows.filter(s => !s.isHold);

  // Show sắp tới của chính người dùng
  const myUpcomingShows = officialShows
    .filter(sh => (sh.ownerId === uid || (sh.memberIds || []).includes(uid)) && (sh.endDate || sh.startDate) >= todayIso)
    .sort((a, b) => String(a.startDate || '').localeCompare(String(b.startDate || '')));
  const myRunningToday = myUpcomingShows.some(sh => getShowActiveDates(sh).includes(todayIso));

  // Đếm nhân sự rảnh hôm nay
  const busyTodaySet = new Set();
  allValidShows.forEach(sh => {
    if (getShowActiveDates(sh).includes(todayIso)) {
      (sh.memberIds || []).forEach(id => busyTodaySet.add(id));
    }
  });
  const freeCrewCount = Math.max(0, (state.members || []).length - busyTodaySet.size);

  // Mật độ 7 ngày tới
  const dowLabels = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const next7 = Array.from({ length: 7 }, (_, i) => {
    const iso = addDaysIso(todayIso, i);
    const dt = new Date(`${iso}T00:00:00`);
    const cnt = officialShows.filter(sh => getShowActiveDates(sh).includes(iso)).length;
    return {
      iso,
      day: dt.getDate(),
      dow: i === 0 ? 'Nay' : dowLabels[dt.getDay()],
      cnt,
      isSelected: iso === selectedDate
    };
  });
  const total7Shows = next7.reduce((s, d) => s + d.cnt, 0);
  const max7Cnt = Math.max(1, ...next7.map(d => d.cnt));
  const peak7 = [...next7].sort((a, b) => b.cnt - a.cnt)[0];

  // Cảnh báo "Cần xử lý ngay"
  const dismissedSet = new Set(Array.isArray(state.homeDismissedAlerts) ? state.homeDismissedAlerts : []);
  const alerts = [];
  if (peak7 && peak7.cnt >= 4) {
    const id = `peak_${peak7.iso}`;
    if (!dismissedSet.has(id)) {
      alerts.push({
        id,
        tone: 'danger',
        icon: 'fa-triangle-exclamation',
        title: `Đông show ngày ${formatDayMonth(peak7.iso)}`,
        sub: `${peak7.cnt} show chạy cùng ngày`,
        ctaLabel: 'Xem lịch',
        ctaClick: `appActions.setHomeSelectedDate('${peak7.iso}')`
      });
    }
  }
  const missingRoleShows = officialShows.filter(sh =>
    (sh.endDate || sh.startDate) >= todayIso &&
    (sh.memberIds || []).some(mid => !Array.isArray(sh.roles?.[mid]) || sh.roles[mid].length === 0)
  );
  if (missingRoleShows.length > 0) {
    const first = missingRoleShows[0];
    const id = `role_${first.id}`;
    if (!dismissedSet.has(id)) {
      alerts.push({
        id,
        tone: 'warning',
        icon: 'fa-user-tag',
        title: `${formatLocationDisplay(first.location)} (${formatDayMonth(first.startDate)}) chưa gắn vai`,
        sub: `${missingRoleShows.length} show sắp tới thiếu vai trò`,
        ctaLabel: 'Gắn vai trò',
        ctaClick: `appActions.openEditModal('${escapeHtml(first.id)}')`
      });
    }
  }

  // Lịch tháng mini độc lập
  const daysInMonth = new Date(calYear, calMonth, 0).getDate();
  const firstDow = new Date(calYear, calMonth - 1, 1).getDay();
  const leadingBlanks = firstDow === 0 ? 6 : firstDow - 1;
  const dayShowMap = {};
  allValidShows.forEach(sh => {
    getShowActiveDates(sh).forEach(iso => {
      if (!dayShowMap[iso]) dayShowMap[iso] = [];
      dayShowMap[iso].push(sh);
    });
  });

  const selectedDayShows = (dayShowMap[selectedDate] || []).filter(s => !s.isHold);
  const selectedDayBusySet = new Set();
  const selectedDayHoldSet = new Set();
  (dayShowMap[selectedDate] || []).forEach(sh => {
    (sh.memberIds || []).forEach(id => {
      if (sh.isHold) selectedDayHoldSet.add(id);
      else selectedDayBusySet.add(id);
    });
  });
  const selectedDayFreeCount = Math.max(0, (state.members || []).length - selectedDayBusySet.size - selectedDayHoldSet.size);

  // Bảng Vàng tháng hiện tại
  const monthPrefix = `${todayParts[0]}-${String(todayParts[1]).padStart(2, '0')}-`;
  const monthShows = officialShows.filter(s => String(s.startDate || '').startsWith(monthPrefix));
  const rankedCrew = (state.members || []).map(m => ({
    ...m,
    cnt: monthShows.filter(s => (s.memberIds || []).includes(m.id)).length
  })).sort((a, b) => b.cnt - a.cnt || String(a.name || '').localeCompare(String(b.name || ''), 'vi'));
  const myRankIdx = rankedCrew.findIndex(m => m.id === uid);
  const myRankCount = myRankIdx >= 0 ? rankedCrew[myRankIdx].cnt : 0;
  const thirdCount = rankedCrew[2]?.cnt || 0;
  const toPodium = Math.max(0, thirdCount - myRankCount + (myRankIdx > 2 ? 1 : 0));

  // Hậu kỳ cần xử lý
  const postPendingShows = officialShows
    .filter(sh => (sh.ownerId === uid || (sh.memberIds || []).includes(uid)) && (sh.endDate || sh.startDate) < todayIso && (sh.postStatus || 'pending') !== 'done')
    .sort((a, b) => String(b.startDate || '').localeCompare(String(a.startDate || '')))
    .slice(0, 5);

  const bc = state.studioBroadcast;
  const showBroadcast = Boolean(bc && bc.enabled && String(bc.text || '').trim());
  const seasonMeta = resolveEmptyDaySeasonMeta(selectedDate);

  return `
    <div style="font-family: var(--app-font); background-color: var(--bg-canvas); color: var(--text-primary);" class="flex-1 flex flex-col min-h-0 min-w-0 tabular-nums">
      <!-- Header Trang chủ đồng bộ 100% vị trí Logo & nút phải với header.ui.js -->
      <header style="background-color: var(--bg-surface); border-color: var(--border-subtle);" class="shrink-0 border-b z-30">
        ${showBroadcast ? `
          <div id="studio-broadcast-banner" data-studio-broadcast="1" style="background: var(--accent-grad);" class="px-3 py-1 text-white text-[11px] font-bold flex items-center justify-between gap-2">
            <span class="truncate"><i class="fa-solid fa-bullhorn mr-1.5"></i>${escapeHtml(bc.text)}</span>
            <button type="button" onclick="appActions.dismissBroadcast()" class="w-5 h-5 rounded-full bg-white/20 text-white text-[10px] font-extrabold border-0 inline-flex items-center justify-center shrink-0 cursor-pointer">✕</button>
          </div>
        ` : ''}

        <div style="padding-top: max(6px, env(safe-area-inset-top));" class="px-3 sm:px-5 pb-1.5 flex items-center justify-between gap-2">
          <div class="flex items-center gap-2.5 min-w-0">
            <div onclick="appActions.tapLogoSecret()" class="w-8 h-8 rounded-[10px] overflow-hidden shrink-0 cursor-pointer flex items-center justify-center text-white font-extrabold text-[10px]" style="background-color: var(--hero-bg);">
              <img data-brand-logo="true" src="${escapeHtml(logoSrc)}" onerror="this.onerror=null;this.src='${FALLBACK_LOGO_SVG}'" alt="Action x Say" class="w-full h-full object-cover block" />
            </div>
            <div class="min-w-0 leading-tight">
              <div class="text-[13px] font-extrabold tracking-tight truncate">ACTION x SAY</div>
              <div class="text-[10px] font-semibold flex items-center gap-1.5">
                <span style="color: var(--text-secondary);">${Number(state.selectedYear) || todayParts[0]}</span>
                <span class="inline-flex items-center gap-1" style="color: ${state.cloudSynced ? 'var(--ok)' : 'var(--warning)'};">
                  <span class="w-1.5 h-1.5 rounded-full shrink-0" style="background-color: ${state.cloudSynced ? 'var(--ok)' : 'var(--warning)'};"></span>
                  <span>${state.cloudSynced ? 'Cloud' : 'Local'}</span>
                </span>
              </div>
            </div>
          </div>

          <div class="flex items-center gap-1.5 shrink-0">
            ${state.isAdminMode ? `
              <button type="button" onclick="appActions.enterBackendPortal()" style="background: var(--accent-grad);" class="h-7 px-2.5 rounded-full border-0 text-white text-[10px] font-extrabold uppercase tracking-wide inline-flex items-center gap-1 cursor-pointer shrink-0">
                <i class="fa-solid fa-shield-halved text-[10px]"></i><span>ADMIN</span>
              </button>
            ` : ''}
            <button type="button" onclick="appActions.toggleThemeMode()" style="background-color: var(--bg-subtle); color: var(--text-primary);" class="w-8 h-8 rounded-full border-0 text-xs inline-flex items-center justify-center cursor-pointer shrink-0" title="Đổi giao diện Sáng / Tối">
              <i class="fa-regular ${isDark ? 'fa-sun text-amber-300' : 'fa-moon'}"></i>
            </button>
            <button type="button" onclick="holdBellActions.openBellDrawer()" style="background-color: var(--bg-subtle); color: var(--text-primary);" class="relative w-8 h-8 rounded-full border-0 text-xs inline-flex items-center justify-center cursor-pointer shrink-0" title="Lịch giữ chỗ">
              <i class="fa-regular fa-bell"></i>
              ${bellCount > 0 ? `<span style="background: var(--accent-grad);" class="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full text-white text-[9px] font-bold flex items-center justify-center">${bellCount}</span>` : ''}
            </button>
            <button type="button" onclick="appActions.openCrewPassModal()" title="Hồ sơ & Thẻ VIP" class="w-8 h-8 rounded-full overflow-hidden shrink-0 cursor-pointer border-0 p-0 font-bold text-[10px] inline-flex items-center justify-center text-white" style="background-color: ${escapeHtml(curMem.bg || '#141416')};">
              ${myAvatarSrc ? `<img src="${escapeHtml(myAvatarSrc)}" alt="${escapeHtml(curMem.name)}" class="w-full h-full object-cover block" />` : escapeHtml(getMemberInitials(curMem))}
            </button>
          </div>
        </div>
      </header>

      <!-- Thân Trang chủ -->
      <main
        onscroll="window.asHandleLandscapeScroll && window.asHandleLandscapeScroll(this)"
        style="-webkit-overflow-scrolling: touch;"
        class="as-home-main flex-1 min-h-0 overflow-y-auto custom-scroll px-3 sm:px-5 pt-3"
      >
        <div class="max-w-6xl mx-auto space-y-4">
          <!-- HÀNG 1: HERO (8 cols) + MẬT ĐỘ 7 NGÀY (4 cols) -->
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div class="lg:col-span-8">
              ${renderHeroSectionHtml({
                uid,
                curMem,
                todayIso,
                savedAvatars,
                freeCrewCount,
                myUpcomingShows,
                myRunningToday
              })}
            </div>

            <section class="lg:col-span-4 as-humind-card rounded-[22px] p-4 flex flex-col justify-between gap-3 border" style="border-color: var(--border-subtle);">
              <div class="flex items-start justify-between gap-2">
                <div>
                  <h3 class="text-[13.5px] font-extrabold">Mật độ show 7 ngày tới</h3>
                  <p class="text-[11px] mt-0.5" style="color: var(--text-muted);">Chạm cột ngày để xem lịch &amp; ekip</p>
                </div>
                <span class="px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold shrink-0" style="background-color: var(--accent-soft); color: var(--accent);">${total7Shows} show</span>
              </div>

              <div class="grid grid-cols-7 gap-1 items-end py-1">
                ${next7.map(d => {
                  const barH = d.cnt === 0 ? 5 : Math.max(16, Math.round((d.cnt / max7Cnt) * 68));
                  return `
                    <button
                      type="button"
                      onclick="appActions.setHomeSelectedDate('${d.iso}')"
                      class="flex flex-col items-center gap-1 py-1.5 px-0.5 rounded-[12px] border-0 cursor-pointer transition"
                      style="background-color: ${d.isSelected ? 'var(--accent-soft)' : 'transparent'};"
                    >
                      <span class="text-[10px] font-extrabold" style="color: ${d.cnt > 0 ? 'var(--accent)' : 'var(--text-muted)'};">${d.cnt}</span>
                      <div class="w-full h-[70px] flex items-end justify-center">
                        <span class="w-3 rounded-full" style="height:${barH}px; background:${d.cnt > 0 ? 'var(--accent-grad)' : 'var(--bg-subtle)'};"></span>
                      </div>
                      <div class="leading-tight text-center">
                        <div class="text-[10px] font-extrabold" style="color: ${d.isSelected ? 'var(--accent)' : 'var(--text-primary)'};">${d.day}</div>
                        <div class="text-[9px] font-semibold" style="color: var(--text-muted);">${d.dow}</div>
                      </div>
                    </button>
                  `;
                }).join('')}
              </div>

              <div class="rounded-[12px] px-3 py-2 flex items-center justify-between text-[11px]" style="background-color: var(--bg-subtle);">
                <span style="color: var(--text-secondary);">Cao điểm tuần tới</span>
                <span class="font-extrabold">${peak7 && peak7.cnt > 0 ? `${peak7.dow} ${formatDayMonth(peak7.iso)} · ${peak7.cnt} show` : 'Nhẹ nhàng'}</span>
              </div>
            </section>
          </div>

          <!-- HÀNG 2: CẦN XỬ LÝ NGAY -->
          ${alerts.length > 0 ? `
            <section class="as-humind-card rounded-[20px] p-4 border space-y-2.5" style="border-color: var(--border-subtle);">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <span class="w-2 h-2 rounded-full" style="background-color: var(--danger);"></span>
                  <h3 class="text-[13px] font-extrabold">Cần xử lý ngay</h3>
                  <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold" style="background-color: var(--danger-soft); color: var(--danger);">${alerts.length} việc</span>
                </div>
                <button type="button" onclick="appActions.toggleHomeAlertsExpanded()" class="text-[11px] font-bold bg-transparent border-0 cursor-pointer" style="color: var(--text-muted);">
                  ${state.homeAlertsExpanded === false ? 'Mở rộng ▾' : 'Thu gọn ▴'}
                </button>
              </div>
              ${state.homeAlertsExpanded === false ? '' : `
                <div class="space-y-2">
                  ${alerts.map(a => `
                    <div style="background-color: var(--bg-subtle);" class="p-2.5 rounded-[14px] flex items-center justify-between gap-2.5">
                      <div class="flex items-center gap-2.5 min-w-0">
                        <span style="background-color:${a.tone === 'danger' ? 'var(--danger-soft)' : 'var(--warning-soft)'}; color:${a.tone === 'danger' ? 'var(--danger)' : 'var(--warning)'};" class="w-8 h-8 rounded-[10px] inline-flex items-center justify-center text-xs shrink-0">
                          <i class="fa-solid ${a.icon}"></i>
                        </span>
                        <div class="min-w-0">
                          <div class="text-[12px] font-extrabold truncate">${escapeHtml(a.title)}</div>
                          <div class="text-[10.5px] truncate" style="color: var(--text-secondary);">${escapeHtml(a.sub)}</div>
                        </div>
                      </div>
                      <div class="flex items-center gap-1.5 shrink-0">
                        <button type="button" onclick="${a.ctaClick}" style="background-color: var(--bg-surface); color: var(--text-primary);" class="h-7 px-2.5 rounded-[9px] border-0 text-[10.5px] font-extrabold cursor-pointer whitespace-nowrap">${escapeHtml(a.ctaLabel)}</button>
                        <button type="button" onclick="appActions.dismissHomeAlert('${escapeHtml(a.id)}')" style="background-color: var(--bg-surface); color: var(--text-muted);" class="w-7 h-7 rounded-[9px] border-0 text-[10.5px] cursor-pointer"><i class="fa-solid fa-check"></i></button>
                      </div>
                    </div>
                  `).join('')}
                </div>
              `}
            </section>
          ` : ''}

          <!-- HÀNG 3: LỊCH MINI + SHOW TRONG NGÀY -->
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <section class="lg:col-span-5 as-humind-card rounded-[22px] overflow-hidden border" style="border-color: var(--border-subtle);">
              <!-- Thanh điều hướng Lịch tối ưu chống cắt chữ trên Mobile -->
              <div style="background-color: var(--hero-bg);" class="px-3.5 py-2.5 text-white flex items-center justify-between gap-2">
                <div class="flex items-center gap-1.5 min-w-0">
                  <button type="button" onclick="appActions.setHomeCalendarMonth(${prevYear}, ${prevMonth})" class="w-7 h-7 rounded-full bg-white/10 text-white border-0 text-xs font-bold cursor-pointer shrink-0">‹</button>
                  <span class="text-[12.5px] font-extrabold whitespace-nowrap px-1">
                    <span class="sm:hidden">T${calMonth} / ${calYear}</span>
                    <span class="hidden sm:inline">Tháng ${calMonth}, ${calYear}</span>
                  </span>
                  <button type="button" onclick="appActions.setHomeCalendarMonth(${nextYear}, ${nextMonth})" class="w-7 h-7 rounded-full bg-white/10 text-white border-0 text-xs font-bold cursor-pointer shrink-0">›</button>
                </div>

                <div class="flex items-center gap-1.5 shrink-0">
                  ${showTodayBtn ? `
                    <button type="button" onclick="appActions.goHomeToday()" class="h-7 px-2.5 rounded-full bg-white/15 text-white border-0 text-[10.5px] font-bold cursor-pointer whitespace-nowrap shrink-0">Hôm nay</button>
                  ` : ''}
                  <button type="button" onclick="appActions.openAddModal('${escapeHtml(selectedDate)}')" style="background: var(--accent-grad);" class="h-7 px-2.5 rounded-full border-0 text-white text-[10.5px] font-extrabold cursor-pointer whitespace-nowrap shrink-0">+ Nổ show</button>
                </div>
              </div>

              <div class="p-3.5 space-y-2.5">
                <div class="grid grid-cols-7 text-center text-[10px] font-bold" style="color: var(--text-muted);">
                  <span>T2</span><span>T3</span><span>T4</span><span>T5</span><span>T6</span><span>T7</span><span style="color: var(--danger);">CN</span>
                </div>

                <div class="grid grid-cols-7 gap-1 text-center">
                  ${Array.from({ length: leadingBlanks }, () => `<span class="h-9"></span>`).join('')}
                  ${Array.from({ length: daysInMonth }, (_, i) => {
                    const d = i + 1;
                    const iso = `${calYear}-${String(calMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                    const showsOnDay = dayShowMap[iso] || [];
                    const offCnt = showsOnDay.filter(s => !s.isHold).length;
                    const isSel = iso === selectedDate;
                    const isTod = iso === todayIso;
                    return `
                      <button
                        type="button"
                        onclick="appActions.setHomeSelectedDate('${iso}')"
                        style="${isSel
                          ? 'background: var(--accent-grad); color: #ffffff;'
                          : isTod
                            ? 'background-color: var(--accent-soft); color: var(--accent);'
                            : 'background: transparent; color: var(--text-primary);'
                        }"
                        class="h-9 rounded-[11px] border-0 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition"
                      >
                        <span class="text-[11.5px] font-extrabold leading-none">${d}</span>
                        <span class="w-1.5 h-1.5 rounded-full" style="background-color:${offCnt > 0 ? (isSel ? '#ffffff' : 'var(--accent)') : 'transparent'};"></span>
                      </button>
                    `;
                  }).join('')}
                </div>

                <div style="border-color: var(--border-subtle);" class="pt-2.5 border-t space-y-2">
                  <div class="flex items-center justify-between gap-2 text-[10.5px] font-bold">
                    <div class="flex items-center gap-2.5">
                      <span style="color: var(--ok);">● ${selectedDayFreeCount} Rảnh</span>
                      <span style="color: var(--warning);">● ${selectedDayHoldSet.size} Giữ</span>
                      <span style="color: var(--accent);">● ${selectedDayBusySet.size} Đi show</span>
                    </div>
                    <button type="button" onclick="appActions.setTab('free_finder')" class="bg-transparent border-0 text-[10.5px] font-extrabold cursor-pointer" style="color: var(--accent);">Check nhiều ngày →</button>
                  </div>

                  <div class="flex flex-wrap gap-1.5">
                    ${(state.members || []).map(m => {
                      const isGoing = selectedDayBusySet.has(m.id);
                      const isHold = selectedDayHoldSet.has(m.id);
                      const dot = isGoing ? 'var(--accent)' : isHold ? 'var(--warning)' : 'var(--ok)';
                      return `
                        <span style="background-color: var(--bg-subtle); color: var(--text-primary);" class="px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1">
                          <span class="w-1.5 h-1.5 rounded-full" style="background-color:${dot};"></span>
                          <span>${escapeHtml(m.name)}</span>
                        </span>
                      `;
                    }).join('')}
                  </div>
                </div>
              </div>
            </section>

            <!-- SHOW TRONG NGÀY ĐANG CHỌN -->
            <section class="lg:col-span-7 space-y-2.5">
              <div class="flex items-center justify-between gap-2 px-1">
                <h3 class="text-[11.5px] font-extrabold uppercase tracking-wider" style="color: var(--text-secondary);">Show ngày ${escapeHtml(formatDayMonth(selectedDate))}</h3>
                <span class="px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold" style="background-color: var(--accent-soft); color: var(--accent);">${selectedDayShows.length} show</span>
              </div>

              ${selectedDayShows.length === 0 ? `
                <div class="as-humind-card rounded-[22px] p-5 border space-y-3" style="border-color: var(--border-subtle);">
                  <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider" style="background-color: var(--accent-soft); color: var(--accent);">
                    ${escapeHtml(seasonMeta.tag)} · ${escapeHtml(formatDayMonth(selectedDate))}
                  </span>
                  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div class="space-y-1">
                      <div class="text-[18px] font-black tracking-tight">Ngày trống <span style="color: var(--accent);">${escapeHtml(seasonMeta.highlight)}</span>.</div>
                      <p class="text-[12px] italic leading-relaxed" style="color: var(--text-secondary);">“${escapeHtml(seasonMeta.quote)}”</p>
                    </div>
                    <button
                      type="button"
                      onclick="appActions.openAddModal('${escapeHtml(selectedDate)}')"
                      style="background: linear-gradient(135deg, #ef4444 0%, #b91c1c 100%);"
                      class="h-10 px-4 rounded-[12px] border-0 text-white font-black text-[11.5px] uppercase tracking-wider cursor-pointer shrink-0 whitespace-nowrap"
                    >CỨU ĐÓI</button>
                  </div>
                </div>
              ` : `
                <div class="space-y-2">
                  ${selectedDayShows.map(sh => {
                    const owner = getMember(sh.ownerId);
                    const partner = getVisiblePartnerText(sh);
                    const crewNames = (sh.memberIds || []).map(id => getMember(id).name).join(', ');
                    const crewCnt = (sh.memberIds || []).length + (sh.externalCrew || []).length;
                    const avBg = owner.bg || '#27272a';
                    return `
                      <div
                        onclick="appActions.openShowDetail('${escapeHtml(sh.id)}')"
                        class="as-humind-card rounded-[16px] p-3 border flex items-center justify-between gap-3 cursor-pointer transition hover:opacity-90"
                        style="border-color: var(--border-subtle);"
                      >
                        <div class="flex items-center gap-3 min-w-0">
                          <span style="background-color:${escapeHtml(avBg)}; color:${getContrastTextColor(avBg)};" class="w-9 h-9 rounded-full text-[10.5px] font-black inline-flex items-center justify-center shrink-0">
                            ${escapeHtml(getMemberInitials(owner))}
                          </span>
                          <div class="min-w-0">
                            <div class="text-[13px] font-extrabold truncate">
                              ${escapeHtml(formatLocationDisplay(sh.location))}
                              ${partner ? `<span class="font-semibold ml-1" style="color: var(--text-muted);">${escapeHtml(partner)}</span>` : ''}
                            </div>
                            <div class="text-[11px] truncate" style="color: var(--text-secondary);">Ekip: ${escapeHtml(crewNames || owner.name)}</div>
                          </div>
                        </div>
                        <span class="text-[11px] font-extrabold shrink-0" style="color: var(--text-primary);">${crewCnt} NS</span>
                      </div>
                    `;
                  }).join('')}
                </div>
              `}
            </section>
          </div>

          <!-- HÀNG 4: BẢNG VÀNG + HẬU KỲ CẦN XỬ LÝ -->
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <section class="lg:col-span-6 as-humind-card as-podium-stage rounded-[22px] p-4 border flex flex-col justify-between gap-3" style="border-color: var(--border-subtle);">
              <div class="flex items-center justify-between gap-2">
                <h3 class="text-[13.5px] font-extrabold">Bảng Vàng · T${todayParts[1]}</h3>
                <button type="button" onclick="appActions.openLeaderboardModal()" class="text-[11px] font-extrabold bg-transparent border-0 cursor-pointer" style="color: var(--accent);">Xem BXH →</button>
              </div>

              <div class="grid grid-cols-3 gap-2 items-end pt-2">
                ${[rankedCrew[1], rankedCrew[0], rankedCrew[2]].map((m, slotIdx) => {
                  if (!m) return `<div></div>`;
                  const rank = slotIdx === 1 ? 1 : slotIdx === 0 ? 2 : 3;
                  const hCls = rank === 1 ? 'h-24' : rank === 2 ? 'h-16' : 'h-14';
                  const bg = rank === 1
                    ? 'linear-gradient(180deg, rgba(249,115,22,0.28) 0%, rgba(249,115,22,0.06) 100%)'
                    : 'var(--bg-subtle)';
                  return `
                    <div class="flex flex-col items-center gap-1.5">
                      <span class="w-9 h-9 rounded-full text-[10.5px] font-black inline-flex items-center justify-center" style="background-color:${escapeHtml(m.bg || '#27272a')}; color:${getContrastTextColor(m.bg || '#27272a')};">${escapeHtml(getMemberInitials(m))}</span>
                      <div class="text-center leading-tight">
                        <div class="text-[11.5px] font-extrabold truncate max-w-[90px]">${escapeHtml(m.name)}</div>
                        <div class="text-[10px] font-semibold" style="color: var(--text-muted);">${m.cnt} show</div>
                      </div>
                      <div class="as-podium-pedestal w-full ${hCls}" style="background:${bg};">
                        <span class="as-rank-ghost rank-${rank} text-[36px]" style="color:${rank === 1 ? 'var(--accent)' : 'var(--text-muted)'}; opacity:0.35;">${rank}</span>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>

              <div class="pt-2 border-t flex items-center justify-between text-[11px]" style="border-color: var(--border-subtle);">
                <span class="font-extrabold">Bạn #${myRankIdx + 1} · ${myRankCount} show</span>
                <span class="font-bold" style="color: var(--accent);">${myRankIdx <= 2 ? 'Đang trong Top 3' : `Còn ${toPodium} show vào bục`}</span>
              </div>
            </section>

            <section class="lg:col-span-6 as-humind-card rounded-[22px] p-4 border flex flex-col justify-between gap-3" style="border-color: var(--border-subtle);">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <span style="background: var(--accent-grad);" class="w-7 h-7 rounded-[9px] text-white text-xs inline-flex items-center justify-center">
                    <i class="fa-solid fa-clapperboard"></i>
                  </span>
                  <h3 class="text-[13.5px] font-extrabold">Hậu kỳ cần xử lý</h3>
                </div>
                <div class="flex items-center gap-2">
                  <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold" style="background-color: var(--warning-soft); color: var(--warning);">${postPendingShows.length} chờ</span>
                  <button type="button" onclick="appActions.setTab('shows')" class="text-[11px] font-extrabold bg-transparent border-0 cursor-pointer" style="color: var(--accent);">Xem tất cả →</button>
                </div>
              </div>

              ${postPendingShows.length === 0 ? `
                <div style="background-color: var(--ok-soft); color: var(--ok);" class="flex-1 rounded-[14px] p-6 flex items-center justify-center text-[12px] font-extrabold">
                  <i class="fa-solid fa-circle-check mr-2"></i>Tất cả show đã xử lý hậu kỳ xong!
                </div>
              ` : `
                <div class="space-y-2">
                  ${postPendingShows.map(sh => {
                    const partner = getVisiblePartnerText(sh);
                    const isEditing = sh.postStatus === 'editing';
                    return `
                      <div onclick="appActions.openShowDetail('${escapeHtml(sh.id)}')" class="as-post-card rounded-[14px] px-3.5 py-2.5 flex items-center justify-between gap-2 cursor-pointer">
                        <div class="min-w-0">
                          <div class="text-[10.5px] font-extrabold" style="color: var(--accent);">${escapeHtml(formatDateRangeShort(sh))}</div>
                          <div class="text-[12.5px] font-extrabold truncate">
                            ${escapeHtml(formatLocationDisplay(sh.location))}
                            ${partner ? `<span class="font-semibold ml-1" style="color: var(--text-muted);">${escapeHtml(partner)}</span>` : ''}
                          </div>
                        </div>
                        <div class="flex items-center gap-2 shrink-0">
                          <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold" style="background-color:${isEditing ? 'var(--accent-soft)' : 'var(--warning-soft)'}; color:${isEditing ? 'var(--accent)' : 'var(--warning)'};">
                            ${isEditing ? 'Đang dựng' : 'Chờ xử lý'}
                          </span>
                          <i class="fa-solid fa-arrow-right text-[10px]" style="color: var(--accent);"></i>
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>
              `}
            </section>
          </div>
        </div>
      </main>

      ${renderHeroModalsHtml()}
    </div>
  `;
}

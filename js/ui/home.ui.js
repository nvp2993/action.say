import { state } from '../state/store.js';
import {
  escapeHtml,
  getMember,
  getTodayISO,
  formatDayMonth,
  getShowActiveDates,
  showToast
} from '../utils/helpers.js';
import {
  getActiveNonCancelledShows,
  getVisiblePartnerText,
  saveHeroSocialToCloud
} from '../services/show.service.js';

const DEFAULT_VINYL_TRACKS = [
  { id: 'def_1', title: 'Lofi Hip Hop Radio — Dựng Đêm', artist: 'Action × Say · Beats to Edit', tag: 'Chill Dựng', url: 'https://www.youtube.com/watch?v=jfKfPfyJRdk' },
  { id: 'def_2', title: 'Chillhop Radio — Sunset Drive', artist: 'Action × Say · Đi Show Xa', tag: 'Roadtrip', url: 'https://www.youtube.com/watch?v=5yx6BWlEVcY' },
  { id: 'def_3', title: 'Synthwave Radio — Highlight Cuts', artist: 'Action × Say · Cắt Highlight', tag: 'Highlight', url: 'https://www.youtube.com/watch?v=4xDzrJKXOOY' }
];

const CHILL_IDEAS = [
  { icon: 'fa-mug-hot', text: 'Làm ly cà phê sữa đá, ngồi tám chuyện gear mới cùng anh em.' },
  { icon: 'fa-utensils', text: 'Trưa nay bún bò Huế hay cơm tấm sườn bì chả đây?' },
  { icon: 'fa-battery-full', text: 'Sạc đầy pin máy, format thẻ nhớ, dưỡng sức cho cú bứt tốc kế tiếp.' },
  { icon: 'fa-champagne-glasses', text: 'Tối nay xả hơi nhẹ một chút, tạm quên timeline dựng phim.' },
  { icon: 'fa-film', text: 'Cày một bộ phim điện ảnh lấy cảm hứng màu sắc và góc máy mới.' },
  { icon: 'fa-camera', text: 'Lau sensor, kiểm tra micro và pin flycam sẵn sàng nhận kèo gấp.' }
];

const HERO_REACT_OPTIONS = {
  bdayReacts: [
    { key: 'cake', icon: 'fa-cake-candles', label: 'Chúc mừng' },
    { key: 'cheers', icon: 'fa-champagne-glasses', label: 'Khao nhẹ' },
    { key: 'fire', icon: 'fa-fire', label: 'Cháy' },
    { key: 'coins', icon: 'fa-coins', label: 'Lộc lá' }
  ],
  boomReacts: [
    { key: 'fire', icon: 'fa-fire', label: 'Cháy' },
    { key: 'coins', icon: 'fa-coins', label: 'Lộc lá' },
    { key: 'cheers', icon: 'fa-champagne-glasses', label: 'Khao nhẹ' },
    { key: 'clap', icon: 'fa-hands-clapping', label: 'Quá đỉnh' }
  ]
};

const PASSPORT_LOCATION_RULES = [
  { keys: ['da lat', 'đà lạt', 'dalat', 'dl'], label: 'Đà Lạt' },
  { keys: ['ho tram', 'hồ tràm', 'xuyen moc'], label: 'Hồ Tràm' },
  { keys: ['vung tau', 'vũng tàu', 'ba ria'], label: 'Vũng Tàu' },
  { keys: ['sai gon', 'sài gòn', 'sg', 'hcm', 'tp.hcm', 'tphcm', 'quan 1', 'quận 1', 'quan 7', 'quận 7', 'tan binh', 'nha be', 'nhà bè', 'cu chi', 'củ chi'], label: 'Sài Gòn' },
  { keys: ['phu quoc', 'phú quốc'], label: 'Phú Quốc' },
  { keys: ['nha trang', 'cam ranh'], label: 'Nha Trang' },
  { keys: ['mui ne', 'mũi né', 'phan thiet', 'phan thiết'], label: 'Mũi Né' },
  { keys: ['da nang', 'đà nẵng'], label: 'Đà Nẵng' },
  { keys: ['dong thap', 'đồng tháp', 'cao lanh', 'sa dec'], label: 'Đồng Tháp' },
  { keys: ['long khanh', 'long khánh', 'dong nai', 'đồng nai'], label: 'Đồng Nai' },
  { keys: ['can tho', 'cần thơ'], label: 'Cần Thơ' },
  { keys: ['binh duong', 'bình dương'], label: 'Bình Dương' },
  { keys: ['tay ninh', 'tây ninh'], label: 'Tây Ninh' },
  { keys: ['ben tre', 'bến tre'], label: 'Bến Tre' },
  { keys: ['vinh long', 'vĩnh long'], label: 'Vĩnh Long' },
  { keys: ['quy nhon', 'quy nhơn', 'binh dinh'], label: 'Quy Nhơn' },
  { keys: ['phu yen', 'phú yên', 'tuy hoa'], label: 'Phú Yên' },
  { keys: ['hue', 'huế'], label: 'Huế' },
  { keys: ['ha noi', 'hà nội'], label: 'Hà Nội' },
  { keys: ['buon ma thuot', 'buôn ma thuột', 'bmt', 'dak lak'], label: 'Đắk Lắk' },
  { keys: ['bao loc', 'bảo lộc'], label: 'Bảo Lộc' },
  { keys: ['long an'], label: 'Long An' },
  { keys: ['ninh chu', 'ninh chữ', 'ninh thuan', 'ninh thuận'], label: 'Ninh Thuận' },
  { keys: ['ke ga', 'kê gà'], label: 'Kê Gà' }
];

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
 * Tự tính màu chữ tương phản (đen/trắng) cho nền màu hex của avatar
 */
function getContrastTextColor(hexColor) {
  const raw = String(hexColor || '').trim().replace('#', '');
  let r = 39, g = 39, b = 42;
  if (raw.length === 3) {
    r = parseInt(raw[0] + raw[0], 16);
    g = parseInt(raw[1] + raw[1], 16);
    b = parseInt(raw[2] + raw[2], 16);
  } else if (raw.length === 6) {
    r = parseInt(raw.slice(0, 2), 16);
    g = parseInt(raw.slice(2, 4), 16);
    b = parseInt(raw.slice(4, 6), 16);
  }
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return '#ffffff';
  const yiq = (r * 299 + g * 587 + b * 114) / 1000;
  return yiq >= 165 ? '#141416' : '#ffffff';
}

function formatLocationDisplay(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (s.length <= 3 && s === s.toLowerCase()) return s.toUpperCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function formatDateRangeShort(sh) {
  const s = sh?.startDate || '';
  const e = sh?.endDate || s;
  if (!s) return '';
  if (!e || s === e) return formatDayMonth(s);
  const sp = String(s).split('-');
  const ep = String(e).split('-');
  if (sp.length === 3 && ep.length === 3 && sp[1] === ep[1]) {
    return `${Number(sp[2])}–${Number(ep[2])}/${Number(sp[1])}`;
  }
  return `${formatDayMonth(s)} – ${formatDayMonth(e)}`;
}

function getDaysUntil(fromIso, toIso) {
  if (!fromIso || !toIso) return 0;
  const a = new Date(`${fromIso}T00:00:00`);
  const b = new Date(`${toIso}T00:00:00`);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return 0;
  return Math.round((b - a) / 86400000);
}

function cleanHoldTitle(loc) {
  return String(loc || '').replace(/^⏳\s*GIỮ LỊCH:\s*/i, '').trim();
}

function triggerHomeRerender() {
  if (typeof window !== 'undefined' && typeof window.renderApp === 'function') {
    window.renderApp();
    return;
  }
  if (window.appActions?.setHomeSelectedDate) {
    window.appActions.setHomeSelectedDate(state.homeSelectedDate || getTodayISO());
  }
}

function normalizeDobDayMonth(dobRaw) {
  const s = String(dobRaw || '').trim();
  if (!s) return '';
  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?$/);
  if (dmy) return `${String(dmy[1]).padStart(2, '0')}/${String(dmy[2]).padStart(2, '0')}`;
  const iso = s.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  if (iso) return `${String(iso[3]).padStart(2, '0')}/${String(iso[2]).padStart(2, '0')}`;
  return '';
}

function getTodayBirthdayMembers(todayIso, members) {
  const parts = String(todayIso || '').split('-');
  if (parts.length !== 3) return [];
  const todayDm = `${parts[2]}/${parts[1]}`;
  return (members || []).filter(m => {
    if (!m) return false;
    const prof = state.memberProfiles?.[m.id] || {};
    return normalizeDobDayMonth(prof.dob || m.dob || '') === todayDm;
  });
}

function getLocalIsoFromTimestamp(ts) {
  const n = Number(ts || 0);
  if (!n || Number.isNaN(n)) return '';
  const d = new Date(n);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getTodayBoomShows(officialShows, todayIso) {
  return (officialShows || [])
    .filter(sh => {
      if (!sh || sh.isHold || sh.isCancelled || sh.isPersonalBusy) return false;
      const createdTs = Number(sh.createdAt || 0);
      if (!createdTs) return false;
      return getLocalIsoFromTimestamp(createdTs) === todayIso;
    })
    .sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
}

function formatRelativeAgo(ts) {
  const diffMin = Math.max(0, Math.round((Date.now() - Number(ts || 0)) / 60000));
  if (diffMin < 2) return 'Vừa xong';
  if (diffMin < 60) return `${diffMin} phút trước`;
  const hrs = Math.floor(diffMin / 60);
  if (hrs < 24) return `${hrs} giờ trước`;
  return 'Hôm nay';
}

function resolvePassportPlaceName(rawLoc) {
  const clean = String(rawLoc || '').trim();
  if (!clean) return '';
  const norm = clean
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
  for (const r of PASSPORT_LOCATION_RULES) {
    if (r.keys.some(k => norm.includes(k.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd')))) {
      return r.label;
    }
  }
  const short = clean.split(/[-–·,(]/)[0].trim();
  if (!short || short.length > 22) return '';
  return short.charAt(0).toUpperCase() + short.slice(1);
}

function computeStudioPassportStats(officialShows, targetYear) {
  const yearShows = (officialShows || []).filter(sh => {
    const dates = getShowActiveDates(sh);
    return dates.some(d => Number(String(d).split('-')[0]) === Number(targetYear));
  });

  let totalSetDays = 0;
  const cityCounts = new Map();

  yearShows.forEach(sh => {
    const datesInYear = getShowActiveDates(sh).filter(d => Number(String(d).split('-')[0]) === Number(targetYear));
    totalSetDays += Math.max(1, datesInYear.length);
    const place = resolvePassportPlaceName(sh.location);
    if (place) {
      cityCounts.set(place, (cityCounts.get(place) || 0) + 1);
    }
  });

  const cities = Array.from(cityCounts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'vi'));

  return {
    cityCount: cities.length,
    projectCount: yearShows.length,
    setDaysCount: totalSetDays,
    cities: cities.slice(0, 10)
  };
}

function getHeroSocialState() {
  if (!state.heroSocial || typeof state.heroSocial !== 'object') {
    try {
      state.heroSocial = JSON.parse(localStorage.getItem('as_hero_social_2026') || '{}') || {};
    } catch {
      state.heroSocial = {};
    }
  }
  return state.heroSocial;
}

function getActiveCrewNotesMap() {
  const hs = getHeroSocialState();
  const raw = hs.notes && typeof hs.notes === 'object' ? hs.notes : {};
  const cutoff = Date.now() - 86400000;
  const clean = {};
  Object.entries(raw).forEach(([mid, item]) => {
    if (item && String(item.text || '').trim() && Number(item.updatedAt || 0) >= cutoff) {
      clean[mid] = item;
    }
  });
  return clean;
}

function getAllVinylTracks() {
  const hs = getHeroSocialState();
  const custom = Array.isArray(hs.vinylTracks) ? hs.vinylTracks.filter(t => t && t.title) : [];
  return [...custom, ...DEFAULT_VINYL_TRACKS];
}

/**
 * Tách URL YouTube / Spotify sang Embed URL để phát trực tiếp trong app (Cách 1)
 */
function parseMediaEmbed(rawUrl) {
  const url = String(rawUrl || '').trim();
  if (!url) return null;

  // YouTube: watch?v=, youtu.be/, shorts/, live/, embed/
  const ytMatch = url.match(/(?:youtube\.com\/(?:watch\?.*?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  if (ytMatch && ytMatch[1]) {
    return {
      provider: 'youtube',
      id: ytMatch[1],
      embedUrl: `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1&rel=0&modestbranding=1&playsinline=1`
    };
  }

  // Spotify: track / playlist / album / episode
  const spMatch = url.match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(track|playlist|album|episode)\/([A-Za-z0-9]+)/i);
  if (spMatch && spMatch[1] && spMatch[2]) {
    return {
      provider: 'spotify',
      id: spMatch[2],
      embedUrl: `https://open.spotify.com/embed/${spMatch[1].toLowerCase()}/${spMatch[2]}?utm_source=generator&theme=0`
    };
  }

  return null;
}

/**
 * Trình phát nhúng nổi toàn cục nằm NGOÀI #app -> nhạc chạy liên tục kể cả khi đổi tab!
 */
function syncGlobalVinylPlayerDom() {
  if (typeof document === 'undefined') return;
  let host = document.getElementById('as-global-vinyl-player');
  const active = Boolean(state.homeVinylActive);
  const tracks = getAllVinylTracks();
  const tr = tracks[(Number(state.homeVinylIdx) || 0) % tracks.length] || DEFAULT_VINYL_TRACKS[0];
  const embed = active ? parseMediaEmbed(tr?.url) : null;

  if (!active || !embed) {
    if (host) host.remove();
    return;
  }

  const minimized = Boolean(state.homeVinylPlayerMin);
  const trackKey = `${embed.provider}:${embed.id}`;

  if (!host) {
    host = document.createElement('div');
    host.id = 'as-global-vinyl-player';
    host.style.cssText = 'position:fixed;right:12px;bottom:calc(68px + env(safe-area-inset-bottom,0px));z-index:48;font-family:var(--app-font);transition:all 0.22s ease;';
    document.body.appendChild(host);
  }

  const existingKey = host.getAttribute('data-track-key');
  const iframeEl = host.querySelector('iframe');

  if (existingKey !== trackKey || !iframeEl) {
    host.setAttribute('data-track-key', trackKey);
    const frameH = embed.provider === 'spotify' ? '80px' : '152px';
    host.innerHTML = `
      <div style="background:#16161b;color:#f4f4f6;border:1px solid rgba(255,255,255,0.12);box-shadow:0 20px 50px -16px rgba(0,0,0,0.75);border-radius:16px;overflow:hidden;width:min(300px, calc(100vw - 24px));">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 10px;background:rgba(255,255,255,0.05);border-bottom:1px solid rgba(255,255,255,0.08);">
          <div style="display:flex;align-items:center;gap:7px;min-width:0;flex:1;">
            <i class="fa-solid fa-compact-disc fa-spin" style="color:#fb923c;font-size:12px;flex-shrink:0;"></i>
            <span style="font-size:11px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(tr.title)}</span>
          </div>
          <div style="display:flex;align-items:center;gap:4px;flex-shrink:0;">
            <button type="button" onclick="window.asHomeHeroActions?.nextVinylTrack()" title="Đổi bài" style="width:24px;height:24px;border-radius:999px;border:0;background:rgba(255,255,255,0.08);color:#e4e4e7;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;font-size:10px;"><i class="fa-solid fa-forward-step"></i></button>
            <button type="button" onclick="window.asHomeHeroActions?.toggleVinylMini()" title="Thu gọn / Mở rộng" style="width:24px;height:24px;border-radius:999px;border:0;background:rgba(255,255,255,0.08);color:#e4e4e7;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;font-size:10px;"><i id="as-vinyl-min-ico" class="fa-solid ${minimized ? 'fa-chevron-up' : 'fa-chevron-down'}"></i></button>
            <button type="button" onclick="window.asHomeHeroActions?.stopVinyl()" title="Tắt nhạc" style="width:24px;height:24px;border-radius:999px;border:0;background:rgba(239,68,68,0.22);color:#fca5a5;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;font-size:10px;"><i class="fa-solid fa-xmark"></i></button>
          </div>
        </div>
        <div id="as-vinyl-iframe-wrap" style="overflow:hidden;transition:height 0.2s ease;height:${minimized ? '0px' : frameH};">
          <iframe
            src="${escapeHtml(embed.embedUrl)}"
            style="width:100%;height:${frameH};border:0;display:block;"
            allow="autoplay; encrypted-media; clipboard-write; picture-in-picture"
            allowfullscreen
          ></iframe>
        </div>
      </div>
    `;
  } else {
    const wrap = host.querySelector('#as-vinyl-iframe-wrap');
    const ico = host.querySelector('#as-vinyl-min-ico');
    const frameH = embed.provider === 'spotify' ? '80px' : '152px';
    if (wrap) wrap.style.height = minimized ? '0px' : frameH;
    if (ico) ico.className = `fa-solid ${minimized ? 'fa-chevron-up' : 'fa-chevron-down'}`;
  }
}

function burstHomeConfetti(ev) {
  if (typeof document === 'undefined') return;
  try {
    let cv = document.getElementById('as-home-confetti-canvas');
    if (!cv) {
      cv = document.createElement('canvas');
      cv.id = 'as-home-confetti-canvas';
      cv.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:85;';
      document.body.appendChild(cv);
    }
    cv.width = window.innerWidth;
    cv.height = window.innerHeight;
    const ctx = cv.getContext('2d');
    const ox = ev?.clientX || window.innerWidth * 0.5;
    const oy = ev?.clientY || window.innerHeight * 0.34;
    const colors = ['#f97316', '#f43f5e', '#facc15', '#38bdf8', '#34d399', '#a855f7'];
    const bits = Array.from({ length: 48 }, (_, i) => {
      const a = Math.random() * Math.PI * 2;
      const s = 2.6 + Math.random() * 8;
      return {
        x: ox, y: oy, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 4,
        size: 4.5 + Math.random() * 4.5, color: colors[i % colors.length],
        rot: Math.random() * 360, vr: (Math.random() - 0.5) * 14, life: 1
      };
    });
    const tick = () => {
      ctx.clearRect(0, 0, cv.width, cv.height);
      let alive = 0;
      bits.forEach(p => {
        if (p.life <= 0) return;
        p.x += p.vx; p.y += p.vy; p.vy += 0.24; p.vx *= 0.99; p.rot += p.vr; p.life -= 0.018;
        if (p.life <= 0 || p.y > cv.height + 20) return;
        alive++;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rot * Math.PI) / 180);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.62);
        ctx.restore();
      });
      if (alive > 0) requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, cv.width, cv.height);
    };
    requestAnimationFrame(tick);
  } catch {}
}

if (typeof window !== 'undefined' && !window.__asHomeHeroActionsBound) {
  window.__asHomeHeroActionsBound = true;

  const HERO_MODE_ORDER = ['birthday', 'boom', 'notes', 'passport', 'vinyl', 'chill', 'show'];

  window.asHomeHeroActions = {
    setMode(mode) {
      const prevMode = state.homeHeroMode || state._homeHeroResolvedMode || 'notes';
      const prevIdx = HERO_MODE_ORDER.indexOf(prevMode);
      const nextIdx = HERO_MODE_ORDER.indexOf(mode);
      if (prevIdx !== -1 && nextIdx !== -1 && prevIdx !== nextIdx) {
        state._homeHeroSlideDir = nextIdx > prevIdx ? 'right' : 'left';
      } else {
        state._homeHeroSlideDir = '';
      }
      if (mode !== 'show') state.homeHeroLastFunMode = mode;
      state.homeHeroMode = mode;
      triggerHomeRerender();
    },
    pickHeroShow(idx) {
      state.homeHeroShowIdx = Math.max(0, Number(idx) || 0);
      triggerHomeRerender();
    },
    toggleCandles(dayKey, ev) {
      if (!state.homeCandlesState || typeof state.homeCandlesState !== 'object') {
        state.homeCandlesState = {};
      }
      const nextLit = state.homeCandlesState[dayKey] === false;
      state.homeCandlesState[dayKey] = nextLit;
      if (!nextLit) {
        burstHomeConfetti(ev);
        showToast('Chúc điều ước tuổi mới thành hiện thực!');
      }
      triggerHomeRerender();
    },
    async toggleReact(bucket, dayKey, reactKey, ev) {
      const uid = state.currentUserId || 'guest';
      const hs = getHeroSocialState();
      const map = JSON.parse(JSON.stringify(hs[bucket] || {}));
      if (!map[dayKey]) map[dayKey] = {};
      const list = Array.isArray(map[dayKey][reactKey]) ? map[dayKey][reactKey] : [];
      const idx = list.indexOf(uid);
      if (idx >= 0) {
        list.splice(idx, 1);
      } else {
        list.push(uid);
        burstHomeConfetti(ev);
      }
      map[dayKey][reactKey] = list;
      await saveHeroSocialToCloud({ [bucket]: map });
      triggerHomeRerender();
    },
    async sendBirthdayWish(dayKey) {
      const inp = document.getElementById('as-home-bday-wish-input');
      const txt = String(inp?.value || '').trim();
      if (!txt) return;
      const uid = state.currentUserId;
      const actor = getMember(uid)?.name || 'Ekip';
      const hs = getHeroSocialState();
      const wishesMap = JSON.parse(JSON.stringify(hs.bdayWishes || {}));
      const curList = Array.isArray(wishesMap[dayKey]) ? wishesMap[dayKey] : [];
      wishesMap[dayKey] = [{ actor, text: txt, ts: Date.now() }, ...curList].slice(0, 12);
      if (inp) inp.value = '';
      burstHomeConfetti();
      await saveHeroSocialToCloud({ bdayWishes: wishesMap });
      showToast('Đã gửi lời chúc sinh nhật!');
      triggerHomeRerender();
    },
    pickBirthdayPerson(idx) {
      state.homeBirthdayIdx = Number(idx) || 0;
      triggerHomeRerender();
    },
    burst(ev) {
      burstHomeConfetti(ev);
    },
    openNoteModal() {
      state.homeNoteModalOpen = true;
      triggerHomeRerender();
      requestAnimationFrame(() => document.getElementById('as-hero-note-inp')?.focus());
    },
    closeNoteModal() {
      state.homeNoteModalOpen = false;
      triggerHomeRerender();
    },
    async saveMyNote() {
      const uid = state.currentUserId;
      if (!uid) return;
      const val = String(document.getElementById('as-hero-note-inp')?.value || '').trim().slice(0, 42);
      const hs = getHeroSocialState();
      const notes = JSON.parse(JSON.stringify(hs.notes || {}));
      if (val) {
        notes[uid] = { text: val, updatedAt: Date.now() };
      } else {
        delete notes[uid];
      }
      state.homeNoteModalOpen = false;
      await saveHeroSocialToCloud({ notes });
      showToast(val ? 'Đã đăng Crew Note (24h)' : 'Đã gỡ Note của bạn');
      triggerHomeRerender();
    },
    async clearMyNote() {
      const uid = state.currentUserId;
      if (!uid) return;
      const hs = getHeroSocialState();
      const notes = JSON.parse(JSON.stringify(hs.notes || {}));
      delete notes[uid];
      state.homeNoteModalOpen = false;
      await saveHeroSocialToCloud({ notes });
      showToast('Đã gỡ Note của bạn');
      triggerHomeRerender();
    },
    scrollNotes(dx) {
      const el = document.getElementById('as-crew-notes-scroller');
      if (el) el.scrollBy({ left: dx, behavior: 'smooth' });
    },
    pickPassportCity(cityName) {
      state.homePassportCity = cityName;
      triggerHomeRerender();
    },
    filterShowsByCity(cityName) {
      if (!cityName) return;
      state.searchQuery = cityName;
      state.filterAllMonthsInList = true;
      window.appActions?.setTab('shows');
    },
    toggleVinylPlay() {
      const tracks = getAllVinylTracks();
      const tr = tracks[(Number(state.homeVinylIdx) || 0) % tracks.length] || DEFAULT_VINYL_TRACKS[0];
      const embed = parseMediaEmbed(tr?.url);
      if (!embed) {
        if (tr?.url) window.open(tr.url, '_blank', 'noopener');
        return;
      }
      state.homeVinylActive = !state.homeVinylActive;
      if (state.homeVinylActive) state.homeVinylPlayerMin = false;
      syncGlobalVinylPlayerDom();
      triggerHomeRerender();
    },
    stopVinyl() {
      state.homeVinylActive = false;
      syncGlobalVinylPlayerDom();
      triggerHomeRerender();
    },
    toggleVinylMini() {
      state.homeVinylPlayerMin = !state.homeVinylPlayerMin;
      syncGlobalVinylPlayerDom();
    },
    nextVinylTrack() {
      const total = getAllVinylTracks().length;
      state.homeVinylIdx = ((Number(state.homeVinylIdx) || 0) + 1) % Math.max(1, total);
      const tracks = getAllVinylTracks();
      const nextTr = tracks[state.homeVinylIdx];
      if (state.homeVinylActive && parseMediaEmbed(nextTr?.url)) {
        syncGlobalVinylPlayerDom();
      } else if (state.homeVinylActive) {
        state.homeVinylActive = false;
        syncGlobalVinylPlayerDom();
      }
      triggerHomeRerender();
    },
    openVinylModal() {
      state.homeVinylModalOpen = true;
      state.homeVinylListModalOpen = false;
      triggerHomeRerender();
      requestAnimationFrame(() => document.getElementById('as-vinyl-title-inp')?.focus());
    },
    closeVinylModal() {
      state.homeVinylModalOpen = false;
      triggerHomeRerender();
    },
    openVinylListModal() {
      state.homeVinylListModalOpen = true;
      triggerHomeRerender();
    },
    closeVinylListModal() {
      state.homeVinylListModalOpen = false;
      triggerHomeRerender();
    },
    playVinylAt(idx) {
      const tracks = getAllVinylTracks();
      const safeIdx = Math.min(Math.max(0, Number(idx) || 0), Math.max(0, tracks.length - 1));
      const tr = tracks[safeIdx];
      state.homeVinylIdx = safeIdx;
      const canEmbed = Boolean(parseMediaEmbed(tr?.url));
      if (canEmbed) {
        state.homeVinylActive = true;
        state.homeVinylPlayerMin = false;
        syncGlobalVinylPlayerDom();
      } else if (tr?.url) {
        state.homeVinylActive = false;
        syncGlobalVinylPlayerDom();
        window.open(tr.url, '_blank', 'noopener');
      }
      triggerHomeRerender();
    },
    async removeVinylTrack(trackId) {
      if (!trackId) return;
      const hs = getHeroSocialState();
      const curList = Array.isArray(hs.vinylTracks) ? hs.vinylTracks : [];
      const nextList = curList.filter(t => t && t.id !== trackId);
      state.homeVinylIdx = 0;
      await saveHeroSocialToCloud({ vinylTracks: nextList });
      syncGlobalVinylPlayerDom();
      showToast('Đã xóa bài khỏi danh sách');
      triggerHomeRerender();
    },
    async saveVinylTrack() {
      const title = String(document.getElementById('as-vinyl-title-inp')?.value || '').trim().slice(0, 60);
      const urlRaw = String(document.getElementById('as-vinyl-url-inp')?.value || '').trim();
      const tag = String(document.getElementById('as-vinyl-tag-inp')?.value || '').trim().slice(0, 18) || 'Studio Mix';
      if (!title) return showToast('Vui lòng nhập tên bài hát hoặc playlist', 'error');

      const uid = state.currentUserId;
      const actor = getMember(uid)?.name || 'Ekip';
      const safeUrl = /^https?:\/\//i.test(urlRaw)
        ? urlRaw
        : `https://www.youtube.com/results?search_query=${encodeURIComponent(title)}`;

      const hs = getHeroSocialState();
      const tracks = Array.isArray(hs.vinylTracks) ? [...hs.vinylTracks] : [];
      tracks.unshift({
        id: 'trk_' + Date.now(),
        title,
        artist: `${actor} chia sẻ`,
        tag,
        url: safeUrl,
        addedBy: uid,
        createdAt: Date.now()
      });

      state.homeVinylModalOpen = false;
      state.homeVinylIdx = 0;
      const canEmbed = Boolean(parseMediaEmbed(safeUrl));
      state.homeVinylActive = canEmbed;
      state.homeVinylPlayerMin = false;
      await saveHeroSocialToCloud({ vinylTracks: tracks.slice(0, 15) });
      syncGlobalVinylPlayerDom();
      showToast(canEmbed ? 'Đã thêm và phát trực tiếp bài mới' : 'Đã thêm bài vào Studio Vinyl');
      triggerHomeRerender();
    },
    nextChillIdea() {
      state.homeChillIdx = ((Number(state.homeChillIdx) || 0) + 1) % CHILL_IDEAS.length;
      triggerHomeRerender();
    }
  };
}

/**
 * Quy luật 3 tầng tự động chọn chế độ Hero mặc định khi mở App
 */
function resolveAutoHeroMode({ bdayMembers, boomShows, activeNotesMap, myRunningToday }) {
  if (bdayMembers.length > 0) return 'birthday';
  if (boomShows.length > 0) return 'boom';

  const hr = new Date().getHours();
  if (Object.keys(activeNotesMap).length > 0 && hr >= 7 && hr < 20) return 'notes';
  if (hr >= 20 || hr < 6) return 'vinyl';
  if (!myRunningToday) return 'chill';
  return 'passport';
}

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
      transform: translateY(-4px) scale(1.03);
    }
    .as-hero-pop-img {
      display: block;
      object-fit: contain;
      filter: drop-shadow(0 18px 24px rgba(15, 23, 42, 0.20));
      user-select: none;
      -webkit-user-drag: none;
    }
    html[data-theme="dark"] .as-hero-pop-img {
      filter: drop-shadow(0 22px 28px rgba(0, 0, 0, 0.62));
    }
    html:not([data-theme="dark"]) .as-hero-pop-blend {
      mix-blend-mode: multiply;
    }
    @media (min-width: 640px) {
      .as-hero-v2 {
        min-height: 256px;
      }
    }
    @keyframes asHeroSlideFromRight {
      from { opacity: 0; transform: translate3d(26px, 0, 0); }
      to { opacity: 1; transform: translate3d(0, 0, 0); }
    }
    @keyframes asHeroSlideFromLeft {
      from { opacity: 0; transform: translate3d(-26px, 0, 0); }
      to { opacity: 1; transform: translate3d(0, 0, 0); }
    }
    .as-hero-slide-right {
      animation: asHeroSlideFromRight 0.26s cubic-bezier(0.22, 1, 0.36, 1) both;
    }
    .as-hero-slide-left {
      animation: asHeroSlideFromLeft 0.26s cubic-bezier(0.22, 1, 0.36, 1) both;
    }
    .as-hero-surface-birthday {
      background:
        radial-gradient(circle at 86% 24%, rgba(251, 146, 60, 0.22), transparent 50%),
        radial-gradient(circle at 10% 90%, rgba(244, 63, 94, 0.11), transparent 48%),
        linear-gradient(135deg, #ffffff 0%, #fff7ed 58%, #fff1f2 100%);
      border-color: rgba(234, 88, 12, 0.18);
    }
    .as-hero-surface-boom {
      background:
        radial-gradient(circle at 86% 20%, rgba(249, 115, 22, 0.18), transparent 50%),
        radial-gradient(circle at 12% 92%, rgba(245, 158, 11, 0.11), transparent 48%),
        linear-gradient(135deg, #ffffff 0%, #fff8f1 60%, #fff3e6 100%);
      border-color: rgba(234, 88, 12, 0.18);
    }
    .as-hero-surface-notes {
      background:
        radial-gradient(circle at 88% 18%, rgba(56, 189, 248, 0.13), transparent 48%),
        linear-gradient(135deg, #ffffff 0%, #f8fafc 100%);
    }
    .as-hero-surface-passport {
      background:
        radial-gradient(circle at 84% 22%, rgba(99, 102, 241, 0.13), transparent 50%),
        linear-gradient(135deg, #ffffff 0%, #f5f7ff 100%);
      border-color: rgba(99, 102, 241, 0.16);
    }
    .as-hero-surface-chill {
      background:
        radial-gradient(circle at 86% 22%, rgba(16, 185, 129, 0.16), transparent 50%),
        radial-gradient(circle at 12% 90%, rgba(56, 189, 248, 0.11), transparent 48%),
        linear-gradient(135deg, #ffffff 0%, #ecfdf5 60%, #f0f9ff 100%);
      border-color: rgba(16, 185, 129, 0.18);
    }
    .as-hero-surface-vinyl {
      background:
        radial-gradient(circle at 80% 50%, rgba(234, 88, 12, 0.24), transparent 52%),
        linear-gradient(135deg, #1b1820 0%, #141418 58%, #1e1615 100%);
      border-color: rgba(255, 255, 255, 0.10);
      color: #f4f5f8;
    }
    .as-hero-surface-show {
      background:
        radial-gradient(circle at 88% 18%, rgba(249, 115, 22, 0.13), transparent 46%),
        linear-gradient(135deg, #ffffff 0%, #fffaf6 100%);
    }

    html[data-theme="dark"] .as-hero-surface-birthday {
      background:
        radial-gradient(circle at 86% 24%, rgba(251, 146, 60, 0.25), transparent 50%),
        radial-gradient(circle at 12% 90%, rgba(244, 63, 94, 0.16), transparent 50%),
        linear-gradient(145deg, #251520 0%, #16141d 55%, #1f1515 100%);
      border-color: rgba(251, 146, 60, 0.24);
    }
    html[data-theme="dark"] .as-hero-surface-boom {
      background:
        radial-gradient(circle at 86% 20%, rgba(249, 115, 22, 0.24), transparent 50%),
        radial-gradient(circle at 12% 92%, rgba(220, 38, 38, 0.15), transparent 50%),
        linear-gradient(145deg, #211615 0%, #16151c 56%, #1f1714 100%);
      border-color: rgba(251, 146, 60, 0.22);
    }
    html[data-theme="dark"] .as-hero-surface-notes {
      background:
        radial-gradient(circle at 88% 18%, rgba(56, 189, 248, 0.14), transparent 48%),
        linear-gradient(145deg, #171922 0%, #14151b 100%);
    }
    html[data-theme="dark"] .as-hero-surface-passport {
      background:
        radial-gradient(circle at 84% 22%, rgba(129, 140, 248, 0.18), transparent 50%),
        linear-gradient(145deg, #171828 0%, #14151c 100%);
      border-color: rgba(129, 140, 248, 0.20);
    }
    html[data-theme="dark"] .as-hero-surface-chill {
      background:
        radial-gradient(circle at 84% 22%, rgba(52, 211, 153, 0.18), transparent 50%),
        radial-gradient(circle at 12% 90%, rgba(56, 189, 248, 0.13), transparent 50%),
        linear-gradient(145deg, #0f211e 0%, #141920 56%, #121d1c 100%);
      border-color: rgba(52, 211, 153, 0.20);
    }
    html[data-theme="dark"] .as-hero-surface-show {
      background:
        radial-gradient(circle at 88% 18%, rgba(249, 115, 22, 0.16), transparent 48%),
        linear-gradient(145deg, #1a1a22 0%, #14151b 100%);
    }

    @keyframes asVinylSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
    @keyframes asBdayFlame { 0%, 100% { transform: scaleY(1) rotate(-2deg); } 50% { transform: scaleY(1.15) rotate(3deg); } }
    @keyframes asBdaySmoke { 0% { transform: translateY(0) scale(0.75); opacity: 0.72; } 100% { transform: translateY(-18px) scale(1.4); opacity: 0; } }
    @keyframes asShowDotPulse { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.45; transform: scale(1.25); } }

    .as-bday-flame { transform-box: fill-box; transform-origin: bottom center; animation: asBdayFlame 0.88s ease-in-out infinite; }
    .as-bday-smoke { animation: asBdaySmoke 1.5s ease-out infinite; }
    .as-show-dot-pulse { animation: asShowDotPulse 1.6s ease-in-out infinite; }

    .as-note-bubble {
      position: relative;
      background-color: var(--bg-surface);
      border: 1px solid var(--border-default);
      box-shadow: 0 8px 18px -10px rgba(15, 23, 42, 0.16);
    }
    html[data-theme="dark"] .as-note-bubble {
      box-shadow: 0 10px 22px -10px rgba(0, 0, 0, 0.65);
    }
    .as-note-bubble::after {
      content: "";
      position: absolute;
      bottom: -4.5px;
      left: 16px;
      width: 7.5px;
      height: 7.5px;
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
        repeating-radial-gradient(circle at center, #19191f 0 2px, #111115 2px 4.5px);
      box-shadow: 0 14px 28px -10px rgba(0, 0, 0, 0.72), inset 0 0 0 1px rgba(255, 255, 255, 0.12);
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
      width: 22%;
      height: 22%;
      border-radius: 9999px;
      background: #141418;
    }

    @media (prefers-reduced-motion: reduce) {
      .as-vinyl-disc, .as-bday-flame, .as-bday-smoke, .as-show-dot-pulse,
      .as-hero-slide-right, .as-hero-slide-left { animation: none !important; }
    }
  </style>
`;

/**
 * Khối Hero 7 chế độ hoàn chỉnh (Icon đơn sắc, Pop-out nghệ thuật góc dưới phải, Vinyl nghe trực tiếp)
 */
function renderHero7ModesHtml({
  todayIso,
  targetYear,
  uid,
  curMem,
  members,
  savedAvatars,
  officialShows,
  myUpcomingShows,
  freeCrewCount
}) {
  const bdayMembers = getTodayBirthdayMembers(todayIso, members);
  const boomShows = getTodayBoomShows(officialShows, todayIso);
  const activeNotesMap = getActiveCrewNotesMap();
  const hs = getHeroSocialState();

  const myRunningToday = myUpcomingShows.some(sh => getShowActiveDates(sh).includes(todayIso));
  const nextShow = myUpcomingShows[0] || null;
  const nextDiff = nextShow ? getDaysUntil(todayIso, nextShow.startDate) : 99;
  const showUrgent = myRunningToday || nextDiff === 1;

  const autoMode = resolveAutoHeroMode({ bdayMembers, boomShows, activeNotesMap, myRunningToday });
  let mode = state.homeHeroMode || autoMode;
  if (mode === 'birthday' && bdayMembers.length === 0) mode = autoMode;
  if (mode === 'boom' && boomShows.length === 0) mode = autoMode;
  state._homeHeroResolvedMode = mode;
  if (mode !== 'show') state.homeHeroLastFunMode = mode;
  const lastFunMode = (state.homeHeroLastFunMode && state.homeHeroLastFunMode !== 'show')
    ? state.homeHeroLastFunMode
    : autoMode;

  const slideAnimCls = state._homeHeroSlideDir === 'right'
    ? 'as-hero-slide-right'
    : state._homeHeroSlideDir === 'left'
      ? 'as-hero-slide-left'
      : '';
  state._homeHeroSlideDir = '';

  const isDarkSurface = mode === 'vinyl';

  const showBtnLabel = myRunningToday
    ? 'Show hôm nay'
    : nextDiff === 1
      ? 'Show mai'
      : myUpcomingShows.length > 0
        ? `Xem show (${myUpcomingShows.length})`
        : 'Lịch show';

  const switchToShowBtn = `
    <button
      type="button"
      onclick="window.asHomeHeroActions?.setMode('show')"
      style="${isDarkSurface
        ? 'background: rgba(255,255,255,0.11); color: #f4f5f8; border: 1px solid rgba(255,255,255,0.14);'
        : 'background-color: var(--bg-surface); color: var(--text-primary); border: 1px solid var(--border-subtle);'}"
      class="h-7 px-2.5 sm:px-3 rounded-full text-[10.5px] font-extrabold cursor-pointer inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap transition active:scale-95"
    >
      ${showUrgent ? `<span class="as-show-dot-pulse w-1.5 h-1.5 rounded-full shrink-0" style="background-color: var(--accent);"></span>` : ''}
      <span>${escapeHtml(showBtnLabel)}</span>
      <i class="fa-solid fa-arrow-right text-[9.5px]" style="color: ${isDarkSurface ? '#fb923c' : 'var(--accent)'};"></i>
    </button>
  `;

  // Thanh icon mini đơn sắc chuyển tự do giữa các thẻ
  const availableFunTabs = [
    ...(bdayMembers.length > 0 ? [{ id: 'birthday', icon: 'fa-cake-candles', title: 'Sinh nhật hôm nay' }] : []),
    ...(boomShows.length > 0 ? [{ id: 'boom', icon: 'fa-bolt', title: 'Vừa nổ show hôm nay' }] : []),
    { id: 'notes', icon: 'fa-comment-dots', title: 'Crew Notes' },
    { id: 'passport', icon: 'fa-map-location-dot', title: 'Studio Passport' },
    { id: 'vinyl', icon: 'fa-compact-disc', title: 'Studio Vinyl' },
    { id: 'chill', icon: 'fa-mug-hot', title: 'Góc Chill' }
  ];

  const miniSwitcherHtml = `
    <div class="inline-flex items-center gap-1">
      ${availableFunTabs.map(t => {
        const active = mode === t.id;
        return `
          <button
            type="button"
            title="${escapeHtml(t.title)}"
            aria-label="${escapeHtml(t.title)}"
            onclick="window.asHomeHeroActions?.setMode('${t.id}')"
            style="${active
              ? (isDarkSurface ? 'background: rgba(251,146,60,0.26); border: 1px solid rgba(251,146,60,0.6); color: #fb923c;' : 'background-color: var(--accent-soft); border: 1px solid var(--accent); color: var(--accent);')
              : (isDarkSurface ? 'background: rgba(255,255,255,0.08); border: 1px solid transparent; color: #a1a1aa;' : 'background-color: var(--bg-subtle); border: 1px solid transparent; color: var(--text-secondary);')}"
            class="w-7 h-7 rounded-full text-[11px] inline-flex items-center justify-center cursor-pointer transition hover:opacity-100 active:scale-95 shrink-0"
          ><i class="fa-solid ${t.icon}"></i></button>
        `;
      }).join('')}
    </div>
  `;

  // ==================== 1. SINH NHẬT ====================
  if (mode === 'birthday' && bdayMembers.length > 0) {
    const activeIdx = Math.min(Math.max(0, Number(state.homeBirthdayIdx) || 0), bdayMembers.length - 1);
    const person = bdayMembers[activeIdx];
    const isSelf = person.id === uid;
    const prof = state.memberProfiles?.[person.id] || {};
    const av = prof.avatarUrl || prof.avatar || savedAvatars[person.id] || '';
    const dayKey = `${todayIso}_${person.id}`;
    const candlesLit = state.homeCandlesState?.[dayKey] !== false;
    const reactMap = hs.bdayReacts?.[dayKey] || {};
    const wishes = Array.isArray(hs.bdayWishes?.[dayKey]) ? hs.bdayWishes[dayKey] : [];

    return `
      ${HERO_STYLES_HTML}
      <section class="as-hero-v2 as-hero-surface-birthday h-full flex flex-col justify-between p-4 sm:p-5">
        <div class="${slideAnimCls} flex-1 flex flex-col justify-between min-h-0">
          <div class="flex items-center justify-between gap-2 flex-nowrap">
            <div class="flex items-center gap-1.5 min-w-0">
              <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold inline-flex items-center gap-1.5 truncate" style="background-color: var(--accent-soft); color: var(--accent);">
                <i class="fa-solid fa-cake-candles text-[9.5px]"></i>
                <span>${isSelf ? 'Sinh nhật của bạn' : 'Sinh nhật hôm nay'} · ${escapeHtml(formatDayMonth(todayIso))}</span>
              </span>
              ${bdayMembers.length > 1 ? bdayMembers.map((bm, i) => `
                <button type="button" onclick="window.asHomeHeroActions?.pickBirthdayPerson(${i})" class="px-2 py-0.5 rounded-full text-[9.5px] font-extrabold border-0 cursor-pointer shrink-0" style="background:${i === activeIdx ? 'var(--accent)' : 'var(--bg-subtle)'}; color:${i === activeIdx ? '#fff' : 'var(--text-secondary)'};">${escapeHtml(bm.name)}</button>
              `).join('') : ''}
            </div>
            ${switchToShowBtn}
          </div>

          <div class="grid grid-cols-[minmax(0,1fr)_92px] sm:grid-cols-[minmax(0,1.25fr)_148px] gap-3 sm:gap-5 my-2 items-center lg:pl-6">
            <div class="space-y-1.5 min-w-0">
              <div class="flex items-center gap-2">
                <span class="w-6 h-6 rounded-full overflow-hidden text-white text-[9.5px] font-black flex items-center justify-center shrink-0" style="background: var(--accent-grad);">
                  ${av ? `<img src="${escapeHtml(av)}" alt="${escapeHtml(person.name)}" class="w-full h-full object-cover block" />` : escapeHtml(getMemberInitials(person))}
                </span>
                <span class="text-[11px] font-bold truncate" style="color: var(--text-secondary);">${escapeHtml(person.name)} · ${escapeHtml(prof.title || 'Media Crew')}</span>
              </div>
              <h2 class="text-[19px] sm:text-[24px] font-black tracking-tight leading-[1.15]" style="color: var(--text-primary);">
                Chúc mừng sinh nhật <span style="color: var(--accent);">${escapeHtml(person.name)}</span>!
              </h2>
              <p class="text-[11.5px] leading-snug line-clamp-2" style="color: var(--text-secondary);">
                ${isSelf ? 'Tuổi mới sức khỏe dồi dào, kèo show nổ rần rần và mọi thước phim đều đỉnh cao!' : `Chúc ${escapeHtml(person.name)} tuổi mới tay máy vững vàng, flycam bay êm, show kín lịch nha!`}
              </p>
              <div class="pt-0.5 flex items-center gap-1.5 flex-wrap">
                ${HERO_REACT_OPTIONS.bdayReacts.map(r => {
                  const arr = Array.isArray(reactMap[r.key]) ? reactMap[r.key] : [];
                  const act = arr.includes(uid);
                  return `
                    <button
                      type="button"
                      title="${r.label}"
                      onclick="window.asHomeHeroActions?.toggleReact('bdayReacts', '${escapeHtml(dayKey)}', '${r.key}', event)"
                      class="h-7 px-2.5 rounded-[9px] text-[10.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition active:scale-95"
                      style="background:${act ? 'var(--accent-soft)' : 'var(--bg-surface)'}; border:1px solid ${act ? 'var(--accent)' : 'var(--border-subtle)'}; color:${act ? 'var(--accent)' : 'var(--text-primary)'};"
                    ><i class="fa-solid ${r.icon} text-[10px]"></i><span>${arr.length}</span></button>
                  `;
                }).join('')}
              </div>
            </div>

            <div onclick="window.asHomeHeroActions?.toggleCandles('${escapeHtml(dayKey)}', event)" title="Chạm bánh để thổi nến" class="flex flex-col items-center justify-center cursor-pointer select-none">
              <svg viewBox="0 0 200 132" fill="none" class="w-[88px] sm:w-[136px] h-auto drop-shadow-[0_10px_20px_rgba(234,88,12,0.22)]">
                <defs>
                  <radialGradient id="asHomeCakeGlow" cx="50%" cy="38%" r="50%">
                    <stop offset="0%" stop-color="#fbbf24" stop-opacity="${candlesLit ? '0.45' : '0.10'}"/>
                    <stop offset="100%" stop-color="#f97316" stop-opacity="0"/>
                  </radialGradient>
                </defs>
                <ellipse cx="100" cy="54" rx="76" ry="50" fill="url(#asHomeCakeGlow)"/>
                <ellipse cx="100" cy="118" rx="66" ry="8.5" fill="rgba(120,53,15,0.14)"/>
                <rect x="46" y="76" width="108" height="40" rx="11" fill="#ea580c"/>
                <path d="M46 86 Q59 96 73 86 T100 86 T127 86 T154 86 V76 H46 Z" fill="#fff7ed"/>
                <rect x="62" y="49" width="76" height="29" rx="9" fill="#f97316"/>
                <path d="M62 58 Q75 67 88 58 T113 58 T138 58 V49 H62 Z" fill="#fef3c7"/>
                <circle cx="74" cy="98" r="2.2" fill="#fde047"/>
                <circle cx="96" cy="103" r="2.2" fill="#38bdf8"/>
                <circle cx="122" cy="97" r="2.2" fill="#f472b6"/>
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
              <span class="text-[9.5px] font-bold mt-0.5 text-center" style="color: var(--text-muted);">${candlesLit ? 'Chạm thổi nến' : 'Đã thổi nến'}</span>
            </div>
          </div>

          ${(!isSelf || wishes.length > 0) ? `
            <div class="mb-2 space-y-1">
              ${!isSelf ? `
                <div class="flex items-center gap-1.5">
                  <input id="as-home-bday-wish-input" type="text" placeholder="Gửi lời chúc ngắn cho ${escapeHtml(person.name)}..." onkeydown="if(event.key==='Enter'){event.preventDefault();window.asHomeHeroActions?.sendBirthdayWish('${escapeHtml(dayKey)}');}" style="background-color: var(--bg-surface); color: var(--text-primary); border: 1px solid var(--border-subtle);" class="flex-1 min-w-0 h-8 px-3 rounded-[10px] text-[11.5px] focus:outline-none" />
                  <button type="button" onclick="window.asHomeHeroActions?.sendBirthdayWish('${escapeHtml(dayKey)}')" style="background: var(--accent-grad);" class="h-8 px-3 rounded-[10px] border-0 text-white font-extrabold text-[11px] cursor-pointer shrink-0">Gửi</button>
                </div>
              ` : ''}
              ${wishes.length > 0 ? `
                <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  ${wishes.slice(0, 4).map(w => `
                    <span style="background-color: var(--bg-surface); color: var(--text-secondary); border: 1px solid var(--border-subtle);" class="px-2.5 py-0.5 rounded-full text-[10px] whitespace-nowrap shrink-0">
                      <b style="color: var(--accent);">${escapeHtml(w.actor)}:</b> ${escapeHtml(w.text)}
                    </span>
                  `).join('')}
                </div>
              ` : ''}
            </div>
          ` : ''}

          <div class="pt-2.5 flex items-center justify-between gap-2" style="border-top: 1px solid var(--border-subtle);">
            ${miniSwitcherHtml}
            <button type="button" onclick="window.asHomeHeroActions?.toggleCandles('${escapeHtml(dayKey)}', event)" class="text-[11px] font-extrabold bg-transparent border-0 cursor-pointer inline-flex items-center gap-1.5 shrink-0" style="color: var(--accent);">
              <i class="fa-solid ${candlesLit ? 'fa-wind' : 'fa-fire'} text-[10px]"></i>
              <span>${candlesLit ? 'Thổi nến' : 'Thắp lại'}</span>
            </button>
          </div>
        </div>
      </section>
    `;
  }

  // ==================== 2. VỪA NỔ SHOW ====================
  if (mode === 'boom' && boomShows.length > 0) {
    const isMulti = boomShows.length >= 2;
    const topShow = boomShows[0];
    const topLocDisplay = formatLocationDisplay(topShow.location);
    const totalDays = boomShows.reduce((sum, s) => sum + Math.max(1, getShowActiveDates(s).length), 0);
    const reactMap = hs.boomReacts?.[todayIso] || {};

    return `
      ${HERO_STYLES_HTML}
      <section class="as-hero-v2 as-hero-surface-boom h-full flex flex-col justify-between p-4 sm:p-5">
        <div class="${slideAnimCls} flex-1 flex flex-col justify-between min-h-0">
          <div class="flex items-center justify-between gap-2 flex-nowrap">
            <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold inline-flex items-center gap-1.5 truncate" style="background-color: var(--accent-soft); color: var(--accent);">
              <i class="fa-solid fa-bolt text-[9px]"></i>
              <span>${isMulti ? 'Hôm nay team nổ lớn' : `Vừa nổ · ${escapeHtml(formatRelativeAgo(topShow.createdAt))}`}</span>
            </span>
            ${switchToShowBtn}
          </div>

          <div class="my-2 space-y-2.5 lg:pl-6">
            <div class="flex items-end justify-between gap-4">
              <div class="space-y-1 min-w-0">
                ${isMulti ? `
                  <h2 class="text-[20px] sm:text-[26px] font-black tracking-tight leading-[1.15]" style="color: var(--text-primary);">
                    Cả team nổ <span style="color: var(--accent);">${boomShows.length} show</span> hôm nay!
                  </h2>
                  <p class="text-[11.5px] sm:text-[12px]" style="color: var(--text-secondary);">
                    Quá cháy luôn anh em ơi — vừa chốt thêm <b style="color: var(--text-primary);">${totalDays} ngày set</b> trong ngày ${escapeHtml(formatDayMonth(todayIso))}.
                  </p>
                ` : `
                  <h2 class="text-[20px] sm:text-[26px] font-black tracking-tight leading-[1.15] truncate" style="color: var(--text-primary);">
                    Kèo mới vừa nổ: <span style="color: var(--accent);">${escapeHtml(topLocDisplay)}</span>!
                  </h2>
                  <p class="text-[11.5px] sm:text-[12px]" style="color: var(--text-secondary);">
                    ${escapeHtml(formatDateRangeShort(topShow))} (${Math.max(1, getShowActiveDates(topShow).length)}n) · ${(topShow.memberIds || []).length} nhân sự cùng chiến.
                  </p>
                `}
              </div>

              <div class="hidden sm:block shrink-0 text-right leading-none pr-2">
                <div class="text-[38px] font-black tracking-tighter" style="color: var(--accent);">+${boomShows.length}</div>
                <div class="text-[9.5px] font-extrabold uppercase tracking-wider mt-0.5" style="color: var(--text-muted);">show hôm nay</div>
              </div>
            </div>

            <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              ${boomShows.map(s => `
                <button
                  type="button"
                  onclick="appActions.openShowDetail('${escapeHtml(s.id)}')"
                  style="background-color: var(--bg-surface); border: 1px solid var(--border-subtle); color: var(--text-primary);"
                  class="h-7 px-2.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap transition hover:opacity-90"
                >
                  <span class="w-1.5 h-1.5 rounded-full shrink-0" style="background-color: var(--accent);"></span>
                  <span>${escapeHtml(formatLocationDisplay(s.location))}</span>
                  <span style="color: var(--text-muted); font-weight: 600;">· ${escapeHtml(formatDateRangeShort(s))}</span>
                </button>
              `).join('')}
            </div>

            <div class="flex items-center gap-1.5 flex-wrap">
              ${HERO_REACT_OPTIONS.boomReacts.map(r => {
                const arr = Array.isArray(reactMap[r.key]) ? reactMap[r.key] : [];
                const act = arr.includes(uid);
                return `
                  <button
                    type="button"
                    title="${r.label}"
                    onclick="window.asHomeHeroActions?.toggleReact('boomReacts', '${escapeHtml(todayIso)}', '${r.key}', event)"
                    class="h-7 px-2.5 rounded-[9px] text-[10.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition active:scale-95"
                    style="background:${act ? 'var(--accent-soft)' : 'var(--bg-surface)'}; border:1px solid ${act ? 'var(--accent)' : 'var(--border-subtle)'}; color:${act ? 'var(--accent)' : 'var(--text-primary)'};"
                  ><i class="fa-solid ${r.icon} text-[10px]"></i><span>${arr.length}</span></button>
                `;
              }).join('')}
            </div>
          </div>

          <div class="pt-2.5 flex items-center justify-between gap-2" style="border-top: 1px solid var(--border-subtle);">
            ${miniSwitcherHtml}
            <button type="button" onclick="window.asHomeHeroActions?.burst(event)" class="text-[11px] font-extrabold bg-transparent border-0 cursor-pointer inline-flex items-center gap-1.5 shrink-0" style="color: var(--accent);">
              <i class="fa-solid fa-wand-magic-sparkles text-[10px]"></i>
              <span>Bắn pháo</span>
            </button>
          </div>
        </div>
      </section>
    `;
  }

  // ==================== 3. CREW NOTES ====================
  if (mode === 'notes') {
    const bdayIds = new Set(bdayMembers.map(b => b.id));
    const orderedNotesList = [...members].sort((a, b) => {
      if (a.id === uid) return -1;
      if (b.id === uid) return 1;
      const aHas = activeNotesMap[a.id] ? 1 : 0;
      const bHas = activeNotesMap[b.id] ? 1 : 0;
      if (bHas !== aHas) return bHas - aHas;
      const aBd = bdayIds.has(a.id) ? 1 : 0;
      const bBd = bdayIds.has(b.id) ? 1 : 0;
      if (bBd !== aBd) return bBd - aBd;
      return (a.order ?? 99) - (b.order ?? 99);
    });
    const activeCount = Object.keys(activeNotesMap).length;

    return `
      ${HERO_STYLES_HTML}
      <section class="as-hero-v2 as-hero-surface-notes h-full flex flex-col justify-between p-4 sm:p-5">
        <div class="${slideAnimCls} flex-1 flex flex-col justify-between min-h-0">
          <div class="flex items-center justify-between gap-2 flex-nowrap">
            <div class="flex items-center gap-2 min-w-0">
              <span class="w-2 h-2 rounded-full shrink-0" style="background-color: var(--ok);"></span>
              <span class="text-[13px] font-extrabold truncate" style="color: var(--text-primary);">Crew Notes</span>
              <span class="hidden sm:inline text-[10.5px] font-semibold" style="color: var(--text-muted);">· 24h tự xóa</span>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <button type="button" onclick="window.asHomeHeroActions?.openNoteModal()" style="background: var(--accent-grad);" class="h-7 px-2.5 rounded-full text-[10.5px] font-extrabold text-white border-0 cursor-pointer whitespace-nowrap">+ Note</button>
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
              class="flex items-end gap-3 overflow-x-auto no-scrollbar py-2 pr-7 select-none"
            >
              ${orderedNotesList.map(m => {
                const isMe = m.id === uid;
                const noteObj = activeNotesMap[m.id];
                const isBd = bdayIds.has(m.id);
                const prof = state.memberProfiles?.[m.id] || {};
                const av = prof.avatarUrl || prof.avatar || savedAvatars[m.id] || '';
                const bubbleText = noteObj?.text || (isMe ? 'Chia sẻ mood hôm nay...' : (isBd ? 'Hôm nay sinh nhật!' : ''));
                const avatarBg = m.bg || '#27272a';
                const avatarTextCol = getContrastTextColor(avatarBg);
                return `
                  <button
                    type="button"
                    onclick="if(this.parentElement?.dataset?.moved==='1')return; ${isMe ? 'window.asHomeHeroActions?.openNoteModal()' : ''}"
                    class="flex flex-col items-center gap-1.5 shrink-0 bg-transparent border-0 p-0 cursor-pointer group"
                    style="width: ${bubbleText ? '104px' : '64px'};"
                  >
                    ${bubbleText ? `
                      <div
                        class="as-note-bubble w-full rounded-[12px] px-2.5 py-1.5 text-[10.5px] font-bold leading-snug text-left line-clamp-2"
                        style="color: ${noteObj?.text ? 'var(--text-primary)' : 'var(--text-muted)'}; ${isBd ? 'border-color: rgba(234,88,12,0.45);' : ''}"
                      >${escapeHtml(bubbleText)}</div>
                    ` : `<div class="h-2"></div>`}

                    <div class="relative mt-0.5">
                      <span
                        class="w-10 h-10 rounded-full overflow-hidden text-[11px] font-black flex items-center justify-center transition group-hover:scale-105"
                        style="background-color: ${escapeHtml(avatarBg)}; color: ${avatarTextCol}; ${isBd ? 'box-shadow: 0 0 0 2.5px #fb923c;' : isMe ? 'box-shadow: 0 0 0 2px var(--border-default);' : ''}"
                      >
                        ${av ? `<img src="${escapeHtml(av)}" alt="${escapeHtml(m.name)}" class="w-full h-full object-cover block" />` : escapeHtml(getMemberInitials(m))}
                      </span>
                      ${isMe ? `<span class="w-4 h-4 rounded-full text-white text-[10px] font-black flex items-center justify-center absolute -bottom-0.5 -right-0.5" style="background: var(--accent-grad);">+</span>` : ''}
                      ${isBd ? `<span class="w-4 h-4 rounded-full text-white text-[8px] flex items-center justify-center absolute -top-1 -right-1" style="background: var(--accent-grad);"><i class="fa-solid fa-cake-candles"></i></span>` : ''}
                    </div>
                    <span class="text-[10.5px] font-bold truncate max-w-full" style="color: ${isMe ? 'var(--accent)' : 'var(--text-secondary)'};">${isMe ? 'Bạn' : escapeHtml(m.name)}</span>
                  </button>
                `;
              }).join('')}
            </div>

            <button
              type="button"
              onclick="window.asHomeHeroActions?.scrollNotes(220)"
              aria-label="Cuộn xem thêm"
              style="background-color: var(--bg-surface); color: var(--text-primary); border: 1px solid var(--border-subtle);"
              class="hidden sm:flex w-7 h-7 rounded-full absolute right-0 top-1/2 -translate-y-1/2 items-center justify-center text-[11px] font-black cursor-pointer shadow-md"
            ><i class="fa-solid fa-chevron-right text-[9.5px]"></i></button>
          </div>

          <div class="pt-2.5 flex items-center justify-between gap-2" style="border-top: 1px solid var(--border-subtle);">
            ${miniSwitcherHtml}
            <span class="text-[10.5px] font-bold shrink-0" style="color: var(--ok);">${activeCount}/${members.length} đang chia sẻ</span>
          </div>
        </div>
      </section>
    `;
  }

  // ==================== 4. STUDIO PASSPORT (NÉN KHÍT CHIỀU CAO) ====================
  if (mode === 'passport') {
    const pp = computeStudioPassportStats(officialShows, targetYear);
    const pickedCity = (state.homePassportCity && pp.cities.some(c => c.name === state.homePassportCity))
      ? state.homePassportCity
      : (pp.cities[0]?.name || '');

    return `
      ${HERO_STYLES_HTML}
      <section class="as-hero-v2 as-hero-surface-passport h-full flex flex-col justify-between p-4 sm:p-5">
        <div class="${slideAnimCls} flex-1 flex flex-col justify-between min-h-0">
          <div class="flex items-center justify-between gap-2 flex-nowrap">
            <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold inline-flex items-center gap-1.5 truncate" style="background-color: rgba(99,102,241,0.14); color: #6366f1;">
              <i class="fa-solid fa-map-location-dot text-[9.5px]"></i>
              <span>Studio Passport · ${targetYear}</span>
            </span>
            ${switchToShowBtn}
          </div>

          <div class="my-1.5 space-y-2 lg:pl-6">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-5">
              <h2 class="text-[18px] sm:text-[23px] font-black tracking-tight leading-[1.18] min-w-0" style="color: var(--text-primary);">
                Ekip đã đi qua <span style="color: #6366f1;">${pp.cityCount} địa điểm</span> năm ${targetYear}.
              </h2>

              <div class="inline-grid grid-cols-3 divide-x rounded-[12px] py-1.5 px-1 shrink-0" style="background-color: var(--bg-surface); border: 1px solid var(--border-subtle); --tw-divide-color: var(--border-subtle);">
                <div class="px-2.5 sm:px-3 text-center">
                  <div class="text-[14.5px] sm:text-[16px] font-black leading-none" style="color: #6366f1;">${pp.cityCount}</div>
                  <div class="text-[9px] sm:text-[9.5px] font-bold mt-0.5" style="color: var(--text-muted);">Điểm đến</div>
                </div>
                <div class="px-2.5 sm:px-3 text-center">
                  <div class="text-[14.5px] sm:text-[16px] font-black leading-none" style="color: var(--accent);">${pp.projectCount}</div>
                  <div class="text-[9px] sm:text-[9.5px] font-bold mt-0.5" style="color: var(--text-muted);">Dự án</div>
                </div>
                <div class="px-2.5 sm:px-3 text-center">
                  <div class="text-[14.5px] sm:text-[16px] font-black leading-none" style="color: var(--ok);">${pp.setDaysCount}</div>
                  <div class="text-[9px] sm:text-[9.5px] font-bold mt-0.5" style="color: var(--text-muted);">Ngày set</div>
                </div>
              </div>
            </div>

            ${pp.cities.length > 0 ? `
              <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                ${pp.cities.map(c => {
                  const act = pickedCity === c.name;
                  return `
                    <button
                      type="button"
                      onclick="window.asHomeHeroActions?.pickPassportCity('${escapeHtml(c.name)}')"
                      class="h-7 px-2.5 rounded-full text-[10.5px] font-extrabold cursor-pointer transition shrink-0 whitespace-nowrap"
                      style="background:${act ? '#6366f1' : 'var(--bg-surface)'}; color:${act ? '#fff' : 'var(--text-primary)'}; border:1px solid ${act ? '#6366f1' : 'var(--border-subtle)'};"
                    >${escapeHtml(c.name)} <span class="opacity-70">×${c.count}</span></button>
                  `;
                }).join('')}
              </div>
            ` : `<div class="text-[11.5px]" style="color: var(--text-muted);">Chưa có dữ liệu địa điểm trong năm ${targetYear}.</div>`}
          </div>

          <div class="pt-2.5 flex items-center justify-between gap-2 flex-nowrap" style="border-top: 1px solid var(--border-subtle);">
            ${miniSwitcherHtml}
            ${pickedCity ? `
              <button type="button" onclick="window.asHomeHeroActions?.filterShowsByCity('${escapeHtml(pickedCity)}')" class="text-[11px] font-extrabold bg-transparent border-0 cursor-pointer inline-flex items-center gap-1 shrink-0 whitespace-nowrap" style="color: #6366f1;">
                <span>Lọc ${escapeHtml(pickedCity)}</span>
                <i class="fa-solid fa-arrow-right text-[9.5px]"></i>
              </button>
            ` : ''}
          </div>
        </div>
      </section>
    `;
  }

  // ==================== 5. STUDIO VINYL (NGHE TRỰC TIẾP + PLAYLIST DESKTOP + ĐĨA TO) ====================
  if (mode === 'vinyl') {
    const tracks = getAllVinylTracks();
    const activeIdx = (Number(state.homeVinylIdx) || 0) % tracks.length;
    const tr = tracks[activeIdx] || DEFAULT_VINYL_TRACKS[0];
    const embedInfo = parseMediaEmbed(tr?.url);
    const canEmbed = Boolean(embedInfo);
    const isPlaying = Boolean(state.homeVinylActive) && canEmbed;

    const sourceMeta = embedInfo?.provider === 'youtube'
      ? { icon: 'fa-brands fa-youtube', label: 'YouTube' }
      : embedInfo?.provider === 'spotify'
        ? { icon: 'fa-brands fa-spotify', label: 'Spotify' }
        : { icon: 'fa-solid fa-arrow-up-right-from-square', label: 'Mở bản gốc' };

    const queuePreview = tracks.slice(0, 3);

    return `
      ${HERO_STYLES_HTML}
      <section class="as-hero-v2 as-hero-surface-vinyl h-full flex flex-col justify-between p-4 sm:p-5">
        <div class="${slideAnimCls} flex-1 flex flex-col justify-between min-h-0">
          <div class="flex items-center justify-between gap-2 flex-nowrap">
            <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-white/10 text-orange-300 inline-flex items-center gap-1.5 truncate">
              <i class="fa-solid fa-compact-disc ${isPlaying ? 'fa-spin' : ''} text-[9.5px]"></i>
              <span>Studio Vinyl · ${escapeHtml(tr.tag || 'Chill')}</span>
            </span>
            ${switchToShowBtn}
          </div>

          <div class="flex items-center justify-between gap-3 sm:gap-6 my-2.5 lg:pl-8 xl:pl-12">
            <div class="min-w-0 flex-1 space-y-1.5 sm:space-y-2">
              <div class="text-[10.5px] sm:text-[11px] font-semibold text-zinc-400 truncate">${escapeHtml(tr.artist || 'Action × Say')}</div>
              <h2 class="text-[17.5px] sm:text-[23px] font-black tracking-tight leading-tight text-white line-clamp-2">
                ${escapeHtml(tr.title)}
              </h2>
              <div class="flex items-center gap-1.5 pt-1 flex-wrap">
                <button type="button" onclick="window.asHomeHeroActions?.toggleVinylPlay()" style="background: var(--accent-grad);" class="h-7 sm:h-8 px-3 rounded-[9px] sm:rounded-[10px] border-0 text-white text-[10.5px] sm:text-[11px] font-extrabold cursor-pointer inline-flex items-center gap-1.5">
                  <i class="fa-solid ${isPlaying ? 'fa-stop' : 'fa-play'} text-[9.5px]"></i>
                  <span>${isPlaying ? 'Dừng phát' : (canEmbed ? 'Phát nhạc' : 'Mở nghe')}</span>
                </button>
                <button type="button" onclick="window.asHomeHeroActions?.nextVinylTrack()" style="background: rgba(255,255,255,0.10); border: 1px solid rgba(255,255,255,0.14);" class="h-7 sm:h-8 px-2.5 rounded-[9px] sm:rounded-[10px] text-white text-[10.5px] sm:text-[11px] font-bold cursor-pointer inline-flex items-center gap-1">
                  <span>Đổi bài</span>
                  <i class="fa-solid fa-forward-step text-[9.5px]"></i>
                </button>
                <a href="${escapeHtml(tr.url)}" target="_blank" rel="noopener" style="background: rgba(255,255,255,0.10); border: 1px solid rgba(255,255,255,0.14);" class="h-7 sm:h-8 px-2.5 rounded-[9px] sm:rounded-[10px] text-white text-[10.5px] sm:text-[11px] font-bold inline-flex items-center gap-1.5 no-underline">
                  <i class="${sourceMeta.icon} text-[10.5px]"></i>
                  <span>${sourceMeta.label}</span>
                </a>
              </div>
            </div>

            <!-- Cột giữa trên Desktop: Danh sách bài chọn nhanh -->
            <div class="hidden xl:flex flex-col gap-1 w-[210px] shrink-0 pl-4 border-l border-white/10">
              <div class="text-[9.5px] font-extrabold uppercase tracking-wider text-zinc-500 mb-0.5">Danh sách phát</div>
              ${queuePreview.map((item, idx) => {
                const isCur = idx === activeIdx;
                return `
                  <button
                    type="button"
                    onclick="window.asHomeHeroActions?.playVinylAt(${idx})"
                    class="w-full text-left px-2 py-1 rounded-[8px] border-0 cursor-pointer flex items-center gap-2 transition"
                    style="background: ${isCur ? 'rgba(251,146,60,0.18)' : 'transparent'}; color: ${isCur ? '#fb923c' : '#d4d4d8'};"
                  >
                    <i class="fa-solid ${isCur && isPlaying ? 'fa-volume-high' : 'fa-play'} text-[8.5px] shrink-0"></i>
                    <span class="text-[11px] font-bold truncate">${escapeHtml(item.title)}</span>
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

          <div class="pt-2.5 flex items-center justify-between gap-2 border-t border-white/10">
            ${miniSwitcherHtml}
            <div class="flex items-center gap-3 shrink-0">
              <button type="button" onclick="window.asHomeHeroActions?.openVinylListModal()" class="text-[11px] font-bold text-zinc-300 hover:text-white bg-transparent border-0 cursor-pointer inline-flex items-center gap-1.5">
                <i class="fa-solid fa-list-ul text-[10px] text-orange-300"></i>
                <span>Playlist (${tracks.length})</span>
              </button>
              <button type="button" onclick="window.asHomeHeroActions?.openVinylModal()" class="text-[11px] font-extrabold text-orange-300 bg-transparent border-0 cursor-pointer">+ Góp nhạc</button>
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

        <div class="${slideAnimCls} relative z-10 flex-1 flex flex-col justify-between min-h-0">
          <div class="flex items-center justify-between gap-2 flex-nowrap">
            <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold inline-flex items-center gap-1.5 truncate" style="background-color: var(--ok-soft); color: var(--ok);">
              <i class="fa-solid fa-mug-hot text-[9.5px]"></i>
              <span>${myRunningToday ? 'Góc thư giãn' : 'Hôm nay trống lịch'} · ${freeCrewCount} NS rảnh</span>
            </span>
            ${switchToShowBtn}
          </div>

          <div class="my-2 flex items-center justify-between gap-3 sm:gap-5">
            <div class="min-w-0 flex-1 space-y-2">
              <h2 class="text-[20px] sm:text-[25px] font-black tracking-tight leading-[1.15]" style="color: var(--text-primary);">
                Thư giãn chút, <span style="color: var(--ok);">${escapeHtml(curMem.name)}</span>.
              </h2>
              <p class="text-[12px] font-medium leading-relaxed max-w-[390px] line-clamp-2 flex items-start gap-2" style="color: var(--text-secondary);">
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

            <button
              type="button"
              onclick="window.asHomeHeroActions?.setMode('show')"
              class="hidden sm:block text-right pl-4 border-l bg-transparent border-y-0 border-r-0 cursor-pointer shrink-0 transition hover:opacity-85"
              style="border-color: var(--border-subtle);"
            >
              <div class="text-[9.5px] font-extrabold uppercase tracking-wider" style="color: var(--text-muted);">Show kế tiếp</div>
              <div class="text-[21px] sm:text-[24px] font-black leading-tight mt-0.5 whitespace-nowrap" style="color: var(--ok);">
                ${escapeHtml(nextShowTimingText)}
              </div>
              <div class="text-[11px] font-bold truncate max-w-[126px] mt-0.5" style="color: var(--text-secondary);">
                ${nextShow ? escapeHtml(formatLocationDisplay(nextShow.location)) : 'Chưa có lịch mới'}
              </div>
            </button>

            <div
              onclick="window.asHomeHeroActions?.nextChillIdea()"
              title="Chạm để đổi gợi ý"
              class="as-hero-pop-art hidden md:flex items-center justify-center shrink-0 -mt-9 -mb-1 -mr-1 cursor-pointer select-none"
            >
              <img
                src="./assets/hero-chill.png"
                alt="Góc Chill"
                onerror="this.parentElement.style.display='none';"
                class="as-hero-pop-img as-hero-pop-blend w-[144px] xl:w-[172px] h-[144px] xl:h-[172px]"
              />
            </div>
          </div>

          <div class="pt-2.5 flex items-center justify-between gap-2" style="border-top: 1px solid var(--border-subtle);">
            ${miniSwitcherHtml}
            <span class="text-[10.5px] font-semibold truncate" style="color: var(--text-muted);">${escapeHtml(formatDayMonth(todayIso))} · Action × Say</span>
          </div>
        </div>
      </section>
    `;
  }

  // ==================== 7. THẺ SHOW SẮP TỚI (ẢNH THẬT ./assets/hero-show.png) ====================
  const backMetaMap = {
    birthday: { icon: 'fa-cake-candles', label: 'Sinh nhật' },
    boom: { icon: 'fa-bolt', label: 'Nổ Show' },
    notes: { icon: 'fa-comment-dots', label: 'Notes' },
    passport: { icon: 'fa-map-location-dot', label: 'Passport' },
    vinyl: { icon: 'fa-compact-disc', label: 'Vinyl' },
    chill: { icon: 'fa-mug-hot', label: 'Góc Chill' }
  };
  const backMeta = backMetaMap[lastFunMode] || { icon: 'fa-sparkles', label: 'Quay lại' };
  const backBtnHtml = `
    <button
      type="button"
      onclick="window.asHomeHeroActions?.setMode('${escapeHtml(lastFunMode)}')"
      style="background-color: var(--bg-subtle); color: var(--text-primary); border: 1px solid var(--border-subtle);"
      class="h-7 px-2.5 rounded-full text-[10px] font-extrabold cursor-pointer inline-flex items-center gap-1.5 shrink-0 transition active:scale-95"
    >
      <i class="fa-solid fa-arrow-left text-[9px]" style="color: var(--text-muted);"></i>
      <i class="fa-solid ${backMeta.icon} text-[9.5px]" style="color: var(--accent);"></i>
      <span>${escapeHtml(backMeta.label)}</span>
    </button>
  `;

  if (myUpcomingShows.length === 0) {
    return `
      ${HERO_STYLES_HTML}
      <section class="as-hero-v2 as-hero-surface-show h-full flex flex-col justify-between p-4 sm:p-5">
        <div class="${slideAnimCls} flex-1 flex flex-col justify-between min-h-0">
          <div class="flex items-center justify-between gap-2">
            ${backBtnHtml}
            <button type="button" onclick="appActions.openAddModal('${escapeHtml(todayIso)}')" style="background: var(--accent-grad);" class="h-7 px-3 rounded-full border-0 text-[10.5px] font-extrabold text-white cursor-pointer">+ Nổ show</button>
          </div>
          <div class="my-auto py-3 text-center space-y-1">
            <div class="text-[16px] font-extrabold" style="color: var(--text-primary);">Hiện bạn chưa có lịch show sắp tới</div>
            <div class="text-[11.5px]" style="color: var(--text-muted);">Bấm + Nổ show hoặc xem lịch toàn ekip ở bảng dưới.</div>
          </div>
          <div class="pt-2.5 flex items-center justify-between gap-2" style="border-top: 1px solid var(--border-subtle);">
            ${miniSwitcherHtml}
            <button type="button" onclick="appActions.setTab('shows')" class="text-[11px] font-extrabold bg-transparent border-0 cursor-pointer" style="color: var(--accent);">Xem toàn bộ lịch →</button>
          </div>
        </div>
      </section>
    `;
  }

  const safeShowIdx = Math.min(Math.max(0, Number(state.homeHeroShowIdx) || 0), myUpcomingShows.length - 1);
  const sh = myUpcomingShows[safeShowIdx];
  const activeDates = getShowActiveDates(sh);
  const isRunning = activeDates.includes(todayIso);
  const diffDays = getDaysUntil(todayIso, sh.startDate);
  const crewIds = Array.isArray(sh.memberIds) ? sh.memberIds : [];
  const brief = sh.handoverBrief || {};
  const hasCallSheet = Boolean(brief.callTime || brief.meetingPlace || brief.contactPhone || brief.contactName);
  const mapsHref = brief.meetingPlace
    ? (/^https?:\/\//i.test(brief.meetingPlace.trim()) ? brief.meetingPlace.trim() : `https://maps.google.com/?q=${encodeURIComponent(brief.meetingPlace.trim())}`)
    : `https://maps.google.com/?q=${encodeURIComponent(sh.location || '')}`;
  const telHref = brief.contactPhone ? `tel:${String(brief.contactPhone).replace(/[^0-9+]/g, '')}` : '';
  const weather = (typeof window !== 'undefined' && typeof window.asGetShowWeather === 'function')
    ? window.asGetShowWeather(sh.location, sh.startDate || todayIso)
    : null;
  const isOwnerOfShow = sh.ownerId === uid || state.isAdminMode;

  return `
    ${HERO_STYLES_HTML}
    <section class="as-hero-v2 is-popout h-full flex flex-col justify-between p-4 sm:p-5">
      <div class="as-hero-bg-layer as-hero-surface-show"></div>

      <div class="${slideAnimCls} relative z-10 flex-1 flex flex-col justify-between min-h-0">
        <!-- Góc trái chỉ còn nút quay lại, bỏ hẳn chữ lặp Còn X ngày -->
        <div class="flex items-center justify-between gap-2 flex-nowrap">
          ${backBtnHtml}
          <button type="button" onclick="appActions.openShowDetail('${escapeHtml(sh.id)}')" class="text-[11px] font-extrabold bg-transparent border-0 cursor-pointer inline-flex items-center gap-1 shrink-0 whitespace-nowrap" style="color: var(--accent);">
            <span>Chi tiết</span>
            <i class="fa-solid fa-arrow-up-right-from-square text-[9px]"></i>
          </button>
        </div>

        <!-- Thân tối giản: thẳng 1 trục lề trái + cụm Đếm ngược/nút + ảnh Gear thật bên phải -->
        <div class="my-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-5">
          <div class="min-w-0 flex-1 space-y-1.5">
            <h2 onclick="appActions.openShowDetail('${escapeHtml(sh.id)}')" class="text-[21px] sm:text-[27px] font-black tracking-tight leading-[1.12] truncate cursor-pointer" style="color: var(--text-primary);">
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

          <div class="as-hero-pop-art hidden md:flex items-center justify-center shrink-0 -mt-9 -mb-1 -mr-1 select-none pointer-events-none">
            <img
              src="./assets/hero-show.png"
              alt="Gear quay show"
              onerror="this.parentElement.style.display='none';"
              class="as-hero-pop-img as-hero-pop-blend w-[150px] xl:w-[178px] h-[150px] xl:h-[178px]"
            />
          </div>
        </div>

        <div class="pt-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar" style="border-top: 1px solid var(--border-subtle);">
          ${myUpcomingShows.slice(0, 6).map((item, idx) => {
            const act = idx === safeShowIdx;
            const mineOwner = item.ownerId === uid;
            return `
              <button
                type="button"
                onclick="window.asHomeHeroActions?.pickHeroShow(${idx})"
                class="h-7 px-2.5 rounded-full text-[11px] border-0 cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition"
                style="background:${act ? 'var(--accent-soft)' : 'transparent'}; color:${act ? 'var(--accent)' : 'var(--text-muted)'}; font-weight:${act ? '800' : '600'};"
              >
                <span class="w-1.5 h-1.5 rounded-full shrink-0" style="background:${mineOwner ? 'var(--accent)' : '#38bdf8'}; opacity:${act ? '1' : '0.45'};"></span>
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

function renderHeroModalsHtml(uid) {
  let out = '';

  if (state.homeNoteModalOpen) {
    const myNote = getActiveCrewNotesMap()[uid]?.text || '';
    out += `
      <div onclick="window.asHomeHeroActions?.closeNoteModal()" class="as-backdrop-anim fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4">
        <div onclick="event.stopPropagation()" style="background-color: var(--bg-elevated); color: var(--text-primary); border: 1px solid var(--border-default);" class="as-sheet-slide-up w-full max-w-[360px] rounded-[22px] p-5 space-y-3.5 shadow-2xl">
          <div class="flex items-center justify-between">
            <span class="font-extrabold text-[14px]">Viết Crew Note (24h)</span>
            <button type="button" onclick="window.asHomeHeroActions?.closeNoteModal()" style="background-color: var(--bg-subtle); color: var(--text-secondary);" class="w-7 h-7 rounded-full border-0 text-xs cursor-pointer"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <input
            id="as-hero-note-inp"
            type="text"
            maxlength="42"
            value="${escapeHtml(myNote)}"
            onkeydown="if(event.key==='Enter'){event.preventDefault();window.asHomeHeroActions?.saveMyNote();}"
            placeholder="VD: Đang ở Q1, ai rảnh cà phê không?"
            style="background-color: var(--bg-subtle); color: var(--text-primary);"
            class="w-full h-10 px-3.5 rounded-[12px] border-0 text-[12.5px] font-semibold focus:outline-none"
          />
          <div class="flex items-center gap-2">
            ${myNote ? `<button type="button" onclick="window.asHomeHeroActions?.clearMyNote()" style="background-color: var(--danger-soft); color: var(--danger);" class="h-9 px-3 rounded-[11px] border-0 text-[11.5px] font-bold cursor-pointer">Gỡ</button>` : ''}
            <button type="button" onclick="window.asHomeHeroActions?.closeNoteModal()" style="background-color: var(--bg-subtle); color: var(--text-primary);" class="h-9 px-4 rounded-[11px] border-0 text-[12px] font-bold cursor-pointer">Hủy</button>
            <button type="button" onclick="window.asHomeHeroActions?.saveMyNote()" style="background: var(--accent-grad);" class="flex-1 h-9 rounded-[11px] border-0 text-white font-extrabold text-[12px] cursor-pointer">Đăng Note</button>
          </div>
        </div>
      </div>
    `;
  }

  if (state.homeVinylModalOpen) {
    out += `
      <div onclick="window.asHomeHeroActions?.closeVinylModal()" class="as-backdrop-anim fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4">
        <div onclick="event.stopPropagation()" style="background-color: var(--bg-elevated); color: var(--text-primary); border: 1px solid var(--border-default);" class="as-sheet-slide-up w-full max-w-[380px] rounded-[22px] p-5 space-y-3 shadow-2xl">
          <div class="flex items-center justify-between">
            <span class="font-extrabold text-[14px] inline-flex items-center gap-2">
              <i class="fa-solid fa-compact-disc" style="color: var(--accent);"></i>
              <span>Góp nhạc Studio Vinyl</span>
            </span>
            <button type="button" onclick="window.asHomeHeroActions?.closeVinylModal()" style="background-color: var(--bg-subtle); color: var(--text-secondary);" class="w-7 h-7 rounded-full border-0 text-xs cursor-pointer"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="space-y-2">
            <input id="as-vinyl-title-inp" type="text" maxlength="60" placeholder="Tên bài hát / playlist (VD: Lofi Dựng Đêm)..." style="background-color: var(--bg-subtle); color: var(--text-primary);" class="w-full h-10 px-3.5 rounded-[12px] border-0 text-[12px] font-semibold focus:outline-none" />
            <input id="as-vinyl-url-inp" type="url" placeholder="Dán link YouTube hoặc Spotify để phát trực tiếp..." style="background-color: var(--bg-subtle); color: var(--text-primary);" class="w-full h-10 px-3.5 rounded-[12px] border-0 text-[12px] focus:outline-none" />
            <input id="as-vinyl-tag-inp" type="text" maxlength="18" placeholder="Thẻ ngắn (VD: Dựng đêm, Roadtrip, Highlight)..." style="background-color: var(--bg-subtle); color: var(--text-primary);" class="w-full h-10 px-3.5 rounded-[12px] border-0 text-[12px] focus:outline-none" />
          </div>
          <div class="flex items-center gap-2 pt-1">
            <button type="button" onclick="window.asHomeHeroActions?.closeVinylModal()" style="background-color: var(--bg-subtle); color: var(--text-primary);" class="h-9 px-4 rounded-[11px] border-0 text-[12px] font-bold cursor-pointer">Hủy</button>
            <button type="button" onclick="window.asHomeHeroActions?.saveVinylTrack()" style="background: var(--accent-grad);" class="flex-1 h-9 rounded-[11px] border-0 text-white font-extrabold text-[12px] cursor-pointer">Thêm &amp; Phát</button>
          </div>
        </div>
      </div>
    `;
  }

  if (state.homeVinylListModalOpen) {
    const tracks = getAllVinylTracks();
    const activeIdx = (Number(state.homeVinylIdx) || 0) % tracks.length;
    const isPlaying = Boolean(state.homeVinylActive);
    const customCount = tracks.filter(t => !String(t.id || '').startsWith('def_')).length;

    out += `
      <div onclick="window.asHomeHeroActions?.closeVinylListModal()" class="as-backdrop-anim fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4">
        <div onclick="event.stopPropagation()" style="background-color: var(--bg-elevated); color: var(--text-primary); border: 1px solid var(--border-default);" class="as-sheet-slide-up w-full max-w-[440px] max-h-[82dvh] rounded-[22px] overflow-hidden flex flex-col shadow-2xl">
          <div style="background-color: var(--bg-subtle); border-color: var(--border-subtle);" class="px-5 py-3.5 border-b flex items-center justify-between gap-2 shrink-0">
            <div class="min-w-0">
              <div class="font-extrabold text-[14px] inline-flex items-center gap-2">
                <i class="fa-solid fa-compact-disc" style="color: var(--accent);"></i>
                <span>Playlist Studio Vinyl (${tracks.length})</span>
              </div>
              <div class="text-[10.5px] mt-0.5" style="color: var(--text-muted);">${customCount} bài anh em đóng góp · ${DEFAULT_VINYL_TRACKS.length} kênh mặc định</div>
            </div>
            <button type="button" onclick="window.asHomeHeroActions?.closeVinylListModal()" style="background-color: var(--bg-surface); color: var(--text-secondary);" class="w-8 h-8 rounded-full border-0 text-xs cursor-pointer shrink-0"><i class="fa-solid fa-xmark"></i></button>
          </div>

          <div class="flex-1 min-h-0 overflow-y-auto custom-scroll p-3.5 space-y-1.5">
            ${tracks.map((item, idx) => {
              const isCur = idx === activeIdx;
              const isCustom = !String(item.id || '').startsWith('def_');
              const canDelete = isCustom && (item.addedBy === uid || state.isAdminMode);
              const emb = parseMediaEmbed(item.url);
              const provIcon = emb?.provider === 'youtube' ? 'fa-brands fa-youtube' : emb?.provider === 'spotify' ? 'fa-brands fa-spotify' : 'fa-solid fa-arrow-up-right-from-square';
              return `
                <div
                  style="background-color: ${isCur ? 'var(--accent-soft)' : 'var(--bg-subtle)'}; border: 1px solid ${isCur ? 'var(--accent)' : 'transparent'};"
                  class="rounded-[13px] px-3 py-2.5 flex items-center justify-between gap-2.5"
                >
                  <button
                    type="button"
                    onclick="window.asHomeHeroActions?.playVinylAt(${idx})"
                    class="flex items-center gap-2.5 min-w-0 flex-1 bg-transparent border-0 p-0 text-left cursor-pointer"
                  >
                    <span
                      style="background: ${isCur ? 'var(--accent-grad)' : 'var(--bg-surface)'}; color: ${isCur ? '#ffffff' : 'var(--text-secondary)'};"
                      class="w-8 h-8 rounded-full inline-flex items-center justify-center text-[10.5px] shrink-0"
                    >
                      <i class="fa-solid ${isCur && isPlaying ? 'fa-volume-high' : 'fa-play'}"></i>
                    </span>
                    <div class="min-w-0 flex-1">
                      <div class="text-[12px] font-extrabold truncate" style="color: ${isCur ? 'var(--accent)' : 'var(--text-primary)'};">${escapeHtml(item.title)}</div>
                      <div class="text-[10px] truncate mt-0.5" style="color: var(--text-muted);">
                        ${escapeHtml(item.artist || 'Action × Say')}${item.tag ? ` · ${escapeHtml(item.tag)}` : ''}
                      </div>
                    </div>
                  </button>

                  <div class="flex items-center gap-1 shrink-0">
                    <a
                      href="${escapeHtml(item.url)}"
                      target="_blank"
                      rel="noopener"
                      title="Mở link gốc"
                      style="background-color: var(--bg-surface); color: var(--text-secondary);"
                      class="w-7 h-7 rounded-[8px] inline-flex items-center justify-center text-[11px] no-underline"
                    ><i class="${provIcon}"></i></a>
                    ${canDelete ? `
                      <button
                        type="button"
                        onclick="window.asHomeHeroActions?.removeVinylTrack('${escapeHtml(item.id)}')"
                        title="Xóa bài này"
                        style="background-color: var(--danger-soft); color: var(--danger);"
                        class="w-7 h-7 rounded-[8px] border-0 inline-flex items-center justify-center text-[10.5px] cursor-pointer"
                      ><i class="fa-solid fa-trash-can"></i></button>
                    ` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          <div style="background-color: var(--bg-subtle); border-color: var(--border-subtle);" class="px-4 py-3 border-t flex items-center gap-2 shrink-0">
            <button type="button" onclick="window.asHomeHeroActions?.openVinylModal()" style="background: var(--accent-grad);" class="flex-1 h-9 rounded-[11px] border-0 text-white font-extrabold text-[12px] cursor-pointer">+ Góp nhạc mới</button>
            <button type="button" onclick="window.asHomeHeroActions?.closeVinylListModal()" style="background-color: var(--bg-surface); color: var(--text-primary);" class="h-9 px-4 rounded-[11px] border-0 text-[12px] font-bold cursor-pointer">Đóng</button>
          </div>
        </div>
      </div>
    `;
  }

  return out;
}

/**
 * Xác định chủ đề dịp đặc biệt cho thẻ Ngày trống & Ngày có show trên Trang chủ
 */
function resolveHomeSeasonTheme(selectedIso) {
  let raw = state.studioBroadcast?.homeSeasonTheme || state.themeConfig?.homeSeasonTheme || '';
  if (!raw) {
    try {
      raw = localStorage.getItem('as_home_season_theme_2026') || 'auto';
    } catch {
      raw = 'auto';
    }
  }
  if (raw !== 'auto') return raw;
  const month = Number(String(selectedIso || '').split('-')[1]) || (new Date().getMonth() + 1);
  if (month === 1 || month === 2) return 'tet';
  if (month >= 6 && month <= 8) return 'summer';
  if (month === 9) return 'midautumn';
  if (month === 10) return 'halloween';
  if (month === 12) return 'christmas';
  return 'none';
}

const SEASON_KEYFRAMES_STYLE = `
  <style>
    @keyframes asSosPulse {
      0%, 100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(220, 38, 38, 0.32), 0 8px 20px -10px rgba(220, 38, 38, 0.45); }
      50% { transform: scale(1.015); box-shadow: 0 0 0 6px rgba(220, 38, 38, 0), 0 10px 24px -10px rgba(220, 38, 38, 0.55); }
    }
    @keyframes asSosBeacon {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.4; transform: scale(1.2); }
    }
    @keyframes asSeasonDrift {
      0% { transform: translate3d(0, -18px, 0) rotate(0deg); opacity: 0; }
      15% { opacity: 0.95; }
      85% { opacity: 0.9; }
      100% { transform: translate3d(-22px, 250px, 0) rotate(200deg); opacity: 0; }
    }
    @keyframes asSeasonRise {
      0% { transform: translate3d(0, 12px, 0) scale(0.8); opacity: 0; }
      20% { opacity: 1; }
      85% { opacity: 0.7; }
      100% { transform: translate3d(14px, -155px, 0) scale(0.35); opacity: 0; }
    }
    @keyframes asSeasonSway {
      0%, 100% { transform: rotate(-3.5deg); }
      50% { transform: rotate(3.5deg); }
    }
    @keyframes asSeasonBob {
      0%, 100% { transform: translateY(0px); }
      50% { transform: translateY(-6px); }
    }
    @keyframes asSeasonWave {
      0%, 100% { transform: translateX(0px); }
      50% { transform: translateX(-14px); }
    }
    @keyframes asSeasonBat {
      0%, 100% { transform: translate3d(0, 0, 0) rotate(-3deg); }
      50% { transform: translate3d(-10px, -6px, 0) rotate(4deg); }
    }
    @keyframes asQuoteFloat {
      0%, 100% { transform: translateY(0px); }
      50% { transform: translateY(-2px); }
    }
    @keyframes asTwinkle {
      0%, 100% { opacity: 0.45; transform: scale(0.92); }
      50% { opacity: 1; transform: scale(1.18); }
    }
    .as-sos-rescue-btn { animation: asSosPulse 2.4s cubic-bezier(0.4, 0, 0.6, 1) infinite; }
    .as-sos-beacon-dot { animation: asSosBeacon 1.4s ease-in-out infinite; }
    .as-season-particle { position: absolute; top: -12px; pointer-events: none; animation: asSeasonDrift linear infinite; }
    .as-season-ember { position: absolute; bottom: 14px; pointer-events: none; animation: asSeasonRise ease-out infinite; }
    .as-season-sway { transform-box: fill-box; transform-origin: top center; animation: asSeasonSway 4.2s ease-in-out infinite; }
    .as-season-bob { animation: asSeasonBob 3.6s ease-in-out infinite; }
    .as-season-wave { animation: asSeasonWave 6.4s ease-in-out infinite; }
    .as-season-bat { animation: asSeasonBat 4.8s ease-in-out infinite; }
    .as-quote-drift { animation: asQuoteFloat 3.6s ease-in-out infinite; }
    .as-twinkle-dot { animation: asTwinkle 2.2s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
    @media (prefers-reduced-motion: reduce) {
      .as-sos-rescue-btn, .as-sos-beacon-dot, .as-season-particle, .as-season-ember,
      .as-season-sway, .as-season-bob, .as-season-wave, .as-season-bat,
      .as-quote-drift, .as-twinkle-dot { animation: none !important; }
    }
  </style>
`;

function getSeasonThemePreset(theme, selectedIso, isDark) {
  if (theme === 'none') return null;

  const presets = {
    christmas: {
      badge: `Noel · ${formatDayMonth(selectedIso)}`,
      title: 'Ngày trống',
      highlight: 'thơ mộng',
      accentColor: isDark ? '#fb923c' : '#ea580c',
      quotes: [
        'Khoảng lặng giữa những khung hình — tuyết rơi ngoài ô cửa, sạc lại pin chờ cú máy tiếp theo.',
        'Gió mùa lướt qua trường quay vắng — rủ ekip làm ly cà phê nóng, giữ nhịp cho cú bứt tốc kế tiếp.'
      ],
      bg: isDark
        ? 'linear-gradient(135deg, rgba(34, 34, 43, 0.96) 0%, rgba(18, 28, 45, 0.92) 55%, rgba(28, 22, 34, 0.96) 100%)'
        : 'linear-gradient(135deg, #eef1f5 0%, #e6edf5 58%, #f1ece8 100%)',
      particleType: 'fall',
      particleColor: isDark ? '#e2e8f0' : '#ffffff',
      particleShape: 'rounded-full',
      artSvg: `
        <svg viewBox="0 0 320 130" fill="none" class="pointer-events-none select-none absolute inset-x-2 sm:inset-x-auto sm:right-3 bottom-9 w-[calc(100%-16px)] sm:w-[270px] h-[92px] sm:h-auto z-0" preserveAspectRatio="xMidYMax meet">
          <path d="M0 116 Q85 96 175 108 T320 100 V130 H0 Z" fill="${isDark ? 'rgba(226,232,240,0.16)' : 'rgba(255,255,255,0.88)'}"/>
          <g transform="translate(36 46)">
            <path d="M4 38 L42 6 L80 38 Z" fill="${isDark ? '#991b1b' : '#dc2626'}"/>
            <rect x="12" y="38" width="60" height="36" rx="4" fill="${isDark ? '#272732' : '#ffffff'}"/>
            <rect class="as-twinkle-dot" x="21" y="47" width="14" height="14" rx="2.5" fill="#fbbf24"/>
            <rect class="as-twinkle-dot" x="49" y="47" width="14" height="14" rx="2.5" fill="#fbbf24" style="animation-delay:-1s;"/>
          </g>
          <g transform="translate(128 22)">
            <polygon points="44,2 47,10 56,10 49,15 51,23 44,18 37,23 39,15 32,10 41,10" fill="#fbbf24"/>
            <path d="M44 22 L16 58 H32 L10 88 H32 L6 112 H82 L56 88 H78 L56 58 H72 Z" fill="${isDark ? 'rgba(16,185,129,0.22)' : 'rgba(16,185,129,0.16)'}" stroke="${isDark ? 'rgba(52,211,153,0.45)' : 'rgba(5,150,105,0.32)'}" stroke-width="1.5"/>
            <circle class="as-twinkle-dot" cx="34" cy="54" r="3" fill="#f97316"/>
            <circle class="as-twinkle-dot" cx="56" cy="52" r="3" fill="#ef4444" style="animation-delay:-0.6s;"/>
            <circle class="as-twinkle-dot" cx="44" cy="96" r="3.2" fill="#fbbf24" style="animation-delay:-1.2s;"/>
          </g>
          <g transform="translate(226 52)">
            <circle cx="32" cy="54" r="20" fill="#ffffff"/>
            <circle cx="32" cy="30" r="13" fill="#ffffff"/>
            <path d="M20 22 H44 L41 12 H23 Z" fill="#dc2626"/>
            <polygon points="32,31 41,33 32,35" fill="#f97316"/>
          </g>
        </svg>
      `
    },

    tet: {
      badge: `Xuân An Khang · ${formatDayMonth(selectedIso)}`,
      title: 'Đón lộc',
      highlight: 'đầu xuân',
      accentColor: isDark ? '#fbbf24' : '#b91c1c',
      quotes: [
        'Cành mai vàng khoe sắc, nhâm nhi chén trà nóng — sẵn sàng rước kèo thơm cả năm hanh thông.',
        'Hoa mai nở rộ, lì xì đầy tay — chúc ekip năm mới bùng nổ show lớn, tài lộc dồi dào!'
      ],
      bg: isDark
        ? 'radial-gradient(circle at 86% 22%, rgba(245, 158, 11, 0.28), transparent 48%), linear-gradient(145deg, #2b0f12 0%, #1c0b0e 60%, #26160c 100%)'
        : 'radial-gradient(circle at 86% 22%, rgba(250, 204, 21, 0.34), transparent 50%), linear-gradient(145deg, #fef2f2 0%, #fffbeb 62%, #fef3c7 100%)',
      particleType: 'fall',
      particleColor: isDark ? '#fde047' : '#eab308',
      particleShape: 'rounded-full',
      artSvg: `
        <svg viewBox="0 0 560 190" fill="none" class="pointer-events-none select-none absolute inset-0 w-full h-full z-0" preserveAspectRatio="xMaxYMin slice">
          <circle cx="482" cy="74" r="56" fill="#dc2626" opacity="${isDark ? '0.30' : '0.16'}"/>
          <circle cx="482" cy="74" r="42" stroke="#f59e0b" stroke-width="1.2" stroke-dasharray="4 4" opacity="0.55"/>
          <path d="M565 18 Q490 48 440 42 T348 82" stroke="${isDark ? '#78350f' : '#92400e'}" stroke-width="5" stroke-linecap="round"/>
          <path d="M462 43 Q430 74 398 92" stroke="${isDark ? '#78350f' : '#92400e'}" stroke-width="3" stroke-linecap="round"/>
          <path d="M512 32 Q502 68 486 96" stroke="${isDark ? '#78350f' : '#92400e'}" stroke-width="2.6" stroke-linecap="round"/>
          <g transform="translate(442 40)">
            <circle cx="0" cy="-7" r="5.5" fill="#facc15"/><circle cx="7" cy="-2" r="5.5" fill="#facc15"/>
            <circle cx="4" cy="6" r="5.5" fill="#facc15"/><circle cx="-4" cy="6" r="5.5" fill="#facc15"/>
            <circle cx="-7" cy="-2" r="5.5" fill="#facc15"/><circle cx="0" cy="0" r="3" fill="#ea580c"/>
          </g>
          <g transform="translate(384 62) scale(0.85)">
            <circle cx="0" cy="-7" r="5.5" fill="#fde047"/><circle cx="7" cy="-2" r="5.5" fill="#fde047"/>
            <circle cx="4" cy="6" r="5.5" fill="#fde047"/><circle cx="-4" cy="6" r="5.5" fill="#fde047"/>
            <circle cx="-7" cy="-2" r="5.5" fill="#fde047"/><circle cx="0" cy="0" r="3" fill="#dc2626"/>
          </g>
          <g transform="translate(506 42) scale(1.05)">
            <circle cx="0" cy="-7" r="5.5" fill="#facc15"/><circle cx="7" cy="-2" r="5.5" fill="#facc15"/>
            <circle cx="4" cy="6" r="5.5" fill="#facc15"/><circle cx="-4" cy="6" r="5.5" fill="#facc15"/>
            <circle cx="-7" cy="-2" r="5.5" fill="#facc15"/><circle cx="0" cy="0" r="3" fill="#ea580c"/>
          </g>
          <g class="as-season-sway" transform="translate(474 72)">
            <line x1="12" y1="0" x2="12" y2="18" stroke="#fbbf24" stroke-width="1.5"/>
            <rect x="0" y="18" width="24" height="34" rx="4" fill="#dc2626" stroke="#fde047" stroke-width="1.6"/>
            <text x="12" y="39" text-anchor="middle" fill="#fde047" font-size="9.5" font-weight="900">LỘC</text>
            <line x1="12" y1="52" x2="12" y2="70" stroke="#facc15" stroke-width="2"/>
          </g>
        </svg>
      `
    },

    midautumn: {
      badge: `Tết Trung Thu · ${formatDayMonth(selectedIso)}`,
      title: 'Đêm rằm',
      highlight: 'phá cỗ',
      accentColor: isDark ? '#fde047' : '#c2410c',
      quotes: [
        'Trăng rằm soi bóng gốc đa chú Cuội — nghỉ tay cắt miếng bánh nướng, pha ấm trà sen cùng anh em.',
        'Đèn ông sao rực sáng phố phường — trống lân rộn ràng, sạc đầy năng lượng cho mùa show cuối năm!'
      ],
      bg: isDark
        ? 'radial-gradient(circle at 82% 36%, rgba(253, 224, 71, 0.28), transparent 48%), radial-gradient(circle at 22% 88%, rgba(220, 38, 38, 0.22), transparent 48%), linear-gradient(155deg, #0d122c 0%, #1a183e 54%, #2c1824 100%)'
        : 'radial-gradient(circle at 82% 36%, rgba(251, 191, 36, 0.36), transparent 50%), linear-gradient(155deg, #e0e7ff 0%, #fef3c7 58%, #ffedd5 100%)',
      particleType: 'rise',
      particleColor: isDark ? '#fde047' : '#f97316',
      particleShape: 'rounded-full',
      artSvg: `
        <svg viewBox="0 0 560 190" fill="none" class="pointer-events-none select-none absolute inset-0 w-full h-full z-0" preserveAspectRatio="xMaxYMax slice">
          <circle cx="468" cy="74" r="66" fill="#fde047" opacity="${isDark ? '0.16' : '0.32'}"/>
          <circle cx="468" cy="74" r="48" fill="#fef08a" opacity="0.94"/>
          <path class="as-season-wave" d="M388 122 Q428 110 468 120 T552 116" stroke="${isDark ? 'rgba(255,255,255,0.24)' : 'rgba(255,255,255,0.85)'}" stroke-width="7" stroke-linecap="round"/>
          <g class="as-season-sway" transform="translate(344 10)">
            <line x1="26" y1="-10" x2="26" y2="20" stroke="#fbbf24" stroke-width="1.6"/>
            <polygon points="26,20 32,38 51,38 36,49 41,68 26,57 11,68 16,49 1,38 20,38" fill="#dc2626" stroke="#fde047" stroke-width="2" stroke-linejoin="round"/>
            <circle class="as-twinkle-dot" cx="26" cy="46" r="5" fill="#fef08a"/>
          </g>
        </svg>
      `
    },

    halloween: {
      badge: `Halloween · ${formatDayMonth(selectedIso)}`,
      title: 'Đêm hội',
      highlight: 'trăng máu',
      accentColor: isDark ? '#fb923c' : '#c2410c',
      quotes: [
        'Không có show đêm nay — cẩn thận ra đường gặp deadline hóa trang đó nha anh em!',
        'Trick or Treat — bấm CỨU ĐÓI để gọi ngay một kèo thơm không bị hù.'
      ],
      bg: isDark
        ? 'radial-gradient(circle at 82% 30%, rgba(239, 68, 68, 0.34), transparent 46%), linear-gradient(155deg, #160c24 0%, #1c1026 54%, #2b1117 100%)'
        : 'radial-gradient(circle at 82% 30%, rgba(249, 115, 22, 0.34), transparent 48%), linear-gradient(155deg, #f3e8ff 0%, #ffedd5 60%, #fee2e2 100%)',
      particleType: 'rise',
      particleColor: isDark ? '#fb923c' : '#ea580c',
      particleShape: 'rounded-full',
      artSvg: `
        <svg viewBox="0 0 560 190" fill="none" class="pointer-events-none select-none absolute inset-0 w-full h-full z-0" preserveAspectRatio="xMaxYMax slice">
          <circle cx="462" cy="64" r="56" fill="#ea580c" opacity="0.22"/>
          <circle cx="462" cy="64" r="38" fill="#f97316" opacity="0.92"/>
          <g class="as-season-bat" fill="${isDark ? '#0b0612' : '#4c1d95'}">
            <path d="M362 52 Q370 43 378 52 Q386 43 394 52 Q383 55 378 60 Q373 55 362 52 Z"/>
            <path d="M408 32 Q414 26 420 32 Q426 26 432 32 Q424 34 420 38 Q416 34 408 32 Z"/>
          </g>
          <g fill="${isDark ? '#0f091a' : '#581c87'}" opacity="${isDark ? '0.96' : '0.45'}">
            <path d="M350 190 Q440 132 560 156 V190 Z"/>
            <rect x="444" y="96" width="24" height="68"/>
            <polygon points="440,96 456,64 472,96"/>
          </g>
          <rect class="as-twinkle-dot" x="453" y="114" width="6" height="10" rx="3" fill="#fde047"/>
        </svg>
      `
    },

    summer: {
      badge: `Mùa Hè · ${formatDayMonth(selectedIso)}`,
      title: 'Hoàng hôn',
      highlight: 'biển gọi',
      accentColor: isDark ? '#fb923c' : '#ea580c',
      quotes: [
        'Trời xanh nắng vàng — trống lịch thì đi nạp vitamin Sea hoặc săn kèo resort Hồ Tràm, Phú Quốc!',
        'Mùa hè rực nắng — kiểm tra ND filter, sạc đầy pin flycam chờ show biển gọi tên.'
      ],
      bg: isDark
        ? 'radial-gradient(circle at 78% 45%, rgba(249, 115, 22, 0.34), transparent 48%), linear-gradient(155deg, #1e1633 0%, #2c182a 50%, #3b1e16 100%)'
        : 'radial-gradient(circle at 78% 45%, rgba(251, 146, 60, 0.35), transparent 50%), linear-gradient(155deg, #ffedd5 0%, #fef3c7 52%, #e0f2fe 100%)',
      particleType: 'rise',
      particleColor: isDark ? '#fde047' : '#f97316',
      particleShape: 'rounded-full',
      artSvg: `
        <svg viewBox="0 0 560 190" fill="none" class="pointer-events-none select-none absolute inset-0 w-full h-full z-0" preserveAspectRatio="xMaxYMax slice">
          <defs>
            <linearGradient id="asSummerSun" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#fde047"/>
              <stop offset="65%" stop-color="#f97316"/>
              <stop offset="100%" stop-color="#e11d48"/>
            </linearGradient>
          </defs>
          <circle cx="448" cy="108" r="48" fill="url(#asSummerSun)" opacity="0.92"/>
          <path class="as-season-wave" d="M0 156 Q80 144 160 156 T320 156 T480 154 T560 156 V190 H0 Z" fill="#0284c7" opacity="0.34"/>
          <path class="as-season-wave" d="M0 168 Q90 158 180 168 T360 168 T560 166 V190 H0 Z" fill="#38bdf8" opacity="0.28" style="animation-delay:-2.5s"/>
        </svg>
      `
    }
  };

  return presets[theme] || presets.christmas;
}

function buildSeasonParticlesHtml(cfg, opacityScale = 1) {
  const particleCls = cfg.particleType === 'rise' ? 'as-season-ember' : 'as-season-particle';
  const particles = [
    { left: '10%', size: 4.5, dur: '7.4s', delay: '0s', op: 0.68 },
    { left: '24%', size: 5.5, dur: '8.8s', delay: '-2.2s', op: 0.48 },
    { left: '42%', size: 4, dur: '6.6s', delay: '-3.8s', op: 0.72 },
    { left: '62%', size: 5.5, dur: '8.2s', delay: '-1.3s', op: 0.58 },
    { left: '78%', size: 4.5, dur: '7.0s', delay: '-4.6s', op: 0.68 },
    { left: '90%', size: 4, dur: '7.9s', delay: '-2.9s', op: 0.52 }
  ];
  return particles.map(p => `
    <span
      class="${particleCls} ${cfg.particleShape}"
      style="left:${p.left};width:${p.size}px;height:${p.size}px;animation-duration:${p.dur};animation-delay:${p.delay};opacity:${(p.op * opacityScale).toFixed(2)};background-color:${cfg.particleColor};"
    ></span>
  `).join('');
}

function renderEmptyDaySceneHtml({ selectedIso, freeCount, isDark }) {
  const theme = resolveHomeSeasonTheme(selectedIso);
  const daySeed = Number(String(selectedIso || '23').split('-')[2] || 23);

  const rescueBtnHtml = `
    <button
      type="button"
      onclick="appActions.openAddModal('${escapeHtml(selectedIso)}')"
      class="as-sos-rescue-btn h-9 px-4 rounded-[11px] text-[11.5px] font-black uppercase tracking-[0.1em] text-white cursor-pointer border-0 shrink-0 whitespace-nowrap inline-flex items-center justify-center gap-2 self-end sm:self-center"
      style="background: linear-gradient(135deg, #ef4444 0%, #b91c1c 100%);"
    >
      <span class="as-sos-beacon-dot w-2 h-2 rounded-full bg-amber-300 shrink-0"></span>
      <span>CỨU ĐÓI</span>
    </button>
  `;

  const cfg = getSeasonThemePreset(theme, selectedIso, isDark);

  if (!cfg) {
    const cleanQuotes = [
      'Lịch hôm nay đang trống — tranh thủ sạc pin thiết bị, backup dữ liệu hoặc rủ anh em cà phê.',
      'Một ngày nhẹ nhàng không chạy set — giữ nhịp nghỉ ngơi để bứt tốc cho show kế tiếp.'
    ];
    return `
      ${SEASON_KEYFRAMES_STYLE}
      <div class="relative overflow-hidden rounded-[18px] px-4 sm:px-5 py-4 flex flex-col justify-between gap-4 flex-1 min-h-[196px]" style="background-color: var(--bg-subtle); border: 1px solid var(--border-subtle);">
        <div class="space-y-2.5">
          <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider" style="background-color: var(--accent-soft); color: var(--accent);">
            Ngày trống · ${escapeHtml(formatDayMonth(selectedIso))}
          </span>
          <div class="w-full rounded-[14px] px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3" style="background-color: var(--bg-surface); border: 1px solid var(--border-subtle);">
            <div class="space-y-1 min-w-0 flex-1">
              <div class="text-[16px] sm:text-[18px] font-extrabold tracking-tight leading-snug" style="color: var(--text-primary);">
                Lịch trống <span style="color: var(--accent);">thư thái</span>.
              </div>
              <p class="text-[12px] leading-relaxed" style="color: var(--text-secondary);">
                ${escapeHtml(cleanQuotes[daySeed % cleanQuotes.length])}
              </p>
            </div>
            ${rescueBtnHtml}
          </div>
        </div>
        <div class="pt-2.5 border-t text-[11px] font-semibold" style="border-color: var(--border-subtle); color: var(--text-secondary);">
          <span style="color: var(--ok); font-weight: 800;">${freeCount} NS rảnh</span> · Sẵn sàng nhận kèo gấp
        </div>
      </div>
    `;
  }

  const quoteText = cfg.quotes[daySeed % cfg.quotes.length];

  return `
    ${SEASON_KEYFRAMES_STYLE}
    <div class="relative overflow-hidden rounded-[18px] px-4 sm:px-5 py-4 flex flex-col justify-between gap-3.5 flex-1 min-h-[246px] sm:min-h-[218px]" style="background: ${cfg.bg}; border: 1px solid var(--border-subtle);">
      ${buildSeasonParticlesHtml(cfg, 1)}
      ${cfg.artSvg}

      <div class="relative z-10 space-y-2 min-w-0 w-full pt-1">
        <div class="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider" style="background-color: ${isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(255, 255, 255, 0.82)'}; color: ${cfg.accentColor}; backdrop-filter: blur(6px);">
          <span>${escapeHtml(cfg.badge)}</span>
        </div>
        <div class="w-full rounded-[15px] px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md" style="background-color: ${isDark ? 'rgba(18, 18, 24, 0.74)' : 'rgba(255, 255, 255, 0.78)'}; border: 1px solid var(--border-subtle); backdrop-filter: blur(6px);">
          <div class="space-y-1 min-w-0 flex-1">
            <div class="text-[16px] sm:text-[18px] font-extrabold tracking-tight leading-snug" style="color: var(--text-primary);">
              ${escapeHtml(cfg.title)} <span style="color: ${cfg.accentColor};">${escapeHtml(cfg.highlight)}</span>.
            </div>
            <p class="as-quote-drift text-[12px] italic leading-relaxed" style="color: var(--text-secondary);">
              “${escapeHtml(quoteText)}”
            </p>
          </div>
          ${rescueBtnHtml}
        </div>
      </div>

      <div class="relative z-10 flex items-center justify-between gap-3 pt-12 sm:pt-2.5 border-t" style="border-color: var(--border-subtle);">
        <div class="text-[11px] font-semibold truncate" style="color: ${isDark ? 'rgba(255,255,255,0.82)' : 'var(--text-secondary)'};">
          <span style="color: var(--ok); font-weight: 800;">${freeCount} NS rảnh</span> · Sẵn sàng nhận kèo gấp
        </div>
      </div>
    </div>
  `;
}

function renderShowDaySceneHtml({ selectedIso, dayShows, isDark, savedAvatars }) {
  const theme = resolveHomeSeasonTheme(selectedIso);
  const cfg = getSeasonThemePreset(theme, selectedIso, isDark);

  const cardsHtml = dayShows.map(sh => {
    const partner = getVisiblePartnerText(sh);
    const crewIds = Array.isArray(sh.memberIds) ? sh.memberIds : [];
    const ownerObj = getMember(sh.ownerId);
    const ownerProf = state.memberProfiles?.[sh.ownerId] || {};
    const ownerAv = ownerProf.avatarUrl || ownerProf.avatar || savedAvatars[sh.ownerId] || '';
    const crewText = crewIds.length > 0
      ? crewIds.map(mid => getMember(mid).name).join(', ')
      : 'Chưa phân công';

    const cardSurfaceStyle = cfg
      ? `background-color: ${isDark ? 'rgba(18, 18, 24, 0.78)' : 'rgba(255, 255, 255, 0.84)'}; border: 1px solid ${isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(15, 23, 42, 0.08)'}; backdrop-filter: blur(8px); color: var(--text-primary);`
      : `background-color: var(--bg-subtle); color: var(--text-primary);`;

    return `
      <div
        onclick="appActions.openShowDetail('${escapeHtml(sh.id)}')"
        class="rounded-[14px] p-2.5 sm:p-3 cursor-pointer transition hover:opacity-95 flex items-center justify-between gap-2 min-w-0"
        style="${cardSurfaceStyle}"
      >
        <div class="flex items-center gap-2 min-w-0 flex-1">
          <div class="w-8 h-8 rounded-full overflow-hidden flex items-center justify-center text-[10px] font-extrabold shrink-0" style="background-color: ${escapeHtml(ownerObj.bg || '#27272a')}; color: ${getContrastTextColor(ownerObj.bg || '#27272a')};">
            ${ownerAv
              ? `<img src="${escapeHtml(ownerAv)}" alt="${escapeHtml(ownerObj.name)}" class="w-full h-full object-cover block" />`
              : escapeHtml(getMemberInitials(ownerObj))
            }
          </div>
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-1.5 min-w-0">
              <span class="text-[12px] font-extrabold truncate leading-snug" style="color: var(--text-primary);">
                ${escapeHtml(sh.location)}${partner ? ` <span class="font-medium" style="color: var(--text-muted);">· ${escapeHtml(partner)}</span>` : ''}
              </span>
              <span class="px-1.5 py-[1px] rounded-full text-[9px] font-extrabold shrink-0" style="background-color: var(--bg-surface); color: var(--text-secondary);">
                ${escapeHtml(ownerObj.name)}
              </span>
            </div>
            <div class="text-[10.5px] truncate mt-0.5" style="color: var(--text-secondary);">
              Ekip: ${escapeHtml(crewText)}
            </div>
          </div>
        </div>
        <span class="text-[9.5px] font-bold px-1.5 py-0.5 rounded-full shrink-0" style="background-color: var(--bg-surface); color: var(--text-secondary);">
          ${crewIds.length} NS
        </span>
      </div>
    `;
  }).join('');

  if (!cfg) {
    return `
      <div class="grid grid-cols-1 xl:grid-cols-2 2xl:grid-cols-3 gap-2 max-h-[380px] overflow-y-auto no-scrollbar pr-0.5">
        ${cardsHtml}
      </div>
    `;
  }

  return `
    ${SEASON_KEYFRAMES_STYLE}
    <div
      class="relative overflow-hidden rounded-[18px] p-3 sm:p-3.5 flex flex-col justify-between gap-2.5 flex-1 min-h-[246px] sm:min-h-[218px]"
      style="background: ${cfg.bg}; border: 1px solid var(--border-subtle);"
    >
      ${buildSeasonParticlesHtml(cfg, 0.72)}
      <div class="pointer-events-none select-none absolute inset-0 z-0 opacity-80">
        ${cfg.artSvg}
      </div>

      <div class="relative z-10 grid grid-cols-1 xl:grid-cols-2 2xl:grid-cols-3 gap-2 max-h-[360px] overflow-y-auto no-scrollbar pr-0.5">
        ${cardsHtml}
      </div>
    </div>
  `;
}

function computeDayTeamStats(dateIso, officialShows, members) {
  const dayShows = officialShows.filter(sh => getShowActiveDates(sh).includes(dateIso));
  const workingSet = new Set();
  dayShows.forEach(sh => {
    (sh.memberIds || []).forEach(mid => workingSet.add(mid));
  });
  const onSet = members.filter(m => workingSet.has(m.id));
  const free = members.filter(m => !workingSet.has(m.id));
  return { dayShows, onSet, free };
}

function renderCrewAvatarStack(crewIds, savedAvatars) {
  if (!Array.isArray(crewIds) || crewIds.length === 0) return '';
  const visible = crewIds.slice(0, 5);
  const extra = crewIds.length - visible.length;

  const chips = visible.map(mid => {
    const m = getMember(mid) || { id: mid, name: 'AS', bg: '#27272a' };
    const prof = state.memberProfiles?.[mid] || {};
    const src = prof.avatarUrl || prof.avatar || savedAvatars[mid] || '';
    const bg = m.bg || '#27272a';
    return `
      <span
        title="${escapeHtml(m.name)}"
        class="w-6 h-6 rounded-full overflow-hidden inline-flex items-center justify-center text-[9px] font-extrabold shrink-0 ring-2"
        style="background-color: ${escapeHtml(bg)}; color: ${getContrastTextColor(bg)}; --tw-ring-color: var(--bg-surface);"
      >
        ${src
          ? `<img src="${escapeHtml(src)}" alt="${escapeHtml(m.name)}" class="w-full h-full object-cover block" />`
          : escapeHtml(getMemberInitials(m))
        }
      </span>
    `;
  }).join('');

  const extraChip = extra > 0
    ? `<span class="w-6 h-6 rounded-full inline-flex items-center justify-center text-[9px] font-bold shrink-0 ring-2" style="background-color: var(--bg-subtle); color: var(--text-secondary); --tw-ring-color: var(--bg-surface);">+${extra}</span>`
    : '';

  return `<div class="flex items-center -space-x-1.5 shrink-0">${chips}${extraChip}</div>`;
}

function buildMonthCalendarCells(year, month, selectedIso, todayIso, officialShows) {
  const first = new Date(year, month - 1, 1);
  const totalDays = new Date(year, month, 0).getDate();
  const startOffset = (first.getDay() + 6) % 7;
  const cells = [];

  for (let i = 0; i < startOffset; i++) {
    cells.push(`<div class="h-9"></div>`);
  }

  for (let d = 1; d <= totalDays; d++) {
    const iso = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const isSel = iso === selectedIso;
    const isToday = iso === todayIso;
    const hasShow = officialShows.some(sh => getShowActiveDates(sh).includes(iso));
    const hasHold = (state.shows || []).some(
      s => s && s.isHold && !s.isPersonalBusy && !s.isCancelled && getShowActiveDates(s).includes(iso)
    );
    const hasBusy = (state.shows || []).some(
      s => s && s.isPersonalBusy && !s.isCancelled && getShowActiveDates(s).includes(iso)
    );

    const btnStyle = isSel
      ? 'background: var(--accent-grad); color: #ffffff; font-weight: 800;'
      : isToday
        ? 'background: var(--accent-soft); color: var(--accent); font-weight: 800;'
        : hasBusy
          ? 'background: transparent; color: var(--accent); font-weight: 600;'
          : 'background: transparent; color: var(--text-primary);';

    cells.push(`
      <button
        type="button"
        onclick="appActions.setHomeSelectedDate('${iso}')"
        class="relative h-9 w-9 mx-auto rounded-[11px] flex flex-col items-center justify-center text-[12.5px] font-semibold cursor-pointer transition border-0"
        style="${btnStyle}"
      >
        <span class="leading-none">${d}</span>
        ${!isSel && (hasShow || hasHold)
          ? `<span class="flex items-center gap-0.5 absolute bottom-1">
               ${hasShow ? `<span class="w-1 h-1 rounded-full" style="background-color: var(--accent);"></span>` : ''}
               ${hasHold ? `<span class="w-1 h-1 rounded-full" style="background-color: var(--warning);"></span>` : ''}
             </span>`
          : ''
        }
      </button>
    `);
  }

  return cells.join('');
}

export function renderHomeTabHtml() {
  const uid = state.currentUserId;
  const curMem = getMember(uid) || { id: uid, name: 'Thành viên', bg: '#141416', text: '#ffffff' };
  const members = Array.isArray(state.members) ? state.members : [];
  const savedAvatars = readSavedAvatarsMap();
  const todayIso = getTodayISO();
  const todayParts = todayIso.split('-').map(Number);
  const isDark = isDarkModeActive();

  const targetYear = Number(state.selectedYear) || todayParts[0];
  const selectedIso = state.homeSelectedDate || todayIso;

  const selParts = String(selectedIso).split('-').map(Number);
  const calYear = Number(state.homeCalYear) || selParts[0] || todayParts[0];
  const calMonth = Number(state.homeCalMonth) || selParts[1] || todayParts[1];
  const isAwayFromToday = selectedIso !== todayIso || calYear !== todayParts[0] || calMonth !== todayParts[1];

  const prevCalMonth = calMonth === 1 ? 12 : calMonth - 1;
  const prevCalYear = calMonth === 1 ? calYear - 1 : calYear;
  const nextCalMonth = calMonth === 12 ? 1 : calMonth + 1;
  const nextCalYear = calMonth === 12 ? calYear + 1 : calYear;

  const officialShows = (getActiveNonCancelledShows() || []).filter(sh => sh && !sh.isHold && !sh.isPersonalBusy);
  const activeHolds = (state.shows || []).filter(
    s => s && s.isHold && !s.isPersonalBusy && !s.isCancelled && (s.ownerId === uid || (s.memberIds || []).includes(uid))
  );

  const selectedStats = computeDayTeamStats(selectedIso, officialShows, members);
  const todayStats = computeDayTeamStats(todayIso, officialShows, members);

  const holdCrewSet = new Set();
  (state.shows || []).forEach(s => {
    if (!s || !s.isHold || s.isPersonalBusy || s.isCancelled) return;
    if (!getShowActiveDates(s).includes(selectedIso)) return;
    (s.memberIds || []).forEach(mid => holdCrewSet.add(mid));
  });
  const busyCrewList = selectedStats.onSet;
  const busyCrewIds = new Set(busyCrewList.map(m => m.id));
  const holdCrewList = members.filter(m => !busyCrewIds.has(m.id) && holdCrewSet.has(m.id));
  const freeCrewList = members.filter(m => !busyCrewIds.has(m.id) && !holdCrewSet.has(m.id));

  const dowLabels = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const next7Days = Array.from({ length: 7 }, (_, i) => {
    const dt = new Date(`${todayIso}T00:00:00`);
    dt.setDate(dt.getDate() + i);
    const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    const count = officialShows.filter(sh => getShowActiveDates(sh).includes(iso)).length;
    return {
      iso,
      dayNum: dt.getDate(),
      monthNum: dt.getMonth() + 1,
      dowLabel: dowLabels[dt.getDay()],
      count,
      isToday: iso === todayIso,
      isSelected: iso === selectedIso
    };
  });
  const max7Count = Math.max(1, ...next7Days.map(d => d.count));
  const total7Count = next7Days.reduce((s, d) => s + d.count, 0);
  const peak7Day = next7Days.reduce((best, d) => (d.count > best.count ? d : best), next7Days[0]);

  const monthPrefix = `${todayParts[0]}-${String(todayParts[1]).padStart(2, '0')}`;

  const myUpcomingShows = officialShows
    .filter(sh => {
      const end = sh.endDate || sh.startDate || '';
      return end >= todayIso && ((sh.memberIds || []).includes(uid) || sh.ownerId === uid);
    })
    .sort((a, b) => String(a.startDate || '').localeCompare(String(b.startDate || '')));

  const dismissedAlerts = new Set(Array.isArray(state.homeDismissedAlerts) ? state.homeDismissedAlerts : []);
  const alertsExpanded = state.homeAlertsExpanded !== false;
  const urgentAlerts = [];

  const conflictNames = [];
  members.forEach(m => {
    const cnt = officialShows.filter(sh => getShowActiveDates(sh).includes(selectedIso) && (sh.memberIds || []).includes(m.id)).length;
    if (cnt >= 2) conflictNames.push(m.name);
  });
  if (conflictNames.length > 0) {
    urgentAlerts.push({
      id: `conflict_${selectedIso}`,
      tone: 'danger',
      icon: 'fa-triangle-exclamation',
      badge: 'Trùng lịch',
      title: `${conflictNames.slice(0, 2).join(', ')} trùng show ${formatDayMonth(selectedIso)}`,
      sub: `${selectedStats.dayShows.length} show chạy cùng ngày`,
      actionLabel: 'Xem lịch',
      onAction: `appActions.setTab('matrix')`
    });
  }

  const soonHolds = (state.shows || []).filter(s => {
    if (!s || !s.isHold || s.isPersonalBusy || s.isCancelled || !s.startDate) return false;
    const diff = getDaysUntil(todayIso, s.startDate);
    return diff >= 0 && diff <= 3;
  });
  if (soonHolds.length > 0) {
    const h0 = soonHolds[0];
    const diff0 = getDaysUntil(todayIso, h0.startDate);
    urgentAlerts.push({
      id: `hold_soon_${h0.id}`,
      tone: 'warning',
      icon: 'fa-clock',
      badge: 'Giữ lịch sát ngày',
      title: `${cleanHoldTitle(h0.location)} (${formatDayMonth(h0.startDate)}) còn ${diff0} ngày`,
      sub: `${soonHolds.length} lịch giữ chỗ chưa chốt`,
      actionLabel: 'Kiểm tra',
      onAction: `holdBellActions.openBellDrawer()`
    });
  }

  const zeroCtpShows = officialShows.filter(sh => {
    if (!sh || !(sh.memberIds || []).includes(uid)) return false;
    const endIso = sh.endDate || sh.startDate || '';
    if (!endIso || endIso > todayIso || !String(endIso).startsWith(monthPrefix)) return false;
    const it = state.ctpItems?.[sh.id] || { tasks: {}, extras: [] };
    const tSum = Object.values(it.tasks || {}).reduce((s, v) => (v !== null && v !== undefined) ? s + (Number(v) || 0) : s, 0);
    const eSum = (it.extras || []).reduce((s, e) => s + (Number(e?.amount) || 0), 0);
    return (tSum + eSum) === 0;
  });
  if (zeroCtpShows.length > 0) {
    urgentAlerts.push({
      id: `zero_ctp_${monthPrefix}`,
      tone: 'accent',
      icon: 'fa-receipt',
      badge: 'Quên tiền CTP',
      title: `${zeroCtpShows.length} show đã chạy xong đang để 0đ`,
      sub: zeroCtpShows.slice(0, 2).map(s => `${s.location} (${formatDayMonth(s.startDate)})`).join(' · '),
      actionLabel: 'Điền CTP',
      onAction: `appActions.setTab('ctp')`
    });
  }

  const missingRoleShows = officialShows.filter(sh => {
    if (!sh || !sh.startDate) return false;
    const diff = getDaysUntil(todayIso, sh.startDate);
    if (diff < 0 || diff > 3) return false;
    const crew = Array.isArray(sh.memberIds) ? sh.memberIds : [];
    return crew.some(mid => !Array.isArray(sh.roles?.[mid]) || sh.roles[mid].filter(Boolean).length === 0);
  });
  if (missingRoleShows.length > 0) {
    const m0 = missingRoleShows[0];
    const cleanLoc = String(m0.location || '').trim();
    const displayLoc = cleanLoc ? (cleanLoc.charAt(0).toUpperCase() + cleanLoc.slice(1)) : 'Show';
    urgentAlerts.push({
      id: `missing_role_${m0.id}`,
      tone: 'warning',
      icon: 'fa-user-tag',
      badge: 'Thiếu vai trò',
      title: `${displayLoc} (${formatDayMonth(m0.startDate)}) chưa gắn vai trò`,
      sub: `${missingRoleShows.length} show sắp chạy thiếu phân vai`,
      actionLabel: 'Gắn vai trò',
      onAction: `appActions.openEditModal('${escapeHtml(m0.id)}')`
    });
  }

  const visibleAlerts = urgentAlerts.filter(a => !dismissedAlerts.has(a.id));

  const fullMonthBoard = members
    .map(m => {
      const cnt = officialShows.filter(sh => {
        if (!Array.isArray(sh.memberIds) || !sh.memberIds.includes(m.id)) return false;
        return getShowActiveDates(sh).some(d => String(d).startsWith(monthPrefix));
      }).length;
      return { member: m, count: cnt };
    })
    .sort((a, b) => b.count - a.count || String(a.member.name || '').localeCompare(String(b.member.name || ''), 'vi'));
  const mvpBoard = fullMonthBoard.filter(x => x.count > 0).slice(0, 3);
  const podiumBoard = [
    mvpBoard[1] ? { rank: 2, item: mvpBoard[1], cls: 'podium-2', ghost: 'rank-2' } : null,
    mvpBoard[0] ? { rank: 1, item: mvpBoard[0], cls: 'podium-1', ghost: 'rank-1' } : null,
    mvpBoard[2] ? { rank: 3, item: mvpBoard[2], cls: 'podium-3', ghost: 'rank-3' } : null
  ].filter(Boolean);
  const myRankIdx = fullMonthBoard.findIndex(x => x.member.id === uid);
  const myRank = myRankIdx >= 0 ? myRankIdx + 1 : members.length;
  const myMonthCount = myRankIdx >= 0 ? fullMonthBoard[myRankIdx].count : 0;
  const thirdCount = fullMonthBoard[2]?.count || 1;
  const gapToTop3 = Math.max(0, thirdCount - myMonthCount);
  const pctToTop3 = Math.min(100, Math.round((myMonthCount / Math.max(1, thirdCount)) * 100));

  const pendingPost = officialShows
    .filter(sh => {
      if (!sh) return false;
      const involved = (sh.memberIds || []).includes(uid) || sh.ownerId === uid;
      if (!involved) return false;
      const endIso = sh.endDate || sh.startDate || '';
      return endIso <= todayIso;
    })
    .sort((a, b) => {
      const aDone = a.postStatus === 'done' ? 1 : 0;
      const bDone = b.postStatus === 'done' ? 1 : 0;
      if (aDone !== bDone) return aDone - bDone;
      return String(b.endDate || b.startDate || '').localeCompare(String(a.endDate || a.startDate || ''));
    })
    .slice(0, 5)
    .map(sh => {
      const isDone = sh.postStatus === 'done';
      return {
        show: sh,
        isDone,
        badgeLabel: isDone ? 'Đã xong' : 'Chờ xử lý'
      };
    });
  const pendingPostCount = pendingPost.filter(x => !x.isDone).length;

  const curProf = state.memberProfiles?.[uid] || {};
  const myAvatarSrc = curProf.avatarUrl || curProf.avatar || savedAvatars[uid] || '';
  const logoSrc =
    state.customLogoDataUrl ||
    state.customLogoUrl ||
    state.studioLogoUrl ||
    (() => {
      try {
        return localStorage.getItem('as_custom_logo_2026') || '';
      } catch {
        return '';
      }
    })() ||
    './assets/logo.png';
  const fallbackLogoSvg =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%23141416'/%3E%3Ctext x='32' y='40' text-anchor='middle' font-family='Arial,sans-serif' font-weight='900' font-size='22' fill='%23fb923c'%3EA%C3%97S%3C/text%3E%3C/svg%3E";

  const okColor = isDark ? '#34d399' : '#059669';
  const okSoft = isDark ? 'rgba(52, 211, 153, 0.12)' : 'rgba(16, 185, 129, 0.11)';

  const heroBlockHtml = renderHero7ModesHtml({
    todayIso,
    targetYear,
    uid,
    curMem,
    members,
    savedAvatars,
    officialShows,
    myUpcomingShows,
    freeCrewCount: todayStats.free.length
  });

  // Đồng bộ player nhúng ngoài #app nếu đang bật nhạc
  syncGlobalVinylPlayerDom();

  // Đọc trạng thái Push hiện tại trên máy này để hiển thị chấm trạng thái trên Avatar
  const pushUiState = (() => {
    try {
      const supported = typeof window !== 'undefined' && 'Notification' in window;
      const perm = supported ? Notification.permission : 'unsupported';
      const muted = localStorage.getItem('as_push_muted_2026') === '1';
      const enabledFlag = localStorage.getItem('as_push_enabled_2026') === '1';
      const isActive = perm === 'granted' && !muted && enabledFlag;
      return { supported, perm, muted, isActive };
    } catch {
      return { supported: false, perm: 'unsupported', muted: false, isActive: false };
    }
  })();

  const myDisplayName = (state.officialLegalNames?.[uid] || curProf.fullName || curMem.name || 'Thành viên').toUpperCase();
  const myJobTitle = String(curProf.title || 'Media Crew').trim() || 'Media Crew';
  const avatarMenuOpen = Boolean(state.avatarMenuOpen);

  return `
    <main
      onclick="if(state.avatarMenuOpen){appActions.closeAvatarMenu();}"
      onscroll="window.asHandleLandscapeScroll && window.asHandleLandscapeScroll(this)"
      style="font-family: var(--app-font); background-color: var(--bg-canvas); color: var(--text-primary); -webkit-overflow-scrolling: touch;"
      class="as-home-main flex-1 min-h-0 overflow-y-auto custom-scroll px-3 sm:px-5 lg:px-7 tabular-nums"
    >
      <div class="w-full max-w-none space-y-4">

        <!-- Header đồng bộ kích thước & vị trí với header.ui.js -->
        <div class="flex items-center justify-between gap-2 py-1">
          <div class="flex items-center gap-2.5 min-w-0">
            <div
              onclick="appActions.tapLogoSecret()"
              class="w-8 h-8 rounded-[10px] overflow-hidden shrink-0 cursor-pointer flex items-center justify-center text-white font-extrabold text-[10px]"
              style="background-color: var(--hero-bg);"
            >
              <img
                data-brand-logo="true"
                src="${escapeHtml(logoSrc)}"
                onerror="this.onerror=null;this.src='${fallbackLogoSvg}'"
                alt="Action x Say"
                class="w-full h-full object-cover block"
              />
            </div>
            <div class="min-w-0 leading-tight">
              <div class="text-[13px] font-extrabold tracking-tight truncate">ACTION x SAY</div>
              <div class="text-[10px] font-semibold flex items-center gap-1.5">
                <span style="color: var(--text-secondary);">${targetYear}</span>
                <span class="inline-flex items-center gap-1" style="color: ${state.cloudSynced ? 'var(--ok)' : 'var(--warning)'};">
                  <span class="w-1.5 h-1.5 rounded-full shrink-0" style="background-color: ${state.cloudSynced ? 'var(--ok)' : 'var(--warning)'};"></span>
                  <span>${state.cloudSynced ? 'Cloud' : 'Local'}</span>
                </span>
              </div>
            </div>
          </div>

          <div class="flex items-center gap-1.5 shrink-0">
            ${state.isAdminMode ? `
              <button
                type="button"
                onclick="appActions.enterBackendPortal()"
                style="background: var(--accent-grad);"
                class="h-7 px-2.5 rounded-full border-0 text-white text-[10px] font-extrabold uppercase tracking-wide inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <i class="fa-solid fa-shield-halved text-[10px]"></i>
                <span>ADMIN</span>
              </button>
            ` : ''}
            <button
              type="button"
              onclick="appActions.toggleThemeMode()"
              class="as-humind-card w-8 h-8 rounded-full border-0 text-xs inline-flex items-center justify-center cursor-pointer"
              style="color: var(--text-primary);"
              title="Đổi giao diện Sáng / Tối"
            >
              <i class="fa-regular ${isDark ? 'fa-sun text-amber-300' : 'fa-moon'}"></i>
            </button>
            <button
              type="button"
              onclick="holdBellActions.openBellDrawer()"
              class="as-humind-card relative w-8 h-8 rounded-full border-0 text-xs inline-flex items-center justify-center cursor-pointer"
              style="color: var(--text-primary);"
              title="Lịch giữ chỗ"
            >
              <i class="fa-regular fa-bell"></i>
              ${activeHolds.length > 0 ? `<span style="background: var(--accent-grad);" class="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full text-white text-[9px] font-bold flex items-center justify-center">${activeHolds.length}</span>` : ''}
            </button>

            <!-- AVATAR GÓC PHẢI & MENU XỔ XUỐNG LIỀN MẠCH 1 KHỐI -->
            <div class="relative w-8 h-8 shrink-0">
              <button
                type="button"
                onclick="event.stopPropagation(); appActions.toggleAvatarMenu();"
                title="Hồ sơ & Cài đặt"
                class="relative w-8 h-8 rounded-full shrink-0 cursor-pointer border-0 p-0 font-bold text-[10px] inline-flex items-center justify-center transition active:scale-95"
                style="background-color: ${escapeHtml(curMem.bg || '#141416')}; color: ${getContrastTextColor(curMem.bg || '#141416')};"
              >
                <span class="w-full h-full rounded-full overflow-hidden inline-flex items-center justify-center">
                  ${myAvatarSrc
                    ? `<img src="${escapeHtml(myAvatarSrc)}" alt="${escapeHtml(curMem.name)}" class="w-full h-full object-cover block" />`
                    : escapeHtml(getMemberInitials(curMem))
                  }
                </span>
                <span
                  class="w-2.5 h-2.5 rounded-full absolute -bottom-0.5 -right-0.5 border-2"
                  style="background-color: ${pushUiState.isActive ? 'var(--ok)' : 'var(--text-muted)'}; border-color: var(--bg-canvas);"
                ></span>
              </button>

              ${avatarMenuOpen ? `
                <div
                  onclick="event.stopPropagation()"
                  class="as-sheet-slide-up absolute -right-1.5 -top-1.5 z-40 w-[236px] rounded-[20px] p-1.5 shadow-2xl border space-y-1"
                  style="background-color: var(--bg-elevated); border-color: var(--border-default);"
                >
                  <!-- Hàng đầu ôm trọn Avatar góc phải + Tên & Chức danh bên trái -->
                  <div class="flex items-center justify-between gap-2 pl-2.5 pr-0.5 pt-0.5 pb-2 border-b" style="border-color: var(--border-subtle);">
                    <div class="min-w-0 flex-1">
                      <div class="text-[12px] font-extrabold truncate" style="color: var(--text-primary);">${escapeHtml(myDisplayName)}</div>
                      <div class="text-[10.5px] font-semibold mt-0.5 truncate" style="color: var(--accent);">${escapeHtml(myJobTitle)}</div>
                    </div>
                    <button
                      type="button"
                      onclick="appActions.closeAvatarMenu()"
                      title="Đóng menu"
                      class="relative w-8 h-8 rounded-full shrink-0 cursor-pointer border-0 p-0 font-bold text-[10px] inline-flex items-center justify-center"
                      style="background-color: ${escapeHtml(curMem.bg || '#141416')}; color: ${getContrastTextColor(curMem.bg || '#141416')}; box-shadow: 0 0 0 2px var(--accent);"
                    >
                      <span class="w-full h-full rounded-full overflow-hidden inline-flex items-center justify-center">
                        ${myAvatarSrc
                          ? `<img src="${escapeHtml(myAvatarSrc)}" alt="${escapeHtml(curMem.name)}" class="w-full h-full object-cover block" />`
                          : escapeHtml(getMemberInitials(curMem))
                        }
                      </span>
                      <span
                        class="w-2.5 h-2.5 rounded-full absolute -bottom-0.5 -right-0.5 border-2"
                        style="background-color: ${pushUiState.isActive ? 'var(--ok)' : 'var(--text-muted)'}; border-color: var(--bg-elevated);"
                      ></span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onclick="appActions.closeAvatarMenu(); appActions.openCrewPassModal();"
                    class="w-full px-2.5 py-2 rounded-[12px] border-0 bg-transparent text-left flex items-center gap-2.5 cursor-pointer transition hover:opacity-80"
                    style="color: var(--text-primary);"
                  >
                    <span class="w-7 h-7 rounded-[9px] inline-flex items-center justify-center text-[11px] shrink-0" style="background-color: var(--accent-soft); color: var(--accent);">
                      <i class="fa-solid fa-id-card"></i>
                    </span>
                    <div class="min-w-0">
                      <div class="text-[12px] font-extrabold leading-tight">Hồ sơ</div>
                      <div class="text-[9.5px]" style="color: var(--text-muted);">Thẻ VIP Pass &amp; VietQR</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onclick="appActions.openAccountSettingsModal('menu')"
                    class="w-full px-2.5 py-2 rounded-[12px] border-0 bg-transparent text-left flex items-center gap-2.5 cursor-pointer transition hover:opacity-80"
                    style="color: var(--text-primary);"
                  >
                    <span class="w-7 h-7 rounded-[9px] inline-flex items-center justify-center text-[11px] shrink-0" style="background-color: var(--bg-subtle); color: var(--text-primary);">
                      <i class="fa-solid fa-gear"></i>
                    </span>
                    <div class="min-w-0 flex-1">
                      <div class="text-[12px] font-extrabold leading-tight">Cài đặt</div>
                      <div class="text-[9.5px]" style="color: var(--text-muted);">Thông báo &amp; Sửa hồ sơ</div>
                    </div>
                  </button>
                </div>
              ` : ''}
            </div>
          </div>
        </div>

        <!-- HÀNG 1: HERO 7 CHẾ ĐỘ (7 cột) + MẬT ĐỘ SHOW 7 NGÀY TỚI (5 cột) -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div class="lg:col-span-7">
            ${heroBlockHtml}
          </div>

          <div class="lg:col-span-5">
            <section class="as-humind-card rounded-[22px] p-4 sm:p-5 h-full flex flex-col justify-between gap-3">
              <div class="flex items-start justify-between gap-2">
                <div>
                  <div class="text-[13.5px] font-extrabold">Mật độ show 7 ngày tới</div>
                  <div class="text-[11px] mt-0.5" style="color: var(--text-muted);">Chạm cột ngày để xem lịch &amp; ekip</div>
                </div>
                <span class="px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold shrink-0" style="background-color: var(--accent-soft); color: var(--accent);">
                  ${total7Count} show
                </span>
              </div>

              <div class="grid grid-cols-7 gap-1 items-end py-1">
                ${next7Days.map(d => {
                  const barH = d.count === 0 ? 6 : Math.max(20, Math.round((d.count / max7Count) * 76));
                  return `
                    <button
                      type="button"
                      onclick="appActions.setHomeSelectedDate('${escapeHtml(d.iso)}')"
                      class="flex flex-col items-center gap-1.5 py-1.5 px-1 rounded-[12px] border-0 cursor-pointer transition"
                      style="background-color: ${d.isSelected ? 'var(--accent-soft)' : 'transparent'};"
                    >
                      <span class="text-[10.5px] font-extrabold" style="color: ${d.count > 0 ? 'var(--accent)' : 'var(--text-muted)'};">${d.count}</span>
                      <div class="w-full h-[80px] flex items-end justify-center">
                        <span
                          class="w-3.5 sm:w-4 rounded-full transition-all"
                          style="height: ${barH}px; background: ${d.count > 0 ? 'var(--accent-grad)' : 'var(--bg-subtle)'};"
                        ></span>
                      </div>
                      <div class="leading-tight text-center">
                        <div class="text-[10.5px] font-extrabold" style="color: ${d.isSelected ? 'var(--accent)' : 'var(--text-primary)'};">${d.dayNum}</div>
                        <div class="text-[9px] font-semibold" style="color: var(--text-muted);">${d.isToday ? 'Nay' : d.dowLabel}</div>
                      </div>
                    </button>
                  `;
                }).join('')}
              </div>

              <div class="rounded-[12px] px-3 py-2 flex items-center justify-between gap-2 text-[11px]" style="background-color: var(--bg-subtle);">
                <span style="color: var(--text-secondary);">Cao điểm tuần tới</span>
                <span class="font-extrabold" style="color: var(--text-primary);">
                  ${peak7Day && peak7Day.count > 0 ? `${peak7Day.dowLabel} ${peak7Day.dayNum}/${peak7Day.monthNum} · ${peak7Day.count} show` : 'Tuần tới đang trống'}
                </span>
              </div>
            </section>
          </div>
        </div>

        ${visibleAlerts.length > 0 ? `
          <section class="as-humind-card rounded-[20px] overflow-hidden">
            <div class="px-4 py-2.5 flex items-center justify-between gap-2" style="${alertsExpanded ? 'border-bottom: 1px solid var(--border-subtle);' : ''}">
              <button
                type="button"
                onclick="appActions.toggleHomeAlertsExpanded()"
                class="flex items-center gap-2 min-w-0 bg-transparent border-0 p-0 cursor-pointer text-left"
              >
                <span class="w-2 h-2 rounded-full shrink-0" style="background-color: var(--danger);"></span>
                <span class="text-[12.5px] font-extrabold tracking-tight truncate" style="color: var(--text-primary);">Cần xử lý ngay</span>
                <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0" style="background-color: var(--danger-soft); color: var(--danger);">
                  ${visibleAlerts.length} việc
                </span>
                ${!alertsExpanded ? `
                  <span class="hidden sm:inline text-[11px] font-medium truncate ml-1" style="color: var(--text-muted);">
                    — ${escapeHtml(visibleAlerts[0].title)}${visibleAlerts.length > 1 ? ` và ${visibleAlerts.length - 1} việc khác` : ''}
                  </span>
                ` : ''}
              </button>

              <button
                type="button"
                onclick="appActions.toggleHomeAlertsExpanded()"
                class="h-7 px-2.5 rounded-full text-[10.5px] font-bold border-0 cursor-pointer shrink-0 inline-flex items-center gap-1"
                style="background-color: var(--bg-subtle); color: var(--text-secondary);"
              >
                <span>${alertsExpanded ? 'Thu gọn' : 'Mở xem'}</span>
                <i class="fa-solid ${alertsExpanded ? 'fa-chevron-up' : 'fa-chevron-down'} text-[9px]"></i>
              </button>
            </div>

            ${alertsExpanded ? `
              <div class="p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2">
                ${visibleAlerts.map(item => {
                  const colorVar = item.tone === 'danger' ? 'var(--danger)' : item.tone === 'warning' ? 'var(--warning)' : 'var(--accent)';
                  const softVar = item.tone === 'danger' ? 'var(--danger-soft)' : item.tone === 'warning' ? 'var(--warning-soft)' : 'var(--accent-soft)';
                  return `
                    <div class="rounded-[14px] p-2.5 flex items-center justify-between gap-2.5 min-w-0" style="background-color: var(--bg-subtle);">
                      <div onclick="${item.onAction}" class="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer">
                        <span class="w-9 h-9 rounded-[11px] inline-flex items-center justify-center text-[13px] shrink-0" style="background-color: ${softVar}; color: ${colorVar};">
                          <i class="fa-solid ${escapeHtml(item.icon)}"></i>
                        </span>
                        <div class="min-w-0 flex-1">
                          <div class="text-[12px] font-extrabold truncate leading-snug" style="color: var(--text-primary);">${escapeHtml(item.title)}</div>
                          <div class="flex items-center gap-1.5 text-[10.5px] mt-0.5 min-w-0">
                            <span class="font-bold shrink-0" style="color: ${colorVar};">${escapeHtml(item.badge)}</span>
                            <span style="color: var(--text-muted);">·</span>
                            <span class="truncate" style="color: var(--text-secondary);">${escapeHtml(item.sub)}</span>
                          </div>
                        </div>
                      </div>

                      <div class="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onclick="${item.onAction}"
                          class="h-7 px-2.5 rounded-[9px] border-0 text-[10.5px] font-extrabold cursor-pointer whitespace-nowrap"
                          style="background-color: var(--bg-surface); color: ${colorVar};"
                        >${escapeHtml(item.actionLabel)}</button>
                        <button
                          type="button"
                          onclick="appActions.dismissHomeAlert('${escapeHtml(item.id)}')"
                          title="Ẩn nhắc nhở này"
                          aria-label="Ẩn nhắc nhở này"
                          class="w-7 h-7 rounded-[9px] border-0 text-[11px] font-bold cursor-pointer inline-flex items-center justify-center shrink-0"
                          style="background-color: var(--bg-surface); color: var(--text-muted);"
                        ><i class="fa-solid fa-check"></i></button>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            ` : ''}
          </section>
        ` : ''}

        <!-- HÀNG 2: KHỐI LỊCH & ĐIỀU PHỐI + BỤC BẢNG VÀNG -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <section id="as-home-dispatch-card" class="lg:col-span-8 xl:col-span-9 as-humind-card rounded-[22px] overflow-hidden flex flex-col">
            <!-- Sửa cắt chữ Tháng 12, 20... & nút Hôm nay vỡ 2 dòng trên mobile -->
            <div class="px-3.5 sm:px-4 py-2.5 flex items-center justify-between gap-2 text-white" style="background-color: var(--hero-bg);">
              <div class="flex items-center gap-1.5 sm:gap-2 min-w-0">
                <button type="button" onclick="appActions.setHomeCalendarMonth(${prevCalYear}, ${prevCalMonth})" class="w-7 h-7 rounded-full border-0 cursor-pointer text-white/80 hover:text-white flex items-center justify-center shrink-0" style="background-color: rgba(255,255,255,0.08);">‹</button>
                <span class="text-[13px] font-extrabold whitespace-nowrap">
                  <span class="sm:hidden">T${calMonth}/${calYear}</span>
                  <span class="hidden sm:inline">Tháng ${calMonth}, ${calYear}</span>
                </span>
                <button type="button" onclick="appActions.setHomeCalendarMonth(${nextCalYear}, ${nextCalMonth})" class="w-7 h-7 rounded-full border-0 cursor-pointer text-white/80 hover:text-white flex items-center justify-center shrink-0" style="background-color: rgba(255,255,255,0.08);">›</button>
                ${isAwayFromToday ? `
                  <button type="button" onclick="appActions.goHomeToday()" class="h-6 px-2.5 rounded-full text-[10px] font-bold border-0 cursor-pointer whitespace-nowrap shrink-0" style="background-color: rgba(251,146,60,0.2); color: #fb923c;">Hôm nay</button>
                ` : ''}
              </div>
              <div class="flex items-center gap-2 shrink-0">
                <span class="hidden sm:inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap" style="background-color: rgba(255,255,255,0.1); color: #e4e4e7;">
                  ${escapeHtml(formatDayMonth(selectedIso))} · ${selectedStats.dayShows.length} show
                </span>
                <button type="button" onclick="appActions.openAddModal('${escapeHtml(selectedIso)}')" class="h-7 px-3 rounded-full text-[11px] font-extrabold text-white border-0 cursor-pointer whitespace-nowrap shrink-0" style="background: var(--accent-grad);">
                  + Nổ show
                </button>
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-[380px_minmax(0,1fr)] items-stretch flex-1" style="background-color: var(--bg-surface); color: var(--text-primary);">
              <div class="p-3 md:border-r" style="border-color: var(--border-subtle);">
                <div class="rounded-[18px] overflow-hidden h-full flex flex-col justify-between" style="background-color: var(--bg-subtle);">
                  <div style="background-color: var(--bg-surface);" class="pb-2">
                    <div class="px-3 pt-3 pb-1 grid grid-cols-7 text-center text-[10.5px] font-bold" style="color: var(--text-muted);">
                      <span>T2</span><span>T3</span><span>T4</span><span>T5</span><span>T6</span><span>T7</span><span>CN</span>
                    </div>
                    <div class="px-3 pb-2 grid grid-cols-7 gap-y-0.5 text-center">
                      ${buildMonthCalendarCells(calYear, calMonth, selectedIso, todayIso, officialShows)}
                    </div>
                  </div>

                  <div class="flex-1 px-3.5 py-3 space-y-2.5">
                    <div class="flex items-center justify-between gap-2">
                      <div class="flex items-center gap-2 text-[10px] whitespace-nowrap">
                        <span class="inline-flex items-center gap-1 font-extrabold" style="color: ${okColor};">
                          <span class="w-1.5 h-1.5 rounded-full" style="background-color: ${okColor};"></span>
                          ${freeCrewList.length} Rảnh
                        </span>
                        <span class="inline-flex items-center gap-1 font-extrabold" style="color: var(--warning);">
                          <span class="w-1.5 h-1.5 rounded-full" style="background-color: var(--warning);"></span>
                          ${holdCrewList.length} Giữ
                        </span>
                        <span class="inline-flex items-center gap-1 font-extrabold" style="color: #ea580c;">
                          <span class="w-1.5 h-1.5 rounded-full" style="background-color: #ea580c;"></span>
                          ${busyCrewList.length} Đi show
                        </span>
                      </div>
                      <button
                        type="button"
                        onclick="appActions.setCheckDate('checkStart', '${escapeHtml(selectedIso)}'); appActions.setCheckDate('checkEnd', '${escapeHtml(selectedIso)}'); appActions.setTab('free_finder');"
                        class="px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer border-0 shrink-0 whitespace-nowrap"
                        style="background-color: var(--bg-surface); color: var(--accent);"
                      >Check nhiều ngày →</button>
                    </div>

                    <div class="flex flex-wrap gap-1.5">
                      ${freeCrewList.map(m => `
                        <span class="inline-flex items-center gap-1 px-2 py-1 rounded-[8px] text-[10.5px] font-bold" style="background-color: ${okSoft}; color: ${okColor};">
                          <span class="w-1.5 h-1.5 rounded-full shrink-0" style="background-color: ${okColor};"></span>
                          <span>${escapeHtml(m.name)}</span>
                        </span>
                      `).join('')}
                      ${holdCrewList.map(m => `
                        <span class="inline-flex items-center gap-1 px-2 py-1 rounded-[8px] text-[10.5px] font-bold" style="background-color: var(--warning-soft); color: var(--warning);">
                          <span class="w-1.5 h-1.5 rounded-full shrink-0" style="background-color: var(--warning);"></span>
                          <span>${escapeHtml(m.name)}</span>
                        </span>
                      `).join('')}
                      ${busyCrewList.map(m => `
                        <span class="inline-flex items-center gap-1 px-2 py-1 rounded-[8px] text-[10.5px] font-semibold" style="background-color: var(--bg-surface); color: var(--text-secondary);">
                          <span class="w-1.5 h-1.5 rounded-full shrink-0" style="background-color: #ea580c;"></span>
                          <span>${escapeHtml(m.name)}</span>
                        </span>
                      `).join('')}
                    </div>
                  </div>
                </div>
              </div>

              <!-- Cột phải: Show ngày được chọn -->
              <div class="p-4 flex flex-col justify-between gap-4 border-t md:border-t-0 min-w-0" style="border-color: var(--border-subtle);">
                <div class="space-y-3 flex-1 flex flex-col">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-[11px] font-extrabold uppercase tracking-wider" style="color: var(--text-muted);">
                      Show ngày ${escapeHtml(formatDayMonth(selectedIso))}
                    </span>
                    <span class="px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold" style="background-color: rgba(234, 88, 12, 0.12); color: #ea580c;">
                      ${selectedStats.dayShows.length} show
                    </span>
                  </div>

                  ${selectedStats.dayShows.length === 0 ? renderEmptyDaySceneHtml({
                    selectedIso,
                    freeCount: freeCrewList.length,
                    isDark
                  }) : renderShowDaySceneHtml({
                    selectedIso,
                    dayShows: selectedStats.dayShows,
                    isDark,
                    savedAvatars
                  })}
                </div>
              </div>
            </div>
          </section>

          <section class="lg:col-span-4 xl:col-span-3 as-humind-card as-podium-stage rounded-[22px] p-4 flex flex-col justify-between min-h-[320px]">
            <div class="flex items-center justify-between text-[12.5px] gap-1">
              <span class="font-extrabold truncate">Bảng Vàng · T${todayParts[1]}</span>
              <button
                type="button"
                onclick="appActions.openLeaderboardModal()"
                class="text-[11px] font-bold bg-transparent border-0 p-0 cursor-pointer"
                style="color: var(--accent);"
              >Xem BXH →</button>
            </div>

            ${podiumBoard.length === 0 ? `
              <div class="my-auto py-8 text-center text-[11.5px]" style="color: var(--text-muted);">Chưa có dữ liệu thi đua tháng này.</div>
            ` : `
              <div class="grid grid-cols-3 items-end gap-2 pt-5 min-w-0">
                ${podiumBoard.map(p => {
                  const m = p.item.member;
                  const prof = state.memberProfiles?.[m.id] || {};
                  const av = prof.avatarUrl || prof.avatar || savedAvatars[m.id] || '';
                  const bg = m.bg || '#27272a';
                  const pedStyle = p.rank === 1
                    ? 'height:104px;border-top-left-radius:14px;border-top-right-radius:14px;background:linear-gradient(180deg,rgba(249,115,22,0.25) 0%,rgba(249,115,22,0.03) 100%);border-top:1.5px solid rgba(251,146,60,0.7);'
                    : p.rank === 2
                      ? 'height:74px;border-top-left-radius:14px;border-top-right-radius:14px;background:linear-gradient(180deg,rgba(148,163,184,0.18) 0%,rgba(148,163,184,0.02) 100%);border-top:1px solid rgba(148,163,184,0.5);'
                      : 'height:56px;border-top-left-radius:14px;border-top-right-radius:14px;background:linear-gradient(180deg,rgba(217,119,6,0.18) 0%,rgba(217,119,6,0.02) 100%);border-top:1px solid rgba(217,119,6,0.45);';
                  const ghostSize = p.rank === 1 ? '82px' : p.rank === 2 ? '60px' : '48px';
                  const ghostColor = p.rank === 1 ? 'var(--accent)' : p.rank === 2 ? 'var(--text-primary)' : 'var(--warning)';
                  const ghostOp = p.rank === 1 ? '0.24' : p.rank === 2 ? '0.14' : '0.22';
                  return `
                    <div class="flex flex-col items-center min-w-0">
                      <div class="relative mb-2 flex flex-col items-center">
                        ${p.rank === 1 ? `<i class="fa-solid fa-crown as-crown-float text-[14px] mb-1" style="color: var(--accent);"></i>` : `<div class="h-[18px]"></div>`}
                        <span
                          class="w-10 h-10 rounded-full overflow-hidden inline-flex items-center justify-center text-[10.5px] font-extrabold shrink-0"
                          style="background-color: ${escapeHtml(bg)}; color: ${getContrastTextColor(bg)}; box-shadow: 0 6px 16px -6px rgba(0,0,0,0.45);"
                        >
                          ${av ? `<img src="${escapeHtml(av)}" alt="${escapeHtml(m.name)}" class="w-full h-full object-cover block" />` : escapeHtml(getMemberInitials(m))}
                        </span>
                        <div class="text-[11px] font-extrabold mt-1.5 truncate max-w-full">${escapeHtml(m.name)}</div>
                        <div class="text-[10px] font-semibold" style="color: var(--text-muted);">${p.item.count} show</div>
                      </div>
                      <div class="as-podium-pedestal ${p.cls} w-full flex items-end justify-center pb-1.5 overflow-hidden" style="${pedStyle}">
                        <span class="as-rank-ghost ${p.ghost} font-black select-none pointer-events-none" style="font-size:${ghostSize};color:${ghostColor};opacity:${ghostOp};letter-spacing:-0.08em;line-height:0.78;">${p.rank}</span>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            `}

            <div class="rounded-[14px] p-3 mt-3 space-y-1.5" style="background-color: ${myRank === 1 && myMonthCount > 0 ? 'var(--accent-soft)' : 'var(--bg-subtle)'};">
              <div class="flex items-center justify-between gap-2 text-[11px]">
                <span class="font-extrabold inline-flex items-center gap-1.5 truncate">
                  ${myRank === 1 && myMonthCount > 0 ? `<i class="fa-solid fa-crown text-[10px]" style="color: var(--accent);"></i><span>Bạn đang giữ #1 T${todayParts[1]}</span>` : `<span>Bạn #${myRank} · ${myMonthCount} show</span>`}
                </span>
                <span class="text-[10px] font-bold shrink-0" style="color: var(--accent);">
                  ${myRank <= 3 && myMonthCount > 0 ? 'Trong bục' : `Còn ${gapToTop3} show vào bục`}
                </span>
              </div>
              ${!(myRank <= 3 && myMonthCount > 0) ? `
                <div class="h-1.5 rounded-full overflow-hidden" style="background-color: var(--bg-surface);">
                  <div class="h-full rounded-full" style="width: ${pctToTop3}%; background: var(--accent-grad);"></div>
                </div>
              ` : ''}
            </div>
          </section>
        </div>

        <!-- HÀNG 3: HẬU KỲ CẦN XỬ LÝ -->
        <section class="as-humind-card rounded-[22px] p-3.5 sm:p-4 space-y-2.5" style="background-color: var(--bg-surface);">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2 min-w-0">
              <span class="w-7 h-7 rounded-[9px] inline-flex items-center justify-center text-white shrink-0" style="background: var(--accent-grad);">
                <i class="fa-solid fa-clapperboard text-[11px]"></i>
              </span>
              <div class="min-w-0 flex items-center gap-2 flex-wrap">
                <h2 class="text-[13.5px] sm:text-[14px] font-extrabold leading-tight truncate">Hậu kỳ cần xử lý</h2>
                <span class="px-2 py-0.5 rounded-full text-[9.5px] font-extrabold shrink-0" style="background-color: ${pendingPostCount > 0 ? 'var(--warning-soft)' : 'rgba(16, 185, 129, 0.14)'}; color: ${pendingPostCount > 0 ? 'var(--warning)' : '#059669'};">
                  ${pendingPostCount} chờ xử lý
                </span>
              </div>
            </div>
            <button
              type="button"
              onclick="appActions.setTab('shows')"
              class="h-7 px-3 rounded-full border-0 cursor-pointer text-[10.5px] font-extrabold shrink-0 whitespace-nowrap"
              style="background-color: var(--bg-subtle); color: var(--accent);"
            >Xem tất cả →</button>
          </div>

          ${pendingPost.length === 0
            ? `<div class="rounded-[12px] p-3 text-center text-[11.5px]" style="background-color: var(--bg-subtle); color: var(--text-muted);">Chưa có show nào kết thúc.</div>`
            : `
              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                ${pendingPost.map(({ show: sh, isDone, badgeLabel }, idx) => {
                  const partner = getVisiblePartnerText(sh);
                  const isEditing = !isDone && sh.postStatus === 'editing';
                  const isUrgent = !isDone && (isEditing || idx === 0);
                  const cardBg = isDone
                    ? 'linear-gradient(135deg, rgba(16, 185, 129, 0.14) 0%, var(--bg-subtle) 75%)'
                    : isUrgent
                      ? 'linear-gradient(135deg, rgba(249, 115, 22, 0.16) 0%, var(--bg-subtle) 75%)'
                      : 'linear-gradient(135deg, rgba(245, 158, 11, 0.11) 0%, var(--bg-subtle) 78%)';
                  const cardBorder = isDone
                    ? 'rgba(16, 185, 129, 0.28)'
                    : isUrgent
                      ? 'rgba(249, 115, 22, 0.30)'
                      : 'rgba(245, 158, 11, 0.20)';
                  const badgeBg = isDone
                    ? 'rgba(16, 185, 129, 0.18)'
                    : isUrgent
                      ? 'var(--accent-grad)'
                      : 'var(--warning-soft)';
                  const badgeColor = isDone
                    ? '#059669'
                    : isUrgent
                      ? '#ffffff'
                      : 'var(--warning)';
                  return `
                    <button
                      type="button"
                      onclick="appActions.openShowDetail('${escapeHtml(sh.id)}')"
                      class="as-post-card ${isUrgent ? 'is-urgent' : ''} rounded-[14px] px-3 py-2.5 flex sm:flex-col items-center sm:items-stretch justify-between gap-2.5 text-left cursor-pointer min-w-0"
                      style="background: ${cardBg}; border-color: ${cardBorder};"
                    >
                      <div class="min-w-0 flex-1 sm:space-y-1">
                        <div class="flex items-center gap-1.5 text-[10px]">
                          <span class="font-extrabold" style="color: ${isDone ? '#059669' : isUrgent ? 'var(--accent)' : 'var(--warning)'};">${escapeHtml(formatDateRangeShort(sh))}</span>
                          <span class="hidden sm:inline" style="color: var(--text-muted);">·</span>
                          <span class="hidden sm:inline font-semibold" style="color: var(--text-muted);">${isDone ? 'Xong' : 'Hậu kỳ'}</span>
                        </div>
                        <div class="text-[12.5px] sm:text-[13px] font-extrabold truncate" style="color: var(--text-primary);">
                          ${escapeHtml(sh.location)}${partner ? ` <span class="font-normal" style="color: var(--text-muted);">· ${escapeHtml(partner)}</span>` : ''}
                        </div>
                      </div>
                      <div class="flex items-center gap-1.5 shrink-0 sm:justify-between sm:pt-0.5">
                        <span class="px-2 py-0.5 rounded-full text-[9.5px] font-extrabold leading-tight" style="background: ${badgeBg}; color: ${badgeColor};">
                          ${escapeHtml(badgeLabel)}
                        </span>
                        <span class="w-6 h-6 rounded-full inline-flex items-center justify-center text-[10.5px] shrink-0" style="background: var(--bg-surface); color: var(--text-secondary);">→</span>
                      </div>
                    </button>
                  `;
                }).join('')}
              </div>
            `
          }
        </section>
      </div>
      ${renderHeroModalsHtml(uid)}
    </main>
  `;
}

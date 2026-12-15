import { state } from '../state/store.js';
import { ALL_YEARS, ADMIN_SWATCH_COLORS_30 } from '../config/constants.js';
import { escapeHtml, getMember, getSortedMembers, formatDayMonth } from '../utils/helpers.js';
import { isYearMonthLocked } from '../services/show.service.js';

const DEFAULT_STUDIO_LOGO = './assets/logo.png';
const FALLBACK_LOGO_SVG = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%230f172a'/%3E%3Ctext x='32' y='40' text-anchor='middle' font-family='Arial,sans-serif' font-weight='900' font-size='22' fill='%23fbbf24'%3EA%C3%97S%3C/text%3E%3C/svg%3E";

const ICONS = {
  dashboard: `<svg xmlns="http://www.w3.org/2000/svg" width="19" height="19" viewBox="0 0 24 24" fill="currentColor"><path d="M10 3H4a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V4a1 1 0 0 0-1-1zM9 9H5V5h4v4zm11-6h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V4a1 1 0 0 0-1-1zm-1 6h-4V5h4v4zm-9 4H4a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-6a1 1 0 0 0-1-1zm-1 6H5v-4h4v4zm8-6c-2.206 0-4 1.794-4 4s1.794 4 4 4 4-1.794 4-4-1.794-4-4-4zm0 6c-1.103 0-2-.897-2-2s.897-2 2-2 2 .897 2 2-.897 2-2 2z"/></svg>`,
  users: `<svg xmlns="http://www.w3.org/2000/svg" width="19" height="19" viewBox="0 0 24 24" fill="currentColor"><path d="M16.604 11.048a5.67 5.67 0 0 0 .751-3.44c-.179-1.784-1.175-3.361-2.803-4.44l-1.105 1.666c1.119.742 1.8 1.799 1.918 2.974a3.693 3.693 0 0 1-1.072 2.986l-1.192 1.192 1.618.475C18.951 13.701 19 17.957 19 18h2c0-1.789-.956-5.285-4.396-6.952z"/><path d="M9.5 12c2.206 0 4-1.794 4-4s-1.794-4-4-4-4 1.794-4 4 1.794 4 4 4zm0-6c1.103 0 2 .897 2 2s-.897 2-2 2-2-.897-2-2 .897-2 2-2zm1.5 7H8c-3.309 0-6 2.691-6 6v1h2v-1c0-2.206 1.794-4 4-4h3c2.206 0 4 1.794 4 4v1h2v-1c0-3.309-2.691-6-6-6z"/></svg>`,
  layers: `<svg xmlns="http://www.w3.org/2000/svg" width="19" height="19" viewBox="0 0 24 24" fill="currentColor"><path d="M22 7.999a1 1 0 0 0-.516-.874l-9.022-5a1.003 1.003 0 0 0-.968 0l-8.978 4.96a1 1 0 0 0-.003 1.748l9.022 5.04a.995.995 0 0 0 .973.001l8.978-5A1 1 0 0 0 22 7.999zm-9.977 3.855L5.06 7.965l6.917-3.822 6.964 3.859-6.918 3.852z"/><path d="M20.515 11.126 12 15.856l-8.515-4.73-.971 1.748 9 5a1 1 0 0 0 .971 0l9-5-.97-1.748z"/><path d="M20.515 15.126 12 19.856l-8.515-4.73-.971 1.748 9 5a1 1 0 0 0 .971 0l9-5-.97-1.748z"/></svg>`,
  shield: `<svg xmlns="http://www.w3.org/2000/svg" width="19" height="19" viewBox="0 0 24 24" fill="currentColor"><path d="M20.995 6.9a.998.998 0 0 0-.548-.795l-8-4a1 1 0 0 0-.895 0l-8 4a1.002 1.002 0 0 0-.547.795c-.011.107-.961 10.767 8.589 15.014a.987.987 0 0 0 .812 0c9.55-4.247 8.6-14.906 8.589-15.014zM12 19.897C5.231 16.625 4.911 9.642 4.966 7.635L12 4.118l7.029 3.515c.037 1.989-.328 9.018-7.029 12.264z"/><path d="m11 12.586-2.293-2.293-1.414 1.414L11 15.414l5.707-5.707-1.414-1.414z"/></svg>`,
  database: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M20 17V7c0-2.168-3.663-4-8-4S4 4.832 4 7v10c0 2.168 3.663 4 8 4s8-1.832 8-4zM12 5c3.691 0 5.931 1.507 6 1.994C17.931 7.493 15.691 9 12 9S6.069 7.493 6 7.006C6.069 6.507 8.309 5 12 5zM6 9.607C7.479 10.454 9.637 11 12 11s4.521-.546 6-1.393v2.387c-.069.499-2.309 2.006-6 2.006s-5.931-1.507-6-2V9.607zM6 17v-2.393C7.479 15.454 9.637 16 12 16s4.521-.546 6-1.393v2.387c-.069.499-2.309 2.006-6 2.006s-5.931-1.507-6-2z"/></svg>`,
  chart: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M20 7h-4V4c0-1.103-.897-2-2-2h-4c-1.103 0-2 .897-2 2v5H4c-1.103 0-2 .897-2 2v9a1 1 0 0 0 1 1h18a1 1 0 0 0 1-1V9c0-1.103-.897-2-2-2zM4 11h4v8H4v-8zm6-1V4h4v15h-4v-9zm10 9h-4V9h4v10z"/></svg>`,
  clock: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.486 2 2 6.486 2 12s4.486 10 10 10 10-4.486 10-10S17.514 2 12 2zm0 18c-4.411 0-8-3.589-8-8s3.589-8 8-8 8 3.589 8 8-3.589 8-8 8z"/><path d="M13 7h-2v5.414l3.293 3.293 1.414-1.414L13 11.586z"/></svg>`,
  checkCircle: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.486 2 2 6.486 2 12s4.486 10 10 10 10-4.486 10-10S17.514 2 12 2zm0 18c-4.411 0-8-3.589-8-8s3.589-8 8-8 8 3.589 8 8-3.589 8-8 8z"/><path d="M9.999 13.587 7.7 11.292l-1.412 1.416 3.713 3.705 6.706-6.706-1.414-1.414z"/></svg>`,
  calendar: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M19 4h-2V2h-2v2H9V2H7v2H5c-1.103 0-2 .897-2 2v14c0 1.103.897 2 2 2h14c1.103 0 2-.897 2-2V6c0-1.103-.897-2-2-2zm.002 16H5V8h14l.002 12z"/><path d="M7 10h5v5H7z"/></svg>`,
  file: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M19.937 8.68c-.011-.032-.02-.063-.033-.094a.997.997 0 0 0-.196-.293l-6-6a.997.997 0 0 0-.293-.196c-.03-.014-.062-.022-.094-.033a.991.991 0 0 0-.259-.051C13.04 2.011 13.021 2 13 2H6c-1.103 0-2 .897-2 2v16c0 1.103.897 2 2 2h12c1.103 0 2-.897 2-2V9c0-.021-.011-.04-.013-.062a.99.99 0 0 0-.05-.258zM16.586 8H14V5.414L16.586 8zM6 20V4h6v5a1 1 0 0 0 1 1h5l.002 10H6z"/></svg>`,
  edit: `<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM5.92 19H5v-.92l9.06-9.06.92.92L5.92 19zM20.71 5.63l-2.34-2.34c-.2-.2-.45-.29-.71-.29s-.51.1-.7.29l-1.83 1.83 3.75 3.75 1.83-1.83c.39-.39.39-1.02 0-1.41z"/></svg>`,
  trash: `<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM8 9h8v10H8V9zm7.5-5l-1-1h-5l-1 1H5v2h14V4h-3.5z"/></svg>`,
  lock: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C9.243 2 7 4.243 7 7v3H6c-1.103 0-2 .897-2 2v8c0 1.103.897 2 2 2h12c1.103 0 2-.897 2-2v-8c0-1.103-.897-2-2-2h-1V7c0-2.757-2.243-5-5-5zm6 10 .002 8H6v-8h12zm-9-2V7c0-1.654 1.346-3 3-3s3 1.346 3 3v3H9z"/></svg>`,
  unlock: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M17 8V7c0-2.757-2.243-5-5-5S7 4.243 7 7v3H6c-1.103 0-2 .897-2 2v8c0 1.103.897 2 2 2h12c1.103 0 2-.897 2-2v-8c0-1.103-.897-2-2-2H9V7c0-1.654 1.346-3 3-3s3 1.346 3 3v1h2zm1 4 .002 8H6v-8h12z"/></svg>`,
  download: `<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="m12 16 4-5h-3V4h-2v7H8z"/><path d="M20 18H4v-7H2v7c0 1.103.897 2 2 2h16c1.103 0 2-.897 2-2v-7h-2v7z"/></svg>`,
  upload: `<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M11 15h2V9h3l-4-5-4 5h3z"/><path d="M20 18H4v-7H2v7c0 1.103.897 2 2 2h16c1.103 0 2-.897 2-2v-7h-2v7z"/></svg>`,
  bell: `<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M19 13.586V10c0-3.217-2.185-5.927-5.145-6.742C13.562 2.52 12.846 2 12 2s-1.562.52-1.855 1.258C7.185 4.074 5 6.783 5 10v3.586l-1.707 1.707A.996.996 0 0 0 3 16v2a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-2a.996.996 0 0 0-.293-.707L19 13.586zM19 17H5v-.586l1.707-1.707A.996.996 0 0 0 7 14v-4c0-2.757 2.243-5 5-5s5 2.243 5 5v4c0 .266.105.52.293.707L19 16.414V17zm-7 5a2.98 2.98 0 0 0 2.818-2H9.182A2.98 2.98 0 0 0 12 22z"/></svg>`,
  search: `<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M10 18a7.952 7.952 0 0 0 4.897-1.688l4.396 4.396 1.414-1.414-4.396-4.396A7.952 7.952 0 0 0 18 10c0-4.411-3.589-8-8-8s-8 3.589-8 8 3.589 8 8 8zm0-14c3.309 0 6 2.691 6 6s-2.691 6-6 6-6-2.691-6-6 2.691-6 6-6z"/></svg>`,
  reset: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 16c1.671 0 3-1.331 3-3s-1.329-3-3-3-3 1.331-3 3 1.329 3 3 3z"/><path d="M20.817 11.186a8.94 8.94 0 0 0-1.355-3.219 9.053 9.053 0 0 0-2.43-2.43 8.95 8.95 0 0 0-3.219-1.355 9.028 9.028 0 0 0-1.838-.18V2L8 5l3.975 3V6.002c.484-.002.968.044 1.435.14a6.961 6.961 0 0 1 2.502 1.053 7.005 7.005 0 0 1 1.892 1.892A6.967 6.967 0 0 1 19 13a7.032 7.032 0 0 1-.55 2.725 7.11 7.11 0 0 1-.644 1.188 7.2 7.2 0 0 1-.858 1.039 7.028 7.028 0 0 1-3.536 1.907 7.13 7.13 0 0 1-2.822 0 6.961 6.961 0 0 1-2.503-1.054 7.002 7.002 0 0 1-1.89-1.89A6.996 6.996 0 0 1 5 13H3a9.02 9.02 0 0 0 1.539 5.034 9.096 9.096 0 0 0 2.428 2.428A8.95 8.95 0 0 0 12 22a9.09 9.09 0 0 0 1.814-.183 9.014 9.014 0 0 0 3.218-1.355 8.886 8.886 0 0 0 1.331-1.099 9.228 9.228 0 0 0 1.1-1.332A8.952 8.952 0 0 0 21 13a9.09 9.09 0 0 0-.183-1.814z"/></svg>`
};

function getAdminLogoSrc() {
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
  return DEFAULT_STUDIO_LOGO;
}

function getShowCreatedTimestamp(sh) {
  const raw = sh?.createdAt ?? sh?.updatedAt ?? 0;
  if (typeof raw === 'number') return raw > 0 ? raw : 0;
  if (raw && typeof raw.toMillis === 'function') return raw.toMillis();
  if (raw && typeof raw.seconds === 'number') return raw.seconds * 1000;
  const parsed = Date.parse(String(raw || ''));
  return Number.isNaN(parsed) || parsed <= 0 ? 0 : parsed;
}

function getLocalDateKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getCreatedDayKey(ts) {
  if (!ts || Number(ts) <= 0) return 'unknown';
  const d = new Date(Number(ts));
  if (Number.isNaN(d.getTime())) return 'unknown';
  return getLocalDateKey(d);
}

function formatCreatedDayHeader(dayKey) {
  if (!dayKey || dayKey === 'unknown') {
    return { label: 'DỮ LIỆU CŨ (IMPORT / KHÔNG RÕ NGÀY NHẬP)', isToday: false };
  }
  const todayKey = getLocalDateKey(new Date());
  const [y, m, d] = dayKey.split('-');
  if (dayKey === todayKey) {
    return { label: `HÔM NAY • ${Number(d)}/${Number(m)}`, isToday: true };
  }
  return { label: `${d}/${m}/${y}`, isToday: false };
}

function formatCreatedTime(ts) {
  if (!ts || Number(ts) <= 0) return '';
  const d = new Date(Number(ts));
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function getFilteredAdminShows() {
  const q = String(state.adminSearch || '').trim().toLowerCase();
  const list = [...(state.shows || [])].sort((a, b) => {
    const ta = getShowCreatedTimestamp(a);
    const tb = getShowCreatedTimestamp(b);
    if (tb !== ta) return tb - ta;
    return (Number(b?.stt) || 0) - (Number(a?.stt) || 0) || String(b?.id || '').localeCompare(String(a?.id || ''));
  });

  if (!q) return list;
  return list.filter(sh => {
    if (!sh) return false;
    const crew = (sh.memberIds || []).map(id => getMember(id).name).join(' ');
    const ext = (sh.externalCrew || []).map(p => p?.name || '').join(' ');
    const owner = sh.ownerId ? getMember(sh.ownerId).name : '';
    const creator = (sh.creatorId || sh.createdBy) ? getMember(sh.creatorId || sh.createdBy).name : '';
    const hay = `${sh.stt || ''} ${sh.location || ''} ${sh.partner || ''} ${owner} ${creator} ${crew} ${ext} ${sh.startDate || ''}`.toLowerCase();
    return hay.includes(q);
  });
}

function renderAdminInspectModalHtml() {
  const showId = state.adminInspectShowId;
  if (!showId) return '';
  const sh = (state.shows || []).find(s => s && s.id === showId);
  if (!sh) return '';

  const ownerName = sh.ownerId ? getMember(sh.ownerId).name : 'Chưa gán';
  const creatorName = (sh.creatorId || sh.createdBy) ? getMember(sh.creatorId || sh.createdBy).name : 'Dữ liệu gốc';
  const crewList = (sh.memberIds || []).map(mid => {
    const m = getMember(mid);
    const r = Array.isArray(sh.roles?.[mid]) ? sh.roles[mid].join(', ') : (sh.roles?.[mid] || 'Tham gia');
    return `<div class="py-2 flex items-center justify-between text-xs"><span class="font-bold text-slate-900">${escapeHtml(m.name)}</span><span class="text-[#0f766e] font-semibold">${escapeHtml(r)}</span></div>`;
  }).join('');

  const extList = (sh.externalCrew || []).map((ext, idx) => {
    const label = String(ext?.name || '').trim() || `NS ${idx + 1}`;
    const r = Array.isArray(ext?.roles) && ext.roles.length ? ext.roles.join(', ') : 'Freelancer';
    return `<div class="py-2 flex items-center justify-between text-xs"><span class="font-bold text-slate-800">${escapeHtml(label)} <span class="text-[10px] font-medium text-slate-400">(CTV)</span></span><span class="text-slate-600 font-semibold">${escapeHtml(r)}</span></div>`;
  }).join('');

  const combinedCrewHtml = (crewList + extList) || '<div class="py-2 text-slate-400">Chưa gán nhân sự</div>';
  const totalCrewCount = (sh.memberIds || []).length + (sh.externalCrew || []).length;

  return `
    <div onclick="adminProActions.closeInspectShow()" class="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div onclick="event.stopPropagation()" class="w-full max-w-md bg-white rounded-2xl border border-[#e9edf4] p-5 space-y-3 text-xs shadow-2xl max-h-[88dvh] overflow-y-auto">
        <div class="flex items-start justify-between border-b border-slate-100 pb-3">
          <div>
            <div class="text-[10px] font-bold text-[#0f766e] uppercase tracking-widest">Chi tiết Show</div>
            <h3 class="text-base font-black text-slate-900 mt-0.5">${escapeHtml(sh.location || '')} ${sh.partner ? `<span class="text-slate-400 font-semibold">(${escapeHtml(sh.partner)})</span>` : ''}</h3>
          </div>
          <button type="button" onclick="adminProActions.closeInspectShow()" class="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 font-bold text-slate-600 flex items-center justify-center">✕</button>
        </div>

        <div class="divide-y divide-slate-100">
          <div class="py-2 flex justify-between"><span class="text-slate-400">Thời gian</span><span class="font-mono font-bold text-slate-900">${escapeHtml(formatDayMonth(sh.startDate))}${sh.endDate && sh.endDate !== sh.startDate ? ' → ' + escapeHtml(formatDayMonth(sh.endDate)) : ''}</span></div>
          <div class="py-2 flex justify-between"><span class="text-slate-400">Chủ show</span><span class="font-bold text-slate-900">${escapeHtml(ownerName)}</span></div>
          <div class="py-2 flex justify-between"><span class="text-slate-400">Người tạo</span><span class="font-bold text-slate-900">${escapeHtml(creatorName)}</span></div>
        </div>

        <div>
          <div class="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Ekip (${totalCrewCount} người)</div>
          <div class="divide-y divide-slate-100">${combinedCrewHtml}</div>
        </div>

        ${sh.note ? `<div class="p-3 rounded-xl bg-slate-50 border border-slate-200/60 text-slate-700"><b>Ghi chú:</b> ${escapeHtml(sh.note)}</div>` : ''}

        <div class="grid grid-cols-2 gap-2 pt-2">
          <button type="button" onclick="adminProActions.deleteShowFromAdmin('${escapeHtml(sh.id)}')" class="py-2.5 rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white font-bold inline-flex items-center justify-center gap-1.5 transition">
            ${ICONS.trash}<span>Xóa Show</span>
          </button>
          <button type="button" onclick="adminProActions.closeInspectShow()" class="py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold transition">Đóng</button>
        </div>
      </div>
    </div>
  `;
}

function renderGroupedShowsByCreatedDayHtml(filteredShows) {
  if (!filteredShows.length) {
    return `<div class="py-10 text-center text-slate-400 font-medium">Chưa có dữ liệu show phù hợp</div>`;
  }

  const groups = [];
  const groupMap = new Map();

  filteredShows.forEach((sh) => {
    const ts = getShowCreatedTimestamp(sh);
    const dayKey = getCreatedDayKey(ts);
    if (!groupMap.has(dayKey)) {
      const grp = { dayKey, items: [] };
      groupMap.set(dayKey, grp);
      groups.push(grp);
    }
    groupMap.get(dayKey).items.push(sh);
  });

  let runningIdx = 0;

  return groups.map((grp) => {
    const hdr = formatCreatedDayHeader(grp.dayKey);
    const headerCls = hdr.isToday
      ? 'bg-[#38cab3]/10 text-[#0f766e] border border-[#38cab3]/30'
      : 'bg-[#f8f9fa] text-slate-500 border border-[#e9edf4]';

    const rowsHtml = grp.items.map((sh) => {
      runningIdx += 1;
      const ts = getShowCreatedTimestamp(sh);
      const timeStr = formatCreatedTime(ts);
      const creatorId = sh.creatorId || sh.createdBy || sh.ownerId;
      const creatorName = creatorId ? getMember(creatorId).name : 'Hệ thống';

      const internalCrew = (sh.memberIds || []).map(id => getMember(id).name);
      const externalCrew = (sh.externalCrew || []).map((p, idx) => String(p?.name || '').trim() || `NS ${idx + 1}`);
      const crewStr = [...internalCrew, ...externalCrew].join(', ') || 'Trống';

      const startFmt = formatDayMonth(sh.startDate);
      const endFmt = sh.endDate && sh.endDate !== sh.startDate ? formatDayMonth(sh.endDate) : '';
      const dateRangeHtml = endFmt
        ? `<span class="font-mono font-bold text-[#0f766e] shrink-0">${escapeHtml(startFmt)}→${escapeHtml(endFmt)}</span>`
        : `<span class="font-mono font-bold text-[#0f766e] shrink-0">${escapeHtml(startFmt)}</span>`;

      return `
        <div onclick="adminProActions.openInspectShow('${escapeHtml(sh.id)}')" class="py-2.5 px-2.5 flex items-center justify-between gap-2 hover:bg-[#f8f9fa] rounded-xl cursor-pointer transition-colors">
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-1.5 min-w-0 flex-wrap">
              <span class="text-[10.5px] font-mono text-slate-400 shrink-0">#${runningIdx}</span>
              ${dateRangeHtml}
              <span class="font-bold text-slate-900 truncate ${sh.isCancelled ? 'line-through text-rose-600' : ''}">${escapeHtml(sh.location || '')}</span>
              ${sh.partner ? `<span class="text-slate-400 font-medium text-[11px] truncate">(${escapeHtml(sh.partner)})</span>` : ''}
              ${sh.isHold ? `<span class="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200/80 text-[9px] font-bold">GIỮ LỊCH</span>` : ''}
              ${sh.isCancelled ? `<span class="px-1.5 py-0.5 rounded bg-rose-50 text-rose-600 border border-rose-200/80 text-[9px] font-bold">ĐÃ HỦY</span>` : ''}
            </div>
            <div class="text-[11px] text-slate-500 truncate mt-0.5 pl-4">
              ${timeStr ? `<span class="font-mono text-slate-400">${escapeHtml(timeStr)}</span> • ` : ''}Nhập: <b class="text-slate-700 font-semibold">${escapeHtml(creatorName)}</b> • Ekip: <span class="text-slate-600">${escapeHtml(crewStr)}</span>
            </div>
          </div>
          <span class="text-slate-400 font-semibold text-sm shrink-0">›</span>
        </div>
      `;
    }).join('');

    return `
      <div class="space-y-1 pt-1">
        <div class="px-3 py-1.5 rounded-xl flex items-center justify-between text-[10.5px] font-bold uppercase tracking-wider ${headerCls}">
          <span class="inline-flex items-center gap-1.5">
            ${hdr.isToday ? `<span class="w-1.5 h-1.5 rounded-full bg-[#38cab3] inline-block"></span>` : ''}
            <span>${escapeHtml(hdr.label)}</span>
          </span>
          <span class="font-mono font-bold text-slate-500">${grp.items.length}</span>
        </div>
        <div class="divide-y divide-slate-100">
          ${rowsHtml}
        </div>
      </div>
    `;
  }).join('');
}

function renderCrewLeaderboardHtml(membersSorted) {
  const now = new Date();
  const perfMode = state.adminPerfMode || 'month';
  const perfYear = Number(state.adminPerfYear) || Number(state.selectedYear) || now.getFullYear();
  const perfMonth = Number(state.adminPerfMonth) || (now.getMonth() + 1);
  const monthPrefix = `${perfYear}-${String(perfMonth).padStart(2, '0')}-`;
  const yearPrefix = `${perfYear}-`;

  const periodShows = (state.shows || []).filter(s => {
    if (!s || s.isCancelled || s.isHold) return false;
    const start = String(s.startDate || '');
    const end = String(s.endDate || s.startDate || '');
    if (perfMode === 'year') {
      return start.startsWith(yearPrefix) || end.startsWith(yearPrefix);
    }
    return start.startsWith(monthPrefix) || end.startsWith(monthPrefix);
  });

  const ranked = membersSorted
    .map(m => {
      const cnt = periodShows.filter(s => (s.memberIds || []).includes(m.id)).length;
      return { ...m, cnt };
    })
    .sort((a, b) => {
      if (b.cnt !== a.cnt) return b.cnt - a.cnt;
      return (a.order ?? 99) - (b.order ?? 99);
    });

  const maxCnt = Math.max(1, ...ranked.map(r => r.cnt));
  const yearOptions = Array.from(new Set([...(state.visibleYears || [2026, 2027]), perfYear])).sort((a, b) => a - b);

  return `
    <div class="bg-white rounded-2xl p-4 sm:p-5 border border-[#e9edf4] shadow-2xs space-y-3.5">
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div class="flex items-center gap-2.5">
          <div class="w-9 h-9 rounded-xl bg-[#38cab3]/12 text-[#0f766e] flex items-center justify-center shrink-0">
            ${ICONS.chart}
          </div>
          <div>
            <div class="font-extrabold text-xs sm:text-sm tracking-tight text-slate-900">
              Bảng xếp hạng hiệu suất ekip (${membersSorted.length} nhân sự)
            </div>
            <div class="text-[11px] text-slate-400 font-medium mt-0.5">
              ${perfMode === 'month' ? `Tháng ${perfMonth}/${perfYear}` : `Cả năm ${perfYear}`} • Tổng ${periodShows.length} show chính thức
            </div>
          </div>
        </div>

        <div class="flex items-center gap-1.5 flex-wrap">
          <div class="inline-flex p-0.5 rounded-xl bg-[#f4f6fa] border border-[#e9edf4] text-[10.5px] font-bold">
            <button type="button" onclick="adminProActions.setPerfPeriodMode('month')" class="px-2.5 py-1 rounded-lg transition ${perfMode === 'month' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-900'}">Theo Tháng</button>
            <button type="button" onclick="adminProActions.setPerfPeriodMode('year')" class="px-2.5 py-1 rounded-lg transition ${perfMode === 'year' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-900'}">Theo Năm</button>
          </div>

          ${perfMode === 'month' ? `
            <select onchange="adminProActions.setPerfPeriodValue(this.value)" class="px-2.5 py-1.5 rounded-xl bg-white border border-[#e9edf4] text-[11px] font-bold text-slate-800 focus:outline-none focus:border-[#38cab3]">
              ${[1,2,3,4,5,6,7,8,9,10,11,12].map(m => `<option value="${m}" ${perfMonth === m ? 'selected' : ''}>Tháng ${m}/${perfYear}</option>`).join('')}
            </select>
          ` : `
            <select onchange="adminProActions.setPerfPeriodValue(this.value)" class="px-2.5 py-1.5 rounded-xl bg-white border border-[#e9edf4] text-[11px] font-bold text-slate-800 focus:outline-none focus:border-[#38cab3]">
              ${yearOptions.map(y => `<option value="${y}" ${perfYear === y ? 'selected' : ''}>Năm ${y}</option>`).join('')}
            </select>
          `}
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        ${ranked.map((m, idx) => {
          const rank = idx + 1;
          const rankPad = String(rank).padStart(2, '0');
          const pct = m.cnt > 0 ? Math.max(8, Math.round((m.cnt / maxCnt) * 100)) : 0;

          let cardCls = 'bg-[#f8f9fa] border-[#e9edf4]';
          let rankBadge = `<span class="w-6 h-5 rounded-md bg-white border border-slate-200/80 text-slate-500 font-mono font-bold text-[10px] flex items-center justify-center shrink-0">${rankPad}</span>`;
          let barCls = 'bg-slate-400';

          if (rank === 1 && m.cnt > 0) {
            cardCls = 'bg-[#fefcf6] border-amber-200/90';
            rankBadge = `<span class="w-6 h-5 rounded-md bg-amber-100 text-amber-800 font-mono font-black text-[10px] flex items-center justify-center shrink-0">${rankPad}</span>`;
            barCls = 'bg-[#38cab3]';
          } else if (rank === 2 && m.cnt > 0) {
            cardCls = 'bg-[#f8f9fa] border-slate-300/80';
            rankBadge = `<span class="w-6 h-5 rounded-md bg-slate-200/80 text-slate-700 font-mono font-black text-[10px] flex items-center justify-center shrink-0">${rankPad}</span>`;
            barCls = 'bg-[#38cab3]/80';
          } else if (rank === 3 && m.cnt > 0) {
            cardCls = 'bg-[#f8f9fa] border-slate-200';
            rankBadge = `<span class="w-6 h-5 rounded-md bg-orange-100/80 text-orange-800 font-mono font-black text-[10px] flex items-center justify-center shrink-0">${rankPad}</span>`;
            barCls = 'bg-[#38cab3]/65';
          }

          return `
            <div class="p-2.5 rounded-xl border ${cardCls} flex flex-col gap-1.5 transition hover:bg-white">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-1.5 min-w-0">
                  ${rankBadge}
                  <span style="background:${m.bg};color:${m.text || '#fff'}" class="px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold truncate">${escapeHtml(m.shortLabel || m.name)}</span>
                  ${rank === 1 && m.cnt > 0 ? `<span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[8.5px] tracking-wider uppercase shrink-0">TOP 1</span>` : ''}
                </div>
                <div class="flex items-baseline gap-1 shrink-0">
                  <span class="font-mono font-black text-sm text-slate-900 tabular-nums">${m.cnt}</span>
                  <span class="text-[9.5px] font-medium text-slate-400">show</span>
                </div>
              </div>
              <div class="w-full h-1 rounded-full bg-slate-200/70 overflow-hidden">
                <div style="width:${pct}%" class="h-full rounded-full ${barCls} transition-all duration-300"></div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function renderOverviewTabHtml(membersSorted, filteredShows) {
  const allShows = Array.isArray(state.shows) ? state.shows : [];
  const validShows = allShows.filter(s => s && !s.isCancelled && !s.isHold);
  const holdCount = allShows.filter(s => s && !s.isCancelled && s.isHold).length;
  const cancelledCount = allShows.filter(s => s && s.isCancelled).length;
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

  const logs = Array.isArray(state.activityLogs) ? state.activityLogs : [];

  return `
    <div class="space-y-4">
      <!-- NOWA UNIFIED 4-KPI CARD STRIP -->
      <div class="bg-white rounded-2xl border border-[#e9edf4] shadow-2xs overflow-hidden">
        <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
          <div class="p-4 flex items-center gap-3.5">
            <div class="w-10 h-10 rounded-full bg-[#38cab3]/12 text-[#0f766e] flex items-center justify-center shrink-0">
              ${ICONS.database}
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between gap-1">
                <span class="text-[11px] font-semibold text-slate-500 truncate">Show chính thức</span>
                ${holdCount > 0 ? `<span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-bold text-[10px] shrink-0">+${holdCount} giữ lịch</span>` : ''}
              </div>
              <div class="flex items-baseline gap-1.5 mt-1">
                <span class="text-xl font-black font-mono text-slate-900 tabular-nums">${totalShowsCount}</span>
                <span class="text-[10px] text-slate-400">(${allShows.length} bản ghi${cancelledCount ? `, ${cancelledCount} hủy` : ''})</span>
              </div>
            </div>
          </div>

          <div class="p-4 flex items-center gap-3.5">
            <div class="w-10 h-10 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
              ${ICONS.clock}
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between gap-1">
                <span class="text-[11px] font-semibold text-slate-500 truncate">Đã nhập hôm nay</span>
                <span class="px-2 py-0.5 rounded-full bg-[#38cab3]/12 text-[#0f766e] font-bold text-[10px] shrink-0">${Number(todayKey.split('-')[2])}/${curMonth}</span>
              </div>
              <div class="flex items-baseline gap-1.5 mt-1">
                <span class="text-xl font-black font-mono text-slate-900 tabular-nums">${addedTodayCount}</span>
                <span class="text-[10px] text-slate-400">show nổ trong ngày</span>
              </div>
            </div>
          </div>

          <div class="p-4 flex items-center gap-3.5">
            <div class="w-10 h-10 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
              ${ICONS.checkCircle}
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between gap-1">
                <span class="text-[11px] font-semibold text-slate-500 truncate">Đã chạy T${curMonth}/${curYear}</span>
                <span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-bold text-[10px] shrink-0">${thisMonthShows.length ? Math.round((completedThisMonthCount / thisMonthShows.length) * 100) : 0}%</span>
              </div>
              <div class="flex items-baseline gap-1.5 mt-1">
                <span class="text-xl font-black font-mono text-slate-900 tabular-nums">${completedThisMonthCount}</span>
                <span class="text-[10px] text-slate-400">/ ${thisMonthShows.length} show tháng này</span>
              </div>
            </div>
          </div>

          <div class="p-4 flex items-center gap-3.5">
            <div class="w-10 h-10 rounded-full bg-[#38cab3]/12 text-[#0f766e] flex items-center justify-center shrink-0">
              ${ICONS.calendar}
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between gap-1">
                <span class="text-[11px] font-semibold text-slate-500 truncate">Sắp chạy T${curMonth}/${curYear}</span>
                <span class="px-2 py-0.5 rounded-full bg-[#38cab3]/12 text-[#0f766e] font-bold text-[10px] shrink-0">Hôm nay: ${runningTodayCount}</span>
              </div>
              <div class="flex items-baseline gap-1.5 mt-1">
                <span class="text-xl font-black font-mono text-slate-900 tabular-nums">${upcomingThisMonthCount}</span>
                <span class="text-[10px] text-slate-400">show từ nay đến cuối tháng</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- BẢNG XẾP HẠNG HIỆU SUẤT EKIP -->
      ${renderCrewLeaderboardHtml(membersSorted)}

      <!-- NOWA 12-COL SPLIT: SHOW MỚI NHẬP (8 COLS) + TIMELINE HOẠT ĐỘNG (4 COLS) -->
      <div class="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div class="xl:col-span-8 bg-white rounded-2xl p-4 sm:p-5 border border-[#e9edf4] shadow-2xs space-y-3">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div class="flex items-center gap-2.5">
              <div class="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                ${ICONS.file}
              </div>
              <div>
                <div class="font-extrabold text-xs sm:text-sm tracking-tight text-slate-900">Show mới nhập <span class="text-[#0f766e] font-mono">(${filteredShows.length})</span></div>
                <div class="text-[11px] text-slate-400">Phân nhóm theo ngày nhập • Bấm vào show để xem chi tiết</div>
              </div>
            </div>
            <div class="relative w-full sm:w-64">
              <input type="text" value="${escapeHtml(state.adminSearch || '')}" oninput="adminProActions.setAdminSearch(this.value)"
                placeholder="Tìm địa điểm, chủ show, ekip..." class="w-full pl-8 pr-3.5 py-2 rounded-xl bg-[#f8f9fa] border border-[#e9edf4] text-xs font-medium focus:bg-white focus:outline-none focus:border-[#38cab3]" />
              <span class="text-slate-400 absolute left-2.5 top-2.5">${ICONS.search}</span>
            </div>
          </div>
          <div class="max-h-[440px] overflow-y-auto custom-scroll space-y-2 pr-0.5">
            ${renderGroupedShowsByCreatedDayHtml(filteredShows)}
          </div>
        </div>

        <div class="xl:col-span-4 bg-white rounded-2xl p-4 sm:p-5 border border-[#e9edf4] shadow-2xs flex flex-col">
          <div class="flex items-center justify-between border-b border-slate-100 pb-3 shrink-0">
            <div>
              <div class="font-extrabold text-xs sm:text-sm tracking-tight text-slate-900">Nhật ký hoạt động</div>
              <div class="text-[11px] text-slate-400">${logs.length} thao tác gần nhất</div>
            </div>
            <span class="px-2.5 py-0.5 rounded-full bg-[#38cab3]/12 text-[#0f766e] font-bold text-[10px]">Timeline</span>
          </div>
          <div class="flex-1 min-h-0 max-h-[440px] overflow-y-auto custom-scroll pt-3.5 pr-1">
            ${logs.length === 0 ? `
              <div class="text-slate-400 py-8 text-center">Chưa có nhật ký nào</div>
            ` : `
              <ol class="relative border-l border-slate-200 ml-2.5 space-y-3">
                ${logs.map((l, idx) => `
                  <li class="ml-4">
                    <span class="absolute -left-[5px] mt-1.5 w-2.5 h-2.5 rounded-full ring-4 ring-white ${idx === 0 ? 'bg-[#38cab3]' : 'bg-slate-300'}"></span>
                    <div class="flex items-center justify-between gap-2">
                      <b class="text-[11px] text-slate-900">${escapeHtml(l.actor || 'Thành viên')}</b>
                      <span class="font-mono text-[10px] text-slate-400 shrink-0">${escapeHtml(l.time || '')}</span>
                    </div>
                    <p class="text-[11px] text-slate-500 mt-0.5 leading-snug">${escapeHtml(l.text || '')}</p>
                  </li>
                `).join('')}
              </ol>
            `}
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderCrewTabHtml(membersSorted) {
  const pinMap = state.memberPinHints || {};
  const editId = state.adminEditMemberId || null;
  const isAdding = !!state.adminAddMemberOpen;

  return `
    <div class="space-y-3.5">
      <div class="bg-white rounded-2xl p-4 sm:p-5 border border-[#e9edf4] shadow-2xs space-y-3">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2.5">
            <div class="w-9 h-9 rounded-xl bg-[#38cab3]/12 text-[#0f766e] flex items-center justify-center shrink-0">
              ${ICONS.users}
            </div>
            <div>
              <div class="font-extrabold text-xs sm:text-sm tracking-tight text-slate-900">Danh sách nhân sự (${membersSorted.length})</div>
              <div class="text-[11px] text-slate-400">Chỉnh tên hiển thị, màu thẻ, thứ tự cột, mã PIN và họ tên book vé</div>
            </div>
          </div>
          <button type="button" onclick="adminProActions.toggleAddMemberForm()" class="px-3.5 py-2 rounded-xl bg-[#38cab3] hover:bg-[#2eb8a2] text-white font-bold text-xs shrink-0 shadow-2xs transition">
            ${isAdding ? 'Đóng' : '+ Thêm nhân sự'}
          </button>
        </div>

        ${isAdding ? `
          <div class="p-3.5 rounded-2xl bg-[#f8f9fa] border border-[#e9edf4] space-y-2.5">
            <div class="font-bold text-[11px] text-slate-700 uppercase tracking-wider">Thêm thành viên mới</div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input id="adm-add-name" type="text" placeholder="Tên gọi (VD: Minh, Huy...)" class="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold" />
              <input id="adm-add-legal" type="text" placeholder="Họ tên CCCD / Book vé" class="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold uppercase" />
              <div class="flex items-center gap-2">
                <input id="adm-add-color" type="color" value="#334155" class="w-9 h-9 rounded-xl border border-slate-200 cursor-pointer shrink-0 bg-white p-0.5" />
                <input id="adm-add-order" type="number" min="1" max="50" value="${membersSorted.length + 1}" placeholder="Cột" class="w-16 px-2 py-2 rounded-xl bg-white border border-slate-200 text-xs font-mono font-bold text-center" />
                <button type="button" onclick="adminProActions.addNewMember()" class="flex-1 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs">Lưu mới</button>
              </div>
            </div>
          </div>
        ` : ''}

        <div class="divide-y divide-slate-100">
          ${membersSorted.map((m, idx) => {
            const isEd = editId === m.id;
            const curPin = pinMap[m.id] || '1234';
            const legalVal = state.officialLegalNames?.[m.id] || '';
            const ord = m.order ?? (idx + 1);

            return `
              <div class="py-2.5">
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2.5 min-w-0 flex-1">
                    <span class="text-[10px] font-mono font-bold text-slate-400 w-5 text-center shrink-0">#${ord}</span>
                    <span style="background:${m.bg};color:${m.text || '#fff'}" class="px-2.5 py-1 rounded-xl text-[11px] font-extrabold shrink-0">${escapeHtml(m.name)}</span>
                    <div class="min-w-0 flex-1">
                      <div class="text-[11px] font-bold text-slate-800 truncate">${escapeHtml(legalVal || 'Chưa nhập tên book vé')}</div>
                      <div class="text-[10px] font-mono text-slate-400 truncate">PIN: ${escapeHtml(curPin)} • ${escapeHtml(m.id)}@actionsay.local</div>
                    </div>
                  </div>
                  <div class="flex items-center gap-1.5 shrink-0">
                    <button type="button" onclick="adminProActions.toggleEditMember('${escapeHtml(m.id)}')" class="px-3 py-1.5 rounded-xl font-bold text-[11px] inline-flex items-center gap-1.5 transition ${isEd ? 'bg-slate-900 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'}">
                      ${isEd ? 'Đóng' : `${ICONS.edit}<span>Sửa</span>`}
                    </button>
                    <button type="button" onclick="adminProActions.deleteMemberFromAdmin('${escapeHtml(m.id)}')" title="Xóa nhân sự" class="w-8 h-8 rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white flex items-center justify-center transition">
                      ${ICONS.trash}
                    </button>
                  </div>
                </div>

                ${isEd ? `
                  <div class="mt-2.5 p-3.5 rounded-2xl bg-[#f8f9fa] border border-[#e9edf4] space-y-2.5">
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div>
                        <label class="text-[10px] font-bold text-slate-500 uppercase">Tên hiển thị</label>
                        <input id="adm-ed-name-${escapeHtml(m.id)}" type="text" value="${escapeHtml(m.name)}" class="w-full mt-1 px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold" />
                      </div>
                      <div>
                        <label class="text-[10px] font-bold text-slate-500 uppercase">Họ tên book vé (CCCD)</label>
                        <input id="adm-ed-legal-${escapeHtml(m.id)}" type="text" value="${escapeHtml(legalVal)}" placeholder="NGUYỄN VĂN A" class="w-full mt-1 px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold uppercase" />
                      </div>
                      <div class="flex items-end gap-2">
                        <div class="flex-1">
                          <label class="text-[10px] font-bold text-slate-500 uppercase">Thứ tự cột</label>
                          <input id="adm-ed-ord-${escapeHtml(m.id)}" type="number" min="1" max="50" value="${ord}" class="w-full mt-1 px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-mono font-bold text-center" />
                        </div>
                        <div>
                          <label class="text-[10px] font-bold text-slate-500 uppercase block">Màu</label>
                          <input id="adm-ed-col-${escapeHtml(m.id)}" type="color" value="${m.bg || '#334155'}" class="w-9 h-8 mt-1 rounded-xl border border-slate-200 cursor-pointer bg-white p-0.5" />
                        </div>
                      </div>
                    </div>

                    <div class="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-200/70">
                      <div class="flex items-center gap-1.5">
                        <span class="text-[10px] font-bold text-slate-500 uppercase">Mã PIN:</span>
                        <input id="adm-ed-pin-${escapeHtml(m.id)}" type="text" inputmode="numeric" maxlength="4" value="${escapeHtml(curPin)}" class="w-16 px-2 py-1.5 rounded-xl bg-white border border-slate-200 font-mono font-black text-center text-xs" />
                        <button type="button" onclick="adminProActions.resetMemberPinDefault('${escapeHtml(m.id)}')" class="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-600 font-bold text-[10.5px]">Reset 1234</button>
                        <button type="button" onclick="adminProActions.copyAuthPassForMember('${escapeHtml(m.id)}')" class="px-2.5 py-1.5 rounded-xl bg-[#38cab3]/12 text-[#0f766e] border border-[#38cab3]/30 font-bold text-[10.5px]">Copy Pass</button>
                      </div>
                      <button type="button" onclick="adminProActions.saveMemberAllInOne('${escapeHtml(m.id)}')" class="px-4 py-2 rounded-xl bg-[#38cab3] hover:bg-[#2eb8a2] text-white font-bold text-xs transition">
                        Lưu thay đổi
                      </button>
                    </div>
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}
        </div>
      </div>
    </div>
  `;
}

function renderPricingAndColorsTabHtml() {
  const rates = state.ctpRatesConfig || {};
  const allRules = Array.isArray(state.customColorRules) ? state.customColorRules : [];
  const customRules = allRules
    .map((r, idx) => ({ ...r, _idx: idx }))
    .filter(r => !String(r?.id || '').startsWith('def_'));
  const pickedNewHex = state.adminNewColorHex || '#f4c29f';

  const defaultGroups = [
    { id: 'def_muine',   keyword: 'Mũi Né, Nha Trang, Tây Ninh', color: '#f4c29f' },
    { id: 'def_hotram',  keyword: 'Hồ Tràm, Vũng Tàu',           color: '#c9b8df' },
    { id: 'def_ninhchu', keyword: 'Ninh Chữ, Cam Ranh, Cưới, LK', color: '#9ec999' },
    { id: 'def_saigon',  keyword: 'Sài Gòn, SG, Củ Chi, TSN',    color: '#9ad0f0' },
    { id: 'def_hcm',     keyword: 'HCM, Cần Giờ, Nhà Bè',        color: '#bce3cf' },
    { id: 'def_cantho',  keyword: 'Cần Thơ, Bận',                color: '#f5dc82' },
    { id: 'def_dalat',   keyword: 'Đà Lạt, ĐL',                  color: '#d2e391' },
    { id: 'def_kega',    keyword: 'Kê Gà, Phú Quốc',             color: '#faeec7' },
    { id: 'def_longan',  keyword: 'Long An, Hà Nội, Đồng Nai',   color: '#cfd6dc' },
    { id: 'def_other',   keyword: 'Các địa điểm khác (Mặc định)', color: '#dce9fa', isOther: true }
  ];

  return `
    <div class="space-y-4">
      <div class="bg-white rounded-2xl p-4 sm:p-5 border border-[#e9edf4] shadow-2xs space-y-3">
        <div class="flex items-center justify-between">
          <div>
            <div class="font-extrabold text-xs sm:text-sm tracking-tight text-slate-900">Đơn giá CTP mặc định</div>
            <div class="text-[11px] text-slate-400">Áp dụng tự động khi bật nhiệm vụ ở tab Tính CTP</div>
          </div>
          <button type="button" onclick="adminProActions.saveCtpRates()" class="px-3.5 py-1.5 rounded-xl bg-[#38cab3] hover:bg-[#2eb8a2] text-white font-bold shadow-2xs transition">Lưu đơn giá</button>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[11px]">
          <div><span class="font-semibold text-slate-600">Quay 1 ngày:</span><input id="adm-r-quay1" type="text" value="${Number(rates.quay1Day || 1500000).toLocaleString('vi-VN')}" class="w-full mt-1 px-2.5 py-1.5 border border-slate-200 rounded-xl font-mono font-bold bg-[#f8f9fa] focus:bg-white focus:border-[#38cab3] focus:outline-none" /></div>
          <div><span class="font-semibold text-slate-600">Quay từ 2 ngày:</span><input id="adm-r-quayN" type="text" value="${Number(rates.quayMultiDay || 1200000).toLocaleString('vi-VN')}" class="w-full mt-1 px-2.5 py-1.5 border border-slate-200 rounded-xl font-mono font-bold bg-[#f8f9fa] focus:bg-white focus:border-[#38cab3] focus:outline-none" /></div>
          <div><span class="font-semibold text-slate-600">Chụp 1 ngày:</span><input id="adm-r-chup1" type="text" value="${Number(rates.chup1Day || 1500000).toLocaleString('vi-VN')}" class="w-full mt-1 px-2.5 py-1.5 border border-slate-200 rounded-xl font-mono font-bold bg-[#f8f9fa] focus:bg-white focus:border-[#38cab3] focus:outline-none" /></div>
          <div><span class="font-semibold text-slate-600">Chụp từ 2 ngày:</span><input id="adm-r-chupN" type="text" value="${Number(rates.chupMultiDay || 1200000).toLocaleString('vi-VN')}" class="w-full mt-1 px-2.5 py-1.5 border border-slate-200 rounded-xl font-mono font-bold bg-[#f8f9fa] focus:bg-white focus:border-[#38cab3] focus:outline-none" /></div>
          <div><span class="font-semibold text-slate-600">Dựng Video:</span><input id="adm-r-dung" type="text" value="${Number(rates.dung || 1000000).toLocaleString('vi-VN')}" class="w-full mt-1 px-2.5 py-1.5 border border-slate-200 rounded-xl font-mono font-bold bg-[#f8f9fa] focus:bg-white focus:border-[#38cab3] focus:outline-none" /></div>
          <div><span class="font-semibold text-slate-600">Flycam:</span><input id="adm-r-flycam" type="text" value="${Number(rates.flycam || 1000000).toLocaleString('vi-VN')}" class="w-full mt-1 px-2.5 py-1.5 border border-slate-200 rounded-xl font-mono font-bold bg-[#f8f9fa] focus:bg-white focus:border-[#38cab3] focus:outline-none" /></div>
          <div><span class="font-semibold text-slate-600">Làm hình:</span><input id="adm-r-lamhinh" type="text" value="${Number(rates.lamhinh || 300000).toLocaleString('vi-VN')}" class="w-full mt-1 px-2.5 py-1.5 border border-slate-200 rounded-xl font-mono font-bold bg-[#f8f9fa] focus:bg-white focus:border-[#38cab3] focus:outline-none" /></div>
          <div><span class="font-semibold text-slate-600">Gimbal:</span><input id="adm-r-gimbal" type="text" value="${Number(rates.gimbal || 200000).toLocaleString('vi-VN')}" class="w-full mt-1 px-2.5 py-1.5 border border-slate-200 rounded-xl font-mono font-bold bg-[#f8f9fa] focus:bg-white focus:border-[#38cab3] focus:outline-none" /></div>
        </div>
      </div>

      <div class="bg-white rounded-2xl p-4 sm:p-5 border border-[#e9edf4] shadow-2xs space-y-3.5">
        <div class="flex items-center justify-between flex-wrap gap-2">
          <div>
            <div class="font-extrabold text-xs sm:text-sm tracking-tight text-slate-900">Màu địa điểm trên Bảng Công Tác</div>
            <div class="text-[11px] text-slate-400">Chỉnh xong bấm "Lưu &amp; Áp Dụng" để cập nhật toàn bộ bảng lịch</div>
          </div>
          <button type="button" onclick="adminProActions.saveAndApplyColors()" class="px-3.5 py-1.5 rounded-xl bg-[#38cab3] hover:bg-[#2eb8a2] text-white font-bold shadow-2xs transition">Lưu &amp; Áp Dụng</button>
        </div>

        <div class="p-3 rounded-2xl bg-[#f8f9fa] border border-[#e9edf4] space-y-2.5">
          <div class="flex gap-2">
            <input id="adm-new-col-kw" type="text" placeholder="Thêm địa điểm mới (VD: Đi ăn đám cưới, Măng Đen...)" class="flex-1 px-3 py-2 border border-slate-200 rounded-xl font-bold bg-white text-xs" />
            <input id="adm-new-col-hex" type="color" value="${pickedNewHex}" onchange="adminProActions.pickNewColorSwatch(this.value)" class="w-9 h-9 rounded-xl border border-slate-200 cursor-pointer shrink-0 bg-white p-0.5" />
            <button type="button" onclick="adminProActions.addColorRule()" class="px-3.5 py-2 rounded-xl bg-slate-900 text-white font-bold text-xs shrink-0">Thêm</button>
          </div>

          <div class="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span class="text-[10px] font-bold text-slate-400 mr-1">Chọn nhanh:</span>
            ${ADMIN_SWATCH_COLORS_30.map(hex => `
              <button type="button" onclick="adminProActions.pickNewColorSwatch('${hex}')" title="${hex}"
                style="background:${hex}"
                class="w-5 h-5 rounded-full border ${pickedNewHex.toLowerCase() === hex.toLowerCase() ? 'ring-2 ring-slate-900 border-slate-900 scale-110' : 'border-black/15'} transition-transform cursor-pointer"></button>
            `).join('')}
          </div>
        </div>

        <div class="space-y-1.5">
          <div class="text-[10.5px] font-bold text-slate-500 uppercase tracking-wider">Địa điểm tùy chỉnh riêng (${customRules.length})</div>
          ${customRules.length > 0 ? `
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              ${customRules.map(r => `
                <div style="background:${r.color}" class="px-2.5 py-1.5 rounded-xl border border-black/10 flex items-center gap-2">
                  <input type="color" value="${r.color}" onchange="adminProActions.updateColorRule(${r._idx}, 'color', this.value)" class="w-6 h-6 rounded-full border cursor-pointer shrink-0 bg-transparent" />
                  <input type="text" value="${escapeHtml(r.keyword || '')}" oninput="adminProActions.updateColorRule(${r._idx}, 'keyword', this.value)" class="flex-1 min-w-0 px-2 py-1 rounded-lg bg-white/85 font-bold text-slate-900 text-[11px]" />
                  <button type="button" onclick="adminProActions.removeColorRule(${r._idx})" class="w-6 h-6 rounded-full bg-white/85 hover:bg-white text-rose-600 font-bold text-[10px] shrink-0">✕</button>
                </div>
              `).join('')}
            </div>
          ` : `<div class="text-[11px] text-slate-400 italic px-1">Chưa có địa điểm tùy chỉnh riêng.</div>`}
        </div>

        <div class="pt-2 border-t border-slate-100 space-y-2">
          <div class="text-[10.5px] font-bold text-slate-500 uppercase tracking-wider">Bảng màu mặc định (chạm để đổi màu hoặc sửa tên)</div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            ${defaultGroups.map(g => {
              const edited = allRules.find(r => r?.id === g.id);
              const curColor = edited ? edited.color : g.color;
              const curKw = edited ? edited.keyword : g.keyword;
              return `
                <div style="background:${curColor}" class="px-2.5 py-1.5 rounded-xl border border-black/10 flex items-center gap-2">
                  <input type="color" value="${curColor}" onchange="adminProActions.updateDefaultColorGroup('${g.id}', 'color', this.value, '${escapeHtml(g.keyword)}', '${g.color}')" class="w-6 h-6 rounded-full border cursor-pointer shrink-0 bg-transparent" />
                  ${g.isOther
                    ? `<span class="flex-1 px-2 py-1 rounded-lg bg-white/80 font-bold text-slate-700 text-[11px] truncate">${escapeHtml(g.keyword)}</span>`
                    : `<input type="text" value="${escapeHtml(curKw)}" oninput="adminProActions.updateDefaultColorGroup('${g.id}', 'keyword', this.value, '${escapeHtml(g.keyword)}', '${g.color}')" class="flex-1 min-w-0 px-2 py-1 rounded-lg bg-white/85 font-bold text-slate-900 text-[11px]" />`
                  }
                  ${edited ? `<button type="button" title="Khôi phục màu gốc" onclick="adminProActions.resetDefaultColorGroup('${g.id}')" class="w-6 h-6 rounded-full bg-white/85 hover:bg-white text-slate-700 flex items-center justify-center shrink-0">${ICONS.reset}</button>` : ''}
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
  const lockYear = Number(state.adminLockViewYear) || 2026;
  const trash = state.deletedShowsTrash || [];
  const bc = state.studioBroadcast || { enabled: false, text: '' };
  const curLogo = getAdminLogoSrc();

  return `
    <div class="space-y-4">
      <div class="bg-white rounded-2xl p-4 sm:p-5 border border-[#e9edf4] shadow-2xs space-y-3">
        <div>
          <div class="font-extrabold text-xs sm:text-sm tracking-tight text-slate-900">Logo thương hiệu Studio</div>
          <div class="text-[11px] text-slate-400 mt-0.5">Chọn ảnh logo mới từ máy để cập nhật ngay trên Header &amp; ứng dụng</div>
        </div>
        <div class="flex items-center gap-3 flex-wrap">
          <div class="w-12 h-12 rounded-2xl bg-[#f8f9fa] border border-[#e9edf4] flex items-center justify-center overflow-hidden shrink-0">
            <img src="${escapeHtml(curLogo)}" onerror="this.onerror=null;this.src='${FALLBACK_LOGO_SVG}'" alt="Logo" class="w-full h-full object-contain" />
          </div>
          <button type="button" onclick="adminProActions.triggerLogoUpload()" class="px-3.5 py-2 rounded-xl bg-slate-900 text-white font-bold text-xs inline-flex items-center gap-1.5">
            ${ICONS.upload}<span>Chọn ảnh logo mới</span>
          </button>
          ${state.customLogoDataUrl ? `<button type="button" onclick="adminProActions.resetLogoDefault()" class="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs inline-flex items-center gap-1.5">${ICONS.reset}<span>Dùng logo mặc định</span></button>` : ''}
          <input id="adm-logo-file-input" type="file" accept="image/*" onchange="adminProActions.handleLogoUpload(this)" class="hidden" />
        </div>
      </div>

      <div class="bg-white rounded-2xl p-4 sm:p-5 border border-[#e9edf4] shadow-2xs space-y-3">
        <div>
          <div class="font-extrabold text-xs sm:text-sm tracking-tight text-slate-900">Sao lưu &amp; Backup dữ liệu (.JSON)</div>
          <div class="text-[11px] text-slate-400 mt-0.5">Tải file backup toàn bộ shows, cấu hình, PIN &amp; màu sắc về máy hoặc nạp lại từ file .JSON</div>
        </div>
        <div class="flex flex-wrap gap-2">
          <button type="button" onclick="adminProActions.exportFullJsonBackup()" class="px-4 py-2 rounded-xl bg-[#38cab3] hover:bg-[#2eb8a2] text-white font-bold text-xs inline-flex items-center gap-1.5">
            ${ICONS.download}<span>Tải file Backup (.JSON)</span>
          </button>
          <button type="button" onclick="adminProActions.triggerRestoreJsonFile()" class="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs inline-flex items-center gap-1.5">
            ${ICONS.upload}<span>Khôi phục từ file (.JSON)</span>
          </button>
          <button type="button" onclick="adminProActions.copyFullJsonToClipboard()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs">Copy JSON</button>
          <input id="adm-restore-json-input" type="file" accept=".json,application/json" onchange="adminProActions.handleRestoreJsonFile(this)" class="hidden" />
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="bg-white rounded-2xl p-4 sm:p-5 border border-[#e9edf4] shadow-2xs space-y-2.5">
          <div class="font-extrabold text-xs sm:text-sm tracking-tight text-slate-900">Khóa bảo trì (Maintenance Mode)</div>
          <p class="text-[11px] text-slate-500">Bật khi cần khóa tạm quyền Nổ Show / sửa / xóa của thành viên để đối soát.</p>
          <button type="button" onclick="adminProActions.toggleMaintenanceMode()" class="px-4 py-2 rounded-xl font-bold text-white inline-flex items-center gap-1.5 ${state.readonlyMaintenanceMode ? 'bg-[#38cab3]' : 'bg-rose-600'}">
            ${state.readonlyMaintenanceMode ? `${ICONS.unlock}<span>Tắt khóa bảo trì</span>` : `${ICONS.lock}<span>Bật khóa bảo trì</span>`}
          </button>
        </div>

        <div class="bg-white rounded-2xl p-4 sm:p-5 border border-[#e9edf4] shadow-2xs space-y-2.5">
          <div class="font-extrabold text-xs sm:text-sm tracking-tight text-slate-900">Bật / Ẩn năm hiển thị</div>
          <p class="text-[11px] text-slate-500">Chọn các năm xuất hiện trên thanh chọn đầu ứng dụng.</p>
          <div class="flex flex-wrap gap-1.5">
            ${ALL_YEARS.map(yr => `<button type="button" onclick="adminProActions.toggleYear(${yr})" class="px-3.5 py-1 rounded-full font-bold border transition ${state.visibleYears.includes(yr) ? 'bg-[#38cab3] border-[#38cab3] text-white' : 'bg-[#f8f9fa] border-slate-200 text-slate-500'}">${yr}</button>`).join('')}
          </div>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="bg-white rounded-2xl p-4 sm:p-5 border border-[#e9edf4] shadow-2xs space-y-2.5">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="font-extrabold text-xs sm:text-sm tracking-tight text-slate-900">Khóa sổ tháng (${lockYear})</div>
            <div class="flex gap-1 bg-[#f4f6fa] p-0.5 rounded-full">
              ${ALL_YEARS.map(yr => `<button type="button" onclick="adminProActions.setLockViewYear(${yr})" class="px-2.5 py-0.5 rounded-full text-[10px] font-bold ${lockYear === yr ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'}">${yr}</button>`).join('')}
            </div>
          </div>
          <div class="grid grid-cols-6 gap-1.5">
            ${[1,2,3,4,5,6,7,8,9,10,11,12].map(m => {
              const locked = isYearMonthLocked(lockYear, m);
              return `<button type="button" onclick="adminProActions.toggleLockMonthAdmin(${m})" class="py-1.5 rounded-xl font-bold text-[10.5px] border inline-flex items-center justify-center gap-1 ${locked ? 'bg-rose-50 text-rose-600 border-rose-200' : 'bg-[#f8f9fa] text-slate-700 border-slate-200'}">${locked ? ICONS.lock : ICONS.unlock}<span>T${m}</span></button>`;
            }).join('')}
          </div>
        </div>

        <div class="bg-white rounded-2xl p-4 sm:p-5 border border-[#e9edf4] shadow-2xs space-y-2.5">
          <div class="flex items-center justify-between">
            <div class="font-extrabold text-xs sm:text-sm tracking-tight text-slate-900">Thông báo ghim đầu App</div>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${bc.enabled ? 'bg-[#38cab3]/15 text-[#0f766e]' : 'bg-slate-100 text-slate-500'}">${bc.enabled ? 'ĐANG PHÁT' : 'ĐANG TẮT'}</span>
          </div>
          <input id="adm-broadcast-inp" type="text" value="${escapeHtml(bc.text || '')}" placeholder="VD: Chốt bill CTP tháng trước ngày 03..." class="w-full px-3 py-2 rounded-xl bg-[#f8f9fa] border border-slate-200 font-semibold" />
          <div class="flex gap-2">
            <button type="button" onclick="adminProActions.publishBroadcast()" class="flex-1 py-2 rounded-xl bg-slate-900 text-white font-bold inline-flex items-center justify-center gap-1.5">
              ${ICONS.bell}<span>Lưu &amp; phát ngay</span>
            </button>
            ${bc.enabled ? `<button type="button" onclick="adminProActions.disableBroadcast()" class="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold">Tắt</button>` : ''}
          </div>
        </div>
      </div>

      <div class="bg-white rounded-2xl p-4 sm:p-5 border border-[#e9edf4] shadow-2xs space-y-2.5">
        <div class="font-extrabold text-xs sm:text-sm tracking-tight text-slate-900">Thùng rác khôi phục show đã xóa (${trash.length})</div>
        <div class="space-y-1.5 max-h-44 overflow-y-auto custom-scroll">
          ${trash.length === 0
            ? `<div class="text-slate-400">Thùng rác trống.</div>`
            : trash.map(sh => `
                <div class="p-2.5 rounded-xl bg-[#f8f9fa] border border-[#e9edf4] flex items-center justify-between gap-2">
                  <span class="font-bold truncate">${escapeHtml(sh.location)} <span class="font-mono text-slate-400">(${escapeHtml(formatDayMonth(sh.startDate))})</span></span>
                  <button type="button" onclick="adminProActions.restoreDeletedShow('${escapeHtml(sh.id)}')" class="px-3 py-1 rounded-lg bg-[#38cab3] text-white font-bold text-[10.5px] inline-flex items-center gap-1 shrink-0">
                    ${ICONS.reset}<span>Khôi phục</span>
                  </button>
                </div>
              `).join('')}
        </div>
      </div>
    </div>
  `;
}

export function renderAdminPortalHtml() {
  if (!state.isAdminMode) {
    return `
      <div style="padding-top: max(18px, env(safe-area-inset-top));" class="w-full h-[100dvh] bg-[#f4f6fa] text-slate-900 flex items-center justify-center p-4">
        <div class="w-full max-w-sm bg-white border border-[#e9edf4] rounded-2xl p-6 space-y-4 shadow-xl">
          <div class="flex items-center gap-2.5">
            <div class="w-9 h-9 rounded-xl bg-[#38cab3]/12 text-[#0f766e] flex items-center justify-center">
              ${ICONS.shield}
            </div>
            <div>
              <h2 class="font-black text-sm text-slate-900 uppercase tracking-tight">Studio Control</h2>
              <div class="text-[11px] text-slate-400">Đăng nhập quản trị hệ thống</div>
            </div>
          </div>
          ${state.adminLoginInput.error ? `<div class="text-rose-600 text-xs font-bold">${escapeHtml(state.adminLoginInput.error)}</div>` : ''}
          <input type="email" value="${escapeHtml(state.adminLoginInput.email)}" placeholder="Email Admin" oninput="state.adminLoginInput.email = this.value" class="w-full px-3.5 py-2.5 bg-[#f8f9fa] border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:border-[#38cab3] focus:outline-none" />
          <input type="password" value="${escapeHtml(state.adminLoginInput.password)}" placeholder="Mật khẩu Firebase Auth" oninput="state.adminLoginInput.password = this.value" class="w-full px-3.5 py-2.5 bg-[#f8f9fa] border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:border-[#38cab3] focus:outline-none" />
          <button type="button" onclick="appActions.submitBackendAdminLogin()" class="w-full bg-[#38cab3] hover:bg-[#2eb8a2] text-white font-bold py-2.5 rounded-xl text-xs transition">Đăng Nhập Quản Trị</button>
          <button type="button" onclick="appActions.exitBackendPortal()" class="w-full text-slate-400 hover:text-slate-700 text-xs py-1">← Quay lại Lịch Show</button>
        </div>
      </div>
    `;
  }

  const membersSorted = getSortedMembers();
  const filteredShows = getFilteredAdminShows();
  const curAdminTab = state.adminTab || 'overview';
  const curLogo = getAdminLogoSrc();

  const navGroups = [
    {
      heading: 'MAIN',
      items: [
        { id: 'overview', label: 'Tổng Quan', icon: ICONS.dashboard }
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
  if (curAdminTab === 'crew') bodyHtml = renderCrewTabHtml(membersSorted);
  else if (curAdminTab === 'pricing') bodyHtml = renderPricingAndColorsTabHtml();
  else if (curAdminTab === 'system') bodyHtml = renderSystemTabHtml();
  else bodyHtml = renderOverviewTabHtml(membersSorted, filteredShows);

  return `
    <div class="w-full h-[100dvh] bg-[#f8f9fa] text-slate-900 flex flex-col lg:flex-row overflow-hidden">
      <!-- NOWA VERTICAL LEFT SIDEBAR (DESKTOP) -->
      <aside class="hidden lg:flex w-60 shrink-0 bg-white border-r border-[#e9edf4] flex-col justify-between">
        <div class="p-4 space-y-5">
          <div class="flex items-center gap-2.5 px-2 pt-1 pb-3 border-b border-slate-100">
            <img src="${escapeHtml(curLogo)}" onerror="this.onerror=null;this.src='${FALLBACK_LOGO_SVG}'" alt="Action x Say" class="w-8 h-8 rounded-xl object-contain bg-slate-900 p-1 shrink-0" />
            <div class="min-w-0">
              <div class="font-black text-sm text-slate-900 tracking-tight truncate">STUDIO CONTROL</div>
              <div class="text-[10px] font-semibold text-[#0f766e] truncate">Action &amp; Say</div>
            </div>
          </div>

          <div class="space-y-4">
            ${navGroups.map(group => `
              <div class="space-y-1">
                <div class="px-3 pb-1 text-[10px] font-bold text-[#a3aed0] uppercase tracking-[0.14em]">${group.heading}</div>
                ${group.items.map(t => {
                  const isAct = curAdminTab === t.id;
                  return `
                    <button
                      type="button"
                      onclick="adminProActions.setAdminTab('${t.id}')"
                      class="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs transition ${
                        isAct
                          ? 'bg-[#38cab3]/10 text-[#0f766e] font-bold'
                          : 'text-[#4d5875] hover:bg-[#f8f9fa] hover:text-slate-900 font-medium'
                      }"
                    >
                      <span class="${isAct ? 'text-[#38cab3]' : 'text-[#7b8191]'} shrink-0">${t.icon}</span>
                      <span>${t.label}</span>
                    </button>
                  `;
                }).join('')}
              </div>
            `).join('')}
          </div>
        </div>

        <div class="p-4 border-t border-slate-100 space-y-2">
          <button type="button" onclick="adminProActions.exportFullJsonBackup()" class="w-full py-2 px-3 rounded-xl bg-[#f8f9fa] hover:bg-slate-100 border border-[#e9edf4] text-slate-800 font-bold text-xs flex items-center justify-center gap-1.5 transition">
            <span class="text-[#7b8191]">${ICONS.download}</span>
            <span>Backup JSON</span>
          </button>
          <button type="button" onclick="appActions.exitBackendPortal()" class="w-full py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition">
            <span>← Quay lại Lịch Show</span>
          </button>
        </div>
      </aside>

      <!-- MAIN RIGHT SHELL -->
      <div class="flex-1 min-w-0 min-h-0 flex flex-col">
        <header style="padding-top: max(10px, env(safe-area-inset-top));" class="bg-white border-b border-[#e9edf4] px-3.5 sm:px-6 pb-2.5 shrink-0 flex items-center justify-between gap-3">
          <div class="flex items-center gap-2.5 min-w-0">
            <img src="${escapeHtml(curLogo)}" onerror="this.onerror=null;this.src='${FALLBACK_LOGO_SVG}'" alt="Logo" class="lg:hidden w-8 h-8 rounded-xl object-contain bg-slate-900 p-1 shrink-0" />
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <h1 class="font-black text-sm sm:text-base text-slate-900 tracking-tight truncate">STUDIO CONTROL</h1>
                <span class="hidden sm:inline-flex px-2 py-0.5 rounded-full bg-[#38cab3]/12 text-[#0f766e] font-mono font-bold text-[10px]">
                  ${state.shows.length} Shows
                </span>
              </div>
              <p class="text-[10.5px] text-slate-400 hidden sm:block">Action Media x Say Studios • Hệ thống điều hành trung tâm</p>
            </div>
          </div>

          <div class="flex gap-1.5 shrink-0 flex-wrap justify-end">
            <button type="button" onclick="adminProActions.exportFullJsonBackup()" class="lg:hidden px-2.5 py-1.5 rounded-full bg-[#f8f9fa] border border-[#e9edf4] text-slate-800 font-bold text-[10.5px]">Backup</button>
            <button type="button" onclick="appActions.logoutAdminToNormalUser()" class="px-3 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200/80 font-bold text-[10.5px]">Đăng xuất Admin</button>
            <button type="button" onclick="appActions.exitBackendPortal()" class="px-3.5 py-1.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white font-bold text-[10.5px]">← Về App</button>
          </div>
        </header>

        <!-- MOBILE HORIZONTAL NAV PILLS -->
        <div class="lg:hidden bg-white border-b border-[#e9edf4] px-3 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          ${flatTabs.map(t => {
            const isAct = curAdminTab === t.id;
            return `
              <button
                type="button"
                onclick="adminProActions.setAdminTab('${t.id}')"
                class="px-3.5 py-1.5 rounded-full text-xs whitespace-nowrap inline-flex items-center gap-1.5 transition ${
                  isAct ? 'bg-[#38cab3]/15 text-[#0f766e] font-bold' : 'bg-[#f8f9fa] text-[#4d5875] font-medium'
                }"
              >
                <span class="${isAct ? 'text-[#38cab3]' : 'text-[#7b8191]'}">${t.icon}</span>
                <span>${t.label}</span>
              </button>
            `;
          }).join('')}
        </div>

        <div class="flex-1 min-h-0 overflow-y-auto custom-scroll p-3.5 sm:p-6 text-xs pb-16">
          <div class="max-w-7xl mx-auto">
            ${bodyHtml}
          </div>
        </div>
      </div>

      ${renderAdminInspectModalHtml()}
    </div>
  `;
}

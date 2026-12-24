import { doc, setDoc, updateDoc } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";
import { db, APP_ID } from '../config/firebase.js';
import { state, triggerRender } from '../state/store.js';
import { getMember, resolveDynamicLocationColor, showToast } from '../utils/helpers.js';
import { syncShowsToCloud } from './show.service.js';

// Giới hạn lưu trữ an toàn trên 1 document Firestore (~60KB cho 500 dòng log)
const MAX_ACTIVITY_LOGS = 500;
const MAX_TRASH_SHOWS = 50;

/**
 * Chuẩn hóa map lockedMonths trước khi ghi lên Cloud:
 * chỉ giữ lại các key đang thực sự khóa (true/1/'true'/'1'), loại bỏ hoàn toàn key đã mở khóa.
 */
function sanitizeLockedMonthsForCloud(raw) {
  if (Array.isArray(raw)) {
    return Array.from(new Set(raw.filter(Boolean).map(String)));
  }
  const clean = {};
  if (raw && typeof raw === 'object') {
    Object.entries(raw).forEach(([k, v]) => {
      if (v === true || v === 1 || v === '1' || v === 'true') {
        clean[k] = true;
      }
    });
  }
  return clean;
}

export async function pushAdminConfigToCloud() {
  if (!state.isAdminMode) return;
  const masterRef = doc(db, 'artifacts', APP_ID, 'public', 'data', 'app_single_doc', 'shows_master');
  const memberStylesMap = Object.fromEntries(
    (state.members || []).map(m => [m.id, { bg: m.bg, text: m.text, order: m.order }])
  );
  const cleanLockedMonths = sanitizeLockedMonthsForCloud(state.lockedMonths);
  state.lockedMonths = cleanLockedMonths;

  const payload = {
    visibleYears: state.visibleYears,
    lockedMonths: cleanLockedMonths,
    ctpRatesConfig: state.ctpRatesConfig,
    customColorRules: state.customColorRules,
    themeConfig: state.themeConfig,
    studioBroadcast: state.studioBroadcast,
    deletedShowsTrash: (state.deletedShowsTrash || []).slice(0, MAX_TRASH_SHOWS),
    activityLogs: (state.activityLogs || []).slice(0, MAX_ACTIVITY_LOGS),
    readonlyMaintenanceMode: Boolean(state.readonlyMaintenanceMode),
    memberStylesMap,
    updatedAt: Date.now()
  };

  // Dùng updateDoc để thay thế nguyên field lockedMonths (tránh Firestore deep-merge giữ lại tháng đã mở khóa)
  try {
    await updateDoc(masterRef, payload);
  } catch (err) {
    // Fallback tạo mới document nếu chưa tồn tại trên Firestore
    await setDoc(masterRef, payload, { merge: true });
  }
}

export async function logStudioActivity(actionText) {
  const now = new Date();
  const ts = now.getTime();
  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')} ${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}`;
  const actor = state.currentUserId ? getMember(state.currentUserId).name : 'Admin';

  if (!Array.isArray(state.activityLogs)) state.activityLogs = [];
  state.activityLogs.unshift({
    id: `log_${ts}`,
    ts,
    time,
    actor: state.isAdminMode ? `${actor} (Admin)` : actor,
    text: String(actionText || '').trim()
  });
  state.activityLogs = state.activityLogs.slice(0, MAX_ACTIVITY_LOGS);

  try {
    localStorage.setItem('as_activity_logs_2026', JSON.stringify(state.activityLogs));
  } catch (err) {
    console.warn('SAVE_LOGS_LOCAL_WARN:', err);
  }

  const masterRef = doc(db, 'artifacts', APP_ID, 'public', 'data', 'app_single_doc', 'shows_master');
  await setDoc(masterRef, { activityLogs: state.activityLogs }, { merge: true });
}

export async function applyColorsToAllShows() {
  let count = 0;
  (state.shows || []).forEach(sh => {
    if (!sh) return;
    const c = resolveDynamicLocationColor(sh.location, sh.partner);
    if (sh.color !== c) { sh.color = c; count++; }
  });
  await syncShowsToCloud();
  triggerRender();
  return count;
}

export async function saveOfficialLegalName(memberId, legalName) {
  if (!state.isAdminMode) return;
  if (!state.officialLegalNames || typeof state.officialLegalNames !== 'object') {
    state.officialLegalNames = {};
  }
  state.officialLegalNames[memberId] = String(legalName || '').trim().toUpperCase();
  try {
    localStorage.setItem('as_official_legal_names_2026', JSON.stringify(state.officialLegalNames));
  } catch {}
  const ref = doc(db, 'artifacts', APP_ID, 'public', 'data', 'studio_config', 'official_names');
  await setDoc(ref, { names: state.officialLegalNames, updatedAt: Date.now() }, { merge: true });
  showToast('✅ Đã lưu Họ tên xuất vé lên Cloud!');
}

export function exportFullJsonBackup() {
  const payload = {
    exportedAt: new Date().toISOString(),
    shows: state.shows,
    members: state.members,
    memberProfiles: state.memberProfiles,
    officialLegalNames: state.officialLegalNames,
    lockedMonths: state.lockedMonths,
    visibleYears: state.visibleYears,
    ctpRatesConfig: state.ctpRatesConfig,
    customColorRules: state.customColorRules,
    themeConfig: state.themeConfig,
    activityLogs: (state.activityLogs || []).slice(0, MAX_ACTIVITY_LOGS)
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `ActionSay_Backup_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  showToast('📦 Đã tải file Backup .JSON!');
}

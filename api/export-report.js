import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const DEFAULT_APP_ID = process.env.APP_ID || 'actionsay-studio-2026';

function initAdmin() {
  if (!getApps().length) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (!raw) throw new Error('Thiếu biến môi trường FIREBASE_SERVICE_ACCOUNT trên Vercel.');
    initializeApp({ credential: cert(JSON.parse(raw)) });
  }
  return { adminAuth: getAuth(), db: getFirestore() };
}

function escapeCsvCell(val) {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function extractYearFromDateStr(raw) {
  const s = String(raw || '').trim();
  const iso = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (iso) return Number(iso[1]);
  const dmy = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmy) return Number(dmy[3]);
  return 0;
}

function showMatchesYear(sh, targetYear) {
  if (!sh) return false;
  if (extractYearFromDateStr(sh.startDate) === targetYear) return true;
  if (extractYearFromDateStr(sh.endDate) === targetYear) return true;
  if (Array.isArray(sh.activeDates)) {
    return sh.activeDates.some(d => extractYearFromDateStr(d) === targetYear);
  }
  return false;
}

/**
 * Tự dò đúng APP_ID đang chứa shows_master nếu process.env.APP_ID chưa khớp Firestore thật
 */
async function resolveShowsMaster(db) {
  const defaultRef = db.doc(`artifacts/${DEFAULT_APP_ID}/public/data/app_single_doc/shows_master`);
  const defaultSnap = await defaultRef.get();
  if (defaultSnap.exists && Array.isArray(defaultSnap.data()?.shows) && defaultSnap.data().shows.length > 0) {
    return { appId: DEFAULT_APP_ID, masterSnap: defaultSnap };
  }

  try {
    const artifactDocs = await db.collection('artifacts').listDocuments();
    for (const artDoc of artifactDocs) {
      if (artDoc.id === DEFAULT_APP_ID) continue;
      const trySnap = await db.doc(`artifacts/${artDoc.id}/public/data/app_single_doc/shows_master`).get();
      if (trySnap.exists && Array.isArray(trySnap.data()?.shows) && trySnap.data().shows.length > 0) {
        return { appId: artDoc.id, masterSnap: trySnap };
      }
    }
  } catch (err) {
    console.warn('AUTO_RESOLVE_APP_ID_WARN:', err?.message || err);
  }

  return { appId: DEFAULT_APP_ID, masterSnap: defaultSnap };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const { adminAuth, db } = initAdmin();
    const authHeader = req.headers.authorization || '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!idToken) return res.status(401).json({ error: 'Thiếu token xác thực Admin.' });

    const decoded = await adminAuth.verifyIdToken(idToken);
    const email = String(decoded.email || '').toLowerCase();
    if (!email || email.endsWith('@actionsay.local')) {
      return res.status(403).json({ error: 'Chỉ tài khoản Admin mới có quyền xuất báo cáo.' });
    }

    const { year = new Date().getFullYear(), format = 'json' } = req.body || {};
    const targetYear = year === 'all' ? 'all' : (Number(year) || new Date().getFullYear());

    const { appId, masterSnap } = await resolveShowsMaster(db);
    const finColSnap = await db.collection(`artifacts/${appId}/public/data/show_finance`).get();

    const allShows = Array.isArray(masterSnap.data()?.shows) ? masterSnap.data().shows : [];
    const finMap = new Map();
    finColSnap.forEach(d => finMap.set(d.id, d.data() || {}));

    const yearShows = targetYear === 'all'
      ? allShows.filter(Boolean)
      : allShows.filter(sh => showMatchesYear(sh, targetYear));

    const rows = [];
    let totalClientPrice = 0;
    let totalDepositPaid = 0;
    let totalCrewCost = 0;

    for (const sh of yearShows) {
      const fin = finMap.get(sh.id) || {};
      const clientPrice = Number(fin.clientPrice) || 0;
      const depositPaid = Number(fin.depositPaid) || 0;
      const crewCostsMap = fin.crewCosts && typeof fin.crewCosts === 'object' ? fin.crewCosts : {};
      const crewCostSum = Object.values(crewCostsMap).reduce((s, v) => s + (Number(v) || 0), 0);

      totalClientPrice += clientPrice;
      totalDepositPaid += depositPaid;
      totalCrewCost += crewCostSum;

      rows.push({
        id: sh.id || '',
        startDate: sh.startDate || '',
        endDate: sh.endDate || sh.startDate || '',
        location: sh.location || '',
        partner: sh.hidePartner ? '[Ẩn]' : (sh.partner || ''),
        ownerId: sh.ownerId || '',
        status: sh.isCancelled ? 'cancelled' : (sh.isHold ? 'hold' : (fin.status || 'unpaid')),
        clientPrice,
        depositPaid,
        remainingDebt: Math.max(0, clientPrice - depositPaid),
        crewCostSum
      });
    }

    if (format === 'csv') {
      const headers = ['ID', 'NgayBatDau', 'NgayKetThuc', 'DiaDiem', 'DoiTac', 'ChuShow', 'TrangThai', 'BaoGia', 'DaThu', 'ConNo', 'ChiCTP'];
      const lines = [
        headers.join(','),
        ...rows.map(r => [
          r.id, r.startDate, r.endDate, r.location, r.partner, r.ownerId, r.status,
          r.clientPrice, r.depositPaid, r.remainingDebt, r.crewCostSum
        ].map(escapeCsvCell).join(','))
      ];
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('X-Resolved-App-Id', appId);
      return res.status(200).send('\uFEFF' + lines.join('\n'));
    }

    return res.status(200).json({
      ok: true,
      appId,
      year: targetYear,
      totalShowsInDb: allShows.length,
      count: rows.length,
      summary: {
        totalClientPrice,
        totalDepositPaid,
        totalRemainingDebt: Math.max(0, totalClientPrice - totalDepositPaid),
        totalCrewCost
      },
      rows
    });
  } catch (err) {
    console.error('EXPORT_REPORT_ERROR:', err);
    return res.status(500).json({ error: err?.message || 'Lỗi server khi xuất báo cáo.' });
  }
}

import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const APP_ID = process.env.APP_ID || 'actionsay-studio-2026';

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
    const targetYear = Number(year) || new Date().getFullYear();

    // Đọc song song shows_master và toàn bộ show_finance trong 2 lượt gọi (tránh N+1 timeout)
    const [masterSnap, finColSnap] = await Promise.all([
      db.doc(`artifacts/${APP_ID}/public/data/app_single_doc/shows_master`).get(),
      db.collection(`artifacts/${APP_ID}/public/data/show_finance`).get()
    ]);

    const allShows = Array.isArray(masterSnap.data()?.shows) ? masterSnap.data().shows : [];
    const finMap = new Map();
    finColSnap.forEach(d => finMap.set(d.id, d.data() || {}));

    const yearShows = allShows.filter(sh => {
      if (!sh || !sh.startDate) return false;
      return Number(String(sh.startDate).split('-')[0]) === targetYear;
    });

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
        id: sh.id,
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
      return res.status(200).send('\uFEFF' + lines.join('\n'));
    }

    return res.status(200).json({
      ok: true,
      year: targetYear,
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

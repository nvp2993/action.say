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
      return res.status(403).json({ error: 'Chỉ Admin mới có quyền chạy đối soát.' });
    }

    // Đọc song song 1 lượt để không bị N+1 timeout trên Vercel
    const [masterSnap, finColSnap] = await Promise.all([
      db.doc(`artifacts/${APP_ID}/public/data/app_single_doc/shows_master`).get(),
      db.collection(`artifacts/${APP_ID}/public/data/show_finance`).get()
    ]);

    const shows = Array.isArray(masterSnap.data()?.shows) ? masterSnap.data().shows : [];
    const finMap = new Map();
    finColSnap.forEach(d => finMap.set(d.id, d.data() || {}));

    const issues = [];
    for (const sh of shows) {
      if (!sh || !sh.id) continue;
      const memberIds = Array.isArray(sh.memberIds) ? sh.memberIds : [];
      const memberSet = new Set(memberIds);

      if (!sh.ownerId) {
        issues.push({ type: 'missing_owner', showId: sh.id, location: sh.location || '', date: sh.startDate || '' });
      }

      const fin = finMap.get(sh.id) || null;
      const crewCosts = fin?.crewCosts && typeof fin.crewCosts === 'object' ? fin.crewCosts : {};

      for (const [mid, cost] of Object.entries(crewCosts)) {
        if (Number(cost) > 0 && !memberSet.has(mid)) {
          issues.push({
            type: 'orphan_crew_cost',
            showId: sh.id,
            location: sh.location || '',
            memberId: mid,
            amount: Number(cost)
          });
        }
      }

      if (sh.isCancelled && fin && (Number(fin.clientPrice) > 0 || Object.values(crewCosts).some(v => Number(v) > 0))) {
        issues.push({
          type: 'cancelled_show_has_finance',
          showId: sh.id,
          location: sh.location || '',
          date: sh.startDate || ''
        });
      }
    }

    return res.status(200).json({
      ok: true,
      checkedShows: shows.length,
      issuesCount: issues.length,
      issues
    });
  } catch (err) {
    console.error('RECONCILE_FINANCE_ERROR:', err);
    return res.status(500).json({ error: err?.message || 'Lỗi server khi đối soát dữ liệu.' });
  }
}

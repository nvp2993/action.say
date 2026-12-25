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
      return res.status(403).json({ error: 'Chỉ tài khoản Admin mới có quyền lưu trữ năm.' });
    }

    const { year, dryRun = true } = req.body || {};
    const targetYear = Number(year);
    if (!targetYear || targetYear < 2000 || targetYear > 2100) {
      return res.status(400).json({ error: 'Năm lưu trữ không hợp lệ.' });
    }

    const masterRef = db.doc(`artifacts/${APP_ID}/public/data/app_single_doc/shows_master`);
    const snap = await masterRef.get();
    const data = snap.exists ? snap.data() : {};
    const allShows = Array.isArray(data.shows) ? data.shows : [];

    const archivedShows = allShows.filter(sh => Number(String(sh?.startDate || '').split('-')[0]) === targetYear);
    const keptShows = allShows.filter(sh => Number(String(sh?.startDate || '').split('-')[0]) !== targetYear);

    if (dryRun) {
      return res.status(200).json({
        ok: true,
        dryRun: true,
        year: targetYear,
        archivedCount: archivedShows.length,
        keptCount: keptShows.length
      });
    }

    const archiveId = `archive_${targetYear}_${Date.now()}`;
    await db
      .collection(`artifacts/${APP_ID}/public/data/archives_${targetYear}`)
      .doc(archiveId)
      .set({
        id: archiveId,
        year: targetYear,
        actor: email,
        archivedAt: Date.now(),
        count: archivedShows.length,
        shows: archivedShows
      });

    await masterRef.set({ shows: keptShows, updatedAt: Date.now() }, { merge: true });

    return res.status(200).json({
      ok: true,
      dryRun: false,
      archiveId,
      archivedCount: archivedShows.length,
      keptCount: keptShows.length
    });
  } catch (err) {
    console.error('ARCHIVE_YEAR_ERROR:', err);
    return res.status(500).json({ error: err?.message || 'Lỗi server khi lưu trữ năm.' });
  }
}
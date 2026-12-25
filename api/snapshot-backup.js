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
      return res.status(403).json({ error: 'Chỉ tài khoản Admin mới có quyền chụp snapshot.' });
    }

    const { reason = 'manual_snapshot' } = req.body || {};
    const masterRef = db.doc(`artifacts/${APP_ID}/public/data/app_single_doc/shows_master`);
    const snap = await masterRef.get();
    const data = snap.exists ? snap.data() : {};

    const shows = Array.isArray(data.shows) ? data.shows : [];
    const snapshotId = `snap_${Date.now()}`;
    const snapshotDoc = {
      id: snapshotId,
      reason: String(reason || 'manual_snapshot').slice(0, 120),
      actor: email,
      createdAt: Date.now(),
      showsCount: shows.length,
      lockedMonths: data.lockedMonths || {},
      visibleYears: data.visibleYears || [2026, 2027],
      shows
    };

    await db
      .collection(`artifacts/${APP_ID}/public/data/admin_snapshots`)
      .doc(snapshotId)
      .set(snapshotDoc);

    return res.status(200).json({
      ok: true,
      snapshotId,
      showsCount: shows.length,
      createdAt: snapshotDoc.createdAt
    });
  } catch (err) {
    console.error('SNAPSHOT_BACKUP_ERROR:', err);
    return res.status(500).json({ error: err?.message || 'Lỗi server khi tạo snapshot.' });
  }
}
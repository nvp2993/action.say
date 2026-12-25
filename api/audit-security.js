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
    if (!idToken) return res.status(401).json({ error: 'Thiếu token xác thực.' });

    const decoded = await adminAuth.verifyIdToken(idToken);
    const { eventType = 'sensitive_action', detail = '', targetMemberId = '' } = req.body || {};

    const ip =
      String(req.headers['x-forwarded-for'] || '')
        .split(',')[0]
        .trim() ||
      req.socket?.remoteAddress ||
      'unknown';
    const userAgent = String(req.headers['user-agent'] || '').slice(0, 220);

    const alertId = `sec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const record = {
      id: alertId,
      eventType: String(eventType).slice(0, 60),
      detail: String(detail).slice(0, 240),
      targetMemberId: String(targetMemberId).slice(0, 60),
      actorUid: decoded.uid,
      actorEmail: String(decoded.email || '').toLowerCase(),
      ip,
      userAgent,
      createdAt: Date.now()
    };

    await db
      .collection(`artifacts/${APP_ID}/public/data/security_alerts`)
      .doc(alertId)
      .set(record);

    return res.status(200).json({ ok: true, alertId, ip });
  } catch (err) {
    console.error('AUDIT_SECURITY_ERROR:', err);
    return res.status(500).json({ error: err?.message || 'Lỗi server khi ghi cảnh báo bảo mật.' });
  }
}
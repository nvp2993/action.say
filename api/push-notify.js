import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';

const APP_ID = process.env.APP_ID || 'actionsay-studio-2026';

function initAdmin() {
  if (!getApps().length) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (!raw) throw new Error('Thiếu biến môi trường FIREBASE_SERVICE_ACCOUNT trên Vercel.');
    initializeApp({ credential: cert(JSON.parse(raw)) });
  }
  return { adminAuth: getAuth(), db: getFirestore(), messaging: getMessaging() };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const { adminAuth, db, messaging } = initAdmin();
    const authHeader = req.headers.authorization || '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!idToken) return res.status(401).json({ error: 'Thiếu token xác thực.' });

    const decoded = await adminAuth.verifyIdToken(idToken);
    const { targetMemberIds = [], title = 'Action × Say', body = '', url = '/' } = req.body || {};

    const cleanBody = String(body || '').trim();
    if (!cleanBody) return res.status(400).json({ error: 'Thiếu nội dung thông báo.' });

    // Đọc danh sách FCM token đã lưu theo memberId trên Firestore
    const tokensSnap = await db.collection(`artifacts/${APP_ID}/public/data/fcm_tokens`).get();
    const targetSet = Array.isArray(targetMemberIds) && targetMemberIds.length > 0
      ? new Set(targetMemberIds.map(String))
      : null;

    const tokens = [];
    const docRefsByToken = new Map();

    tokensSnap.forEach(docSnap => {
      const data = docSnap.data() || {};
      const mid = String(data.memberId || docSnap.id || '');
      if (targetSet && !targetSet.has(mid)) return;
      const list = Array.isArray(data.tokens) ? data.tokens : (data.token ? [data.token] : []);
      list.forEach(t => {
        const tk = String(t || '').trim();
        if (tk && !docRefsByToken.has(tk)) {
          tokens.push(tk);
          docRefsByToken.set(tk, docSnap.ref);
        }
      });
    });

    if (!tokens.length) {
      return res.status(200).json({ ok: true, sent: 0, failed: 0, reason: 'Chưa có thiết bị nào đăng ký FCM token.' });
    }

    const response = await messaging.sendEachForMulticast({
      tokens,
      notification: {
        title: String(title || 'Action × Say').slice(0, 100),
        body: cleanBody.slice(0, 240)
      },
      webpush: {
        fcmOptions: { link: String(url || '/') }
      }
    });

    // Tự động dọn các token hết hạn / không còn hợp lệ
    const invalidTokens = [];
    response.responses.forEach((r, idx) => {
      if (!r.success) {
        const code = r.error?.code || '';
        if (code === 'messaging/registration-token-not-registered' || code === 'messaging/invalid-registration-token') {
          invalidTokens.push(tokens[idx]);
        }
      }
    });

    for (const tk of invalidTokens) {
      const ref = docRefsByToken.get(tk);
      if (ref) {
        try {
          await ref.set({ tokens: [], updatedAt: Date.now() }, { merge: true });
        } catch {}
      }
    }

    return res.status(200).json({
      ok: true,
      actor: String(decoded.email || '').toLowerCase(),
      sent: response.successCount,
      failed: response.failureCount,
      cleanedInvalidTokens: invalidTokens.length
    });
  } catch (err) {
    console.error('PUSH_NOTIFY_ERROR:', err);
    return res.status(500).json({ error: err?.message || 'Lỗi server khi gửi Push Notification.' });
  }
}
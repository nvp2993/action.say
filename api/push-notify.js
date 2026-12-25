import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';

const APP_ID = process.env.APP_ID || 'action-say-media-2026';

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
    const callerEmail = String(decoded.email || '').toLowerCase();
    const isAdmin = Boolean(callerEmail && !callerEmail.endsWith('@actionsay.local'));
    const callerMemberId = String(callerEmail.split('@')[0] || decoded.uid || '').trim().toLowerCase();

    const {
      action = 'send',
      token = '',
      targetMemberIds = [],
      title = 'Action × Say',
      body = '',
      url = '/'
    } = req.body || {};

    // 1. Lưu FCM token qua Server
    if (action === 'register_token') {
      const cleanToken = String(token || '').trim();
      if (!cleanToken) return res.status(400).json({ error: 'Thiếu FCM token.' });
      if (!callerMemberId) return res.status(400).json({ error: 'Không xác định được memberId.' });

      await db
        .collection(`artifacts/${APP_ID}/public/data/fcm_tokens`)
        .doc(callerMemberId)
        .set({
          memberId: callerMemberId,
          email: callerEmail,
          tokens: FieldValue.arrayUnion(cleanToken),
          updatedAt: Date.now()
        }, { merge: true });

      return res.status(200).json({
        ok: true,
        action: 'register_token',
        appId: APP_ID,
        memberId: callerMemberId
      });
    }

    // 2. Phân quyền: Admin được bắn toàn bộ; mọi thành viên đều được tự test và báo ekip liên quan
    const isSelfTest = action === 'test_self';
    const isCrewNotify = action === 'notify_crew';
    if (!isAdmin && !isSelfTest && !isCrewNotify) {
      return res.status(403).json({ error: 'Chỉ tài khoản Admin mới có quyền bắn Push toàn ekip.' });
    }

    const cleanBody = String(body || '').trim();
    if (!cleanBody) return res.status(400).json({ error: 'Thiếu nội dung thông báo.' });

    let effectiveTargets = null;
    if (isSelfTest) {
      effectiveTargets = [callerMemberId];
    } else if (isCrewNotify) {
      const normalizedTargets = Array.isArray(targetMemberIds)
        ? targetMemberIds
            .map(id => String(id || '').trim().toLowerCase())
            .filter(id => id && id !== callerMemberId)
        : [];
      effectiveTargets = [...new Set(normalizedTargets)];
      if (!effectiveTargets.length) {
        return res.status(200).json({
          ok: true,
          sent: 0,
          failed: 0,
          reason: 'Không có nhân sự liên quan khác để gửi thông báo.'
        });
      }
    } else if (Array.isArray(targetMemberIds) && targetMemberIds.length > 0) {
      effectiveTargets = [...new Set(
        targetMemberIds.map(id => String(id || '').trim().toLowerCase()).filter(Boolean)
      )];
    }

    const targetSet = effectiveTargets ? new Set(effectiveTargets) : null;
    const tokensSnap = await db.collection(`artifacts/${APP_ID}/public/data/fcm_tokens`).get();

    const tokens = [];
    const docRefsByToken = new Map();

    tokensSnap.forEach(docSnap => {
      const data = docSnap.data() || {};
      const mid = String(data.memberId || docSnap.id || '').trim().toLowerCase();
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
          await ref.update({
            tokens: FieldValue.arrayRemove(tk),
            updatedAt: Date.now()
          });
        } catch {}
      }
    }

    return res.status(200).json({
      ok: true,
      actor: callerEmail,
      sent: response.successCount,
      failed: response.failureCount,
      cleanedInvalidTokens: invalidTokens.length
    });
  } catch (err) {
    console.error('PUSH_NOTIFY_ERROR:', err);
    return res.status(500).json({ error: err?.message || 'Lỗi server khi gửi Push Notification.' });
  }
}

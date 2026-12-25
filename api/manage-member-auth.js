import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

function getAdminAuth() {
  if (!getApps().length) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (!raw) throw new Error('Thiếu biến môi trường FIREBASE_SERVICE_ACCOUNT trên Vercel.');
    initializeApp({ credential: cert(JSON.parse(raw)) });
  }
  return getAuth();
}

async function verifyAdminCaller(req, adminAuth) {
  const authHeader = req.headers.authorization || '';
  const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!idToken) return { ok: false, status: 401, error: 'Thiếu token xác thực Admin.' };

  const decoded = await adminAuth.verifyIdToken(idToken);
  const email = String(decoded.email || '').toLowerCase();
  if (!email || email.endsWith('@actionsay.local')) {
    return { ok: false, status: 403, error: 'Chỉ tài khoản Admin mới có quyền quản lý tài khoản nhân sự.' };
  }
  return { ok: true, callerEmail: email };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const adminAuth = getAdminAuth();
    const authCheck = await verifyAdminCaller(req, adminAuth);
    if (!authCheck.ok) return res.status(authCheck.status).json({ error: authCheck.error });

    const { action, memberId, defaultPin = '1234' } = req.body || {};
    const cleanId = String(memberId || '').trim().toLowerCase();
    const cleanPin = String(defaultPin || '').replace(/\D/g, '').slice(0, 4) || '1234';
    if (!cleanId) return res.status(400).json({ error: 'Thiếu memberId.' });

    const email = `${cleanId}@actionsay.local`;

    if (action === 'create') {
      const password = `AS2026#${cleanPin}`;
      try {
        const existing = await adminAuth.getUserByEmail(email);
        await adminAuth.updateUser(existing.uid, { disabled: false, password });
        return res.status(200).json({ ok: true, action: 'updated_existing', uid: existing.uid, email });
      } catch (err) {
        if (err?.code !== 'auth/user-not-found') throw err;
        const created = await adminAuth.createUser({ email, password, disabled: false });
        return res.status(200).json({ ok: true, action: 'created', uid: created.uid, email });
      }
    }

    if (action === 'disable' || action === 'enable') {
      const disabled = action === 'disable';
      try {
        const userRecord = await adminAuth.getUserByEmail(email);
        await adminAuth.updateUser(userRecord.uid, { disabled });
        return res.status(200).json({ ok: true, action, uid: userRecord.uid, email, disabled });
      } catch (err) {
        if (err?.code === 'auth/user-not-found') {
          return res.status(404).json({ error: `Chưa có tài khoản Auth (${email}) — hãy bấm Tạo Auth trước.` });
        }
        throw err;
      }
    }

    return res.status(400).json({ error: 'action không hợp lệ (chỉ hỗ trợ create | disable | enable).' });
  } catch (err) {
    console.error('MANAGE_MEMBER_AUTH_ERROR:', err);
    return res.status(500).json({ error: err?.message || 'Lỗi server khi quản lý Auth nhân sự.' });
  }
}

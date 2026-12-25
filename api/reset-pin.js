import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

function getAdminAuth() {
  if (!getApps().length) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (!raw) {
      throw new Error('Thiếu biến môi trường FIREBASE_SERVICE_ACCOUNT trên Vercel.');
    }
    const serviceAccount = JSON.parse(raw);
    initializeApp({ credential: cert(serviceAccount) });
  }
  return getAuth();
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const adminAuth = getAdminAuth();

    // 1. Xác thực người gọi phải đang đăng nhập Firebase Auth (tài khoản Admin thật)
    const authHeader = req.headers.authorization || '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!idToken) {
      return res.status(401).json({ error: 'Thiếu token xác thực Admin.' });
    }

    const decoded = await adminAuth.verifyIdToken(idToken);
    const callerEmail = String(decoded.email || '').toLowerCase();
    // Chặn tài khoản nhân sự thường (@actionsay.local) gọi API này
    if (!callerEmail || callerEmail.endsWith('@actionsay.local')) {
      return res.status(403).json({ error: 'Chỉ tài khoản Admin mới có quyền reset PIN.' });
    }

    // 2. Lấy memberId & pin mới (mặc định '1234')
    const { memberId, newPin = '1234' } = req.body || {};
    const cleanId = String(memberId || '').trim().toLowerCase();
    const cleanPin = String(newPin || '').replace(/\D/g, '').slice(0, 4);

    if (!cleanId) {
      return res.status(400).json({ error: 'Thiếu memberId.' });
    }
    if (cleanPin.length !== 4) {
      return res.status(400).json({ error: 'Mã PIN mới phải đủ 4 chữ số.' });
    }

    const targetEmail = `${cleanId}@actionsay.local`;
    const newPassword = `AS2026#${cleanPin}`;

    // 3. Cập nhật mật khẩu thật trên Firebase Auth (nếu chưa có user thì tự tạo mới luôn)
    try {
      const userRecord = await adminAuth.getUserByEmail(targetEmail);
      await adminAuth.updateUser(userRecord.uid, { password: newPassword });
    } catch (err) {
      if (err?.code === 'auth/user-not-found') {
        await adminAuth.createUser({ email: targetEmail, password: newPassword });
      } else {
        throw err;
      }
    }

    return res.status(200).json({
      ok: true,
      email: targetEmail,
      pin: cleanPin
    });
  } catch (err) {
    console.error('RESET_PIN_API_ERROR:', err);
    return res.status(500).json({ error: err?.message || 'Lỗi server khi reset PIN.' });
  }
}
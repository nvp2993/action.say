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

function getVietnamTodayIso() {
  const now = new Date();
  const vn = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return vn.toISOString().slice(0, 10);
}

function isShowOnDate(sh, iso) {
  if (!sh || sh.isCancelled || sh.isPersonalBusy) return false;
  if (Array.isArray(sh.activeDates) && sh.activeDates.length > 0) {
    return sh.activeDates.includes(iso);
  }
  const start = String(sh.startDate || '');
  const end = String(sh.endDate || start);
  return Boolean(start && start <= iso && end >= iso);
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { adminAuth, db, messaging } = initAdmin();

    // Cho phép gọi bằng CRON_SECRET (từ lịch Vercel) HOẶC bằng Firebase Admin idToken (khi Admin bấm test)
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const secret = process.env.CRON_SECRET || '';

    let authorized = false;
    if (secret && token === secret) {
      authorized = true;
    } else if (token) {
      try {
        const decoded = await adminAuth.verifyIdToken(token);
        const email = String(decoded.email || '').toLowerCase();
        if (email && !email.endsWith('@actionsay.local')) authorized = true;
      } catch {}
    } else if (!secret && req.headers['x-vercel-cron']) {
      authorized = true;
    }

    if (!authorized) {
      return res.status(401).json({ error: 'Unauthorized cron request' });
    }

    const todayIso = getVietnamTodayIso();
    const masterSnap = await db.doc(`artifacts/${APP_ID}/public/data/app_single_doc/shows_master`).get();
    const shows = Array.isArray(masterSnap.data()?.shows) ? masterSnap.data().shows : [];

    const todayShows = shows.filter(sh => isShowOnDate(sh, todayIso));
    const missingRoleShows = todayShows.filter(sh => {
      if (sh.isHold) return false;
      const crew = Array.isArray(sh.memberIds) ? sh.memberIds : [];
      return crew.length === 0 || crew.some(mid => !Array.isArray(sh.roles?.[mid]) || sh.roles[mid].filter(Boolean).length === 0);
    });
    const soonHolds = shows.filter(sh => sh && sh.isHold && !sh.isCancelled && !sh.isPersonalBusy && sh.startDate === todayIso);

    const summaryLines = [
      `Hôm nay (${todayIso}): ${todayShows.length} show.`,
      missingRoleShows.length ? `${missingRoleShows.length} show thiếu vai trò.` : '',
      soonHolds.length ? `${soonHolds.length} lịch giữ chỗ tới ngày.` : ''
    ].filter(Boolean);

    const webhookUrl = process.env.MORNING_BRIEF_WEBHOOK_URL;
    let webhookSent = false;
    if (webhookUrl) {
      try {
        const r = await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ date: todayIso, text: summaryLines.join(' '), todayShowsCount: todayShows.length })
        });
        webhookSent = r.ok;
      } catch {}
    }

    const tokensSnap = await db.collection(`artifacts/${APP_ID}/public/data/fcm_tokens`).get();
    const tokens = [];
    tokensSnap.forEach(d => {
      const data = d.data() || {};
      const list = Array.isArray(data.tokens) ? data.tokens : (data.token ? [data.token] : []);
      list.forEach(t => { if (t && !tokens.includes(String(t))) tokens.push(String(t)); });
    });

    let pushSent = 0;
    if (tokens.length > 0 && todayShows.length > 0) {
      const resp = await messaging.sendEachForMulticast({
        tokens,
        notification: {
          title: `Điểm danh ${todayIso}`,
          body: summaryLines.join(' ')
        }
      });
      pushSent = resp.successCount;
    }

    return res.status(200).json({
      ok: true,
      date: todayIso,
      todayShowsCount: todayShows.length,
      missingRoleCount: missingRoleShows.length,
      soonHoldsCount: soonHolds.length,
      webhookSent,
      pushSent
    });
  } catch (err) {
    console.error('MORNING_BRIEF_CRON_ERROR:', err);
    return res.status(500).json({ error: err?.message || 'Lỗi server khi chạy morning-brief.' });
  }
}

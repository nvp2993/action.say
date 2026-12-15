import { state } from '../state/store.js';
import { OWNER_STATUS_OPTIONS, CREW_CTP_STATUS_OPTIONS } from '../config/constants.js';
import { escapeHtml, getShowDays, getMember, formatCompactMoneyPlain } from '../utils/helpers.js';
import { getVisiblePartnerText } from '../services/show.service.js';
import { calculateOwnerShowMetrics, calculateCrewShowMetrics, getDefaultRateForTask, getMemberExtrasForShow, getCrewExtrasForOwnerShow } from '../services/finance.service.js';
import { renderUnifiedDateBarHtml } from './header.ui.js';

const DEBT_SVG = {
  wallet: `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/></svg>`,
  send: `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>`,
  save: `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>`,
  empty: `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/><path d="m14 14-4 4"/><path d="m10 14 4 4"/></svg>`,
  bolt: `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg>`
};

function shouldCountShowMoney(sh) {
  return !sh?.isHold || Boolean(sh?.countHoldForBilling);
}

function cleanHoldTitle(loc) {
  return String(loc || '').replace(/^⏳\s*GIỮ LỊCH:\s*/i, '').trim();
}

function parseDateParts(rawDate) {
  if (!rawDate) return null;
  if (rawDate instanceof Date && !Number.isNaN(rawDate.getTime())) {
    return {
      day: rawDate.getDate(),
      month: rawDate.getMonth() + 1,
      year: rawDate.getFullYear()
    };
  }
  const str = String(rawDate).trim();
  const isoMatch = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    return {
      year: Number(isoMatch[1]),
      month: Number(isoMatch[2]),
      day: Number(isoMatch[3])
    };
  }
  const dmyMatch = str.match(/^(\d{1,2})[-/](\d{1,2})(?:[-/](\d{2,4}))?/);
  if (dmyMatch) {
    return {
      day: Number(dmyMatch[1]),
      month: Number(dmyMatch[2]),
      year: dmyMatch[3] ? Number(dmyMatch[3]) : Number(state.selectedYear || new Date().getFullYear())
    };
  }
  const dt = new Date(str);
  if (!Number.isNaN(dt.getTime())) {
    return {
      day: dt.getDate(),
      month: dt.getMonth() + 1,
      year: dt.getFullYear()
    };
  }
  return null;
}

function formatShowDateRange(sh, days) {
  const start = parseDateParts(sh?.startDate);
  if (!start) return '';

  const totalDays = Math.max(1, Number(days || getShowDays(sh) || 1));
  let end = parseDateParts(sh?.endDate);

  if (!end) {
    const startObj = new Date(start.year, start.month - 1, start.day);
    startObj.setDate(startObj.getDate() + totalDays - 1);
    end = {
      day: startObj.getDate(),
      month: startObj.getMonth() + 1,
      year: startObj.getFullYear()
    };
  }

  const sameDay =
    totalDays <= 1 ||
    (start.day === end.day && start.month === end.month && start.year === end.year);

  if (sameDay) {
    return `${start.day}/${start.month}`;
  }

  if (start.month === end.month && start.year === end.year) {
    return `${start.day}-${end.day}/${start.month}`;
  }

  return `${start.day}/${start.month}-${end.day}/${end.month}`;
}

function isShowBodyExpanded(showId) {
  const collapsedMap = state.ownerCollapsedShowIds || {};
  if (collapsedMap && typeof collapsedMap === 'object' && collapsedMap[showId]) {
    return false;
  }
  return true;
}

function formatCleanStatusLabel(label) {
  return String(label || '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
    .replace(/Chủ Show\s*(trả)?/gi, 'trả')
    .replace(/\s+/g, ' ')
    .trim();
}

function getColoredStatusBtnClass(statusId, isActive) {
  const isSettled = statusId === 'settled';
  if (!isActive) {
    return 'bg-white hover:bg-[#f8f9fa] text-slate-600 border-[#eaedf1] font-medium';
  }
  if (isSettled) {
    return 'bg-[#38cab3]/14 text-[#1d8f7d] border-[#38cab3]/40 font-bold';
  }
  return 'bg-[#f7b731]/18 text-[#b46905] border-[#f7b731]/45 font-bold';
}

export function renderDebtTabHtml() {
  const uid = state.currentUserId;
  const curMem = getMember(uid);
  const hasDirty = Boolean(state.hasDirtyFinanceChanges);

  const prevCarryByBoss = new Map();
  let prevCarryCount = 0;
  let prevCarryAmount = 0;

  if (!state.ownerAllMonths && Number(state.ownerMonth) > 1) {
    (state.shows || []).forEach(sh => {
      if (!sh || sh.isCancelled || !sh.startDate) return;
      if (sh.ownerId !== uid && !(sh.memberIds || []).includes(uid)) return;
      const [y, m] = sh.startDate.split('-').map(Number);
      if (y !== state.selectedYear || !(m < Number(state.ownerMonth))) return;
      if (!shouldCountShowMoney(sh)) return;

      const isOwner = sh.ownerId === uid;
      const key = isOwner ? `self_owner:${uid}` : `boss:${sh.ownerId || 'unknown'}`;
      const bossName = isOwner ? `${curMem.name} (Chủ show)` : getMember(sh.ownerId).name;

      let pending = 0;
      let isUnsettled = false;
      if (isOwner) {
        const mObj = calculateOwnerShowMetrics(sh);
        if (mObj.rec.status !== 'settled' && mObj.remainingClientDebt > 0) {
          pending = mObj.remainingClientDebt;
          isUnsettled = true;
        }
      } else {
        const cm = calculateCrewShowMetrics(sh);
        if (!cm.isSettled && cm.pendingCtpDebt > 0) {
          pending = cm.pendingCtpDebt;
          isUnsettled = true;
        }
      }

      if (isUnsettled && pending > 0) {
        prevCarryCount++;
        prevCarryAmount += pending;
        if (!prevCarryByBoss.has(key)) {
          prevCarryByBoss.set(key, { key, name: bossName, isOwner, count: 0, amount: 0 });
        }
        const entry = prevCarryByBoss.get(key);
        entry.count++;
        entry.amount += pending;
      }
    });
  }

  const allInvolved = (state.shows || []).filter(sh => {
    if (!sh || sh.isCancelled || !sh.startDate) return false;
    if (sh.ownerId !== uid && !(sh.memberIds || []).includes(uid)) return false;
    const [y, m] = sh.startDate.split('-').map(Number);
    if (y !== state.selectedYear) return false;
    if (!state.ownerAllMonths && m !== state.ownerMonth) return false;
    return true;
  }).sort((a, b) => (a.startDate || '').localeCompare(b.startDate || ''));

  let ownerPriceSum = 0, ownerExpSum = 0, ownerProfitSum = 0, ownerUnpaidSum = 0;
  let crewBillSum = 0, crewExtraExpSum = 0, crewPocketSum = 0, crewUnpaidSum = 0;
  let settledNetSum = 0, settledClientPaidSum = 0, settledCrewPaidSum = 0, settledCount = 0;
  let unsettledClientDebtSum = 0, unsettledCrewDebtSum = 0, unsettledCount = 0;
  let cOwner = 0, cCrew = 0;

  allInvolved.forEach(sh => {
    const isOwner = sh.ownerId === uid;
    if (isOwner) cOwner++;
    else cCrew++;

    if (!shouldCountShowMoney(sh)) return;

    if (isOwner) {
      const m = calculateOwnerShowMetrics(sh);
      const isSettled = m.rec.status === 'settled';
      ownerPriceSum += m.clientPrice;
      ownerExpSum += m.totalExpense;
      ownerProfitSum += m.netProfit;
      ownerUnpaidSum += m.remainingClientDebt;

      if (isSettled) {
        settledCount++;
        settledNetSum += m.netProfit;
        settledClientPaidSum += m.clientPrice;
      } else {
        unsettledCount++;
        unsettledClientDebtSum += m.remainingClientDebt;
      }
    } else {
      const cm = calculateCrewShowMetrics(sh);
      const isSettled = cm.isSettled;
      crewBillSum += cm.grossCtp;
      crewExtraExpSum += cm.extraBillSum;
      crewPocketSum += cm.netPocket;
      crewUnpaidSum += cm.pendingCtpDebt;

      if (isSettled) {
        settledCount++;
        settledNetSum += cm.netPocket;
        settledCrewPaidSum += cm.grossCtp;
      } else {
        unsettledCount++;
        unsettledCrewDebtSum += cm.pendingCtpDebt;
      }
    }
  });

  const filterMode = state.ownerFilterStatus || 'all';
  const selectedBossKey = state.ownerBossFilterKey || 'all';
  const totalIncomeAll = ownerProfitSum + crewPocketSum;
  const totalUncollectedToWallet = unsettledClientDebtSum + unsettledCrewDebtSum;
  const hide = Boolean(state.hideMoneyMode);
  const fmtMoney = (n) => (hide ? '••••••đ' : `${Number(n || 0).toLocaleString('vi-VN')}đ`);
  const fmtCompact = (n) => (hide ? '••••đ' : formatCompactMoneyPlain(n));

  const bossMap = new Map();
  allInvolved.forEach(sh => {
    const isOwner = sh.ownerId === uid;
    const key = isOwner ? `self_owner:${uid}` : `boss:${sh.ownerId || 'unknown'}`;
    if (!bossMap.has(key)) {
      const carry = prevCarryByBoss.get(key);
      bossMap.set(key, {
        key,
        name: isOwner ? `${curMem.name} (Chủ show)` : getMember(sh.ownerId).name,
        isOwner,
        showCount: 0,
        unsettledCount: 0,
        billOrProfit: 0,
        pendingAmount: 0,
        prevCarryCount: carry ? carry.count : 0,
        prevCarryAmount: carry ? carry.amount : 0
      });
    }
    const g = bossMap.get(key);
    g.showCount++;
    if (!shouldCountShowMoney(sh)) return;

    if (isOwner) {
      const m = calculateOwnerShowMetrics(sh);
      g.billOrProfit += m.netProfit;
      if (m.rec.status !== 'settled') {
        g.unsettledCount++;
        g.pendingAmount += m.remainingClientDebt;
      }
    } else {
      const cm = calculateCrewShowMetrics(sh);
      g.billOrProfit += cm.grossCtp;
      if (!cm.isSettled) {
        g.unsettledCount++;
        g.pendingAmount += cm.pendingCtpDebt;
      }
    }
  });

  prevCarryByBoss.forEach((carry, key) => {
    if (!bossMap.has(key)) {
      bossMap.set(key, {
        key,
        name: carry.name,
        isOwner: carry.isOwner,
        showCount: 0,
        unsettledCount: 0,
        billOrProfit: 0,
        pendingAmount: 0,
        prevCarryCount: carry.count,
        prevCarryAmount: carry.amount
      });
    }
  });

  const bossSummaryList = Array.from(bossMap.values()).sort(
    (a, b) => (b.pendingAmount + b.prevCarryAmount) - (a.pendingAmount + a.prevCarryAmount) || b.showCount - a.showCount
  );
  const carryOnlyBossList = Array.from(prevCarryByBoss.values()).sort((a, b) => b.amount - a.amount);

  let statCards = [];
  if (filterMode === 'role_owner') {
    statCards = [
      { label: 'Doanh thu khách', val: fmtMoney(ownerPriceSum), wrapCls: 'bg-[#22252f] border-[#22252f] text-white', labelCls: 'text-slate-300', valCls: 'text-[#f7b731]' },
      { label: 'Tổng chi phí', val: fmtMoney(ownerExpSum), wrapCls: 'bg-white border-[#eaedf1] text-[#22252f]', labelCls: 'text-slate-400', valCls: 'text-[#dc2626]' },
      { label: 'Lãi ròng chủ show', val: `${ownerProfitSum >= 0 ? '+' : ''}${fmtMoney(ownerProfitSum)}`, wrapCls: 'bg-white border-[#eaedf1] text-[#22252f]', labelCls: 'text-slate-400', valCls: 'text-[#1d8f7d]' },
      { label: 'Khách còn nợ', val: fmtMoney(ownerUnpaidSum), wrapCls: 'bg-white border-[#eaedf1] text-[#22252f]', labelCls: 'text-slate-400', valCls: 'text-[#b46905]' }
    ];
  } else if (filterMode === 'role_crew') {
    statCards = [
      { label: 'Tổng bill CTP', val: fmtMoney(crewBillSum), wrapCls: 'bg-[#22252f] border-[#22252f] text-white', labelCls: 'text-slate-300', valCls: 'text-[#f7b731]' },
      { label: 'Chi phí phát sinh', val: fmtMoney(crewExtraExpSum), wrapCls: 'bg-white border-[#eaedf1] text-[#22252f]', labelCls: 'text-slate-400', valCls: 'text-[#22252f]' },
      { label: 'Thực nhận về', val: `${crewPocketSum >= 0 ? '+' : ''}${fmtMoney(crewPocketSum)}`, wrapCls: 'bg-white border-[#eaedf1] text-[#22252f]', labelCls: 'text-slate-400', valCls: 'text-[#1d8f7d]' },
      { label: 'CTP chưa nhận', val: fmtMoney(crewUnpaidSum), wrapCls: 'bg-white border-[#eaedf1] text-[#22252f]', labelCls: 'text-slate-400', valCls: 'text-[#b46905]' }
    ];
  } else if (filterMode === 'settled') {
    statCards = [
      { label: 'Đã nhận (ròng)', val: `${settledNetSum >= 0 ? '+' : ''}${fmtMoney(settledNetSum)}`, wrapCls: 'bg-[#22252f] border-[#22252f] text-white', labelCls: 'text-slate-300', valCls: 'text-[#5eead4]' },
      { label: 'Đã thu khách', val: fmtMoney(settledClientPaidSum), wrapCls: 'bg-white border-[#eaedf1] text-[#22252f]', labelCls: 'text-slate-400', valCls: 'text-[#22252f]' },
      { label: 'Đã nhận CTP', val: fmtMoney(settledCrewPaidSum), wrapCls: 'bg-white border-[#eaedf1] text-[#22252f]', labelCls: 'text-slate-400', valCls: 'text-[#1d8f7d]' },
      { label: 'Show hoàn tất', val: `${settledCount} show`, wrapCls: 'bg-white border-[#eaedf1] text-[#22252f]', labelCls: 'text-slate-400', valCls: 'text-[#22252f]' }
    ];
  } else if (filterMode === 'unsettled') {
    statCards = [
      { label: 'Tổng công nợ', val: fmtMoney(totalUncollectedToWallet), wrapCls: 'bg-[#22252f] border-[#22252f] text-white', labelCls: 'text-slate-300', valCls: 'text-rose-400' },
      { label: 'Nợ khách hàng', val: fmtMoney(unsettledClientDebtSum), wrapCls: 'bg-white border-[#eaedf1] text-[#22252f]', labelCls: 'text-slate-400', valCls: 'text-[#b46905]' },
      { label: 'Nợ CTP', val: fmtMoney(unsettledCrewDebtSum), wrapCls: 'bg-white border-[#eaedf1] text-[#22252f]', labelCls: 'text-slate-400', valCls: 'text-[#22252f]' },
      { label: 'Show chưa xong', val: `${unsettledCount} show`, wrapCls: 'bg-white border-[#eaedf1] text-[#22252f]', labelCls: 'text-slate-400', valCls: 'text-[#b46905]' }
    ];
  } else {
    statCards = [
      { label: 'Tổng thu nhập', val: `${totalIncomeAll >= 0 ? '+' : ''}${fmtMoney(totalIncomeAll)}`, wrapCls: 'bg-[#22252f] border-[#22252f] text-white', labelCls: 'text-slate-300', valCls: 'text-[#f7b731]' },
      { label: 'Lãi nhận khách', val: `${ownerProfitSum >= 0 ? '+' : ''}${fmtMoney(ownerProfitSum)}`, wrapCls: 'bg-white border-[#eaedf1] text-[#22252f]', labelCls: 'text-slate-400', valCls: 'text-[#22252f]' },
      { label: 'CTP đi làm', val: `${crewPocketSum >= 0 ? '+' : ''}${fmtMoney(crewPocketSum)}`, wrapCls: 'bg-white border-[#eaedf1] text-[#22252f]', labelCls: 'text-slate-400', valCls: 'text-[#1d8f7d]' },
      { label: 'Chưa thu về ví', val: fmtMoney(totalUncollectedToWallet), wrapCls: 'bg-white border-[#eaedf1] text-[#22252f]', labelCls: 'text-slate-400', valCls: 'text-[#dc2626]' }
    ];
  }

  const filtered = allInvolved.filter(sh => {
    const isOwner = sh.ownerId === uid;
    const bossKey = isOwner ? `self_owner:${uid}` : `boss:${sh.ownerId || 'unknown'}`;
    if (selectedBossKey !== 'all' && bossKey !== selectedBossKey) return false;
    const settled = isOwner ? calculateOwnerShowMetrics(sh).rec.status === 'settled' : calculateCrewShowMetrics(sh).isSettled;
    if (filterMode === 'role_owner') return isOwner;
    if (filterMode === 'role_crew') return !isOwner;
    if (filterMode === 'unsettled') return !settled;
    if (filterMode === 'settled') return settled;
    return true;
  });

  const taskKeys = ['quay', 'dung', 'chup', 'lamhinh', 'flycam', 'gimbal'];
  const taskLabels = { quay: 'Quay', dung: 'Dựng', chup: 'Chụp', lamhinh: 'Hình', flycam: 'Flycam', gimbal: 'Gimbal' };

  const segItemsHtml = [
    { id: 'all', label: `ALL (${allInvolved.length})` },
    { id: 'role_owner', label: `Chủ (${cOwner})` },
    { id: 'role_crew', label: `CTP (${cCrew})` },
    { id: 'unsettled', label: 'Chưa thu' },
    { id: 'settled', label: 'Đã xong' }
  ].map(f => `<button type="button" onclick="ownerActions.setFilterStatus('${f.id}')" class="as-ios-seg-item ${filterMode === f.id ? 'active' : ''}">${f.label}</button>`).join('');

  return `
    <div style="font-family: 'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, sans-serif;" class="flex-1 flex flex-col min-h-0 min-w-0 bg-[#f8f9fa] text-xs tabular-nums">
      <style>
        .as-debt-header-shell .as-debt-stat-card span,
        .as-debt-content-inner .as-debt-stat-card span {
          font-family: 'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, sans-serif !important;
          letter-spacing: 0 !important;
        }
      </style>

      <div class="as-debt-header-shell bg-white px-2.5 sm:px-3 py-1.5 sm:py-2 border-b border-[#eaedf1] shrink-0 space-y-1.5">
        <div class="as-debt-top-row flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5 min-w-0 text-[#22252f]">
            <span class="w-[3px] h-3.5 rounded-full bg-[#38cab3] shrink-0"></span>
            ${DEBT_SVG.wallet}
            <span class="as-debt-title font-bold text-xs uppercase tracking-tight truncate">CÔNG NỢ: ${escapeHtml(curMem.name)}</span>
          </div>
          <div class="as-ios-seg-bar as-debt-inline-seg hidden">${segItemsHtml}</div>
          <div class="as-debt-top-actions flex items-center gap-1.5 shrink-0">
            ${hasDirty ? `<button type="button" onclick="ownerActions.saveShowFinanceNow()" style="border-radius: 5px !important;" class="h-6 px-2.5 bg-[#f7b731] hover:bg-[#e5a620] text-[#22252f] text-[10px] font-bold inline-flex items-center gap-1 transition cursor-pointer">${DEBT_SVG.save}<span>LƯU</span></button>` : ''}
            <button type="button" onclick="ownerActions.openClientDebtBill()" style="border-radius: 5px !important;" class="as-debt-top-send-btn inline-flex items-center gap-1 h-6 px-2.5 bg-[#22252f] hover:bg-slate-800 text-[#f7b731] text-[10.5px] font-bold transition cursor-pointer">
              ${DEBT_SVG.send}
              <span>Gửi Phiếu Công Nợ</span>
            </button>
            <button type="button" onclick="appActions.toggleHideMoneyMode()" title="${hide ? 'Hiện tiền' : 'Ẩn tiền'}" aria-label="${hide ? 'Hiện tiền' : 'Ẩn tiền'}" style="border-radius: 5px !important;" class="as-debt-hide-btn as-hide-money-btn w-6 h-6 bg-[#f1f4f9] hover:bg-slate-200 border border-[#dce2ea] text-xs flex items-center justify-center text-[#22252f] transition cursor-pointer">
              ${hide
                ? `<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><path d="m1 1 22 22"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/></svg>`
                : `<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`
              }
            </button>
          </div>
        </div>
        <div class="as-debt-subbar space-y-1.5">
          <div class="as-ios-seg-bar as-debt-portrait-seg">${segItemsHtml}</div>
          <div class="as-debt-datebar-wrap">
            ${renderUnifiedDateBarHtml('owner')}
          </div>
        </div>
      </div>

      <div class="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)]">
        <aside class="hidden lg:flex flex-col gap-2.5 p-3 bg-[#f8f9fa] border-r border-[#eaedf1] overflow-y-auto custom-scroll">
          <div class="bg-white p-3 rounded-[6px] border border-[#eaedf1] space-y-2 text-[11px]">
            <div class="flex items-center justify-between gap-1">
              <span class="text-[10.5px] font-bold text-slate-500">Số show kỳ này</span>
              <span class="font-bold text-[#22252f]">${allInvolved.length} show</span>
            </div>
            <div class="grid grid-cols-2 gap-1.5 pt-0.5">
              <div class="px-2.5 py-1.5 rounded-[5px] bg-[#f8f9fa] border border-[#eaedf1] flex items-center justify-between">
                <span class="text-slate-500">Chủ show</span>
                <span class="font-bold text-[#22252f]">${cOwner}</span>
              </div>
              <div class="px-2.5 py-1.5 rounded-[5px] bg-[#f8f9fa] border border-[#eaedf1] flex items-center justify-between">
                <span class="text-slate-500">Đi CTP</span>
                <span class="font-bold text-[#1d8f7d]">${cCrew}</span>
              </div>
              <div class="px-2.5 py-1.5 rounded-[5px] bg-[#f8f9fa] border border-[#eaedf1] flex items-center justify-between">
                <span class="text-slate-500">Chưa xong</span>
                <span class="font-bold text-[#b46905]">${unsettledCount}</span>
              </div>
              <div class="px-2.5 py-1.5 rounded-[5px] bg-[#f8f9fa] border border-[#eaedf1] flex items-center justify-between">
                <span class="text-slate-500">Đã xong</span>
                <span class="font-bold text-[#1d8f7d]">${settledCount}</span>
              </div>
            </div>
          </div>

          <div class="bg-white p-3 rounded-[6px] border border-[#eaedf1] space-y-2">
            <div class="flex items-center justify-between gap-1">
              <span class="text-[10.5px] font-bold text-slate-500">Đối chiếu theo chủ show</span>
              ${selectedBossKey !== 'all' ? `
                <button type="button" onclick="ownerActions.setBossFilter('all')" class="text-[10.5px] font-bold text-[#1d8f7d] hover:underline cursor-pointer">Bỏ lọc</button>
              ` : `
                <span class="font-semibold text-[10px] text-slate-400">${bossSummaryList.length} chủ show</span>
              `}
            </div>

            <div class="space-y-1.5">
              ${bossSummaryList.length === 0 ? `
                <div class="text-[11px] text-slate-400 py-3 text-center">Không có dữ liệu trong kỳ</div>
              ` : bossSummaryList.map(g => {
                const isSelected = selectedBossKey === g.key;
                const combinedPending = g.pendingAmount + g.prevCarryAmount;
                return `
                  <button
                    type="button"
                    onclick="ownerActions.setBossFilter('${escapeHtml(g.key)}')"
                    class="w-full text-left p-2.5 rounded-[5px] border transition space-y-1 cursor-pointer ${
                      isSelected
                        ? 'bg-[#22252f] border-[#22252f] text-white'
                        : 'bg-[#f8f9fa] hover:bg-slate-100 border-[#eaedf1] text-[#22252f]'
                    }"
                  >
                    <div class="flex items-center justify-between gap-2 text-[11px]">
                      <span class="font-bold truncate">${escapeHtml(g.name)}</span>
                      <span class="text-[10px] font-semibold shrink-0 ${isSelected ? 'text-slate-300' : 'text-slate-500'}">${g.showCount} show${g.prevCarryCount > 0 ? ` + ${g.prevCarryCount} cũ` : ''}</span>
                    </div>
                    <div class="flex items-center justify-between gap-2 text-[10.5px]">
                      <span class="${isSelected ? 'text-[#f7b731]' : 'text-slate-600'}">
                        ${g.isOwner ? 'Lãi:' : 'Bill:'} <b>${fmtCompact(g.billOrProfit)}</b>
                      </span>
                      <span class="font-bold shrink-0 ${
                        combinedPending > 0
                          ? (isSelected ? 'text-rose-300' : 'text-[#dc2626]')
                          : (isSelected ? 'text-[#5eead4]' : 'text-[#1d8f7d]')
                      }">
                        ${combinedPending > 0 ? `Chờ ${fmtCompact(combinedPending)}` : 'Đã xong'}
                      </span>
                    </div>
                    ${g.prevCarryAmount > 0 ? `
                      <div class="text-[10px] ${isSelected ? 'text-amber-200' : 'text-[#b46905]'}">
                        Cộng dồn: +${fmtCompact(g.prevCarryAmount)} (${g.prevCarryCount} show)
                      </div>
                    ` : ''}
                  </button>
                `;
              }).join('')}
            </div>
          </div>

          <div class="bg-white p-3 rounded-[6px] border border-[#eaedf1] space-y-2 text-[11px]">
            <div class="flex items-center justify-between gap-1">
              <span class="text-[10.5px] font-bold text-slate-500">Công nợ cộng dồn</span>
              <span class="font-semibold text-[10px] text-slate-400">${state.ownerAllMonths ? `Cả năm ${state.selectedYear}` : `T1–T${Math.max(0, Number(state.ownerMonth) - 1)}`}</span>
            </div>
            ${(() => {
              const displayAmount = state.ownerAllMonths ? totalUncollectedToWallet : prevCarryAmount;
              const displayCount = state.ownerAllMonths ? unsettledCount : prevCarryCount;
              const displayList = state.ownerAllMonths
                ? bossSummaryList
                    .filter(g => g.pendingAmount > 0)
                    .map(g => ({ key: g.key, name: g.name, count: g.unsettledCount, amount: g.pendingAmount }))
                    .sort((a, b) => b.amount - a.amount)
                : carryOnlyBossList;

              if (displayAmount <= 0) {
                return `
                  <div class="text-[11px] text-[#1d8f7d] font-semibold py-2 px-2.5 rounded-[5px] bg-[#f8f9fa] border border-[#eaedf1]">
                    ${state.ownerAllMonths ? `Không có công nợ treo trong năm ${state.selectedYear}` : 'Không có công nợ cộng dồn từ tháng trước'}
                  </div>
                `;
              }

              return `
                <div class="space-y-1.5">
                  <div class="p-2.5 rounded-[5px] bg-[#fffbeb] border border-[#f7b731]/40 space-y-1">
                    <div class="flex items-center justify-between">
                      <span class="font-bold text-[#22252f]">${state.ownerAllMonths ? `Tổng treo cả năm ${state.selectedYear}` : 'Tổng treo từ tháng trước'}</span>
                      <span class="font-bold text-[#dc2626]">${fmtMoney(displayAmount)}</span>
                    </div>
                    <div class="flex items-center justify-between text-[10.5px] text-[#b46905]">
                      <span>${displayCount} show chưa hoàn tất</span>
                      ${!state.ownerAllMonths ? `<button type="button" onclick="ownerActions.toggleAllMonths()" class="font-bold text-[#1d8f7d] hover:underline cursor-pointer">Xem cả năm →</button>` : ''}
                    </div>
                  </div>
                  <div class="space-y-1">
                    ${displayList.map(c => `
                      <button
                        type="button"
                        onclick="ownerActions.setBossFilter('${escapeHtml(c.key)}')"
                        class="w-full flex items-center justify-between px-2.5 py-1.5 rounded-[5px] bg-[#f8f9fa] hover:bg-slate-100 border border-[#eaedf1] text-[10.5px] transition cursor-pointer"
                      >
                        <span class="font-semibold text-[#22252f] truncate">${escapeHtml(c.name)} <span class="text-slate-400 font-normal">(${c.count} show)</span></span>
                        <span class="font-bold text-[#dc2626] shrink-0">${fmtCompact(c.amount)}</span>
                      </button>
                    `).join('')}
                  </div>
                </div>
              `;
            })()}
          </div>

          ${hasDirty ? `
            <button type="button" onclick="ownerActions.saveShowFinanceNow()" class="w-full py-2.5 px-3 rounded-[5px] bg-[#22252f] hover:bg-slate-800 text-[#f7b731] font-bold text-xs inline-flex items-center justify-center gap-1.5 transition cursor-pointer">
              ${DEBT_SVG.save}<span>LƯU CÔNG NỢ LÊN CLOUD</span>
            </button>
          ` : ''}
        </aside>

        <div id="owner-debt-scroll-list" onscroll="window.asHandleLandscapeScroll && window.asHandleLandscapeScroll(this)" style="-webkit-overflow-scrolling: touch;" class="flex-1 min-h-0 overflow-y-auto custom-scroll px-2.5 sm:px-4 pb-4">
          <div class="as-debt-content-inner max-w-6xl mx-auto space-y-2.5 sm:space-y-3">
            <div class="as-debt-sidebar-col">
              <div onclick="appActions.toggleHideMoneyMode()" class="as-debt-stats-strip sticky top-0 z-20 grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2 bg-[#f8f9fa] -mx-2.5 sm:-mx-4 px-2.5 sm:px-4 pt-2 sm:pt-2.5 pb-1.5 sm:pb-2 border-b border-[#eaedf1] cursor-pointer">
                ${statCards.map(c => `
                  <div class="as-debt-stat-card px-2.5 sm:px-3 py-1.5 rounded-[6px] border transition ${c.wrapCls}">
                    <span class="text-[10px] font-bold block truncate ${c.labelCls}">${c.label}</span>
                    <span class="as-debt-stat-val font-bold text-xs sm:text-sm mt-0.5 block ${c.valCls}">${c.val}</span>
                  </div>
                `).join('')}
              </div>

              <div class="as-debt-side-actions hidden">
                <button type="button" onclick="ownerActions.openClientDebtBill()" class="w-full py-1.5 px-2 rounded-[5px] bg-[#22252f] hover:bg-slate-800 text-[#f7b731] font-bold text-[10px] inline-flex items-center justify-center gap-1">${DEBT_SVG.send}<span>Gửi Công Nợ</span></button>
                ${hasDirty ? `<button type="button" onclick="ownerActions.saveShowFinanceNow()" class="w-full py-1.5 px-2 rounded-[5px] bg-[#f7b731] text-[#22252f] font-bold text-[10px] inline-flex items-center justify-center gap-1">${DEBT_SVG.save}<span>LƯU</span></button>` : ''}
              </div>
            </div>

            <div class="as-debt-main-col min-w-0">
              ${filtered.length === 0 ? `
                <div class="text-center py-10 bg-white rounded-[6px] border border-[#eaedf1] mx-auto max-w-sm space-y-2.5 p-4">
                  <div class="w-10 h-10 mx-auto rounded-[5px] bg-[#f8f9fa] border border-[#eaedf1] text-slate-400 flex items-center justify-center">${DEBT_SVG.empty}</div>
                  <div class="as-debt-empty-msg text-[#22252f] font-bold text-xs">
                    Chưa có show nào trong danh mục lọc này (${unsettledCount} show chờ xử lý)
                  </div>
                  <div class="flex items-center justify-center gap-1.5">
                    <button type="button" onclick="appActions.openAddModal()" class="px-3.5 py-1.5 rounded-[5px] bg-[#38cab3] hover:bg-[#2eb8a2] text-white font-bold text-xs inline-flex items-center gap-1 cursor-pointer">${DEBT_SVG.bolt}<span>Nổ Show Lịch Chung</span></button>
                    <button type="button" onclick="ctpActions.openAddCustomShowModal()" class="px-3.5 py-1.5 rounded-[5px] bg-white text-[#22252f] border border-[#dce2ea] font-bold text-xs cursor-pointer">Note Show Ngoài</button>
                  </div>
                </div>
              ` : `
                <div class="as-debt-cards-grid grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 sm:gap-3 items-stretch">
                  ${filtered.map((sh) => {
                    const isOwner = sh.ownerId === uid;
                    const expanded = isShowBodyExpanded(sh.id);
                    const days = Math.max(1, Number(getShowDays(sh) || 1));
                    const dateLabel = formatShowDateRange(sh, days);
                    const partnerText = getVisiblePartnerText(sh);
                    const isCounted = shouldCountShowMoney(sh);
                    const displayLocation = sh.isHold ? cleanHoldTitle(sh.location) : sh.location;
                    const cardWrapCls = sh.isHold
                      ? 'bg-[#fffbeb] border border-[#f7b731] border-l-[3px] border-l-[#f7b731] rounded-[6px] p-3 space-y-2.5'
                      : 'bg-white rounded-[6px] border border-[#eaedf1] hover:border-[#dce2ea] p-3 space-y-2.5 transition-colors';

                    const holdBillingBarHtml = sh.isHold ? `
                      <div onclick="event.stopPropagation(); ctpActions.toggleHoldBilling('${sh.id}')" class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[5px] border cursor-pointer transition select-none ${
                        sh.countHoldForBilling
                          ? 'bg-[#38cab3]/12 border-[#38cab3]/40 text-[#1d8f7d]'
                          : 'bg-white border-[#f7b731]/50 text-[#b46905] hover:bg-[#fef3c7]/50'
                      }">
                        <span class="text-[10.5px] font-bold truncate">
                          ${sh.countHoldForBilling ? 'Đang tính tiền lịch giữ' : 'Tính tiền lịch giữ (0đ)'}
                        </span>
                        <div class="w-8 h-4 rounded-full p-0.5 transition-colors shrink-0 ${sh.countHoldForBilling ? 'bg-[#38cab3]' : 'bg-slate-300'}">
                          <div class="w-3 h-3 rounded-full bg-white transition-transform ${sh.countHoldForBilling ? 'translate-x-4' : 'translate-x-0'}"></div>
                        </div>
                      </div>
                    ` : '';

                    if (isOwner) {
                      const m = calculateOwnerShowMetrics(sh);
                      const crewMembers = (sh.memberIds || []).filter(mid => mid !== sh.ownerId);
                      const missingClient = Math.max(0, m.clientPrice - m.depositPaid);
                      const ownerExpList = Array.isArray(m.rec.otherExpenses) ? m.rec.otherExpenses : [];
                      const crewPaidExtras = getCrewExtrasForOwnerShow(sh.id, sh.ownerId);
                      const allExpList = [
                        ...ownerExpList.map(ex => ({ ...ex, _source: 'owner' })),
                        ...crewPaidExtras.map(ex => ({ ...ex, _source: 'crew_ctp' }))
                      ];
                      const otherExpSum = allExpList.reduce((s, ex) => s + (Number(ex.amount) || 0), 0);

                      return `
                        <article id="debt-show-card-${escapeHtml(sh.id)}" class="${cardWrapCls} flex flex-col justify-between min-w-0">
                          <div class="space-y-2.5">
                            <div onclick="ownerActions.toggleExpandShow('${sh.id}')" class="flex items-start justify-between gap-2 min-h-[46px] -mx-1 -mt-1 px-2.5 py-2 rounded-[5px] cursor-pointer ${sh.isHold ? 'bg-[#fef3c7]/70 border-b border-[#f7b731]/40' : 'bg-[#f8f9fa] border-b border-[#eaedf1]'}">
                              <div class="min-w-0 flex-1">
                                <div class="flex items-center gap-1.5 text-[10.5px] text-slate-500 whitespace-nowrap overflow-hidden">
                                  <span class="font-bold text-[#1d8f7d] shrink-0">${dateLabel}</span>
                                  <span>•</span>
                                  <span class="font-semibold text-slate-600 shrink-0">${days}n</span>
                                  <span>•</span>
                                  <span class="font-bold text-[#22252f] truncate">Chủ show</span>
                                </div>
                                <h4 class="font-bold text-[#22252f] text-xs sm:text-[13px] mt-1 truncate" title="${escapeHtml(displayLocation)}${partnerText ? ` (${escapeHtml(partnerText)})` : ''}">
                                  ${escapeHtml(displayLocation)}${partnerText ? ` <span class="text-slate-500 font-normal text-[11px]">(${escapeHtml(partnerText)})</span>` : ''}
                                </h4>
                              </div>
                              <div class="text-right shrink-0">
                                <span class="text-[10px] font-semibold text-slate-400 block">${isCounted ? 'Tổng show' : 'Tạm giữ'}</span>
                                <span class="text-sm font-bold tracking-tight ${isCounted ? 'text-[#1d8f7d]' : 'text-slate-400'} block">${isCounted ? `${m.netProfit >= 0 ? '+' : ''}${fmtMoney(m.netProfit)}` : '0đ'}</span>
                              </div>
                            </div>

                            ${holdBillingBarHtml}

                            ${expanded ? `
                              <div class="space-y-2.5">
                                <div class="grid grid-cols-3 gap-1 p-0.5 rounded-[5px] bg-[#f8f9fa] border border-[#eaedf1]">
                                  ${OWNER_STATUS_OPTIONS.map(s => `<button type="button" onclick="ownerActions.setStatus('${sh.id}', '${s.id}')" class="py-1 px-1.5 rounded-[4px] text-[10px] border truncate transition cursor-pointer ${getColoredStatusBtnClass(s.id, m.rec.status === s.id)}">${escapeHtml(formatCleanStatusLabel(s.label))}</button>`).join('')}
                                </div>

                                <div class="space-y-1">
                                  <div class="grid grid-cols-2 gap-1.5">
                                    <div class="h-7 px-2.5 bg-[#f8f9fa] border border-[#dce2ea] focus-within:border-[#38cab3] focus-within:bg-white rounded-[5px] flex items-center justify-between gap-1.5 min-w-0">
                                      <span class="text-[10px] font-bold text-slate-500 shrink-0">Báo giá</span>
                                      <input
                                        type="tel"
                                        inputmode="numeric"
                                        value="${m.clientPrice ? m.clientPrice.toLocaleString('vi-VN') : ''}"
                                        onfocus="state.isTypingFinanceInput = true;"
                                        oninput="ownerActions.handleMoneyInput('${sh.id}', 'clientPrice', this)"
                                        onblur="ownerActions.finishMoneyInput('${sh.id}', 'clientPrice', this)"
                                        placeholder="0"
                                        class="flex-1 min-w-0 bg-transparent font-bold text-[#22252f] text-right text-[11px] focus:outline-none"
                                      />
                                    </div>
                                    <div class="h-7 px-2.5 bg-[#f8f9fa] border border-[#dce2ea] focus-within:border-[#38cab3] focus-within:bg-white rounded-[5px] flex items-center justify-between gap-1.5 min-w-0">
                                      <span class="text-[10px] font-bold text-slate-500 shrink-0">Đã cọc</span>
                                      <input
                                        type="tel"
                                        inputmode="numeric"
                                        value="${m.depositPaid ? m.depositPaid.toLocaleString('vi-VN') : ''}"
                                        onfocus="state.isTypingFinanceInput = true;"
                                        oninput="ownerActions.handleMoneyInput('${sh.id}', 'depositPaid', this)"
                                        onblur="ownerActions.finishMoneyInput('${sh.id}', 'depositPaid', this)"
                                        placeholder="0"
                                        class="flex-1 min-w-0 bg-transparent font-bold text-[#1d8f7d] text-right text-[11px] focus:outline-none"
                                      />
                                    </div>
                                  </div>
                                  ${m.rec.status !== 'settled' && missingClient > 0 ? `
                                    <div class="flex justify-end px-1">
                                      <span class="text-[10px] font-bold text-[#dc2626]">Khách còn thiếu: ${missingClient.toLocaleString('vi-VN')}đ</span>
                                    </div>
                                  ` : ''}
                                </div>

                                <div class="space-y-1.5">
                                  <div class="flex items-center justify-between gap-2">
                                    <span class="text-[10.5px] font-semibold text-slate-400">Dự kiến chi CTP (${crewMembers.length})</span>
                                    ${crewMembers.length > 0 ? `
                                      <button
                                        type="button"
                                        onclick="ownerActions.toggleAllCrewRowsForShow('${sh.id}', '${crewMembers.join(',')}')"
                                        class="text-[10px] font-bold text-[#1d8f7d] hover:underline cursor-pointer"
                                      >
                                        ${crewMembers.some(mid => !state.ownerExpandedCrewRows?.[`${sh.id}_${mid}`]) ? 'Mở tất cả' : 'Thu gọn hết'}
                                      </button>
                                    ` : ''}
                                  </div>

                                  ${crewMembers.length === 0 ? `
                                    <div class="text-[11px] text-slate-400 py-0.5">Không có nhân sự CTP đi cùng</div>
                                  ` : `
                                    <div class="divide-y divide-[#eaedf1] rounded-[5px] bg-[#f8f9fa] border border-[#eaedf1] overflow-hidden">
                                      ${crewMembers.map(mid => {
                                        const mem = getMember(mid);
                                        const memCost = Number(m.rec.crewCosts?.[mid]) || 0;
                                        const memTasks = m.rec.crewTasks?.[mid] || {};
                                        const activeTaskSummary = taskKeys
                                          .filter(tk => memTasks[tk] !== undefined && memTasks[tk] !== null)
                                          .map(tk => `${taskLabels[tk]} ${formatCompactMoneyPlain(memTasks[tk])}`)
                                          .join(' • ');
                                        const roleHint = (sh.roles?.[mid] || []).join(', ');
                                        const isCrewOpen = Boolean(state.ownerExpandedCrewRows?.[`${sh.id}_${mid}`]);

                                        return `
                                          <div class="px-2.5 py-1.5 space-y-1.5">
                                            <div
                                              onclick="ownerActions.toggleCrewRowExpand('${sh.id}', '${mid}')"
                                              class="flex items-center justify-between gap-2 cursor-pointer select-none"
                                            >
                                              <div class="min-w-0 flex-1 flex items-center gap-1.5">
                                                <span class="font-bold text-[#22252f] text-[11px] shrink-0">${escapeHtml(mem.name)}</span>
                                                <span class="text-[10px] truncate ${activeTaskSummary ? 'text-[#1d8f7d] font-semibold' : 'text-slate-400'}">
                                                  ${activeTaskSummary ? escapeHtml(activeTaskSummary) : (roleHint ? `(${escapeHtml(roleHint)})` : 'Chưa chọn')}
                                                </span>
                                              </div>
                                              <div class="flex items-center gap-1.5 shrink-0">
                                                <span class="font-bold text-[11px] ${memCost > 0 ? 'text-[#22252f]' : 'text-slate-400'}">${formatCompactMoneyPlain(memCost)}</span>
                                                <span class="w-5 h-5 rounded-[4px] bg-white border border-[#dce2ea] text-[9px] font-bold text-slate-600 flex items-center justify-center">
                                                  ${isCrewOpen ? '▲' : '✎'}
                                                </span>
                                              </div>
                                            </div>

                                            ${isCrewOpen ? `
                                              <div class="grid grid-cols-3 gap-1 pt-0.5">
                                                ${taskKeys.map(tk => {
                                                  const active = memTasks[tk] !== undefined && memTasks[tk] !== null;
                                                  const tVal = active ? memTasks[tk] : getDefaultRateForTask(tk, sh);
                                                  return `
                                                    <div class="h-6 rounded-[5px] border px-1.5 flex items-center justify-between gap-1 transition min-w-0 ${
                                                      active
                                                        ? 'bg-[#38cab3]/12 border-[#38cab3] text-[#22252f]'
                                                        : 'bg-white hover:bg-slate-100 border-[#eaedf1] text-slate-600'
                                                    }">
                                                      <button type="button" onclick="ownerActions.toggleOwnerCrewTask('${sh.id}', '${mid}', '${tk}')" class="text-left text-[10px] truncate cursor-pointer ${active ? 'text-[#1d8f7d] font-bold shrink-0' : 'text-slate-600 font-medium w-full'}">
                                                        ${taskLabels[tk]}
                                                      </button>
                                                      ${active ? `
                                                        <input
                                                          type="text"
                                                          inputmode="decimal"
                                                          value="${formatCompactMoneyPlain(tVal)}"
                                                          onfocus="state.isTypingFinanceInput=true;this.value='${Number(tVal || 0) || ''}';this.select();"
                                                          oninput="ownerActions.handleOwnerCrewTaskInput('${sh.id}', '${mid}', '${tk}', this)"
                                                          onblur="ownerActions.finishOwnerCrewTaskInput('${sh.id}', '${mid}', '${tk}', this)"
                                                          class="flex-1 min-w-0 bg-transparent text-right font-bold text-[10px] text-[#22252f] focus:outline-none"
                                                        />
                                                      ` : ''}
                                                    </div>
                                                  `;
                                                }).join('')}
                                              </div>
                                            ` : ''}
                                          </div>
                                        `;
                                      }).join('')}
                                    </div>
                                  `}
                                </div>

                                <div class="space-y-1.5">
                                  <div class="flex items-center justify-between gap-2">
                                    <div class="flex items-center gap-2 flex-wrap">
                                      <span class="text-[10.5px] font-semibold text-slate-400">Phát sinh</span>
                                      ${allExpList.length > 0 ? `
                                        <span id="debt-show-other-sum-${sh.id}" class="font-bold text-[10.5px] text-[#dc2626]">
                                          ${otherExpSum.toLocaleString('vi-VN')}đ
                                        </span>
                                      ` : ''}
                                    </div>
                                    <button type="button" onclick="ownerActions.addOwnerExpense('${sh.id}')" class="px-2 py-0.5 rounded-[5px] bg-[#f1f4f9] hover:bg-slate-200 border border-[#dce2ea] text-[#22252f] text-[10px] font-semibold transition cursor-pointer">+ Thêm chi</button>
                                  </div>

                                  ${allExpList.length === 0 ? `
                                    <div class="text-[11px] text-slate-400 py-0.5">Không có phát sinh</div>
                                  ` : `
                                    <ul class="divide-y divide-[#eaedf1]">
                                      ${allExpList.map((ex, exIdx) => {
                                        const isCrewCtpItem = ex._source === 'crew_ctp';
                                        const payerName = ex.payerId && ex.payerId !== sh.ownerId ? getMember(ex.payerId).name : '';
                                        const rowKey = `${sh.id}_${ex.id || exIdx}`;
                                        const isEditingRow = !isCrewCtpItem && state.ownerEditingExpenseKey === rowKey;
                                        if (isEditingRow) {
                                          return `
                                            <li class="py-1 flex items-center gap-1.5">
                                              <div class="flex-1 min-w-0 flex items-center gap-1 p-1 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea]">
                                                <input
                                                  id="debt-exp-name-${escapeHtml(rowKey)}"
                                                  type="text"
                                                  value="${escapeHtml(ex.name || '')}"
                                                  oninput="ownerActions.saveOwnerExpenseField('${sh.id}', ${exIdx}, 'name', this, '${escapeHtml(ex.id || '')}')"
                                                  onkeydown="if(event.key==='Enter'){event.preventDefault();ownerActions.finishEditOwnerExpense();}"
                                                  placeholder="Khoản chi..."
                                                  class="flex-1 min-w-0 h-6 px-2 bg-white border border-[#dce2ea] rounded-[4px] text-[11px] font-semibold text-[#22252f] focus:outline-none focus:border-[#38cab3]"
                                                />
                                                <input
                                                  type="text"
                                                  inputmode="decimal"
                                                  value="${ex.amount ? Number(ex.amount) : ''}"
                                                  oninput="ownerActions.saveOwnerExpenseField('${sh.id}', ${exIdx}, 'amount', this, '${escapeHtml(ex.id || '')}')"
                                                  onkeydown="if(event.key==='Enter'){event.preventDefault();ownerActions.finishEditOwnerExpense();}"
                                                  placeholder="Số tiền"
                                                  class="w-20 sm:w-24 shrink-0 h-6 px-2 bg-white border border-[#dce2ea] rounded-[4px] text-[11px] font-bold text-[#dc2626] text-right focus:outline-none focus:border-[#38cab3]"
                                                />
                                              </div>
                                              <button
                                                type="button"
                                                onclick="ownerActions.finishEditOwnerExpense()"
                                                title="Xong"
                                                class="px-1 text-[#1d8f7d] hover:text-emerald-800 font-bold text-xs shrink-0 transition cursor-pointer"
                                              >Lưu</button>
                                              <button
                                                type="button"
                                                onclick="ownerActions.removeOwnerExpense('${sh.id}', ${exIdx}, '${escapeHtml(ex.id || '')}')"
                                                title="Xóa khoản chi"
                                                class="px-1 text-slate-400 hover:text-[#dc2626] font-bold text-xs shrink-0 transition cursor-pointer"
                                              >✕</button>
                                            </li>
                                          `;
                                        }

                                        return `
                                          <li class="flex items-center justify-between gap-1.5 py-1">
                                            <div class="flex items-center gap-1.5 min-w-0 flex-1 text-[11px]">
                                              <span class="font-semibold text-[#22252f] truncate">${escapeHtml(ex.name || 'Khoản phát sinh')}</span>
                                              ${payerName ? `<span class="text-[10px] text-slate-500 shrink-0">(${escapeHtml(payerName)})</span>` : ''}
                                              <span class="text-slate-300 shrink-0">—</span>
                                              <span class="font-bold text-[#dc2626] shrink-0">${Number(ex.amount || 0).toLocaleString('vi-VN')}đ</span>
                                            </div>
                                            ${isCrewCtpItem ? `
                                              <span class="px-1.5 py-0.5 rounded-[4px] bg-[#38cab3]/14 text-[#1d8f7d] text-[10px] font-bold shrink-0">Ứng CTP</span>
                                            ` : `
                                              <div class="flex items-center gap-0.5 shrink-0">
                                                <button
                                                  type="button"
                                                  onclick="ownerActions.startEditOwnerExpense('${escapeHtml(rowKey)}', '${sh.id}', '${escapeHtml(ex.id || '')}')"
                                                  class="px-1.5 py-0.5 rounded-[4px] text-[10px] font-semibold text-slate-500 hover:text-[#22252f] hover:bg-slate-100 transition cursor-pointer"
                                                >Sửa</button>
                                                <button
                                                  type="button"
                                                  onclick="ownerActions.removeOwnerExpense('${sh.id}', ${exIdx}, '${escapeHtml(ex.id || '')}')"
                                                  title="Xóa khoản chi"
                                                  class="w-5 h-5 rounded-[4px] text-slate-400 hover:text-[#dc2626] hover:bg-rose-50 font-bold text-[10px] flex items-center justify-center transition cursor-pointer"
                                                >✕</button>
                                              </div>
                                            `}
                                          </li>
                                        `;
                                      }).join('')}
                                    </ul>
                                  `}
                                </div>
                              </div>
                            ` : ''}
                          </div>

                          ${expanded ? `
                            <div class="pt-2 border-t ${sh.isHold ? 'border-[#f7b731]/40' : 'border-[#eaedf1]'} space-y-2">
                              <div class="flex items-center justify-between text-xs">
                                <div>
                                  <span class="text-[10px] font-semibold text-slate-400 block">Tổng chi</span>
                                  <span id="debt-show-total-exp-${sh.id}" class="font-bold text-[#dc2626]">${m.totalExpense.toLocaleString('vi-VN')}đ</span>
                                </div>
                                <div class="text-right">
                                  <span class="text-[10px] font-semibold text-slate-400 block">Lãi chủ show</span>
                                  <span id="debt-show-net-profit-${sh.id}" class="text-sm font-bold text-[#1d8f7d]">${m.netProfit >= 0 ? '+' : ''}${m.netProfit.toLocaleString('vi-VN')}đ</span>
                                </div>
                              </div>

                              <div class="flex items-center gap-1.5">
                                <button type="button" onclick="ownerActions.toggleExpandShow('${sh.id}')" class="px-2.5 py-1.5 rounded-[5px] bg-[#f8f9fa] hover:bg-slate-100 border border-[#dce2ea] text-[#22252f] font-semibold text-[11px] transition cursor-pointer">Thu gọn ▲</button>
                                ${hasDirty ? `<button type="button" onclick="ownerActions.saveShowFinanceNow('${sh.id}')" class="flex-1 py-1.5 bg-[#22252f] hover:bg-slate-800 text-[#f7b731] rounded-[5px] font-bold text-[11px] inline-flex items-center justify-center gap-1 transition cursor-pointer">${DEBT_SVG.save}<span>LƯU</span></button>` : ''}
                              </div>
                            </div>
                          ` : `
                            <div class="pt-2 border-t ${sh.isHold ? 'border-[#f7b731]/40' : 'border-[#eaedf1]'} flex items-center justify-between text-[11px]">
                              <span class="text-slate-400">Đã thu gọn</span>
                              <button type="button" onclick="ownerActions.toggleExpandShow('${sh.id}')" class="font-bold text-[#22252f] hover:text-[#1d8f7d] cursor-pointer">Mở rộng ▼</button>
                            </div>
                          `}
                        </article>
                      `;
                    } else {
                      const cm = calculateCrewShowMetrics(sh);
                      const owner = getMember(sh.ownerId);
                      const linkedTasks = state.ctpItems?.[sh.id]?.tasks || {};
                      const myExtras = getMemberExtrasForShow(sh.id, uid);
                      const myExtrasSum = myExtras.reduce((s, ex) => s + (Number(ex.amount) || 0), 0);

                      return `
                        <article id="debt-show-card-${escapeHtml(sh.id)}" class="${cardWrapCls} flex flex-col justify-between min-w-0">
                          <div class="space-y-2.5">
                            <div onclick="ownerActions.toggleExpandShow('${sh.id}')" class="flex items-start justify-between gap-2 min-h-[46px] -mx-1 -mt-1 px-2.5 py-2 rounded-[5px] cursor-pointer ${sh.isHold ? 'bg-[#fef3c7]/70 border-b border-[#f7b731]/40' : 'bg-[#f8f9fa] border-b border-[#eaedf1]'}">
                              <div class="min-w-0 flex-1">
                                <div class="flex items-center gap-1.5 text-[10.5px] text-slate-500 whitespace-nowrap overflow-hidden">
                                  <span class="font-bold text-[#1d8f7d] shrink-0">${dateLabel}</span>
                                  <span>•</span>
                                  <span class="font-semibold text-slate-600 shrink-0">${days}n</span>
                                  <span>•</span>
                                  <span class="truncate">Sếp: <b class="text-[#22252f]">${escapeHtml(owner.name)}</b></span>
                                </div>
                                <h4 class="font-bold text-[#22252f] text-xs sm:text-[13px] mt-1 truncate" title="${escapeHtml(displayLocation)}${partnerText ? ` (${escapeHtml(partnerText)})` : ''}">
                                  ${escapeHtml(displayLocation)}${partnerText ? ` <span class="text-slate-500 font-normal text-[11px]">(${escapeHtml(partnerText)})</span>` : ''}
                                </h4>
                              </div>
                              <div class="text-right shrink-0">
                                <span class="text-[10px] font-semibold text-slate-400 block">${sh.isHold && !sh.countHoldForBilling ? 'Tạm giữ' : 'Tổng show'}</span>
                                <span class="text-sm font-bold tracking-tight ${isCounted ? 'text-[#22252f]' : 'text-slate-400'} block">${isCounted ? fmtMoney(cm.grossCtp) : '0đ'}</span>
                              </div>
                            </div>

                            ${holdBillingBarHtml}

                            ${expanded ? `
                              <div class="space-y-2.5">
                                <div class="as-debt-status-btns grid grid-cols-2 gap-1 p-0.5 rounded-[5px] bg-[#f8f9fa] border border-[#eaedf1]">
                                  ${CREW_CTP_STATUS_OPTIONS.map(s => `<button type="button" onclick="ownerActions.setCrewCtpStatus('${sh.id}', '${s.id}')" class="py-1 px-2 rounded-[4px] text-[10.5px] border truncate transition cursor-pointer ${getColoredStatusBtnClass(s.id, cm.meta.ctpStatus === s.id)}">${escapeHtml(formatCleanStatusLabel(s.label))}</button>`).join('')}
                                </div>

                                <div class="space-y-1.5">
                                  <div class="flex items-center justify-between gap-2">
                                    <span class="text-[10.5px] font-semibold text-slate-400">CTP</span>
                                    <span class="font-bold text-[10.5px] text-slate-600">${cm.taskSum.toLocaleString('vi-VN')}đ</span>
                                  </div>
                                  <div class="grid grid-cols-3 gap-1">
                                    ${taskKeys.map(tk => {
                                      const active = linkedTasks[tk] !== undefined && linkedTasks[tk] !== null;
                                      const tVal = active ? linkedTasks[tk] : getDefaultRateForTask(tk, sh);
                                      return `
                                        <div class="h-6 rounded-[5px] border px-1.5 flex items-center justify-between gap-1 transition min-w-0 ${
                                          active
                                            ? 'bg-[#38cab3]/12 border-[#38cab3] text-[#22252f]'
                                            : 'bg-[#f8f9fa] hover:bg-slate-100 border-[#eaedf1] text-slate-600'
                                        }">
                                          <button type="button" onclick="ownerActions.toggleSyncedCtpTask('${sh.id}', '${tk}')" class="text-left text-[10px] truncate cursor-pointer ${active ? 'text-[#1d8f7d] font-bold shrink-0' : 'text-slate-600 font-medium w-full'}">
                                            ${taskLabels[tk]}
                                          </button>
                                          ${active ? `
                                            <input
                                              type="text"
                                              inputmode="decimal"
                                              value="${formatCompactMoneyPlain(tVal)}"
                                              onfocus="state.isTypingFinanceInput=true;this.value='${Number(tVal || 0) || ''}';this.select();"
                                              oninput="ownerActions.handleSyncedCtpTaskInput('${sh.id}', '${tk}', this)"
                                              onblur="ownerActions.finishSyncedCtpTaskInput('${sh.id}', '${tk}', this)"
                                              class="flex-1 min-w-0 bg-transparent text-right font-bold text-[10px] text-[#22252f] focus:outline-none"
                                            />
                                          ` : ''}
                                        </div>
                                      `;
                                    }).join('')}
                                  </div>
                                </div>

                                <div class="pt-2 border-t ${sh.isHold ? 'border-[#f7b731]/40' : 'border-[#eaedf1]'} space-y-1.5">
                                  <div class="flex items-center justify-between gap-2">
                                    <div class="flex items-center gap-2 min-w-0">
                                      <span class="text-[10.5px] font-semibold text-slate-400 shrink-0">Phát sinh</span>
                                      ${myExtras.length > 0 ? `
                                        <span id="ctp-show-extra-sum-${sh.id}" class="font-bold text-[10.5px] text-[#1d8f7d] shrink-0">
                                          ${myExtrasSum.toLocaleString('vi-VN')}đ
                                        </span>
                                      ` : ''}
                                    </div>
                                    <button type="button" onclick="ctpActions.addExtraItem('${sh.id}')" class="px-2 py-0.5 rounded-[5px] bg-[#f1f4f9] hover:bg-slate-200 border border-[#dce2ea] text-[#22252f] text-[10px] font-semibold transition shrink-0 cursor-pointer">+ Thêm phí</button>
                                  </div>

                                  ${myExtras.length === 0 ? `
                                    <div class="text-[11px] text-slate-400 py-0.5">Không có phát sinh</div>
                                  ` : `
                                    <ul class="divide-y divide-[#eaedf1]">
                                      ${myExtras.map((ex, exIdx) => {
                                        const rowKey = `${sh.id}_${ex.id || exIdx}`;
                                        const isEditingRow = state.ctpEditingExtraKey === rowKey;
                                        if (isEditingRow) {
                                          return `
                                            <li class="py-1 flex items-center gap-1.5">
                                              <div class="flex-1 min-w-0 flex items-center gap-1 p-1 rounded-[5px] bg-[#f8f9fa] border border-[#dce2ea]">
                                                <input
                                                  id="ctp-extra-name-${escapeHtml(rowKey)}"
                                                  type="text"
                                                  value="${escapeHtml(ex.name || '')}"
                                                  oninput="ctpActions.saveExtraField('${sh.id}', ${exIdx}, 'name', this, '${escapeHtml(ex.id || '')}')"
                                                  onkeydown="if(event.key==='Enter'){event.preventDefault();ctpActions.finishEditExtra();}"
                                                  placeholder="Khoản chi..."
                                                  class="flex-1 min-w-0 h-6 px-2 bg-white border border-[#dce2ea] rounded-[4px] text-[11px] font-semibold text-[#22252f] focus:outline-none focus:border-[#38cab3]"
                                                />
                                                <input
                                                  type="text"
                                                  inputmode="decimal"
                                                  value="${ex.amount ? Number(ex.amount) : ''}"
                                                  oninput="ctpActions.saveExtraField('${sh.id}', ${exIdx}, 'amount', this, '${escapeHtml(ex.id || '')}')"
                                                  onkeydown="if(event.key==='Enter'){event.preventDefault();ctpActions.finishEditExtra();}"
                                                  placeholder="Số tiền"
                                                  class="w-20 sm:w-24 shrink-0 h-6 px-2 bg-white border border-[#dce2ea] rounded-[4px] text-[11px] font-bold text-[#1d8f7d] text-right focus:outline-none focus:border-[#38cab3]"
                                                />
                                              </div>
                                              <button
                                                type="button"
                                                onclick="ctpActions.finishEditExtra()"
                                                title="Xong"
                                                class="px-1 text-[#1d8f7d] hover:text-emerald-800 font-bold text-xs shrink-0 transition cursor-pointer"
                                              >Lưu</button>
                                              <button
                                                type="button"
                                                onclick="ctpActions.removeExtraItem('${sh.id}', ${exIdx}, '${escapeHtml(ex.id || '')}')"
                                                title="Xóa khoản chi"
                                                class="px-1 text-slate-400 hover:text-[#dc2626] font-bold text-xs shrink-0 transition cursor-pointer"
                                              >✕</button>
                                            </li>
                                          `;
                                        }

                                        return `
                                          <li class="flex items-center justify-between gap-1.5 py-1">
                                            <div class="flex items-center gap-1.5 min-w-0 flex-1 text-[11px]">
                                              <span class="font-semibold text-[#22252f] truncate">${escapeHtml(ex.name || 'Khoản phát sinh')}</span>
                                              <span class="text-slate-300 shrink-0">—</span>
                                              <span class="font-bold text-[#1d8f7d] shrink-0">${Number(ex.amount || 0).toLocaleString('vi-VN')}đ</span>
                                            </div>
                                            <div class="flex items-center gap-0.5 shrink-0">
                                              <button
                                                type="button"
                                                onclick="ctpActions.startEditExtra('${escapeHtml(rowKey)}', '${sh.id}', '${escapeHtml(ex.id || '')}')"
                                                class="px-1.5 py-0.5 rounded-[4px] text-[10px] font-semibold text-slate-500 hover:text-[#22252f] hover:bg-slate-100 transition cursor-pointer"
                                              >Sửa</button>
                                              <button
                                                type="button"
                                                onclick="ctpActions.removeExtraItem('${sh.id}', ${exIdx}, '${escapeHtml(ex.id || '')}')"
                                                title="Xóa khoản chi"
                                                class="w-5 h-5 rounded-[4px] text-slate-400 hover:text-[#dc2626] hover:bg-rose-50 font-bold text-[10px] flex items-center justify-center transition cursor-pointer"
                                              >✕</button>
                                            </div>
                                          </li>
                                        `;
                                      }).join('')}
                                    </ul>
                                  `}
                                </div>
                              </div>
                            ` : ''}
                          </div>

                          ${expanded ? `
                            <div class="pt-2 border-t ${sh.isHold ? 'border-[#f7b731]/40' : 'border-[#eaedf1]'} space-y-2">
                              <div class="flex items-center justify-between text-xs">
                                <div>
                                  <span class="text-[10px] font-semibold text-slate-400 block">CTP + PS</span>
                                  <span class="font-bold text-[#22252f]">${cm.taskSum.toLocaleString('vi-VN')}đ + ${cm.extraBillSum.toLocaleString('vi-VN')}đ</span>
                                </div>
                                <div class="text-right">
                                  <span class="text-[10px] font-semibold text-slate-400 block">Tổng bill</span>
                                  <span class="text-sm font-bold text-[#1d8f7d]">${cm.grossCtp.toLocaleString('vi-VN')}đ</span>
                                </div>
                              </div>

                              <div class="flex items-center gap-1.5">
                                <button type="button" onclick="ownerActions.toggleExpandShow('${sh.id}')" class="px-2.5 py-1.5 rounded-[5px] bg-[#f8f9fa] hover:bg-slate-100 border border-[#dce2ea] text-[#22252f] font-semibold text-[11px] transition cursor-pointer">Thu gọn ▲</button>
                                ${hasDirty ? `<button type="button" onclick="ownerActions.saveShowFinanceNow('${sh.id}')" class="flex-1 py-1.5 bg-[#22252f] hover:bg-slate-800 text-[#f7b731] rounded-[5px] font-bold text-[11px] inline-flex items-center justify-center gap-1 transition cursor-pointer">${DEBT_SVG.save}<span>LƯU</span></button>` : ''}
                              </div>
                            </div>
                          ` : `
                            <div class="pt-2 border-t ${sh.isHold ? 'border-[#f7b731]/40' : 'border-[#eaedf1]'} flex items-center justify-between text-[11px]">
                              <span class="text-slate-400">Đã thu gọn</span>
                              <button type="button" onclick="ownerActions.toggleExpandShow('${sh.id}')" class="font-bold text-[#22252f] hover:text-[#1d8f7d] cursor-pointer">Mở rộng ▼</button>
                            </div>
                          `}
                        </article>
                      `;
                    }
                  }).join('')}
                </div>
              `}
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

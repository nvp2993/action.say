// ... existing code ...
async function getPreviewFonts() {
  try {
    if (document.fonts?.load) {
      await Promise.allSettled([
        document.fonts.load('400 12px "Be Vietnam Pro"'),
        document.fonts.load('500 12px "Be Vietnam Pro"'),
        document.fonts.load('600 12px "Be Vietnam Pro"'),
        document.fonts.load('700 12px "Be Vietnam Pro"'),
        document.fonts.load('800 12px "Be Vietnam Pro"')
      ]);
    }
    if (document.fonts?.ready) await document.fonts.ready;
  } catch {}
  const baseUi = getComputedStyle(document.body).fontFamily || '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  const ui = baseUi.includes('Be Vietnam Pro') ? baseUi : `'Be Vietnam Pro', ${baseUi}`;
  return { ui, mono: ui };
}
// ... existing code ...
function downloadCanvasWithVietQrFallback(canvas, filename) {
  try {
    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.download = filename;
    a.href = dataUrl;
    a.click();
    return true;
  } catch {
    return false;
  }
}

/**
 * Đo chiều rộng chuỗi có giãn khoảng cách chữ (tương thích mọi trình duyệt/iOS Safari)
 */
function measureTrackedText(ctx, text, tracking = 0) {
  const chars = Array.from(String(text || ''));
  if (!chars.length) return 0;
  return chars.reduce((sum, ch, idx) => sum + ctx.measureText(ch).width + (idx < chars.length - 1 ? tracking : 0), 0);
}

/**
 * Vẽ chuỗi có giãn khoảng cách chữ theo căn lề left / center / right
 */
function drawTrackedText(ctx, text, x, y, tracking = 0, align = 'left') {
  const chars = Array.from(String(text || ''));
  if (!chars.length) return;
  const totalW = measureTrackedText(ctx, text, tracking);
  let curX = align === 'center' ? x - totalW / 2 : align === 'right' ? x - totalW : x;
  const prevAlign = ctx.textAlign;
  ctx.textAlign = 'left';
  chars.forEach((ch, idx) => {
    ctx.fillText(ch, curX, y);
    curX += ctx.measureText(ch).width + (idx < chars.length - 1 ? tracking : 0);
  });
  ctx.textAlign = prevAlign;
}

/**
 * Vẽ chữ chạy theo cung tròn (hỗ trợ con dấu tròn khi cần đổi kiểu)
 */
function drawArcText(ctx, text, radius, centerAngle, tracking = 0.08, isBottom = false) {
  const chars = Array.from(String(text || ''));
  if (!chars.length) return;
  const angles = chars.map(ch => (ctx.measureText(ch).width / radius) + tracking);
  const totalAngle = angles.reduce((s, a) => s + a, 0) - tracking;
  let curAngle = isBottom ? centerAngle + totalAngle / 2 : centerAngle - totalAngle / 2;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  chars.forEach((ch, idx) => {
    const halfStep = (ctx.measureText(ch).width / radius) / 2;
    const drawAngle = isBottom ? curAngle - halfStep : curAngle + halfStep;
    ctx.save();
    ctx.rotate(isBottom ? drawAngle - Math.PI / 2 : drawAngle + Math.PI / 2);
    ctx.fillText(ch, 0, isBottom ? radius : -radius);
    ctx.restore();
    curAngle += isBottom ? -angles[idx] : angles[idx];
  });
  ctx.restore();
}

/**
 * Ngắt dòng tự động theo pixel tối đa, hỗ trợ cả xuống dòng và chuỗi liền không dấu cách
 */
function wrapCanvasTextLines(ctx, text, maxWidth) {
  const paragraphs = String(text ?? '').split(/\n+/);
  const lines = [];
  paragraphs.forEach(par => {
    const words = par.trim().split(/\s+/).filter(Boolean);
    if (!words.length) return;
    let cur = '';
    words.forEach(w => {
      const test = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(test).width <= maxWidth) {
        cur = test;
      } else {
        if (cur) lines.push(cur);
        if (ctx.measureText(w).width > maxWidth) {
          let chunk = '';
          for (const ch of w) {
            const nextChunk = chunk + ch;
            if (ctx.measureText(nextChunk).width <= maxWidth) {
              chunk = nextChunk;
            } else {
              if (chunk) lines.push(chunk);
              chunk = ch;
            }
          }
          cur = chunk;
        } else {
          cur = w;
        }
      }
    });
    if (cur) lines.push(cur);
  });
  return lines.length ? lines : ['-'];
}

/**
 * Lấy ngày hôm nay theo định dạng DD/MM/YYYY cho con dấu xác nhận
 */
function getTodayDmyLabel() {
  const dt = new Date();
  return `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}/${dt.getFullYear()}`;
}

/**
 * Vẽ badge trạng thái nhỏ dưới "Kỳ đối chiếu" ở góc phải Header
 */
function drawExportStatusPill(ctx, rightX, topY, uiFont, statusObj) {
  const h = 22;
  const padX = 9;
  const dotR = 3;
  const gap = 6;
  ctx.save();
  ctx.font = `600 10.5px ${uiFont}`;
  const textW = ctx.measureText(statusObj.label).width;
  const w = padX + dotR * 2 + gap + textW + padX;
  const x = rightX - w;

  drawRoundedRect(ctx, x, topY, w, h, 4);
  ctx.fillStyle = statusObj.bg;
  ctx.fill();
  ctx.strokeStyle = statusObj.border;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x + padX + dotR, topY + h / 2, dotR, 0, Math.PI * 2);
  ctx.fillStyle = statusObj.dot;
  ctx.fill();

  ctx.fillStyle = statusObj.text;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(statusObj.label, x + padX + dotR * 2 + gap, topY + h / 2 + 0.5);
  ctx.restore();
}

/**
 * Vẽ con dấu xác nhận "ĐÃ THANH TOÁN" màu xanh (mặc định kiểu chữ nhật 'rect', hỗ trợ thêm 'circle')
 */
function drawPaidStampOnCanvas(ctx, cx, cy, uiFont, dateLabel, style = 'rect') {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-10.5 * Math.PI / 180);

  if (style === 'circle') {
    // Kiểu con dấu tròn
    ctx.beginPath();
    ctx.arc(0, 0, 52, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(236, 253, 245, 0.88)';
    ctx.fill();
    ctx.strokeStyle = '#059669';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, 45.5, 0, Math.PI * 2);
    ctx.setLineDash([3.5, 2.5]);
    ctx.strokeStyle = '#059669';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#059669';
    ctx.font = `800 6.8px ${uiFont}`;
    drawArcText(ctx, 'ACTION MEDIA × SAY STUDIOS', 37.5, -Math.PI / 2, 0.04, false);
    ctx.font = `700 6.6px ${uiFont}`;
    drawArcText(ctx, 'XÁC NHẬN THANH TOÁN', 41.5, Math.PI / 2, 0.04, true);

    drawRoundedRect(ctx, -56, -15, 112, 30, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#059669';
    ctx.lineWidth = 2;
    ctx.stroke();

    drawRoundedRect(ctx, -53, -12, 106, 24, 2.5);
    ctx.fillStyle = 'rgba(236, 253, 245, 0.72)';
    ctx.fill();
    ctx.strokeStyle = '#059669';
    ctx.lineWidth = 0.7;
    ctx.stroke();

    ctx.fillStyle = '#059669';
    ctx.textBaseline = 'middle';
    ctx.font = `800 9.8px ${uiFont}`;
    drawTrackedText(ctx, 'ĐÃ THANH TOÁN', 0, -2.5, 0.45, 'center');
    ctx.fillStyle = '#047857';
    ctx.font = `700 6.8px ${uiFont}`;
    drawTrackedText(ctx, `✓  ${dateLabel}`, 0, 6.5, 0.5, 'center');
  } else {
    // Kiểu con dấu chữ nhật (mặc định 1:1 theo bản demo)
    const w = 194;
    const h = 58;
    drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 6);
    ctx.fillStyle = 'rgba(236, 253, 245, 0.92)';
    ctx.fill();
    ctx.strokeStyle = '#059669';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    ctx.save();
    drawRoundedRect(ctx, -w / 2 + 5.5, -h / 2 + 5.5, w - 11, h - 11, 3.5);
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = 'rgba(5, 150, 105, 0.85)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.restore();

    const mainLabel = 'ĐÃ THANH TOÁN';
    const tracking = 1.1;
    ctx.font = `800 13px ${uiFont}`;
    const textW = measureTrackedText(ctx, mainLabel, tracking);
    const iconW = 13;
    const gap = 6;
    const startX = -(iconW + gap + textW) / 2;

    // Dấu tick vector bên trái chữ chính
    ctx.save();
    ctx.strokeStyle = '#059669';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(startX + 1, -6.5);
    ctx.lineTo(startX + 5, -2.5);
    ctx.lineTo(startX + 12, -11.5);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#059669';
    ctx.textBaseline = 'middle';
    drawTrackedText(ctx, mainLabel, startX + iconW + gap, -7, tracking, 'left');

    // Đường kẻ mảnh tách dòng ngày xác nhận
    ctx.strokeStyle = 'rgba(5, 150, 105, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 16, 5);
    ctx.lineTo(w / 2 - 16, 5);
    ctx.stroke();

    ctx.fillStyle = '#047857';
    ctx.font = `700 8.5px ${uiFont}`;
    drawTrackedText(ctx, `ACTION × SAY  •  ${dateLabel}`, 0, 15, 0.9, 'center');
  }

  ctx.restore();
}

/**
 * Chia sẻ trực tiếp vào menu Lưu Ảnh trên iPhone/Android hoặc tải file PNG trên Desktop
 */
async function shareOrDownloadExportCanvas(canvas, fileName, successMsg, failMsg) {
  try {
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '');
    if (blob && isMobile && typeof File !== 'undefined' && navigator.canShare) {
      const file = new File([blob], fileName, { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: fileName });
        showToast('✅ Đã mở menu chia sẻ — chọn Lưu hình ảnh vào Photos!', 'info');
        return;
      }
    }
    if (blob) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast(successMsg, 'info');
      return;
    }
  } catch (err) {
    if (err?.name === 'AbortError') return;
  }

  const ok = downloadCanvasWithVietQrFallback(canvas, fileName);
  showToast(ok ? successMsg : failMsg, ok ? 'info' : 'error');
}

let _broadcastHideTimer = null;
// ... existing code ...
  closeBillModal() { state.ctpBillModal = null; renderApp(); },
  async captureBillImage() {
    const bm = state.ctpBillModal;
    if (!bm) return showToast('Không có dữ liệu Bill để chụp!', 'error');

    try {
      const uid = state.currentUserId;
      const prof = state.memberProfiles?.[uid] || {};
      const bankHolderName = (state.officialLegalNames?.[uid] || prof.fullName || bm.memberName || '').trim().toUpperCase();
      const qrData = await loadQrBitmapIfAvailable(prof, bankHolderName);
      const { ui } = await getPreviewFonts();

      // Tự động xác định bill CTP đã nhận đủ tiền chưa để đóng dấu xanh
      const hasRowSettledFlag = Array.isArray(bm.rows) && bm.rows.length > 0 && bm.rows.every(r => typeof r?.isSettled === 'boolean');
      let isPaid = false;
      if (typeof bm.isPaid === 'boolean') {
        isPaid = bm.isPaid;
      } else if (hasRowSettledFlag) {
        isPaid = bm.rows.every(r => r.isSettled);
      } else {
        const billableShows = (typeof getCombinedCtpShows === 'function' ? getCombinedCtpShows() : []).filter(sh => {
          if (!sh || (sh.isHold && !sh.countHoldForBilling)) return false;
          const it = state.ctpItems?.[sh.id] || { tasks: {} };
          const myExtras = sh.ownerId === uid ? [] : (typeof getMemberExtrasForShow === 'function' ? getMemberExtrasForShow(sh.id, uid) : []);
          const tSum = Object.values(it.tasks || {}).reduce((s, v) => (v !== null && v !== undefined) ? s + (Number(v) || 0) : s, 0);
          const eSum = myExtras.reduce((s, ex) => s + (Number(ex?.amount) || 0), 0);
          return (tSum + eSum) > 0;
        });
        isPaid = billableShows.length > 0 && Number(bm.total || 0) > 0 && billableShows.every(sh => {
          try {
            return ensureOwnerFinRecord(sh)?.crewMemberMeta?.[uid]?.ctpStatus === 'settled';
          } catch {
            return false;
          }
        });
      }

      const W = 960;
      const padX = 42;
      const contentW = W - padX * 2; // 876px
      const cols = [48, 86, 184, 248, 174, 136]; // Tổng = 876px
      const headers = ['STT', 'NGÀY', 'SHOW', 'NHIỆM VỤ', 'PHÁT SINH', 'TỔNG'];

      // Đo kích thước từng dòng trước khi vẽ
      const measCtx = document.createElement('canvas').getContext('2d');
      const rowMetrics = (bm.rows || []).map((r, i) => {
        const taskRawList = Array.isArray(r.taskBullets) && r.taskBullets.length ? r.taskBullets : (r.taskBulletsCompact || []);
        const extraRawList = Array.isArray(r.extraBullets) && r.extraBullets.length ? r.extraBullets : (r.extraBulletsCompact || []);

        measCtx.font = `600 12px ${ui}`;
        const showLines = wrapCanvasTextLines(measCtx, String(r.location || '-'), cols[2] - 16);

        measCtx.font = `400 12px ${ui}`;
        const taskLines = taskRawList.length
          ? taskRawList.flatMap(t => wrapCanvasTextLines(measCtx, t, cols[3] - 16))
          : ['-'];
        const extraLines = extraRawList.length
          ? extraRawList.flatMap(e => wrapCanvasTextLines(measCtx, e, cols[4] - 16))
          : ['-'];

        const maxLines = Math.max(1, showLines.length, taskLines.length, extraLines.length);
        return {
          stt: String(r.stt ?? i + 1),
          dateLabel: String(r.dateLabel || ''),
          showLines,
          taskLines,
          extraLines,
          totalText: `${Number(r.showSum || 0).toLocaleString('vi-VN')}đ`,
          h: Math.max(42, maxLines * 17 + 18)
        };
      });

      const noticeText = 'Vui lòng kiểm tra kỹ các thông tin và số tiền. Nếu cần điều chỉnh nội dung, anh/chị phản hồi trực tiếp để ekip cập nhật lại ngay.';
      measCtx.font = `400 11px ${ui}`;
      const noticeLines = wrapCanvasTextLines(measCtx, noticeText, 275);

      const headerBottomY = 128;
      const tableY = headerBottomY + 26;
      const tableHeaderH = 34;
      const rowsTotalH = rowMetrics.length ? rowMetrics.reduce((s, m) => s + m.h, 0) : 52;
      const tableEndY = tableY + tableHeaderH + rowsTotalH;

      const summaryTopY = tableEndY + 26;
      const summaryH = Math.max(88, noticeLines.length * 17 + 18);

      const qrLineY = summaryTopY + summaryH + 24;
      const contentBottomY = qrData ? (qrLineY + 22 + 96 + 28) : (summaryTopY + summaryH + 34);
      const footerH = 40;
      const H = contentBottomY + footerH;

      const canvas = document.createElement('canvas');
      canvas.width = W * 2;
      canvas.height = H * 2;
      const ctx = canvas.getContext('2d');
      ctx.scale(2, 2);

      // Nền trắng tinh
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, H);

      // === HEADER: Editorial Minimal ===
      ctx.fillStyle = '#0f766e';
      ctx.font = `700 10px ${ui}`;
      drawTrackedText(ctx, 'ACTION MEDIA × SAY STUDIOS', padX, 46, 1.8, 'left');

      ctx.fillStyle = '#181a20';
      ctx.font = `800 23px ${ui}`;
      ctx.fillText('Bảng tổng hợp CTP', padX, 78);

      // Dòng phụ CTP: Nhân sự & Chủ show
      let subX = padX;
      ctx.font = `400 12px ${ui}`;
      ctx.fillStyle = '#64748b';
      const part1 = 'Nhân sự: ';
      ctx.fillText(part1, subX, 102);
      subX += ctx.measureText(part1).width;

      ctx.font = `600 12px ${ui}`;
      ctx.fillStyle = '#181a20';
      const memberStr = String(bm.memberName || '-');
      ctx.fillText(memberStr, subX, 102);
      subX += ctx.measureText(memberStr).width;

      ctx.font = `400 12px ${ui}`;
      ctx.fillStyle = '#94a3b8';
      const dotSep = '   •   ';
      ctx.fillText(dotSep, subX, 102);
      subX += ctx.measureText(dotSep).width;

      ctx.fillStyle = '#64748b';
      const part2 = 'Chủ show: ';
      ctx.fillText(part2, subX, 102);
      subX += ctx.measureText(part2).width;

      ctx.font = `600 12px ${ui}`;
      ctx.fillStyle = '#181a20';
      ctx.fillText(String(bm.ownerTitle || 'Tất cả'), subX, 102);

      // Góc phải: Kỳ đối chiếu + badge Đã thanh toán (nếu đã nhận đủ)
      ctx.fillStyle = '#94a3b8';
      ctx.font = `600 10px ${ui}`;
      drawTrackedText(ctx, 'KỲ ĐỐI CHIẾU', W - padX, 46, 1.2, 'right');

      ctx.fillStyle = '#181a20';
      ctx.font = `700 15px ${ui}`;
      ctx.textAlign = 'right';
      ctx.fillText(`Tháng ${bm.month}/${state.selectedYear}`, W - padX, 70);
      ctx.textAlign = 'left';

      if (isPaid) {
        drawExportStatusPill(ctx, W - padX, 82, ui, {
          label: 'Đã thanh toán',
          bg: '#ecfdf5',
          border: '#a7f3d0',
          dot: '#059669',
          text: '#059669'
        });
      }

      // Đường kẻ ngang mảnh tách header
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padX, headerBottomY);
      ctx.lineTo(W - padX, headerBottomY);
      ctx.stroke();

      // === BẢNG EDITORIAL MINIMAL (Không kẻ dọc, không nền hộp) ===
      ctx.fillStyle = '#64748b';
      ctx.font = `600 10.5px ${ui}`;
      let cx = padX;
      headers.forEach((h, idx) => {
        if (idx === 0 || idx === 1) {
          drawTrackedText(ctx, h, cx + cols[idx] / 2, tableY + 20, 0.7, 'center');
        } else if (idx === 5) {
          drawTrackedText(ctx, h, cx + cols[idx] - 8, tableY + 20, 0.7, 'right');
        } else {
          drawTrackedText(ctx, h, cx + 8, tableY + 20, 0.7, 'left');
        }
        cx += cols[idx];
      });

      ctx.strokeStyle = '#181a20';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(padX, tableY + tableHeaderH);
      ctx.lineTo(W - padX, tableY + tableHeaderH);
      ctx.stroke();

      let ry = tableY + tableHeaderH;
      if (!rowMetrics.length) {
        ctx.fillStyle = '#94a3b8';
        ctx.font = `500 12px ${ui}`;
        ctx.textAlign = 'center';
        ctx.fillText('Chưa có show CTP nào trong kỳ.', W / 2, ry + 30);
        ctx.textAlign = 'left';
        ry += rowsTotalH;
      } else {
        rowMetrics.forEach((rm) => {
          let xPos = padX;
          cols.forEach((colW, cIdx) => {
            if (cIdx === 0) {
              ctx.fillStyle = '#94a3b8';
              ctx.font = `500 12px ${ui}`;
              ctx.textAlign = 'center';
              ctx.fillText(rm.stt, xPos + colW / 2, ry + 23);
              ctx.textAlign = 'left';
            } else if (cIdx === 1) {
              ctx.fillStyle = '#181a20';
              ctx.font = `600 12px ${ui}`;
              ctx.textAlign = 'center';
              ctx.fillText(rm.dateLabel, xPos + colW / 2, ry + 23);
              ctx.textAlign = 'left';
            } else if (cIdx === 2) {
              ctx.fillStyle = '#181a20';
              ctx.font = `600 12px ${ui}`;
              rm.showLines.forEach((line, lIdx) => ctx.fillText(line, xPos + 8, ry + 23 + lIdx * 17));
            } else if (cIdx === 3) {
              ctx.fillStyle = '#475569';
              ctx.font = `400 12px ${ui}`;
              rm.taskLines.forEach((line, lIdx) => ctx.fillText(line, xPos + 8, ry + 23 + lIdx * 17));
            } else if (cIdx === 4) {
              ctx.fillStyle = '#64748b';
              ctx.font = `400 12px ${ui}`;
              rm.extraLines.forEach((line, lIdx) => ctx.fillText(line, xPos + 8, ry + 23 + lIdx * 17));
            } else if (cIdx === 5) {
              ctx.fillStyle = '#0f766e';
              ctx.font = `700 12px ${ui}`;
              ctx.textAlign = 'right';
              ctx.fillText(rm.totalText, xPos + colW - 8, ry + 23);
              ctx.textAlign = 'left';
            }
            xPos += colW;
          });

          ry += rm.h;
          ctx.strokeStyle = '#f1f5f9';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(padX, ry);
          ctx.lineTo(W - padX, ry);
          ctx.stroke();
        });
      }

      // === KHU VỰC GHI CHÚ TRÁI + CON DẤU GIỮA + TỔNG TIỀN PHẢI ===
      const baselineBottomY = summaryTopY + summaryH - 12;
      const noticeStartY = baselineBottomY - (noticeLines.length - 1) * 17;
      ctx.fillStyle = '#94a3b8';
      ctx.font = `400 11px ${ui}`;
      noticeLines.forEach((line, idx) => ctx.fillText(line, padX, noticeStartY + idx * 17));

      const rightW = 275;
      const rightX = W - padX - rightW;
      ctx.font = `400 12.5px ${ui}`;
      ctx.fillStyle = '#64748b';
      ctx.fillText('Số lượng show', rightX, baselineBottomY - 50);
      ctx.font = `600 12.5px ${ui}`;
      ctx.fillStyle = '#181a20';
      ctx.textAlign = 'right';
      ctx.fillText(`${rowMetrics.length} show`, W - padX, baselineBottomY - 50);
      ctx.textAlign = 'left';

      ctx.strokeStyle = '#181a20';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(rightX, baselineBottomY - 34);
      ctx.lineTo(W - padX, baselineBottomY - 34);
      ctx.stroke();

      ctx.fillStyle = '#181a20';
      ctx.font = `700 11px ${ui}`;
      drawTrackedText(ctx, 'TỔNG THANH TOÁN', rightX, baselineBottomY - 3, 0.7, 'left');
      ctx.fillStyle = '#0f766e';
      ctx.font = `800 20px ${ui}`;
      ctx.textAlign = 'right';
      ctx.fillText(`${Number(bm.total || 0).toLocaleString('vi-VN')}đ`, W - padX, baselineBottomY);
      ctx.textAlign = 'left';

      // Đóng dấu xanh ĐÃ THANH TOÁN ở giữa khi toàn bộ show CTP đã nhận đủ tiền
      if (isPaid) {
        const stampCx = (padX + 275 + rightX) / 2;
        const stampCy = summaryTopY + summaryH / 2 - 2;
        drawPaidStampOnCanvas(ctx, stampCx, stampCy, ui, getTodayDmyLabel(), 'rect');
      }

      // === VIETQR (Ngăn bằng nét đứt mảnh) ===
      if (qrData) {
        ctx.save();
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(padX, qrLineY);
        ctx.lineTo(W - padX, qrLineY);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = '#94a3b8';
        ctx.font = `700 10px ${ui}`;
        drawTrackedText(ctx, 'CHUYỂN KHOẢN VIETQR', padX, qrLineY + 46, 1.4, 'left');

        ctx.font = `600 12.5px ${ui}`;
        ctx.fillStyle = '#181a20';
        const bankPrefix = `${qrData.bankLabel}  •  `;
        ctx.fillText(bankPrefix, padX, qrLineY + 71);
        const accX = padX + ctx.measureText(bankPrefix).width;
        ctx.font = `800 13px ${ui}`;
        ctx.fillStyle = '#0f766e';
        ctx.fillText(qrData.acc, accX, qrLineY + 71);

        ctx.font = `400 11.5px ${ui}`;
        ctx.fillStyle = '#64748b';
        const holderLbl = 'Chủ TK: ';
        ctx.fillText(holderLbl, padX, qrLineY + 94);
        ctx.font = `600 11.5px ${ui}`;
        ctx.fillStyle = '#181a20';
        ctx.fillText(qrData.holder, padX + ctx.measureText(holderLbl).width, qrLineY + 94);

        const qrSize = 96;
        const qrX = W - padX - qrSize;
        const qrY = qrLineY + 22;
        ctx.save();
        drawRoundedRect(ctx, qrX, qrY, qrSize, qrSize, 6);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.clip();
        if (qrData.img) {
          ctx.drawImage(qrData.img, qrX + 6, qrY + 6, qrSize - 12, qrSize - 12);
        }
        ctx.restore();
      }

      // === FOOTER NHỎ KIỂU MẪU 3 ===
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, contentBottomY, W, footerH);
      ctx.strokeStyle = '#eaedf1';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, contentBottomY);
      ctx.lineTo(W, contentBottomY);
      ctx.stroke();

      ctx.fillStyle = '#94a3b8';
      ctx.font = `500 10.5px ${ui}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Action Media × Say Studios  •  Bảng tổng hợp CTP', W / 2, contentBottomY + footerH / 2);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';

      const fileName = `CTP_T${state.ctpMonth}_${state.selectedYear}.png`;
      await shareOrDownloadExportCanvas(canvas, fileName, '✅ Đã xuất ảnh Bill CTP (.PNG) thành công!', 'Lỗi xuất ảnh Bill CTP!');
    } catch (err) {
      console.error('CAPTURE_CTP_BILL_ERR:', err);
      showToast('Lỗi xuất ảnh Bill CTP: ' + (err?.message || err), 'error');
    }
  },
  copyBillText() {
// ... existing code ...
    navigator.clipboard?.writeText(lines.join('\n'))
      .then(() => showToast('📋 Đã copy bảng công nợ gửi khách hàng!'))
      .catch(() => showToast('Không thể copy, vui lòng thử lại!', 'error'));
  },
  async captureClientDebtBill() {
    const dbm = state.clientDebtBillModal;
    if (!dbm) return;

    try {
      const clientFilter = dbm.clientFilter || 'all';
      const visibleRows = clientFilter === 'all' ? (dbm.rows || []) : (dbm.rows || []).filter(r => r.clientKey === clientFilter);
      const chosenObj = (dbm.clients || []).find(c => c.key === clientFilter);
      const headerClient = clientFilter === 'all' ? 'Tất cả khách hàng' : (chosenObj?.label || clientFilter);

      const totalPrice = visibleRows.reduce((s, r) => s + (Number(r.clientPrice) || 0), 0);
      const totalPaid = visibleRows.reduce((s, r) => s + (Number(r.depositPaid) || 0), 0);
      const totalRemaining = visibleRows.reduce((s, r) => s + (Number(r.remaining) || 0), 0);

      // Xác định trạng thái đã thanh toán đủ để đổi badge & đóng dấu xanh
      const allRowsSettled = visibleRows.length > 0 && visibleRows.every(r => {
        try {
          return ensureOwnerFinRecord(r.showId)?.status === 'settled';
        } catch {
          return false;
        }
      });
      const isPaid = visibleRows.length > 0 && totalRemaining <= 0 && (totalPrice > 0 || allRowsSettled);

      const prof = state.memberProfiles?.[state.currentUserId] || {};
      const ownerFullName = (state.officialLegalNames?.[state.currentUserId] || prof.fullName || dbm.ownerName || '').trim().toUpperCase();
      const qrData = await loadQrBitmapIfAvailable(prof, ownerFullName);
      const { ui } = await getPreviewFonts();

      const W = 1040;
      const padX = 42;
      const contentW = W - padX * 2; // 956px
      const cols = [50, 86, 226, 214, 130, 120, 130]; // Tổng = 956px
      const headers = ['STT', 'NGÀY', 'SHOW / KHÁCH HÀNG', 'NỘI DUNG', 'BÁO GIÁ', 'ĐÃ THU', 'CÒN LẠI'];

      const measCtx = document.createElement('canvas').getContext('2d');
      const rowMetrics = visibleRows.map((r, i) => {
        measCtx.font = `600 12px ${ui}`;
        const titleLines = wrapCanvasTextLines(measCtx, String(r.title || '-'), cols[2] - 16);

        measCtx.font = `400 12px ${ui}`;
        const contentLines = wrapCanvasTextLines(measCtx, String(r.content || '-'), cols[3] - 16);

        const maxLines = Math.max(1, titleLines.length, contentLines.length);
        return {
          stt: String(i + 1),
          dateLabel: String(r.dateLabel || ''),
          titleLines,
          contentLines,
          priceText: `${Number(r.clientPrice || 0).toLocaleString('vi-VN')}đ`,
          paidText: `${Number(r.depositPaid || 0).toLocaleString('vi-VN')}đ`,
          remainVal: Number(r.remaining || 0),
          remainText: `${Number(r.remaining || 0).toLocaleString('vi-VN')}đ`,
          h: Math.max(46, maxLines * 17 + 20)
        };
      });

      const noticeText = 'Vui lòng kiểm tra kỹ các thông tin và số tiền. Nếu cần điều chỉnh nội dung, anh/chị phản hồi trực tiếp để ekip cập nhật lại ngay.';
      measCtx.font = `400 11px ${ui}`;
      const noticeLines = wrapCanvasTextLines(measCtx, noticeText, 300);

      const headerBottomY = 128;
      const tableY = headerBottomY + 26;
      const tableHeaderH = 34;
      const rowsTotalH = rowMetrics.length ? rowMetrics.reduce((s, m) => s + m.h, 0) : 54;
      const tableEndY = tableY + tableHeaderH + rowsTotalH;

      const summaryTopY = tableEndY + 26;
      const summaryH = Math.max(98, noticeLines.length * 17 + 22);

      const qrLineY = summaryTopY + summaryH + 26;
      const contentBottomY = qrData ? (qrLineY + 22 + 96 + 28) : (summaryTopY + summaryH + 34);
      const footerH = 40;
      const H = contentBottomY + footerH;

      const canvas = document.createElement('canvas');
      canvas.width = W * 2;
      canvas.height = H * 2;
      const ctx = canvas.getContext('2d');
      ctx.scale(2, 2);

      // Nền trắng tinh
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, H);

      // === HEADER: Editorial Minimal ===
      ctx.fillStyle = '#0f766e';
      ctx.font = `700 10px ${ui}`;
      drawTrackedText(ctx, 'ACTION MEDIA × SAY STUDIOS', padX, 46, 1.8, 'left');

      ctx.fillStyle = '#181a20';
      ctx.font = `800 23px ${ui}`;
      ctx.fillText('Công nợ khách hàng', padX, 78);

      let subX = padX;
      ctx.font = `400 12px ${ui}`;
      ctx.fillStyle = '#64748b';
      const p1 = 'Khách hàng: ';
      ctx.fillText(p1, subX, 102);
      subX += ctx.measureText(p1).width;

      ctx.font = `600 12px ${ui}`;
      ctx.fillStyle = '#181a20';
      ctx.fillText(headerClient, subX, 102);
      subX += ctx.measureText(headerClient).width;

      ctx.font = `400 12px ${ui}`;
      ctx.fillStyle = '#94a3b8';
      const sep = '   •   ';
      ctx.fillText(sep, subX, 102);
      subX += ctx.measureText(sep).width;

      ctx.fillStyle = '#64748b';
      const p2 = 'Phụ trách: ';
      ctx.fillText(p2, subX, 102);
      subX += ctx.measureText(p2).width;

      ctx.font = `600 12px ${ui}`;
      ctx.fillStyle = '#181a20';
      ctx.fillText(ownerFullName, subX, 102);

      // Góc phải: Kỳ đối chiếu + badge trạng thái
      ctx.fillStyle = '#94a3b8';
      ctx.font = `600 10px ${ui}`;
      drawTrackedText(ctx, 'KỲ ĐỐI CHIẾU', W - padX, 46, 1.2, 'right');

      ctx.fillStyle = '#181a20';
      ctx.font = `700 15px ${ui}`;
      ctx.textAlign = 'right';
      ctx.fillText(String(dbm.periodLabel || ''), W - padX, 70);
      ctx.textAlign = 'left';

      drawExportStatusPill(ctx, W - padX, 82, ui, isPaid
        ? { label: 'Đã thanh toán', bg: '#ecfdf5', border: '#a7f3d0', dot: '#059669', text: '#059669' }
        : { label: 'Chưa thanh toán', bg: '#fef2f2', border: '#fecaca', dot: '#b91c1c', text: '#b91c1c' }
      );

      // Đường kẻ mảnh tách header
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padX, headerBottomY);
      ctx.lineTo(W - padX, headerBottomY);
      ctx.stroke();

      // === BẢNG EDITORIAL MINIMAL (Cột cuối: CÒN LẠI) ===
      ctx.fillStyle = '#64748b';
      ctx.font = `600 10.5px ${ui}`;
      let cx = padX;
      headers.forEach((h, idx) => {
        if (idx === 0 || idx === 1) {
          drawTrackedText(ctx, h, cx + cols[idx] / 2, tableY + 20, 0.7, 'center');
        } else if (idx >= 4) {
          drawTrackedText(ctx, h, cx + cols[idx] - 8, tableY + 20, 0.7, 'right');
        } else {
          drawTrackedText(ctx, h, cx + 8, tableY + 20, 0.7, 'left');
        }
        cx += cols[idx];
      });

      ctx.strokeStyle = '#181a20';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(padX, tableY + tableHeaderH);
      ctx.lineTo(W - padX, tableY + tableHeaderH);
      ctx.stroke();

      let ry = tableY + tableHeaderH;
      if (!rowMetrics.length) {
        ctx.fillStyle = '#94a3b8';
        ctx.font = `500 12px ${ui}`;
        ctx.textAlign = 'center';
        ctx.fillText('Không có dữ liệu công nợ trong kỳ lọc này.', W / 2, ry + 32);
        ctx.textAlign = 'left';
        ry += rowsTotalH;
      } else {
        rowMetrics.forEach((rm) => {
          let xPos = padX;
          cols.forEach((colW, cIdx) => {
            if (cIdx === 0) {
              ctx.fillStyle = '#94a3b8';
              ctx.font = `500 12px ${ui}`;
              ctx.textAlign = 'center';
              ctx.fillText(rm.stt, xPos + colW / 2, ry + 26);
              ctx.textAlign = 'left';
            } else if (cIdx === 1) {
              ctx.fillStyle = '#181a20';
              ctx.font = `600 12px ${ui}`;
              ctx.textAlign = 'center';
              ctx.fillText(rm.dateLabel, xPos + colW / 2, ry + 26);
              ctx.textAlign = 'left';
            } else if (cIdx === 2) {
              ctx.fillStyle = '#181a20';
              ctx.font = `600 12px ${ui}`;
              rm.titleLines.forEach((line, lIdx) => ctx.fillText(line, xPos + 8, ry + 26 + lIdx * 17));
            } else if (cIdx === 3) {
              ctx.fillStyle = '#64748b';
              ctx.font = `400 12px ${ui}`;
              rm.contentLines.forEach((line, lIdx) => ctx.fillText(line, xPos + 8, ry + 26 + lIdx * 17));
            } else if (cIdx === 4) {
              ctx.fillStyle = '#181a20';
              ctx.font = `500 12px ${ui}`;
              ctx.textAlign = 'right';
              ctx.fillText(rm.priceText, xPos + colW - 8, ry + 26);
              ctx.textAlign = 'left';
            } else if (cIdx === 5) {
              ctx.fillStyle = '#0f766e';
              ctx.font = `500 12px ${ui}`;
              ctx.textAlign = 'right';
              ctx.fillText(rm.paidText, xPos + colW - 8, ry + 26);
              ctx.textAlign = 'left';
            } else if (cIdx === 6) {
              ctx.fillStyle = rm.remainVal > 0 ? '#b91c1c' : '#0f766e';
              ctx.font = `700 12px ${ui}`;
              ctx.textAlign = 'right';
              ctx.fillText(rm.remainText, xPos + colW - 8, ry + 26);
              ctx.textAlign = 'left';
            }
            xPos += colW;
          });

          ry += rm.h;
          ctx.strokeStyle = '#f1f5f9';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(padX, ry);
          ctx.lineTo(W - padX, ry);
          ctx.stroke();
        });
      }

      // === KHU VỰC GHI CHÚ TRÁI + CON DẤU GIỮA + TỔNG KẾT PHẢI ===
      const baselineBottomY = summaryTopY + summaryH - 12;
      const noticeStartY = baselineBottomY - (noticeLines.length - 1) * 17;
      ctx.fillStyle = '#94a3b8';
      ctx.font = `400 11px ${ui}`;
      noticeLines.forEach((line, idx) => ctx.fillText(line, padX, noticeStartY + idx * 17));

      const rightW = 280;
      const rightX = W - padX - rightW;

      ctx.font = `400 12.5px ${ui}`;
      ctx.fillStyle = '#64748b';
      ctx.fillText('Tổng báo giá', rightX, baselineBottomY - 68);
      ctx.font = `600 12.5px ${ui}`;
      ctx.fillStyle = '#181a20';
      ctx.textAlign = 'right';
      ctx.fillText(`${totalPrice.toLocaleString('vi-VN')}đ`, W - padX, baselineBottomY - 68);
      ctx.textAlign = 'left';

      ctx.font = `400 12.5px ${ui}`;
      ctx.fillStyle = '#64748b';
      ctx.fillText('Đã thu / Đã cọc', rightX, baselineBottomY - 46);
      ctx.font = `600 12.5px ${ui}`;
      ctx.fillStyle = '#0f766e';
      ctx.textAlign = 'right';
      ctx.fillText(`${totalPaid.toLocaleString('vi-VN')}đ`, W - padX, baselineBottomY - 46);
      ctx.textAlign = 'left';

      ctx.strokeStyle = '#181a20';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(rightX, baselineBottomY - 32);
      ctx.lineTo(W - padX, baselineBottomY - 32);
      ctx.stroke();

      // Giữ nguyên nhãn "CÒN NỢ" kể cả khi bằng 0đ
      ctx.fillStyle = '#181a20';
      ctx.font = `700 11px ${ui}`;
      drawTrackedText(ctx, 'CÒN NỢ', rightX, baselineBottomY - 3, 0.7, 'left');
      ctx.fillStyle = totalRemaining > 0 ? '#b91c1c' : '#059669';
      ctx.font = `800 20px ${ui}`;
      ctx.textAlign = 'right';
      ctx.fillText(`${totalRemaining.toLocaleString('vi-VN')}đ`, W - padX, baselineBottomY);
      ctx.textAlign = 'left';

      // Đóng dấu xanh ĐÃ THANH TOÁN ở khoảng giữa khi đã thanh toán đủ
      if (isPaid) {
        const stampCx = (padX + 300 + rightX) / 2;
        const stampCy = summaryTopY + summaryH / 2 - 2;
        drawPaidStampOnCanvas(ctx, stampCx, stampCy, ui, getTodayDmyLabel(), 'rect');
      }

      // === VIETQR (Ngăn bằng đường nét đứt mảnh) ===
      if (qrData) {
        ctx.save();
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(padX, qrLineY);
        ctx.lineTo(W - padX, qrLineY);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = '#94a3b8';
        ctx.font = `700 10px ${ui}`;
        drawTrackedText(ctx, 'CHUYỂN KHOẢN VIETQR', padX, qrLineY + 46, 1.4, 'left');

        ctx.font = `600 12.5px ${ui}`;
        ctx.fillStyle = '#181a20';
        const bankPrefix = `${qrData.bankLabel}  •  `;
        ctx.fillText(bankPrefix, padX, qrLineY + 71);
        const accX = padX + ctx.measureText(bankPrefix).width;
        ctx.font = `800 13px ${ui}`;
        ctx.fillStyle = '#0f766e';
        ctx.fillText(qrData.acc, accX, qrLineY + 71);

        ctx.font = `400 11.5px ${ui}`;
        ctx.fillStyle = '#64748b';
        const holderLbl = 'Chủ TK: ';
        ctx.fillText(holderLbl, padX, qrLineY + 94);
        ctx.font = `600 11.5px ${ui}`;
        ctx.fillStyle = '#181a20';
        ctx.fillText(qrData.holder, padX + ctx.measureText(holderLbl).width, qrLineY + 94);

        const qrSize = 96;
        const qrX = W - padX - qrSize;
        const qrY = qrLineY + 22;
        ctx.save();
        drawRoundedRect(ctx, qrX, qrY, qrSize, qrSize, 6);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.clip();
        if (qrData.img) {
          ctx.drawImage(qrData.img, qrX + 6, qrY + 6, qrSize - 12, qrSize - 12);
        }
        ctx.restore();
      }

      // === FOOTER NHỎ KIỂU MẪU 3 ===
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, contentBottomY, W, footerH);
      ctx.strokeStyle = '#eaedf1';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, contentBottomY);
      ctx.lineTo(W, contentBottomY);
      ctx.stroke();

      ctx.fillStyle = '#94a3b8';
      ctx.font = `500 10.5px ${ui}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Action Media × Say Studios  •  Bảng đối chiếu công nợ khách hàng', W / 2, contentBottomY + footerH / 2);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';

      const fileName = `CongNo_KhachHang_${state.selectedYear}.png`;
      await shareOrDownloadExportCanvas(canvas, fileName, '✅ Đã xuất ảnh bảng công nợ khách hàng!', 'Lỗi xuất ảnh bảng công nợ!');
    } catch (err) {
      console.error('CAPTURE_DEBT_BILL_ERR:', err);
      showToast('Lỗi xuất ảnh bảng công nợ: ' + (err?.message || err), 'error');
    }
  },
  exportOwnerExcel() {
// ... existing code ...

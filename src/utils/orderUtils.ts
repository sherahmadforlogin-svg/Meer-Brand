import { CAT_EN, DEFAULT_ADMIN_HASH, DEFAULT_DATA, I18N } from '../data/defaultData';
import type {
  AppSettings,
  CatalogData,
  Karigar,
  Lang,
  OrderBook,
  OrderItem,
  OrderStatus,
  OrderType,
} from '../types';

export function safeImageUrl(url: string | undefined | null): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('blob:')
  ) {
    return trimmed;
  }
  return '';
}

export function localDateStr(dateObj?: Date): string {
  const d = dateObj || new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function todayStr(): string {
  return localDateStr(new Date());
}

export function catLabel(cat: string, lang: Lang): string {
  if (lang === 'en' && CAT_EN[cat]) return CAT_EN[cat];
  return cat;
}

export function extractDriveFileId(url: string | undefined | null): string {
  if (!url || typeof url !== 'string') return '';
  let m = url.match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (m) return m[1];
  m = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  return m ? m[1] : '';
}

export function isGenericSocialPlaceholder(raw: string | undefined | null, type: 'fb' | 'tt'): boolean {
  const u = String(raw || '').trim();
  if (!u || u === '#') return true;
  if (type === 'fb') {
    return /^(https?:\/\/)?(www\.|m\.)?(facebook|fb)\.com\/?$/i.test(u);
  }
  if (type === 'tt') {
    return /^(https?:\/\/)?(www\.)?tiktok\.com\/?$/i.test(u);
  }
  return false;
}

export function normalizeSocialUrl(raw: string | undefined | null, type?: 'fb' | 'tt'): string {
  let u = String(raw || '').trim();
  if (!u || u === '#') return '#';
  if (type === 'tt') {
    if (u.startsWith('@')) {
      return 'https://www.tiktok.com/' + u;
    }
    if (!/^https?:\/\//i.test(u) && !/[./]/.test(u)) {
      return 'https://www.tiktok.com/@' + u;
    }
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    u = u.replace(/^http:\/\//i, 'https://');
    u = u.replace(/^https:\/\/tiktok\.com(\/|$)/i, 'https://www.tiktok.com$1');
    return u;
  }
  if (type === 'fb') {
    if (!/^https?:\/\//i.test(u) && !/[./]/.test(u)) {
      return 'https://www.facebook.com/' + u.replace(/^@+/, '');
    }
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    u = u.replace(/^http:\/\//i, 'https://');
    u = u.replace(/^https:\/\/(?:www\.)?(?:facebook|fb)\.com\/?$/i, 'https://www.facebook.com/');
    u = u.replace(/^https:\/\/fb\.com\//i, 'https://www.facebook.com/');
    return u;
  }
  if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
  return u;
}

export function formatAppDownloadUrl(raw: string | undefined | null): string {
  let link = String(raw || '').trim();
  if (!link) return '';
  if (!/^https?:\/\//i.test(link)) link = 'https://' + link;
  if (/drive\.google\.com/i.test(link)) {
    const fid = extractDriveFileId(link);
    if (fid) return 'https://drive.google.com/uc?export=download&id=' + fid;
  }
  return link;
}

export function ensureOrderBookData(dataObj: CatalogData, nowMs?: number): CatalogData {
  const def = DEFAULT_DATA.orderBook;
  if (!dataObj.orderBook || typeof dataObj.orderBook !== 'object') {
    dataObj.orderBook = JSON.parse(JSON.stringify(def));
  }
  if (typeof dataObj.orderBook.nextOrderNumber !== 'number' || dataObj.orderBook.nextOrderNumber < 1) {
    dataObj.orderBook.nextOrderNumber = 1000;
  }
  if (!dataObj.orderBook.options) dataObj.orderBook.options = JSON.parse(JSON.stringify(def.options));
  (['kundi', 'zigzag', 'mausam'] as const).forEach((k) => {
    if (!Array.isArray(dataObj.orderBook.options[k])) {
      dataObj.orderBook.options[k] = def.options[k].slice();
    }
  });
  if (!Array.isArray(dataObj.orderBook.mausamDesigns)) dataObj.orderBook.mausamDesigns = [];
  if (!Array.isArray(dataObj.orderBook.karigars)) {
    dataObj.orderBook.karigars = JSON.parse(JSON.stringify(def.karigars));
  } else {
    dataObj.orderBook.karigars = (dataObj.orderBook.karigars as Array<Karigar | string>)
      .map((k) => {
        if (typeof k === 'string') return { name: k, commissionPct: 50 };
        return {
          name: k.name || '',
          commissionPct: Number(k.commissionPct) >= 0 ? Number(k.commissionPct) : 50,
          updatedAt: Number(k.updatedAt) || 0,
        };
      })
      .filter((k) => k.name);
  }
  if (!Array.isArray(dataObj.orderBook.karigarPayments)) dataObj.orderBook.karigarPayments = [];
  if (!Array.isArray(dataObj.orderBook.orders)) dataObj.orderBook.orders = [];
  if (!dataObj.orderBook.deletedIds || typeof dataObj.orderBook.deletedIds !== 'object') {
    dataObj.orderBook.deletedIds = {
      designs: {},
      orders: {},
      karigarPayments: {},
      karigars: {},
      categories: {},
      options: {},
      mausamDesigns: {},
    };
  }
  const pruneCutoff = (nowMs ?? Date.now()) - 90 * 86400 * 1000;
  (['designs', 'orders', 'karigarPayments', 'karigars', 'categories', 'options', 'mausamDesigns'] as const).forEach(
    (bucket) => {
      const b = dataObj.orderBook.deletedIds[bucket];
      if (!b || typeof b !== 'object' || Array.isArray(b)) {
        dataObj.orderBook.deletedIds[bucket] = {};
      } else {
        Object.keys(b).forEach((k) => {
          if (!(Number(b[k]) > pruneCutoff)) delete b[k];
        });
      }
    }
  );
  if (dataObj.settings) {
    if (!dataObj.settings.adminPassHash) dataObj.settings.adminPassHash = DEFAULT_ADMIN_HASH;
    if (isGenericSocialPlaceholder(dataObj.settings.facebook, 'fb')) {
      dataObj.settings.facebook = DEFAULT_DATA.settings.facebook;
    }
    if (isGenericSocialPlaceholder(dataObj.settings.tiktok, 'tt')) {
      dataObj.settings.tiktok = DEFAULT_DATA.settings.tiktok;
    }
  }
  return dataObj;
}

export function getObTypeLabel(type: OrderType | string, lang: Lang): string {
  const isUr = lang === 'ur';
  if (type === 'kundi') return isUr ? 'کنڈی' : 'Kundi';
  if (type === 'zigzag') return isUr ? 'زگ زیگ' : 'Zig Zag';
  return isUr ? 'موسم' : 'Mausam';
}

export function getOrderStatusLabel(status: OrderStatus | string | undefined, lang: Lang): string {
  if (status === 'ready') return lang === 'ur' ? 'تیار' : 'Ready';
  if (status === 'received') return lang === 'ur' ? '✓ وصول شدہ' : '✓ Received';
  return lang === 'ur' ? 'جاری' : 'In Progress';
}

export function computeOrderBalance(totalAmount: string, advance: string): {
  balance: string;
  advanceExceeds: boolean;
} {
  const rawTot = parseFloat(totalAmount);
  const tot = isNaN(rawTot) ? NaN : Math.max(0, rawTot);
  const adv = parseFloat(advance);
  if (!isNaN(tot)) {
    const advVal = Math.max(0, isNaN(adv) ? 0 : adv);
    const bal = tot - advVal;
    return {
      balance: String(bal >= 0 ? bal : 0),
      advanceExceeds: advVal > tot,
    };
  }
  return { balance: '', advanceExceeds: false };
}

export function getKarigarStats(
  orderBook: OrderBook,
  filterName: string
): { earned: number; paid: number; balance: number } {
  const orders = orderBook.orders || [];
  const payments = orderBook.karigarPayments || [];
  let earned = 0;
  let paid = 0;
  orders.forEach((o) => {
    if (!o.karigar) return;
    if (filterName !== 'ALL' && o.karigar !== filterName) return;
    const tot = parseFloat(o.totalAmount) || 0;
    const pct = typeof o.commissionPct === 'number' ? o.commissionPct : 50;
    const earn = typeof o.karigarEarning === 'number' ? o.karigarEarning : Math.round((tot * pct) / 100);
    earned += earn;
  });
  payments.forEach((p) => {
    if (filterName !== 'ALL' && p.karigarName !== filterName) return;
    paid += parseFloat(String(p.amount)) || 0;
  });
  return { earned, paid, balance: earned - paid };
}

export function waPhone(settings: AppSettings): string {
  let p = (settings.whatsapp || '+923138431708').replace(/[^0-9]/g, '');
  if (p.startsWith('00')) p = p.slice(2);
  if (p.startsWith('03') && p.length === 11) p = '92' + p.slice(1);
  return p;
}

export function waBase(settings: AppSettings, msg?: string): string {
  const base = 'https://api.whatsapp.com/send?phone=' + waPhone(settings);
  return msg ? base + '&text=' + encodeURIComponent(msg) : base;
}

export function waCustomerNotifyUrl(ord: OrderItem, settings: AppSettings, lang: Lang): string {
  let phone = (ord.customerPhone || '').replace(/[^0-9]/g, '');
  if (phone.startsWith('00')) phone = phone.slice(2);
  if (phone.startsWith('03') && phone.length === 11) phone = '92' + phone.slice(1);
  if (!phone) phone = waPhone(settings);
  const msg =
    lang === 'ur'
      ? `السلام علیکم${ord.customerName ? ' ' + ord.customerName : ''}! آپ کا آرڈر نمبر #${ord.orderNumber} تیار ہو چکا ہے۔ بقایا رقم: PKR ${ord.balance || 0}۔ براہِ کرم تشریف لا کر وصول کر لیں۔ (میر برانڈ)`
      : `Assalam-o-Alaikum${ord.customerName ? ' ' + ord.customerName : ''}! Your order #${ord.orderNumber} is READY. Remaining balance: PKR ${ord.balance || 0}. (Meer Brand)`;
  return 'https://api.whatsapp.com/send?phone=' + phone + '&text=' + encodeURIComponent(msg);
}

export function openExternalLink(url: string): void {
  if (!url || url === '#') return;
  const a = document.createElement('a');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function openWhatsApp(settings: AppSettings, msg?: string): void {
  const url = waBase(settings, msg);
  if (msg && typeof navigator !== 'undefined' && navigator.clipboard) {
    navigator.clipboard.writeText(msg).catch(() => {});
  }
  openExternalLink(url);
}

export function formatOrderText(ord: OrderItem, lang: Lang): string {
  const t = I18N[lang];
  const isUr = lang === 'ur';
  const lines = [
    (isUr ? 'آرڈر نمبر: #' : 'Order #: #') + ord.orderNumber,
    (isUr ? 'قسم: ' : 'Type: ') + getObTypeLabel(ord.type, lang),
    (isUr ? 'اسٹیٹس: ' : 'Status: ') + getOrderStatusLabel(ord.status || 'progress', lang),
  ];
  if (ord.customerName) lines.push(t.lblCustomer + ': ' + ord.customerName);
  if (ord.customerPhone) lines.push(t.lblPhone + ': ' + ord.customerPhone);
  if (ord.options && ord.options.length) {
    lines.push(getObTypeLabel(ord.type, lang) + ': ' + ord.options.join('، '));
  }
  if (ord.type === 'mausam' && ord.design) lines.push(t.lblDesign + ': ' + ord.design);
  if (ord.karigar) lines.push(t.lblKarigar + ': ' + ord.karigar);
  if (ord.type === 'kundi') {
    if (ord.mainThread) lines.push(t.lblMainThread + ': ' + ord.mainThread);
    const mp = [ord.maiPushtThread1, ord.maiPushtThread2].filter(Boolean).join(' + ');
    if (mp) lines.push(t.lblMaiPusht + ': ' + mp);
  } else if (ord.type === 'zigzag') {
    if (ord.threadColor) lines.push(t.lblThreadColor + ': ' + ord.threadColor);
    if (ord.feetaColor) lines.push(t.lblFeetaColor + ': ' + ord.feetaColor);
  } else {
    if (ord.mainThread) lines.push(t.lblMainThread + ': ' + ord.mainThread);
    if (ord.maiPushtThread1) lines.push(t.lblMaiPusht + ': ' + ord.maiPushtThread1);
  }
  if (ord.suitCount) lines.push(t.lblSuits + ': ' + ord.suitCount);
  if (ord.bookingDate) lines.push(t.lblBookingDate + ': ' + ord.bookingDate);
  if (ord.returnDate) lines.push(t.lblReturnDate + ': ' + ord.returnDate);
  if (ord.totalAmount) lines.push(t.lblTotalAmount + ': ' + ord.totalAmount);
  if (ord.advance) lines.push(t.lblAdvance + ': ' + ord.advance);
  if (ord.balance) lines.push(t.lblBalance + ': ' + ord.balance);
  return lines.join('\n');
}

export function formatCustomerOrderDetails(ord: OrderItem, lang: Lang): string {
  const isUr = lang === 'ur';
  const st = getOrderStatusLabel(ord.status || 'progress', lang);
  const lines = isUr
    ? [
        `📦 آپ کے آرڈر کی مکمل تفصیل:`,
        `• آرڈر نمبر: #${ord.orderNumber}`,
        `• موجودہ اسٹیٹس: ${st}`,
        `• کڑھائی کی قسم: ${getObTypeLabel(ord.type, lang)}`,
      ]
    : [
        `📦 Complete Details of Your Order:`,
        `• Order Number: #${ord.orderNumber}`,
        `• Current Status: ${st}`,
        `• Embroidery Type: ${getObTypeLabel(ord.type, lang)}`,
      ];

  if (ord.customerName) {
    lines.push((isUr ? '• کسٹمر کا نام: ' : '• Customer Name: ') + ord.customerName);
  }
  if (ord.options && ord.options.length > 0) {
    const lbl =
      ord.type === 'mausam'
        ? isUr
          ? '• موسم: '
          : '• Mausam: '
        : isUr
          ? '• تفصیل / اسٹائل: '
          : '• Style Details: ';
    lines.push(lbl + ord.options.join('، '));
  }
  if (ord.type === 'mausam' && ord.design) {
    lines.push((isUr ? '• منتخب ڈیزائن: ' : '• Design: ') + ord.design);
  }
  if (ord.type === 'kundi' || ord.type === 'mausam') {
    if (ord.mainThread) {
      lines.push((isUr ? '• مین دھاگہ: ' : '• Main Thread: ') + ord.mainThread);
    }
    const mp = [ord.maiPushtThread1, ord.maiPushtThread2].filter(Boolean).join(' + ');
    if (mp) {
      lines.push((isUr ? '• مائی پشت دھاگہ: ' : '• Mai Pusht Thread: ') + mp);
    }
  } else if (ord.type === 'zigzag') {
    if (ord.threadColor) {
      lines.push((isUr ? '• دھاگہ کلر: ' : '• Thread Color: ') + ord.threadColor);
    }
    if (ord.feetaColor) {
      lines.push((isUr ? '• فیتہ کلر: ' : '• Ribbon (Feeta) Color: ') + ord.feetaColor);
    }
  }
  if (ord.suitCount) {
    lines.push((isUr ? '• تعداد سوٹ: ' : '• Total Suits: ') + ord.suitCount);
  }
  if (ord.bookingDate) {
    lines.push((isUr ? '• تاریخ بکنگ: ' : '• Booking Date: ') + ord.bookingDate);
  }
  if (ord.returnDate) {
    lines.push((isUr ? '• تاریخ واپسی: ' : '• Return Date: ') + ord.returnDate);
  }
  if (ord.totalAmount !== '' && ord.totalAmount !== undefined && ord.totalAmount !== null) {
    lines.push((isUr ? '• کل رقم: PKR ' : '• Total Amount: PKR ') + ord.totalAmount);
  }
  if (ord.advance !== '' && ord.advance !== undefined && ord.advance !== null) {
    lines.push((isUr ? '• ایڈوانس ادا شدہ: PKR ' : '• Advance Paid: PKR ') + ord.advance);
  }
  if (ord.balance !== '' && ord.balance !== undefined && ord.balance !== null) {
    lines.push((isUr ? '• بقایا رقم: PKR ' : '• Remaining Balance: PKR ') + ord.balance);
  }

  if ((ord.status || 'progress') === 'ready') {
    lines.push(
      isUr
        ? '\n✅ خوشخبری! آپ کا آرڈر مکمل تیار ہے، آپ دکان سے آ کر وصول کر سکتے ہیں۔'
        : '\n✅ Good news! Your order is READY for pickup at our shop.'
    );
  }
  return lines.join('\n');
}

export function buildSlipRows(ord: OrderItem, lang: Lang): Array<[string, string]> {
  const t = I18N[lang];
  const isUr = lang === 'ur';
  const rows: Array<[string, string]> = [
    [isUr ? 'آرڈر نمبر' : 'Order #', '#' + ord.orderNumber],
    [isUr ? 'قسم' : 'Type', getObTypeLabel(ord.type, lang)],
    [isUr ? 'اسٹیٹس' : 'Status', getOrderStatusLabel(ord.status || 'progress', lang)],
  ];
  if (ord.customerName) rows.push([t.lblCustomer, ord.customerName]);
  if (ord.customerPhone) rows.push([t.lblPhone, ord.customerPhone]);
  if (ord.karigar) rows.push([t.lblKarigar, ord.karigar]);
  if (ord.options && ord.options.length) rows.push([getObTypeLabel(ord.type, lang), ord.options.join('، ')]);
  if (ord.design) rows.push([t.lblDesign, ord.design]);
  if (ord.mainThread) rows.push([t.lblMainThread, ord.mainThread]);
  const mp = [ord.maiPushtThread1, ord.maiPushtThread2].filter(Boolean).join(' + ');
  if (mp) rows.push([t.lblMaiPusht, mp]);
  if (ord.threadColor) rows.push([t.lblThreadColor, ord.threadColor]);
  if (ord.feetaColor) rows.push([t.lblFeetaColor, ord.feetaColor]);
  if (ord.suitCount) rows.push([t.lblSuits, ord.suitCount]);
  if (ord.bookingDate) rows.push([t.lblBookingDate, ord.bookingDate]);
  if (ord.returnDate) rows.push([t.lblReturnDate, ord.returnDate]);
  if (ord.totalAmount) rows.push([t.lblTotalAmount, ord.totalAmount]);
  if (ord.advance) rows.push([t.lblAdvance, ord.advance]);
  if (ord.balance) rows.push([t.lblBalance, ord.balance]);
  return rows;
}

export function compressImageDataUrl(
  dataUrl: string,
  maxSide = 720,
  quality = 0.65
): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      let w = img.width;
      let h = img.height;
      if (w > maxSide || h > maxSide) {
        if (w > h) {
          h = Math.round((h * maxSide) / w);
          w = maxSide;
        } else {
          w = Math.round((w * maxSide) / h);
          h = maxSide;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      } else {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export function wrapCanvasText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = String(text || '').split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const test = current ? current + ' ' + w : w;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      if (ctx.measureText(w).width > maxWidth) {
        let chunk = '';
        for (const ch of w) {
          if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
            lines.push(chunk);
            chunk = ch;
          } else {
            chunk += ch;
          }
        }
        current = chunk;
      } else {
        current = w;
      }
    }
  }
  if (current) lines.push(current);
  return lines.length ? lines : [''];
}

export function saveSlipAsImage(
  ord: OrderItem,
  rows: Array<[string, string]>,
  lang: Lang,
  resolveSrc: (url: string) => string,
  onToast: (msg: string) => void
): void {
  const t = I18N[lang];
  const scale = 2;
  const W = 440;
  const pad = 26;
  const lineStep = 20;
  const hdrH = 74;
  const bx = 14,
    by = 14,
    bw = W - 28;
  const innerL = bx + 16;
  const innerR = bx + bw - 16;
  const labelMaxW = 130;
  const valMaxW = innerR - innerL - labelMaxW - 14;

  function drawAndExport(photoImg: HTMLImageElement | null) {
    const measureCanvas = document.createElement('canvas');
    const mCtx = measureCanvas.getContext('2d');
    if (!mCtx) return;
    mCtx.direction = lang === 'ur' ? 'rtl' : 'ltr';
    mCtx.font = '13px Tahoma, "Noto Sans Arabic", sans-serif';
    const preparedRows = rows.map((r) => {
      const valLines = wrapCanvasText(mCtx, String(r[1]), valMaxW);
      const rH = Math.max(34, valLines.length * lineStep + 14);
      return { label: r[0] + ':', valLines, rH };
    });
    const totalRowsH = preparedRows.reduce((acc, r) => acc + r.rH, 0);

    let imgBlockH = 0;
    let drawW = 0,
      drawH = 0;
    if (photoImg && photoImg.width && photoImg.height) {
      const maxW = W - pad * 2 - 24;
      const maxH = 200;
      const ratio = Math.min(maxW / photoImg.width, maxH / photoImg.height, 1);
      drawW = Math.round(photoImg.width * ratio);
      drawH = Math.round(photoImg.height * ratio);
      imgBlockH = drawH + 22;
    }
    const H = pad * 2 + hdrH + totalRowsH + imgBlockH + 14;
    const canvas = document.createElement('canvas');
    canvas.width = W * scale;
    canvas.height = H * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(scale, scale);
    ctx.direction = lang === 'ur' ? 'rtl' : 'ltr';

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    const bh = H - 28;
    ctx.fillStyle = '#fdfaf8';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 14);
    else ctx.rect(bx, by, bw, bh);
    ctx.fill();

    ctx.save();
    ctx.strokeStyle = '#602c16';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 14);
    else ctx.rect(bx, by, bw, bh);
    ctx.stroke();
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#602c16';
    ctx.font = 'bold 18px Tahoma, "Noto Sans Arabic", sans-serif';
    ctx.fillText(lang === 'ur' ? 'میر برانڈ — آرڈر پرچی' : 'Meer Brand — Order Slip', W / 2, by + 32, bw - 28);

    ctx.fillStyle = '#5c524d';
    ctx.font = '12px Tahoma, "Noto Sans Arabic", sans-serif';
    ctx.fillText(t.slipSub, W / 2, by + 54, bw - 28);

    ctx.strokeStyle = '#602c16';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx + 14, by + 68);
    ctx.lineTo(bx + bw - 14, by + 68);
    ctx.stroke();

    let y = by + 76;
    preparedRows.forEach((r, idx) => {
      const firstLineY = y + 22;
      ctx.fillStyle = '#241c18';
      ctx.font = 'bold 13px Tahoma, "Noto Sans Arabic", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(r.label, innerR, firstLineY, labelMaxW);

      ctx.font = '13px Tahoma, "Noto Sans Arabic", sans-serif';
      ctx.textAlign = 'left';
      r.valLines.forEach((line, li) => {
        ctx.fillText(line, innerL, firstLineY + li * lineStep, valMaxW);
      });

      if (idx < preparedRows.length - 1) {
        ctx.strokeStyle = '#ece3dd';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(innerL, y + r.rH);
        ctx.lineTo(innerR, y + r.rH);
        ctx.stroke();
      }
      y += r.rH;
    });

    if (photoImg && drawW > 0 && drawH > 0) {
      const px = Math.round((W - drawW) / 2);
      const py = y + 12;
      ctx.drawImage(photoImg, px, py, drawW, drawH);
      ctx.strokeStyle = '#dddddd';
      ctx.lineWidth = 1;
      ctx.strokeRect(px, py, drawW, drawH);
    }

    const fileName = 'meer-brand-slip-' + ord.orderNumber + '.png';
    const triggerDownload = (url: string, revoke: boolean) => {
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      if (revoke) setTimeout(() => URL.revokeObjectURL(url), 1500);
      onToast(lang === 'ur' ? 'پرچی تصویر محفوظ ہو گئی!' : 'Slip image saved!');
    };

    try {
      if (canvas.toBlob) {
        canvas.toBlob((blob) => {
          if (blob) triggerDownload(URL.createObjectURL(blob), true);
          else triggerDownload(canvas.toDataURL('image/png'), false);
        }, 'image/png');
      } else {
        triggerDownload(canvas.toDataURL('image/png'), false);
      }
    } catch {
      if (photoImg) {
        drawAndExport(null);
      } else {
        onToast(lang === 'ur' ? 'تصویر محفوظ کرنے میں خرابی آئی' : 'Could not export slip image');
      }
    }
  }

  if (ord.imageUrl) {
    const src = resolveSrc(ord.imageUrl);
    const im = new Image();
    if (!src.startsWith('data:')) im.crossOrigin = 'anonymous';
    im.onload = () => drawAndExport(im);
    im.onerror = () => drawAndExport(null);
    im.src = src;
  } else {
    drawAndExport(null);
  }
}

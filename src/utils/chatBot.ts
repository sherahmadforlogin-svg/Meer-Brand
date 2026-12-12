import type { CatalogData, ChatAction, Lang } from '../types';
import {
  catLabel,
  formatCustomerOrderDetails,
  formatOrderText,
  getKarigarStats,
  getObTypeLabel,
  getOrderStatusLabel,
  localDateStr,
  todayStr,
} from './orderUtils';

export interface OfflineReplyContext {
  lang: Lang;
  isAdmin: boolean;
  data: CatalogData;
  pendingOrderVerify: string | string[] | null;
}

export interface OfflineReplyResult {
  text: string;
  actions?: ChatAction[];
  nextPendingOrderVerify: string | string[] | null;
}

const CHAT_STOP_WORDS = new Set([
  'کا', 'کی', 'کے', 'کو', 'سے', 'میں', 'پر', 'تک', 'نے', 'یہ', 'وہ', 'اس', 'ان', 'جو', 'کہ', 'یا', 'اور', 'بھی', 'ہی', 'تو',
  'ہے', 'ہیں', 'تھا', 'تھی', 'تھے', 'ہو', 'ہوں', 'گا', 'گی', 'گے', 'کر', 'کرو', 'کریں', 'بتا', 'بتائیں', 'دکھا', 'دکھائیں',
  'والا', 'والی', 'والے', 'آج', 'کل', 'سب', 'تمام', 'کتنا', 'کتنے', 'کتنی', 'کون', 'کیا', 'کس', 'کیوں', 'کیسے', 'ہاں', 'جی', 'نہیں', 'مت', 'اب', 'پھر',
  'میرا', 'میرے', 'میری', 'اپنا', 'اپنے', 'اپنی', 'آرڈر', 'نمبر', 'اسٹیٹس', 'چیک', 'تفصیل', 'حساب', 'کھاتہ', 'بقایا', 'آمدنی',
  'قیمت', 'ریٹ', 'ڈیزائن', 'سوٹ', 'نئے', 'ورائٹی', 'سلام', 'السلام', 'علیکم', 'شکریہ', 'ہائے', 'ہیلو', 'دکان', 'رابطہ', 'پتہ',
  'of', 'in', 'to', 'for', 'on', 'at', 'is', 'are', 'the', 'and', 'or', 'my', 'me', 'all', 'no', 'order', 'number', 'status', 'check', 'price', 'design', 'designs', 'new', 'hello', 'hi', 'thanks',
]);

export function getOfflineReply(text: string, ctx: OfflineReplyContext): OfflineReplyResult {
  const q = text.trim().toLowerCase();
  const isUr = ctx.lang === 'ur';
  const designs = ctx.data.designs || [];
  const cats = (ctx.data.settings.categories || []).filter((c) => c !== 'تمام ورائٹی');
  const ob = ctx.data.orderBook || { orders: [], karigars: [], karigarPayments: [] };
  const orders = ob.orders || [];
  const cleanQ = q.replace(/^#/, '');
  let nextPending = ctx.pendingOrderVerify;

  const reply = (txt: string, actions?: ChatAction[]): OfflineReplyResult => ({
    text: txt,
    actions,
    nextPendingOrderVerify: nextPending,
  });

  // CUSTOMER MODE vs ADMIN MODE
  if (!ctx.isAdmin) {
    const explicitNumMatch = cleanQ.match(/(?:#|آرڈر\s*(?:نمبر)?\s*#?|order\s*(?:number|no|#)?\s*#?)(\d+)/);
    if (nextPending && !explicitNumMatch) {
      if (/منسوخ|cancel|بند/.test(q)) {
        nextPending = null;
        return reply(
          isUr
            ? 'آرڈر تصدیق منسوخ کر دی گئی ہے۔ نیا آرڈر نمبر یا نام لکھ کر دوبارہ چیک کر سکتے ہیں۔'
            : 'Order verification cancelled. You can enter an order number or name anytime.'
        );
      }
      const pendingNums = Array.isArray(nextPending) ? nextPending.map(String) : [String(nextPending)];
      const pendingOrds = orders.filter((o) => pendingNums.includes(String(o.orderNumber)));
      const digitsOnly = cleanQ.replace(/\D/g, '');
      if (pendingOrds.length > 0 && digitsOnly.length >= 4) {
        const last4 = digitsOnly.slice(-4);
        const matchedOrds = pendingOrds.filter((o) => {
          const phoneDigits = String(o.customerPhone || '').replace(/\D/g, '');
          return phoneDigits.length >= 4 && phoneDigits.endsWith(last4);
        });
        if (matchedOrds.length > 0) {
          nextPending = null;
          return reply(matchedOrds.map((o) => formatCustomerOrderDetails(o, ctx.lang)).join('\n━━━━━━━━━━\n'));
        }
        return reply(
          isUr
            ? 'فون نمبر کے آخری 4 ہندسے میچ نہیں ہوئے۔ براہِ کرم درست آخری 4 ہندسے درج کریں (یا منسوخ لکھیں)۔'
            : 'The last 4 digits of your phone number did not match. Please enter the correct last 4 digits (or type cancel).'
        );
      }
      const pendingLabel =
        pendingNums.length === 1
          ? `#${pendingNums[0]}`
          : isUr
            ? `${pendingNums.length} آرڈرز`
            : `${pendingNums.length} orders`;
      return reply(
        isUr
          ? `آرڈر ${pendingLabel} کی تصدیق کے لیے براہِ کرم اپنے فون نمبر کے آخری 4 ہندسے لکھ کر بھیجیں (مثلاً: 1708)۔`
          : `Please enter the last 4 digits of your phone number to verify (${pendingLabel}, e.g. 1708).`
      );
    }

    const bareNumMatch = /^\d+$/.test(cleanQ) ? [cleanQ, cleanQ] : null;
    const existingNumMatch = !/\d{4}-\d{2}-\d{2}/.test(cleanQ)
      ? (cleanQ.match(/\b(\d+)\b/g) || []).find((n) => orders.some((o) => String(o.orderNumber) === n))
      : null;
    const numMatch =
      explicitNumMatch || bareNumMatch || (existingNumMatch ? [existingNumMatch, existingNumMatch] : null);
    if (numMatch) {
      const ord = orders.find((o) => String(o.orderNumber) === numMatch[1]);
      if (ord) {
        const phoneDigits = String(ord.customerPhone || '').replace(/\D/g, '');
        if (phoneDigits.length >= 4) {
          nextPending = String(ord.orderNumber);
          return reply(
            isUr
              ? `آرڈر نمبر #${ord.orderNumber} مل گیا ہے! سیکیورٹی تصدیق کے لیے براہِ کرم اپنے فون نمبر کے آخری 4 ہندسے لکھ کر بھیجیں۔`
              : `Order #${ord.orderNumber} found! For verification, please enter the last 4 digits of your phone number.`
          );
        }
        nextPending = null;
        return reply(
          isUr
            ? `آرڈر نمبر #${ord.orderNumber} کے ساتھ کسٹمر کا فون نمبر درج نہیں ہے، اس لیے سیکیورٹی کی وجہ سے تفصیلات صرف دکان/ایڈمن سے چیک کی جا سکتی ہیں۔`
            : `Order #${ord.orderNumber} has no registered customer phone number, so details can only be checked by the shop admin.`
        );
      }
      nextPending = null;
      return reply(
        isUr
          ? `آرڈر نمبر #${numMatch[1]} نہیں ملا۔ براہِ کرم درست آرڈر نمبر درج کریں۔`
          : `Order #${numMatch[1]} was not found.`
      );
    }
    if (/کتنے آرڈر|آمدنی|بقایا|کھاتہ|کاریگر|ہمارے پاس|کل رقم/.test(q)) {
      return reply(
        isUr
          ? 'دکان کا اندرونی حساب اور مکمل آرڈر ریکارڈ دیکھنے کے لیے ایڈمن یا آرڈر بک ٹیب میں لاگ ان کریں۔'
          : 'Please log in as Admin to view internal shop totals, order counts, and karigar ledgers.'
      );
    }

    const custSearchWords = q.split(/\s+/).filter((w) => w.length >= 2 && !CHAT_STOP_WORDS.has(w));
    if (custSearchWords.length > 0) {
      const custNameMatches = orders.filter((o) => {
        const cn = (o.customerName || '').trim().toLowerCase();
        if (!cn) return false;
        if (
          cleanQ.length >= 2 &&
          !CHAT_STOP_WORDS.has(cleanQ) &&
          (cn === cleanQ || (cleanQ.length >= 3 && cn.includes(cleanQ)))
        ) {
          return true;
        }
        const cnTokens = cn.split(/\s+/);
        return custSearchWords.some((w) => cnTokens.includes(w) || (w.length >= 3 && cn.includes(w)));
      });
      if (custNameMatches.length > 0) {
        const verifiable = custNameMatches.filter((o) => String(o.customerPhone || '').replace(/\D/g, '').length >= 4);
        if (verifiable.length > 0) {
          nextPending =
            verifiable.length === 1
              ? String(verifiable[0].orderNumber)
              : verifiable.map((o) => String(o.orderNumber));
          return reply(
            isUr
              ? verifiable.length === 1
                ? `آپ کا آرڈر (#${verifiable[0].orderNumber}) مل گیا ہے! سیکیورٹی تصدیق کے لیے براہِ کرم اپنے فون نمبر کے آخری 4 ہندسے لکھ کر بھیجیں۔`
                : `اس نام سے ${verifiable.length} آرڈرز ملے ہیں! سیکیورٹی تصدیق کے لیے براہِ کرم اپنے فون نمبر کے آخری 4 ہندسے لکھ کر بھیجیں۔`
              : verifiable.length === 1
                ? `Your order (#${verifiable[0].orderNumber}) was found! For verification, please enter the last 4 digits of your phone number.`
                : `Found ${verifiable.length} orders matching that name! For verification, please enter the last 4 digits of your phone number.`
          );
        }
        nextPending = null;
        return reply(
          isUr
            ? 'اس نام سے آرڈر موجود ہے لیکن کسٹمر کا فون نمبر درج نہیں ہے، اس لیے سیکیورٹی کی وجہ سے تفصیلات صرف دکان/ایڈمن سے چیک کی جا سکتی ہیں۔'
            : 'An order under this name exists, but no customer phone number is registered, so details can only be checked by the shop admin.'
        );
      }
    }

    if (/میرا آرڈر|اسٹیٹس چیک|check my order/.test(q)) {
      nextPending = null;
      return reply(
        isUr
          ? 'اپنے آرڈر کی مکمل تفصیل اور اسٹیٹس چیک کرنے کے لیے اپنا آرڈر نمبر (مثلاً: 1000) یا اپنا نام لکھ کر بھیجیں۔'
          : 'To check your order details and status, please type your order number (e.g. 1000) or your name.'
      );
    }
  } else {
    nextPending = null;
    const totalOrders = orders.length;
    const readyOrders = orders.filter((o) => o.status === 'ready');
    const receivedOrders = orders.filter((o) => o.status === 'received');
    const progressOrders = orders.filter((o) => (o.status || 'progress') === 'progress');
    const today = todayStr();
    const todayOrders = orders.filter((o) => o.bookingDate === today);

    const sumField = (list: typeof orders, key: 'totalAmount' | 'advance' | 'balance') =>
      list.reduce((acc, o) => acc + (parseFloat(o[key]) || 0), 0);

    const sortedKarigarsEarly = (ob.karigars || []).slice().sort((a, b) => b.name.length - a.name.length);
    const matchedKarigarEarly = sortedKarigarsEarly.find((k) => q.includes(k.name.toLowerCase()));
    const numMatch =
      cleanQ.match(/(?:#|آرڈر\s*(?:نمبر)?\s*#?|order\s*(?:number|no|#)?\s*#?)(\d+)/) ||
      (!matchedKarigarEarly && !/\d{4}-\d{2}-\d{2}/.test(cleanQ) ? cleanQ.match(/\b(\d+)\b/) : null);
    if (numMatch) {
      const ord = orders.find((o) => String(o.orderNumber) === numMatch[1]);
      if (ord) return reply(formatOrderText(ord, ctx.lang));
      return reply(isUr ? `آرڈر #${numMatch[1]} ریکارڈ میں موجود نہیں ہے۔` : `Order #${numMatch[1]} not found.`);
    }

    if (/بقایا رقم|بقایا والے|بقایا آرڈر|pending balance|balance orders/.test(q)) {
      const balOrders = orders.filter((o) => (parseFloat(o.balance) || 0) > 0);
      if (balOrders.length === 0) {
        return reply(
          isUr ? 'الحمدللہ! اس وقت کسی بھی آرڈر پر کوئی بقایا رقم باقی نہیں ہے۔' : 'No orders currently have a remaining balance.'
        );
      }
      const bTot = sumField(balOrders, 'totalAmount');
      const bAdv = sumField(balOrders, 'advance');
      const bRem = sumField(balOrders, 'balance');
      const hdr = isUr
        ? `💰 بقایا رقم والے آرڈرز (کل: ${balOrders.length}):\n• کل رقم: PKR ${bTot} | ایڈوانس اداکردہ: PKR ${bAdv} | کل بقایا: PKR ${bRem}\n\n`
        : `💰 Pending Balance Orders (Total: ${balOrders.length}):\n• Total: PKR ${bTot} | Advance Paid: PKR ${bAdv} | Remaining Balance: PKR ${bRem}\n\n`;
      const list = balOrders.map((o) => formatOrderText(o, ctx.lang)).join('\n━━━━━━━━━━\n');
      return reply(hdr + list);
    }

    if (/ہفتہ|ماہانہ|weekly|monthly/.test(q)) {
      const nowD = new Date();
      const weekAgoD = new Date(nowD.getTime() - 6 * 86400000);
      const weekStart = localDateStr(weekAgoD);
      const monthPrefix = today.slice(0, 7);
      const weekOrders = orders.filter((o) => o.bookingDate && o.bookingDate >= weekStart && o.bookingDate <= today);
      const monthOrders = orders.filter((o) => o.bookingDate && o.bookingDate.startsWith(monthPrefix));
      const payments = ob.karigarPayments || [];
      const sumPay = (list: typeof payments) => list.reduce((acc, p) => acc + (parseFloat(String(p.amount)) || 0), 0);
      const todayPay = sumPay(payments.filter((p) => p.date === today));
      const weekPay = sumPay(payments.filter((p) => p.date && p.date >= weekStart && p.date <= today));
      const monthPay = sumPay(payments.filter((p) => p.date && p.date.startsWith(monthPrefix)));
      const totPay = sumPay(payments);

      const fmtPeriod = (title: string, list: typeof orders, kPaid: number) =>
        isUr
          ? `${title}:\n• آرڈرز: ${list.length} | کل رقم: PKR ${sumField(list, 'totalAmount')}\n• ایڈوانس اداکردہ: PKR ${sumField(list, 'advance')} | بقایا: PKR ${sumField(list, 'balance')}\n• کاریگر نقد ادائیگی: PKR ${kPaid}`
          : `${title}:\n• Orders: ${list.length} | Total: PKR ${sumField(list, 'totalAmount')}\n• Advance Paid: PKR ${sumField(list, 'advance')} | Balance: PKR ${sumField(list, 'balance')}\n• Karigar Cash Paid: PKR ${kPaid}`;

      return reply(
        [
          fmtPeriod(isUr ? `📅 آج کا حساب (${today})` : `📅 Today (${today})`, todayOrders, todayPay),
          fmtPeriod(
            isUr ? `📆 ہفتہ وار حساب (${weekStart} تا ${today})` : `📆 Weekly (${weekStart} to ${today})`,
            weekOrders,
            weekPay
          ),
          fmtPeriod(isUr ? `🗓️ ماہانہ حساب (${monthPrefix})` : `🗓️ Monthly (${monthPrefix})`, monthOrders, monthPay),
          fmtPeriod(isUr ? `📊 مجموعی حساب (کل ریکارڈ)` : `📊 Overall Total`, orders, totPay),
        ].join('\n━━━━━━━━━━\n')
      );
    }

    if (/آج|today|آمدنی|کل رقم|ایڈوانس|بقایا|حساب|summary|revenue|balance/.test(q) && !/کاریگر/.test(q)) {
      const totRev = sumField(orders, 'totalAmount');
      const totAdv = sumField(orders, 'advance');
      const totBal = sumField(orders, 'balance');
      const todayRev = sumField(todayOrders, 'totalAmount');
      const todayAdv = sumField(todayOrders, 'advance');
      const todayBal = sumField(todayOrders, 'balance');
      return reply(
        isUr
          ? `کاروباری خلاصہ (ریئل ٹائم):\n• کل آرڈرز: ${totalOrders} (جاری: ${progressOrders.length} | تیار: ${readyOrders.length} | وصول شدہ: ${receivedOrders.length})\n• مجموعی کل رقم: PKR ${totRev} | ایڈوانس اداکردہ: PKR ${totAdv} | بقایا: PKR ${totBal}\n• آج (${today}) کے آرڈرز: ${todayOrders.length} | کل رقم: PKR ${todayRev} | ایڈوانس اداکردہ: PKR ${todayAdv} | بقایا: PKR ${todayBal}`
          : `Business Summary:\n• Total Orders: ${totalOrders} (In Progress: ${progressOrders.length} | Ready: ${readyOrders.length} | Received: ${receivedOrders.length})\n• Total Amount: PKR ${totRev} | Advance Paid: PKR ${totAdv} | Balance: PKR ${totBal}\n• Today (${today}): ${todayOrders.length} orders | Amount: PKR ${todayRev} | Advance Paid: PKR ${todayAdv} | Balance: PKR ${todayBal}`
      );
    }

    const formatKarigarFullDetails = (kObj: { name: string; commissionPct: number }) => {
      const st = getKarigarStats(ob, kObj.name);
      const kOrders = orders.filter((o) => o.karigar === kObj.name);
      const kPayments = (ob.karigarPayments || []).filter((p) => p.karigarName === kObj.name);
      const hdr = isUr
        ? `👷 کاریگر: ${kObj.name} (کمیشن: ${kObj.commissionPct}%)\n• کل کمائی: PKR ${st.earned}\n• کل ادا شدہ: PKR ${st.paid}\n• بقایا واجب الادا: PKR ${st.balance}`
        : `👷 Karigar: ${kObj.name} (Commission: ${kObj.commissionPct}%)\n• Total Earned: PKR ${st.earned}\n• Total Paid: PKR ${st.paid}\n• Remaining Balance: PKR ${st.balance}`;

      let ordSec = '';
      if (kOrders.length > 0) {
        const oLines = kOrders
          .map((o) => {
            const tot = parseFloat(o.totalAmount) || 0;
            const pct = typeof o.commissionPct === 'number' ? o.commissionPct : kObj.commissionPct || 50;
            const earn = typeof o.karigarEarning === 'number' ? o.karigarEarning : Math.round((tot * pct) / 100);
            const opts = (o.options || []).join('، ');
            return isUr
              ? `  - آرڈر #${o.orderNumber} (${getObTypeLabel(o.type, ctx.lang)} • ${getOrderStatusLabel(o.status || 'progress', ctx.lang)})\n    کسٹمر: ${o.customerName || '-'} | تاریخ: ${o.bookingDate || '-'} | سوٹ: ${o.suitCount || '-'}${opts ? ' | ' + opts : ''}\n    کل رقم: PKR ${tot} | کاریگر معاوضہ (${pct}%): PKR ${earn}`
              : `  - Order #${o.orderNumber} (${getObTypeLabel(o.type, ctx.lang)} • ${getOrderStatusLabel(o.status || 'progress', ctx.lang)})\n    Customer: ${o.customerName || '-'} | Date: ${o.bookingDate || '-'} | Suits: ${o.suitCount || '-'}${opts ? ' | ' + opts : ''}\n    Total: PKR ${tot} | Earning (${pct}%): PKR ${earn}`;
          })
          .join('\n');
        ordSec = (isUr ? `\n\n📦 آرڈرز کی تفصیل (${kOrders.length}):\n` : `\n\n📦 Orders (${kOrders.length}):\n`) + oLines;
      } else {
        ordSec = isUr ? '\n\n📦 آرڈرز: کوئی آرڈر درج نہیں ہے۔' : '\n\n📦 Orders: None.';
      }

      let paySec = '';
      if (kPayments.length > 0) {
        const pLines = kPayments
          .map((p) => `  - ${p.date || '-'} | PKR ${p.amount}${p.note ? ' (' + p.note + ')' : ''}`)
          .join('\n');
        paySec =
          (isUr ? `\n\n💵 ادائیگیوں کی تفصیل (${kPayments.length}):\n` : `\n\n💵 Payments (${kPayments.length}):\n`) +
          pLines;
      } else {
        paySec = isUr ? '\n\n💵 ادائیگیاں: ابھی کوئی ادائیگی درج نہیں ہے۔' : '\n\n💵 Payments: None recorded.';
      }
      return hdr + ordSec + paySec;
    };

    const isKarigarExplicit = /کاریگر|کھاتہ|معاوضہ|کمیشن|karigar|ledger/.test(q);
    const isStatusOrListQuery =
      /تیار|ready|وصول|received|جاری|progress|کتنے آرڈر|کل آرڈر|تمام آرڈر|آرڈر تلاش|all orders|total orders/.test(q);
    const adminSearchWords = q.split(/\s+/).filter((w) => w.length >= 2 && !CHAT_STOP_WORDS.has(w));
    const earlyCustMatches =
      isKarigarExplicit || isStatusOrListQuery
        ? []
        : orders.filter((o) => {
            const cn = (o.customerName || '').toLowerCase();
            const cp = (o.customerPhone || '').toLowerCase();
            const dn = (o.design || '').toLowerCase();
            const cnTokens = cn.split(/\s+/);
            return (
              (cleanQ.length >= 2 &&
                !CHAT_STOP_WORDS.has(cleanQ) &&
                (cn.includes(cleanQ) || cp.includes(cleanQ) || dn.includes(cleanQ))) ||
              adminSearchWords.some((w) =>
                w.length >= 3 ? cn.includes(w) || cp.includes(w) : cnTokens.includes(w) || cp.includes(w)
              )
            );
          });
    if (earlyCustMatches.length > 0) {
      if (earlyCustMatches.length === 1) return reply(formatOrderText(earlyCustMatches[0], ctx.lang));
      const res = earlyCustMatches.map((o) => formatOrderText(o, ctx.lang)).join('\n━━━━━━━━━━\n');
      return reply(
        (isUr ? `ملتے جلتے آرڈرز (${earlyCustMatches.length}):\n\n` : `Matching Orders (${earlyCustMatches.length}):\n\n`) +
          res
      );
    }

    const sortedKarigars = (ob.karigars || []).slice().sort((a, b) => b.name.length - a.name.length);
    const matchedKarigar = sortedKarigars.find((k) => q.includes(k.name.toLowerCase()));
    if (matchedKarigar || isKarigarExplicit) {
      const list = matchedKarigar ? [matchedKarigar] : ob.karigars || [];
      if (list.length === 0) return reply(isUr ? 'کوئی کاریگر شامل نہیں ہے۔' : 'No karigars configured.');
      return reply(list.map((k) => formatKarigarFullDetails(k)).join('\n━━━━━━━━━━\n'));
    }

    if (/تیار|ready/.test(q)) {
      if (readyOrders.length === 0) {
        return reply(isUr ? 'اس وقت کوئی آرڈر تیار نہیں ہے۔' : 'No orders are Ready right now.');
      }
      const list = readyOrders.map((o) => formatOrderText(o, ctx.lang)).join('\n━━━━━━━━━━\n');
      return reply(
        (isUr
          ? `✅ تیار آرڈرز کی مکمل تفصیل (کل: ${readyOrders.length}):\n\n`
          : `✅ Ready Orders Full Details (Total: ${readyOrders.length}):\n\n`) + list
      );
    }
    if (/وصول|received/.test(q)) {
      if (receivedOrders.length === 0) {
        return reply(isUr ? 'اس وقت کوئی وصول شدہ آرڈر موجود نہیں ہے۔' : 'No Received orders found.');
      }
      const list = receivedOrders.map((o) => formatOrderText(o, ctx.lang)).join('\n━━━━━━━━━━\n');
      return reply(
        (isUr
          ? `📦 وصول شدہ آرڈرز کی مکمل تفصیل (کل: ${receivedOrders.length}):\n\n`
          : `📦 Received Orders Full Details (Total: ${receivedOrders.length}):\n\n`) + list
      );
    }
    if (/جاری|progress/.test(q)) {
      if (progressOrders.length === 0) {
        return reply(isUr ? 'اس وقت کوئی آرڈر جاری نہیں ہے۔' : 'No orders are In Progress right now.');
      }
      const list = progressOrders.map((o) => formatOrderText(o, ctx.lang)).join('\n━━━━━━━━━━\n');
      return reply(
        (isUr
          ? `⏳ جاری آرڈرز کی مکمل تفصیل (کل: ${progressOrders.length}):\n\n`
          : `⏳ In Progress Orders Full Details (Total: ${progressOrders.length}):\n\n`) + list
      );
    }
    if (/کتنے آرڈر|کل آرڈر|تمام آرڈر|آرڈر تلاش|all orders|total orders/.test(q)) {
      const list = orders
        .map(
          (o) =>
            `• #${o.orderNumber} (${getObTypeLabel(o.type, ctx.lang)} • ${getOrderStatusLabel(o.status || 'progress', ctx.lang)}) ${o.customerName || ''}`
        )
        .join('\n');
      return reply(
        isUr
          ? `اس وقت کل ${totalOrders} آرڈرز ہیں (جاری: ${progressOrders.length}، تیار: ${readyOrders.length}، وصول شدہ: ${receivedOrders.length})۔` +
              (list ? '\nتمام آرڈرز:\n' + list : '')
          : `Total ${totalOrders} orders (In Progress: ${progressOrders.length}, Ready: ${readyOrders.length}, Received: ${receivedOrders.length}).` +
              (list ? '\nAll Orders:\n' + list : '')
      );
    }

    const ordMatches = orders.filter((o) => {
      const cn = (o.customerName || '').toLowerCase();
      const cp = (o.customerPhone || '').toLowerCase();
      const dn = (o.design || '').toLowerCase();
      const cnTokens = cn.split(/\s+/);
      return (
        (cleanQ.length >= 2 &&
          !CHAT_STOP_WORDS.has(cleanQ) &&
          (cn.includes(cleanQ) || cp.includes(cleanQ) || dn.includes(cleanQ))) ||
        adminSearchWords.some((w) =>
          w.length >= 3 ? cn.includes(w) || cp.includes(w) : cnTokens.includes(w) || cp.includes(w)
        )
      );
    });
    if (ordMatches.length > 0) {
      if (ordMatches.length === 1) return reply(formatOrderText(ordMatches[0], ctx.lang));
      const res = ordMatches.map((o) => formatOrderText(o, ctx.lang)).join('\n━━━━━━━━━━\n');
      return reply(
        (isUr ? `ملتے جلتے آرڈرز (${ordMatches.length}):\n\n` : `Matching Orders (${ordMatches.length}):\n\n`) + res
      );
    }
  }

  // 1. Live catalog search or "New Designs" button
  const showAllLatest = /نئے ڈیزائن|new designs|latest designs/.test(q);
  const matches = showAllLatest
    ? designs.slice(0, 4)
    : designs.filter((d) => {
        const u = (d.urduName || '').toLowerCase();
        const e = (d.englishName || '').toLowerCase();
        const c = (d.category || '').toLowerCase();
        return (
          (u && q.includes(u)) ||
          (e && q.includes(e)) ||
          (c && q.includes(c)) ||
          q.split(/\s+/).some((w) => w.length > 2 && (u.includes(w) || e.includes(w) || c.includes(w)))
        );
      });
  if (matches.length > 0 && !q.includes('تمام') && !q.includes('all')) {
    const list = matches
      .slice(0, 4)
      .map((d) => {
        const name = isUr ? d.urduName : d.englishName;
        const pr = d.price === 'Inquiry' ? (isUr ? 'رابطہ کریں' : 'Inquiry') : 'PKR ' + d.price;
        return '• ' + name + ' (' + pr + ')';
      })
      .join('\n');
    return reply(
      (isUr ? 'دستیاب ڈیزائنز:\n' : 'Available Designs:\n') + list,
      showAllLatest
        ? [
            {
              label: isUr ? 'واٹس ایپ پر رابطہ / آرڈر کریں' : 'Contact / Order on WhatsApp',
              msg: isUr
                ? 'السلام علیکم! مجھے میر برانڈ کے نئے ڈیزائنز کے بارے میں معلومات چاہئیں۔'
                : 'Hello! I would like information about Meer Brand new designs.',
            },
          ]
        : matches.slice(0, 1).map((d) => {
            const nm = isUr ? d.urduName : d.englishName;
            const pr = d.price === 'Inquiry' ? (isUr ? 'رابطہ کریں' : 'Inquiry') : 'PKR ' + d.price;
            return {
              label: (isUr ? 'واٹس ایپ پر بک کریں: ' : 'Book on WhatsApp: ') + nm,
              msg: (isUr ? 'السلام علیکم! مجھے یہ ڈیزائن بک کروانا ہے: ' : 'Hello! I want to book: ') + nm + ' (' + pr + ')',
            };
          })
    );
  }

  // 1b. App Developer / Creator
  if (/ایپ ڈویلپر|ایپ بنوان|بنانے والا|بنایا|ڈویلپر|شیر احمد|شیراحمد|گل محمد|developer|creator|made this|author|who built|custom app/.test(q)) {
    return reply(
      isUr
        ? '🚀 لاکھوں کے ایپ، اب صرف ہزاروں میں بنوائیں!\nاپنے کاروبار کو جدید ڈیجیٹل دور میں لے آئیں — مہنگے سافٹ ویئر کی فکر چھوڑیں اور اپنی دکان، آن لائن اسٹور، آرڈر بک، کھاتہ، کیٹلاگ یا تعلیمی ادارے کے لیے پروفیشنل اینڈرائیڈ اور ویب ایپ انتہائی مناسب قیمت میں تیار کروائیں۔\n\n👨‍💻 تیار کنندہ (ایپ ڈویلپر): شیر احمد بن مولانا گل محمد رحمہ اللہ\n📞 رابطہ / واٹس ایپ: 03162419493\n\nآج ہی رابطہ کریں اور اپنے کاروبار کے لیے خاص ایپ بنوائیں!'
        : '🚀 Apps worth Lakhs — now built for your business in just Thousands!\nTake your business digital without heavy costs. Get a custom, professional Android & Web app for your shop, online store, order book, ledger, catalog, or institute at an affordable price.\n\n👨‍💻 Developer: Sher Ahmad (S/O Maulana Gul Muhammad R.A.)\n📞 Contact / WhatsApp: 03162419493\n\nMessage today to get a custom app built for your business!',
      [
        {
          label: isUr ? '📲 شیراحمد سے واٹس ایپ پر رابطہ کریں' : '📲 Contact Sher Ahmad on WhatsApp',
          phone: '923162419493',
          msg: isUr
            ? 'السلام علیکم شیراحمد بھائی! مجھے اپنے کاروبار کے لیے ایپ بنوانے کے متعلق معلومات چاہئیں۔'
            : 'Assalam-o-Alaikum Sher Ahmad! I would like to inquire about getting an app developed for my business.',
        },
      ]
    );
  }

  // 1c. About this App
  if (/ایپ|آف لائن|اپڈیٹ|کیسے چل|about app|offline|how it works/.test(q)) {
    return reply(
      isUr
        ? 'میر برانڈ ایپ مکمل طور پر آف لائن بھی کام کرتی ہے۔ جب انٹرنیٹ آن ہوتا ہے تو نئے ڈیزائن خودکار آپ کے فون میں محفوظ ہو جاتے ہیں۔ آپ ہوم سے ڈیزائن دیکھ کر واٹس ایپ پر آرڈر کر سکتے ہیں، یا اسٹوڈیو میں اپنا کسٹم ڈیزائن بنا سکتے ہیں۔'
        : 'The Meer Brand app works completely offline. When online, new designs sync automatically to your device. Browse designs on Home, order via WhatsApp, or build a custom request in Studio.'
    );
  }

  // 2. Greetings
  if (/سلام|salam|hello|hi|hey|کیسے|how are/.test(q)) {
    return reply(
      isUr
        ? 'وعلیکم السلام! میر برانڈ میں خوش آمدید۔ ہمارے پاس ' +
            designs.length +
            ' ڈیزائن موجود ہیں۔ آپ قیمت، ورائٹی، ڈلیوری یا کسٹم کڑھائی کے بارے میں پوچھ سکتے ہیں۔'
        : 'Wa Alaikum Assalam! Welcome to Meer Brand. We have ' +
            designs.length +
            ' designs available. Ask me about prices, categories, delivery, or custom embroidery.'
    );
  }

  // 3. Categories / variety / count
  if (/ورائٹی|قسم|کیٹیگری|کتنے|variety|categor|collection|available|موجود/.test(q)) {
    const catText = cats.map((c) => catLabel(c, ctx.lang)).join('، ');
    return reply(
      isUr
        ? 'ہمارے پاس کل ' + designs.length + ' ڈیزائن ان کیٹیگریز میں موجود ہیں:\n' + catText
        : 'We currently have ' + designs.length + ' designs across: ' + cats.map((c) => catLabel(c, ctx.lang)).join(', ')
    );
  }

  // 4. Prices
  if (/قیمت|ریٹ|پیسے|price|rate|cost|how much/.test(q)) {
    const priced = designs
      .filter((d) => d.price && d.price !== 'Inquiry')
      .slice(0, 4)
      .map((d) => '• ' + (isUr ? d.urduName : d.englishName) + ': PKR ' + d.price)
      .join('\n');
    return reply(
      isUr
        ? 'موجودہ ڈیزائنز کی قیمتیں:\n' + (priced || 'قیمتیں آرڈر کے مطابق طے ہوتی ہیں۔') + '\n\nمزید ڈیزائن ہوم ٹیب پر دیکھیں۔'
        : 'Current prices:\n' + (priced || 'Prices vary by custom work.') + '\n\nCheck the Home tab for all designs.'
    );
  }

  // 5. Delivery / Shipping / COD
  if (/ڈلیوری|پارسل|بھیج|شہر|پاکستان|delivery|shipping|cod|cash|parcel|days|دن/.test(q)) {
    return reply(
      isUr
        ? 'جی ہاں، کوئٹہ سمیت پورے پاکستان میں پارسل / ڈلیوری کی سہولت موجود ہے۔ ڈلیوری چارجز اور وقت جاننے کے لیے واٹس ایپ پر رابطہ کریں۔'
        : 'Yes, we deliver across Quetta and all over Pakistan. Message us on WhatsApp for delivery charges and estimated arrival time.'
    );
  }

  // 6. Fabric / Quality / Stitching
  if (/کپڑا|کوالٹی|مخمل|کاٹن|ریشم|لان|سلائی|ناپ|fabric|quality|stitch|size|velvet|cotton|silk/.test(q)) {
    return reply(
      isUr
        ? 'ہم کاٹن، لان، خالص ریشم اور مخمل پر ہاتھ کی باریک کشیدہ کاری، شیشہ ورک اور زری کا کام کرتے ہیں۔ اپنی پسند کا کپڑا اور ناپ "اسٹوڈیو" ٹیب سے منتخب کر سکتے ہیں۔'
        : 'We craft hand embroidery, mirror work, and zari on Cotton, Lawn, Pure Silk, and Velvet. Use the "Studio" tab to pick your fabric and custom notes.'
    );
  }

  // 7. Wholesale / Bulk
  if (/ہول سیل|تھوک|زیادہ|wholesale|bulk|business|دکاندار/.test(q)) {
    return reply(
      isUr
        ? 'جی ہاں، دکانداروں اور تھوک (Wholesale) آرڈرز کے لیے خصوصی رعایت دستیاب ہے۔ تفصیل کے لیے نصراللہ بلوچ سے واٹس ایپ پر بات کریں۔'
        : 'Yes, special wholesale rates are available for bulk and shop orders. Contact Nasrullah Baloch directly on WhatsApp.'
    );
  }

  // 8. Location / Address
  if (/پتہ|ایڈریس|دکان|کوئٹہ|کہاں|address|location|quetta|shop|where/.test(q)) {
    return reply(
      isUr
        ? 'ہماری دکان مشرقی بائی پاس، گلی نمبر 13، زرغون میڈیکل اسٹریٹ، کوئٹہ بلوچستان میں واقع ہے۔'
        : 'Our shop is located at Eastern Bypass, Street No. 13, Zarghoon Medical Street, Quetta, Balochistan.'
    );
  }

  // 9. Contact / Owner / WhatsApp
  if (/نمبر|فون|واٹس ایپ|نصراللہ|رابطہ|مالک|phone|number|whatsapp|contact|owner/.test(q)) {
    return reply(
      isUr
        ? 'مالک: نصراللہ بلوچ\nواٹس ایپ نمبر: ' +
            ctx.data.settings.whatsapp +
            '\nآپ اوپر سبز بٹن دبا کر براہِ راست میسج کر سکتے ہیں۔'
        : 'Owner: Nasrullah Baloch\nWhatsApp: ' +
            ctx.data.settings.whatsapp +
            '\nTap the green WhatsApp button above to message directly.'
    );
  }

  // 10. Order / Custom
  if (/آرڈر|خرید|کسٹم|کڑھائی|order|buy|custom|embroidery/.test(q)) {
    return reply(
      isUr
        ? 'ہوم ٹیب پر کسی بھی ڈیزائن کے نیچے "آرڈر کریں" دبائیں، یا "اسٹوڈیو" ٹیب میں جا کر اپنا کسٹم ڈیزائن تیار کر کے واٹس ایپ پر بھیجیں۔'
        : 'Tap "Order" under any design on Home, or build a custom request in the "Studio" tab to send on WhatsApp.'
    );
  }

  // 11. Thanks
  if (/شکریہ|جزاک|تھینکس|thank|ok|good|nice|بہت خوب/.test(q)) {
    return reply(
      isUr
        ? 'آپ کا بہت شکریہ! کوئی بھی مزید سوال ہو تو پوچھیں یا واٹس ایپ پر رابطہ کریں۔'
        : 'You are welcome! Feel free to ask anything else or message us on WhatsApp.'
    );
  }

  return reply(
    isUr
      ? 'آپ اپنا آرڈر نمبر لکھ کر آرڈر کی تفصیل چیک کر سکتے ہیں، یا قیمت، ڈلیوری، کپڑے کی کوالٹی اور دکان کے پتے کے بارے میں پوچھ سکتے ہیں۔'
      : 'Type your order number to check full order details, or ask about prices, delivery, fabric quality, or shop address.'
  );
}

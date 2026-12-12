import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  CloudUpload,
  Edit3,
  Image as ImageIcon,
  Lock,
  LogOut,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { getI18n } from '../data/defaultData';
import type {
  AppSettings,
  Lang,
  ObFormState,
  ObSubTab,
  OrderBook,
  OrderItem,
  OrderStatus,
  OrderType,
} from '../types';
import {
  compressImageDataUrl,
  computeOrderBalance,
  formatOrderText,
  getKarigarStats,
  getObTypeLabel,
  getOrderStatusLabel,
  openWhatsApp,
  todayStr,
  waBase,
  waCustomerNotifyUrl,
} from '../utils/orderUtils';
import { SmartImage } from './SmartImage';

interface OrderBookTabProps {
  lang: Lang;
  isAdmin: boolean;
  settings: AppSettings;
  orderBook: OrderBook;
  imageCache: Record<string, string>;
  isSyncing: boolean;
  onCacheImage: (origUrl: string, dataUrl: string) => void;
  onUnlock: (password: string) => Promise<boolean>;
  onLogout: () => void;
  onOpenForgot: () => void;
  onSaveOrder: (order: OrderItem, isEdit: boolean) => void;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => void;
  onDeleteOrder: (orderId: string) => void;
  onSavePayment: (karigarName: string, amount: number, date: string, note: string) => void;
  onDeletePayment: (paymentId: string) => void;
  onCloudSync: () => Promise<void>;
  onOpenSlip: (ord: OrderItem) => void;
  onOpenZoom: (url: string, title: string) => void;
  onOpenLiveCamera: (onCaptured: (compressedDataUrl: string) => void) => void;
  onToast: (msg: string) => void;
}

const emptyObForm = (): ObFormState => ({
  customerName: '',
  customerPhone: '',
  mainThread: '',
  maiPushtThread1: '',
  maiPushtThread2: '',
  threadColor: '',
  feetaColor: '',
  suitCount: '',
  bookingDate: todayStr(),
  returnDate: '',
  totalAmount: '',
  advance: '',
  balance: '',
});

export const OrderBookTab: React.FC<OrderBookTabProps> = ({
  lang,
  isAdmin,
  settings,
  orderBook,
  imageCache,
  isSyncing,
  onCacheImage,
  onUnlock,
  onLogout,
  onOpenForgot,
  onSaveOrder,
  onUpdateOrderStatus,
  onDeleteOrder,
  onSavePayment,
  onDeletePayment,
  onCloudSync,
  onOpenSlip,
  onOpenZoom,
  onOpenLiveCamera,
  onToast,
}) => {
  const t = getI18n(lang);
  const isUr = lang === 'ur';

  const [passInput, setPassInput] = useState('');
  const [subTab, setSubTab] = useState<ObSubTab>('book');
  const [obType, setObType] = useState<OrderType>('kundi');
  const [selectedOpts, setSelectedOpts] = useState<string[]>([]);
  const [selectedDesign, setSelectedDesign] = useState('');
  const [selectedKarigar, setSelectedKarigar] = useState('');
  const [commissionPct, setCommissionPct] = useState(50);
  const [photoData, setPhotoData] = useState('');
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [orderDeleteConfirmId, setOrderDeleteConfirmId] = useState<string | null>(null);
  const [obSearch, setObSearch] = useState('');
  const [form, setForm] = useState<ObFormState>(emptyObForm);

  // Ledger state
  const [ledgerFilter, setLedgerFilter] = useState('ALL');
  const [payKarigar, setPayKarigar] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(() => todayStr());
  const [payNote, setPayNote] = useState('');

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const formCardRef = useRef<HTMLDivElement>(null);
  const passInputRef = useRef<HTMLInputElement>(null);

  const editingOrd = editingOrderId ? orderBook.orders.find((o) => o.id === editingOrderId) || null : null;
  const activeOrderNumber = editingOrd ? editingOrd.orderNumber : orderBook.nextOrderNumber;

  const { balance: computedBalance, advanceExceeds } = useMemo(
    () => computeOrderBalance(form.totalAmount, form.advance),
    [form.totalAmount, form.advance]
  );

  const previewEarning = useMemo(() => {
    const tot = Math.max(0, parseFloat(form.totalAmount) || 0);
    return Math.round((tot * (Number(commissionPct) || 0)) / 100);
  }, [form.totalAmount, commissionPct]);

  const today = todayStr();
  const dueToday = useMemo(
    () => orderBook.orders.filter((o) => (o.status || 'progress') !== 'received' && o.returnDate === today),
    [orderBook.orders, today]
  );
  const overdue = useMemo(
    () => orderBook.orders.filter((o) => (o.status || 'progress') !== 'received' && o.returnDate && o.returnDate < today),
    [orderBook.orders, today]
  );

  const filteredOrders = useMemo(() => {
    const q = obSearch.trim().toLowerCase().replace(/^#/, '');
    return orderBook.orders.filter((o) => {
      if (!q) return true;
      return (
        String(o.orderNumber).includes(q) ||
        getObTypeLabel(o.type, lang).toLowerCase().includes(q) ||
        getOrderStatusLabel(o.status || 'progress', lang).toLowerCase().includes(q) ||
        (o.customerName && o.customerName.toLowerCase().includes(q)) ||
        (o.customerPhone && o.customerPhone.toLowerCase().includes(q)) ||
        (o.design && o.design.toLowerCase().includes(q)) ||
        (o.karigar && o.karigar.toLowerCase().includes(q)) ||
        (o.options && o.options.join(' ').toLowerCase().includes(q))
      );
    });
  }, [orderBook.orders, obSearch, lang]);

  const historicalKarigars = useMemo(() => {
    const active = new Set(orderBook.karigars.map((k) => k.name));
    const names: string[] = [];
    orderBook.orders.forEach((o) => {
      if (o.karigar && !active.has(o.karigar) && !names.includes(o.karigar)) names.push(o.karigar);
    });
    orderBook.karigarPayments.forEach((p) => {
      if (p.karigarName && !active.has(p.karigarName) && !names.includes(p.karigarName)) names.push(p.karigarName);
    });
    return names;
  }, [orderBook.karigars, orderBook.orders, orderBook.karigarPayments]);

  const ledgerStats = useMemo(() => getKarigarStats(orderBook, ledgerFilter), [orderBook, ledgerFilter]);

  const ledgerEntries = useMemo(() => {
    const entries: Array<{
      kind: 'order' | 'payment';
      id?: string;
      date: string;
      ts: number;
      title: string;
      sub: string;
      amount: string;
    }> = [];
    orderBook.orders.forEach((o) => {
      if (!o.karigar) return;
      if (ledgerFilter !== 'ALL' && o.karigar !== ledgerFilter) return;
      const tot = parseFloat(o.totalAmount) || 0;
      const pct = typeof o.commissionPct === 'number' ? o.commissionPct : 50;
      const earn = typeof o.karigarEarning === 'number' ? o.karigarEarning : Math.round((tot * pct) / 100);
      entries.push({
        kind: 'order',
        date: o.bookingDate || '',
        ts: Number(o.id) || 0,
        title: `#${o.orderNumber} • ${o.karigar} (${pct}%)`,
        sub: [getObTypeLabel(o.type, lang), (o.options || []).join('، '), o.suitCount ? t.lblSuits + ': ' + o.suitCount : '']
          .filter(Boolean)
          .join(' | '),
        amount: '+ ' + earn,
      });
    });
    orderBook.karigarPayments.forEach((p) => {
      if (ledgerFilter !== 'ALL' && p.karigarName !== ledgerFilter) return;
      entries.push({
        kind: 'payment',
        id: p.id,
        date: p.date || '',
        ts: Number(p.id) || 0,
        title: `${t.lblPaymentWord} • ${p.karigarName}`,
        sub: p.note || t.lblCashPaid,
        amount: '- ' + p.amount,
      });
    });
    return entries.sort((a, b) => b.ts - a.ts);
  }, [orderBook.orders, orderBook.karigarPayments, ledgerFilter, lang, t]);

  const resetFormState = () => {
    setEditingOrderId(null);
    setSelectedOpts([]);
    setSelectedDesign('');
    setSelectedKarigar('');
    setPhotoData('');
    setForm(emptyObForm());
    if (cameraInputRef.current) cameraInputRef.current.value = '';
    if (galleryInputRef.current) galleryInputRef.current.value = '';
  };

  const buildOrderPayload = (orderNum: number, existingId?: string, existingStatus?: OrderStatus): OrderItem => {
    const tot = Math.max(0, parseFloat(form.totalAmount) || 0);
    const pct = selectedKarigar ? Number(commissionPct) || 0 : 0;
    const earn = selectedKarigar ? Math.round((tot * pct) / 100) : 0;
    return {
      id: existingId || String(Date.now()),
      updatedAt: Date.now(),
      orderNumber: orderNum,
      status: existingStatus || 'progress',
      type: obType,
      options: selectedOpts.slice(),
      design: obType === 'mausam' ? selectedDesign : '',
      karigar: selectedKarigar || '',
      commissionPct: pct,
      karigarEarning: earn,
      imageUrl: photoData || '',
      customerName: form.customerName.trim(),
      customerPhone: form.customerPhone.trim(),
      mainThread: form.mainThread.trim(),
      maiPushtThread1: form.maiPushtThread1.trim(),
      maiPushtThread2: form.maiPushtThread2.trim(),
      threadColor: form.threadColor.trim(),
      feetaColor: form.feetaColor.trim(),
      suitCount: form.suitCount.trim(),
      bookingDate: form.bookingDate,
      returnDate: form.returnDate,
      totalAmount: form.totalAmount,
      advance: form.advance,
      balance: computedBalance,
    };
  };

  const handleSave = () => {
    if (editingOrd) {
      const updated = buildOrderPayload(editingOrd.orderNumber, editingOrd.id, editingOrd.status || 'progress');
      onSaveOrder(updated, true);
      resetFormState();
      onToast(t.obUpdatedMsg);
      return;
    }
    const created = buildOrderPayload(orderBook.nextOrderNumber, undefined, 'progress');
    onSaveOrder(created, false);
    resetFormState();
    onToast(t.obSavedMsg);
  };

  const handleEditOrder = (ord: OrderItem) => {
    setEditingOrderId(ord.id);
    setSubTab('book');
    setObType(ord.type || 'kundi');
    setSelectedOpts(Array.isArray(ord.options) ? ord.options.slice() : []);
    setSelectedDesign(ord.design || '');
    setSelectedKarigar(ord.karigar || '');
    setCommissionPct(typeof ord.commissionPct === 'number' ? ord.commissionPct : 50);
    setPhotoData(ord.imageUrl || '');
    setForm({
      customerName: ord.customerName || '',
      customerPhone: ord.customerPhone || '',
      mainThread: ord.mainThread || '',
      maiPushtThread1: ord.maiPushtThread1 || '',
      maiPushtThread2: ord.maiPushtThread2 || '',
      threadColor: ord.threadColor || '',
      feetaColor: ord.feetaColor || '',
      suitCount: ord.suitCount || '',
      bookingDate: ord.bookingDate || todayStr(),
      returnDate: ord.returnDate || '',
      totalAmount: ord.totalAmount !== undefined ? String(ord.totalAmount) : '',
      advance: ord.advance !== undefined ? String(ord.advance) : '',
      balance: ord.balance !== undefined ? String(ord.balance) : '',
    });
    setTimeout(() => {
      formCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  const handlePhotoFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const raw = String(ev.target?.result || '');
      const compressed = await compressImageDataUrl(raw, 720, 0.65);
      setPhotoData(compressed);
    };
    reader.readAsDataURL(file);
  };

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onUnlock(passInput);
    setPassInput('');
    if (!ok) {
      onToast(t.wrongPass);
      passInputRef.current?.focus();
    }
  };

  if (!isAdmin) {
    return (
      <section id="tab-lab" role="tabpanel" aria-labelledby="nav-btn-lab" className="mx-auto max-w-md py-6">
        <form
          id="ob-lock-box"
          onSubmit={handleUnlockSubmit}
          className="rounded-[26px] border border-[#4A2010]/10 bg-white p-7 text-center shadow-[0_14px_34px_-14px_rgba(74,32,16,0.14)]"
        >
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FAF7F2] text-[#4A2010]">
            <Lock className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className={`mb-1.5 text-base font-black text-[#4A2010] ${isUr ? 'leading-[1.95]' : ''}`}>
            {t.labTitle}
          </h2>
          <p id="ob-lock-prompt" className={`mb-5 text-xs font-semibold text-[#6C5D55] ${isUr ? 'leading-[2.0]' : 'leading-relaxed'}`}>
            {isUr
              ? 'آرڈر بک اور کاریگر کھاتہ کھولنے کے لیے ایڈمن پاس ورڈ درج کریں'
              : 'Enter Admin Password to open Order Book & Karigar Ledger'}
          </p>
          <input
            ref={passInputRef}
            type="password"
            id="ob-pass-input"
            value={passInput}
            onChange={(e) => setPassInput(e.target.value)}
            placeholder="•••••••"
            aria-label="Order Book Password"
            className="mb-4 min-h-[46px] w-full rounded-2xl border border-[#4A2010]/15 bg-[#FAF7F2] px-4 text-center text-sm font-bold tracking-[0.35em] text-[#241914] focus:border-[#C89F38] focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            id="ob-unlock-btn"
            className={`min-h-[48px] w-full cursor-pointer rounded-2xl bg-[#4A2010] px-5 py-2 text-sm font-extrabold text-[#EAD08B] shadow-sm transition-colors hover:bg-[#612C17] ${isUr ? 'leading-[1.9]' : ''}`}
          >
            {t.loginBtn}
          </button>
          <button
            type="button"
            id="ob-forgot-btn"
            onClick={onOpenForgot}
            className={`mt-4 cursor-pointer py-1 text-xs font-extrabold text-[#4A2010] underline underline-offset-4 hover:text-[#612C17] ${isUr ? 'leading-[1.9]' : ''}`}
          >
            {isUr ? 'پاسورڈ بھول گئے؟' : 'Forgot Password?'}
          </button>
        </form>
      </section>
    );
  }

  const effectivePayKarigar = payKarigar || orderBook.karigars[0]?.name || '';
  const dispPhotoSrc = photoData && imageCache[photoData] ? imageCache[photoData] : photoData;

  return (
    <section id="tab-lab" role="tabpanel" aria-labelledby="nav-btn-lab" className="mx-auto max-w-5xl space-y-5">
      {/* Sub-tabs & Logout */}
      <div className="flex items-center gap-2.5">
        <div className="grid flex-1 grid-cols-2 gap-2 rounded-2xl border border-[#4A2010]/10 bg-white p-1.5 shadow-xs">
          <button
            type="button"
            id="ob-subtab-book"
            onClick={() => setSubTab('book')}
            className={`min-h-[44px] cursor-pointer rounded-xl px-2 py-1.5 text-[13px] font-extrabold transition-colors ${isUr ? 'leading-[1.9]' : ''} ${
              subTab === 'book'
                ? 'bg-[#4A2010] text-[#EAD08B] shadow-xs'
                : 'text-[#6C5D55] hover:bg-[#FAF7F2] hover:text-[#4A2010]'
            }`}
          >
            {isUr ? 'آرڈر بک' : 'Order Book'}
          </button>
          <button
            type="button"
            id="ob-subtab-ledger"
            onClick={() => setSubTab('ledger')}
            className={`min-h-[44px] cursor-pointer rounded-xl px-2 py-1.5 text-[13px] font-extrabold transition-colors ${isUr ? 'leading-[1.9]' : ''} ${
              subTab === 'ledger'
                ? 'bg-[#4A2010] text-[#EAD08B] shadow-xs'
                : 'text-[#6C5D55] hover:bg-[#FAF7F2] hover:text-[#4A2010]'
            }`}
          >
            {isUr ? 'کاریگر کھاتہ' : 'Karigar Ledger'}
          </button>
        </div>

        <button
          type="button"
          id="ob-logout-btn"
          onClick={() => {
            resetFormState();
            onLogout();
          }}
          className={`inline-flex min-h-[46px] shrink-0 cursor-pointer items-center gap-1.5 rounded-2xl border border-red-200 bg-white px-3.5 py-1.5 text-xs font-extrabold text-red-600 shadow-xs transition-colors hover:bg-red-50 ${isUr ? 'leading-[1.85]' : ''}`}
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t.logout}</span>
        </button>
      </div>

      {subTab === 'book' ? (
        <div className="space-y-5">
          {/* Return Date Alert */}
          {(dueToday.length > 0 || overdue.length > 0) && (
            <div
              id="ob-return-alert"
              role="status"
              className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50/90 px-4 py-3 text-xs leading-relaxed font-extrabold text-red-800"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
              <span>
                {(isUr ? 'واپسی کی تاریخ الرٹ — ' : 'Return Date Alert — ') +
                  [
                    dueToday.length > 0
                      ? (isUr ? 'آج واپسی کے آرڈرز: ' : 'Due today: ') +
                        dueToday.length +
                        ' (' +
                        dueToday
                          .slice(0, 4)
                          .map((o) => '#' + o.orderNumber)
                          .join('، ') +
                        ')'
                      : '',
                    overdue.length > 0
                      ? (isUr ? 'تاریخ گزرے ہوئے آرڈرز: ' : 'Overdue: ') +
                        overdue.length +
                        ' (' +
                        overdue
                          .slice(0, 4)
                          .map((o) => '#' + o.orderNumber)
                          .join('، ') +
                        ')'
                      : '',
                  ]
                    .filter(Boolean)
                    .join(' | ')}
              </span>
            </div>
          )}

          {/* Order Form Card */}
          <div
            ref={formCardRef}
            id="ob-form-card"
            className="rounded-[24px] border border-[#4A2010]/10 bg-white p-5 shadow-[0_10px_28px_-14px_rgba(74,32,16,0.14)] sm:p-6"
          >
            {editingOrd && (
              <div
                id="ob-edit-banner"
                className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-extrabold text-amber-900"
              >
                <span id="ob-edit-banner-text">
                  {isUr
                    ? `✏️ آپ آرڈر #${editingOrd.orderNumber} میں ترمیم (Edit) کر رہے ہیں`
                    : `✏️ Editing Order #${editingOrd.orderNumber}`}
                </span>
                <button
                  type="button"
                  id="ob-cancel-edit-btn"
                  onClick={() => {
                    resetFormState();
                    onToast(isUr ? 'ایڈٹ منسوخ کر دیا گیا' : 'Edit cancelled');
                  }}
                  className="cursor-pointer rounded-xl bg-red-600 px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-red-700"
                >
                  {isUr ? 'منسوخ کریں' : 'Cancel'}
                </button>
              </div>
            )}

            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#4A2010]/10 pb-4">
              <div>
                <h2 id="lab-title" className="text-lg font-black text-[#4A2010]">
                  {t.labTitle}
                </h2>
                <p id="lab-desc" className="mt-0.5 text-xs font-medium text-[#6C5D55]">
                  {t.labDesc}
                </p>
              </div>
              <div className="inline-flex items-center gap-2 rounded-2xl border border-[#C89F38]/40 bg-[#FAF7F2] px-4 py-2 text-xs font-extrabold text-[#4A2010]">
                <span id="ob-num-lbl">{t.obNumLbl}</span>
                <span id="ob-current-num" className="tabular-nums text-sm font-black text-[#4A2010]">
                  #{activeOrderNumber}
                </span>
              </div>
            </div>

            {/* Embroidery Type Switcher */}
            <div role="group" aria-label="Order Type" className="mb-4 grid grid-cols-3 gap-2">
              {(['kundi', 'zigzag', 'mausam'] as const).map((tp) => {
                const active = obType === tp;
                return (
                  <button
                    key={tp}
                    type="button"
                    onClick={() => {
                      setObType(tp);
                      setSelectedOpts([]);
                      setSelectedDesign('');
                    }}
                    className={`min-h-[42px] cursor-pointer rounded-xl border text-[13px] font-extrabold transition-colors ${
                      active
                        ? 'border-[#4A2010] bg-[#4A2010] text-[#EAD08B] shadow-xs'
                        : 'border-[#4A2010]/12 bg-[#FAF7F2] text-[#6C5D55] hover:border-[#4A2010]/30 hover:text-[#4A2010]'
                    }`}
                  >
                    {getObTypeLabel(tp, lang)}
                  </button>
                );
              })}
            </div>

            {/* Style Options & Karigar Selection */}
            <div className="mb-4 grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-[#4A2010]/10 bg-[#FAF7F2]/80 p-4">
                <div className="mb-2.5 text-xs font-extrabold text-[#4A2010]">
                  {getObTypeLabel(obType, lang)}:
                </div>
                <div className="flex flex-wrap gap-2">
                  {(orderBook.options[obType] || []).map((opt) => {
                    const active = selectedOpts.includes(opt);
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() =>
                          setSelectedOpts((prev) =>
                            prev.includes(opt) ? prev.filter((x) => x !== opt) : [...prev, opt]
                          )
                        }
                        className={`min-h-[36px] cursor-pointer rounded-full border px-3.5 py-1 text-xs font-bold transition-colors ${
                          active
                            ? 'border-[#4A2010] bg-[#4A2010] text-[#EAD08B]'
                            : 'border-[#4A2010]/15 bg-white text-[#241914] hover:border-[#C89F38]'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-[#4A2010]/10 bg-[#FAF7F2]/80 p-4">
                <div className="mb-2.5 text-xs font-extrabold text-[#4A2010]">{t.obKarigarLbl}</div>
                <div className="flex flex-wrap gap-2">
                  {orderBook.karigars.map((kObj) => {
                    const active = selectedKarigar === kObj.name;
                    return (
                      <button
                        key={kObj.name}
                        type="button"
                        onClick={() => {
                          if (active) {
                            setSelectedKarigar('');
                          } else {
                            setSelectedKarigar(kObj.name);
                            setCommissionPct(kObj.commissionPct);
                          }
                        }}
                        className={`min-h-[36px] cursor-pointer rounded-full border px-3.5 py-1 text-xs font-bold transition-colors ${
                          active
                            ? 'border-[#4A2010] bg-[#4A2010] text-[#EAD08B]'
                            : 'border-[#4A2010]/15 bg-white text-[#241914] hover:border-[#C89F38]'
                        }`}
                      >
                        {kObj.name} ({kObj.commissionPct}%)
                      </button>
                    );
                  })}
                </div>

                {selectedKarigar && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#4A2010]/10 pt-3">
                    <label htmlFor="ob-f-comm-pct" className="text-xs font-bold text-[#6C5D55]">
                      {t.commPctLbl}
                    </label>
                    <input
                      type="number"
                      id="ob-f-comm-pct"
                      min={0}
                      max={100}
                      value={commissionPct}
                      onChange={(e) =>
                        setCommissionPct(Math.max(0, Math.min(100, Number(e.target.value) || 0)))
                      }
                      className="tabular-nums min-h-[36px] w-20 rounded-xl border border-[#4A2010]/15 bg-white px-2.5 text-xs font-bold text-[#241914] focus:border-[#C89F38] focus:outline-none"
                    />
                    <span className="tabular-nums text-xs font-extrabold text-[#007E62]">
                      {(isUr ? 'معاوضہ: PKR ' : 'Earning: PKR ') + previewEarning}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Dynamic Order Form Fields */}
            <div className="mb-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label htmlFor="ob-f-cname" className="mb-1 block text-xs font-bold text-[#6C5D55]">
                  {isUr ? 'کسٹمر کا نام' : 'Customer Name'}
                </label>
                <input
                  id="ob-f-cname"
                  type="text"
                  value={form.customerName}
                  onChange={(e) => setForm((f) => ({ ...f, customerName: e.target.value }))}
                  placeholder={isUr ? 'گاہک کا نام لکھیں' : 'Customer name'}
                  className="min-h-[42px] w-full rounded-xl border border-[#4A2010]/15 bg-[#FAF7F2] px-3.5 text-[13px] font-medium focus:border-[#C89F38] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="ob-f-cphone" className="mb-1 block text-xs font-bold text-[#6C5D55]">
                  {isUr ? 'فون نمبر' : 'Phone Number'}
                </label>
                <input
                  id="ob-f-cphone"
                  type="tel"
                  value={form.customerPhone}
                  onChange={(e) => setForm((f) => ({ ...f, customerPhone: e.target.value }))}
                  placeholder="03XX-XXXXXXX"
                  className="tabular-nums min-h-[42px] w-full rounded-xl border border-[#4A2010]/15 bg-[#FAF7F2] px-3.5 text-[13px] font-medium focus:border-[#C89F38] focus:bg-white focus:outline-none"
                />
              </div>

              {obType === 'kundi' && (
                <>
                  <div>
                    <label htmlFor="ob-f-main-thread" className="mb-1 block text-xs font-bold text-[#6C5D55]">
                      {isUr ? 'مین دھاگہ' : 'Main Thread'}
                    </label>
                    <input
                      id="ob-f-main-thread"
                      type="text"
                      value={form.mainThread}
                      onChange={(e) => setForm((f) => ({ ...f, mainThread: e.target.value }))}
                      placeholder={isUr ? 'مین دھاگہ لکھیں' : 'Enter main thread'}
                      className="min-h-[42px] w-full rounded-xl border border-[#4A2010]/15 bg-[#FAF7F2] px-3.5 text-[13px] font-medium focus:border-[#C89F38] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <span className="mb-1 block text-xs font-bold text-[#6C5D55]">
                      {isUr ? 'مائی پشت دھاگہ' : 'Mai Pusht Thread'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        aria-label={isUr ? 'دھاگہ 1' : 'Thread 1'}
                        value={form.maiPushtThread1}
                        onChange={(e) => setForm((f) => ({ ...f, maiPushtThread1: e.target.value }))}
                        placeholder={isUr ? 'دھاگہ 1' : 'Thread 1'}
                        className="min-h-[42px] w-full rounded-xl border border-[#4A2010]/15 bg-[#FAF7F2] px-3 text-[13px] font-medium focus:border-[#C89F38] focus:bg-white focus:outline-none"
                      />
                      <span className="font-black text-[#4A2010]">+</span>
                      <input
                        type="text"
                        aria-label={isUr ? 'دھاگہ 2' : 'Thread 2'}
                        value={form.maiPushtThread2}
                        onChange={(e) => setForm((f) => ({ ...f, maiPushtThread2: e.target.value }))}
                        placeholder={isUr ? 'دھاگہ 2' : 'Thread 2'}
                        className="min-h-[42px] w-full rounded-xl border border-[#4A2010]/15 bg-[#FAF7F2] px-3 text-[13px] font-medium focus:border-[#C89F38] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                </>
              )}

              {obType === 'zigzag' && (
                <>
                  <div>
                    <label htmlFor="ob-f-tcolor" className="mb-1 block text-xs font-bold text-[#6C5D55]">
                      {isUr ? 'دھاگہ کلر' : 'Thread Color'}
                    </label>
                    <input
                      id="ob-f-tcolor"
                      type="text"
                      value={form.threadColor}
                      onChange={(e) => setForm((f) => ({ ...f, threadColor: e.target.value }))}
                      placeholder={isUr ? 'دھاگہ کلر لکھیں' : 'Enter thread color'}
                      className="min-h-[42px] w-full rounded-xl border border-[#4A2010]/15 bg-[#FAF7F2] px-3.5 text-[13px] font-medium focus:border-[#C89F38] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="ob-f-fcolor" className="mb-1 block text-xs font-bold text-[#6C5D55]">
                      {isUr ? 'فیتہ کلر' : 'Feeta Color'}
                    </label>
                    <input
                      id="ob-f-fcolor"
                      type="text"
                      value={form.feetaColor}
                      onChange={(e) => setForm((f) => ({ ...f, feetaColor: e.target.value }))}
                      placeholder={isUr ? 'فیتہ کلر لکھیں' : 'Enter feeta color'}
                      className="min-h-[42px] w-full rounded-xl border border-[#4A2010]/15 bg-[#FAF7F2] px-3.5 text-[13px] font-medium focus:border-[#C89F38] focus:bg-white focus:outline-none"
                    />
                  </div>
                </>
              )}

              {obType === 'mausam' && (
                <>
                  <div>
                    <label htmlFor="ob-f-main-thread" className="mb-1 block text-xs font-bold text-[#6C5D55]">
                      {isUr ? 'مین دھاگہ' : 'Main Thread'}
                    </label>
                    <input
                      id="ob-f-main-thread"
                      type="text"
                      value={form.mainThread}
                      onChange={(e) => setForm((f) => ({ ...f, mainThread: e.target.value }))}
                      placeholder={isUr ? 'مین دھاگہ لکھیں' : 'Enter main thread'}
                      className="min-h-[42px] w-full rounded-xl border border-[#4A2010]/15 bg-[#FAF7F2] px-3.5 text-[13px] font-medium focus:border-[#C89F38] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="ob-f-mp-thread" className="mb-1 block text-xs font-bold text-[#6C5D55]">
                      {isUr ? 'مائی پشت دھاگہ' : 'Mai Pusht Thread'}
                    </label>
                    <input
                      id="ob-f-mp-thread"
                      type="text"
                      value={form.maiPushtThread1}
                      onChange={(e) => setForm((f) => ({ ...f, maiPushtThread1: e.target.value }))}
                      placeholder={isUr ? 'مائی پشت دھاگہ لکھیں' : 'Enter mai pusht thread'}
                      className="min-h-[42px] w-full rounded-xl border border-[#4A2010]/15 bg-[#FAF7F2] px-3.5 text-[13px] font-medium focus:border-[#C89F38] focus:bg-white focus:outline-none"
                    />
                  </div>
                </>
              )}

              <div>
                <label htmlFor="ob-f-suits" className="mb-1 block text-xs font-bold text-[#6C5D55]">
                  {isUr ? 'تعداد سوٹ:' : 'Total Suits:'}
                </label>
                <input
                  id="ob-f-suits"
                  type="number"
                  min={0}
                  value={form.suitCount}
                  onChange={(e) => setForm((f) => ({ ...f, suitCount: e.target.value }))}
                  placeholder={isUr ? 'تعداد' : 'Count'}
                  className="tabular-nums min-h-[42px] w-full rounded-xl border border-[#4A2010]/15 bg-[#FAF7F2] px-3.5 text-[13px] font-medium focus:border-[#C89F38] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="ob-f-bdate" className="mb-1 block text-xs font-bold text-[#6C5D55]">
                  {isUr ? 'تاریخ بکنگ:' : 'Booking Date:'}
                </label>
                <input
                  id="ob-f-bdate"
                  type="date"
                  value={form.bookingDate}
                  onChange={(e) => setForm((f) => ({ ...f, bookingDate: e.target.value }))}
                  className="tabular-nums min-h-[42px] w-full rounded-xl border border-[#4A2010]/15 bg-[#FAF7F2] px-3.5 text-[13px] font-medium focus:border-[#C89F38] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="ob-f-rdate" className="mb-1 block text-xs font-bold text-[#6C5D55]">
                  {isUr ? 'تاریخ واپسی:' : 'Return Date:'}
                </label>
                <input
                  id="ob-f-rdate"
                  type="date"
                  value={form.returnDate}
                  onChange={(e) => setForm((f) => ({ ...f, returnDate: e.target.value }))}
                  className="tabular-nums min-h-[42px] w-full rounded-xl border border-[#4A2010]/15 bg-[#FAF7F2] px-3.5 text-[13px] font-medium focus:border-[#C89F38] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="ob-f-total" className="mb-1 block text-xs font-bold text-[#6C5D55]">
                  {obType === 'zigzag'
                    ? isUr
                      ? 'رقم:'
                      : 'Amount:'
                    : isUr
                      ? 'کل رقم:'
                      : 'Total Amount:'}
                </label>
                <input
                  id="ob-f-total"
                  type="number"
                  min={0}
                  value={form.totalAmount}
                  onChange={(e) => setForm((f) => ({ ...f, totalAmount: e.target.value }))}
                  placeholder="0"
                  className="tabular-nums min-h-[42px] w-full rounded-xl border border-[#4A2010]/15 bg-[#FAF7F2] px-3.5 text-[13px] font-medium focus:border-[#C89F38] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="ob-f-advance" className="mb-1 block text-xs font-bold text-[#6C5D55]">
                  {isUr ? 'ایڈوانس:' : 'Advance:'}
                </label>
                <input
                  id="ob-f-advance"
                  type="number"
                  min={0}
                  value={form.advance}
                  onChange={(e) => setForm((f) => ({ ...f, advance: e.target.value }))}
                  placeholder="0"
                  className={`tabular-nums min-h-[42px] w-full rounded-xl border bg-[#FAF7F2] px-3.5 text-[13px] font-medium focus:bg-white focus:outline-none ${
                    advanceExceeds ? 'border-amber-500' : 'border-[#4A2010]/15 focus:border-[#C89F38]'
                  }`}
                />
              </div>

              <div>
                <label htmlFor="ob-f-balance" className="mb-1 block text-xs font-bold text-[#6C5D55]">
                  {isUr ? 'بقایا:' : 'Balance:'}
                </label>
                <input
                  id="ob-f-balance"
                  type="number"
                  readOnly
                  aria-readonly="true"
                  value={computedBalance}
                  placeholder="0"
                  className="tabular-nums min-h-[42px] w-full cursor-default rounded-xl border border-[#4A2010]/12 bg-[#F2ECE4] px-3.5 text-[13px] font-extrabold text-[#4A2010]"
                />
              </div>
            </div>

            {advanceExceeds && (
              <div
                id="ob-advance-warning"
                role="alert"
                className="mb-4 rounded-xl border border-amber-400 bg-amber-50 px-3.5 py-2 text-xs font-extrabold text-amber-900"
              >
                {t.advanceExceedsWarn}
              </div>
            )}

            {/* Photo Upload & Camera */}
            <div className="mb-5 rounded-2xl border border-[#4A2010]/10 bg-[#FAF7F2]/80 p-3.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  id="ob-open-camera-btn"
                  onClick={() =>
                    onOpenLiveCamera((compressed) => {
                      setPhotoData(compressed);
                    })
                  }
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl bg-[#4A2010] px-4 py-2 text-xs font-extrabold text-[#EAD08B] transition-colors hover:bg-[#612C17]"
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  <span>{isUr ? 'کیمرہ سے تصویر لیں' : 'Take Photo'}</span>
                </button>
                <input
                  ref={cameraInputRef}
                  type="file"
                  id="ob-camera-input"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => handlePhotoFile(e.target.files?.[0])}
                  className="hidden"
                />

                <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border border-[#4A2010]/20 bg-white px-4 py-2 text-xs font-extrabold text-[#4A2010] transition-colors hover:border-[#C89F38]">
                  <ImageIcon className="h-4 w-4" aria-hidden="true" />
                  <span>{isUr ? 'گیلری سے منتخب کریں' : 'Choose from Gallery'}</span>
                  <input
                    ref={galleryInputRef}
                    type="file"
                    id="ob-gallery-input"
                    accept="image/*"
                    onChange={(e) => handlePhotoFile(e.target.files?.[0])}
                    className="hidden"
                  />
                </label>

                {photoData && (
                  <div className="ms-auto flex items-center gap-2 rounded-xl border border-[#4A2010]/12 bg-white p-1.5">
                    <SmartImage
                      src={photoData}
                      imageCache={imageCache}
                      onCacheImage={onCacheImage}
                      alt="Order Photo"
                      onClick={() => onOpenZoom(photoData, isUr ? 'آرڈر تصویر' : 'Order Photo')}
                      className="h-11 w-11 cursor-pointer rounded-lg object-cover"
                    />
                    <span className="tabular-nums text-[11px] font-bold text-[#007E62]">
                      {dispPhotoSrc.startsWith('data:')
                        ? Math.round((dispPhotoSrc.length * 0.75) / 1024) + ' KB'
                        : 'Drive'}
                    </span>
                    <button
                      type="button"
                      id="ob-photo-clear-btn"
                      aria-label="Remove photo"
                      onClick={() => {
                        setPhotoData('');
                        if (cameraInputRef.current) cameraInputRef.current.value = '';
                        if (galleryInputRef.current) galleryInputRef.current.value = '';
                      }}
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-red-600 hover:bg-red-50"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                id="ob-save-btn"
                onClick={handleSave}
                className={`min-h-[46px] cursor-pointer rounded-2xl px-5 text-sm font-extrabold text-white shadow-sm transition-colors ${
                  editingOrd ? 'bg-amber-600 hover:bg-amber-700' : 'bg-[#4A2010] text-[#EAD08B] hover:bg-[#612C17]'
                }`}
              >
                {editingOrd ? t.obUpdateBtn : t.obSaveBtn}
              </button>
              <button
                type="button"
                id="ob-wa-btn"
                onClick={() => {
                  const tempOrd = buildOrderPayload(
                    activeOrderNumber,
                    editingOrd?.id,
                    editingOrd?.status || 'progress'
                  );
                  openWhatsApp(settings, formatOrderText(tempOrd, lang));
                }}
                className="min-h-[46px] cursor-pointer rounded-2xl bg-[#128C7E] px-5 text-sm font-extrabold text-white shadow-sm transition-colors hover:bg-[#0F766A]"
              >
                {t.obWaBtn}
              </button>
            </div>
          </div>

          {/* Saved Orders Card */}
          <div className="rounded-[24px] border border-[#4A2010]/10 bg-white p-5 shadow-[0_10px_28px_-14px_rgba(74,32,16,0.14)] sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h3 id="ob-records-title" className="text-sm font-black text-[#4A2010]">
                {t.obRecordsTitle} ({orderBook.orders.length})
              </h3>
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute inset-y-0 start-3 my-auto h-3.5 w-3.5 text-[#6C5D55]" />
                <input
                  type="search"
                  id="ob-search-input"
                  value={obSearch}
                  onChange={(e) => setObSearch(e.target.value)}
                  placeholder={t.obSearchPh}
                  aria-label="Search Orders"
                  className="min-h-[38px] w-full rounded-xl border border-[#4A2010]/12 bg-[#FAF7F2] ps-9 pe-3 text-xs font-medium focus:border-[#C89F38] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {filteredOrders.length === 0 ? (
              <div className="py-8 text-center text-xs font-semibold text-[#6C5D55]">{t.obNoOrders}</div>
            ) : (
              <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
                {filteredOrders.map((ord) => {
                  const curStatus = ord.status || 'progress';
                  const isEditing = editingOrderId === ord.id;
                  return (
                    <div
                      key={ord.id}
                      className={`flex flex-col justify-between rounded-2xl border p-4 transition-colors ${
                        isEditing
                          ? 'border-amber-400 bg-amber-50/70'
                          : 'border-[#4A2010]/12 bg-[#FAF7F2]/65 hover:border-[#C89F38]/60'
                      }`}
                    >
                      <div>
                        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-[#4A2010]/8 pb-2">
                          <div className="flex items-center gap-2">
                            <span className="tabular-nums text-sm font-black text-[#4A2010]">
                              #{ord.orderNumber}
                            </span>
                            <span className="text-xs font-bold text-[#6C5D55]">
                              • {getObTypeLabel(ord.type, lang)}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-[11px] font-bold">
                            {curStatus === 'received' && (
                              <span className="inline-flex items-center gap-1 text-[#007E62]">
                                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                {isUr ? 'وصول شدہ' : 'Received'}
                              </span>
                            )}
                            <span className="tabular-nums text-[#6C5D55]">{ord.bookingDate || ''}</span>
                          </div>
                        </div>

                        <div className="flex gap-3">
                          <div className="min-w-0 flex-1 space-y-1 text-xs leading-relaxed text-[#241914]">
                            {(ord.customerName || ord.customerPhone) && (
                              <div>
                                <span className="font-bold text-[#6C5D55]">{t.lblCustomer}: </span>
                                <span className="font-bold">
                                  {[ord.customerName, ord.customerPhone].filter(Boolean).join(' • ')}
                                </span>
                              </div>
                            )}
                            {ord.options && ord.options.length > 0 && (
                              <div>
                                <span className="font-bold text-[#6C5D55]">{t.lblDetails}: </span>
                                {ord.options.join('، ')}
                              </div>
                            )}
                            {ord.design && (
                              <div>
                                <span className="font-bold text-[#6C5D55]">{t.lblDesign}: </span>
                                {ord.design}
                              </div>
                            )}
                            {ord.karigar && (
                              <div className="tabular-nums">
                                <span className="font-bold text-[#6C5D55]">{t.lblKarigar}: </span>
                                {ord.karigar}
                                {typeof ord.commissionPct === 'number' &&
                                  ` (${ord.commissionPct}% = PKR ${ord.karigarEarning || 0})`}
                              </div>
                            )}
                            {(ord.suitCount || ord.returnDate) && (
                              <div className="tabular-nums">
                                {ord.suitCount && (
                                  <>
                                    <span className="font-bold text-[#6C5D55]">{t.lblSuits}: </span>
                                    {ord.suitCount}
                                  </>
                                )}
                                {ord.suitCount && ord.returnDate && ' • '}
                                {ord.returnDate && (
                                  <>
                                    <span className="font-bold text-[#6C5D55]">{t.lblReturnDate}: </span>
                                    {ord.returnDate}
                                  </>
                                )}
                              </div>
                            )}
                            {(ord.totalAmount || ord.advance || ord.balance) && (
                              <div className="tabular-nums pt-0.5 font-bold text-[#4A2010]">
                                {t.lblTotalAmount}: {ord.totalAmount || 0} • {t.lblAdvance}: {ord.advance || 0} •{' '}
                                <span className={Number(ord.balance) > 0 ? 'text-red-700' : 'text-[#007E62]'}>
                                  {t.lblBalance}: {ord.balance || 0}
                                </span>
                              </div>
                            )}
                          </div>

                          {ord.imageUrl && (
                            <SmartImage
                              src={ord.imageUrl}
                              imageCache={imageCache}
                              onCacheImage={onCacheImage}
                              alt={`Order #${ord.orderNumber}`}
                              title={isUr ? 'تصویر دیکھنے اور زوم کرنے کے لیے کلک کریں' : 'Click to view & zoom'}
                              onClick={() =>
                                onOpenZoom(ord.imageUrl, (isUr ? 'آرڈر #' : 'Order #') + ord.orderNumber)
                              }
                              className="h-16 w-16 shrink-0 cursor-zoom-in rounded-xl border border-[#4A2010]/15 object-cover"
                            />
                          )}
                        </div>
                      </div>

                      <div className="mt-3 space-y-2 border-t border-[#4A2010]/8 pt-2.5">
                        {/* Status Toggle Pills */}
                        <div className="flex flex-wrap gap-1.5">
                          {(
                            [
                              { key: 'progress', ur: 'جاری', en: 'In Progress', activeCls: 'bg-amber-600 text-white border-amber-600' },
                              { key: 'ready', ur: 'تیار', en: 'Ready', activeCls: 'bg-[#007E62] text-white border-[#007E62]' },
                              { key: 'received', ur: '✓ وصول شدہ', en: '✓ Received', activeCls: 'bg-[#4A2010] text-[#EAD08B] border-[#4A2010]' },
                            ] as const
                          ).map((st) => {
                            const active = curStatus === st.key;
                            return (
                              <button
                                key={st.key}
                                type="button"
                                onClick={() => onUpdateOrderStatus(ord.id, st.key)}
                                className={`min-h-[34px] cursor-pointer rounded-full border px-3 py-1 text-[11px] font-extrabold transition-colors ${isUr ? 'leading-[1.85]' : ''} ${
                                  active ? st.activeCls : 'border-[#4A2010]/12 bg-white text-[#6C5D55] hover:text-[#4A2010]'
                                }`}
                              >
                                {isUr ? st.ur : st.en}
                              </button>
                            );
                          })}
                        </div>

                        {/* Actions */}
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleEditOrder(ord)}
                            className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-amber-700 ${isUr ? 'leading-[1.8]' : ''}`}
                          >
                            <Edit3 className="h-3 w-3" aria-hidden="true" />
                            <span>{isUr ? 'ایڈٹ' : 'Edit'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenSlip(ord)}
                            className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg bg-[#4A2010] px-2.5 py-1 text-[11px] font-bold text-[#EAD08B] hover:bg-[#612C17] ${isUr ? 'leading-[1.8]' : ''}`}
                          >
                            <Printer className="h-3 w-3" aria-hidden="true" />
                            <span>{isUr ? 'پرچی / پرنٹ' : 'Slip / Print'}</span>
                          </button>
                          <a
                            href={waBase(settings, formatOrderText(ord, lang))}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`inline-flex min-h-[34px] items-center rounded-lg bg-[#128C7E] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#0F766A] ${isUr ? 'leading-[1.8]' : ''}`}
                          >
                            {isUr ? 'واٹس ایپ' : 'WhatsApp'}
                          </a>
                          <a
                            href={waCustomerNotifyUrl(ord, settings, lang)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`inline-flex min-h-[34px] items-center rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-blue-700 ${isUr ? 'leading-[1.8]' : ''}`}
                          >
                            {isUr ? '📲 گاہک اطلاع' : '📲 Notify'}
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              if (orderDeleteConfirmId === ord.id) {
                                if (editingOrderId === ord.id) resetFormState();
                                onDeleteOrder(ord.id);
                                setOrderDeleteConfirmId(null);
                              } else {
                                setOrderDeleteConfirmId(ord.id);
                              }
                            }}
                            className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-700 ${isUr ? 'leading-[1.8]' : ''}`}
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                            <span>
                              {orderDeleteConfirmId === ord.id ? t.confirmDel : isUr ? 'حذف' : 'Delete'}
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* KARIGAR LEDGER SUBTAB */
        <div id="ob-panel-ledger" className="space-y-5">
          <div className="rounded-[24px] border border-[#4A2010]/10 bg-white p-5 shadow-[0_10px_28px_-14px_rgba(74,32,16,0.14)] sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 id="ledger-title" className="text-lg font-black text-[#4A2010]">
                {isUr ? 'کاریگر کھاتہ' : 'Karigar Ledger'}
              </h2>
              <select
                id="ledger-karigar-select"
                aria-label="Select Karigar"
                value={ledgerFilter}
                onChange={(e) => setLedgerFilter(e.target.value)}
                className="min-h-[40px] min-w-[170px] rounded-xl border border-[#4A2010]/15 bg-[#FAF7F2] px-3 text-xs font-bold text-[#4A2010] focus:border-[#C89F38] focus:outline-none"
              >
                <option value="ALL">{isUr ? 'تمام کاریگر' : 'All Karigars'}</option>
                {orderBook.karigars.map((k) => (
                  <option key={k.name} value={k.name}>
                    {k.name} ({k.commissionPct}%)
                  </option>
                ))}
                {historicalKarigars.map((n) => (
                  <option key={n} value={n}>
                    {n} ({isUr ? 'پرانا ریکارڈ' : 'Archived'})
                  </option>
                ))}
              </select>
            </div>

            {/* KPI Summary Cards */}
            <div className="mb-5 grid grid-cols-3 gap-2.5 sm:gap-4">
              <div className="rounded-2xl border border-[#4A2010]/10 bg-[#FAF7F2] p-3 text-center sm:p-4">
                <div className="mb-1 text-[11px] font-bold text-[#6C5D55]">
                  {isUr ? 'کل کمائی' : 'Total Earned'}
                </div>
                <div className="tabular-nums text-sm font-black text-[#4A2010] sm:text-base" dir="ltr">
                  PKR {ledgerStats.earned}
                </div>
              </div>
              <div className="rounded-2xl border border-[#007E62]/15 bg-[#007E62]/6 p-3 text-center sm:p-4">
                <div className="mb-1 text-[11px] font-bold text-[#007E62]">
                  {isUr ? 'کل ادا شدہ' : 'Total Paid'}
                </div>
                <div className="tabular-nums text-sm font-black text-[#007E62] sm:text-base" dir="ltr">
                  PKR {ledgerStats.paid}
                </div>
              </div>
              <div className="rounded-2xl border border-red-200 bg-red-50/70 p-3 text-center sm:p-4">
                <div className="mb-1 text-[11px] font-bold text-red-700">
                  {isUr ? 'بقایا واجب الادا' : 'Remaining Balance'}
                </div>
                <div className="tabular-nums text-sm font-black text-red-700 sm:text-base" dir="ltr">
                  PKR {ledgerStats.balance}
                </div>
              </div>
            </div>

            {/* Cash Paid Form */}
            <div className="rounded-2xl border border-[#4A2010]/10 bg-[#FAF7F2]/80 p-4">
              <div className="mb-3 text-xs font-extrabold text-[#4A2010]">
                {isUr ? 'ادائیگی درج کریں (Cash Paid)' : 'Record Payment (Cash Paid)'}
              </div>
              <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label htmlFor="ledger-pay-karigar" className="mb-1 block text-xs font-bold text-[#6C5D55]">
                    {t.lblPayKarigar}
                  </label>
                  <select
                    id="ledger-pay-karigar"
                    value={effectivePayKarigar}
                    onChange={(e) => setPayKarigar(e.target.value)}
                    className="min-h-[40px] w-full rounded-xl border border-[#4A2010]/15 bg-white px-3 text-xs font-bold focus:border-[#C89F38] focus:outline-none"
                  >
                    {orderBook.karigars.map((k) => (
                      <option key={k.name} value={k.name}>
                        {k.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="ledger-pay-amount" className="mb-1 block text-xs font-bold text-[#6C5D55]">
                    {t.lblPayAmount}
                  </label>
                  <input
                    type="number"
                    id="ledger-pay-amount"
                    min={1}
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    placeholder={t.lblPayAmountPh}
                    className="tabular-nums min-h-[40px] w-full rounded-xl border border-[#4A2010]/15 bg-white px-3 text-xs font-bold focus:border-[#C89F38] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="ledger-pay-date" className="mb-1 block text-xs font-bold text-[#6C5D55]">
                    {t.lblPayDate}
                  </label>
                  <input
                    type="date"
                    id="ledger-pay-date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="tabular-nums min-h-[40px] w-full rounded-xl border border-[#4A2010]/15 bg-white px-3 text-xs font-bold focus:border-[#C89F38] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="ledger-pay-note" className="mb-1 block text-xs font-bold text-[#6C5D55]">
                    {t.lblPayNote}
                  </label>
                  <input
                    type="text"
                    id="ledger-pay-note"
                    value={payNote}
                    onChange={(e) => setPayNote(e.target.value)}
                    placeholder={t.lblPayNotePh}
                    className="min-h-[40px] w-full rounded-xl border border-[#4A2010]/15 bg-white px-3 text-xs font-medium focus:border-[#C89F38] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  id="ledger-pay-save-btn"
                  onClick={() => {
                    const amt = parseFloat(payAmount);
                    if (!effectivePayKarigar || isNaN(amt) || amt <= 0) {
                      onToast(
                        isUr ? 'کاریگر اور درست رقم درج کریں' : 'Select karigar and enter valid amount'
                      );
                      return;
                    }
                    onSavePayment(effectivePayKarigar, amt, payDate || todayStr(), payNote.trim());
                    setPayAmount('');
                    setPayNote('');
                  }}
                  className="min-h-[44px] cursor-pointer rounded-2xl bg-[#4A2010] px-4 text-xs font-extrabold text-[#EAD08B] shadow-xs hover:bg-[#612C17]"
                >
                  {isUr ? 'ادائیگی محفوظ کریں' : 'Save Payment'}
                </button>
                <button
                  type="button"
                  id="ledger-sync-btn"
                  disabled={isSyncing}
                  onClick={onCloudSync}
                  className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#007E62] px-4 text-xs font-extrabold text-white shadow-xs hover:bg-[#006B53] disabled:opacity-60"
                >
                  <CloudUpload className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {isSyncing
                      ? t.updatingBtn
                      : isUr
                        ? 'محفوظ کریں / کلاؤڈ پر اپڈیٹ کریں'
                        : 'Save / Update to Cloud'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Ledger Detailed History */}
          <div className="rounded-[24px] border border-[#4A2010]/10 bg-white p-5 shadow-[0_10px_28px_-14px_rgba(74,32,16,0.14)] sm:p-6">
            <h3 className="mb-3 text-sm font-black text-[#4A2010]">
              {isUr ? 'تفصیلی کھاتہ ریکارڈ' : 'Detailed Ledger History'}
            </h3>
            {ledgerEntries.length === 0 ? (
              <div className="py-6 text-center text-xs font-semibold text-[#6C5D55]">
                {isUr ? 'ابھی کوئی کھاتہ ریکارڈ موجود نہیں' : 'No ledger entries yet'}
              </div>
            ) : (
              <div className="space-y-2">
                {ledgerEntries.map((en, idx) => (
                  <div
                    key={en.id || `ord-${idx}`}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs ${
                      en.kind === 'payment'
                        ? 'border-emerald-200 bg-emerald-50/75'
                        : 'border-[#4A2010]/10 bg-[#FAF7F2]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-extrabold text-[#4A2010]">{en.title}</div>
                      <div className="mt-0.5 text-[11px] font-medium text-[#6C5D55]">
                        {en.date}
                        {en.sub ? ' • ' + en.sub : ''}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <strong
                        dir="ltr"
                        className={`tabular-nums text-xs font-black ${
                          en.kind === 'payment' ? 'text-[#007E62]' : 'text-[#4A2010]'
                        }`}
                      >
                        {en.amount}
                      </strong>
                      {en.kind === 'payment' && en.id && (
                        <button
                          type="button"
                          aria-label="Delete payment"
                          onClick={() => onDeletePayment(en.id!)}
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-red-600 hover:bg-red-100"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};

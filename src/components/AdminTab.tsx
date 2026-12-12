import React, { useEffect, useRef, useState } from 'react';
import {
  CloudUpload,
  Download,
  FileCode2,
  KeyRound,
  Lock,
  LogOut,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { getI18n } from '../data/defaultData';
import type { AppSettings, CatalogData, DesignItem, Lang, OrderBook, OrderType } from '../types';
import {
  catLabel,
  compressImageDataUrl,
  getKarigarStats,
  getObTypeLabel,
  normalizeSocialUrl,
  todayStr,
} from '../utils/orderUtils';
import { injectOfflineSeedIntoHtml } from '../utils/storage';
import { SmartImage } from './SmartImage';

interface AdminTabProps {
  lang: Lang;
  isAdmin: boolean;
  data: CatalogData;
  imageCache: Record<string, string>;
  isSyncing: boolean;
  syncStatusMsg: string;
  syncStatusIsErr: boolean;
  onCacheImage: (origUrl: string, dataUrl: string) => void;
  onUnlock: (password: string) => Promise<boolean>;
  onLogout: () => void;
  onOpenForgot: () => void;
  onCloudSync: () => Promise<void>;
  onAddDesign: (design: DesignItem) => void;
  onDeleteDesign: (designId: string) => void;
  onAddCategory: (cat: string) => void;
  onDeleteCategory: (cat: string) => void;
  onSetNextOrderNumber: (num: number) => boolean;
  onAddOption: (barType: OrderType, opt: string) => void;
  onDeleteOption: (barType: OrderType, opt: string) => void;
  onAddKarigar: (name: string, pct: number) => void;
  onDeleteKarigar: (name: string) => void;
  onSaveSettings: (partial: Partial<AppSettings>) => void;
  onChangePassword: (oldPass: string, newPass: string, confPass: string) => Promise<boolean>;
  onImportBackup: (parsed: CatalogData) => void;
  onToast: (msg: string) => void;
}

export const AdminTab: React.FC<AdminTabProps> = ({
  lang,
  isAdmin,
  data,
  imageCache,
  isSyncing,
  syncStatusMsg,
  syncStatusIsErr,
  onCacheImage,
  onUnlock,
  onLogout,
  onOpenForgot,
  onCloudSync,
  onAddDesign,
  onDeleteDesign,
  onAddCategory,
  onDeleteCategory,
  onSetNextOrderNumber,
  onAddOption,
  onDeleteOption,
  onAddKarigar,
  onDeleteKarigar,
  onSaveSettings,
  onChangePassword,
  onImportBackup,
  onToast,
}) => {
  const t = getI18n(lang);
  const isUr = lang === 'ur';

  const [passInput, setPassInput] = useState('');
  const passInputRef = useRef<HTMLInputElement>(null);

  // Add design state
  const [newName, setNewName] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newCat, setNewCat] = useState('');
  const [newImageData, setNewImageData] = useState('');
  const newFileRef = useRef<HTMLInputElement>(null);

  // Delete confirmations
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [karigarDelConfirm, setKarigarDelConfirm] = useState<string | null>(null);

  // Category input
  const [newCatInput, setNewCatInput] = useState('');

  // Order book settings
  const [startNumInput, setStartNumInput] = useState(String(data.orderBook.nextOrderNumber));
  const [barType, setBarType] = useState<OrderType>('kundi');
  const [newOptInput, setNewOptInput] = useState('');
  const [newKarigarName, setNewKarigarName] = useState('');
  const [newKarigarPct, setNewKarigarPct] = useState('50');

  // Social settings
  const [waInput, setWaInput] = useState(data.settings.whatsapp || '');
  const [fbInput, setFbInput] = useState(data.settings.facebook || '');
  const [ttInput, setTtInput] = useState(data.settings.tiktok || '');
  const [appLinkInput, setAppLinkInput] = useState(data.settings.appLink || '');

  // Change password
  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confPass, setConfPass] = useState('');

  useEffect(() => {
    setStartNumInput(String(data.orderBook.nextOrderNumber));
  }, [data.orderBook.nextOrderNumber]);

  useEffect(() => {
    setWaInput(data.settings.whatsapp || '');
    setFbInput(data.settings.facebook || '');
    setTtInput(data.settings.tiktok || '');
    setAppLinkInput(data.settings.appLink || '');
  }, [data.settings.whatsapp, data.settings.facebook, data.settings.tiktok, data.settings.appLink]);

  const designCats = data.settings.categories.filter((c) => c !== 'تمام ورائٹی');
  const effectiveNewCat = newCat && designCats.includes(newCat) ? newCat : designCats[0] || 'کرتی';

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
      <section id="tab-admin" role="tabpanel" aria-labelledby="nav-btn-admin" className="mx-auto max-w-md py-6">
        <form
          id="admin-login-box"
          onSubmit={handleUnlockSubmit}
          className="rounded-[26px] border border-[#4A2010]/10 bg-white p-7 text-center shadow-[0_14px_34px_-14px_rgba(74,32,16,0.14)]"
        >
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FAF7F2] text-[#4A2010]">
            <Lock className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className={`mb-1.5 text-base font-black text-[#4A2010] ${isUr ? 'leading-[1.95]' : ''}`}>
            {t.adminTitle}
          </h2>
          <p id="login-prompt" className={`mb-5 text-xs font-semibold text-[#6C5D55] ${isUr ? 'leading-[2.0]' : 'leading-relaxed'}`}>
            {t.loginPrompt}
          </p>
          <input
            ref={passInputRef}
            type="password"
            id="admin-pass-input"
            value={passInput}
            onChange={(e) => setPassInput(e.target.value)}
            placeholder="•••••••"
            aria-label="Admin Password"
            className="mb-4 min-h-[46px] w-full rounded-2xl border border-[#4A2010]/15 bg-[#FAF7F2] px-4 text-center text-sm font-bold tracking-[0.35em] text-[#241914] focus:border-[#C89F38] focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            id="admin-login-btn"
            className={`min-h-[48px] w-full cursor-pointer rounded-2xl bg-[#4A2010] px-5 py-2 text-sm font-extrabold text-[#EAD08B] shadow-sm transition-colors hover:bg-[#612C17] ${isUr ? 'leading-[1.9]' : ''}`}
          >
            {t.loginBtn}
          </button>
          <button
            type="button"
            id="admin-forgot-btn"
            onClick={onOpenForgot}
            className={`mt-4 cursor-pointer py-1 text-xs font-extrabold text-[#4A2010] underline underline-offset-4 hover:text-[#612C17] ${isUr ? 'leading-[1.9]' : ''}`}
          >
            {isUr ? 'پاسورڈ بھول گئے؟' : 'Forgot Password?'}
          </button>
        </form>
      </section>
    );
  }

  const ob: OrderBook = data.orderBook;

  return (
    <section id="tab-admin" role="tabpanel" aria-labelledby="nav-btn-admin" className="mx-auto max-w-5xl space-y-5">
      {/* Header Bar */}
      <div className="flex items-center justify-between gap-3">
        <h2 id="admin-title" className="text-lg font-black text-[#4A2010]">
          {t.adminTitle}
        </h2>
        <button
          type="button"
          id="admin-logout-btn"
          onClick={() => {
            setDeleteConfirmId(null);
            onLogout();
          }}
          className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-red-200 bg-white px-4 text-xs font-extrabold text-red-600 shadow-xs hover:bg-red-50"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t.logout}</span>
        </button>
      </div>

      {/* Top Row: Cloud Sync & Add Design */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Cloud Sync */}
        <div className="flex flex-col justify-between rounded-[24px] border border-[#4A2010]/10 bg-white p-5 shadow-[0_10px_28px_-14px_rgba(74,32,16,0.14)] lg:col-span-5">
          <div>
            <div id="lbl-cloud-sync" className="mb-1.5 text-sm font-black text-[#4A2010]">
              {t.cloudSync}
            </div>
            <p id="lbl-cloud-hint" className="mb-4 text-xs leading-relaxed text-[#6C5D55]">
              {t.cloudHint}
            </p>
          </div>
          <div className="space-y-2">
            <button
              type="button"
              id="update-all-btn"
              disabled={isSyncing}
              onClick={onCloudSync}
              className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#007E62] px-5 text-sm font-extrabold text-white shadow-sm transition-colors hover:bg-[#006B53] disabled:opacity-60"
            >
              <CloudUpload className="h-4 w-4" aria-hidden="true" />
              <span>{isSyncing ? t.updatingBtn : t.updateBtn}</span>
            </button>
            {syncStatusMsg && (
              <div
                id="sync-status-msg"
                aria-live="polite"
                className={`text-xs font-bold ${syncStatusIsErr ? 'text-red-700' : 'text-[#007E62]'}`}
              >
                {syncStatusMsg}
              </div>
            )}
          </div>
        </div>

        {/* Add Design Dark Spotlight Panel */}
        <div className="rounded-[24px] border border-[#C89F38]/35 bg-gradient-to-br from-[#4A2010] via-[#5C2915] to-[#361508] p-5 text-white shadow-[0_14px_34px_-14px_rgba(74,32,16,0.38)] lg:col-span-7">
          <div id="lbl-add-design" className="mb-3 text-sm font-black text-[#EAD08B]">
            {t.addDesign}
          </div>
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                id="new-design-name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={t.namePh}
                aria-label="Design Name"
                className="min-h-[42px] w-full rounded-xl border border-white/25 bg-white/12 px-3.5 text-xs font-medium text-white placeholder:text-white/60 focus:border-[#EAD08B] focus:bg-white/18 focus:outline-none"
              />
              <input
                type="text"
                id="new-design-price"
                value={newPrice}
                onChange={(e) => setNewPrice(e.target.value)}
                placeholder={t.pricePh}
                aria-label="Price"
                className="min-h-[42px] w-full rounded-xl border border-white/25 bg-white/12 px-3.5 text-xs font-medium text-white placeholder:text-white/60 focus:border-[#EAD08B] focus:bg-white/18 focus:outline-none"
              />
            </div>

            <select
              id="new-design-cat"
              value={effectiveNewCat}
              onChange={(e) => setNewCat(e.target.value)}
              aria-label="Category"
              className="min-h-[42px] w-full rounded-xl border border-white/25 bg-white/12 px-3.5 text-xs font-bold text-white focus:border-[#EAD08B] focus:outline-none [&>option]:text-[#241914]"
            >
              {designCats.map((c) => (
                <option key={c} value={c}>
                  {catLabel(c, lang)}
                </option>
              ))}
            </select>

            <div className="flex flex-wrap items-center gap-3">
              <label className="flex min-h-[46px] flex-1 cursor-pointer items-center justify-center rounded-xl border-2 border-dashed border-white/35 px-4 text-xs font-bold text-white/95 transition-colors hover:border-[#EAD08B] hover:bg-white/8">
                <input
                  ref={newFileRef}
                  type="file"
                  id="new-design-file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = async (ev) => {
                      const compressed = await compressImageDataUrl(String(ev.target?.result || ''), 540, 0.72);
                      setNewImageData(compressed);
                    };
                    reader.readAsDataURL(file);
                  }}
                />
                <span id="lbl-upload-img">{t.uploadImg}</span>
              </label>

              {newImageData && (
                <img
                  id="new-design-preview"
                  src={newImageData}
                  alt="Preview"
                  className="h-14 w-14 rounded-xl border-2 border-[#EAD08B]/60 object-cover"
                />
              )}
            </div>

            <button
              type="button"
              id="add-design-btn"
              onClick={() => {
                const trimmedName = newName.trim();
                const trimmedPrice = newPrice.trim() || 'Inquiry';
                if (!trimmedName || !newImageData) {
                  onToast(t.fillDetails);
                  return;
                }
                onAddDesign({
                  id: String(Date.now()),
                  urduName: trimmedName,
                  englishName: trimmedName,
                  price: trimmedPrice,
                  imageUrl: newImageData,
                  category: effectiveNewCat || 'کرتی',
                  updatedAt: Date.now(),
                });
                setNewName('');
                setNewPrice('');
                setNewImageData('');
                if (newFileRef.current) newFileRef.current.value = '';
                onToast(t.addedToast);
              }}
              className="min-h-[44px] w-full cursor-pointer rounded-2xl bg-[#C89F38] px-5 text-sm font-black text-[#341408] shadow-sm transition-colors hover:bg-[#D8B24E]"
            >
              {t.addBtn}
            </button>
          </div>
        </div>
      </div>

      {/* Manage Designs & Categories */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-[24px] border border-[#4A2010]/10 bg-white p-5 shadow-[0_10px_28px_-14px_rgba(74,32,16,0.14)]">
          <div id="lbl-manage-list" className="mb-3 text-sm font-black text-[#4A2010]">
            {t.manageList} ({data.designs.length})
          </div>
          <div id="admin-design-list" className="max-h-72 space-y-2 overflow-y-auto pe-1">
            {data.designs.map((d) => {
              const dispName = isUr ? d.urduName : d.englishName;
              const isConfirming = deleteConfirmId === d.id;
              return (
                <div
                  key={d.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#4A2010]/10 bg-[#FAF7F2] px-3 py-2"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <SmartImage
                      src={d.imageUrl}
                      imageCache={imageCache}
                      onCacheImage={onCacheImage}
                      alt={d.urduName}
                      className="h-10 w-10 shrink-0 rounded-lg object-cover"
                    />
                    <span className="truncate text-xs font-bold text-[#241914]">{dispName}</span>
                  </div>
                  <button
                    type="button"
                    aria-label={'Delete ' + d.urduName}
                    onClick={() => {
                      if (isConfirming) {
                        onDeleteDesign(d.id);
                        setDeleteConfirmId(null);
                        onToast(t.deletedToast);
                      } else {
                        setDeleteConfirmId(d.id);
                      }
                    }}
                    className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center justify-center rounded-lg bg-red-600 px-3 text-[11px] font-bold text-white hover:bg-red-700"
                  >
                    {isConfirming ? t.confirmDel : <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-[24px] border border-[#4A2010]/10 bg-white p-5 shadow-[0_10px_28px_-14px_rgba(74,32,16,0.14)]">
          <div id="lbl-manage-cats" className="mb-3 text-sm font-black text-[#4A2010]">
            {t.manageCats}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const val = newCatInput.trim();
              if (!val) return;
              onAddCategory(val);
              setNewCatInput('');
              onToast(t.addedToast);
            }}
            className="mb-3 flex gap-2"
          >
            <input
              type="text"
              id="new-cat-input"
              value={newCatInput}
              onChange={(e) => setNewCatInput(e.target.value)}
              placeholder={t.catPh}
              aria-label="New Category Name"
              className="min-h-[40px] flex-1 rounded-xl border border-[#4A2010]/15 bg-[#FAF7F2] px-3.5 text-xs font-medium focus:border-[#C89F38] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              id="add-cat-btn"
              aria-label="Add Category"
              className="flex min-h-[40px] w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-[#4A2010] text-[#EAD08B] hover:bg-[#612C17]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>

          <div id="admin-cat-list" className="flex flex-wrap gap-2">
            {designCats.map((cat) => (
              <span
                key={cat}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#4A2010]/12 bg-[#FAF7F2] ps-3 pe-1.5 py-1 text-xs font-bold text-[#4A2010]"
              >
                <span>{catLabel(cat, lang)}</span>
                <button
                  type="button"
                  aria-label={'Remove ' + cat}
                  onClick={() => {
                    onDeleteCategory(cat);
                    onToast(t.deletedToast);
                  }}
                  className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-red-600 hover:bg-red-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Order Book Settings */}
      <div className="rounded-[24px] border border-[#4A2010]/10 bg-white p-5 shadow-[0_10px_28px_-14px_rgba(74,32,16,0.14)]">
        <div id="lbl-ob-settings" className="mb-4 text-sm font-black text-[#4A2010]">
          {t.obSettingsTitle}
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* Next Order Number */}
          <div>
            <div id="lbl-ob-start-num" className="mb-1.5 text-xs font-bold text-[#6C5D55]">
              {t.obStartNumLbl}
            </div>
            <div className="flex gap-2">
              <input
                type="number"
                id="admin-ob-start-num"
                min={1}
                value={startNumInput}
                onChange={(e) => setStartNumInput(e.target.value)}
                placeholder="1000"
                aria-label="Starting Order Number"
                className="tabular-nums min-h-[40px] flex-1 rounded-xl border border-[#4A2010]/15 bg-[#FAF7F2] px-3 text-xs font-bold focus:border-[#C89F38] focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                id="admin-ob-set-num-btn"
                onClick={() => {
                  const val = parseInt(startNumInput, 10);
                  if (isNaN(val) || val < 1) return;
                  const maxExisting = ob.orders.reduce((mx, o) => Math.max(mx, Number(o.orderNumber) || 0), 0);
                  const dupExists = ob.orders.some((o) => Number(o.orderNumber) === val);
                  if (dupExists || (maxExisting > 0 && val <= maxExisting)) {
                    const safeMin = maxExisting + 1;
                    setStartNumInput(String(safeMin));
                    onToast(t.dupOrderNumErr + safeMin);
                    return;
                  }
                  if (onSetNextOrderNumber(val)) {
                    onToast(t.savedToast);
                  }
                }}
                className="min-h-[40px] shrink-0 cursor-pointer rounded-xl bg-[#4A2010] px-4 text-xs font-extrabold text-[#EAD08B] hover:bg-[#612C17]"
              >
                {t.obSetNumBtn}
              </button>
            </div>
          </div>

          {/* Option Bar Editor */}
          <div>
            <div id="lbl-ob-opt-editor" className="mb-1.5 text-xs font-bold text-[#6C5D55]">
              {t.obOptEditorLbl}
            </div>
            <select
              id="admin-ob-bar-type"
              aria-label="Option Bar Type"
              value={barType}
              onChange={(e) => setBarType(e.target.value as OrderType)}
              className="mb-2 min-h-[38px] w-full rounded-xl border border-[#4A2010]/15 bg-[#FAF7F2] px-3 text-xs font-bold text-[#4A2010] focus:border-[#C89F38] focus:outline-none"
            >
              <option value="kundi">{getObTypeLabel('kundi', lang)}</option>
              <option value="zigzag">{getObTypeLabel('zigzag', lang)}</option>
              <option value="mausam">{getObTypeLabel('mausam', lang)}</option>
            </select>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const val = newOptInput.trim();
                if (!val) return;
                onAddOption(barType, val);
                setNewOptInput('');
                onToast(t.addedToast);
              }}
              className="mb-2.5 flex gap-2"
            >
              <input
                type="text"
                id="admin-ob-new-opt"
                value={newOptInput}
                onChange={(e) => setNewOptInput(e.target.value)}
                placeholder={t.obNewOptPh}
                aria-label="New Option"
                className="min-h-[38px] flex-1 rounded-xl border border-[#4A2010]/15 bg-[#FAF7F2] px-3 text-xs font-medium focus:border-[#C89F38] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                id="admin-ob-add-opt-btn"
                aria-label="Add Option"
                className="flex min-h-[38px] w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-[#4A2010] text-[#EAD08B] hover:bg-[#612C17]"
              >
                <Plus className="h-4 w-4" />
              </button>
            </form>
            <div className="flex flex-wrap gap-1.5">
              {(ob.options[barType] || []).map((opt) => (
                <span
                  key={opt}
                  className="inline-flex items-center gap-1 rounded-full border border-[#4A2010]/12 bg-[#FAF7F2] ps-2.5 pe-1 py-0.5 text-[11.5px] font-bold text-[#4A2010]"
                >
                  <span>{opt}</span>
                  <button
                    type="button"
                    aria-label={'Remove ' + opt}
                    onClick={() => {
                      onDeleteOption(barType, opt);
                      onToast(t.deletedToast);
                    }}
                    className="flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-red-600 hover:bg-red-100"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          {/* Karigar List Editor */}
          <div>
            <div id="lbl-ob-karigars" className="mb-1.5 text-xs font-bold text-[#6C5D55]">
              {t.obKarigarsTitle}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const name = newKarigarName.trim();
                if (!name) return;
                const pctVal = parseFloat(newKarigarPct);
                const pct = !isNaN(pctVal) ? Math.max(0, Math.min(100, pctVal)) : 50;
                onAddKarigar(name, pct);
                setNewKarigarName('');
                onToast(t.addedToast);
              }}
              className="mb-2.5 flex gap-1.5"
            >
              <input
                type="text"
                id="admin-ob-new-karigar"
                value={newKarigarName}
                onChange={(e) => setNewKarigarName(e.target.value)}
                placeholder={t.obNewKarigarPh}
                aria-label="New Karigar Name"
                className="min-h-[38px] min-w-0 flex-1 rounded-xl border border-[#4A2010]/15 bg-[#FAF7F2] px-3 text-xs font-medium focus:border-[#C89F38] focus:bg-white focus:outline-none"
              />
              <input
                type="number"
                id="admin-ob-new-karigar-pct"
                min={0}
                max={100}
                value={newKarigarPct}
                onChange={(e) => setNewKarigarPct(e.target.value)}
                placeholder="%"
                aria-label="Commission Percentage"
                className="tabular-nums min-h-[38px] w-16 shrink-0 rounded-xl border border-[#4A2010]/15 bg-[#FAF7F2] px-2 text-center text-xs font-bold focus:border-[#C89F38] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                id="admin-ob-add-karigar-btn"
                aria-label="Add Karigar"
                className="flex min-h-[38px] w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-[#4A2010] text-[#EAD08B] hover:bg-[#612C17]"
              >
                <Plus className="h-4 w-4" />
              </button>
            </form>

            <div className="flex flex-wrap gap-1.5">
              {ob.karigars.map((kObj) => {
                const pendingDel = karigarDelConfirm === kObj.name;
                return (
                  <span
                    key={kObj.name}
                    className="inline-flex items-center gap-1 rounded-full border border-[#4A2010]/12 bg-[#FAF7F2] ps-2.5 pe-1 py-0.5 text-[11.5px] font-bold text-[#4A2010]"
                  >
                    <span className="tabular-nums">
                      {kObj.name} ({kObj.commissionPct}%)
                    </span>
                    <button
                      type="button"
                      aria-label={'Remove ' + kObj.name}
                      onClick={() => {
                        const stats = getKarigarStats(ob, kObj.name);
                        const hasHistory =
                          stats.balance !== 0 || ob.orders.some((o) => o.karigar === kObj.name);
                        if (hasHistory && !pendingDel) {
                          setKarigarDelConfirm(kObj.name);
                          onToast(t.karigarDelBalWarn.replace('{bal}', String(stats.balance)));
                          return;
                        }
                        setKarigarDelConfirm(null);
                        onDeleteKarigar(kObj.name);
                        onToast(t.deletedToast);
                      }}
                      className="inline-flex min-h-[22px] min-w-[22px] cursor-pointer items-center justify-center rounded-full px-1 text-[11px] font-extrabold text-red-600 hover:bg-red-100"
                    >
                      {pendingDel ? t.confirmDel : '×'}
                    </button>
                  </span>
                );
              })}
            </div>
          </div>
        </div>

        <button
          type="button"
          id="admin-ob-sync-btn"
          disabled={isSyncing}
          onClick={onCloudSync}
          className="mt-5 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#007E62] px-5 text-xs font-extrabold text-white shadow-xs hover:bg-[#006B53] disabled:opacity-60"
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

      {/* Bottom Settings Row: Social Links, Password, JSON Backup */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Social Links */}
        <div className="rounded-[24px] border border-[#4A2010]/10 bg-white p-5 shadow-[0_10px_28px_-14px_rgba(74,32,16,0.14)]">
          <div id="lbl-social-links" className="mb-3 text-sm font-black text-[#4A2010]">
            {t.socialLinks}
          </div>
          <div className="space-y-2.5">
            <input
              type="text"
              id="set-wa"
              value={waInput}
              onChange={(e) => setWaInput(e.target.value)}
              placeholder="WhatsApp Number (+92...)"
              aria-label="WhatsApp Number"
              className="tabular-nums min-h-[40px] w-full rounded-xl border border-[#4A2010]/15 bg-[#FAF7F2] px-3 text-xs font-medium focus:border-[#C89F38] focus:bg-white focus:outline-none"
            />
            <input
              type="text"
              id="set-fb"
              value={fbInput}
              onChange={(e) => setFbInput(e.target.value)}
              placeholder="Facebook URL"
              aria-label="Facebook URL"
              className="min-h-[40px] w-full rounded-xl border border-[#4A2010]/15 bg-[#FAF7F2] px-3 text-xs font-medium focus:border-[#C89F38] focus:bg-white focus:outline-none"
            />
            <input
              type="text"
              id="set-tt"
              value={ttInput}
              onChange={(e) => setTtInput(e.target.value)}
              placeholder="TikTok URL"
              aria-label="TikTok URL"
              className="min-h-[40px] w-full rounded-xl border border-[#4A2010]/15 bg-[#FAF7F2] px-3 text-xs font-medium focus:border-[#C89F38] focus:bg-white focus:outline-none"
            />
            <input
              type="text"
              id="set-app-link"
              value={appLinkInput}
              onChange={(e) => setAppLinkInput(e.target.value)}
              placeholder={
                isUr
                  ? 'ایپ ڈاؤن لوڈ لنک (Google Drive / GitHub / Website)'
                  : 'App Download Link (Google Drive / GitHub / Website)'
              }
              aria-label="App Download Link"
              className="min-h-[40px] w-full rounded-xl border border-[#4A2010]/15 bg-[#FAF7F2] px-3 text-xs font-medium focus:border-[#C89F38] focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              id="save-settings-btn"
              onClick={() => {
                const fbTrim = fbInput.trim();
                const ttTrim = ttInput.trim();
                const appTrim = appLinkInput.trim();
                onSaveSettings({
                  whatsapp: waInput.trim(),
                  facebook: fbTrim ? normalizeSocialUrl(fbTrim, 'fb') : '',
                  tiktok: ttTrim ? normalizeSocialUrl(ttTrim, 'tt') : '',
                  appLink: appTrim && !/^https?:\/\//i.test(appTrim) ? 'https://' + appTrim : appTrim,
                });
                onToast(t.savedToast);
              }}
              className="min-h-[42px] w-full cursor-pointer rounded-xl bg-[#4A2010] px-4 text-xs font-extrabold text-[#EAD08B] hover:bg-[#612C17]"
            >
              {t.save}
            </button>
          </div>
        </div>

        {/* Change Password */}
        <div className="rounded-[24px] border border-[#4A2010]/10 bg-white p-5 shadow-[0_10px_28px_-14px_rgba(74,32,16,0.14)]">
          <div id="lbl-change-pass" className="mb-3 flex items-center gap-1.5 text-sm font-black text-[#4A2010]">
            <KeyRound className="h-4 w-4 text-[#C89F38]" aria-hidden="true" />
            <span>{isUr ? 'ایڈمن پاس ورڈ تبدیل کریں' : 'Change Admin Password'}</span>
          </div>
          <div className="space-y-2.5">
            <input
              type="password"
              id="set-old-pass"
              value={oldPass}
              onChange={(e) => setOldPass(e.target.value)}
              placeholder={isUr ? 'موجودہ پاس ورڈ' : 'Current Password'}
              aria-label="Current Password"
              className="min-h-[40px] w-full rounded-xl border border-[#4A2010]/15 bg-[#FAF7F2] px-3 text-xs font-medium focus:border-[#C89F38] focus:bg-white focus:outline-none"
            />
            <input
              type="password"
              id="set-new-pass"
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              placeholder={isUr ? 'نیا پاس ورڈ' : 'New Password'}
              aria-label="New Password"
              className="min-h-[40px] w-full rounded-xl border border-[#4A2010]/15 bg-[#FAF7F2] px-3 text-xs font-medium focus:border-[#C89F38] focus:bg-white focus:outline-none"
            />
            <input
              type="password"
              id="set-conf-pass"
              value={confPass}
              onChange={(e) => setConfPass(e.target.value)}
              placeholder={isUr ? 'نئے پاس ورڈ کی تصدیق' : 'Confirm New Password'}
              aria-label="Confirm New Password"
              className="min-h-[40px] w-full rounded-xl border border-[#4A2010]/15 bg-[#FAF7F2] px-3 text-xs font-medium focus:border-[#C89F38] focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              id="change-pass-btn"
              onClick={async () => {
                const ok = await onChangePassword(oldPass, newPass.trim(), confPass.trim());
                if (ok) {
                  setOldPass('');
                  setNewPass('');
                  setConfPass('');
                } else {
                  setOldPass('');
                }
              }}
              className="min-h-[42px] w-full cursor-pointer rounded-xl bg-[#4A2010] px-4 text-xs font-extrabold text-[#EAD08B] hover:bg-[#612C17]"
            >
              {isUr ? 'پاس ورڈ تبدیل کریں' : 'Change Password'}
            </button>
          </div>
        </div>

        {/* JSON Backup / Single HTML Export / Restore */}
        <div className="flex flex-col justify-between rounded-[24px] border border-[#4A2010]/10 bg-white p-5 shadow-[0_10px_28px_-14px_rgba(74,32,16,0.14)]">
          <div>
            <div id="lbl-backup" className="mb-2 text-sm font-black text-[#4A2010]">
              {t.backup}
            </div>
            <p className={`mb-4 text-xs text-[#6C5D55] ${isUr ? 'leading-[2.0]' : 'leading-relaxed'}`}>
              {isUr
                ? 'آف لائن ڈیٹا کو JSON یا مکمل سنگل HTML فائل کے طور پر محفوظ یا بحال کریں۔'
                : 'Export as JSON backup, download a standalone offline HTML file, or restore records.'}
            </p>
          </div>
          <div className="space-y-2.5">
            <button
              type="button"
              id="export-html-btn"
              onClick={async () => {
                try {
                  let templateHtml = '';
                  if (typeof window !== 'undefined' && /^https?:$/i.test(window.location.protocol)) {
                    const res = await fetch('/meer-brand-offline.html');
                    if (res.ok) {
                      templateHtml = await res.text();
                    }
                  }
                  if (!templateHtml && typeof document !== 'undefined') {
                    const styleEl = document.getElementById('__MEER_STYLES__');
                    const bundleEl = document.getElementById('__MEER_BUNDLE__');
                    if (styleEl && bundleEl) {
                      templateHtml = `<!doctype html>
<html lang="ur" dir="rtl">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0" />
    <meta name="theme-color" content="#532210" />
    <title>Meer Brand - کڑھائی کی دنیا</title>
    <style id="__MEER_STYLES__">${styleEl.textContent || ''}</style>
  </head>
  <body>
    <div id="root"></div>
    <script id="__MEER_OFFLINE_SEED__" type="application/json">{}</script>
    <script id="__MEER_BUNDLE__">${bundleEl.textContent || ''}</script>
  </body>
</html>`;
                    }
                  }
                  if (!templateHtml) {
                    onToast(isUr ? 'سنگل HTML فائل دستیاب نہیں ہو سکی' : 'Offline HTML bundle unavailable');
                    return;
                  }
                  const finalHtml = injectOfflineSeedIntoHtml(templateHtml, data, imageCache);
                  const blob = new Blob([finalHtml], { type: 'text/html;charset=utf-8' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = 'meer-brand-offline-' + todayStr() + '.html';
                  document.body.appendChild(a);
                  a.click();
                  a.remove();
                  setTimeout(() => URL.revokeObjectURL(url), 1500);
                  onToast(isUr ? 'مکمل آف لائن HTML فائل ڈاؤن لوڈ شروع ہو گئی!' : 'Offline HTML download started!');
                } catch {
                  onToast(isUr ? 'HTML فائل ڈاؤن لوڈ کرنے میں خرابی آئی' : 'Failed to export offline HTML');
                }
              }}
              className={`inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#C89F38]/55 bg-[#FAF7F2] px-3 py-2 text-xs font-extrabold text-[#4A2010] shadow-xs transition-colors hover:bg-[#F5EBDC] ${
                isUr ? 'leading-[1.9]' : ''
              }`}
            >
              <FileCode2 className="h-4 w-4 shrink-0 text-[#4A2010]" aria-hidden="true" />
              <span>{isUr ? 'مکمل سنگل HTML فائل ڈاؤن لوڈ' : 'Download Single Offline HTML'}</span>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                id="export-btn"
                onClick={() => {
                  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = 'meer-brand-offline-backup-' + todayStr() + '.json';
                  document.body.appendChild(a);
                  a.click();
                  a.remove();
                  setTimeout(() => URL.revokeObjectURL(url), 1500);
                  onToast(isUr ? 'بیک اپ ڈاؤن لوڈ شروع ہو گیا!' : 'Backup download started!');
                }}
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#4A2010] px-3 text-xs font-extrabold text-[#EAD08B] hover:bg-[#612C17]"
              >
                <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t.exportBtn}</span>
              </button>

              <label className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#007E62] px-3 text-xs font-extrabold text-white hover:bg-[#006B53]">
                <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t.restoreBtn}</span>
                <input
                  type="file"
                  id="import-input"
                  accept="application/json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = (ev) => {
                      try {
                        const parsed = JSON.parse(String(ev.target?.result || ''));
                        if (parsed && Array.isArray(parsed.designs) && parsed.settings) {
                          onImportBackup(parsed);
                          onToast(t.savedToast);
                        } else {
                          onToast(isUr ? 'غلط بیک اپ فائل!' : 'Invalid backup file!');
                        }
                      } catch {
                        onToast(isUr ? 'بیک اپ فائل پڑھی نہیں جا سکی!' : 'Could not read backup file!');
                      }
                      e.target.value = '';
                    };
                    reader.readAsText(file);
                  }}
                />
              </label>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

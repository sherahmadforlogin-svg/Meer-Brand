import { useCallback, useEffect, useRef, useState } from 'react';
import { AdminTab } from './components/AdminTab';
import { BottomNav } from './components/BottomNav';
import { ChatTab } from './components/ChatTab';
import { Header } from './components/Header';
import { HomeTab } from './components/HomeTab';
import {
  ForgotPasswordModal,
  ImageZoomModal,
  LiveCameraModal,
  OrderSlipModal,
  Toast,
} from './components/Modals';
import { OrderBookTab } from './components/OrderBookTab';
import { SplashScreen } from './components/SplashScreen';
import {
  DEFAULT_ADMIN_HASH,
  DEFAULT_DATA,
  MASTER_PASS_HASH,
  getI18n,
} from './data/defaultData';
import type {
  AppSettings,
  AppTab,
  CatalogData,
  ChatMessage,
  DesignItem,
  Lang,
  OrderItem,
  OrderStatus,
  OrderType,
} from './types';
import { getOfflineReply } from './utils/chatBot';
import { sha256Hex } from './utils/crypto';
import { ensureOrderBookData, extractDriveFileId, todayStr } from './utils/orderUtils';
import {
  clearPendingSync,
  fetchDriveImageFallback,
  fetchRemoteCatalog,
  getUploadedHashMap,
  hasPendingSync,
  hashImageDataUrl,
  loadFromIDB,
  loadImageCacheToMemory,
  loadLocalFallback,
  markDeletedInData,
  mergeRemoteCatalogIntoLocal,
  persistAppData,
  readOfflineSeed,
  saveImageToCache,
  setUploadedHashUrl,
  uploadSingleImageToDrive,
} from './utils/storage';

export default function App() {
  const [lang, setLang] = useState<Lang>('ur');
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [selectedCat, setSelectedCat] = useState<string>('تمام ورائٹی');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [data, setData] = useState<CatalogData>(() => loadLocalFallback());
  const [imageCache, setImageCache] = useState<Record<string, string>>({});
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pendingOrderVerify, setPendingOrderVerify] = useState<string | string[] | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isChatTyping, setIsChatTyping] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string>('');
  const [slipOrder, setSlipOrder] = useState<OrderItem | null>(null);
  const [zoomTarget, setZoomTarget] = useState<{ url: string; title: string } | null>(null);
  const [cameraOpen, setCameraOpen] = useState<boolean>(false);
  const [forgotOpen, setForgotOpen] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncStatusMsg, setSyncStatusMsg] = useState<string>('');
  const [syncStatusIsErr, setSyncStatusIsErr] = useState<boolean>(false);

  const dataRef = useRef<CatalogData>(data);
  const langRef = useRef<Lang>(lang);
  const imageCacheRef = useRef<Record<string, string>>(imageCache);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const storageWarnAtRef = useRef<number>(0);
  const autoSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isUploadingImagesRef = useRef<boolean>(false);
  const isCachingRemoteRef = useRef<boolean>(false);
  const cameraCaptureCbRef = useRef<((compressedDataUrl: string) => void) | null>(null);

  dataRef.current = data;
  langRef.current = lang;
  imageCacheRef.current = imageCache;

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMsg('');
    }, 2600);
  }, []);

  const handleCacheImage = useCallback((origUrl: string, dataUrl: string) => {
    if (!origUrl || !dataUrl) return;
    setImageCache((prev) => {
      if (prev[origUrl] === dataUrl) return prev;
      const next = { ...prev, [origUrl]: dataUrl };
      imageCacheRef.current = next;
      return next;
    });
    saveImageToCache(origUrl, dataUrl);
  }, []);

  const persistState = useCallback(
    async (nextData: CatalogData, markDirty = true) => {
      const normalized = ensureOrderBookData(nextData);
      dataRef.current = normalized;
      setData(normalized);
      const { idbOk, lsOk } = await persistAppData(normalized, markDirty);
      if (!idbOk && !lsOk) {
        const now = Date.now();
        if (now - storageWarnAtRef.current > 4000) {
          storageWarnAtRef.current = now;
          showToast(
            langRef.current === 'ur'
              ? 'فون کی اسٹوریج بھر گئی ہے — براہ کرم کچھ تصاویر کم کریں یا بیک اپ محفوظ کریں'
              : 'Device storage full — clear space or save backup'
          );
        }
      }
    },
    [showToast]
  );

  const uploadPendingImagesToDrive = useCallback(async () => {
    if (isUploadingImagesRef.current || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      return;
    }
    isUploadingImagesRef.current = true;
    let changed = false;
    const hashMap = getUploadedHashMap();
    const cur = JSON.parse(JSON.stringify(dataRef.current)) as CatalogData;

    try {
      if (Array.isArray(cur.designs)) {
        for (let i = 0; i < cur.designs.length; i++) {
          const d = cur.designs[i];
          if (d && d.imageUrl && d.imageUrl.startsWith('data:image/')) {
            const h = hashImageDataUrl(d.imageUrl);
            let driveUrl: string | null = hashMap[h] || null;
            if (!driveUrl) {
              driveUrl = await uploadSingleImageToDrive(
                d.imageUrl,
                'design_' + (d.id || Date.now()) + '_' + h + '.jpg'
              );
              if (driveUrl) {
                hashMap[h] = driveUrl;
                setUploadedHashUrl(h, driveUrl);
              }
            }
            if (driveUrl) {
              handleCacheImage(driveUrl, d.imageUrl);
              d.imageUrl = driveUrl;
              changed = true;
            }
          }
        }
      }

      if (cur.orderBook && Array.isArray(cur.orderBook.orders)) {
        for (let i = 0; i < cur.orderBook.orders.length; i++) {
          const o = cur.orderBook.orders[i];
          if (o && o.imageUrl && o.imageUrl.startsWith('data:image/')) {
            const h = hashImageDataUrl(o.imageUrl);
            let driveUrl: string | null = hashMap[h] || null;
            if (!driveUrl) {
              driveUrl = await uploadSingleImageToDrive(
                o.imageUrl,
                'order_' + (o.id || Date.now()) + '_' + h + '.jpg'
              );
              if (driveUrl) {
                hashMap[h] = driveUrl;
                setUploadedHashUrl(h, driveUrl);
              }
            }
            if (driveUrl) {
              handleCacheImage(driveUrl, o.imageUrl);
              o.imageUrl = driveUrl;
              changed = true;
            }
          }
        }
      }

      if (changed) {
        await persistState(cur, true);
      }
    } finally {
      isUploadingImagesRef.current = false;
    }
  }, [handleCacheImage, persistState]);

  const cacheMissingRemoteImages = useCallback(async () => {
    if (isCachingRemoteRef.current || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
    const syncUrl = DEFAULT_DATA.settings.syncUrl;
    if (!syncUrl) return;
    isCachingRemoteRef.current = true;
    try {
      const urls: string[] = [];
      (dataRef.current.designs || []).forEach((d) => {
        if (d && d.imageUrl) urls.push(d.imageUrl);
      });
      (dataRef.current.orderBook?.orders || []).forEach((o) => {
        if (o && o.imageUrl) urls.push(o.imageUrl);
      });
      for (const u of urls) {
        if (typeof navigator !== 'undefined' && !navigator.onLine) break;
        if (!u.startsWith('http') || imageCacheRef.current[u]) continue;
        if (!extractDriveFileId(u)) continue;
        const dataUrl = await fetchDriveImageFallback(u);
        if (dataUrl) handleCacheImage(u, dataUrl);
      }
    } finally {
      isCachingRemoteRef.current = false;
    }
  }, [handleCacheImage]);

  const autoSyncToCloud = useCallback(() => {
    const url = DEFAULT_DATA.settings.syncUrl;
    if (!url || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
    if (autoSyncTimerRef.current) clearTimeout(autoSyncTimerRef.current);

    autoSyncTimerRef.current = setTimeout(async () => {
      try {
        await uploadPendingImagesToDrive();
        const latest = dataRef.current;
        const stamp = Date.now();
        const payload = JSON.stringify({
          syncStamp: stamp,
          designs: latest.designs,
          settings: {
            categories: latest.settings.categories,
            whatsapp: latest.settings.whatsapp || '',
            facebook: latest.settings.facebook || '',
            tiktok: latest.settings.tiktok || '',
            appLink: latest.settings.appLink || '',
          },
          orderBook: latest.orderBook,
        });

        let verifiedOk = false;
        try {
          const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: payload,
            redirect: 'follow',
          });
          if (res && res.ok) {
            const candidate = await fetchRemoteCatalog(url);
            if (candidate && Number(candidate.syncStamp) === stamp) verifiedOk = true;
          }
        } catch {
          await fetch(url, {
            method: 'POST',
            mode: 'no-cors',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: payload,
          });
        }

        if (!verifiedOk) {
          for (const delay of [1500, 1800]) {
            await new Promise((r) => setTimeout(r, delay));
            try {
              const candidate = await fetchRemoteCatalog(url);
              if (candidate && Number(candidate.syncStamp) === stamp) {
                verifiedOk = true;
                break;
              }
            } catch {
              // ignore
            }
          }
        }

        if (verifiedOk) clearPendingSync();
      } catch {
        // ignore offline/sync background failure
      }
    }, 600);
  }, [uploadPendingImagesToDrive]);

  const syncFromCloud = useCallback(async () => {
    const url = DEFAULT_DATA.settings.syncUrl;
    if (!url || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
    const hadPending = hasPendingSync();
    try {
      const remote = await fetchRemoteCatalog(url);
      if (remote && Array.isArray(remote.designs)) {
        const merged = mergeRemoteCatalogIntoLocal(dataRef.current, remote, hadPending);
        await persistState(merged, hadPending);
        cacheMissingRemoteImages();
        if (hadPending) autoSyncToCloud();
      } else if (hadPending) {
        autoSyncToCloud();
      }
    } catch {
      if (hadPending) autoSyncToCloud();
    }
  }, [autoSyncToCloud, cacheMissingRemoteImages, persistState]);

  const publishToCloud = useCallback(async () => {
    const t = getI18n(langRef.current);
    const isUr = langRef.current === 'ur';
    const url = DEFAULT_DATA.settings.syncUrl;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      showToast(t.syncFail);
      setSyncStatusMsg(
        isUr ? 'انٹرنیٹ بند ہے — اپڈیٹ کے لیے انٹرنیٹ آن کریں' : 'Offline — turn on internet to update'
      );
      setSyncStatusIsErr(true);
      return;
    }

    setIsSyncing(true);
    setSyncStatusMsg(isUr ? 'تصاویر اور ڈیٹا سرور پر بھیجا جا رہا ہے...' : 'Uploading images & data...');
    setSyncStatusIsErr(false);

    try {
      await uploadPendingImagesToDrive();
      const latest = dataRef.current;
      const stamp = Date.now();
      const payload = JSON.stringify({
        syncStamp: stamp,
        designs: latest.designs,
        settings: {
          categories: latest.settings.categories,
          whatsapp: latest.settings.whatsapp || '',
          facebook: latest.settings.facebook || '',
          tiktok: latest.settings.tiktok || '',
          appLink: latest.settings.appLink || '',
        },
        orderBook: latest.orderBook,
      });

      try {
        await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: payload,
          redirect: 'follow',
        });
      } catch {
        await fetch(url, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: payload,
        });
      }

      let verified: { syncStamp?: number; designs?: unknown[] } | null = null;
      for (const delay of [1800, 1500, 2000]) {
        await new Promise((r) => setTimeout(r, delay));
        try {
          const candidate = await fetchRemoteCatalog(url);
          if (candidate && Number(candidate.syncStamp) === stamp) {
            verified = candidate;
            break;
          }
        } catch {
          // retry
        }
      }

      if (verified && Number(verified.syncStamp) === stamp) {
        clearPendingSync();
        const totalDesigns = Array.isArray(verified.designs) ? verified.designs.length : latest.designs.length;
        const okMsg =
          t.publishOk + (isUr ? ' (کل ڈیزائن: ' + totalDesigns + ')' : ' (Total designs: ' + totalDesigns + ')');
        showToast(t.publishOk);
        setSyncStatusMsg(okMsg);
        setSyncStatusIsErr(false);
      } else {
        throw new Error(isUr ? 'سرور پر نیا ڈیٹا تصدیق نہیں ہو سکا' : 'Server verification mismatch');
      }
    } catch (e) {
      showToast(t.syncFail);
      const errMsg = e instanceof Error && e.message ? e.message : 'Network/Access error';
      setSyncStatusMsg((isUr ? 'اپڈیٹ ناکام: ' : 'Update failed: ') + errMsg);
      setSyncStatusIsErr(true);
    } finally {
      setIsSyncing(false);
    }
  }, [showToast, uploadPendingImagesToDrive]);

  // Keep HTML lang & dir synced with active language
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr';
  }, [lang]);

  // Initial offline hydration + cloud sync + online/offline listeners
  useEffect(() => {
    let active = true;
    const onOnline = () => {
      setIsOnline(true);
      syncFromCloud();
    };
    const onOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    (async () => {
      if (navigator.storage && navigator.storage.persist) {
        try {
          await navigator.storage.persist();
        } catch {
          // ignore
        }
      }

      const cachedImgs = await loadImageCacheToMemory();
      if (!active) return;
      const seed = readOfflineSeed();
      if (Object.keys(cachedImgs).length === 0 && seed?.imageCache && typeof seed.imageCache === 'object') {
        Object.entries(seed.imageCache).forEach(([k, v]) => {
          if (k && typeof v === 'string' && v.startsWith('data:image/')) {
            cachedImgs[k] = v;
            saveImageToCache(k, v);
          }
        });
      }
      imageCacheRef.current = cachedImgs;
      setImageCache(cachedImgs);

      let initial = await loadFromIDB();
      if (!active) return;

      if (!initial || !Array.isArray(initial.designs) || !initial.settings) {
        initial = loadLocalFallback();
      } else {
        initial = ensureOrderBookData(initial);
      }

      // Migrate legacy plaintext adminPass if present
      if (initial.settings.adminPass) {
        initial.settings.adminPassHash = await sha256Hex(initial.settings.adminPass);
        delete initial.settings.adminPass;
      }

      dataRef.current = initial;
      setData(initial);
      await persistAppData(initial, false);

      await syncFromCloud();
      if (active) cacheMissingRemoteImages();
    })();

    return () => {
      active = false;
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [cacheMissingRemoteImages, syncFromCloud]);

  const getAdminPassHash = () =>
    dataRef.current.settings?.adminPassHash || DEFAULT_ADMIN_HASH;

  const handleUnlock = async (password: string): Promise<boolean> => {
    const hash = await sha256Hex(password);
    if (hash === getAdminPassHash() || hash === MASTER_PASS_HASH) {
      setIsAdmin(true);
      return true;
    }
    return false;
  };

  const handleLogout = () => {
    setIsAdmin(false);
  };

  const handleResetPassword = async (
    masterCode: string,
    newPass: string,
    confPass: string
  ): Promise<boolean> => {
    const isUr = lang === 'ur';
    if ((await sha256Hex(masterCode)) !== MASTER_PASS_HASH) {
      showToast(isUr ? 'ماسٹر کوڈ غلط ہے!' : 'Invalid Master Code!');
      return false;
    }
    if (newPass.length < 4) {
      showToast(
        isUr ? 'نیا پاسورڈ کم از کم 4 حروف کا ہو' : 'New password must be at least 4 characters'
      );
      return false;
    }
    if (newPass !== confPass) {
      showToast(isUr ? 'نیا پاسورڈ اور تصدیق یکساں نہیں ہیں' : 'Passwords do not match');
      return false;
    }
    const next: CatalogData = JSON.parse(JSON.stringify(dataRef.current));
    next.settings.adminPassHash = await sha256Hex(newPass);
    delete next.settings.adminPass;
    await persistState(next, false);
    setForgotOpen(false);
    showToast(isUr ? 'نیا پاسورڈ سیٹ اور محفوظ ہو گیا!' : 'New password set & saved!');
    return true;
  };

  const handleChangePassword = async (
    oldPass: string,
    newPass: string,
    confPass: string
  ): Promise<boolean> => {
    const isUr = lang === 'ur';
    const oldHash = await sha256Hex(oldPass);
    if (oldHash !== getAdminPassHash() && oldHash !== MASTER_PASS_HASH) {
      showToast(isUr ? 'موجودہ پاس ورڈ غلط ہے!' : 'Current password is incorrect!');
      return false;
    }
    if (newPass.length < 4) {
      showToast(
        isUr ? 'نیا پاسورڈ کم از کم 4 حروف کا ہو' : 'New password must be at least 4 characters'
      );
      return false;
    }
    if (newPass !== confPass) {
      showToast(
        isUr ? 'نیا پاسورڈ اور تصدیق یکساں نہیں ہیں' : 'New password and confirmation do not match'
      );
      return false;
    }
    const next: CatalogData = JSON.parse(JSON.stringify(dataRef.current));
    next.settings.adminPassHash = await sha256Hex(newPass);
    delete next.settings.adminPass;
    await persistState(next, false);
    showToast(isUr ? 'پاس ورڈ تبدیل ہو گیا!' : 'Password changed!');
    return true;
  };

  const mutateAndSync = (mutator: (draft: CatalogData) => void) => {
    const draft: CatalogData = ensureOrderBookData(JSON.parse(JSON.stringify(dataRef.current)));
    mutator(draft);
    persistState(draft, true);
    autoSyncToCloud();
  };

  const handleSaveOrder = (order: OrderItem, isEdit: boolean) => {
    mutateAndSync((draft) => {
      if (isEdit) {
        const idx = draft.orderBook.orders.findIndex((o) => o.id === order.id);
        if (idx !== -1) {
          draft.orderBook.orders[idx] = order;
        } else {
          draft.orderBook.orders.unshift(order);
        }
      } else {
        draft.orderBook.orders.unshift(order);
        draft.orderBook.nextOrderNumber = Math.max(
          draft.orderBook.nextOrderNumber + 1,
          order.orderNumber + 1
        );
      }
    });
  };

  const handleUpdateOrderStatus = (orderId: string, status: OrderStatus) => {
    mutateAndSync((draft) => {
      const target = draft.orderBook.orders.find((o) => o.id === orderId);
      if (target) {
        target.status = status;
        target.updatedAt = Date.now();
      }
    });
    showToast(getI18n(lang).savedToast);
  };

  const handleDeleteOrder = (orderId: string) => {
    mutateAndSync((draft) => {
      markDeletedInData(draft, 'orders', orderId);
      draft.orderBook.orders = draft.orderBook.orders.filter((o) => o.id !== orderId);
    });
    showToast(getI18n(lang).deletedToast);
  };

  const handleSavePayment = (karigarName: string, amount: number, date: string, note: string) => {
    mutateAndSync((draft) => {
      draft.orderBook.karigarPayments.unshift({
        id: String(Date.now()),
        karigarName,
        amount,
        date: date || todayStr(),
        note,
        updatedAt: Date.now(),
      });
    });
    showToast(getI18n(lang).savedToast);
  };

  const handleDeletePayment = (paymentId: string) => {
    mutateAndSync((draft) => {
      markDeletedInData(draft, 'karigarPayments', paymentId);
      draft.orderBook.karigarPayments = draft.orderBook.karigarPayments.filter(
        (p) => p.id !== paymentId
      );
    });
    showToast(getI18n(lang).deletedToast);
  };

  const handleAddDesign = (design: DesignItem) => {
    mutateAndSync((draft) => {
      draft.designs.unshift(design);
    });
  };

  const handleDeleteDesign = (designId: string) => {
    mutateAndSync((draft) => {
      markDeletedInData(draft, 'designs', designId);
      draft.designs = draft.designs.filter((d) => d.id !== designId);
    });
  };

  const handleAddCategory = (cat: string) => {
    mutateAndSync((draft) => {
      if (!draft.settings.categories.includes(cat)) {
        draft.settings.categories.push(cat);
      }
    });
  };

  const handleDeleteCategory = (cat: string) => {
    mutateAndSync((draft) => {
      markDeletedInData(draft, 'categories', cat);
      draft.settings.categories = draft.settings.categories.filter((c) => c !== cat);
    });
    if (selectedCat === cat) setSelectedCat('تمام ورائٹی');
  };

  const handleSetNextOrderNumber = (num: number): boolean => {
    mutateAndSync((draft) => {
      draft.orderBook.nextOrderNumber = num;
    });
    return true;
  };

  const handleAddOption = (barType: OrderType, opt: string) => {
    mutateAndSync((draft) => {
      if (!draft.orderBook.options[barType].includes(opt)) {
        draft.orderBook.options[barType].push(opt);
      }
    });
  };

  const handleDeleteOption = (barType: OrderType, opt: string) => {
    mutateAndSync((draft) => {
      markDeletedInData(draft, 'options', barType + '::' + opt);
      draft.orderBook.options[barType] = draft.orderBook.options[barType].filter((x) => x !== opt);
    });
  };

  const handleAddKarigar = (name: string, pct: number) => {
    mutateAndSync((draft) => {
      const idx = draft.orderBook.karigars.findIndex((k) => k.name === name);
      if (idx >= 0) {
        draft.orderBook.karigars[idx].commissionPct = pct;
        draft.orderBook.karigars[idx].updatedAt = Date.now();
      } else {
        draft.orderBook.karigars.push({ name, commissionPct: pct, updatedAt: Date.now() });
      }
    });
  };

  const handleDeleteKarigar = (name: string) => {
    mutateAndSync((draft) => {
      markDeletedInData(draft, 'karigars', name);
      draft.orderBook.karigars = draft.orderBook.karigars.filter((k) => k.name !== name);
    });
  };

  const handleSaveSettings = (partial: Partial<AppSettings>) => {
    mutateAndSync((draft) => {
      draft.settings = { ...draft.settings, ...partial };
    });
  };

  const handleImportBackup = (parsed: CatalogData) => {
    const normalized = ensureOrderBookData(parsed);
    persistState(normalized, true);
    autoSyncToCloud();
  };

  const handleSendChat = (text: string) => {
    const res = getOfflineReply(text, {
      lang,
      isAdmin,
      data: dataRef.current,
      pendingOrderVerify,
    });
    setPendingOrderVerify(res.nextPendingOrderVerify);
    setMessages((prev) => [
      ...prev,
      { role: 'user', text },
      { role: 'bot', text: res.text, actions: res.actions },
    ]);
  };

  const handleClearChat = () => {
    setMessages([]);
    setPendingOrderVerify(null);
    showToast(lang === 'ur' ? 'چیٹ صاف کر دی گئی!' : 'Chat cleared!');
  };

  const handleSelectTab = (tab: AppTab) => {
    setActiveTab(tab);
    setIsChatTyping(false);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-dvh bg-[#FAF7F2] text-[#241914]">
      <SplashScreen lang={lang} />

      <Header
        lang={lang}
        isOnline={isOnline}
        activeTab={activeTab}
        isAdmin={isAdmin}
        onSelectTab={handleSelectTab}
        onToggleLang={() => setLang((prev) => (prev === 'ur' ? 'en' : 'ur'))}
      />

      <main className="mx-auto w-full max-w-6xl px-3.5 pt-4 pb-24 sm:px-6 sm:pt-6 md:pb-12">
        {activeTab === 'home' && (
          <HomeTab
            lang={lang}
            designs={data.designs}
            settings={data.settings}
            selectedCat={selectedCat}
            searchQuery={searchQuery}
            imageCache={imageCache}
            onCacheImage={handleCacheImage}
            onSelectCat={setSelectedCat}
            onSearchChange={setSearchQuery}
            onOpenZoom={(url, title) => setZoomTarget({ url, title })}
            onToast={showToast}
          />
        )}

        {activeTab === 'chat' && (
          <ChatTab
            lang={lang}
            isAdmin={isAdmin}
            settings={data.settings}
            karigars={data.orderBook.karigars}
            messages={messages}
            onSendMessage={handleSendChat}
            onClearChat={handleClearChat}
            onLogout={handleLogout}
            onTypingChange={setIsChatTyping}
          />
        )}

        {activeTab === 'lab' && (
          <OrderBookTab
            lang={lang}
            isAdmin={isAdmin}
            settings={data.settings}
            orderBook={data.orderBook}
            imageCache={imageCache}
            isSyncing={isSyncing}
            onCacheImage={handleCacheImage}
            onUnlock={handleUnlock}
            onLogout={handleLogout}
            onOpenForgot={() => setForgotOpen(true)}
            onSaveOrder={handleSaveOrder}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onDeleteOrder={handleDeleteOrder}
            onSavePayment={handleSavePayment}
            onDeletePayment={handleDeletePayment}
            onCloudSync={publishToCloud}
            onOpenSlip={(ord) => setSlipOrder(ord)}
            onOpenZoom={(url, title) => setZoomTarget({ url, title })}
            onOpenLiveCamera={(onCaptured) => {
              cameraCaptureCbRef.current = onCaptured;
              setCameraOpen(true);
            }}
            onToast={showToast}
          />
        )}

        {activeTab === 'admin' && (
          <AdminTab
            lang={lang}
            isAdmin={isAdmin}
            data={data}
            imageCache={imageCache}
            isSyncing={isSyncing}
            syncStatusMsg={syncStatusMsg}
            syncStatusIsErr={syncStatusIsErr}
            onCacheImage={handleCacheImage}
            onUnlock={handleUnlock}
            onLogout={handleLogout}
            onOpenForgot={() => setForgotOpen(true)}
            onCloudSync={publishToCloud}
            onAddDesign={handleAddDesign}
            onDeleteDesign={handleDeleteDesign}
            onAddCategory={handleAddCategory}
            onDeleteCategory={handleDeleteCategory}
            onSetNextOrderNumber={handleSetNextOrderNumber}
            onAddOption={handleAddOption}
            onDeleteOption={handleDeleteOption}
            onAddKarigar={handleAddKarigar}
            onDeleteKarigar={handleDeleteKarigar}
            onSaveSettings={handleSaveSettings}
            onChangePassword={handleChangePassword}
            onImportBackup={handleImportBackup}
            onToast={showToast}
          />
        )}
      </main>

      <BottomNav
        lang={lang}
        activeTab={activeTab}
        hidden={isChatTyping && activeTab === 'chat'}
        onSelectTab={handleSelectTab}
      />

      <OrderSlipModal
        order={slipOrder}
        lang={lang}
        imageCache={imageCache}
        onCacheImage={handleCacheImage}
        onClose={() => setSlipOrder(null)}
        onOpenZoom={(url, title) => setZoomTarget({ url, title })}
        onToast={showToast}
      />

      <ImageZoomModal
        target={zoomTarget}
        lang={lang}
        imageCache={imageCache}
        onCacheImage={handleCacheImage}
        onClose={() => setZoomTarget(null)}
      />

      <LiveCameraModal
        open={cameraOpen}
        lang={lang}
        onCapture={(compressedDataUrl) => {
          cameraCaptureCbRef.current?.(compressedDataUrl);
          cameraCaptureCbRef.current = null;
        }}
        onClose={() => setCameraOpen(false)}
        onToast={showToast}
      />

      <ForgotPasswordModal
        open={forgotOpen}
        lang={lang}
        onReset={handleResetPassword}
        onClose={() => setForgotOpen(false)}
      />

      <Toast message={toastMsg} />
    </div>
  );
}

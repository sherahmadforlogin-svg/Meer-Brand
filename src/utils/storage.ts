import { DEFAULT_DATA, IDB_IMG_STORE, IDB_NAME, IDB_STORE, STORAGE_KEY } from '../data/defaultData';
import type { CatalogData, DeletedIdsMap, Karigar } from '../types';
import { ensureOrderBookData, extractDriveFileId, isGenericSocialPlaceholder } from './orderUtils';

export interface OfflineSeedPayload {
  data?: CatalogData;
  imageCache?: Record<string, string>;
}

export function readOfflineSeed(): OfflineSeedPayload | null {
  try {
    if (typeof document === 'undefined') return null;
    const el = document.getElementById('__MEER_OFFLINE_SEED__');
    if (!el || !el.textContent) return null;
    const trimmed = el.textContent.trim();
    if (!trimmed || trimmed === '{}') return null;
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === 'object') {
      return parsed as OfflineSeedPayload;
    }
  } catch {
    // ignore malformed seed
  }
  return null;
}

export function injectOfflineSeedIntoHtml(
  htmlTemplate: string,
  data: CatalogData,
  imageCache: Record<string, string>
): string {
  const safeJson = JSON.stringify({ data, imageCache }).replace(/</g, '\\u003c');
  const markerRegex = /<script id="__MEER_OFFLINE_SEED__" type="application\/json">[\s\S]*?<\/script>/;
  const replacement = `<script id="__MEER_OFFLINE_SEED__" type="application/json">${safeJson}</script>`;
  if (markerRegex.test(htmlTemplate)) {
    return htmlTemplate.replace(markerRegex, () => replacement);
  }
  return htmlTemplate.replace('</body>', () => `${replacement}\n</body>`);
}

export function loadLocalFallback(): CatalogData {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.designs) && parsed.settings) {
          return ensureOrderBookData(parsed);
        }
      }
    }
  } catch {
    // fallback below
  }
  const seed = readOfflineSeed();
  if (seed?.data && Array.isArray(seed.data.designs) && seed.data.settings) {
    return ensureOrderBookData(JSON.parse(JSON.stringify(seed.data)));
  }
  return ensureOrderBookData(JSON.parse(JSON.stringify(DEFAULT_DATA)));
}

export function openIDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      return reject(new Error('No IDB'));
    }
    const req = indexedDB.open(IDB_NAME, 2);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(IDB_STORE)) {
        req.result.createObjectStore(IDB_STORE);
      }
      if (!req.result.objectStoreNames.contains(IDB_IMG_STORE)) {
        req.result.createObjectStore(IDB_IMG_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadImageCacheToMemory(): Promise<Record<string, string>> {
  const cache: Record<string, string> = {};
  try {
    const db = await openIDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_IMG_STORE, 'readonly');
      const store = tx.objectStore(IDB_IMG_STORE);
      const req = store.openCursor();
      req.onsuccess = (e) => {
        const cur = (e.target as IDBRequest<IDBCursorWithValue | null>).result;
        if (cur) {
          cache[String(cur.key)] = String(cur.value);
          cur.continue();
        } else {
          resolve();
        }
      };
      req.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
  return cache;
}

export async function saveImageToCache(keyUrl: string, dataUrl: string): Promise<void> {
  if (!keyUrl || !dataUrl || !String(dataUrl).startsWith('data:image/')) return;
  try {
    const db = await openIDB();
    const tx = db.transaction(IDB_IMG_STORE, 'readwrite');
    tx.objectStore(IDB_IMG_STORE).put(dataUrl, keyUrl);
  } catch {
    // ignore
  }
}

export async function loadFromIDB(): Promise<CatalogData | null> {
  try {
    const db = await openIDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get('state');
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export function markPendingSync(): void {
  try {
    localStorage.setItem(STORAGE_KEY + '_pending', '1');
  } catch {
    // ignore
  }
}

export function clearPendingSync(): void {
  try {
    localStorage.removeItem(STORAGE_KEY + '_pending');
  } catch {
    // ignore
  }
}

export function hasPendingSync(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY + '_pending') === '1';
  } catch {
    return false;
  }
}

export async function persistAppData(data: CatalogData, markDirty = true): Promise<{ idbOk: boolean; lsOk: boolean }> {
  if (markDirty) markPendingSync();
  let idbOk = false;
  let lsOk = false;
  try {
    const db = await openIDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(data, 'state');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    idbOk = true;
  } catch {
    // ignore
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    lsOk = true;
  } catch {
    try {
      const lite: CatalogData = JSON.parse(JSON.stringify(data));
      if (Array.isArray(lite.designs)) {
        lite.designs.forEach((d) => {
          if (d.imageUrl && d.imageUrl.startsWith('data:')) d.imageUrl = '';
        });
      }
      if (lite.orderBook && Array.isArray(lite.orderBook.orders)) {
        lite.orderBook.orders.forEach((o) => {
          if (o.imageUrl && o.imageUrl.startsWith('data:')) o.imageUrl = '';
        });
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lite));
      lsOk = true;
    } catch {
      // ignore
    }
  }
  return { idbOk, lsOk };
}

export function hashImageDataUrl(str: string): string {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return str.length + '_' + (h >>> 0).toString(36);
}

export function getUploadedHashMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY + '_imghashes');
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function setUploadedHashUrl(hash: string, driveUrl: string): void {
  try {
    const map = getUploadedHashMap();
    map[hash] = driveUrl;
    localStorage.setItem(STORAGE_KEY + '_imghashes', JSON.stringify(map));
  } catch {
    // ignore
  }
}

export async function uploadSingleImageToDrive(dataUrl: string, fileName: string): Promise<string | null> {
  const url = DEFAULT_DATA.settings.syncUrl;
  if (!url || (typeof navigator !== 'undefined' && !navigator.onLine) || !dataUrl || !dataUrl.startsWith('data:image/')) {
    return null;
  }
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'uploadImage',
        fileName: fileName || 'img_' + Date.now() + '.jpg',
        mimeType: 'image/jpeg',
        base64: dataUrl,
      }),
      redirect: 'follow',
    });
    if (!res.ok) return null;
    const text = await res.text();
    const parsed = JSON.parse(text);
    if (parsed && parsed.ok && parsed.imageUrl) return parsed.imageUrl;
  } catch {
    // ignore
  }
  return null;
}

export function loadJsonp<T = unknown>(targetUrl: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const cbName = '__meerSyncCb_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
    const sep = targetUrl.includes('?') ? '&' : '?';
    const script = document.createElement('script');
    const win = window as unknown as Record<string, unknown>;
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error('Timeout'));
    }, 12000);
    function cleanup() {
      clearTimeout(timer);
      try {
        delete win[cbName];
      } catch {
        win[cbName] = undefined;
      }
      if (script.parentNode) script.parentNode.removeChild(script);
    }
    win[cbName] = function (data: T) {
      cleanup();
      resolve(data);
    };
    script.onerror = function () {
      cleanup();
      reject(new Error('Network/Access error'));
    };
    script.src = targetUrl + sep + 'callback=' + cbName + '&t=' + Date.now();
    document.head.appendChild(script);
  });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function fetchRemoteCatalog(url: string): Promise<any> {
  try {
    const bustUrl = url + (url.includes('?') ? '&' : '?') + 't=' + Date.now();
    const res = await fetch(bustUrl);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const text = await res.text();
    return JSON.parse(text);
  } catch {
    return await loadJsonp(url);
  }
}

export function markDeletedInData(
  data: CatalogData,
  bucket: keyof DeletedIdsMap,
  key: string,
  ts = Date.now()
): CatalogData {
  if (!key) return data;
  ensureOrderBookData(data);
  if (!data.orderBook.deletedIds[bucket]) {
    data.orderBook.deletedIds[bucket] = {};
  }
  data.orderBook.deletedIds[bucket]![String(key)] = ts;
  return data;
}

export function mergeDeletedMaps(
  locMap: Record<string, number> | undefined,
  remMap: Record<string, number> | undefined,
  nowMs = Date.now()
): Record<string, number> {
  const out: Record<string, number> = {};
  const cutoff = nowMs - 90 * 86400 * 1000;
  [locMap, remMap].forEach((m) => {
    if (!m || typeof m !== 'object') return;
    Object.keys(m).forEach((k) => {
      const ts = Number(m[k]) || 0;
      if (ts > cutoff && ts > (out[k] || 0)) out[k] = ts;
    });
  });
  return out;
}

export function mergeById<T extends { id: string; updatedAt?: number }>(
  localArr: T[] | undefined,
  remoteArr: T[] | undefined,
  deletedMap: Record<string, number> | undefined
): T[] {
  const map = new Map<string, T>();
  const del = deletedMap && typeof deletedMap === 'object' ? deletedMap : {};
  (Array.isArray(localArr) ? localArr : []).forEach((item) => {
    if (!item || !item.id) return;
    const key = String(item.id);
    const itemTs = Number(item.updatedAt || item.id || 0) || 0;
    if ((Number(del[key]) || 0) > itemTs) return;
    map.set(key, item);
  });
  (Array.isArray(remoteArr) ? remoteArr : []).forEach((rItem) => {
    if (!rItem || !rItem.id) return;
    const key = String(rItem.id);
    const rTs = Number(rItem.updatedAt || rItem.id || 0) || 0;
    if ((Number(del[key]) || 0) > rTs) return;
    const lItem = map.get(key);
    if (!lItem) {
      map.set(key, rItem);
    } else {
      const lTs = Number(lItem.updatedAt || lItem.id || 0) || 0;
      map.set(key, rTs >= lTs ? rItem : lItem);
    }
  });
  return Array.from(map.values()).sort((a, b) => (Number(b.id || 0) || 0) - (Number(a.id || 0) || 0));
}

export function mergeStringUnion(
  arr1: string[] | undefined,
  arr2: string[] | undefined,
  deletedMap: Record<string, number> | undefined,
  keyPrefix = ''
): string[] {
  const del = deletedMap && typeof deletedMap === 'object' ? deletedMap : {};
  const set = new Set<string>();
  (Array.isArray(arr1) ? arr1 : []).forEach((v) => {
    if (v && !del[keyPrefix + v]) set.add(v);
  });
  (Array.isArray(arr2) ? arr2 : []).forEach((v) => {
    if (v && !del[keyPrefix + v]) set.add(v);
  });
  return Array.from(set);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mergeRemoteCatalogIntoLocal(localData: CatalogData, remote: any, hadPending: boolean): CatalogData {
  const next: CatalogData = ensureOrderBookData(JSON.parse(JSON.stringify(localData)));
  const locOb = next.orderBook;
  const remOb = remote.orderBook && typeof remote.orderBook === 'object' ? remote.orderBook : {};
  const locDel = locOb.deletedIds || {};
  const remDel = remOb.deletedIds || {};
  const mergedDeleted: DeletedIdsMap = {
    designs: mergeDeletedMaps(locDel.designs, remDel.designs),
    orders: mergeDeletedMaps(locDel.orders, remDel.orders),
    karigarPayments: mergeDeletedMaps(locDel.karigarPayments, remDel.karigarPayments),
    karigars: mergeDeletedMaps(locDel.karigars, remDel.karigars),
    categories: mergeDeletedMaps(locDel.categories, remDel.categories),
    options: mergeDeletedMaps(locDel.options, remDel.options),
    mausamDesigns: mergeDeletedMaps(locDel.mausamDesigns, remDel.mausamDesigns),
  };

  if (remote.designs.length > 0 || Number(remote.syncStamp) > 0) {
    next.designs = mergeById(next.designs, remote.designs, mergedDeleted.designs);
  }
  if (remote.settings) {
    if (Array.isArray(remote.settings.categories) && remote.settings.categories.length > 0) {
      next.settings.categories = mergeStringUnion(
        next.settings.categories,
        remote.settings.categories,
        mergedDeleted.categories
      );
    }
    if (!hadPending) {
      if (remote.settings.whatsapp) next.settings.whatsapp = remote.settings.whatsapp;
      if (remote.settings.facebook && !isGenericSocialPlaceholder(remote.settings.facebook, 'fb')) {
        next.settings.facebook = remote.settings.facebook;
      }
      if (remote.settings.tiktok && !isGenericSocialPlaceholder(remote.settings.tiktok, 'tt')) {
        next.settings.tiktok = remote.settings.tiktok;
      }
      if (remote.settings.appLink !== undefined) next.settings.appLink = remote.settings.appLink;
    }
  }
  if (remote.orderBook && typeof remote.orderBook === 'object') {
    const mergedOrders = mergeById(locOb.orders, remOb.orders, mergedDeleted.orders);
    const mergedPayments = mergeById(locOb.karigarPayments, remOb.karigarPayments, mergedDeleted.karigarPayments);
    const kMap = new Map<string, Karigar>();
    const isKarigarDeleted = (name: string, obj: Karigar) => {
      const dTs = Number(mergedDeleted.karigars?.[name]) || 0;
      const uTs = Number(obj && obj.updatedAt) || 0;
      return dTs > uTs;
    };
    (Array.isArray(locOb.karigars) ? locOb.karigars : []).forEach((k: Karigar | string) => {
      const name = typeof k === 'string' ? k : k.name;
      const obj = typeof k === 'string' ? { name, commissionPct: 50 } : k;
      if (name && !isKarigarDeleted(name, obj)) kMap.set(name, obj);
    });
    (Array.isArray(remOb.karigars) ? remOb.karigars : []).forEach((k: Karigar | string) => {
      const name = typeof k === 'string' ? k : k.name;
      const obj = typeof k === 'string' ? { name, commissionPct: 50 } : k;
      if (name && !isKarigarDeleted(name, obj)) kMap.set(name, obj);
    });
    const mergedOptions = {
      kundi: mergeStringUnion(locOb.options?.kundi, remOb.options?.kundi, mergedDeleted.options, 'kundi::'),
      zigzag: mergeStringUnion(locOb.options?.zigzag, remOb.options?.zigzag, mergedDeleted.options, 'zigzag::'),
      mausam: mergeStringUnion(locOb.options?.mausam, remOb.options?.mausam, mergedDeleted.options, 'mausam::'),
    };
    const maxOrdNum = mergedOrders.reduce((mx, o) => Math.max(mx, Number(o.orderNumber) || 0), 0);
    const nextNum = Math.max(
      Number(locOb.nextOrderNumber) || 1000,
      Number(remOb.nextOrderNumber) || 1000,
      maxOrdNum > 0 ? maxOrdNum + 1 : 1000
    );
    next.orderBook = {
      nextOrderNumber: nextNum,
      options: mergedOptions,
      mausamDesigns: mergeStringUnion(locOb.mausamDesigns, remOb.mausamDesigns, mergedDeleted.mausamDesigns),
      karigars: Array.from(kMap.values()),
      karigarPayments: mergedPayments,
      orders: mergedOrders,
      deletedIds: mergedDeleted,
    };
    ensureOrderBookData(next);
  } else {
    ensureOrderBookData(next);
    next.orderBook.deletedIds = mergedDeleted;
  }
  return next;
}

export async function fetchDriveImageFallback(origUrl: string): Promise<string | null> {
  const syncUrl = DEFAULT_DATA.settings.syncUrl;
  const fid = extractDriveFileId(origUrl);
  if (!syncUrl || !fid || (typeof navigator !== 'undefined' && !navigator.onLine)) return null;
  try {
    const sep = syncUrl.includes('?') ? '&' : '?';
    const data = await fetchRemoteCatalog(syncUrl + sep + 'action=getImage&id=' + encodeURIComponent(fid));
    if (data && data.ok && data.dataUrl) {
      await saveImageToCache(origUrl, data.dataUrl);
      return data.dataUrl;
    }
  } catch {
    // ignore
  }
  return null;
}

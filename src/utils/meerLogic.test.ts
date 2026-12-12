import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_ADMIN_HASH, DEFAULT_DATA, MASTER_PASS_HASH } from '../data/defaultData.ts';
import type { CatalogData } from '../types.ts';
import { getOfflineReply } from './chatBot.ts';
import { sha256Fallback, sha256Hex } from './crypto.ts';
import {
  computeOrderBalance,
  ensureOrderBookData,
  formatAppDownloadUrl,
  getKarigarStats,
  normalizeSocialUrl,
} from './orderUtils.ts';
import { injectOfflineSeedIntoHtml, mergeById, mergeRemoteCatalogIntoLocal } from './storage.ts';

function cloneDefault(): CatalogData {
  return ensureOrderBookData(JSON.parse(JSON.stringify(DEFAULT_DATA)));
}

test('ensureOrderBookData normalizes deletedIds buckets and prunes expired tombstones', () => {
  const now = Date.now();
  const oldTs = now - 91 * 86400 * 1000;
  const freshTs = now - 5 * 86400 * 1000;
  const d = cloneDefault();
  d.orderBook.deletedIds.orders = { old1: oldTs, keep1: freshTs };
  ensureOrderBookData(d, now);
  assert.equal(d.orderBook.deletedIds.orders?.old1, undefined);
  assert.equal(d.orderBook.deletedIds.orders?.keep1, freshTs);
  assert.ok(d.orderBook.deletedIds.categories);
  assert.ok(d.orderBook.deletedIds.options);
  assert.ok(d.orderBook.deletedIds.mausamDesigns);
});

test('computeOrderBalance calculates remaining balance and detects advance exceeding total', () => {
  const r1 = computeOrderBalance('5000', '1500');
  assert.equal(r1.balance, '3500');
  assert.equal(r1.advanceExceeds, false);

  const r2 = computeOrderBalance('2000', '2500');
  assert.equal(r2.balance, '0');
  assert.equal(r2.advanceExceeds, true);

  const r3 = computeOrderBalance('', '500');
  assert.equal(r3.balance, '');
  assert.equal(r3.advanceExceeds, false);
});

test('getKarigarStats computes earned, paid, and balance across orders and payments', () => {
  const d = cloneDefault();
  d.orderBook.karigarPayments.push({
    id: '2001',
    karigarName: 'کاریگر 1',
    amount: 1000,
    date: '2026-12-10',
    note: 'weekly',
  });
  const stats = getKarigarStats(d.orderBook, 'کاریگر 1');
  assert.equal(stats.earned, 2500);
  assert.equal(stats.paid, 1000);
  assert.equal(stats.balance, 1500);

  const allStats = getKarigarStats(d.orderBook, 'ALL');
  assert.equal(allStats.balance, 1500);
});

test('getOfflineReply handles customer 4-digit phone verification flow & cancellation', () => {
  const data = cloneDefault();
  // Step 1: Ask about order 1000
  const r1 = getOfflineReply('1000', {
    lang: 'ur',
    isAdmin: false,
    data,
    pendingOrderVerify: null,
  });
  assert.equal(r1.nextPendingOrderVerify, '1000');
  assert.match(r1.text, /آخری 4 ہندسے/);

  // Step 2: Wrong last 4 digits keeps pending
  const r2 = getOfflineReply('9999', {
    lang: 'ur',
    isAdmin: false,
    data,
    pendingOrderVerify: r1.nextPendingOrderVerify,
  });
  assert.equal(r2.nextPendingOrderVerify, '1000');
  assert.match(r2.text, /میچ نہیں ہوئے/);

  // Step 3: Correct last 4 digits (0439 for 3328250439) returns details
  const r3 = getOfflineReply('0439', {
    lang: 'ur',
    isAdmin: false,
    data,
    pendingOrderVerify: r2.nextPendingOrderVerify,
  });
  assert.equal(r3.nextPendingOrderVerify, null);
  assert.match(r3.text, /#1000/);
  assert.match(r3.text, /عمر/);
  assert.match(r3.text, /3500/);

  // Cancellation flow
  const rCancel = getOfflineReply('منسوخ', {
    lang: 'en',
    isAdmin: false,
    data,
    pendingOrderVerify: '1000',
  });
  assert.equal(rCancel.nextPendingOrderVerify, null);
  assert.match(rCancel.text, /cancelled/i);
});

test('getOfflineReply handles admin ledger, balance, ready orders, and developer inquiry', () => {
  const data = cloneDefault();
  const adminBal = getOfflineReply('بقایا رقم والے آرڈرز', {
    lang: 'ur',
    isAdmin: true,
    data,
    pendingOrderVerify: null,
  });
  assert.match(adminBal.text, /PKR 3500/);
  assert.match(adminBal.text, /#1000/);

  const dev = getOfflineReply('ایپ ڈویلپر', {
    lang: 'ur',
    isAdmin: false,
    data,
    pendingOrderVerify: null,
  });
  assert.match(dev.text, /03162419493/);
  assert.equal(dev.actions?.[0]?.phone, '923162419493');
});

test('normalizeSocialUrl, formatAppDownloadUrl, mergeById, and crypto hashes work accurately', async () => {
  assert.equal(normalizeSocialUrl('@meerbrand1000', 'tt'), 'https://www.tiktok.com/@meerbrand1000');
  assert.equal(normalizeSocialUrl('MeerBrand1000', 'fb'), 'https://www.facebook.com/MeerBrand1000');
  assert.equal(
    formatAppDownloadUrl('https://drive.google.com/file/d/ABC123xyz/view?usp=sharing'),
    'https://drive.google.com/uc?export=download&id=ABC123xyz'
  );

  const merged = mergeById(
    [{ id: '10', updatedAt: 100 }, { id: '20', updatedAt: 200 }],
    [{ id: '10', updatedAt: 300 }, { id: '30', updatedAt: 300 }],
    { '20': 250 }
  );
  assert.deepEqual(merged.map((x) => x.id), ['30', '10']);
  assert.equal(merged.find((x) => x.id === '10')?.updatedAt, 300);

  const remoteMerged = mergeRemoteCatalogIntoLocal(cloneDefault(), {
    syncStamp: 12345,
    designs: [{ id: '999', urduName: 'نیا', englishName: 'New', price: '5000', imageUrl: '', category: 'کرتی', updatedAt: 500 }],
    settings: { categories: ['تمام ورائٹی', 'کرتی', 'نئی'] },
  }, false);
  assert.ok(remoteMerged.designs.some((d) => d.id === '999'));
  assert.ok(remoteMerged.settings.categories.includes('نئی'));

  assert.equal(sha256Fallback(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.equal(typeof (await sha256Hex('test')), 'string');
  assert.equal(DEFAULT_ADMIN_HASH.length, 64);
  assert.equal(MASTER_PASS_HASH.length, 64);
});

test('injectOfflineSeedIntoHtml safely embeds catalog data and escapes closing script tags', () => {
  const data = cloneDefault();
  data.designs[0].urduName = 'ٹیسٹ </script> نام';
  const tpl = '<html><body><script id="__MEER_OFFLINE_SEED__" type="application/json">{}</script><script id="__MEER_BUNDLE__">console.log(1)</script></body></html>';
  const out = injectOfflineSeedIntoHtml(tpl, data, { 'https://example.com/a.jpg': 'data:image/png;base64,AAA=' });
  assert.ok(!out.includes('ٹیسٹ </script> نام'));
  assert.ok(out.includes('\\u003c/script>'));
  assert.ok(out.includes('console.log(1)'));
});

// 中身を更新してアップロードするたびに、番号を上げる
const CACHE_NAME = 'over-parent-v15';
// アイコンを追加したら './icon-180.png', './icon-512.png' をここに足す
const FILES = ['./', './index.html', './manifest.json'];
const LIBS = ['cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE_NAME)
      // 1つずつ登録し、無いファイルがあっても失敗させない
      .then(c => Promise.all(FILES.map(f =>
        c.add(new Request(f, { cache: 'reload' })).catch(() => console.warn('cache skip', f)))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      // 同じドメインの他のアプリのキャッシュは消さない
      .then(keys => Promise.all(keys
        .filter(k => k.startsWith('over-parent-') && k !== CACHE_NAME)
        .map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const own = url.origin === location.origin;
  if (!own && !LIBS.includes(url.hostname)) return;

  const fromNet = () => fetch(req).then(res => {
    if (res.ok || res.type === 'opaque') {
      const copy = res.clone();
      e.waitUntil(caches.open(CACHE_NAME).then(c => c.put(req, copy)));
    }
    return res;
  });
  const fromCache = () => caches.open(CACHE_NAME).then(c => c.match(req));

  // 自分のファイル: 通信優先(更新がすぐ反映される)。オフライン時はキャッシュ
  // ライブラリとフォント: キャッシュ優先
  e.respondWith(own
    ? fromNet().catch(() => fromCache().then(r => r || Response.error()))
    : fromCache().then(r => r || fromNet()));
});

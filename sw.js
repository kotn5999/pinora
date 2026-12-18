/* Pinora service worker — ทำให้เปิดได้แม้ออฟไลน์
 * - หน้าแอป (index.html): network-first → ได้เวอร์ชันใหม่เสมอเมื่อออนไลน์, ออฟไลน์ใช้ของใน cache
 * - ไอคอน / manifest / ฟอนต์ Google: cache-first (stale-while-revalidate)
 * เปลี่ยน VERSION ทุกครั้งที่อยากล้าง cache เก่า
 */
const VERSION = 'pinora-v1'
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './favicon.png']

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', e => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then(res => { const copy = res.clone(); caches.open(VERSION).then(c => c.put('./index.html', copy)); return res })
        .catch(() => caches.match('./index.html').then(r => r || caches.match('./'))),
    )
    return
  }

  const sameOrigin = url.origin === self.location.origin
  const fonts = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)
  if (!sameOrigin && !fonts) return

  e.respondWith(
    caches.match(req).then(hit => {
      const net = fetch(req).then(res => {
        if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)) }
        return res
      }).catch(() => hit)
      return hit || net
    }),
  )
})

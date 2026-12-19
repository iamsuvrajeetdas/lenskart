const cache='b-pay-v6'
const files=['/','/index.html','/app.css','/app.js','/shopping.js','/delivery.js','/compare.js','/reference.js','/assistant.js','/context.js','/router.js','/capture.js','/senses.js','/jsQR.js','/journal.js','/auto.svg','/coffee.svg']
self.oninstall=e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(files)).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(self.clients.claim())
self.onfetch=e=>{
 const url=new URL(e.request.url)
 if(e.request.method==='GET'&&url.origin===location.origin&&files.includes(url.pathname))
  e.respondWith(fetch(e.request).catch(()=>caches.match(url.pathname)))
}

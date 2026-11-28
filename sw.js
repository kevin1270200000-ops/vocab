// โหลดจากเน็ตก่อนเสมอ (ได้ไฟล์ล่าสุดทันทีที่อัปโหลด index.html ใหม่) ถ้าไม่มีเน็ตหรือเน็ตช้าเกิน 5 วินาที ค่อยใช้ไฟล์ที่เก็บไว้ในเครื่อง
// ไฟล์นี้ไม่ต้องแก้อีก ไม่มีเลขเวอร์ชันให้เปลี่ยน (เริ่ม 28 พ.ย. 2026)
const CACHE = "vocab-net";
const FILES = ["./", "./index.html", "./manifest.webmanifest",
  "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png"];
const TIMEOUT = 5000;

// ติดตั้ง: เก็บไฟล์ชุดแรกไว้ในเครื่อง เผื่อเปิดตอนไม่มีเน็ต
self.addEventListener("install", function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){
    return Promise.all(FILES.map(function(f){
      return fetch(new Request(f, {cache: "reload"})).then(function(res){
        if(res.ok) return c.put(f, res);
      }).catch(function(){});
    }));
  }));
  self.skipWaiting();
});

// เปิดใช้: ลบที่เก็บของระบบเก่า (vocab-v1, vocab-v2, ...)
self.addEventListener("activate", function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.filter(function(k){ return k !== CACHE; })
        .map(function(k){ return caches.delete(k); }));
    }).then(function(){ return self.clients.claim(); })
  );
});

// ทุกครั้ง: ลองโหลดจากเน็ตก่อน (ไม่ใช้แคชของเบราว์เซอร์) ได้แล้วเก็บสำเนาใหม่ไว้ในเครื่อง
// ไม่มีเน็ต / โหลดไม่สำเร็จ / ช้าเกิน 5 วินาที: ใช้สำเนาในเครื่อง
self.addEventListener("fetch", function(e){
  if(e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if(url.origin !== self.location.origin) return;
  e.respondWith(caches.open(CACHE).then(function(c){
    const fromCache = function(){
      return c.match(e.request, {ignoreSearch: true}).then(function(hit){
        if(hit) return hit;
        return e.request.mode === "navigate" ? c.match("./index.html") : undefined;
      });
    };
    const net = fetch(e.request, {cache: "no-cache"}).then(function(res){
      if(res.ok) c.put(e.request, res.clone());
      return res;
    });
    return new Promise(function(resolve){
      let done = false;
      const useCache = function(){
        fromCache().then(function(hit){
          if(done) return;
          if(hit){ done = true; resolve(hit); }
        });
      };
      const timer = setTimeout(useCache, TIMEOUT);
      net.then(function(res){
        clearTimeout(timer);
        if(done) return;
        if(res.ok || res.status === 304){ done = true; resolve(res); return; }
        fromCache().then(function(hit){ if(!done){ done = true; resolve(hit || res); } });
      }).catch(function(){
        clearTimeout(timer);
        fromCache().then(function(hit){ if(!done){ done = true; resolve(hit || Response.error()); } });
      });
    });
  }));
});

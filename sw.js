// เพิ่มเลขเวอร์ชันนี้ทุกครั้งที่อัปโหลดไฟล์ใหม่ เพื่อให้ผู้ใช้ได้เวอร์ชันล่าสุด
const VERSION = "v25";
const CACHE = "vocab-" + VERSION;
const FILES = ["./", "./index.html", "./manifest.webmanifest",
  "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png"];

// ติดตั้ง: โหลดไฟล์ชุดใหม่ทั้งหมดจากเน็ตจริง (ไม่ใช้แคชของเบราว์เซอร์) แล้วเก็บไว้ในเครื่อง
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

// เปิดใช้: ลบที่เก็บของเวอร์ชันเก่า
self.addEventListener("activate", function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.filter(function(k){ return k !== CACHE; })
        .map(function(k){ return caches.delete(k); }));
    }).then(function(){ return self.clients.claim(); })
  );
});

// เปิดจากที่เก็บในเครื่องก่อน (เร็ว ไม่เปลืองเน็ต) ถ้ายังไม่มีค่อยโหลดจากเน็ต
// เวอร์ชันใหม่มาทาง sw.js: เมื่อเลข VERSION เปลี่ยน เบราว์เซอร์จะติดตั้งชุดใหม่ให้เอง
self.addEventListener("fetch", function(e){
  if(e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if(url.origin !== self.location.origin) return;
  e.respondWith(
    caches.open(CACHE).then(function(c){
      return c.match(e.request, {ignoreSearch: true}).then(function(hit){
        if(hit) return hit;
        return fetch(e.request).then(function(res){
          if(res.ok) c.put(e.request, res.clone());
          return res;
        }).catch(function(){
          return e.request.mode === "navigate" ? c.match("./index.html") : Response.error();
        });
      });
    })
  );
});

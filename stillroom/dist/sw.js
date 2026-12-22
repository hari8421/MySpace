const CACHE='stillroom-shell-v1.2.0';
const FILES=["android-files.js","app.js", "art/hero.webp", "art/journal.webp", "art/listen.webp", "art/meditate.webp", "art/read.webp", "audio/evening-drift.m4a", "audio/forest-rain.m4a", "audio/om-chant.m4a", "audio/shoreline.m4a", "book-data.js", "books/daiva-dasakam.txt", "books/the-secret-garden.txt", "books/the-time-machine.txt", "books/veena-poovu.txt", "calendar.js", "core.js", "fonts/dm-sans.ttf", "fonts/dm-serif.ttf", "icon-192.png", "icon-512.png", "icon.svg", "icons.js", "index.html", "journal.js", "manifest.webmanifest", "meditate.js", "music.js", "reader.js", "styles.css", "vendor/jszip.min.js"];
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    await cache.addAll(FILES.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload',credentials:'same-origin'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys())if(key.startsWith('stillroom-shell-')&&key!==CACHE)await caches.delete(key);
    await self.clients.claim();
  })());
});
async function mediaRange(hit,header){
  const m=/^bytes=(\d*)-(\d*)$/.exec(header);
  if(!m||(!m[1]&&!m[2]))return hit;
  const body=await hit.blob(),len=body.size;
  const start=m[1]?Number(m[1]):Math.max(0,len-Number(m[2]));
  const end=m[1]&&m[2]?Math.min(len-1,Number(m[2])):len-1;
  if(start>end||start>=len)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+len}});
  return new Response(body.slice(start,end+1),{status:206,headers:{'Accept-Ranges':'bytes','Content-Range':'bytes '+start+'-'+end+'/'+len,'Content-Length':String(end-start+1),'Content-Type':body.type||'audio/mp4'}});
}
self.addEventListener('fetch',event=>{
 const r=event.request;
 if(r.method!=='GET'||new URL(r.url).origin!==self.location.origin)return;
 event.respondWith((async()=>{
   const cache=await caches.open(CACHE);
   const hit=await cache.match(r.mode==='navigate'?new URL('index.html',self.registration.scope):r.url);
   if(hit)return r.headers.has('Range')?mediaRange(hit,r.headers.get('Range')):hit;
   return fetch(r);
 })());
});

'use strict';
importScripts('./pack.js?v=181','./stream.js');
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url), task=url.searchParams.get('transfer');
  if(event.request.method!=='GET'||url.origin!==self.location.origin||
     url.pathname!==new URL('./Installer-Plume.exe',self.location).pathname||!/^[a-f0-9-]{36}$/.test(task))return;
  event.respondWith((async()=>{
    // Navigation requests for attachment downloads may not have a clientId.
    const pages=await self.clients.matchAll({type:'window'});
    const tell=(status,received=0)=>pages.forEach(page=>page.postMessage({task,status,received,total:pack.bytes}));
    return new Response(installation(pack,tell),{headers:{
      'Content-Type':'application/octet-stream',
      'Content-Disposition':'attachment; filename="Installer-Plume.exe"',
      'Content-Length':String(pack.bytes),
      'Cache-Control':'no-store',
      'X-Content-Type-Options':'nosniff'
    }});
  })());
});
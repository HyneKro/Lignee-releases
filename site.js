'use strict';
const all = selector => document.querySelectorAll(selector);
const one = selector => document.querySelector(selector);
const card = one('#lignee');
const zip = one('#lignee .download');
const dialog = one('dialog');
const sizes = new Map([[card,16853681], [one('#plume'),3196894846]]);
const frTitle = document.title;

function updateSizes() {
  const language = document.documentElement.lang;
  for (const [app,bytes] of sizes) {
    if(bytes>1e9){
      app.querySelector('.size').textContent=(bytes/1e9).toLocaleString(language,{maximumFractionDigits:2})+(language==='fr'?' Go':' GB');
      continue;
    }
    const mb = (bytes / 1e6).toLocaleString(language, { maximumFractionDigits: bytes < 100e6 ? 1 : 0 });
    app.querySelector('.size').textContent = mb + (language === 'fr' ? ' Mo' : ' MB');
  }
}
function language(lang) {
  const en = lang === 'en';
  document.documentElement.lang = lang;
  document.title = en ? 'Lignée & Plume — Windows downloads' : frTitle;
  for (const button of all('.languages button')) button.setAttribute('aria-pressed', String(lang === button.lang));
  for (const element of all('[data-en]')) {
    element.dataset.fr ??= element.textContent;
    element.textContent = en ? element.dataset.en : element.dataset.fr;
  }
  for (const element of all('[data-label],[data-alt]')) {
    const attr = element.dataset.label ? 'aria-label' : 'alt';
    element.dataset.fr ??= element.getAttribute(attr);
    element.setAttribute(attr, en ? element.dataset.label || element.dataset.alt : element.dataset.fr);
  }
  updateSizes();
}
for (const button of all('.languages button')) button.onclick = () => {
  language(button.lang);
  const url = new URL(location.href);
  if (button.lang === 'en') url.searchParams.set('lang', 'en');
  else url.searchParams.delete('lang');
  try { history.replaceState(null, '', url); } catch { /* Local copy. */ }
};
language(new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'fr');

function openSection() {
  for (const section of all('details')) {
    if (location.hash === '#' + section.id) {
      section.open = true;
      section.scrollIntoView({block:'start'});
    }
  }
}
for (const link of all('.extra')) link.onclick = () => {
  if (location.hash === link.hash) openSection();
};
addEventListener('hashchange', openSection);
openSection();

if (dialog.showModal) {
  for (const link of all('.preview')) link.onclick = event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    one('#preview-title').textContent = link.closest('article').querySelector('h2').textContent;
    one('dialog img').src = link.href;
    one('dialog img').alt = link.querySelector('img').alt;
    dialog.showModal();
    one('dialog div').scrollTo(0, 0);
  };
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
}

// Plume updates require the original 1.7.0 executable. Only Lignée publishes
// complete replacement archives. Keep the known ZIP if any check fails.
async function latestLignee() {
  const base = new URL('.', zip.href);
  const options = {credentials:'omit', redirect:'error', signal:AbortSignal.timeout(7000)};
  const response = await fetch(new URL('latest.json',base),options);
  if (!response.ok) return;
  const text = await response.text();
  if (text.length > 8192) return;
  const {version,sha256,signature} = JSON.parse(text);
  if (typeof version !== 'string' || !/^(?:0|[1-9]\d{0,4})(?:\.(?:0|[1-9]\d{0,4})){2}$/.test(version) ||
      typeof sha256 !== 'string' || !/^[A-F0-9]{64}$/.test(sha256)) return;
  const floor = card.querySelector('.version').textContent.slice(1).split('.').map(Number);
  const change = version.split('.').map((v,i) => Number(v)-floor[i]).find(n => n !== 0);
  if (!(change > 0)) return;
  const key = await crypto.subtle.importKey('jwk', {
    kty:'RSA',e:'AQAB',n:'uOhaysBFSgMH0nda9lUZgjjHXMoPXahldGtsdofjclQbXTzzyGDH6ehSsmczYCEK-IR2bMYuVjRGcAV1w-ZRuKLgGZqKsgTsk_rZmVxiSRPaO-JDq_c6ell4rR2dK-8iQe6Obpk86e4xuT1l8a7jE-VmUqzlxB3kYNqtLQ6oYUiB2Cn7hzqBCf1G4ekFcD_2vtndMOhzfZfWZDxG0PQ72Y3Djlk8kis3-jXbhvzHMaSdXz_iIZUGH9mK17dIjlCwJLLKynq_SOi-TuATLhYhJ7g38SpcX7fZaDV5nOMBntl0oHhjGRkJqqgLADFT0HJR67dLavuViIjmI5DqVVgfrPAcgQkRXYkyuUJCGWhsKPcbH8-BHrzPyarQpDmzLAdmCkJdTiXMryN0_bG7TY9VFvs5_RFty_W8Y-9MaAgRqkx4xP3j8mQ_M4rZmTldvwNQwTlaMfqymYRHBI5cpp8ugkr5tnzLV4r9bmQrXRCEjON2y6OGNDX8mhEwBB9o3AOR'
  },{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
  const data = new TextEncoder().encode('Lignee.Windows.x64\n'+version+'\n'+sha256+'\n');
  const sig = Uint8Array.from(atob(signature), c => c.charCodeAt(0));
  if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,sig,data)) return;
  const url = new URL('Lignee-'+version+'-Windows-x64.zip',base);
  const check = await fetch(url,{...options,method:'HEAD'});
  const length = Number(check.headers.get('Content-Length'));
  if (!check.ok || !Number.isSafeInteger(length) || length < 1 || length > 104857600) return;
  zip.href = url.href;
  card.querySelector('.version').textContent = 'v'+version;
  sizes.set(card,length);
  updateSizes();
}
if (location.protocol === 'https:') latestLignee().catch(() => {});


const plumeButton = one('#plume .download');
const info = one('#download-info');
const progress = info.querySelector('progress');
const note = info.querySelector('span');
let task = '', timer;
function message(fr,en){
  note.dataset.fr=fr;
  note.dataset.en=en;
  note.textContent=document.documentElement.lang==='en'?en:fr;
  info.hidden=false;
}
function end(){
  clearTimeout(timer);
  plumeButton.disabled=false;
  progress.hidden=true;
  task='';
}
function failed(){
  end();
  message('Téléchargement interrompu. Vérifiez votre connexion, puis réessayez avec Edge ou Chrome.',
    'Download interrupted. Check your connection and try again in Edge or Chrome.');
}
function watch(){
  clearTimeout(timer);
  timer=setTimeout(failed,150000);
}
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message',e=>{
  if(!task||e.data?.task!==task)return;
  const {status,received,total}=e.data;
  if(status==='error')return failed();
  if(status==='cancel'){end();info.hidden=true;return;}
  if(status==='done'){
    end();
    message('À la fin du téléchargement, faites un clic droit sur le fichier ZIP et choisissez « Extraire tout… ». Ouvrez ensuite Plume.exe dans le dossier Plume.',
      'Once the download finishes, right-click the ZIP and choose “Extract All…”. Then open Plume.exe in the Plume folder.');
    return;
  }
  watch();
  progress.value=Math.floor(100*received/total);
  message('Téléchargement en cours · '+progress.value+' % — Gardez cette page ouverte.',
          'Downloading · '+progress.value+'% — Keep this page open.');
});
plumeButton.onclick=async()=>{
  if(task)return;
  progress.value=0;
  progress.hidden=false;
  plumeButton.disabled=true;
  message('Préparation de Plume avec son IA…','Preparing Plume with built-in AI…');
  try{
    task=crypto.randomUUID();
    const id=task;
    watch();
    const sw=navigator.serviceWorker;
    const worker=new URL('./download.js?v=200',location.href).href;
    await sw.register(worker,{updateViaCache:'none'});
    await sw.ready;
    // A previous visit may have left an older worker in control of the page.
    if(sw.controller?.scriptURL!==worker)await new Promise((resolve,reject)=>{
      function finish(error){
        clearTimeout(timeout);
        sw.removeEventListener('controllerchange',check);
        if(error)reject(error);
        else resolve();
      }
      function check(){if(sw.controller?.scriptURL===worker)finish();}
      const timeout=setTimeout(()=>finish(new Error('ZIP unavailable')),30000);
      sw.addEventListener('controllerchange',check);
      check();
    });
    if(task!==id)return;
    const frame=document.createElement('iframe');
    frame.hidden=true;
    frame.title='Plume.zip';
    frame.src='./Plume.zip?transfer='+id;
    document.body.append(frame);
  }catch{failed();}
};

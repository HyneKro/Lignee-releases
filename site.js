'use strict';
const all = selector => document.querySelectorAll(selector);
const one = selector => document.querySelector(selector);
const card = one('#lignee');
const zip = one('#lignee .download');
const dialog = one('dialog');
const sizes = new Map([[card,12738825], [one('#plume'),299075324]]);
const frTitle = document.title;

function updateSizes() {
  const language = document.documentElement.lang;
  for (const [app,bytes] of sizes) {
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

// Chrome and Edge can save the optional model directly under its required
// name. Verify each 16 MiB block before committing the completed file.
const blockHashes = [
  'ZV7MIwUySRSfwaE+VX7dk4gyRrFAnUDe4HeME24Bqxg=',
  'zbJ+0drByJBEAaFL/J88/f7qS5wTjapzhsOYdTzrOos=',
  'Zg+F7KnoErM5BxBmig81DFhYLYdkE1MPX4bRlhegKt8=',
  'EoqGaQCgEPQVCvhi0mwpthCPFeZcMxsIoN7t96Q1WHs=',
  'grVw761GKWRJ9AC3J1PlGm+YFhuAmRYC+Jom4uG8e8Y=',
  'FON+HSSlO4LPpVcfhI2kdakTe4TkM0iWlc8ijsxYCcc=',
  'QpdjI9g4soqeNDfP1+Kc3JrLA7QcJMxsVoTlyR7KFa0=',
  'aG2uYs+3cIOqwNCjXTOkVoLmRpqN0qS8dHB5r1qXIrY=',
  '3N/XX6x3cnjX9ZQb0/fW4KZupKuewRFo4XyGEMtwmQ0=',
  'fSXZtpoDsqod6qW55SHsbN50T6IigGrXa7U4gc4DezE=',
  '4epYkiDXgUCHLKxS8qcdU7SDpdzyYp7jO6y3yivIDiI=',
  'IB04CTO+BWIeWfxoA6kqqKlWmDyR97mMdIgNtqG3cDA=',
  'pq7FY4FWHj5Kt8VvGNrQjCsye3vhRA/uljSE2/TUkbA=',
  '4RIwZKUQhBYckXCo3Z0LYIEWLRVAMdrUMJHGzFxYRz0=',
  'DxbGYhqPGVWceEfQYgePeRnfQ73cqh9oGIJIYZPQfsc=',
  'FfI0V78gPhEp7AVMa4Ezq4MvgXEQiXZ+qtZY3zh7Imc=',
  'uFrG9ENUSqSkiqEcVKZ0BXjsVHFOcWRt4kFurd2syl0=',
  'RTYm0wK/GUO6J2vqZmXdOrjCGOgEA7XxBDhaWLGBSiw=',
  'maEdGiF3aQCfTGcLjr9lwi2rkQCR/DWY5wfMJkBdHnY=',
  'FfPBhqx2dEOY72UBpbppMTvtTCnMBG8jp09TI+sx9+s=',
  '5s9nIyuehTSgaQ2WESQxJF06LhZdcsbB0iJxo11i8sA=',
  'zPFFQcrECDLW3qNfayVOxBy10bFB8XJHCQd1IGCdFdw=',
  'i8dkonwsVh843BjuMNCnzFen7u2BlumBjHaXzRJO+Hc=',
  'DaBQiiGYfcYW84JsN6HnXVCuQReQKQKS+2eLnXsaat8=',
  'jL9fEjPJhk3UFgiFKhONsZCF7WWQXcpA5N8FUNaQ62k=',
  'HyK1fxFWHsx9nhae7MkFBbS2sCCh5fxNvRnVaucJF0A=',
  'nODy9NqaHb6lwungiMIUxePtsFXUjB8C5LzSUJbQAYg=',
  'tPS7zTKs0Fan7FXaZCPLBNED3/15jgiAcJzruQHBYHs=',
  '5HX5LMwkFYrriC6kcfU8Wxo+GR6FgvuzTyVhR6en+n8=',
  'j6hj139ayT64mEoecqUgZM5bSUCKzqjVDfH1Oas3Zr4=',
  'viKP02Xa5EyfKPYdCqKYEF9jgyX3khZP74AYzbj6NqE=',
  'tPrPIkwYGGBwv3oSfA9UmHPQS/X4VGqz/4nMyEDqrUU=',
  'qrHdtZCmFQJfNYzLahX6wp+F19ErE6ptoiwsIp2lH4c=',
  '4Dl6W+OVzzm36UEqZftGlW+CwnDMVtjx8okvwHdm1gk=',
  'CywVz1v4fnbFCbLVlQLTTWyOeSpgiX5SzU7feOW4k6M=',
  'sBAtdVRrWgoVLbi8VpWEJeXkc5cmGqh0814ct1wDwYU=',
  'oFXBZsMy0PHIvQLzJUE99gBv/7Tx8VDNbpUbVjy2JDo=',
  'g6himPQ0v4gy0Rg0r/bu9fIUVXP4WOlL0dK8LnWMdLM=',
  'FnqFR/s2b+cxF+uzep7YodAD7XzrH/dG6gK6tB+wBh8=',
  'r5Ch7mKNPzqi7nAtZUE8sdB0zx6UoispcS1JDz9Shj0=',
  'tauIaW9VQxlzC3C/jK7ZWynBMJ41x2vloN9Y6Xmkkhc=',
  'zJs6XkfWeuwjkZhdIs4dwY/Q9+/yozqdNQV7xIsIgfI=',
  'ACze1+T530mJZLudEvNmIJBvhXWkPA/MQlEJA7VdUN8=',
  'jEH599xqxFZoTSGP44AtVJLWEjFhKDniIgeDR3FmLP8=',
  'zb3DyI9gcTvkZs5g0e4zJyBzYGAVh0P9kVjfTXSyCuI=',
  'xBWDCKWO6bjwzNC4cUK5JtDKDJZg4rYAPPWQ/4Pqags=',
  '0gaQ5ZOJy6+GR+nMIvA8ScgOzBVL3JR6Ve2HB0upOOs=',
  'FsnwlAuICUjk5dSPz8w5AjOrtLYA7NHWI2CeqyvxWfY=',
  'd8GIbQ1QSHSr6deomByZF/QRVvygOnvisAuaObRBubo=',
  'gpc/nsSmauKli3AFaAgG7bYAK+qhzIwEC3K+UXWXNso=',
  'bU3Pu5YDcZc3xhIa6iHuNDka76uM2UBQCqohOHjhLF4=',
  '1w8WFoAhKFmYQmpg6kfTQJgkWuf/EKkd6JLH9iHMRZ0=',
  'IMPbKE4G6i3r2FSvhslEvpdcXNqKFcVYIeGEecexWsU=',
  'rrMBhzTALIS209l0Kv6cz2/Fc92nKQnEaGvfTOn7SOU=',
  'nhWrN/shgSV/no0sRdPsJrvdu2ouvsbhw5eBR64KGQs=',
  'PmNTsl6oQMASJvG5N5vRH0XGoBS3w+4mQ44L0aNdnVw=',
  '3YyXADS3Bn6p9MZU7rEpTmD71nndx4VbR3l+9LoN7Xg=',
  'g7DsFOtAeQH3eR+MLSZ4esJRf1ZxWlIGItOeJqDzmVw=',
  'a9tT5acetzYfPKdITboEUTPK+vg9tLRGLp59qcV+NxI=',
  'Yu/SlGaVd5mDmo4Kh+Y5llxPO4LuxGFxZC8H9PuWZaA=',
  'sDCLuS6KdlAtXMohsppbo6q1h6Pk3B5TOL99iIvFL14=',
  'MD7Qsitm3STWobSM2/DGZPtQkrsLei9wQrXvVmmNgOI=',
  'Dnl7kFWluqZ/LHFMKzRnSjwQkChGQt5ZCJPJSL67rJA=',
  'ATlObnloxDn4CW/7o7ji9aQ0mKTkiQJuY87WjJmNfrg=',
  'HXvN4cbcIpYBXl8y6HUVgnsjwy41jTrpLdBy3F4W35Q=',
  '4zpqKjK1DcngAJn83zqvrViYT/2jnkFkCsV0WEdCKBA=',
  'nAuIPo4+8JffAsXW+qsuMJ0mDYVse16HC2qK9NthAzE=',
  'MstlsWyWQ58XLa88MQqKCdso8iAdsiVts94FwkfX2fI=',
  'Eva7xAbNYa3e6rxuLAoyv35MKsRUd06cI98Sw9liiAQ=',
  'ZWxKvUm4Gg6fEd6dQCefisE8to/Ill47rq49qbjZRIQ=',
  'QrzouLBzB2DNpL9CSGbD1TsheM43uBpaNJ8d4W3Q26c=',
  'R0T6H9YsDsvuCesbPMzLVw6UJ9+bUj59MZB75dUoq1c=',
  'tDEw6VQ6Sz8glZd7anIzyVUW4eJQtZGAyaL63ZIYzaU=',
  'rUJtkO8+EjEw1XPTv4Ub/iW/Y+7CO/cuHyFOwdiiT1s=',
  'CV2wIbFNdXM2N/Pv6wM4lClFcjq67mkU5Oto8YCjGP4=',
  'tX/hiTFdxDW+o56DdR9486ReYePbQdhxDZXqpjt+OFg=',
  'MHl6x3Ua51SERE2xhvnM5pujKXjA6GBVFZryCPw0NGg=',
  'p9KyFphFlYqJF0jy43cuSsmRqDA5rbPZ48y2iB8s74Y=',
  'irTVzEXIkYqeNQCR4PoJ1LBwfdJWXa/zK1vKWkv7k6A=',
  'Pvq5+bBKcBBFu1IOsO9YFY5KqyWI4BDfvTzD9S6AJmc=',
  '26aGKSXvQ3TQSsatMyboQn1OmX9I0GLf1DvgQ16oJi4=',
  'pMvuwTnIXEgp5IyOQMK7v4mM44SAYcQ/zaJK3mn9CVQ=',
  'Z1CjVChX8+mIuUtbGSgTUYVOdFp91+VEcP3F+rJAV7E=',
  'U2P/2qSEWU3xRMbuip9eC5WK47ix2LdytrbaGa0RML8=',
  'AfVgHle39gGmO2apOu7P/OxEtbK/4RXBhWLpOINN3jo=',
  '6QODXTsD1U4D3kxeCDVT+muQf0MeB89miSh+k+945As=',
  'xbrdl4g0ej1Vsvpo6xw6xy0lE+9vAyZ1lrVnq0Wx/0A=',
  'jrf3KZjBs0zNZPx/Ph07aQvNto+EKjHHrKOV5u+n9Jc=',
  'NlBcNfcpBS0ENyqQnpn7cDywfATgoFyOtHdzAwks4gA=',
  'F7pUCmYyLac3dh2h7Rm5XrR0ODQ8TJuO9ZYRnAdAT2E=',
  '3Z4NeRmMa3UAHoG7rjK83cF/UFZPVWZt419o+1fyl/I=',
  'DhfUp6LCzLSTv0QOO+70kPpm6fb78s/PpEcKs7cc2YQ=',
  'Zr5jQ66u8BeRF3prThPPYIN/2IcbSkmmuVBzZLx6Gp8=',
  'OvLpidLie3mAduROh5ELN7wiNKlHDUmAWwpqCRTDn+I=',
  'iOmKIDcBvQOPhZXD/V+cFfpwKF5aEK44lkKOmnFwnbE=',
  'HUkLkQ+0iqKNw7LRbgaywRsYBX1xjKXjRczHbVHFPHA=',
  'pQfCmv9n7D0C0fhFJv3A/jWK6GtrsdUb00ynXdFLWWc=',
  'w5WDlz5DeIXgC3qoI0oVQk81u2b2OgBRWX7IuU8iI2A=',
  'Y/+FQwl8oA6rz0NZJLCXv0etOHOkeJxBNPvW9Crrits=',
  'yDfQ/PTHvoOO8Z7Z2nlnl4gbvSALwcagY5QdLavcbo0=',
  'MVhyiQywWytE2IK0l+aLwG1ZyvEMRO72KJ96sJycm4Q=',
  'zynsFoAvuJT1ESz0WJ7bR/EehQ6jE/DgvOD5c/D/F48=',
  'uP80CXyzV2n7NJ7C12h9o+LYl996EUwTFchNEYUZLL8=',
  '5DAaNEf+SRvlpFAvN2HZQgSAO17MSciCFbyB8d/MUPQ=',
  'GHlv3IXCEvX4uqw5MYFPDPj/+xR4X3CI7e+xISobDRY=',
  'awLJwniZzGIM47GSSTc1r4tr3v4EY5CTwC6oavKVaMU=',
  '/9pTIV8i4P2B2q/XHzanHgeKJE8cPzsxOQMYbuGx6Hk=',
  'wVPh8aZbMzugo+7JuyLx+M6l+DA8WajfmAkIvT2xI+4=',
  '3Gi2LMlF20xQaHvsQQeNk51+GE03GmF/YX97pAVs0HQ=',
  '8JlikWvdT5+jztQyyG9Rnlt32Sc4lou6bQTx48NpPBA=',
  '2Vy/oOImTDOQbmyQtHLXdo4BWYuZa35mT2xv5JTfN3A=',
  'h74hikt4guwEW18TqSB61+XUNtFAR/AuNDPUhxrAikQ=',
  '/rydIPJqblYFo2DLJPBjpn2mDNdDiX2gd3a+RbI0ke4=',
  '1NHb31dYlR1jRiV44Z3y5YCBw7FgU4a/2qXa9pykzOc=',
  'QkOBeS20UUsLBLVZyr6BTjvpo6IHFdcwVHKnXcdryNc=',
  'GJ4vlrxlVSkqCMrwKI8FKfHanuRZPpTiXsJFmBj8+EE=',
  'o/pNVxnAL/xEbsKie63K+nqkSo80ka6aU2EQGBmTxEg=',
  'i/NtvzymwfjVFjOR+X1x8CBc8I3QMOfVF35Gh/I9V2w=',
  'la8jJDLDKTdIr8PeKG2JXc95+y7bzjRsf0iKoOw2TsQ=',
  'rZx6itOYCBwXvVDYAhMvIrhDS25wIBibei2Mt67dTIA=',
  'mWnor8FEdVJ1u+AMP0VLX+tV881NRoITv6VOe7E9WoE=',
  'tje/xbydETMQcV5gBAfCVBc6pLWQ6bzQPVt07Gxdynk=',
  'TEw9ICRDeWEpSHUV5k8M5oTe8VRgZbv2agPkou2ffhw=',
  'cvDcHbPtW4MctYwTlPXe3nF4F9UECLcakhVGefgDvF4=',
  '0TnT2AVxezI7OrPyllihWRlzqy6G8yZnUMycaGWvF4w=',
  'BiaHMfmPC5dtSRQz1CLpQywzb47LQ24f5oK/mZq6uuA=',
  'drVDDLbFU1x0P53HiLXNwQffcrNa/2PIMxLv6xBLymU=',
  'dYSSCmH1wkvL6Tem4Sch6gv/NHU5uaj8sOAzn4oIwm8=',
  'BrF6Nw5rZpM35ZBu+bn1dN9enEMpfwMSojJz2A/ptG4=',
  'pqZecI7cTQjuaLFjowV/G2Ujc3N0J7/5dhvTKVgftMs=',
  'HtwSU0Nkcy1OdESlbTZPOljt4ZPRkoqj+0oSQMnN9Lg=',
  'Hkd7ZXGt8aNU/v8yvP+8IjxoKXWHitzVPp+FjhFMjh4=',
  'fcxpifdnZIJ8xCJIc1wMdbfahT9xb3RTsJVrYktLBGk=',
  'zoeuia9IBzTQilb3ZXthecWrS7S7WMmAxPyD88iq8Ts=',
  '3PS9cnHjyWqcBNsAO8/71oUO9bfBL2MO9aKdMSNJ1k0=',
  'CbnafBfqfJxnMJMpWsVIzTPYC9Hheh1VsZtYxM6lsSI=',
  'Z48T7S8P87U5XW4NOWCc9/qaDLDCme9KADNbZbo5x/A=',
  'VCVDXyedNqo9vEg4Z4tG0jDEzPuPVwmtPGX5m4TwD3A=',
  'Z2RdPq2ffFQkCFjv+NzU/D62FT9tp9i1GgWTk6KAlqw=',
  'PlVkiZDUpL9tmWfKO3TFTvk8mAdrOoCYL1OV5VS8rOE=',
  'XdXnJvreUG7jBzZIHrilx5RHMwFJWa1394do50U/rYo=',
  'H//4qo6HSJquo67qqLHU4GD0s6nVbse2BWmwryQU/00=',
  '/4BwRCdCm2LTsJAe5TW168Hr2RLTFPQj6FXVegZk6Vw=',
  'HPBrPeYaMx7+UTzxrkzGaTzSYeB5+829Ew6RL905plU=',
  'XeeoD+0O721nBrejc2e7N3YQ3Jp5yR7+jMKgbbz7BCk=',
  't2W/jNscjhX7z1mZd/slXNlqtNxvEzpGr7Z12dwy1NE=',
  'xwMKD8gbtOYwt35JWnZTVGM4YeViZD1ntRIqreKomOA=',
  'Z7uBgILGq3GaryrXgb/pvuXbBVXjnaxzf+fGQ1Ubnjs=',
  'MrOOPeUiP8vWPMVPwMrMrRs/fjb4LAOsZzjoQ/3j6ao=',
  'EryGeKLEIK42pCRSM2XHTPLnSCSFJP9BIc8fE9DOFkY=',
  'YtAYYKRN0Prp9zi+gjUvCkVqbzH+nAceykY8Lwg4ZD8=',
  'nzH1fhbu6so4IavCWXWfaAqdgtL/Jstjzj5e9/jZbzc=',
  '+4tJtZT6rscqXqCXcfNoD+X+Dz4Vxb3gMIDp42mUvjo=',
  'rb3lzaizV7aj4Mk5RQrd7Zbd2ailU3jYXe8M31fgAX4=',
  '+WrFvVMPWanD61ZLxP8tRACukS2T4nBAfDEXfb4mdiw=',
  'kyfkFhAWz7u7VQbg8xwvi77pytKO0lTkUTKx4LVYwvI=',
  'nxYAnhq2xMrpMc7rb698bz23nBvFYnex1bQpILyjYa4=',
  'MhKwIsXXyIBfx5YOWAR6IZYARC2V+xzLQ7WtP5MyIfw=',
  'zNKNCBm+BZi0bzeCS1FpQhYdMLBf1ShXxix0UBUBSMw=',
  'aMzKXTmZxzx9dnykucBSNlbc6y+QqOprFkRP96D6hao=',
  'yEK9TlcMaoqX34QcYKvVN1mOVktdNw9wcexuru3LZ5k=',
  'dBbefF+HIumEPBrxgLhfXgDK/z+YpISZebF8hwmvNng=',
  'ng8lTxwP9KHR+tEO9yrvzzK2hBOyWLh0oEWOclZUsB8=',
  'XbL+XpWw9uf4NG9iR/D4BupxIiCkOlUN4roijr/px+E='
];
async function saveModel() {
  const button = one('.save-model');
  const transfer = one('.transfer');
  const progress = one('.transfer progress');
  const status = one('.save [role=status]');
  const controller = new AbortController();
  const cancel = one('.transfer button');
  let file, stream, timer;
  const message = (fr,en) => {
    status.dataset.fr = fr;
    status.dataset.en = en;
    status.textContent = document.documentElement.lang === 'en' ? en : fr;
  };
  message('','');
  button.disabled = true;
  try {
    file = await window.showSaveFilePicker({
      suggestedName:'plume.gguf', types:[{description:'Plume',accept:{'application/octet-stream':['.gguf']}}]
    });
    if (file.name.toLowerCase() !== 'plume.gguf') {
      message('Gardez le nom plume.gguf pour que Plume trouve le fichier.', 'Keep the name plume.gguf so Plume can find the file.');
      return;
    }
    cancel.onclick = () => controller.abort();
    transfer.hidden = false;
    progress.value = 0;
    one('.transfer output').value = '0 %';
    stream = await file.createWritable();
    const resetTimer = () => {
      clearTimeout(timer);
      timer = setTimeout(() => controller.abort(new Error('Timeout')),90000);
    };
    resetTimer();
    const response = await fetch(one('.model').href, {credentials:'omit',signal:controller.signal});
    if (response.status !== 200 || !response.body) throw new Error('Model unavailable');
    const reader = response.body.getReader();
    const block = new Uint8Array(16*1024*1024);
    let used = 0, index = 0;
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      resetTimer();
      let offset = 0;
      while (offset < value.length) {
        const count = Math.min(value.length-offset,block.length-used);
        block.set(value.subarray(offset,offset+count),used);
        offset += count;
        used += count;
        if (progress.value+used > progress.max) throw new Error('Invalid size');
        if (used === block.length || progress.value+used === progress.max) {
          const chunk = block.subarray(0,used);
          const hash = new Uint8Array(await crypto.subtle.digest('SHA-256',chunk));
          if (btoa(String.fromCharCode(...hash)) !== blockHashes[index++]) throw new Error('Invalid model');
          await stream.write(chunk);
          progress.value += used;
          one('.transfer output').value = Math.floor(progress.position*100)+' %';
          used = 0;
        }
      }
    }
    if (progress.value !== progress.max || used || index !== blockHashes.length) throw new Error('Incomplete file');
    clearTimeout(timer);
    controller.signal.throwIfAborted();
    cancel.disabled = true;
    await stream.close();
    message('Modèle enregistré et vérifié. Rouvrez Plume pour l’utiliser.', 'Model saved and verified. Reopen Plume to use it.');
  } catch (error) {
    controller.abort();
    if (stream) await stream.abort().catch(() => {});
    if (error.name === 'AbortError') message('Téléchargement annulé.', 'Download cancelled.');
    else message('Le fichier n’a pas pu être enregistré et vérifié. Réessayez ou utilisez le lien direct.', 'Could not save and verify the file. Try again or use the direct link.');
  } finally {
    clearTimeout(timer);
    transfer.hidden = true;
    button.disabled = false;
    cancel.disabled = false;
    cancel.onclick = null;
  }
}
if (window.showSaveFilePicker && window.crypto?.subtle && location.protocol === 'https:') {
  one('.save').hidden = false;
  one('.save-model').onclick = saveModel;
}

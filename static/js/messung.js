// Shared across Hugo and standalone pages. Only the public pixel ID belongs here.
(() => {
  'use strict';
  if (window.bsMeasurement || location.origin !== 'https://benedictschweiger.com' || self !== top) return;
  const copy = {
    "de": {
      "title": "Freiwillige Werbemessung mit Meta",
      "body": "Meta-Cookies für Seitenaufrufe und Anmeldungen · Mögliche Zuordnung zu deinem Meta-Profil und Nutzung für Werbung · Jederzeit widerrufbar ·",
      "yes": "Erlauben", "no": "Ablehnen", "settings": "Cookie-Einstellungen", "privacy": "Datenschutz",
      "remove": "Widerrufen"
    },
    "en": {
      "title": "May I measure which ads work?",
      "body": "With your permission, Meta uses cookies and receives data about page visits, quiz completions, signups and checkout clicks. Meta may link this data to your profile and use it for ads. You can change your choice at any time.",
      "yes": "Allow", "no": "Decline", "settings": "Cookie settings", "privacy": "Privacy policy",
      "remove": "Withdraw consent",
      "analytics": "Also allow Google Analytics cookies to measure visits to the blog and English signup pages."
    }
  };
  const t = copy[document.documentElement.lang === 'en' ? 'en' : 'de'];
  const pixel = '1031340199571007';
  const key = 'bs.measure.v1';
  const path = location.pathname.replace(/index\.html$/, '').replace(/\/$/, '') || '/';
  const settingsOnly = path === '/datenschutz';
  const hasAnalytics = /^\/blog(?:\/|$)/.test(path) || ['/newsletter','/resources','/thanks','/autonomy-score'].includes(path);
  const age = 180 * 86400000;
  const offers = {'/':'workshop', '/workshop':'workshop', '/junto27':'junto27', '/training':'free-training', '/recording':'margin-os-recording'};
  const signups = {'/':'workshop-v1', '/workshop':'workshop-v1', '/junto27':'workshop-v1', '/autonomy-score':'diagnostic', '/newsletter':'newsletter', '/workbook-signup':'workbook', '/methodology-preview':'waitlist'};
  const lane = path.match(/^\/workshop\/(eigenverantwortung|team-performance|freiheit)$/)?.[1];
  if (lane) {
    offers[path]='workshop-'+lane;
    signups[path]='workshop-v1';
  }
  const sent = new Set();
  let running = false, gaRunning = false, memory;
  function read() {
    let value;
    try { value = memory || JSON.parse(localStorage.getItem(key)); } catch { value = memory; }
    return value && typeof value.meta === 'boolean' && value.at <= Date.now() && Date.now()-value.at < age ? value : null;
  }
  // Avoid sending arbitrary query strings, fragments and form data to the pixel.
  function safePage() {
    return !document.prerendering && !/@|%40/i.test(location.href + document.referrer) &&
      !/[^#a-zA-Z0-9_-]/.test(location.hash) &&
      [...new URLSearchParams(location.search)].every(([name,v]) =>
        /^(utm_(source|medium|campaign|content|term|id)|ad_id|fbclid|gclid|gad_source|igshid|ref)$/.test(name) &&
        /^[a-zA-Z0-9 ._~-]{0,512}$/.test(v));
  }
  function event(name, label, custom=false) {
    if (!running || !read()?.meta || !safePage() || sent.has(name)) return;
    try {
      const data = label ? {content_name:label} : {};
      window.fbq(custom ? 'trackSingleCustom' : 'trackSingle', pixel, name, data, {eventID:crypto.randomUUID()});
      sent.add(name);
    } catch { /* Measurement must never prevent navigation or form submission. */ }
  }
  function load(src) {
    const s = document.createElement('script');
    s.async = true;
    s.referrerPolicy = 'no-referrer';
    s.src = src;
    document.head.append(s);
  }
  const attribution = key+'.source';
  function source() {
    if (!read()?.meta || navigator.globalPrivacyControl || !safePage()) return null;
    const fields = ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','utm_id','ad_id'];
    const params = new URLSearchParams(location.search);
    const current = Object.fromEntries(fields.filter(k=>params.has(k) && /^[a-zA-Z0-9._-]{1,100}$/.test(params.get(k))).map(k=>[k,params.get(k)]));
    // The page identifies the landing experience independently of the creative.
    // Do not reuse a previous lane's ad tags when the visitor opens a bare link.
    if (lane) return {...current, lane};
    try {
      if (Object.keys(current).length) sessionStorage.setItem(attribution, JSON.stringify(current));
      else return JSON.parse(sessionStorage.getItem(attribution)) || {};
    } catch {}
    return current;
  }
  function start() {
    if (settingsOnly || !safePage()) return;
    const choice = read();
    if (hasAnalytics && choice?.analytics === true && !gaRunning) {
      gaRunning = true;
      window['ga-disable-G-BE73N9F42M'] = false;
      window.dataLayer = window.dataLayer || [];
      window.gtag = function(){ window.dataLayer.push(arguments); };
      window.gtag('js',new Date());
      window.gtag('config','G-BE73N9F42M');
      load('https://www.googletagmanager.com/gtag/js?id=G-BE73N9F42M');
    }
    if (running || !choice?.meta) return;
    source();
    if (!window.fbq) {
      const q = function(){ q.callMethod ? q.callMethod.apply(q,arguments) : q.queue.push(arguments); };
      window.fbq = window._fbq = q;
      q.push = q; q.loaded = true; q.version = '2.0'; q.queue = [];
      q('set','autoConfig',false,pixel);
      q('init',pixel);
      load('https://connect.facebook.net/en_US/fbevents.js');
    }
    running = true;
    window.fbq('consent','grant');
    event('PageView');
    if (offers[path]) event('ViewContent',offers[path]);
  }
  function stop() {
    try { sessionStorage.removeItem(attribution); } catch {}
    if (running) {
      running = false;
      try { window.fbq('consent','revoke'); } catch {}
    }
    for (const name of ['_fbp','_fbc']) {
      for (const domain of ['', '; Domain=benedictschweiger.com']) {
        document.cookie = name+'=; Max-Age=0; Path=/; Secure; SameSite=Lax'+domain;
      }
    }
  }
  window.bsMeasurement = {
    source,
    quiz() { if (path === '/selbsttest') event('SelfTestCompleted',null,true); },
    signup() {
      if (!signups[path] || !read()?.meta || !running || !safePage()) return;
      const marker = key+'.lead.'+signups[path];
      try { if (sessionStorage.getItem(marker)) return; } catch {}
      event('Lead',signups[path]);
      if (sent.has('Lead')) { try { sessionStorage.setItem(marker,'1'); } catch {} }
    },
    checkout() { if (path === '/training' || path === '/recording') event('InitiateCheckout','margin-os-recording'); }
  };
  const host = document.createElement('div');
  const ui = host.attachShadow({mode:'open'});
  const css = document.createElement('style');
  css.textContent = `
  :host{all:initial}*{box-sizing:border-box;font:14px/1.4 system-ui,sans-serif}
  section,button.settings{position:fixed;z-index:2147483646;bottom:max(12px,env(safe-area-inset-bottom));left:12px;background:#fffdf5;color:#02201c;border:1px solid #c8c7c0;box-shadow:0 4px 24px #0002;border-radius:14px}
  section{padding:18px;width:min(424px,calc(100vw - 24px));max-height:calc(100dvh - 30px);overflow:auto;text-align:left}
  h2{margin:0;font-family:"Avenir Next",Avenir,sans-serif;font-weight:700;font-size:17px}p{margin:8px 0 12px}a{color:inherit;text-decoration:underline}
  button{background:transparent;color:inherit;padding:9px 10px;border:1px solid #07594e;cursor:pointer;border-radius:9px;flex:1;min-height:44px;font-weight:550}
  button:hover,button:focus-visible{background:#ffda49}div{display:flex;gap:10px}label{display:block;margin:0 0 10px}
  button.settings{font:12px system-ui;min-height:34px;padding:6px 10px} [hidden]{display:none!important}`;
  // On the opt-in page keep the form and the optional cookie choice independent.
  const placement = document.getElementById('measurement-choice');
  if (placement) css.textContent += `
    section {position:static;width:100%;box-shadow:none;border:1px solid #fff4;border-radius:6px;background:#02201c;color:#fffdf5;max-height:none;padding:14px 18px}
    button {border-color:#fff9} button:hover,button:focus-visible{color:#02201c}
    @media(min-width:860px){
      section{display:grid;grid-template-columns:1fr 270px;column-gap:28px;align-items:center}
      p{margin:4px 0 0}div{grid-area:1/2/3/3}
    }`;
  const section = document.createElement('section');
  section.setAttribute('role','dialog');
  section.setAttribute('aria-labelledby','question');
  section.innerHTML = '<h2 id="question"></h2><p></p><div><button id="no"></button><button id="yes"></button></div>';
  section.querySelector('h2').textContent = t.title;
  const link = document.createElement('a');
  link.textContent=t.privacy; link.href='/datenschutz/#messung';
  section.querySelector('p').append(t.body+' ',link);
  const ga = document.createElement('input');
  ga.type='checkbox';
  if (hasAnalytics) {
    const label = document.createElement('label');
    label.append(ga,' '+t.analytics);
    section.querySelector('div').before(label);
  }
  const settings = document.createElement('button');
  settings.className = 'settings'; settings.textContent = t.settings;
  const no = section.querySelector('#no'), yes = section.querySelector('#yes');
  yes.textContent=t.yes;
  const menu = document.querySelector('nav#links, footer#links');
  if (menu) {
    const entry = document.createElement('a');
    entry.className='navitem'; entry.href='/datenschutz/#messung'; entry.textContent=t.settings;
    entry.onclick=e=>{e.preventDefault(); show(true); no.focus();};
    menu.append(entry);
  }
  function show(open) {
    const choice=read();
    section.hidden=!open;
    settings.hidden=open || !!menu || settingsOnly;
    no.textContent=choice?.meta ? t.remove : t.no;
    ga.checked=choice?.analytics===true;
  }
  function sync() {
    const choice=read();
    if (!choice?.meta && running) stop();
    if (gaRunning) window['ga-disable-G-BE73N9F42M']=!choice?.analytics;
    show(!choice && !settingsOnly);
    start();
  }
  function choose(meta) {
    const choice={meta, analytics:meta && (hasAnalytics ? ga.checked : !!read()?.analytics), at:Date.now()};
    try { localStorage.setItem(key,JSON.stringify(choice)); memory=null; } catch { memory=choice; }
    if (!choice.analytics) {
      for (const name of ['_ga','_ga_BE73N9F42M']) {
        document.cookie = name+'=; Max-Age=0; Path=/; Secure';
        document.cookie = name+'=; Max-Age=0; Path=/; Secure; Domain=benedictschweiger.com';
      }
    }
    if (!meta) {
      stop();
      try { localStorage.removeItem('mm-consent'); } catch {}
    }
    sync();
    show(false);
  }
  no.onclick=()=>choose(false);
  yes.onclick=()=>choose(true);
  settings.onclick=()=>{show(true);no.focus();};
  const privacyButton=document.getElementById('messung-aendern');
  if (privacyButton) privacyButton.onclick=settings.onclick;
  section.onkeydown=e=>{if(e.key==='Escape')show(false);};
  ui.append(css,settings,section);
  (placement || document.body).append(host);
  window.addEventListener('storage',e=>{if(e.key===key || e.key===null) { memory=null; sync(); }});
  window.addEventListener('pageshow',e=>{if(e.persisted) sync();});
  document.addEventListener('prerenderingchange',sync);
  sync();
})();

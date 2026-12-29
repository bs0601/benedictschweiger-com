(() => {
  'use strict';
  const form = document.getElementById('j27-form');
  const error = document.getElementById('j27-error');
  const success = document.getElementById('j27-success');
  const button = form.querySelector('button');
  // The selected exercise stays local and is independent of the optional profile.
  const q=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
  const choices=all('.case'), lessons=all('.lesson');
  choices.forEach((item,i)=>item.onclick=()=>{
    choices.forEach((b,j)=>b.setAttribute('aria-expanded',String(i===j)));
    lessons.forEach((a,j)=>a.hidden=i!==j);
    q('.starter').hidden=true;
    q('.again').hidden=false;
    lessons[i].focus({preventScroll:true});
    q('.answer').scrollIntoView({block:'nearest'});
  });
  q('.again').onclick=()=>{
    const last=q('.case[aria-expanded="true"]');
    last.setAttribute('aria-expanded','false');
    lessons.forEach(a=>a.hidden=true);
    q('.starter').hidden=false;
    q('.again').hidden=true;
    last.focus({preventScroll:true});
    q('#check').scrollIntoView();
  };
  const profile=q('#profile');
  const rows=all('#profile .step');
  let fields={};
  function updateProfile(){
    const selected={};
    for (const row of rows){
      const option=row.querySelector('[aria-pressed=true]');
      if(option) selected[row.dataset.field]=option.value;
    }
    const complete=selected.leadership==='no' || Object.keys(selected).length===rows.length;
    fields=complete ? selected : {};
    q('#with-quiz').hidden=!complete;
    q('#partial').hidden=complete || !Object.keys(selected).length;
    form.elements.consent.checked=false;
  }
  rows.forEach(s=>{
    s.hidden=false;
    const opts=[...s.querySelectorAll('button')];
    opts.forEach(b=>{
      b.setAttribute('aria-pressed','false');
      b.onclick=()=>{
        const selected=b.getAttribute('aria-pressed')==='true';
        opts.forEach(o=>o.setAttribute('aria-pressed',String(o===b&&!selected)));
        if(s.dataset.field==='leadership'){
          rows.slice(1).forEach(row=>{
            row.hidden=b.value==='no'&&!selected;
            if(row.hidden)row.querySelectorAll('button').forEach(btn=>btn.setAttribute('aria-pressed','false'));
          });
        }
        updateProfile();
      };
    });
  });
  profile.hidden=false;
  form.addEventListener('submit',async e => {
    e.preventDefault();
    if (button.disabled || form.hidden) return;
    button.disabled = true;
    profile.inert = true;
    error.hidden = true;
    try {
      const data = Object.fromEntries(new FormData(form));
      Object.assign(data, fields);
      const source = window.bsMeasurement?.source?.();
      const response = await fetch('/.netlify/functions/junto-interest',{
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({...data, measurement:!!source, source}),
        credentials:'omit', redirect:'error', signal:AbortSignal.timeout(18000)
      });
      if (!response.ok) throw Error();
      const result = await response.json();
      if (result.ok!==true) throw Error();
      form.reset();
      profile.hidden = true;
      fields = {};
      form.hidden = true;
      success.hidden = false;
      success.focus();
      if (result.created === true) window.bsMeasurement?.signup();
    } catch {
      error.hidden = false;
      button.disabled = false;
      profile.inert = false;
    }
  });
  form.hidden = false;
})();

(() => {
  'use strict';
  const form = document.getElementById('j27-form');
  const error = document.getElementById('j27-error');
  const success = document.getElementById('j27-success');
  const button = form.querySelector('button');
  form.addEventListener('submit',async e => {
    e.preventDefault();
    if (button.disabled || form.hidden) return;
    button.disabled = true;
    error.hidden = true;
    try {
      const data = Object.fromEntries(new FormData(form));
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
      form.hidden = true;
      success.hidden = false;
      success.focus();
      if (result.created === true) window.bsMeasurement?.signup();
    } catch {
      error.hidden = false;
      button.disabled = false;
    }
  });
  form.hidden = false;
})();

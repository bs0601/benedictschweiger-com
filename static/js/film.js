(() => {
  const film = document.querySelector('.film');
  const toggle = document.querySelector('.film-toggle');
  if (!film.canPlayType('video/mp4; codecs="avc1.64001F"')) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let enabled = !reduced.matches && !navigator.connection?.saveData;
  let visible = true;
  film.muted = true;

  function showState(playing) {
    toggle.classList.toggle('playing', playing);
    toggle.setAttribute('aria-label', playing ? 'Hintergrundvideo pausieren' : 'Hintergrundvideo abspielen');
  }

  function update() {
    if (!enabled || document.hidden || !visible) {
      film.pause();
      return;
    }
    if (!film.src) film.src = film.dataset.src;
    film.play().catch(error => {
      if (error.name === 'NotAllowedError') {
        enabled = false;
        showState(false);
      }
    });
  }

  film.addEventListener('playing', () => {
    film.classList.add('ready');
    showState(true);
  });
  film.addEventListener('pause', () => showState(false));
  film.addEventListener('error', () => {
    enabled = false;
    toggle.hidden = true;
    film.classList.remove('ready');
  });
  toggle.addEventListener('click', () => {
    enabled = film.paused;
    update();
  });
  reduced.addEventListener('change', () => {
    if (reduced.matches) {
      enabled = false;
      update();
    }
  });
  document.addEventListener('visibilitychange', update);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    }).observe(film);
  }
  toggle.hidden = false;
  update();
})();

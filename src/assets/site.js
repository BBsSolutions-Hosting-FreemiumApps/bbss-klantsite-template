// Progressieve verbeteringen. De site werkt volledig zonder dit script:
// galerijlinks openen de foto, videolinks openen YouTube/Vimeo en het
// formulier post gewoon naar /api/lead.
(() => {
  'use strict';

  // ---------- Lightbox voor de fotogalerij ----------
  const groups = document.querySelectorAll('[data-lightbox-group]');
  if (groups.length && typeof HTMLDialogElement === 'function') {
    const dialog = document.createElement('dialog');
    dialog.className = 'lightbox';
    dialog.setAttribute('aria-label', 'Fotoweergave');
    dialog.innerHTML = '<figure class="lightbox__figure"><img class="lightbox__image" alt=""><figcaption class="lightbox__caption"></figcaption></figure>' +
      '<button class="lightbox__button lightbox__button--prev" type="button" aria-label="Vorige foto">&#8249;</button>' +
      '<button class="lightbox__button lightbox__button--next" type="button" aria-label="Volgende foto">&#8250;</button>' +
      '<button class="lightbox__button lightbox__button--close" type="button" aria-label="Sluiten">&#215;</button>';
    document.body.append(dialog);
    const image = dialog.querySelector('.lightbox__image');
    const caption = dialog.querySelector('.lightbox__caption');
    let links = [];
    let index = 0;
    let opener = null;

    const show = (i) => {
      index = (i + links.length) % links.length;
      const link = links[index];
      const thumb = link.querySelector('img');
      image.src = link.href;
      image.alt = thumb ? thumb.alt : '';
      caption.textContent = link.dataset.caption || '';
      caption.hidden = !caption.textContent;
    };
    groups.forEach((group) => {
      group.addEventListener('click', (event) => {
        const link = event.target.closest('[data-lightbox]');
        if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault();
        links = [...group.querySelectorAll('[data-lightbox]')];
        opener = link;
        show(links.indexOf(link));
        dialog.showModal();
      });
    });
    dialog.querySelector('.lightbox__button--prev').addEventListener('click', () => show(index - 1));
    dialog.querySelector('.lightbox__button--next').addEventListener('click', () => show(index + 1));
    dialog.querySelector('.lightbox__button--close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') show(index - 1);
      if (event.key === 'ArrowRight') show(index + 1);
    });
    let touchX = null;
    dialog.addEventListener('touchstart', (event) => { touchX = event.touches[0].clientX; }, { passive: true });
    dialog.addEventListener('touchend', (event) => {
      if (touchX === null) return;
      const dx = event.changedTouches[0].clientX - touchX;
      if (Math.abs(dx) > 50) show(index + (dx < 0 ? 1 : -1));
      touchX = null;
    });
    dialog.addEventListener('close', () => { image.removeAttribute('src'); if (opener) opener.focus(); });
  }

  // ---------- Video's: pas na een klik laden (privacy en snelheid) ----------
  document.addEventListener('click', (event) => {
    const link = event.target.closest('[data-video-embed]');
    if (!link || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    const iframe = document.createElement('iframe');
    iframe.src = link.dataset.videoEmbed;
    iframe.title = link.dataset.videoTitle || 'Video';
    iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    iframe.allowFullscreen = true;
    const frame = document.createElement('div');
    frame.className = 'video__frame';
    frame.append(iframe);
    link.replaceWith(frame);
    iframe.focus();
  });

  // ---------- Mobiel menu sluiten na het kiezen van een anker ----------
  document.querySelectorAll('.mobile-nav').forEach((menu) => {
    menu.addEventListener('click', (event) => { if (event.target.closest('a')) menu.open = false; });
  });

  // ---------- Leadformulier ----------
  const params = new URLSearchParams(location.search);
  const utmKeys = ['utm_source', 'utm_medium', 'utm_campaign'];
  try {
    utmKeys.forEach((key) => { if (params.get(key)) sessionStorage.setItem(key, params.get(key).slice(0, 120)); });
  } catch { /* opslag geblokkeerd: dan alleen de huidige URL gebruiken */ }

  const messages = {
    name: 'Vul je naam in.',
    email: 'Vul een geldig e-mailadres in, bijvoorbeeld naam@bedrijf.nl.',
    phone: 'Vul een geldig telefoonnummer in.',
    message: 'Vertel kort waar we je mee kunnen helpen (minimaal 10 tekens).',
  };

  document.querySelectorAll('[data-lead-form]').forEach((form) => {
    form.noValidate = true;
    form.elements.ts.value = String(Date.now());
    utmKeys.forEach((key) => {
      let value = params.get(key);
      try { value = value || sessionStorage.getItem(key); } catch { /* negeren */ }
      if (value && form.elements[key]) form.elements[key].value = value.slice(0, 120);
    });
    const status = form.querySelector('.form__status');
    const button = form.querySelector('[type="submit"]');

    const setError = (input, text) => {
      const error = form.querySelector(`#${input.id}-error`);
      input.setAttribute('aria-invalid', text ? 'true' : 'false');
      if (error) error.textContent = text || '';
    };
    const check = (input) => {
      const ok = input.checkValidity();
      setError(input, ok ? '' : (messages[input.name] || input.validationMessage));
      return ok;
    };
    form.querySelectorAll('.form__input').forEach((input) => {
      input.addEventListener('blur', () => { if (input.value) check(input); });
      input.addEventListener('input', () => { if (input.getAttribute('aria-invalid') === 'true') check(input); });
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (button.getAttribute('aria-disabled') === 'true') return;
      const inputs = [...form.querySelectorAll('.form__input')];
      const invalid = inputs.filter((input) => !check(input));
      if (invalid.length) { invalid[0].focus(); return; }
      status.className = 'form__status';
      status.textContent = 'Bezig met versturen…';
      button.setAttribute('aria-disabled', 'true');
      try {
        const response = await fetch(form.action, {
          method: 'POST',
          headers: { Accept: 'application/json' },
          body: new URLSearchParams(new FormData(form)),
        });
        const data = await response.json().catch(() => ({}));
        if (response.ok && data.ok) {
          location.assign(data.redirect || '/bedankt/');
          return;
        }
        Object.entries(data.errors || {}).forEach(([name, text]) => {
          if (form.elements[name]) setError(form.elements[name], text);
        });
        throw new Error('not accepted');
      } catch {
        status.className = 'form__status form__status--error';
        status.textContent = form.dataset.errorText || 'Versturen is niet gelukt. Probeer het opnieuw of neem telefonisch of per e-mail contact op.';
        button.removeAttribute('aria-disabled');
      }
    });
  });
})();

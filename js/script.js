(() => {
  const config = { phone: '', email: '' };
  const fullCallback = () => document.querySelector('#full-callback') ? '#full-callback' : 'contact.html#full-callback';

  // Keep every callback CTA pointed at the detailed form, never the removed quick form.
  document.querySelectorAll('a[href="#quick-callback"], a[href="index.html#quick-callback"], a[href="#full-callback"]').forEach((link) => {
    link.setAttribute('href', fullCallback());
  });

  const menuButton = document.querySelector('.menu-toggle');
  const navigation = document.querySelector('.primary-navigation');
  if (menuButton && navigation) {
    menuButton.addEventListener('click', () => {
      const expanded = menuButton.getAttribute('aria-expanded') === 'true';
      menuButton.setAttribute('aria-expanded', String(!expanded));
      navigation.classList.toggle('is-open', !expanded);
    });
    navigation.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
      menuButton.setAttribute('aria-expanded', 'false');
      navigation.classList.remove('is-open');
    }));
  }

  const setPhone = (phone) => {
    if (!phone) return;
    document.querySelectorAll('[data-support-phone]').forEach((link) => {
      link.href = `tel:${phone.replace(/[^+\d]/g, '')}`;
      link.textContent = `Call ${phone}`;
      link.hidden = false;
    });
  };
  const setEmail = (email) => {
    if (!email) return;
    document.querySelectorAll('[data-support-email]').forEach((link) => {
      link.href = `mailto:${email}`;
      link.textContent = email;
      link.hidden = false;
    });
  };
  fetch('/api/site-config').then((response) => response.ok ? response.json() : {}).then((settings) => {
    config.phone = window.GEEKFIX_PHONE || settings.phone || '';
    config.email = settings.email || '';
    setPhone(config.phone);
    setEmail(config.email);
  }).catch(() => {});

  const year = document.getElementById('current-year');
  if (year) year.textContent = String(new Date().getFullYear());

  document.querySelectorAll('.callback-form').forEach((form) => {
    // Lightweight timing signal for server-side spam screening; not authentication.
    form.dataset.formStartedAt = String(Date.now());
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const status = form.querySelector('.form-status');
      const submit = form.querySelector('[type="submit"]');
      if (status) status.textContent = 'Sending your request…';
      if (submit) submit.disabled = true;
      const data = new FormData(form);
      const record = Object.fromEntries(data.entries());
      record.preferredCallbackTime = record.preferred_callback_time || '';
      record.privacyConsent = data.get('privacy_consent') === 'on';
      record.formSource = form.dataset.formSource || 'Website';
      record.formStartedAt = form.dataset.formStartedAt || '';
      try {
        // A hidden honeypot catches basic automated spam. It is not a secret.
        let honeypot = form.querySelector('input[name="website"]');
        if (!honeypot) {
          honeypot = document.createElement('input');
          honeypot.type = 'text';
          honeypot.name = 'website';
          honeypot.autocomplete = 'off';
          honeypot.tabIndex = -1;
          honeypot.setAttribute('aria-hidden', 'true');
          honeypot.style.position = 'absolute';
          honeypot.style.left = '-10000px';
          honeypot.style.width = '1px';
          honeypot.style.height = '1px';
          form.appendChild(honeypot);
        }

        // Apps Script's response is unreadable in no-cors mode. A resolved
        // request does not prove the lead was accepted or stored.
        await fetch('https://script.google.com/macros/s/AKfycbziv4DHMe_Q0Fvcc-Qm5F8FafBmmDqUZwOoTccA3xyc6T8E080zAFBhBhKfuyy3Y3aJZw/exec', {
          method: 'POST',
          mode: 'no-cors',
          redirect: 'follow',
          headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
          body: JSON.stringify({ record, website: honeypot.value })
        });

        // Keep entered data and avoid claiming success: the server response is opaque.
        if (status) status.textContent = 'Your request was sent, but we could not verify that it was saved. Please call us if you do not hear from us.';
      } catch (error) {
        if (status) status.textContent = 'We could not send your request. Please try again or call us.';
      } finally {
        if (submit) submit.disabled = false;
      }
    });
  });
})();

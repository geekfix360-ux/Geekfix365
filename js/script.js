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
      try {
        const response = await fetch('/api/callback', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(record)
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || result.ok !== true) throw new Error(result.error || 'Unable to send your request. Please try again.');
        form.reset();
        if (status) status.textContent = 'Thank you. Your callback request has been received.';
      } catch (error) {
        if (status) status.textContent = error.message || 'Something went wrong. Please try again.';
      } finally {
        if (submit) submit.disabled = false;
      }
    });
  });
})();

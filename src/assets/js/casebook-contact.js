(function () {
  var form = document.getElementById('casebook-contact');
  if (!form) return;
  var status = form.querySelector('[data-contact-status]');
  var button = form.querySelector('button[type="submit"]');

  function show(text, cls) {
    status.textContent = text;
    status.className = cls;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!form.reportValidity()) return;
    button.disabled = true;
    show('Sending…', 'account-form__note');
    fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(Object.fromEntries(new FormData(form))),
    })
      .then(function (res) {
        return res.json().then(function (data) {
          if (!res.ok || !data.success) throw new Error(data.message || String(res.status));
        });
      })
      .then(function () {
        form.reset();
        show('Thanks, your message is on its way. Expect a reply within a few days.', 'account-form__success');
      })
      .catch(function () {
        show('That didn’t send. Try again in a minute, or email animeshpandey1909@gmail.com.', 'account-form__error');
      })
      .finally(function () {
        button.disabled = false;
      });
  });
})();

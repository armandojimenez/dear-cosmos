(function () {
  'use strict';

  function showSnackbar(message) {
    var snackbar = document.querySelector('.snackbar');
    if (!snackbar) return;
    snackbar.textContent = message;
    snackbar.classList.add('snackbar--show');
    window.clearTimeout(showSnackbar.timer);
    showSnackbar.timer = window.setTimeout(function () {
      snackbar.classList.remove('snackbar--show');
    }, 2400);
  }

  function copyText(value, done) {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(value).then(function () { done(true); }, function () {
        copyTextFallback(value, done);
      });
      return;
    }

    copyTextFallback(value, done);
  }

  function copyTextFallback(value, done) {
    var textarea = document.createElement('textarea');
    textarea.value = value;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    var copied = false;
    try { copied = document.execCommand('copy'); } catch (_) { copied = false; }
    document.body.removeChild(textarea);
    done(copied);
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('[data-locale-select]').forEach(function (select) {
      select.addEventListener('change', function () {
        var option = select.options[select.selectedIndex];
        if (option && option.dataset.url) window.location.href = option.dataset.url;
      });
    });

    document.querySelectorAll('[data-copy-email]').forEach(function (button) {
      button.addEventListener('click', function () {
        var email = button.getAttribute('data-copy-email');
        copyText(email, function (copied) {
          showSnackbar(copied ? (document.documentElement.dataset.copiedMessage || email) : email);
        });
      });
    });

    var nav = document.querySelector('[data-nav]');
    function updateNav() {
      if (nav) nav.classList.toggle('scrolled', window.scrollY > 50);
    }
    updateNav();
    window.addEventListener('scroll', updateNav, { passive: true });

    document.querySelectorAll('a[href^="#"]').forEach(function (link) {
      link.addEventListener('click', function (event) {
        var target = document.querySelector(link.getAttribute('href'));
        if (!target) return;
        event.preventDefault();
        var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
      });
    });
  });
}());

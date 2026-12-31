document.addEventListener('DOMContentLoaded', function () {
  'use strict';

  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const THEME_KEY = 'danish-theme';
  const DEFAULT_THEME = 'light';        // change to 'auto' to follow the device theme
  const FEEDBACK_KEY = 'feedbackList';


  /* ---------- Helpers ---------- */

  // localStorage wrapped so the page still works if storage is blocked
  const store = {
    get: function (key) {
      try { return localStorage.getItem(key); } catch (e) { return null; }
    },
    set: function (key, value) {
      try { localStorage.setItem(key, value); } catch (e) { /* ignore */ }
    },
    remove: function (key) {
      try { localStorage.removeItem(key); } catch (e) { /* ignore */ }
    }
  };

  // Create an element with an optional class and text
  function make(tag, className, text) {
    const el = document.createElement(tag);

    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;

    return el;
  }


  /* ---------- 1. Theme ---------- */

  function initTheme() {
    const nav = document.querySelector('nav');
    if (!nav) return;

    const switcher = make('div', 'theme-switcher');
    switcher.setAttribute('aria-label', 'Choose website theme');

    switcher.innerHTML =
      '<button type="button" data-theme-choice="light" aria-label="Light mode" title="Light mode">☀️</button>' +
      '<button type="button" data-theme-choice="dark" aria-label="Dark mode" title="Dark mode">🌙</button>' +
      '<button type="button" data-theme-choice="auto" aria-label="Automatic device theme" title="Follow device theme">Auto</button>';

    nav.insertAdjacentElement('afterend', switcher);

    function applyTheme(theme) {
      if (theme === 'light' || theme === 'dark') {
        root.setAttribute('data-theme', theme);
      } else {
        root.removeAttribute('data-theme');
        theme = 'auto';
      }

      switcher.querySelectorAll('button').forEach(function (button) {
        const isActive = button.dataset.themeChoice === theme;

        button.classList.toggle('active', isActive);
        button.setAttribute('aria-pressed', String(isActive));
      });
    }

    switcher.addEventListener('click', function (event) {
      const button = event.target.closest('[data-theme-choice]');
      if (!button) return;

      store.set(THEME_KEY, button.dataset.themeChoice);
      applyTheme(button.dataset.themeChoice);
    });

    applyTheme(store.get(THEME_KEY) || DEFAULT_THEME);
  }


  /* ---------- 2. Fade in on scroll ---------- */

  function initReveal() {
    if (reduceMotion || !('IntersectionObserver' in window)) return;

    const items = document.querySelectorAll('.intro, .profile-intro');

    const observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('show-content');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });

    items.forEach(function (item) {
      item.classList.add('reveal-content');
      observer.observe(item);
    });
  }


  /* ---------- 3. Ripple on menu links ---------- */

  function initRipple() {
    document.querySelectorAll('nav a').forEach(function (link) {
      link.addEventListener('click', function (event) {
        if (event.button !== 0) return;

        const rect = link.getBoundingClientRect();
        const size = Math.max(rect.width, rect.height);

        // A keyboard "click" has no mouse position, so use the centre
        const x = event.detail === 0 ? rect.left + rect.width / 2 : event.clientX;
        const y = event.detail === 0 ? rect.top + rect.height / 2 : event.clientY;

        const ripple = make('span', 'nav-ripple');
        ripple.style.width = size + 'px';
        ripple.style.height = size + 'px';
        ripple.style.left = (x - rect.left - size / 2) + 'px';
        ripple.style.top = (y - rect.top - size / 2) + 'px';

        link.appendChild(ripple);

        setTimeout(function () { ripple.remove(); }, 600);
      });
    });
  }


  /* ---------- 4. Interest popup ---------- */

  function initModal() {
    const modal = document.getElementById('interestModal');
    if (!modal) return;

    const title = document.getElementById('modalTitle');
    const info = document.getElementById('modalInfo');
    const closeButton = document.getElementById('closeModal');
    let lastButton = null;

    function openModal(button) {
      lastButton = button;

      title.textContent = button.dataset.title || 'More Information';
      info.textContent = button.dataset.info || '';

      modal.classList.add('active');
      modal.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';

      closeButton.focus();
    }

    function closeModal() {
      modal.classList.remove('active');
      modal.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';

      if (lastButton) lastButton.focus();
    }

    document.addEventListener('click', function (event) {
      if (!(event.target instanceof Element)) return;

      const moreButton = event.target.closest('.interest-more');

      if (moreButton) {
        event.preventDefault();
        openModal(moreButton);
      } else if (event.target.closest('#closeModal') || event.target === modal) {
        closeModal();
      }
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && modal.classList.contains('active')) {
        closeModal();
      }
    });
  }


  /* ---------- 5. Feedback form ---------- */

  function initFeedback() {
    const form = document.getElementById('feedbackForm');
    if (!form) return;

    const list = document.getElementById('comments');
    const count = document.getElementById('count');
    const msg = document.getElementById('msg');
    const clearBtn = document.getElementById('clearBtn');
    const message = document.getElementById('message');
    const chars = document.getElementById('chars');

    function loadComments() {
      try {
        const saved = JSON.parse(store.get(FEEDBACK_KEY));
        return Array.isArray(saved) ? saved : [];
      } catch (e) {
        return [];
      }
    }

    function showComments() {
      const items = loadComments();

      list.innerHTML = '';
      count.textContent = items.length;
      clearBtn.style.display = items.length ? '' : 'none';

      if (items.length === 0) {
        list.appendChild(make('p', 'empty', 'No comments yet. Be the first!'));
        return;
      }

      // Newest comment first
      items.slice().reverse().forEach(function (item) {
        const name = item.name || 'Anonymous';
        const rating = Math.max(1, Math.min(5, Number(item.rating) || 1));

        const top = make('div', 'comment-top');
        top.appendChild(make('strong', '', name));
        top.appendChild(make('span', 'stars', '★'.repeat(rating) + '☆'.repeat(5 - rating)));
        top.appendChild(make('span', 'date', item.date || ''));

        const content = make('div', 'comment-content');
        content.appendChild(top);
        content.appendChild(make('p', '', item.message || ''));

        const box = make('div', 'comment');
        box.appendChild(make('div', 'avatar', name.charAt(0).toUpperCase()));
        box.appendChild(content);

        list.appendChild(box);
      });
    }

    message.addEventListener('input', function () {
      chars.textContent = message.value.length;
    });

    form.addEventListener('submit', function (event) {
      event.preventDefault();

      const text = message.value.trim();
      if (text === '') return;

      const items = loadComments();

      items.push({
        name: document.getElementById('name').value.trim() || 'Anonymous',
        rating: Number(document.getElementById('rating').value),
        message: text,
        date: new Date().toLocaleDateString()
      });

      store.set(FEEDBACK_KEY, JSON.stringify(items));

      form.reset();
      chars.textContent = '0';
      msg.textContent = 'Thank you for your feedback!';

      showComments();
    });

    clearBtn.addEventListener('click', function () {
      if (confirm('Delete all comments?')) {
        store.remove(FEEDBACK_KEY);
        msg.textContent = '';
        showComments();
      }
    });

    showComments();
  }


  /* ---------- 6. Back to top ---------- */

  function initBackToTop() {
    const button = make('button', 'to-top', '↑');

    button.type = 'button';
    button.setAttribute('aria-label', 'Back to top');
    document.body.appendChild(button);

    window.addEventListener('scroll', function () {
      button.classList.toggle('visible', window.scrollY > 300);
    });

    button.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  }


  /* ---------- 7. Date and time (top of every page) ---------- */

  function initClock() {
    const header = document.querySelector('header');
    if (!header) return;

    const bar = make('div', 'clock-bar');
    const inner = make('div', 'wrap clock-inner');
    const date = make('time', 'clock-date');
    const time = make('time', 'clock-time');

    inner.appendChild(date);
    inner.appendChild(time);
    bar.appendChild(inner);
    header.prepend(bar);

    // Change 'en-GB' to 'ms-MY' to show the day and month in Malay
    function update() {
      const now = new Date();

      date.textContent = now.toLocaleDateString('en-GB', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
      });

      time.textContent = now.toLocaleTimeString('en-US', {
        hour: '2-digit', minute: '2-digit', hour12: true
      });

      date.dateTime = now.getFullYear() + '-' +
        String(now.getMonth() + 1).padStart(2, '0') + '-' +
        String(now.getDate()).padStart(2, '0');
      time.dateTime = now.toTimeString().slice(0, 5);
    }

    update();
    setInterval(update, 1000);
  }


  /* ---------- Start everything ---------- */

  initClock();
  initTheme();
  initReveal();
  initRipple();
  initModal();
  initFeedback();
  initBackToTop();

});
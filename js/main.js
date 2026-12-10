(() => {
  // 1. Mobile Navigation Drawer
  const navToggle = document.getElementById('nav-toggle');
  const siteNav = document.getElementById('site-nav');
  const navLinks = Array.from(document.querySelectorAll('.nav-link'));

  if (navToggle && siteNav) {
    navToggle.addEventListener('click', () => {
      const expanded = navToggle.getAttribute('aria-expanded') === 'true';
      navToggle.setAttribute('aria-expanded', String(!expanded));
      siteNav.classList.toggle('is-open', !expanded);
    });

    navLinks.forEach((link) => {
      link.addEventListener('click', () => {
        navToggle.setAttribute('aria-expanded', 'false');
        siteNav.classList.remove('is-open');
      });
    });
  }

  // 2. Active Section Highlighting
  const sections = navLinks
    .map((link) => {
      const id = link.getAttribute('href')?.slice(1);
      return id ? document.getElementById(id) : null;
    })
    .filter(Boolean);

  if ('IntersectionObserver' in window && sections.length > 0) {
    const activeObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = entry.target.id;
            navLinks.forEach((link) => {
              const isMatch = link.getAttribute('href') === `#${id}`;
              link.classList.toggle('active', isMatch);
            });
          }
        });
      },
      { rootMargin: '-30% 0px -55% 0px' }
    );

    sections.forEach((sec) => activeObserver.observe(sec));
  }

  // 3. Scroll Reveal
  const revealEls = Array.from(document.querySelectorAll('.reveal'));
  if ('IntersectionObserver' in window) {
    const revealObserver = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );
    revealEls.forEach((el) => revealObserver.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }

  // 4. Tabs inside Challenges / Learnings Boxes
  document.querySelectorAll('[data-tabs]').forEach((container) => {
    const buttons = Array.from(container.querySelectorAll('.tab-btn'));
    const panels = Array.from(container.querySelectorAll('.tab-panel'));

    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetId = btn.getAttribute('aria-controls');
        buttons.forEach((b) => {
          const active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-selected', String(active));
        });
        panels.forEach((panel) => {
          const show = panel.id === targetId;
          panel.classList.toggle('active', show);
          panel.hidden = !show;
        });
      });
    });
  });

  // 5. Lightbox for all .zoomable images
  const zoomTriggers = Array.from(document.querySelectorAll('.zoomable'));
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxCaption = document.getElementById('lightbox-caption');
  const closeBtn = document.getElementById('lightbox-close');
  const prevBtn = document.getElementById('lightbox-prev');
  const nextBtn = document.getElementById('lightbox-next');

  let currentIndex = -1;
  let lastFocused = null;

  function showSlide(index) {
    if (!zoomTriggers.length || !lightbox || !lightboxImg || !lightboxCaption) return;
    currentIndex = (index + zoomTriggers.length) % zoomTriggers.length;
    const trigger = zoomTriggers[currentIndex];
    const src = trigger.getAttribute('data-src');
    const caption = trigger.getAttribute('data-caption') || '';
    const innerImg = trigger.querySelector('img');
    lightboxImg.src = src || '';
    lightboxImg.alt = innerImg?.alt || caption;
    lightboxCaption.textContent = caption;
  }

  function openLightbox(index) {
    if (!lightbox) return;
    lastFocused = document.activeElement;
    showSlide(index);
    lightbox.hidden = false;
    document.body.style.overflow = 'hidden';
    closeBtn?.focus();
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.hidden = true;
    document.body.style.overflow = '';
    if (lightboxImg) lightboxImg.src = '';
    if (lastFocused && typeof lastFocused.focus === 'function') {
      lastFocused.focus();
    }
  }

  zoomTriggers.forEach((btn, idx) => {
    btn.addEventListener('click', () => openLightbox(idx));
  });

  closeBtn?.addEventListener('click', closeLightbox);
  lightbox?.querySelector('[data-lightbox-close]')?.addEventListener('click', closeLightbox);
  prevBtn?.addEventListener('click', () => showSlide(currentIndex - 1));
  nextBtn?.addEventListener('click', () => showSlide(currentIndex + 1));

  document.addEventListener('keydown', (e) => {
    if (!lightbox || lightbox.hidden) return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') showSlide(currentIndex - 1);
    if (e.key === 'ArrowRight') showSlide(currentIndex + 1);
  });
})();

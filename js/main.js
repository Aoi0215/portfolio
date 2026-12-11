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
      { rootMargin: '-25% 0px -55% 0px' }
    );

    sections.forEach((sec) => activeObserver.observe(sec));
  }

  // 3. Custom Video Players (no muted/disabled native controls)
  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const total = Math.floor(sec);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function initCustomVideoPlayer(playerEl) {
    const video = playerEl.querySelector('video');
    const playBtn = playerEl.querySelector('[data-vc-play]');
    const timeEl = playerEl.querySelector('[data-vc-time]');
    const seekEl = playerEl.querySelector('[data-vc-seek]');
    if (!video || !playBtn || !timeEl || !seekEl) return;

    let isSeeking = false;

    const updatePlayButton = () => {
      const paused = video.paused || video.ended;
      playBtn.innerHTML = paused ? '&#9654;' : '&#10074;&#10074;';
      playBtn.setAttribute('aria-label', paused ? '再生' : '一時停止');
    };

    const updateProgress = () => {
      const dur = Number.isFinite(video.duration) ? video.duration : 0;
      const cur = Number.isFinite(video.currentTime) ? video.currentTime : 0;
      timeEl.textContent = `${formatTime(cur)} / ${formatTime(dur)}`;
      if (!isSeeking) {
        seekEl.value = dur > 0 ? String((cur / dur) * 100) : '0';
      }
    };

    const togglePlay = () => {
      if (video.paused || video.ended) {
        video.play().catch(() => {});
      } else {
        video.pause();
      }
    };

    playBtn.addEventListener('click', togglePlay);
    video.addEventListener('click', togglePlay);
    video.addEventListener('play', updatePlayButton);
    video.addEventListener('pause', updatePlayButton);
    video.addEventListener('ended', updatePlayButton);
    video.addEventListener('loadedmetadata', updateProgress);
    video.addEventListener('durationchange', updateProgress);
    video.addEventListener('timeupdate', updateProgress);

    seekEl.addEventListener('pointerdown', () => {
      isSeeking = true;
    });
    seekEl.addEventListener('input', () => {
      const dur = Number.isFinite(video.duration) ? video.duration : 0;
      if (dur > 0) {
        const target = (Number(seekEl.value) / 100) * dur;
        timeEl.textContent = `${formatTime(target)} / ${formatTime(dur)}`;
        video.currentTime = target;
      }
    });
    const endSeek = () => {
      isSeeking = false;
    };
    seekEl.addEventListener('change', endSeek);
    seekEl.addEventListener('pointerup', endSeek);

    updatePlayButton();
    updateProgress();
  }

  document.querySelectorAll('[data-video-player]').forEach(initCustomVideoPlayer);

  // 4. Lightbox for all .zoomable images & videos
  const zoomTriggers = Array.from(document.querySelectorAll('.zoomable'));
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxVideoWrap = document.getElementById('lightbox-video-wrap');
  const lightboxVideo = document.getElementById('lightbox-video');
  const lightboxCaption = document.getElementById('lightbox-caption');
  const closeBtn = document.getElementById('lightbox-close');
  const prevBtn = document.getElementById('lightbox-prev');
  const nextBtn = document.getElementById('lightbox-next');

  let currentIndex = -1;
  let lastFocused = null;
  let activeSourceVideo = null;
  let isLightboxVideoSynced = false;

  function syncBackToSourceVideo(resumePlayback) {
    if (!activeSourceVideo || !lightboxVideo || !isLightboxVideoSynced) return;
    const targetVideo = activeSourceVideo;
    const resumeTime = Number.isFinite(lightboxVideo.currentTime) ? lightboxVideo.currentTime : 0;
    const shouldResumePlay = resumePlayback && !lightboxVideo.paused && !lightboxVideo.ended;
    const applyTime = () => {
      const maxTime = Number.isFinite(targetVideo.duration) ? targetVideo.duration : resumeTime;
      targetVideo.currentTime = Math.min(Math.max(resumeTime, 0), maxTime);
      targetVideo.dispatchEvent(new Event('timeupdate'));
      if (shouldResumePlay) {
        targetVideo.play().catch(() => {});
      }
    };
    if (targetVideo.readyState >= 1) {
      applyTime();
    } else {
      targetVideo.addEventListener('loadedmetadata', applyTime, { once: true });
    }
  }

  function resetLightboxVideo(resumePlayback = false) {
    if (!lightboxVideo || !lightboxVideoWrap) return;
    syncBackToSourceVideo(resumePlayback);
    activeSourceVideo = null;
    isLightboxVideoSynced = false;
    lightboxVideo.pause();
    lightboxVideoWrap.hidden = true;
    lightboxVideo.removeAttribute('src');
    lightboxVideo.load();
  }

  function showSlide(index) {
    if (!zoomTriggers.length || !lightbox || !lightboxImg || !lightboxCaption) return;
    currentIndex = (index + zoomTriggers.length) % zoomTriggers.length;
    const trigger = zoomTriggers[currentIndex];
    const type = trigger.getAttribute('data-type') || 'image';
    const src = trigger.getAttribute('data-src');
    const caption = trigger.getAttribute('data-caption') || '';

    resetLightboxVideo(false);

    if (type === 'video' && lightboxVideo && lightboxVideoWrap) {
      lightboxImg.hidden = true;
      lightboxImg.src = '';

      const sourceId = trigger.getAttribute('data-video-target');
      const sourceVideo = sourceId ? document.getElementById(sourceId) : null;
      const startTime = sourceVideo && Number.isFinite(sourceVideo.currentTime) ? sourceVideo.currentTime : 0;
      const shouldPlay = sourceVideo ? !sourceVideo.paused && !sourceVideo.ended : false;
      if (sourceVideo) {
        sourceVideo.pause();
      }
      activeSourceVideo = sourceVideo;
      isLightboxVideoSynced = false;

      lightboxVideoWrap.hidden = false;
      lightboxVideo.src = src || '';
      lightboxVideo.addEventListener(
        'loadedmetadata',
        () => {
          if (startTime > 0 && startTime < lightboxVideo.duration) {
            lightboxVideo.currentTime = startTime;
          }
          isLightboxVideoSynced = true;
          lightboxVideo.dispatchEvent(new Event('timeupdate'));
          if (shouldPlay) {
            lightboxVideo.play().catch(() => {});
          }
        },
        { once: true }
      );
    } else {
      const innerImg = trigger.querySelector('img');
      lightboxImg.hidden = false;
      lightboxImg.src = src || '';
      lightboxImg.alt = innerImg?.alt || caption;
    }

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
    resetLightboxVideo(true);
    if (lightboxImg) {
      lightboxImg.hidden = false;
      lightboxImg.src = '';
    }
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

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
    closeBtn?.focus({ preventScroll: true });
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
      lastFocused.focus({ preventScroll: true });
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

  // 5. macOS Preview-style Thumbnail Sidebar
  const sidebarToggle = document.getElementById('sidebar-toggle');
  const previewSidebar = document.getElementById('preview-sidebar');
  const previewSidebarList = document.getElementById('preview-sidebar-list');
  const previewSidebarBackdrop = document.getElementById('preview-sidebar-backdrop');
  const pageIndicatorText = document.getElementById('page-indicator-text');
  const slideSections = Array.from(document.querySelectorAll('section.slide'));

  if (pageIndicatorText && slideSections.length > 0) {
    pageIndicatorText.textContent = `1 / ${slideSections.length} ページ`;
  }

  if (sidebarToggle && previewSidebar && previewSidebarList && slideSections.length > 0) {
    let thumbsBuilt = false;
    let thumbButtons = [];
    let activeSlideIndex = 0;

    function createThumbnailClone(slideEl) {
      const stage = slideEl.querySelector('.slide-stage') || slideEl;
      const clone = stage.cloneNode(true);
      clone.removeAttribute('id');
      clone.setAttribute('aria-hidden', 'true');

      clone.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
      clone.querySelectorAll('a, button, input, select, textarea').forEach((el) => {
        el.setAttribute('tabindex', '-1');
      });
      clone.querySelectorAll('video').forEach((video) => {
        const poster = video.getAttribute('poster');
        if (poster) {
          const img = document.createElement('img');
          img.src = poster;
          img.alt = '';
          img.loading = 'lazy';
          img.style.width = '100%';
          img.style.height = '100%';
          img.style.objectFit = 'cover';
          video.replaceWith(img);
        } else {
          video.remove();
        }
      });

      return clone;
    }

    function setActiveThumb(index) {
      activeSlideIndex = index;
      if (pageIndicatorText) {
        pageIndicatorText.textContent = `${index + 1} / ${slideSections.length} ページ`;
      }
      thumbButtons.forEach((btn, i) => {
        const isActive = i === index;
        btn.classList.toggle('is-active', isActive);
        if (isActive) {
          btn.setAttribute('aria-current', 'true');
        } else {
          btn.removeAttribute('aria-current');
        }
      });
    }

    function buildThumbnails() {
      if (thumbsBuilt) return;
      thumbsBuilt = true;
      const frag = document.createDocumentFragment();

      thumbButtons = slideSections.map((slideEl, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'preview-thumb-btn';
        const label =
          slideEl.querySelector('h1, h2, h3')?.textContent?.trim() ||
          slideEl.getAttribute('aria-label') ||
          `スライド ${idx + 1}`;
        btn.setAttribute('aria-label', `${idx + 1}: ${label}`);
        btn.title = `${idx + 1}. ${label}`;

        const frame = document.createElement('div');
        frame.className = 'preview-thumb-frame';

        const canvas = document.createElement('div');
        canvas.className = 'preview-thumb-canvas';
        canvas.setAttribute('aria-hidden', 'true');
        canvas.appendChild(createThumbnailClone(slideEl));

        const num = document.createElement('span');
        num.className = 'preview-thumb-num';
        num.textContent = String(idx + 1);

        frame.appendChild(canvas);
        btn.appendChild(frame);
        btn.appendChild(num);

        btn.addEventListener('click', () => {
          setActiveThumb(idx);
          slideEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
          if (window.innerWidth < 960) {
            setSidebarOpen(false);
          }
        });

        frag.appendChild(btn);
        return btn;
      });

      previewSidebarList.appendChild(frag);
      setActiveThumb(activeSlideIndex);
    }

    function setSidebarOpen(open) {
      if (open) {
        buildThumbnails();
      }
      document.body.classList.toggle('sidebar-open', open);
      sidebarToggle.setAttribute('aria-expanded', String(open));
      sidebarToggle.setAttribute(
        'aria-label',
        open ? 'サムネイルサイドバーを閉じる' : 'サムネイルサイドバーを表示'
      );
      previewSidebar.setAttribute('aria-hidden', String(!open));
      if (previewSidebarBackdrop) {
        previewSidebarBackdrop.hidden = !open;
      }
      if (open && thumbButtons[activeSlideIndex]) {
        requestAnimationFrame(() => {
          thumbButtons[activeSlideIndex].scrollIntoView({ block: 'nearest' });
        });
      }
    }

    sidebarToggle.addEventListener('click', () => {
      const isOpen = document.body.classList.contains('sidebar-open');
      setSidebarOpen(!isOpen);
    });

    previewSidebarBackdrop?.addEventListener('click', () => {
      setSidebarOpen(false);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && document.body.classList.contains('sidebar-open') && (!lightbox || lightbox.hidden)) {
        if (window.innerWidth < 960 || previewSidebar.contains(document.activeElement)) {
          setSidebarOpen(false);
          sidebarToggle.focus({ preventScroll: true });
        }
      }
    });

    if ('IntersectionObserver' in window) {
      const slideObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              const idx = slideSections.indexOf(entry.target);
              if (idx !== -1) {
                setActiveThumb(idx);
                if (document.body.classList.contains('sidebar-open') && thumbButtons[idx]) {
                  thumbButtons[idx].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                }
              }
            }
          });
        },
        { rootMargin: '-25% 0px -55% 0px' }
      );
      slideSections.forEach((sec) => slideObserver.observe(sec));
    }

    if (window.innerWidth >= 960) {
      setSidebarOpen(true);
    }
  }

  // 6. Slide-Only Zoom (Buttons + Trackpad Pinch + Mobile Fit-to-Width)
  const zoomViewport = document.getElementById('slides-zoom-viewport');
  const zoomSizer = document.getElementById('slides-zoom-sizer');
  const zoomInner = document.getElementById('slides-zoom-inner');
  const zoomInBtn = document.getElementById('zoom-in-btn');
  const zoomOutBtn = document.getElementById('zoom-out-btn');
  const zoomResetBtn = document.getElementById('zoom-reset-btn');
  const hscrollBar = document.getElementById('slide-hscroll-bar');
  const hscrollSpacer = document.getElementById('slide-hscroll-spacer');

  if (zoomViewport && zoomSizer && zoomInner && zoomInBtn && zoomOutBtn && zoomResetBtn) {
    const MOBILE_BREAKPOINT = 960;
    const ZOOM_STEP = 0.25;
    let currentZoom = 1;

    function isMobileFitMode() {
      return (zoomViewport.clientWidth || window.innerWidth) < MOBILE_BREAKPOINT;
    }

    function getMinZoom() {
      return 0.5;
    }

    function getMaxZoom() {
      return isMobileFitMode() ? 3 : 2.5;
    }

    function clampZoom(val) {
      return Math.min(getMaxZoom(), Math.max(getMinZoom(), Math.round(val * 100) / 100));
    }

    let isSyncingHScroll = false;

    function syncHorizontalScrollbar() {
      if (!hscrollBar || !hscrollSpacer) return;
      const overflow = zoomViewport.scrollWidth > zoomViewport.clientWidth + 1;
      hscrollBar.hidden = !overflow;
      document.body.classList.toggle('has-hscroll', overflow);
      if (overflow) {
        hscrollSpacer.style.width = `${zoomViewport.scrollWidth}px`;
        isSyncingHScroll = true;
        hscrollBar.scrollLeft = zoomViewport.scrollLeft;
        window.requestAnimationFrame(() => {
          isSyncingHScroll = false;
        });
      }
    }

    function updateZoomControls() {
      zoomResetBtn.textContent = `${Math.round(currentZoom * 100)}%`;
      zoomOutBtn.disabled = currentZoom <= getMinZoom() + 0.001;
      zoomInBtn.disabled = currentZoom >= getMaxZoom() - 0.001;
      zoomViewport.classList.toggle('is-pannable', currentZoom > 1.001);
    }

    function applyZoomLayout() {
      const availableW = zoomViewport.clientWidth || window.innerWidth;
      currentZoom = clampZoom(currentZoom);

      if (Math.abs(currentZoom - 1) < 0.001) {
        currentZoom = 1;
        zoomSizer.classList.remove('is-zoomed');
        zoomSizer.style.width = '';
        updateZoomControls();
        syncHorizontalScrollbar();
        return;
      }

      const baseWidth = Math.min(1280, availableW);
      zoomSizer.classList.add('is-zoomed');
      zoomSizer.style.width = `${Math.round(baseWidth * currentZoom)}px`;
      updateZoomControls();
      syncHorizontalScrollbar();
    }

    function setZoom(nextZoom, anchorX, anchorY) {
      const clamped = clampZoom(nextZoom);
      if (Math.abs(clamped - currentZoom) < 0.001) return;

      const sizerRectBefore = zoomSizer.getBoundingClientRect();
      const vpRect = zoomViewport.getBoundingClientRect();
      const focusX = anchorX ?? vpRect.left + vpRect.width / 2;
      const focusY = anchorY ?? window.innerHeight / 2;

      const relX = (focusX - sizerRectBefore.left) / currentZoom;
      const relY = (focusY - sizerRectBefore.top) / currentZoom;

      currentZoom = clamped;
      applyZoomLayout();

      const sizerRectAfter = zoomSizer.getBoundingClientRect();
      const targetClientX = sizerRectAfter.left + relX * currentZoom;
      const targetClientY = sizerRectAfter.top + relY * currentZoom;

      zoomViewport.scrollLeft += targetClientX - focusX;
      window.scrollBy({ top: targetClientY - focusY, left: 0, behavior: 'instant' });
    }

    function stepZoomIn() {
      const next = Math.floor((currentZoom + ZOOM_STEP + 0.001) / ZOOM_STEP) * ZOOM_STEP;
      setZoom(next);
    }

    function stepZoomOut() {
      const next = Math.ceil((currentZoom - ZOOM_STEP - 0.001) / ZOOM_STEP) * ZOOM_STEP;
      setZoom(next);
    }

    zoomInBtn.addEventListener('click', stepZoomIn);
    zoomOutBtn.addEventListener('click', stepZoomOut);
    zoomResetBtn.addEventListener('click', () => {
      setZoom(1);
    });

    // Ctrl+wheel zoom anywhere in window (outside lightbox) & Shift+wheel horizontal pan
    window.addEventListener(
      'wheel',
      (e) => {
        if (!e.ctrlKey) return;
        if (lightbox && !lightbox.hidden) return;
        e.preventDefault();
        const factor = Math.exp(-e.deltaY * 0.008);
        setZoom(currentZoom * factor, e.clientX, e.clientY);
      },
      { passive: false }
    );

    zoomViewport.addEventListener(
      'wheel',
      (e) => {
        if (!e.shiftKey || e.ctrlKey || currentZoom <= 1.001) return;
        if (lightbox && !lightbox.hidden) return;
        const delta = e.deltaY || e.deltaX;
        if (!delta) return;
        e.preventDefault();
        zoomViewport.scrollLeft += delta;
      },
      { passive: false }
    );

    // Keyboard zoom shortcuts (Ctrl/Cmd + + / - / 0)
    window.addEventListener('keydown', (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      if (lightbox && !lightbox.hidden) return;
      if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        stepZoomIn();
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        stepZoomOut();
      } else if (e.key === '0') {
        e.preventDefault();
        setZoom(1);
      }
    });

    // Mouse drag pan when zoomed > 100%
    let panActive = false;
    let panDragged = false;
    let panStartX = 0;
    let panStartY = 0;
    let panScrollLeft = 0;
    let panScrollTop = 0;

    zoomViewport.addEventListener('dragstart', (e) => {
      if (currentZoom > 1.001) {
        e.preventDefault();
      }
    });

    zoomViewport.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0 || currentZoom <= 1.001) return;
      if (lightbox && !lightbox.hidden) return;
      if (e.target.closest('a, input, textarea, select, .video-controls')) return;
      panActive = true;
      panDragged = false;
      panStartX = e.clientX;
      panStartY = e.clientY;
      panScrollLeft = zoomViewport.scrollLeft;
      panScrollTop = window.scrollY;
    });

    window.addEventListener('pointermove', (e) => {
      if (!panActive) return;
      const dx = e.clientX - panStartX;
      const dy = e.clientY - panStartY;
      if (!panDragged && Math.hypot(dx, dy) > 6) {
        panDragged = true;
        zoomViewport.classList.add('is-panning');
        window.getSelection()?.removeAllRanges();
      }
      if (!panDragged) return;
      zoomViewport.scrollLeft = panScrollLeft - dx;
      window.scrollTo({ top: panScrollTop - dy, left: window.scrollX, behavior: 'instant' });
    });

    const endMousePan = () => {
      if (!panActive) return;
      const didDrag = panDragged;
      panActive = false;
      panDragged = false;
      zoomViewport.classList.remove('is-panning');
      if (didDrag) {
        const blockClick = (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
        };
        zoomViewport.addEventListener('click', blockClick, { capture: true, once: true });
        window.setTimeout(() => {
          zoomViewport.removeEventListener('click', blockClick, { capture: true });
        }, 0);
      }
    };
    window.addEventListener('pointerup', endMousePan);
    window.addEventListener('pointercancel', endMousePan);

    if (hscrollBar) {
      hscrollBar.addEventListener('scroll', () => {
        if (isSyncingHScroll) return;
        isSyncingHScroll = true;
        zoomViewport.scrollLeft = hscrollBar.scrollLeft;
        isSyncingHScroll = false;
      });

      zoomViewport.addEventListener('scroll', () => {
        if (isSyncingHScroll || hscrollBar.hidden) return;
        isSyncingHScroll = true;
        hscrollBar.scrollLeft = zoomViewport.scrollLeft;
        isSyncingHScroll = false;
      });
    }

    if ('ResizeObserver' in window) {
      let zoomRafId = 0;
      const scheduleZoomLayout = () => {
        if (zoomRafId) return;
        zoomRafId = window.requestAnimationFrame(() => {
          zoomRafId = 0;
          if (currentZoom !== 1) {
            applyZoomLayout();
          }
        });
      };
      const zoomResizeObserver = new ResizeObserver(scheduleZoomLayout);
      zoomResizeObserver.observe(zoomViewport);
    } else {
      window.addEventListener('resize', () => {
        if (currentZoom !== 1) {
          applyZoomLayout();
        }
      });
    }

    applyZoomLayout();
  }
})();

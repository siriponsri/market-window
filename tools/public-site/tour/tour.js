(() => {
  'use strict';

  const root = document.documentElement;
  const seenKey = 'mw-tour-seen-v1';
  const opener = '[data-mw-tour-open]';
  const appPage = location.pathname.startsWith('/app/') || location.pathname === '/app';
  if (root.hasAttribute('data-mw-tour-ready') || !window.HTMLDialogElement?.prototype.showModal) return;

  const copy = {
    en: {
      title: 'Market Window tour', close: 'Close', play: 'Play video',
      sound: 'Play with sound from start', skip: 'Skip to app', back: 'Back to app',
      blocked: 'Press Play to start the video.',
      error: 'The video is unavailable. You can still open the app.',
    },
    th: {
      title: 'แนะนำ Market Window', close: 'ปิด', play: 'เล่นวิดีโอ',
      sound: 'เปิดเสียงและเล่นจากต้น', skip: 'ข้ามไปที่แอป', back: 'กลับไปที่แอป',
      blocked: 'กดเล่นเพื่อเริ่มวิดีโอ',
      error: 'วิดีโอไม่พร้อมเล่น คุณยังเปิดแอปได้',
    },
  };

  const dialog = document.createElement('dialog');
  dialog.className = 'mw-premiere';
  dialog.setAttribute('aria-labelledby', 'mw-premiere-title');
  const icon = paths => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + paths + '</svg>';
  const arrow = icon('<path d="M4 12h16m-6-6 6 6-6 6"/>');
  const pauseIcon = icon('<path stroke-width="4" d="M8 5v14M16 5v14"/>');
  const playIcon = icon('<path fill="currentColor" d="M6 4v16l13-8z"/>');
  dialog.innerHTML = `
    <div class="mw-premiere-panel">
      <h2 id="mw-premiere-title"></h2>
      <button type="button" class="mw-premiere-close" autofocus>${icon('<path d="m6 6 12 12M6 18 18 6"/>')}</button>
      <div class="mw-glass">
        <div class="mw-premiere-screen"></div>
        <p class="mw-premiere-caption" hidden></p>
        <p class="mw-premiere-status" role="status"></p>
        <div class="mw-transport">
          <button type="button" class="mw-premiere-play"></button>
          <span class="mw-time"></span>
          <div class="mw-scrub">
            <div class="mw-preview" aria-hidden="true" hidden><span></span></div>
            <progress max="88" value="0" aria-hidden="true"></progress>
            <input type="range" min="0" max="88" value="0" step="0.1">
          </div>
          <button type="button" class="mw-premiere-sound">
            <span class="mw-eq" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
            <span class="mw-audio-label"></span>
          </button>
          <button type="button" class="mw-cc" aria-pressed="true">
            ${icon('<rect x="2" y="4.5" width="20" height="15" rx="3"/><path d="M10 10a2.5 2.5 0 1 0 0 4m8-4a2.5 2.5 0 1 0 0 4"/>')}
          </button>
          <button type="button" class="mw-expand">${icon('<path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"/>')}</button>
        </div>
      </div>
      <div class="mw-steps" role="group">
        <button type="button" class="mw-back">${icon('<path d="M15 5 8 12l7 7"/>')}</button>
        <button type="button" class="mw-forward">${icon('<path d="m9 5 7 7-7 7"/>')}</button>
        <span class="mw-position"></span>
        <span class="mw-chapter"></span>
      </div>
      <a class="mw-premiere-skip" href="/app/"><span></span>${arrow}</a>
    </div>`;
  document.body.append(dialog);

  const title = dialog.querySelector('h2');
  const close = dialog.querySelector('.mw-premiere-close');
  const screen = dialog.querySelector('.mw-premiere-screen');
  const status = dialog.querySelector('.mw-premiere-status');
  const play = dialog.querySelector('.mw-premiere-play');
  const sound = dialog.querySelector('.mw-premiere-sound');
  const skip = dialog.querySelector('.mw-premiere-skip');
  const cc = dialog.querySelector('.mw-cc');
  const expand = dialog.querySelector('.mw-expand');
  const timer = dialog.querySelector('.mw-time');
  const progress = dialog.querySelector('progress');
  const range = dialog.querySelector('input');
  let session;
  let backdropPress = false;
  let sleepTimer;

  // Do not hide controls during keyboard navigation, while paused or while seeking.
  function wakeControls() {
    clearTimeout(sleepTimer);
    dialog.removeAttribute('data-idle');
    if (!session || session.video.paused) return;
    sleepTimer = setTimeout(() => {
      if (!session || session.video.paused || session.video.ended ||
          dialog.querySelector(':is(.mw-transport,.mw-steps,.mw-premiere-skip) :focus-visible, .mw-premiere-skip:focus-visible, input:active') ||
          (matchMedia('(hover:hover)').matches && dialog.querySelector('.mw-scrub:hover'))) return;
      dialog.setAttribute('data-idle', '');
    }, 3200);
  }
  for (const event of ['pointermove','pointerdown','pointerleave','keydown','focusin','focusout']) {
    dialog.addEventListener(event, wakeControls);
  }

  function read(storage, key) {
    try {
      return window[storage].getItem(key);
    } catch {
      return null;
    }
  }

  function setSeen() {
    try {
      sessionStorage.setItem(seenKey, '1');
    } catch {
      // Browser storage can be disabled.
    }
  }

  function language(trigger) {
    if (trigger && !appPage && /^(th|en)$/.test(root.lang)) return root.lang;
    const requested = trigger ? null : new URLSearchParams(location.search).get('lang');
    const stored = read('localStorage', 'mw-lang');
    const preferred = requested === 'en' || requested === 'th' ? requested
      : stored === 'en' || stored === 'th' ? stored
      : 'en';
    return (preferred || root.lang || 'en').toLowerCase().split('-')[0] === 'th' ? 'th' : 'en';
  }

  function start(current, withSound) {
    const { video, labels } = current;
    if (!dialog.open || session !== current) return;
    status.textContent = '';
    if (withSound) video.muted = false;
    if (!video.hasAttribute('src')) video.src = '/tour/film.mp4';
    if (withSound) video.currentTime = 0;
    video.play().catch(() => {
      if (dialog.open && session === current && !video.error && video.paused) {
        status.textContent = labels.blocked;
      }
    });
  }

  function show(trigger) {
    if (dialog.open || session) return;
    const lang = language(trigger);
    dialog.dataset.mode = root.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    const labels = copy[lang];
    const clickToPlay = matchMedia('(prefers-reduced-motion: reduce)').matches ||
      navigator.connection?.saveData === true;
    const video = document.createElement('video');
    video.controls = false;
    video.defaultMuted = true;
    video.muted = true;
    video.playsInline = true;
    video.preload = 'none';
    video.poster = '/tour/poster.jpg';
    video.setAttribute('aria-label', labels.title);

    for (const [code, label] of [['en', 'English'], ['th', 'ไทย']]) {
      const track = document.createElement('track');
      track.kind = 'captions';
      track.srclang = code;
      track.label = label;
      track.src = '/tour/' + code + '.vtt';
      track.default = code === lang;
      video.append(track);
      if (track.default) track.track.mode = 'hidden';
    }

    // Chrome can enable two caption tracks when entering muted autoplay.
    // Select one language after media discovery, then respect native CC changes.
    // Render VTT clear of the overlaid transport. Use native cues in fullscreen.
    const caption = dialog.querySelector('.mw-premiere-caption');
    caption.hidden = false;
    caption.textContent = '';
    const chooseTracks = () => {
      if (video !== session?.video) return;
      const disabled = cc.getAttribute('aria-pressed') !== 'true';
      const custom = !document.fullscreenElement && !video.webkitDisplayingFullscreen;
      caption.hidden = !custom || disabled;
      for (const track of video.textTracks) {
        track.mode = disabled || track.language !== lang ? 'disabled' :
          custom ? 'hidden' : 'showing';
      }
      drawCaption();
    };
    const drawCaption = () => {
      if (session?.video !== video || caption.hidden) return;
      const active = Array.from(video.textTracks).find(track => track.mode === 'hidden');
      caption.textContent = active?.activeCues?.[0]?.text || '';
    };
    video.addEventListener('loadedmetadata', chooseTracks, {once:true});
    video.addEventListener('fullscreenchange', chooseTracks);
    video.addEventListener('webkitbeginfullscreen', chooseTracks);
    video.addEventListener('webkitendfullscreen', chooseTracks);
    for (const track of video.textTracks) track.addEventListener('cuechange', drawCaption);
    const current = {
      chooseTracks,
      video, labels, focus: trigger || document.activeElement,
      x: window.scrollX, y: window.scrollY,
    };
    session = current;
    video.addEventListener('error', () => {
      if (session === current && dialog.open) status.textContent = labels.error;
    });
    video.addEventListener('playing', () => {
      if (session === current && dialog.open) status.textContent = '';
    });
    dialog.lang = lang;
    const th = lang === 'th';
    const label = (el, text) => {
      el.setAttribute('aria-label', text);
      el.title = text;
    };
    title.textContent = labels.title;
    label(close, labels.close);
    steps.setAttribute('aria-label', th ? 'บทในวิดีโอ' : 'Tour chapters');
    label(prev, th ? 'บทก่อนหน้า' : 'Previous chapter');
    label(next, th ? 'บทถัดไป' : 'Next chapter');
    label(cc, th ? 'คำบรรยาย' : 'Captions');
    cc.setAttribute('aria-pressed','true');
    skip.querySelector('span').textContent = appPage ? labels.back : labels.skip;
    label(expand, th ? 'เต็มหน้าจอ' : 'Full screen');
    expand.hidden = !(video.requestFullscreen || video.webkitEnterFullscreen);
    range.setAttribute('aria-label', th ? 'ตำแหน่งวิดีโอ' : 'Seek');
    const clock = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
    const updateTime = () => {
      if (current !== session) return;
      const time = video.currentTime;
      const duration = Number.isFinite(video.duration) ? video.duration : 88;
      timer.textContent = clock(time) + ' / ' + clock(duration);
      progress.max = duration;
      progress.value = time;
      range.max = String(duration);
      range.value = String(time);
      const index = Math.max(0, chapters.findLastIndex(([start]) => start <= time));
      const heading = chapters[index][th ? 2 : 1];
      range.setAttribute('aria-valuetext', heading + ' ' + timer.textContent);
      if (chapter.textContent !== heading) {
        position.textContent = String(index + 1).padStart(2, '0') + ' / 09';
        chapter.textContent = heading;
        prev.setAttribute('aria-disabled', String(index === 0));
        next.setAttribute('aria-disabled', String(index === chapters.length - 1));
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
          chapter.animate?.([{opacity:0, transform:'translateY(5px)'},{opacity:1,transform:'none'}],
            {duration:270,easing:'ease-out'});
        }
      }
    };
    const updateControls = () => {
      if (current !== session) return;
      wakeControls();
      const paused = video.paused || video.ended;
      play.innerHTML = paused ? playIcon : pauseIcon;
      label(play, paused ? labels.play : th ? 'หยุดชั่วคราว' : 'Pause');
      label(sound, video.muted ? (current.heard ? (th ? 'เปิดเสียง' : 'Unmute') : labels.sound) : th ? 'ปิดเสียง' : 'Mute');
      sound.querySelector('.mw-audio-label').textContent = video.muted ? (th ? 'เปิดเสียง' : 'Sound on') : (th ? 'ปิดเสียง' : 'Mute');
      sound.classList.toggle('audible', !video.muted && !paused);
    };
    updateControls();
    updateTime();
    for (const type of ['playing', 'volumechange', 'pause', 'ended']) video.addEventListener(type, updateControls);
    for (const type of ['timeupdate', 'durationchange']) video.addEventListener(type, updateTime);
    let waking = false;
    video.addEventListener('pointerdown', () => { waking = dialog.hasAttribute('data-idle'); });
    video.addEventListener('click', () => {
      if (!video.controls && !waking) play.click();
      waking = false;
    });
    video.addEventListener('fullscreenchange', () => { video.controls = !!document.fullscreenElement; });
    video.addEventListener('webkitendfullscreen', () => { video.controls = false; });
    status.textContent = '';
    screen.replaceChildren(video);

    dialog.showModal();
    root.setAttribute('data-mw-tour-active', '');
    setSeen();
    if (!clickToPlay) start(current, false);
    else {
      // Loading is deferred until a deliberate action on a data-saving connection.
      if (!navigator.connection?.saveData) video.src = '/tour/film.mp4';
    }
  }

  function cleanup() {
    if (!session) return;
    const { video, focus, x, y } = session;
    preview.hidden = true;
    clearTimeout(sleepTimer);
    dialog.removeAttribute('data-idle');
    session = undefined;
    backdropPress = false;
    video.pause();
    video.removeAttribute('src');
    video.replaceChildren();
    video.load();
    screen.replaceChildren();
    root.removeAttribute('data-mw-tour-active');
    if (focus instanceof HTMLElement && focus.isConnected && focus !== document.body) {
      focus.focus({ preventScroll: true });
    }
    window.scrollTo({ left: x, top: y, behavior: 'instant' });
  }

  function dismiss() {
    if (!dialog.open) return;
    dialog.close();
    cleanup();
  }

  close.addEventListener('click', dismiss);
  play.addEventListener('click', () => {
    if (!session) return;
    if (session.video.paused || session.video.ended) start(session, false);
    else session.video.pause();
  });
  sound.addEventListener('click', () => {
    if (!session) return;
    const {video} = session;
    if (!session.heard && video.muted) {
      session.heard = true;
      start(session, true);
    } else {
      video.muted = !video.muted;
      if (!video.muted && video.paused) start(session, false);
    }
  });
  const preview = dialog.querySelector('.mw-preview');
  const chapters = [
    [0, 'The question', 'เริ่มจากคำถาม'],
    [9, 'Market Window', 'Market Window'],
    [18, 'Search', 'ค้นหาชื่อยา'],
    [28, 'Dossier', 'เปิดแฟ้มยา'],
    [37, 'Product listings', 'ผลิตภัณฑ์ที่ขึ้นทะเบียน'],
    [46, 'Patents', 'สิทธิบัตร'],
    [56, 'Monitor', 'ตั้งรอบติดตาม'],
    [67, 'Documents', 'เอกสาร'],
    [77, 'Get started', 'เริ่มใช้งาน'],
  ];
  const steps = dialog.querySelector('.mw-steps');
  const prev = steps.querySelector('.mw-back');
  const next = steps.querySelector('.mw-forward');
  const position = steps.querySelector('.mw-position');
  const chapter = steps.querySelector('.mw-chapter');
  for (const [button, delta] of [[prev,-1],[next,1]]) {
    button.addEventListener('click', () => {
      if (!session || button.getAttribute('aria-disabled') === 'true') return;
      const video = session.video;
      const i = chapters.findLastIndex(([start]) => start <= video.currentTime);
      const target = chapters[i + delta];
      if (!target) return;
      if (!video.hasAttribute('src')) video.src = '/tour/film.mp4';
      // Clear the transition before pausing on the new scene.
      video.currentTime = target[0] + (target[0] === 9 ? 2.6 : 1.55);
    });
  }
  function previewTime(seconds) {
    if (!session) return;
    const i = chapters.findLastIndex(([start]) => start <= seconds);
    const position = Math.max(0, Math.min(1, seconds / Number(range.max)));
    preview.dataset.shot = String(i);
    preview.style.left = (100 * position).toFixed(2) + '%';
    preview.querySelector('span').textContent =
      Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0') +
      '  ' + chapters[i][dialog.lang === 'th' ? 2 : 1];
    preview.hidden = false;
  }
  range.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch' && !event.buttons) return;
    const box = range.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    previewTime(ratio * Number(range.max));
  });
  range.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    range.valueAsNumber += event.key === 'ArrowRight' ? 5 : -5;
    range.dispatchEvent(new Event('input'));
    previewTime(range.valueAsNumber);
  });
  for (const type of ['pointerleave','pointercancel','pointerup','blur','keyup']) {
    range.addEventListener(type, () => { preview.hidden = true; });
  }
  range.addEventListener('input', () => {
    if (!session) return;
    const {video} = session;
    if (!video.hasAttribute('src')) video.src = '/tour/film.mp4';
    video.currentTime = range.valueAsNumber;
  });
  cc.addEventListener('click', () => {
    cc.setAttribute('aria-pressed', String(cc.getAttribute('aria-pressed') !== 'true'));
    session?.chooseTracks();
  });
  expand.addEventListener('click', async () => {
    if (!session) return;
    const {video} = session;
    if (!video.hasAttribute('src')) start(session, false);
    video.controls = true;
    try {
      if (video.requestFullscreen) await video.requestFullscreen();
      else video.webkitEnterFullscreen();
    } catch {
      video.controls = false;
      status.textContent = dialog.lang === 'th' ? 'อุปกรณ์นี้ไม่รองรับการขยายภาพ' : 'Full screen is unavailable.';
    }
  });
  skip.addEventListener('click', event => {
    if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (appPage) event.preventDefault();
    dismiss();
  });
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    dismiss();
  });
  dialog.addEventListener('close', () => {
    if (!dialog.open) cleanup();
  });
  dialog.addEventListener('pointerdown', event => {
    backdropPress = event.target === dialog;
  });
  dialog.addEventListener('click', event => {
    if (backdropPress && event.target === dialog) dismiss();
    backdropPress = false;
  });
  window.addEventListener('pagehide', dismiss);

  document.addEventListener('click', event => {
    const trigger = event.target instanceof Element && event.target.closest(opener);
    if (!trigger || event.defaultPrevented || event.button ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    show(trigger);
  });

  root.setAttribute('data-mw-tour-ready', '');
  if (read('sessionStorage', seenKey) !== '1' &&
      document.activeElement === document.body && !document.querySelector('dialog[open]')) {
    show();
  }
})();

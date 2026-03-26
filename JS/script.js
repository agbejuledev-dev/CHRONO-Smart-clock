
    /* CONFIGURATION */
    const TIMEZONES = [
      { city: 'Lagos',     tz: 'Africa/Lagos',      flag: '🇳🇬', offset: 'WAT' },
      { city: 'London',    tz: 'Europe/London',      flag: '🇬🇧', offset: 'GMT' },
      { city: 'New York',  tz: 'America/New_York',   flag: '🇺🇸', offset: 'EST' },
      { city: 'Dubai',     tz: 'Asia/Dubai',          flag: '🇦🇪', offset: 'GST' },
      { city: 'Tokyo',     tz: 'Asia/Tokyo',          flag: '🇯🇵', offset: 'JST' },
      { city: 'Sydney',    tz: 'Australia/Sydney',    flag: '🇦🇺', offset: 'AEST' },
    ];

    const PERIODS = [
      { id: 'dawn',  label: '🌅 Dawn',    hours: [5, 9],  vars: ['dawn'] },
      { id: 'day',   label: '☀️ Day',     hours: [9, 17], vars: ['day'] },
      { id: 'dusk',  label: '🌇 Dusk',    hours: [17, 21],vars: ['dusk'] },
      { id: 'night', label: '🌙 Night',   hours: [21, 24], vars: ['night'] },
      { id: 'night', label: '🌙 Night',   hours: [0, 5],   vars: ['night'] },
    ];

    /*  STATE */
    let state = {
      themeOverride: null,  // 'light' | 'dark' | null (null = auto/time-based)
      chimeOn: false,
      activeTZ: 0,
      lastHour: -1,
      lastSecond: -1,
      currentPeriod: 'day',
    };

    /* Load saved prefs */
    try {
      const saved = JSON.parse(localStorage.getItem('chrono-prefs') || '{}');
      if (saved.themeOverride !== undefined) state.themeOverride = saved.themeOverride;
      if (saved.chimeOn !== undefined) state.chimeOn = saved.chimeOn;
      if (saved.activeTZ !== undefined) state.activeTZ = saved.activeTZ;
    } catch(e) {}

    function savePrefs() {
      try {
        localStorage.setItem('chrono-prefs', JSON.stringify({
          themeOverride: state.themeOverride,
          chimeOn: state.chimeOn,
          activeTZ: state.activeTZ,
        }));
      } catch(e) {}
    }

    /*  DOM REFS */
    const $  = id => document.getElementById(id);
    const body = document.body;

    /* STARFIELD */
    const canvas = $('starfield');
    const ctx = canvas.getContext('2d');
    let stars = [];

    function initStars() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      stars = Array.from({ length: 120 }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: Math.random() * 1.2 + 0.3,
        op: Math.random() * 0.8 + 0.2,
        speed: Math.random() * 0.003 + 0.001,
      }));
    }

    function drawStars() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      stars.forEach(s => {
        s.op += Math.sin(Date.now() * s.speed) * 0.002;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(200, 220, 255, ${Math.max(0.1, Math.min(1, s.op))})`;
        ctx.fill();
      });
    }

    let starAnim;
    function startStars() {
      cancelAnimationFrame(starAnim);
      function loop() { drawStars(); starAnim = requestAnimationFrame(loop); }
      loop();
    }

    initStars();
    window.addEventListener('resize', () => {
      initStars();
    });

    /*  TIME OF DAY DETECTION */
    function getPeriod(hour) {
      if (hour >= 5  && hour < 9)  return 'dawn';
      if (hour >= 9  && hour < 17) return 'day';
      if (hour >= 17 && hour < 21) return 'dusk';
      return 'night';
    }

    function applyPeriod(period) {
      if (state.currentPeriod === period && body.style.getPropertyValue('--accent')) return;
      state.currentPeriod = period;

      // Set CSS vars from period
      ['bg','surface','accent','glow','text','sub','sky'].forEach(v => {
        document.documentElement.style.setProperty(
          `--${v}`,
          `var(--${period}-${v})`
        );
      });

      // Starfield visibility
      $('starfield').style.opacity = period === 'night' ? '1' : (period === 'dawn' ? '0.4' : '0');

      // TOD label
      const labels = {
        dawn: '🌅 Dawn',
        day:  '☀️ Day',
        dusk: '🌇 Dusk',
        night:'🌙 Night',
      };
      $('todText').textContent = labels[period] || '☀️ Day';
    }

    /* THEME MANAGEMENT */
    function applyTheme() {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

      if (state.themeOverride === 'light') {
        body.setAttribute('data-theme', 'light');
        $('statusMid').textContent = 'LIGHT MODE';
        $('themeBtn').classList.add('active');
        // Remove period vars when in light mode
        ['bg','surface','accent','glow','text','sub','sky'].forEach(v => {
          document.documentElement.style.removeProperty(`--${v}`);
        });
      } else {
        body.removeAttribute('data-theme');
        $('statusMid').textContent = state.themeOverride === 'dark' ? 'DARK MODE' : 'AUTO THEME';
        $('themeBtn').classList.remove('active');
        // Reapply period
        applyPeriod(state.currentPeriod);
      }
    }

    function toggleTheme() {
      // Cycle: auto → light → dark → auto
      if (state.themeOverride === null)  state.themeOverride = 'light';
      else if (state.themeOverride === 'light') state.themeOverride = 'dark';
      else state.themeOverride = null;

      // Flash
      const flash = $('themeFlash');
      flash.classList.add('flash');
      setTimeout(() => flash.classList.remove('flash'), 300);

      applyTheme();
      savePrefs();
    }

    /* TIMEZONE GRID */
    function buildTZGrid() {
      const grid = $('tzGrid');
      grid.innerHTML = '';
      TIMEZONES.forEach((tz, i) => {
        const el = document.createElement('div');
        el.className = 'tz-item' + (i === state.activeTZ ? ' active' : '');
        el.setAttribute('role', 'button');
        el.setAttribute('aria-label', `Select ${tz.city} timezone`);
        el.setAttribute('tabindex', '0');
        el.dataset.idx = i;
        el.innerHTML = `
          <div class="tz-city"><span class="tz-flag">${tz.flag}</span>${tz.city}</div>
          <div class="tz-time" id="tz-time-${i}">--:--</div>
          <div class="tz-offset">${tz.offset}</div>
        `;
        el.addEventListener('click', () => selectTZ(i));
        el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') selectTZ(i); });
        grid.appendChild(el);
      });
    }

    function selectTZ(idx) {
      state.activeTZ = idx;
      savePrefs();
      document.querySelectorAll('.tz-item').forEach((el, i) => {
        el.classList.toggle('active', i === idx);
      });
    }

       /* CHIME */
    function playChime() {
      try {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const freqs = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6

        freqs.forEach((freq, i) => {
          setTimeout(() => {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.type = 'sine';
            osc.frequency.value = freq;
            gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 1.5);
            osc.start(audioCtx.currentTime);
            osc.stop(audioCtx.currentTime + 1.5);
          }, i * 300);
        });
      } catch(e) {}

      // Ring animation
      const ring = $('chimeRing');
      ring.classList.remove('animate');
      void ring.offsetWidth;
      ring.classList.add('animate');
    }

    function showToast(msg, duration = 2500) {
      $('toastMsg').textContent = msg;
      const toast = $('toast');
      toast.classList.add('show');
      setTimeout(() => toast.classList.remove('show'), duration);
    }

    /* CLOCK TICK */
    function formatTime(date, tz) {
      return date.toLocaleTimeString('en-US', {
        timeZone: tz,
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
    }

    function pad(n) { return String(n).padStart(2, '0'); }

    function tick() {
      const now = new Date();
      const h = now.getHours();
      const m = now.getMinutes();
      const s = now.getSeconds();
      const ampm = h >= 12 ? 'PM' : 'AM';
      const h12 = h % 12 || 12;

      // Update main clock
      $('timeHour').textContent = pad(h12);
      $('timeMin').textContent = pad(m);

      // Tick pop on seconds change
      if (s !== state.lastSecond) {
        state.lastSecond = s;
        const secEl = $('timeSec');
        const glowEl = $('glowLayer');
        secEl.textContent = pad(s);
        glowEl.textContent = `${pad(h12)}:${pad(m)}${pad(s)}`;

        // Colon blink
        $('timeColon').style.opacity = s % 2 === 0 ? '1' : '0.2';
      }

      $('timeAmpm').textContent = ampm;

      // Hourly chime
      if (h !== state.lastHour) {
        state.lastHour = h;
        if (state.chimeOn) {
          playChime();
          const hourStr = new Date().toLocaleTimeString('en-US', { hour: 'numeric', hour12: true });
          showToast(`🔔 ${hourStr} chime`);
        }
        // Update period (time-of-day theme)
        const period = getPeriod(h);
        if (state.themeOverride !== 'light') {
          applyPeriod(period);
        }
      }

      // Date
      const days = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
      const months = ['January','February','March','April','May','June',
                      'July','August','September','October','November','December'];
      $('dayName').textContent = days[now.getDay()];
      $('fullDate').textContent = `${months[now.getMonth()]} ${now.getDate()}, ${now.getFullYear()}`;

      // Day of year
      const start = new Date(now.getFullYear(), 0, 0);
      const diff = now - start;
      const doy = Math.floor(diff / 86400000);
      const isLeap = (now.getFullYear() % 4 === 0 && now.getFullYear() % 100 !== 0) || now.getFullYear() % 400 === 0;
      $('dayOfYear').textContent = `Day ${doy} of ${isLeap ? 366 : 365}`;

      // Week progress (Mon=1, Sun=0 → make Mon start)
      const dow = now.getDay(); // 0=Sun..6=Sat
      const mondayBased = dow === 0 ? 7 : dow; // Mon=1..Sun=7
      const weekPct = ((mondayBased - 1) / 7 + (h * 3600 + m * 60 + s) / (7 * 86400)) * 100;
      $('weekFill').style.width = `${Math.min(100, weekPct)}%`;

      // Timezone clocks
      TIMEZONES.forEach((tz, i) => {
        const el = $(`tz-time-${i}`);
        if (el) el.textContent = formatTime(now, tz.tz);
      });

      // Status right — local UTC offset
      const off = -now.getTimezoneOffset();
      const sign = off >= 0 ? '+' : '-';
      const oh = pad(Math.floor(Math.abs(off) / 60));
      const om = pad(Math.abs(off) % 60);
      $('statusRight').textContent = `UTC${sign}${oh}:${om}`;
    }

    /* CHIME TOGGLE */
    function toggleChime() {
      state.chimeOn = !state.chimeOn;
      $('chimeBtn').classList.toggle('active', state.chimeOn);
      showToast(state.chimeOn ? '🔔 Hourly chime ON' : '🔕 Hourly chime OFF');
      if (state.chimeOn) playChime(); // Preview sound
      savePrefs();
    }

    /*  KEYBOARD SHORTCUTS */
    document.addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT') return;
      switch (e.key.toLowerCase()) {
        case 't': toggleTheme(); break;
        case 'c': toggleChime(); break;
        default:
          const n = parseInt(e.key);
          if (n >= 1 && n <= TIMEZONES.length) selectTZ(n - 1);
      }
    });

    /* EVENT LISTENERS */
    $('themeBtn').addEventListener('click', toggleTheme);
    $('chimeBtn').addEventListener('click', toggleChime);

    // System theme change listener
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      if (!state.themeOverride) applyTheme();
    });

    /* INIT */
    function init() {
      buildTZGrid();

      // Apply saved chime state
      $('chimeBtn').classList.toggle('active', state.chimeOn);

      // Detect initial period & theme
      const h = new Date().getHours();
      const period = getPeriod(h);
      state.currentPeriod = period;

      if (state.themeOverride !== 'light') {
        applyPeriod(period);
      }
      applyTheme();

      // Start stars
      startStars();

      // First tick immediately
      tick();
      state.lastHour = h; // prevent double chime on load

      // Tick every second
      setInterval(tick, 1000);
    }

    init();
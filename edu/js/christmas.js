/* Giao diện Giáng Sinh (Christmas Mode) cho FPass — dùng chung cho trang chủ (/) và /app.
   Chỉ kích hoạt khi Admin BẬT trong trang quản trị (/admin -> Giao diện Noel).
   Gồm: bảng màu Noel tinh tế, logo FPass đội mũ Noel, tuyết rơi Canvas tối ưu hiệu năng, và trình phát nhạc nền. */
(function (root) {
    'use strict';

    var STORAGE_KEY = 'fpass.xmas.music';
    var LOGO_DEFAULT = '/public/stickers/logo.png';
    var LOGO_NOEL = '/public/stickers/logo-noel.png';
    var STYLE_ID = 'fpass-xmas-style';
    var SNOW_ID = 'fpass-xmas-snow';
    var PLAYER_ID = 'fpass-xmas-player';

    function readPref(defaultVol) {
        var fallback = typeof defaultVol === 'number' && isFinite(defaultVol) ? Math.max(0, Math.min(1, defaultVol)) : 0.35;
        try {
            var raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return { wantPlay: true, volume: fallback, muted: false };
            var d = JSON.parse(raw);
            return {
                wantPlay: d.wantPlay !== false,
                volume: typeof d.volume === 'number' && isFinite(d.volume) ? Math.max(0, Math.min(1, d.volume)) : fallback,
                muted: d.muted === true
            };
        } catch (e) {
            return { wantPlay: true, volume: fallback, muted: false };
        }
    }

    function savePref(pref) {
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(pref)); } catch (e) {}
    }

    function injectStyles() {
        if (document.getElementById(STYLE_ID)) return;
        var css = [
            /* Bảng màu Giáng Sinh tinh tế: Đỏ Noel, Xanh thông, Vàng ánh kim, Trắng tuyết — vẫn giữ độ tương phản cao */
            'html.fpass-xmas {',
            '  --primary: #B91C1C;',
            '  --primary-hover: #991B1B;',
            '  --primary-soft: #FEF2F2;',
            '  --xmas-pine: #14532D;',
            '  --xmas-pine-2: #166534;',
            '  --xmas-gold: #D97706;',
            '  --xmas-gold-hi: #F3D38C;',
            '}',
            'html.fpass-xmas header.sticky {',
            '  border-bottom-color: rgba(185, 28, 28, .18) !important;',
            '}',
            'html.fpass-xmas header.sticky::before {',
            '  content: ""; position: absolute; left: 0; right: 0; top: 0; height: 3px; pointer-events: none; z-index: 60;',
            '  background: linear-gradient(90deg, #14532D 0%, #B91C1C 30%, #F59E0B 50%, #B91C1C 70%, #14532D 100%);',
            '}',
            /* Trang chủ (/) */
            'html.fpass-xmas .hero-bg {',
            '  background: radial-gradient(900px 440px at 12% -10%, rgba(185, 28, 28, .12) 0%, rgba(185, 28, 28, 0) 60%),',
            '              radial-gradient(760px 400px at 92% 8%, rgba(20, 83, 45, .13) 0%, rgba(20, 83, 45, 0) 60%),',
            '              radial-gradient(600px 300px at 50% 0%, rgba(245, 158, 11, .08) 0%, rgba(245, 158, 11, 0) 60%);',
            '}',
            'html.fpass-xmas .cta-main {',
            '  background: linear-gradient(135deg, #B91C1C 0%, #991B1B 100%);',
            '  box-shadow: 0 10px 24px -10px rgba(185, 28, 28, .55), 0 0 0 1px rgba(243, 211, 140, .28) inset;',
            '}',
            'html.fpass-xmas .cta-main:hover { background: linear-gradient(135deg, #991B1B 0%, #7F1D1D 100%); }',
            /* Trang học (/app) — giữ tương phản cao cho cả Eco/Ivory và Obsidian */
            'html.fpass-xmas .app-root:not([data-tier="obsidian"]) .cmd-card {',
            '  background: linear-gradient(135deg, #14532D 0%, #1E3A2F 42%, #881337 100%);',
            '  box-shadow: 0 24px 42px -24px rgba(136, 19, 55, .65), 0 0 0 1px rgba(243, 211, 140, .32) inset;',
            '}',
            'html.fpass-xmas .app-root:not([data-tier="obsidian"]) .cmd-go { color: #7F1D1D; }',
            'html.fpass-xmas .app-root:not([data-tier="obsidian"]) .side-link[aria-current="page"] { color: #B91C1C; }',
            'html.fpass-xmas .app-root:not([data-tier="obsidian"]) .side-link[aria-current="page"] svg { color: #B91C1C; }',
            'html.fpass-xmas .app-root:not([data-tier="obsidian"]) .side-link[aria-current="page"]::before { background: linear-gradient(180deg, #B91C1C, #D97706); }',
            'html.fpass-xmas .top-plan { color: #991B1B; background: #FEF2F2; box-shadow: inset 0 0 0 1px #FECACA; }',
            'html.fpass-xmas .top-plan:hover { background: #FEE2E2; }',
            /* Logo FPass Noel: giữ mượt và rõ trên cả mobile & desktop */
            'html.fpass-xmas img[data-fpass-noel="1"] { filter: drop-shadow(0 2px 5px rgba(185, 28, 28, .2)); }',
            /* Canvas tuyết rơi — luôn xuyên click */
            '#' + SNOW_ID + ' {',
            '  position: fixed; inset: 0; width: 100%; height: 100%;',
            '  pointer-events: none !important; z-index: 60;',
            '}',
            'body:has(.eos-shell) #' + SNOW_ID + ', body:has(.eos-shell) #' + PLAYER_ID + ' { display: none !important; }',
            /* Trình phát nhạc nền Noel gọn nhẹ ở góc màn hình */
            '#' + PLAYER_ID + ' {',
            '  position: fixed; z-index: 56; right: 16px;',
            '  bottom: max(16px, env(safe-area-inset-bottom));',
            '  display: inline-flex; align-items: center; gap: 8px;',
            '  padding: 6px 10px 6px 7px; border-radius: 999px;',
            '  background: rgba(20, 83, 45, .92); color: #FFFDFB;',
            '  border: 1px solid rgba(243, 211, 140, .48);',
            '  box-shadow: 0 12px 28px -10px rgba(15, 23, 42, .45), 0 0 0 1px rgba(255, 255, 255, .08) inset;',
            '  backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);',
            '  font-family: "Be Vietnam Pro", system-ui, sans-serif; font-size: 12.5px;',
            '  transition: transform .18s ease, box-shadow .18s ease;',
            '}',
            /* Trên /app có SupportDock ở góc dưới phải nên đẩy widget nhạc lên ngay phía trên để không đè nhau */
            'body:has(.help-dock) #' + PLAYER_ID + ' {',
            '  bottom: calc(max(16px, env(safe-area-inset-bottom)) + 66px);',
            '}',
            '@media (max-width: 1023px) {',
            '  body:has(.bnav) #' + PLAYER_ID + ' {',
            '    bottom: calc(max(16px, env(safe-area-inset-bottom)) + 122px);',
            '  }',
            '}',
            '#' + PLAYER_ID + ':hover { box-shadow: 0 16px 32px -10px rgba(185, 28, 28, .5); }',
            '.xmas-btn {',
            '  display: inline-flex; align-items: center; justify-content: center;',
            '  width: 34px; height: 34px; border-radius: 999px; border: 0; cursor: pointer;',
            '  background: linear-gradient(135deg, #DC2626, #991B1B); color: #fff;',
            '  box-shadow: 0 2px 8px rgba(153, 27, 27, .45); flex-shrink: 0;',
            '  transition: transform .15s ease, filter .15s ease;',
            '}',
            '.xmas-btn:hover { transform: scale(1.06); filter: brightness(1.06); }',
            '.xmas-btn:focus-visible, .xmas-mute:focus-visible, .xmas-vol:focus-visible { outline: 2px solid #F3D38C; outline-offset: 2px; }',
            '.xmas-btn.is-waiting { animation: xmasPulse 2s ease-in-out infinite; }',
            '@keyframes xmasPulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(243, 211, 140, .55); } 50% { box-shadow: 0 0 0 7px rgba(243, 211, 140, 0); } }',
            '.xmas-meta { display: flex; align-items: center; gap: 6px; min-width: 0; }',
            '.xmas-label { max-width: 112px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; color: #FFFBEB; font-size: 12px; }',
            '@media (max-width: 640px) { .xmas-label { display: none; } }',
            '.xmas-bars { display: inline-flex; align-items: flex-end; gap: 2px; height: 12px; width: 12px; flex-shrink: 0; }',
            '.xmas-bars i { display: block; width: 2.5px; border-radius: 2px; background: #F3D38C; height: 4px; transition: height .2s; }',
            '#' + PLAYER_ID + '.is-playing .xmas-bars i:nth-child(1) { animation: xmasBar .75s ease-in-out infinite; }',
            '#' + PLAYER_ID + '.is-playing .xmas-bars i:nth-child(2) { animation: xmasBar .55s ease-in-out .15s infinite; }',
            '#' + PLAYER_ID + '.is-playing .xmas-bars i:nth-child(3) { animation: xmasBar .85s ease-in-out .3s infinite; }',
            '@keyframes xmasBar { 0%, 100% { height: 3px; } 50% { height: 12px; } }',
            '.xmas-mute {',
            '  display: inline-flex; align-items: center; justify-content: center;',
            '  width: 28px; height: 28px; border-radius: 999px; border: 0; cursor: pointer;',
            '  background: rgba(255, 255, 255, .12); color: #FDE68A; flex-shrink: 0;',
            '}',
            '.xmas-mute:hover { background: rgba(255, 255, 255, .22); color: #fff; }',
            '.xmas-vol {',
            '  width: 68px; height: 4px; accent-color: #F3D38C; cursor: pointer;',
            '  margin: 0 2px 0 0;',
            '}',
            '@media (max-width: 480px) { .xmas-vol { width: 54px; } }',
            '@media (prefers-reduced-motion: reduce) {',
            '  .xmas-btn.is-waiting, #' + PLAYER_ID + '.is-playing .xmas-bars i { animation: none !important; }',
            '}'
        ].join('\n');
        var style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = css;
        document.head.appendChild(style);
    }

    /* Đổi logo FPass sang phiên bản đội mũ Noel (/public/stickers/logo-noel.png) trên toàn trang & favicon */
    function swapLogos() {
        var imgs = document.querySelectorAll('img');
        for (var i = 0; i < imgs.length; i++) {
            var img = imgs[i];
            var src = img.getAttribute('src') || '';
            if (src === LOGO_DEFAULT || src.slice(-LOGO_DEFAULT.length) === LOGO_DEFAULT) {
                img.setAttribute('src', LOGO_NOEL);
                img.setAttribute('data-fpass-noel', '1');
            }
        }
        var links = document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]');
        for (var j = 0; j < links.length; j++) {
            if (links[j].getAttribute('href') === LOGO_DEFAULT) {
                links[j].setAttribute('href', LOGO_NOEL);
            }
        }
    }

    function watchLogos() {
        swapLogos();
        if (typeof MutationObserver === 'undefined') return;
        var scheduled = false;
        var mo = new MutationObserver(function () {
            if (scheduled) return;
            scheduled = true;
            requestAnimationFrame(function () {
                scheduled = false;
                swapLogos();
            });
        });
        mo.observe(document.body || document.documentElement, { childList: true, subtree: true });
    }

    /* Hiệu ứng tuyết rơi Canvas mượt mà, tự dừng khi ẩn tab và tôn trọng prefers-reduced-motion */
    function startSnow() {
        if (document.getElementById(SNOW_ID)) return;
        var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (reduce) return;

        var canvas = document.createElement('canvas');
        canvas.id = SNOW_ID;
        canvas.setAttribute('aria-hidden', 'true');
        document.body.appendChild(canvas);

        var ctx = canvas.getContext('2d');
        if (!ctx) return;

        var width = 0;
        var height = 0;
        var dpr = 1;
        var flakes = [];

        function makeFlake(randomY) {
            var layer = Math.random();
            var radius = layer < 0.5 ? (1.2 + Math.random() * 1.4) : (layer < 0.85 ? (2.2 + Math.random() * 1.6) : (3.4 + Math.random() * 1.8));
            return {
                x: Math.random() * width,
                y: randomY ? Math.random() * height : -10 - Math.random() * 30,
                r: radius,
                vy: 18 + radius * 12 + Math.random() * 14,
                vx: (Math.random() - 0.5) * 14,
                swayAmp: 8 + Math.random() * 18,
                swayFreq: 0.4 + Math.random() * 0.9,
                phase: Math.random() * Math.PI * 2,
                alpha: 0.35 + (radius / 5.5) * 0.5
            };
        }

        function resize() {
            width = window.innerWidth;
            height = window.innerHeight;
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = Math.floor(width * dpr);
            canvas.height = Math.floor(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            var target = width < 640 ? 34 : (width < 1100 ? 50 : 68);
            while (flakes.length < target) flakes.push(makeFlake(true));
            if (flakes.length > target) flakes.length = target;
        }

        resize();
        var resizeTimer = 0;
        window.addEventListener('resize', function () {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(resize, 150);
        }, { passive: true });

        var rafId = 0;
        var last = performance.now();

        function tick(now) {
            if (document.hidden) {
                rafId = 0;
                return;
            }
            var dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
            last = now;
            var t = now / 1000;

            ctx.clearRect(0, 0, width, height);
            ctx.fillStyle = '#FFFFFF';
            for (var i = 0; i < flakes.length; i++) {
                var f = flakes[i];
                f.y += f.vy * dt;
                f.x += (f.vx + Math.sin(t * f.swayFreq + f.phase) * f.swayAmp) * dt;
                if (f.y - f.r > height) {
                    f.y = -f.r - 4;
                    f.x = Math.random() * width;
                }
                if (f.x < -12) f.x = width + 12;
                else if (f.x > width + 12) f.x = -12;

                ctx.globalAlpha = f.alpha;
                ctx.beginPath();
                ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.globalAlpha = 1;
            rafId = requestAnimationFrame(tick);
        }

        document.addEventListener('visibilitychange', function () {
            if (!document.hidden && !rafId) {
                last = performance.now();
                rafId = requestAnimationFrame(tick);
            }
        });

        rafId = requestAnimationFrame(tick);
    }

    var ICON_PLAY = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.14v14l11-7-11-7z"/></svg>';
    var ICON_PAUSE = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';
    var ICON_VOL = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
    var ICON_MUTE = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';

    function cleanTrackName(name) {
        return String(name || 'Nhạc Noel').replace(/\.(mp3|wav|ogg)$/i, '').trim() || 'Nhạc Noel';
    }

    function mountPlayer(musicUrl, musicName, defaultVol) {
        if (!musicUrl || document.getElementById(PLAYER_ID)) return;

        var pref = readPref(defaultVol);
        var audio = document.createElement('audio');
        audio.src = musicUrl;
        audio.loop = true;
        audio.preload = 'auto';
        audio.volume = pref.volume;
        audio.muted = pref.muted;

        var wrap = document.createElement('div');
        wrap.id = PLAYER_ID;
        wrap.setAttribute('role', 'region');
        wrap.setAttribute('aria-label', 'Trình phát nhạc nền Giáng Sinh');

        var playBtn = document.createElement('button');
        playBtn.type = 'button';
        playBtn.className = 'xmas-btn';

        var meta = document.createElement('div');
        meta.className = 'xmas-meta';

        var bars = document.createElement('span');
        bars.className = 'xmas-bars';
        bars.setAttribute('aria-hidden', 'true');
        bars.innerHTML = '<i></i><i></i><i></i>';

        var label = document.createElement('span');
        label.className = 'xmas-label';
        label.textContent = cleanTrackName(musicName);
        label.title = cleanTrackName(musicName);

        var muteBtn = document.createElement('button');
        muteBtn.type = 'button';
        muteBtn.className = 'xmas-mute';

        var volInput = document.createElement('input');
        volInput.type = 'range';
        volInput.className = 'xmas-vol';
        volInput.min = '0';
        volInput.max = '100';
        volInput.step = '1';
        volInput.value = String(Math.round((pref.muted ? 0 : pref.volume) * 100));
        volInput.setAttribute('aria-label', 'Âm lượng nhạc nền');

        meta.appendChild(bars);
        meta.appendChild(label);
        wrap.appendChild(playBtn);
        wrap.appendChild(meta);
        wrap.appendChild(muteBtn);
        wrap.appendChild(volInput);
        document.body.appendChild(wrap);

        var waitingGesture = false;

        function renderState() {
            var playing = !audio.paused && !audio.ended;
            wrap.classList.toggle('is-playing', playing);
            playBtn.classList.toggle('is-waiting', !playing && waitingGesture);
            playBtn.innerHTML = playing ? ICON_PAUSE : ICON_PLAY;
            playBtn.setAttribute('aria-label', playing ? 'Tạm dừng nhạc Giáng Sinh' : 'Phát nhạc Giáng Sinh');
            playBtn.title = playing ? 'Tạm dừng nhạc' : (waitingGesture ? 'Bấm để phát nhạc Giáng Sinh' : 'Phát nhạc Giáng Sinh');
            var isMuted = audio.muted || audio.volume === 0;
            muteBtn.innerHTML = isMuted ? ICON_MUTE : ICON_VOL;
            muteBtn.setAttribute('aria-label', isMuted ? 'Bật tiếng nhạc nền' : 'Tắt tiếng nhạc nền');
            muteBtn.title = isMuted ? 'Bật tiếng' : 'Tắt tiếng';
        }

        function disarmGesture() {
            if (!waitingGesture) return;
            waitingGesture = false;
            window.removeEventListener('pointerdown', onFirstGesture, true);
            window.removeEventListener('keydown', onFirstGesture, true);
            renderState();
        }

        function onFirstGesture(ev) {
            if (wrap.contains(ev.target)) return;
            disarmGesture();
            if (pref.wantPlay && audio.paused) {
                audio.play().then(renderState).catch(function () {});
            }
        }

        function tryAutoplay() {
            if (!pref.wantPlay) {
                renderState();
                return;
            }
            var p = audio.play();
            if (p && typeof p.then === 'function') {
                p.then(function () {
                    disarmGesture();
                    renderState();
                }).catch(function () {
                    /* Trình duyệt chặn tự phát: chờ lần tương tác đầu tiên của người dùng */
                    waitingGesture = true;
                    window.addEventListener('pointerdown', onFirstGesture, { capture: true, passive: true });
                    window.addEventListener('keydown', onFirstGesture, { capture: true, passive: true });
                    renderState();
                });
            }
        }

        playBtn.addEventListener('click', function () {
            disarmGesture();
            if (audio.paused) {
                pref.wantPlay = true;
                if (audio.muted) {
                    audio.muted = false;
                    pref.muted = false;
                    if (audio.volume === 0) {
                        audio.volume = 0.35;
                        pref.volume = 0.35;
                    }
                    volInput.value = String(Math.round(audio.volume * 100));
                }
                savePref(pref);
                audio.play().then(renderState).catch(renderState);
            } else {
                pref.wantPlay = false;
                savePref(pref);
                audio.pause();
                renderState();
            }
        });

        muteBtn.addEventListener('click', function () {
            if (audio.muted || audio.volume === 0) {
                audio.muted = false;
                if (audio.volume === 0) audio.volume = pref.volume > 0 ? pref.volume : 0.35;
                pref.muted = false;
                pref.volume = audio.volume;
                volInput.value = String(Math.round(audio.volume * 100));
            } else {
                audio.muted = true;
                pref.muted = true;
                volInput.value = '0';
            }
            savePref(pref);
            renderState();
        });

        volInput.addEventListener('input', function () {
            var v = Math.max(0, Math.min(1, Number(volInput.value) / 100));
            audio.volume = v;
            audio.muted = v === 0;
            pref.volume = v > 0 ? v : pref.volume;
            pref.muted = v === 0;
            savePref(pref);
            renderState();
        });

        audio.addEventListener('play', renderState);
        audio.addEventListener('pause', renderState);
        renderState();
        tryAutoplay();
    }

    function activate(cfg) {
        if (!cfg || !cfg.enabled) return;
        document.documentElement.classList.add('fpass-xmas');
        injectStyles();
        var boot = function () {
            watchLogos();
            startSnow();
            if (cfg.musicUrl) mountPlayer(cfg.musicUrl, cfg.musicName, cfg.musicVolume);
        };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
        else boot();
    }

    function init() {
        try {
            if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
        } catch (e) {
            return;
        }
        fetch('/api/exams?only=christmas', { headers: { Accept: 'application/json' } })
            .then(function (r) { return r.ok ? r.json() : null; })
            .then(function (data) {
                if (data && data.christmas && data.christmas.enabled) activate(data.christmas);
            })
            .catch(function () {});
    }

    root.FPassChristmas = { init: init, activate: activate };
    init();
})(typeof window !== 'undefined' ? window : globalThis);

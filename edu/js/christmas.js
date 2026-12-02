/* Giao diện Giáng Sinh (Christmas Mode) cho FPass — dùng chung cho trang chủ (/) và /app.
   Chỉ kích hoạt khi Admin BẬT trong trang quản trị (/admin -> Giao diện Noel).
   Gồm:
   - Trình phát nhạc nền thu gọn trên Top Header (tự giãn ngang trên desktop / popover trên mobile, tự thu sau 4s)
   - Logo FPass đội mũ Noel (/public/stickers/logo-noel.png)
   - Tuyết đọng trên mép thẻ chính, dây đèn nháy ấm + khăn quàng cổ Pet, thanh tiến trình kẹo gậy, lá thông nút đặt giờ, chuỗi ngày tỏa sáng vàng
   - Hiệu ứng tuyết rơi 3 chiều (Depth of Field) trên Canvas tối ưu hiệu năng (pointer-events: none) */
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

    /* SVG tuyết đọng mềm mại trên mép thẻ + nhánh lá thông quả mọng đỏ (data URI) */
    var SNOW_CAP_SVG = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 320 14' preserveAspectRatio='none'%3E%3Cpath d='M0 5 C24 0 46 11 72 6 C98 1 120 12 152 6 C182 1 206 11 238 5 C268 0 294 10 320 5 L320 0 L0 0 Z' fill='%23FFFFFF'/%3E%3C/svg%3E\")";
    var HOLLY_SVG = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 28 24'%3E%3Cpath d='M13 12 C8 5 2 6 1 11 C4 11 6 13 8 15 C10 14 12 13 13 12 Z' fill='%23166534' stroke='%2314532D' stroke-width='1'/%3E%3Cpath d='M14 11 C17 4 24 4 27 8 C23 9 21 12 20 15 C17 14 15 13 14 11 Z' fill='%2315803D' stroke='%2314532D' stroke-width='1'/%3E%3Ccircle cx='12.5' cy='12.5' r='3' fill='%23DC2626'/%3E%3Ccircle cx='17' cy='13.5' r='2.8' fill='%23B91C1C'/%3E%3Ccircle cx='14.5' cy='16.5' r='2.7' fill='%23EF4444'/%3E%3Ccircle cx='11.7' cy='11.6' r='0.9' fill='%23FECACA'/%3E%3C/svg%3E\")";

    function injectStyles() {
        if (document.getElementById(STYLE_ID)) return;
        var css = [
            /* 1. Bảng màu Giáng Sinh tinh tế — giữ tương phản cao trên cả Eco & Obsidian */
            'html.fpass-xmas {',
            '  --primary: #B91C1C;',
            '  --primary-hover: #991B1B;',
            '  --primary-soft: #FEF2F2;',
            '  --xmas-pine: #14532D;',
            '  --xmas-gold: #F8B229;',
            '  --xmas-gold-hi: #F3D38C;',
            '}',
            'html.fpass-xmas header.sticky { border-bottom-color: rgba(185, 28, 28, .18) !important; }',
            'html.fpass-xmas header.sticky::before {',
            '  content: ""; position: absolute; left: 0; right: 0; top: 0; height: 3px; pointer-events: none; z-index: 60;',
            '  background: linear-gradient(90deg, #14532D 0%, #B91C1C 30%, #F8B229 50%, #B91C1C 70%, #14532D 100%);',
            '}',
            /* Trang chủ (/) */
            'html.fpass-xmas .hero-bg {',
            '  background: radial-gradient(900px 440px at 12% -10%, rgba(185, 28, 28, .11) 0%, rgba(185, 28, 28, 0) 60%),',
            '              radial-gradient(760px 400px at 92% 8%, rgba(20, 83, 45, .12) 0%, rgba(20, 83, 45, 0) 60%),',
            '              radial-gradient(600px 300px at 50% 0%, rgba(248, 178, 41, .08) 0%, rgba(248, 178, 41, 0) 60%);',
            '}',
            'html.fpass-xmas .cta-main {',
            '  background: linear-gradient(135deg, #B91C1C 0%, #991B1B 100%);',
            '  box-shadow: 0 10px 24px -10px rgba(185, 28, 28, .55), 0 0 0 1px rgba(243, 211, 140, .28) inset;',
            '}',
            'html.fpass-xmas .cta-main:hover { background: linear-gradient(135deg, #991B1B 0%, #7F1D1D 100%); }',
            /* Trang học (/app) — giữ nền thẻ sạch, tương phản cao trên cả Eco & Obsidian */
            'html.fpass-xmas .app-root:not([data-tier="obsidian"]) .cmd-card {',
            '  background: linear-gradient(135deg, #14532D 0%, #1E3A2F 44%, #881337 100%);',
            '  box-shadow: 0 24px 42px -24px rgba(136, 19, 55, .62), 0 0 0 1px rgba(243, 211, 140, .34) inset;',
            '}',
            'html.fpass-xmas .app-root:not([data-tier="obsidian"]) .cmd-go { color: #7F1D1D; }',
            'html.fpass-xmas .app-root:not([data-tier="obsidian"]) .side-link[aria-current="page"] { color: #B91C1C; }',
            'html.fpass-xmas .app-root:not([data-tier="obsidian"]) .side-link[aria-current="page"] svg { color: #B91C1C; }',
            'html.fpass-xmas .app-root:not([data-tier="obsidian"]) .side-link[aria-current="page"]::before { background: linear-gradient(180deg, #B91C1C, #F8B229); }',
            'html.fpass-xmas .top-plan { color: #991B1B; background: #FEF2F2; box-shadow: inset 0 0 0 1px #FECACA; }',
            'html.fpass-xmas .top-plan:hover { background: #FEE2E2; }',
            'html.fpass-xmas img[data-fpass-noel="1"] { filter: drop-shadow(0 2px 5px rgba(185, 28, 28, .22)); }',

            /* 2. Tuyết đọng mềm mại (6px-10px) trên mép trên thẻ Bản sắc & Lịch học */
            'html.fpass-xmas .xmas-snow-card { position: relative; overflow: visible !important; }',
            'html.fpass-xmas .xmas-snow-card::before {',
            '  content: ""; position: absolute; left: 10px; right: 10px; top: -3px; height: 10px;',
            '  background-image: ' + SNOW_CAP_SVG + '; background-size: 100% 100%; background-repeat: no-repeat;',
            '  filter: drop-shadow(0 2px 3px rgba(15, 23, 42, .12));',
            '  pointer-events: none; z-index: 6; border-radius: 999px 999px 0 0;',
            '}',

            /* 3. Dây đèn nháy ánh vàng ấm (#F8B229) ở mép trên bên trong khung Pet / FocusCard */
            '.xmas-fairy-lights { display: none; }',
            'html.fpass-xmas .xmas-fairy-lights {',
            '  display: block; position: absolute; top: 0; left: 0; right: 0; height: 34px;',
            '  width: 100%; pointer-events: none; z-index: 8; opacity: .92;',
            '}',
            'html.fpass-xmas .xmas-bulb-a { animation: xmasTwinkle 2.4s ease-in-out infinite; }',
            'html.fpass-xmas .xmas-bulb-b { animation: xmasTwinkle 2.4s ease-in-out 1.2s infinite; }',
            '@keyframes xmasTwinkle { 0%, 100% { opacity: 1; } 50% { opacity: .45; } }',

            /* Khăn quàng cổ đỏ mùa đông cho Pet */
            '.xmas-pet-scarf { display: none; }',
            'html.fpass-xmas .xmas-pet-scarf { display: inline; }',

            /* 4. Thanh tiến trình (6/10 phiếu) sọc chéo kẹo gậy Noel chuyển động nhẹ */
            'html.fpass-xmas .xmas-candy-bar {',
            '  background: repeating-linear-gradient(-45deg, #991B1B 0px, #991B1B 7px, #FDE68A 7px, #FDE68A 13px) !important;',
            '  background-size: 28px 28px !important;',
            '  box-shadow: 0 0 8px rgba(185, 28, 28, .28);',
            '  animation: xmasCandy 1.8s linear infinite;',
            '}',
            '@keyframes xmasCandy { from { background-position: 0 0; } to { background-position: 28px 0; } }',

            /* 5. Nhánh lá thông + quả mọng đỏ ở góc trên bên phải nút "Đặt giờ 3 ca của bạn" */
            'html.fpass-xmas .xmas-holly-btn { position: relative; overflow: visible !important; }',
            'html.fpass-xmas .xmas-holly-btn::after {',
            '  content: ""; position: absolute; top: -9px; right: -8px; width: 24px; height: 21px;',
            '  background-image: ' + HOLLY_SVG + '; background-size: contain; background-repeat: no-repeat;',
            '  pointer-events: none; filter: drop-shadow(0 2px 3px rgba(15, 23, 42, .22));',
            '}',

            /* 6. Hiệu ứng tỏa sáng vàng ấm cho badge chuỗi ngày */
            'html.fpass-xmas .xmas-streak-glow {',
            '  display: inline-flex; align-items: center; gap: 3px; padding: 1px 8px; border-radius: 999px;',
            '  background: rgba(248, 178, 41, .16); border: 1px solid rgba(248, 178, 41, .52);',
            '  box-shadow: 0 0 12px -2px rgba(248, 178, 41, .45); color: #92400E;',
            '}',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .xmas-streak-glow { color: #FDE68A; background: rgba(248, 178, 41, .18); }',
            'html.fpass-xmas .ticket-streak, html.fpass-xmas .stat-pill.is-streak.is-on {',
            '  box-shadow: 0 0 14px -2px rgba(248, 178, 41, .58), 0 0 0 1px rgba(248, 178, 41, .5) inset !important;',
            '}',

            /* 7. Canvas tuyết rơi 3 chiều — xuyên click hoàn toàn */
            '#' + SNOW_ID + ' {',
            '  position: fixed; inset: 0; width: 100%; height: 100%;',
            '  pointer-events: none !important; z-index: 60;',
            '}',
            'body:has(.eos-shell) #' + SNOW_ID + ', body:has(.eos-shell) #' + PLAYER_ID + ' { display: none !important; }',

            /* 8. Trình phát nhạc nền thu gọn trên Top Header (giữa OBSIDIAN và loa phát âm) */
            '.xmas-header-slot { display: inline-flex; align-items: center; flex-shrink: 0; position: relative; }',
            '#' + PLAYER_ID + ' {',
            '  position: relative; display: inline-flex; align-items: center; gap: 5px;',
            '  height: 34px; padding: 0 8px 0 4px; border-radius: 999px;',
            '  background: linear-gradient(135deg, rgba(20, 83, 45, .94), rgba(127, 29, 29, .92));',
            '  color: #FFFDFB; border: 1px solid rgba(248, 178, 41, .55);',
            '  box-shadow: 0 4px 12px -4px rgba(15, 23, 42, .35);',
            '  font-family: "Be Vietnam Pro", system-ui, sans-serif; font-size: 12px;',
            '  transition: box-shadow .18s ease, border-color .18s ease;',
            '}',
            '#' + PLAYER_ID + ':hover { border-color: #F8B229; box-shadow: 0 6px 16px -4px rgba(185, 28, 28, .42); }',
            '.xmas-btn {',
            '  display: inline-flex; align-items: center; justify-content: center;',
            '  width: 26px; height: 26px; border-radius: 999px; border: 0; cursor: pointer;',
            '  background: linear-gradient(135deg, #DC2626, #991B1B); color: #fff;',
            '  box-shadow: 0 1px 4px rgba(0, 0, 0, .3); flex-shrink: 0; transition: transform .15s ease;',
            '}',
            '.xmas-btn:hover { transform: scale(1.06); }',
            '.xmas-btn.is-waiting { animation: xmasPulse 2s ease-in-out infinite; }',
            '@keyframes xmasPulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(248, 178, 41, .6); } 50% { box-shadow: 0 0 0 5px rgba(248, 178, 41, 0); } }',
            '.xmas-trigger {',
            '  display: inline-flex; align-items: center; gap: 5px; border: 0; background: transparent;',
            '  color: #FFFBEB; padding: 0 2px; cursor: pointer; font-weight: 600; font-size: 12px; min-width: 0;',
            '}',
            '.xmas-bars { display: inline-flex; align-items: flex-end; gap: 1.5px; height: 11px; width: 10px; flex-shrink: 0; }',
            '.xmas-bars i { display: block; width: 2px; border-radius: 2px; background: #F8B229; height: 4px; }',
            '#' + PLAYER_ID + '.is-playing .xmas-bars i:nth-child(1) { animation: xmasBar .75s ease-in-out infinite; }',
            '#' + PLAYER_ID + '.is-playing .xmas-bars i:nth-child(2) { animation: xmasBar .55s ease-in-out .15s infinite; }',
            '#' + PLAYER_ID + '.is-playing .xmas-bars i:nth-child(3) { animation: xmasBar .85s ease-in-out .3s infinite; }',
            '@keyframes xmasBar { 0%, 100% { height: 3px; } 50% { height: 11px; } }',
            '.xmas-mini-name { max-width: 76px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
            '@media (max-width: 639px) { .xmas-mini-name { display: none; } }',
            /* Phần mở rộng: giãn ngang trên desktop, popover thả xuống trên mobile */
            '.xmas-drawer {',
            '  display: inline-flex; align-items: center; gap: 6px; overflow: hidden;',
            '  max-width: 0; opacity: 0; pointer-events: none;',
            '  transition: max-width .24s cubic-bezier(.2, .8, .2, 1), opacity .18s ease;',
            '}',
            '#' + PLAYER_ID + '.is-open .xmas-drawer { max-width: 240px; opacity: 1; pointer-events: auto; padding-left: 2px; }',
            '#' + PLAYER_ID + '.is-open .xmas-mini-name { display: none; }',
            '.xmas-marquee { width: 92px; overflow: hidden; white-space: nowrap; mask-image: linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent); -webkit-mask-image: linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent); }',
            '.xmas-marquee span { display: inline-block; padding-left: 100%; font-weight: 600; color: #FFFBEB; animation: xmasScroll 10s linear infinite; }',
            '@keyframes xmasScroll { from { transform: translateX(0); } to { transform: translateX(-100%); } }',
            '.xmas-ic-btn {',
            '  display: inline-flex; align-items: center; justify-content: center;',
            '  width: 24px; height: 24px; border-radius: 999px; border: 0; cursor: pointer;',
            '  background: rgba(255, 255, 255, .14); color: #FDE68A; flex-shrink: 0;',
            '}',
            '.xmas-ic-btn:hover { background: rgba(255, 255, 255, .24); color: #fff; }',
            '.xmas-vol { width: 62px; height: 4px; accent-color: #F8B229; cursor: pointer; flex-shrink: 0; }',
            '@media (max-width: 767px) {',
            '  .xmas-drawer {',
            '    position: fixed; top: 68px; right: 12px; z-index: 65;',
            '    max-width: calc(100vw - 24px) !important; padding: 8px 12px !important;',
            '    border-radius: 14px; background: rgba(20, 83, 45, .96);',
            '    border: 1px solid rgba(248, 178, 41, .55); box-shadow: 0 14px 32px rgba(15, 23, 42, .42);',
            '    transform: translateY(-6px); transition: opacity .18s ease, transform .18s ease;',
            '  }',
            '  #' + PLAYER_ID + ':not(.is-open) .xmas-drawer { opacity: 0; pointer-events: none; transform: translateY(-6px); }',
            '  #' + PLAYER_ID + '.is-open .xmas-drawer { opacity: 1; pointer-events: auto; transform: translateY(0); }',
            '  .xmas-marquee { width: 120px; }',
            '  .xmas-vol { width: 84px; }',
            '}',
            '.xmas-btn:focus-visible, .xmas-trigger:focus-visible, .xmas-ic-btn:focus-visible, .xmas-vol:focus-visible { outline: 2px solid #F8B229; outline-offset: 2px; }',
            '@media (prefers-reduced-motion: reduce) {',
            '  .xmas-btn.is-waiting, #' + PLAYER_ID + '.is-playing .xmas-bars i, .xmas-candy-bar, .xmas-bulb-a, .xmas-bulb-b, .xmas-marquee span { animation: none !important; }',
            '  .xmas-marquee span { padding-left: 0; }',
            '}'
        ].join('\n');
        var style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = css;
        document.head.appendChild(style);
    }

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
            if (links[j].getAttribute('href') === LOGO_DEFAULT) links[j].setAttribute('href', LOGO_NOEL);
        }
    }

    /* Hiệu ứng tuyết rơi 3 chiều (Depth of Field): ~42 hạt chia 3 lớp xa - giữa - tiền cảnh mờ */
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

        function makeFlake(randomY, depth) {
            /* depth: 0 = xa (nhỏ, chậm), 1 = giữa (vừa), 2 = gần (lớn, mờ bokeh) */
            var d = depth != null ? depth : (Math.random() < 0.45 ? 0 : (Math.random() < 0.78 ? 1 : 2));
            var r = d === 0 ? (1.1 + Math.random() * 0.8) : (d === 1 ? (2.1 + Math.random() * 1.3) : (4.8 + Math.random() * 2.8));
            var vy = d === 0 ? (14 + Math.random() * 9) : (d === 1 ? (24 + Math.random() * 14) : (38 + Math.random() * 18));
            return {
                d: d,
                x: Math.random() * width,
                y: randomY ? Math.random() * height : -12 - Math.random() * 30,
                r: r,
                vy: vy,
                vx: (Math.random() - 0.5) * (d === 2 ? 18 : 10),
                swayAmp: d === 0 ? (6 + Math.random() * 8) : (12 + Math.random() * 16),
                swayFreq: 0.35 + Math.random() * 0.75,
                phase: Math.random() * Math.PI * 2,
                alpha: d === 0 ? 0.55 : (d === 1 ? 0.78 : 0.65)
            };
        }

        function resize() {
            width = window.innerWidth;
            height = window.innerHeight;
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = Math.floor(width * dpr);
            canvas.height = Math.floor(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            var target = width < 640 ? 28 : 42;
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
            for (var i = 0; i < flakes.length; i++) {
                var f = flakes[i];
                f.y += f.vy * dt;
                f.x += (f.vx + Math.sin(t * f.swayFreq + f.phase) * f.swayAmp) * dt;
                if (f.y - f.r > height) {
                    f.y = -f.r - 6;
                    f.x = Math.random() * width;
                }
                if (f.x < -16) f.x = width + 16;
                else if (f.x > width + 16) f.x = -16;

                if (f.d === 2) {
                    /* Hạt tiền cảnh lớn, mờ nhẹ (bokeh Depth-of-Field), hiện rõ dịu trên cả nền sáng & tối */
                    var grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
                    grad.addColorStop(0, 'rgba(255, 255, 255, ' + f.alpha + ')');
                    grad.addColorStop(0.55, 'rgba(186, 230, 253, ' + (f.alpha * 0.45) + ')');
                    grad.addColorStop(1, 'rgba(186, 230, 253, 0)');
                    ctx.fillStyle = grad;
                    ctx.beginPath();
                    ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
                    ctx.fill();
                } else {
                    /* Hạt xa & giữa: tâm trắng tuyết + viền ánh băng mảnh để thấy nhẹ cả trên thẻ trắng */
                    ctx.globalAlpha = f.alpha;
                    ctx.fillStyle = '#FFFFFF';
                    ctx.beginPath();
                    ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
                    ctx.fill();
                    if (f.d === 1) {
                        ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
                        ctx.lineWidth = 0.6;
                        ctx.stroke();
                    }
                }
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

    var ICON_PLAY = '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.14v14l11-7-11-7z"/></svg>';
    var ICON_PAUSE = '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';
    var ICON_VOL = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>';
    var ICON_MUTE = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';
    var ICON_CLOSE = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';

    function cleanTrackName(name) {
        return String(name || 'Nhạc Noel').replace(/\.(mp3|wav|ogg)$/i, '').trim() || 'Nhạc Noel';
    }

    var playerNode = null;
    function attachPlayerToHeader() {
        if (!playerNode) return;
        var slot = document.getElementById('xmas-header-slot');
        if (slot && playerNode.parentNode !== slot) {
            slot.appendChild(playerNode);
        }
    }

    function createHeaderPlayer(musicUrl, musicName, defaultVol) {
        if (!musicUrl || playerNode) return;

        var pref = readPref(defaultVol);
        var trackTitle = cleanTrackName(musicName);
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

        var trigger = document.createElement('button');
        trigger.type = 'button';
        trigger.className = 'xmas-trigger';
        trigger.setAttribute('aria-expanded', 'false');
        trigger.title = trackTitle + ' · Bấm để mở rộng điều khiển nhạc';

        var bars = document.createElement('span');
        bars.className = 'xmas-bars';
        bars.setAttribute('aria-hidden', 'true');
        bars.innerHTML = '<i></i><i></i><i></i>';

        var miniName = document.createElement('span');
        miniName.className = 'xmas-mini-name';
        miniName.textContent = trackTitle;

        trigger.appendChild(bars);
        trigger.appendChild(miniName);

        var drawer = document.createElement('div');
        drawer.className = 'xmas-drawer';

        var marquee = document.createElement('div');
        marquee.className = 'xmas-marquee';
        var marqueeSpan = document.createElement('span');
        marqueeSpan.textContent = trackTitle;
        marquee.appendChild(marqueeSpan);

        var muteBtn = document.createElement('button');
        muteBtn.type = 'button';
        muteBtn.className = 'xmas-ic-btn';

        var volInput = document.createElement('input');
        volInput.type = 'range';
        volInput.className = 'xmas-vol';
        volInput.min = '0';
        volInput.max = '100';
        volInput.step = '1';
        volInput.value = String(Math.round((pref.muted ? 0 : pref.volume) * 100));
        volInput.setAttribute('aria-label', 'Âm lượng nhạc nền');

        var closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'xmas-ic-btn';
        closeBtn.innerHTML = ICON_CLOSE;
        closeBtn.setAttribute('aria-label', 'Thu gọn trình phát nhạc');
        closeBtn.title = 'Thu gọn';

        drawer.appendChild(marquee);
        drawer.appendChild(muteBtn);
        drawer.appendChild(volInput);
        drawer.appendChild(closeBtn);

        wrap.appendChild(playBtn);
        wrap.appendChild(trigger);
        wrap.appendChild(drawer);

        playerNode = wrap;
        attachPlayerToHeader();

        var waitingGesture = false;
        var open = false;
        var collapseTimer = 0;

        function setOpen(next) {
            open = !!next;
            wrap.classList.toggle('is-open', open);
            trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
            clearTimeout(collapseTimer);
            if (open) scheduleCollapse();
        }

        function scheduleCollapse() {
            clearTimeout(collapseTimer);
            collapseTimer = setTimeout(function () { setOpen(false); }, 4000);
        }

        wrap.addEventListener('mouseenter', function () {
            if (window.innerWidth >= 768) {
                clearTimeout(collapseTimer);
                setOpen(true);
                clearTimeout(collapseTimer);
            }
        });
        wrap.addEventListener('mouseleave', function () {
            if (open) scheduleCollapse();
        });
        wrap.addEventListener('pointerdown', function () {
            if (open) scheduleCollapse();
        }, { passive: true });

        trigger.addEventListener('click', function (e) {
            e.stopPropagation();
            setOpen(!open);
        });
        closeBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            setOpen(false);
        });
        document.addEventListener('pointerdown', function (e) {
            if (open && !wrap.contains(e.target)) setOpen(false);
        }, { passive: true });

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
                    waitingGesture = true;
                    window.addEventListener('pointerdown', onFirstGesture, { capture: true, passive: true });
                    window.addEventListener('keydown', onFirstGesture, { capture: true, passive: true });
                    renderState();
                });
            }
        }

        playBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            disarmGesture();
            if (audio.paused) {
                pref.wantPlay = true;
                if (audio.muted) {
                    audio.muted = false;
                    pref.muted = false;
                    if (audio.volume === 0) {
                        audio.volume = typeof defaultVol === 'number' && defaultVol > 0 ? defaultVol : 0.35;
                        pref.volume = audio.volume;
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
            if (open) scheduleCollapse();
        });

        muteBtn.addEventListener('click', function (e) {
            e.stopPropagation();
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
            scheduleCollapse();
        });

        volInput.addEventListener('input', function () {
            var v = Math.max(0, Math.min(1, Number(volInput.value) / 100));
            audio.volume = v;
            audio.muted = v === 0;
            pref.volume = v > 0 ? v : pref.volume;
            pref.muted = v === 0;
            savePref(pref);
            renderState();
            scheduleCollapse();
        });

        audio.addEventListener('play', renderState);
        audio.addEventListener('pause', renderState);
        renderState();
        tryAutoplay();
    }

    function watchDom() {
        swapLogos();
        attachPlayerToHeader();
        if (typeof MutationObserver === 'undefined') return;
        var scheduled = false;
        var mo = new MutationObserver(function () {
            if (scheduled) return;
            scheduled = true;
            requestAnimationFrame(function () {
                scheduled = false;
                swapLogos();
                attachPlayerToHeader();
            });
        });
        mo.observe(document.body || document.documentElement, { childList: true, subtree: true });
    }

    function activate(cfg) {
        if (!cfg || !cfg.enabled) return;
        document.documentElement.classList.add('fpass-xmas');
        injectStyles();
        var boot = function () {
            if (cfg.musicUrl) createHeaderPlayer(cfg.musicUrl, cfg.musicName, cfg.musicVolume);
            watchDom();
            startSnow();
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

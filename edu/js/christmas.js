/* FPass Christmas Edition V2 — Cozy Winter Study Space
   Dùng chung cho trang chủ (/) và /app. Chỉ kích hoạt khi Admin BẬT trong Christmas Control Center.
   Kiến trúc:
   - 2 hệ thống Theme Tokens riêng biệt: Eco (Winter Morning) & Obsidian (Midnight Christmas)
   - Không gian nền đa tầng: Atmospheric Base + Winter Silhouettes + Ambient Bokeh + Depth-of-Field Snow Canvas
   - Top Header Garland + Mini Music Player (thu gọn/mở rộng, marquee thông minh, Audio Ducking khi phát âm)
   - Christmas Card System (Snow Cap tự nhiên, Layered Surface), Candy-Cane Progress Bar, 3-Slot Timeline, Sidebar Edition
   - Micro-interactions (celebrate stars/snowflakes) & User Personalization + Auto Focus Mode */
(function (root) {
    'use strict';

    var MUSIC_KEY = 'fpass.xmas.music';
    var USER_KEY = 'fpass.xmas.user';
    var LOGO_DEFAULT = '/public/stickers/logo.png';
    var LOGO_NOEL = '/public/stickers/logo-noel.png';
    var STYLE_ID = 'fpass-xmas-style';
    var BG_ID = 'fpass-xmas-bg';
    var SNOW_ID = 'fpass-xmas-snow';
    var PLAYER_ID = 'fpass-xmas-player';
    var GARLAND_ID = 'fpass-xmas-garland';

    var state = {
        active: false,
        cfg: null,
        user: null,
        audio: null,
        playerNode: null,
        snowStop: null,
        duckTimer: 0,
        ducked: false,
        listeners: []
    };

    function readUserPrefs() {
        var def = { music: true, snow: true, reducedMotion: false, seasonalBg: true, focusMode: false };
        try {
            var raw = localStorage.getItem(USER_KEY);
            if (!raw) return def;
            var d = JSON.parse(raw);
            return {
                music: d.music !== false,
                snow: d.snow !== false,
                reducedMotion: d.reducedMotion === true,
                seasonalBg: d.seasonalBg !== false,
                focusMode: d.focusMode === true
            };
        } catch (e) {
            return def;
        }
    }

    function saveUserPrefs(u) {
        try { localStorage.setItem(USER_KEY, JSON.stringify(u)); } catch (e) {}
    }

    function readMusicPref(defaultVol) {
        var fallback = typeof defaultVol === 'number' && isFinite(defaultVol) ? Math.max(0, Math.min(1, defaultVol)) : 0.35;
        try {
            var raw = localStorage.getItem(MUSIC_KEY);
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

    function saveMusicPref(pref) {
        try { localStorage.setItem(MUSIC_KEY, JSON.stringify(pref)); } catch (e) {}
    }

    function notify() {
        for (var i = 0; i < state.listeners.length; i++) {
            try { state.listeners[i](); } catch (e) {}
        }
    }

    /* SVG tuyết đọng bất đối xứng tự nhiên (4-10px, có điểm nhô nhẹ & highlight) + nhánh lá thông tối giản */
    var SNOW_CAP_SVG = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 360 16' preserveAspectRatio='none'%3E%3Cpath d='M0 6 C22 1 42 12 68 7 C92 2 118 14 148 7 C176 1 206 11 236 6 C264 1 288 13 318 7 C338 3 350 8 360 5 L360 0 L0 0 Z' fill='%23FAFCFF'/%3E%3Cpath d='M0 3 C40 0 90 4 150 2 C210 0 280 4 360 2 L360 0 L0 0 Z' fill='%23FFFFFF'/%3E%3C/svg%3E\")";
    var HOLLY_SVG = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 28 24'%3E%3Cpath d='M13 12 C8 5 2 6 1 11 C4 11 6 13 8 15 C10 14 12 13 13 12 Z' fill='%2324543F' stroke='%23174D3B' stroke-width='1'/%3E%3Cpath d='M14 11 C17 4 24 4 27 8 C23 9 21 12 20 15 C17 14 15 13 14 11 Z' fill='%232D6A4F' stroke='%23174D3B' stroke-width='1'/%3E%3Ccircle cx='12.5' cy='12.5' r='2.9' fill='%23A51D2D'/%3E%3Ccircle cx='17' cy='13.5' r='2.7' fill='%23B72D40'/%3E%3Ccircle cx='14.5' cy='16.5' r='2.6' fill='%23C81E1E'/%3E%3Ccircle cx='11.7' cy='11.6' r='0.9' fill='%23FFE4AA'/%3E%3C/svg%3E\")";

    function injectStyles() {
        if (document.getElementById(STYLE_ID)) return;
        var css = [
            /* =========================================================================
               1. TWO DISTINCT CHRISTMAS THEME TOKEN SYSTEMS (Eco Morning vs Obsidian Midnight)
               ========================================================================= */
            'html.fpass-xmas {',
            '  --xmas-snow: #FAFCFF;',
            '  --xmas-frost: #E8EFF8;',
            '  --xmas-mist: #DCE6F1;',
            '  --xmas-burgundy: #A51D2D;',
            '  --xmas-burgundy-hover: #881523;',
            '  --xmas-pine: #24543F;',
            '  --xmas-gold: #D6B46A;',
            '  --xmas-ivory: #FFF7E8;',
            '  --xmas-ink: #172033;',
            '  --primary: var(--xmas-burgundy);',
            '  --primary-hover: var(--xmas-burgundy-hover);',
            '  --primary-soft: #FDF2F4;',
            '  --bg: var(--xmas-frost);',
            '  --surface: var(--xmas-snow);',
            '  --surface-2: #F1F6FC;',
            '  --border: var(--xmas-mist);',
            '  --ink: var(--xmas-ink);',
            '}',
            'html.fpass-xmas .app-root[data-tier="obsidian"] {',
            '  --xmas-midnight: #080F1C;',
            '  --xmas-obsidian: #101722;',
            '  --xmas-elevated: #172231;',
            '  --xmas-ruby: #B72D40;',
            '  --xmas-emerald: #174D3B;',
            '  --xmas-gold: #E7C780;',
            '  --xmas-warm: #FFE4AA;',
            '  --xmas-ink: #F1F4F8;',
            '}',

            /* =========================================================================
               2. IMMERSIVE MULTI-LAYER WINTER BACKGROUND (Layer 1-3)
               ========================================================================= */
            '#' + BG_ID + ' {',
            '  position: fixed; inset: 0; pointer-events: none !important; z-index: 0; overflow: hidden;',
            '  background: radial-gradient(960px 520px at 12% 0%, rgba(255, 247, 232, .85) 0%, rgba(255, 247, 232, 0) 60%),',
            '              radial-gradient(880px 560px at 88% 12%, rgba(220, 230, 241, .75) 0%, rgba(220, 230, 241, 0) 65%),',
            '              linear-gradient(180deg, #FAFCFF 0%, #E8EFF8 55%, #DCE6F1 100%);',
            '}',
            'html.fpass-xmas:has(.app-root[data-tier="obsidian"]) #' + BG_ID + ' {',
            '  background: radial-gradient(860px 480px at 14% 4%, rgba(23, 77, 59, .36) 0%, rgba(23, 77, 59, 0) 62%),',
            '              radial-gradient(740px 440px at 88% 10%, rgba(231, 199, 128, .12) 0%, rgba(231, 199, 128, 0) 58%),',
            '              linear-gradient(180deg, #080F1C 0%, #101722 58%, #0B1320 100%);',
            '}',
            'html.fpass-xmas.xmas-no-bg #' + BG_ID + ' { display: none !important; }',
            'html.fpass-xmas body, html.fpass-xmas .app-root { position: relative; }',
            'html.fpass-xmas .app-root:not([data-tier="obsidian"]) { background: transparent !important; }',
            '.xmas-sil-left, .xmas-sil-right {',
            '  position: absolute; bottom: -6px; width: min(320px, 38vw); height: auto;',
            '  opacity: .065; color: #24543F; pointer-events: none;',
            '}',
            '.xmas-sil-left { left: -12px; }',
            '.xmas-sil-right { right: -12px; transform: scaleX(-1); }',
            'html.fpass-xmas:has(.app-root[data-tier="obsidian"]) .xmas-sil-left,',
            'html.fpass-xmas:has(.app-root[data-tier="obsidian"]) .xmas-sil-right { color: #E7C780; opacity: .055; }',
            '.xmas-bokeh {',
            '  position: absolute; border-radius: 999px; pointer-events: none;',
            '  background: radial-gradient(circle, rgba(214, 180, 106, .34) 0%, rgba(214, 180, 106, 0) 70%);',
            '  animation: xmasBokeh 16s ease-in-out infinite alternate;',
            '}',
            'html.fpass-xmas:has(.app-root[data-tier="obsidian"]) .xmas-bokeh {',
            '  background: radial-gradient(circle, rgba(255, 228, 170, .24) 0%, rgba(255, 228, 170, 0) 70%);',
            '}',
            '@keyframes xmasBokeh { from { transform: translate3d(0, 0, 0) scale(1); opacity: .55; } to { transform: translate3d(8px, -10px, 0) scale(1.08); opacity: .88; } }',
            'html.fpass-xmas.xmas-minimal .xmas-bokeh, html.fpass-xmas.xmas-focus .xmas-bokeh { display: none; }',

            /* =========================================================================
               3. TOP HEADER — FROSTED GLASS, GARLAND & LOGO HOVER SPARKLE
               ========================================================================= */
            'html.fpass-xmas header.sticky {',
            '  background: rgba(250, 252, 255, .86) !important;',
            '  backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);',
            '  border-bottom: 1px solid rgba(214, 180, 106, .34) !important;',
            '}',
            'html.fpass-xmas .app-root[data-tier="obsidian"] header.sticky {',
            '  background: rgba(8, 15, 28, .88) !important;',
            '  border-bottom: 1px solid rgba(231, 199, 128, .26) !important;',
            '}',
            '#' + GARLAND_ID + ' {',
            '  position: absolute; left: 0; right: 0; bottom: -11px; width: 100%; height: 14px;',
            '  pointer-events: none !important; z-index: 48; overflow: visible;',
            '}',
            'html.fpass-xmas.xmas-no-lights #' + GARLAND_ID + ', html.fpass-xmas.xmas-focus #' + GARLAND_ID + ' { display: none !important; }',
            '@media (max-width: 639px) { #' + GARLAND_ID + ' .xmas-g-desk { display: none; } }',
            'html.fpass-xmas .xmas-g-a { animation: xmasTwinkle 3.4s ease-in-out infinite; }',
            'html.fpass-xmas .xmas-g-b { animation: xmasTwinkle 3.4s ease-in-out 1.7s infinite; }',
            '@keyframes xmasTwinkle { 0%, 100% { opacity: 1; } 50% { opacity: .48; } }',
            /* Logo FPass Noel: giữ nguyên tỷ lệ, ánh sáng nhẹ trên quả bông khi hover */
            'html.fpass-xmas img[data-fpass-noel="1"] { transition: filter .2s ease, transform .2s ease; }',
            'html.fpass-xmas img[data-fpass-noel="1"]:hover { filter: drop-shadow(0 0 8px rgba(255, 228, 170, .75)); }',

            /* =========================================================================
               4. OBSIDIAN BLACK & GOLD CHRISTMAS BADGE (One-time light sweep)
               ========================================================================= */
            'html.fpass-xmas .ob-chip {',
            '  position: relative; overflow: hidden;',
            '  background: linear-gradient(135deg, #0D1524 0%, #172231 100%) !important;',
            '  color: #FFE4AA !important;',
            '  box-shadow: inset 0 0 0 1px rgba(231, 199, 128, .55), 0 4px 14px -6px rgba(231, 199, 128, .45) !important;',
            '}',
            'html.fpass-xmas .ob-chip svg { color: #E7C780 !important; }',
            'html.fpass-xmas .ob-chip::after {',
            '  content: ""; position: absolute; inset: 0; pointer-events: none;',
            '  background: linear-gradient(110deg, transparent 20%, rgba(255, 228, 170, .38) 50%, transparent 80%);',
            '  transform: translateX(-120%); animation: xmasSweep 1.3s ease-out .5s 1 forwards;',
            '}',
            '@keyframes xmasSweep { from { transform: translateX(-120%); } to { transform: translateX(130%); } }',

            /* =========================================================================
               5. CHRISTMAS HERO GREETING
               ========================================================================= */
            '.xmas-hero-msg { display: none; }',
            'html.fpass-xmas .xmas-hero-msg {',
            '  display: inline-flex; align-items: center; gap: 6px; margin-top: 4px;',
            '  font-size: 12.5px; font-weight: 500; color: var(--xmas-pine);',
            '}',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .xmas-hero-msg { color: #E7C780; }',
            'html.fpass-xmas .hero-bg {',
            '  background: radial-gradient(900px 440px at 14% -8%, rgba(255, 247, 232, .85) 0%, rgba(255, 247, 232, 0) 60%),',
            '              radial-gradient(760px 400px at 90% 10%, rgba(36, 84, 63, .09) 0%, rgba(36, 84, 63, 0) 60%),',
            '              radial-gradient(620px 320px at 45% 0%, rgba(165, 29, 45, .07) 0%, rgba(165, 29, 45, 0) 60%);',
            '}',
            'html.fpass-xmas .cta-main {',
            '  background: linear-gradient(135deg, #A51D2D 0%, #881523 100%);',
            '  box-shadow: 0 10px 24px -10px rgba(165, 29, 45, .52), 0 0 0 1px rgba(214, 180, 106, .35) inset;',
            '}',

            /* =========================================================================
               6. CHRISTMAS CARD SYSTEM — LAYERED DEPTH + NATURAL SNOW CAP
               ========================================================================= */
            'html.fpass-xmas .app-root:not([data-tier="obsidian"]) .card {',
            '  background: var(--xmas-snow); border-color: var(--xmas-mist);',
            '  box-shadow: 0 1px 2px rgba(23, 32, 51, .05), 0 14px 32px -22px rgba(23, 32, 51, .22), inset 0 1px 0 rgba(255, 255, 255, .92);',
            '}',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .card {',
            '  box-shadow: 0 1px 2px rgba(0, 0, 0, .35), 0 18px 38px -22px rgba(0, 0, 0, .65), inset 0 1px 0 rgba(231, 199, 128, .16);',
            '}',
            'html.fpass-xmas:not(.xmas-no-snowcaps) .xmas-snow-card { position: relative; overflow: visible !important; }',
            'html.fpass-xmas:not(.xmas-no-snowcaps) .xmas-snow-card::before {',
            '  content: ""; position: absolute; left: 10px; right: 10px; top: -4px; height: 11px;',
            '  background-image: ' + SNOW_CAP_SVG + '; background-size: 100% 100%; background-repeat: no-repeat;',
            '  filter: drop-shadow(0 2px 3px rgba(100, 116, 139, .18));',
            '  pointer-events: none; z-index: 6; border-radius: 999px 999px 0 0;',
            '}',
            'html.fpass-xmas .xmas-holly-btn { position: relative; overflow: visible !important; }',
            'html.fpass-xmas:not(.xmas-minimal) .xmas-holly-btn::after {',
            '  content: ""; position: absolute; top: -9px; right: -8px; width: 23px; height: 20px;',
            '  background-image: ' + HOLLY_SVG + '; background-size: contain; background-repeat: no-repeat;',
            '  pointer-events: none; filter: drop-shadow(0 2px 3px rgba(15, 23, 42, .22));',
            '}',

            /* =========================================================================
               7. PET WINTER WONDERLAND & READABILITY PROTECTION
               ========================================================================= */
            /* Eco Default Seasonal Background (chỉ áp khi user KHÔNG dùng ảnh nền riêng .has-photo) */
            'html.fpass-xmas:not(.xmas-no-bg) .app-root:not([data-tier="obsidian"]) .cmd-card:not(.has-photo) {',
            '  background: radial-gradient(520px 260px at 85% 15%, rgba(255, 247, 232, .22) 0%, rgba(255, 247, 232, 0) 65%),',
            '              linear-gradient(140deg, #173F30 0%, #24543F 50%, #7C1927 100%);',
            '  box-shadow: 0 24px 44px -22px rgba(23, 63, 48, .55), 0 0 0 1px rgba(214, 180, 106, .4) inset;',
            '}',
            /* Obsidian Default Seasonal Background — Cozy Midnight Study Room */
            'html.fpass-xmas:not(.xmas-no-bg) .app-root[data-tier="obsidian"] .cmd-card:not(.has-photo) {',
            '  background: radial-gradient(480px 240px at 82% 18%, rgba(255, 228, 170, .14) 0%, rgba(255, 228, 170, 0) 62%),',
            '              linear-gradient(145deg, #080F1C 0%, #101E2E 52%, #174D3B 100%);',
            '  box-shadow: 0 24px 48px -20px rgba(0, 0, 0, .75), 0 0 0 1px rgba(231, 199, 128, .32) inset;',
            '}',
            /* Readability protection: nút CTA trên FocusCard luôn tương phản cao WCAG AA+ */
            'html.fpass-xmas .cmd-go {',
            '  background: #FAFCFF !important; color: #172033 !important;',
            '  box-shadow: 0 8px 20px -10px rgba(0, 0, 0, .55), 0 0 0 1px rgba(214, 180, 106, .35) inset;',
            '  transition: transform .18s ease, box-shadow .18s ease;',
            '}',
            'html.fpass-xmas .cmd-go:hover { transform: translateY(-1.5px); }',
            'html.fpass-xmas .cmd-go:active { transform: scale(0.98); }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .cmd-go { background: #E7C780 !important; color: #080F1C !important; }',
            'html.fpass-xmas .btn-primary { transition: transform .18s ease, box-shadow .18s ease, background-color .18s ease; }',
            'html.fpass-xmas .btn-primary:hover { transform: translateY(-1px); }',
            'html.fpass-xmas .btn-primary:active { transform: scale(0.98); }',
            /* Dây đèn ấm trong FocusCard */
            '.xmas-fairy-lights { display: none; }',
            'html.fpass-xmas:not(.xmas-no-lights):not(.xmas-focus) .xmas-fairy-lights {',
            '  display: block; position: absolute; top: 0; left: 0; right: 0; height: 34px;',
            '  width: 100%; pointer-events: none; z-index: 8; opacity: .9;',
            '}',
            'html.fpass-xmas .xmas-bulb-a { animation: xmasTwinkle 2.8s ease-in-out infinite; }',
            'html.fpass-xmas .xmas-bulb-b { animation: xmasTwinkle 2.8s ease-in-out 1.4s infinite; }',
            /* Phụ kiện Pet (khăn quàng đỏ) */
            '.xmas-pet-scarf { display: none; }',
            'html.fpass-xmas:not(.xmas-no-pet) .xmas-pet-scarf { display: inline; }',

            /* =========================================================================
               8. CANDY CANE PROGRESS BAR & 3-SLOT LEARNING TIMELINE
               ========================================================================= */
            'html.fpass-xmas .xmas-candy-bar {',
            '  background: repeating-linear-gradient(-45deg, #A51D2D 0px, #A51D2D 6px, #FFF7E8 6px, #FFF7E8 11px) !important;',
            '  background-size: 24px 24px !important;',
            '  transition: width .45s cubic-bezier(.2, .8, .2, 1);',
            '}',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .xmas-candy-bar {',
            '  background: repeating-linear-gradient(-45deg, #B72D40 0px, #B72D40 6px, #E7C780 6px, #E7C780 11px) !important;',
            '}',
            /* Animation sọc chỉ chạy ngắn khi tiến trình mới cập nhật, không chạy liên tục cả ngày */
            'html.fpass-xmas .xmas-candy-bar.is-moving { animation: xmasCandy 1.4s linear 2; }',
            '@keyframes xmasCandy { from { background-position: 0 0; } to { background-position: 24px 0; } }',
            /* Timeline 3 ca học */
            'html.fpass-xmas .slot-node:not(.is-done):not(.is-now) .slot-dot {',
            '  background: rgba(232, 239, 248, .18); color: #E8EFF8; box-shadow: 0 0 0 2px rgba(232, 239, 248, .25);',
            '}',
            'html.fpass-xmas .slot-node.is-now .slot-dot {',
            '  background: #FFF7E8; color: #A51D2D; box-shadow: 0 0 0 3px rgba(214, 180, 106, .75);',
            '}',
            'html.fpass-xmas .slot-node.is-done .slot-dot {',
            '  background: linear-gradient(135deg, #E7C780, #D6B46A); color: #172033; box-shadow: 0 0 0 3px rgba(231, 199, 128, .35);',
            '}',
            /* Streak badge glow tinh tế */
            'html.fpass-xmas .xmas-streak-glow {',
            '  display: inline-flex; align-items: center; gap: 3px; padding: 1px 8px; border-radius: 999px;',
            '  background: rgba(214, 180, 106, .16); border: 1px solid rgba(214, 180, 106, .52); color: #7C5310;',
            '}',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .xmas-streak-glow { color: #FFE4AA; background: rgba(231, 199, 128, .15); border-color: rgba(231, 199, 128, .42); }',
            'html.fpass-xmas .ticket-streak, html.fpass-xmas .stat-pill.is-streak.is-on {',
            '  box-shadow: 0 0 0 1px rgba(214, 180, 106, .55) inset, 0 4px 12px -4px rgba(214, 180, 106, .45) !important;',
            '}',

            /* =========================================================================
               9. SIDEBAR CHRISTMAS EDITION
               ========================================================================= */
            'html.fpass-xmas .app-side:not([data-tier="obsidian"]) {',
            '  background: linear-gradient(180deg, rgba(250, 252, 255, .92) 0%, rgba(232, 239, 248, .85) 100%);',
            '  border-right-color: var(--xmas-mist);',
            '}',
            'html.fpass-xmas .app-side:not([data-tier="obsidian"]) .side-link[aria-current="page"] {',
            '  background: #FDF2F4; color: #A51D2D; box-shadow: 0 1px 2px rgba(165, 29, 45, .08);',
            '}',
            'html.fpass-xmas .app-side:not([data-tier="obsidian"]) .side-link[aria-current="page"] svg { color: #A51D2D; }',
            'html.fpass-xmas .app-side:not([data-tier="obsidian"]) .side-link[aria-current="page"]::before { background: #A51D2D; }',
            'html.fpass-xmas .app-side[data-tier="obsidian"] .side-link[aria-current="page"] {',
            '  background: rgba(23, 77, 59, .38); color: #FFE4AA;',
            '}',
            'html.fpass-xmas .app-side[data-tier="obsidian"] .side-link[aria-current="page"]::before { background: #E7C780; }',
            '.xmas-side-foot { display: none; }',
            'html.fpass-xmas .xmas-side-foot {',
            '  display: flex; align-items: center; gap: 6px; margin-top: auto; padding: 14px 12px 4px;',
            '  font-size: 11px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase;',
            '  color: rgba(36, 84, 63, .62); pointer-events: none; user-select: none;',
            '}',
            'html.fpass-xmas .app-side[data-tier="obsidian"] .xmas-side-foot { color: rgba(231, 199, 128, .55); }',

            /* =========================================================================
               10. DEPTH-OF-FIELD SNOW CANVAS & AUTO FOCUS MODE
               ========================================================================= */
            '#' + SNOW_ID + ' {',
            '  position: fixed; inset: 0; width: 100%; height: 100%;',
            '  pointer-events: none !important; z-index: 60;',
            '}',
            'body:has(.eos-shell) #' + SNOW_ID + ', body:has(.eos-shell) #' + PLAYER_ID + ', body:has(.eos-shell) #' + GARLAND_ID + ' { display: none !important; }',
            'html.fpass-xmas.xmas-focus #' + SNOW_ID + ' { opacity: .2; }',

            /* =========================================================================
               11. TOP HEADER MINI MUSIC PLAYER (Collapsed Pill -> Smooth Expand / Mobile Popover)
               ========================================================================= */
            '.xmas-header-slot { display: inline-flex; align-items: center; flex-shrink: 0; position: relative; }',
            '#' + PLAYER_ID + ' {',
            '  position: relative; display: inline-flex; align-items: center; gap: 5px;',
            '  height: 34px; padding: 0 8px 0 4px; border-radius: 999px;',
            '  background: rgba(250, 252, 255, .92); color: #172033;',
            '  border: 1px solid rgba(214, 180, 106, .58);',
            '  box-shadow: 0 2px 10px -4px rgba(23, 32, 51, .16);',
            '  font-family: "Be Vietnam Pro", system-ui, sans-serif; font-size: 12px;',
            '  transition: box-shadow .18s ease, border-color .18s ease;',
            '}',
            'html.fpass-xmas .app-root[data-tier="obsidian"] #' + PLAYER_ID + ' {',
            '  background: rgba(16, 23, 34, .92); color: #F1F4F8;',
            '  border-color: rgba(231, 199, 128, .48); box-shadow: 0 4px 14px -4px rgba(0, 0, 0, .45);',
            '}',
            '#' + PLAYER_ID + ':hover { border-color: var(--xmas-gold); }',
            '.xmas-btn {',
            '  display: inline-flex; align-items: center; justify-content: center;',
            '  width: 26px; height: 26px; border-radius: 999px; border: 0; cursor: pointer;',
            '  background: #A51D2D; color: #fff; flex-shrink: 0; transition: transform .15s ease, background-color .15s ease;',
            '}',
            '.xmas-btn:hover { background: #881523; transform: scale(1.05); }',
            '.xmas-btn.is-waiting { animation: xmasPulse 2.2s ease-in-out infinite; }',
            '@keyframes xmasPulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(214, 180, 106, .55); } 50% { box-shadow: 0 0 0 5px rgba(214, 180, 106, 0); } }',
            '.xmas-trigger {',
            '  display: inline-flex; align-items: center; gap: 5px; border: 0; background: transparent;',
            '  color: inherit; padding: 0 2px; cursor: pointer; font-weight: 600; font-size: 12px; min-width: 0;',
            '}',
            '.xmas-bars { display: inline-flex; align-items: flex-end; gap: 1.5px; height: 11px; width: 13px; flex-shrink: 0; }',
            '.xmas-bars i { display: block; width: 2px; border-radius: 2px; background: #A51D2D; height: 4px; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .xmas-bars i { background: #E7C780; }',
            '#' + PLAYER_ID + '.is-playing .xmas-bars i:nth-child(1) { animation: xmasBar .78s ease-in-out infinite; }',
            '#' + PLAYER_ID + '.is-playing .xmas-bars i:nth-child(2) { animation: xmasBar .56s ease-in-out .12s infinite; }',
            '#' + PLAYER_ID + '.is-playing .xmas-bars i:nth-child(3) { animation: xmasBar .88s ease-in-out .24s infinite; }',
            '#' + PLAYER_ID + '.is-playing .xmas-bars i:nth-child(4) { animation: xmasBar .66s ease-in-out .36s infinite; }',
            '@keyframes xmasBar { 0%, 100% { height: 3px; } 50% { height: 11px; } }',
            '.xmas-mini-name { max-width: 78px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
            '@media (max-width: 639px) { .xmas-mini-name { display: none; } }',
            '.xmas-drawer {',
            '  display: inline-flex; align-items: center; gap: 6px; overflow: hidden;',
            '  max-width: 0; opacity: 0; pointer-events: none;',
            '  transition: max-width .24s cubic-bezier(.2, .8, .2, 1), opacity .18s ease;',
            '}',
            '#' + PLAYER_ID + '.is-open .xmas-drawer { max-width: 280px; opacity: 1; pointer-events: auto; padding-left: 2px; }',
            '#' + PLAYER_ID + '.is-open .xmas-mini-name { display: none; }',
            '.xmas-marquee { width: 100px; overflow: hidden; white-space: nowrap; }',
            '.xmas-marquee span { display: inline-block; font-weight: 600; }',
            '.xmas-marquee.is-overflow { mask-image: linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent); -webkit-mask-image: linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent); }',
            '.xmas-marquee.is-overflow span { padding-left: 100%; animation: xmasScroll 11s linear infinite; }',
            '@keyframes xmasScroll { from { transform: translateX(0); } to { transform: translateX(-100%); } }',
            '.xmas-ic-btn {',
            '  display: inline-flex; align-items: center; justify-content: center;',
            '  width: 24px; height: 24px; border-radius: 999px; border: 0; cursor: pointer;',
            '  background: rgba(23, 32, 51, .07); color: #24543F; flex-shrink: 0;',
            '}',
            '.xmas-ic-btn:hover { background: rgba(23, 32, 51, .14); }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .xmas-ic-btn { background: rgba(255, 255, 255, .1); color: #FFE4AA; }',
            '.xmas-vol { width: 60px; height: 4px; accent-color: #A51D2D; cursor: pointer; flex-shrink: 0; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .xmas-vol { accent-color: #E7C780; }',
            '.xmas-pct { font-size: 11px; font-weight: 700; min-width: 28px; text-align: right; opacity: .78; font-variant-numeric: tabular-nums; }',
            '@media (max-width: 767px) {',
            '  .xmas-drawer {',
            '    position: fixed; top: 68px; right: 12px; z-index: 65;',
            '    max-width: calc(100vw - 24px) !important; padding: 9px 12px !important;',
            '    border-radius: 14px; background: rgba(250, 252, 255, .98); color: #172033;',
            '    border: 1px solid rgba(214, 180, 106, .58); box-shadow: 0 14px 32px rgba(15, 23, 42, .25);',
            '    transform: translateY(-6px); transition: opacity .18s ease, transform .18s ease;',
            '  }',
            '  html.fpass-xmas:has(.app-root[data-tier="obsidian"]) .xmas-drawer { background: rgba(16, 23, 34, .97); color: #F1F4F8; border-color: rgba(231, 199, 128, .48); }',
            '  #' + PLAYER_ID + ':not(.is-open) .xmas-drawer { opacity: 0; pointer-events: none; transform: translateY(-6px); }',
            '  #' + PLAYER_ID + '.is-open .xmas-drawer { opacity: 1; pointer-events: auto; transform: translateY(0); }',
            '  .xmas-marquee { width: 116px; }',
            '  .xmas-vol { width: 78px; }',
            '}',

            /* =========================================================================
               12. CELEBRATION MICRO-INTERACTION PARTICLES (600-800ms burst)
               ========================================================================= */
            '.xmas-spark { position: fixed; pointer-events: none; z-index: 95; font-size: 13px; will-change: transform, opacity; animation: xmasBurst 760ms cubic-bezier(.16, 1, .3, 1) forwards; }',
            '@keyframes xmasBurst { 0% { opacity: 1; transform: translate(0, 0) scale(.6); } 70% { opacity: .95; } 100% { opacity: 0; transform: translate(var(--dx), var(--dy)) scale(1.15) rotate(var(--rot)); } }',

            /* Reduced motion & user reducedMotion */
            '@media (prefers-reduced-motion: reduce) {',
            '  .xmas-btn.is-waiting, #' + PLAYER_ID + '.is-playing .xmas-bars i, .xmas-candy-bar, .xmas-bulb-a, .xmas-bulb-b, .xmas-g-a, .xmas-g-b, .xmas-bokeh, .xmas-marquee span, .ob-chip::after { animation: none !important; }',
            '  .xmas-marquee.is-overflow span { padding-left: 0; }',
            '}',
            'html.fpass-xmas.xmas-reduced * { animation-duration: 0.001ms !important; animation-iteration-count: 1 !important; }'
        ].join('\n');
        var style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = css;
        document.head.appendChild(style);
    }

    /* Layer 1-3 Background DOM (Atmospheric + Winter Pine Silhouettes + Subtle Champagne Bokeh) */
    function mountBackground() {
        if (document.getElementById(BG_ID)) return;
        var bg = document.createElement('div');
        bg.id = BG_ID;
        bg.setAttribute('aria-hidden', 'true');
        var pineSvg = '<svg viewBox="0 0 260 220" fill="currentColor" aria-hidden="true">' +
            '<path d="M52 220 L52 178 L18 178 L46 132 L26 132 L54 88 L38 88 L64 42 L90 88 L74 88 L102 132 L82 132 L110 178 L76 178 L76 220 Z"/>' +
            '<path d="M138 220 L138 190 L110 190 L134 152 L118 152 L144 114 L130 114 L152 76 L174 114 L160 114 L186 152 L170 152 L194 190 L166 190 L166 220 Z" opacity=".75"/>' +
            '<path d="M206 220 L206 198 L188 198 L206 168 L194 168 L214 136 L234 168 L222 168 L240 198 L222 198 L222 220 Z" opacity=".55"/>' +
            '</svg>';
        bg.innerHTML =
            '<span class="xmas-bokeh" style="width:220px;height:220px;top:6%;left:4%;animation-delay:0s"></span>' +
            '<span class="xmas-bokeh" style="width:180px;height:180px;top:14%;right:6%;animation-delay:3s"></span>' +
            '<span class="xmas-bokeh" style="width:120px;height:120px;top:52%;left:8%;animation-delay:6s"></span>' +
            '<span class="xmas-bokeh" style="width:140px;height:140px;bottom:16%;right:10%;animation-delay:9s"></span>' +
            '<div class="xmas-sil-left">' + pineSvg + '</div>' +
            '<div class="xmas-sil-right">' + pineSvg + '</div>';
        document.body.insertBefore(bg, document.body.firstChild);
    }

    /* Delicate Christmas Garland along bottom edge of Top Header (zero extra header height) */
    function mountGarland() {
        var header = document.querySelector('header.sticky');
        if (!header || document.getElementById(GARLAND_ID)) return;
        var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('id', GARLAND_ID);
        svg.setAttribute('viewBox', '0 0 1200 18');
        svg.setAttribute('preserveAspectRatio', 'none');
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('focusable', 'false');
        svg.innerHTML =
            '<path d="M0 1 Q100 13 200 2 Q300 13 400 2 Q500 13 600 2 Q700 13 800 2 Q900 13 1000 2 Q1100 13 1200 1" fill="none" stroke="rgba(214,180,106,0.45)" stroke-width="1"/>' +
            '<g class="xmas-g-a">' +
            '<circle cx="100" cy="8" r="2.6" fill="#FFE4AA"/><circle cx="300" cy="8" r="2.6" fill="#E7C780"/>' +
            '<circle cx="500" cy="8" r="2.5" fill="#B72D40" class="xmas-g-desk"/><circle cx="700" cy="8" r="2.6" fill="#FFE4AA"/>' +
            '<circle cx="900" cy="8" r="2.5" fill="#24543F" class="xmas-g-desk"/><circle cx="1100" cy="8" r="2.6" fill="#E7C780"/>' +
            '</g>' +
            '<g class="xmas-g-b">' +
            '<circle cx="200" cy="4" r="2.2" fill="#E7C780" class="xmas-g-desk"/><circle cx="400" cy="4" r="2.3" fill="#FFE4AA"/>' +
            '<circle cx="600" cy="4" r="2.4" fill="#FFE4AA"/><circle cx="800" cy="4" r="2.3" fill="#E7C780" class="xmas-g-desk"/>' +
            '<circle cx="1000" cy="4" r="2.3" fill="#B72D40"/>' +
            '</g>';
        header.appendChild(svg);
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

    /* Layer 4 — Depth-of-Field Snow Canvas (30-45 desktop, 12-20 mobile, scaled by intensity) */
    function startSnow() {
        stopSnow();
        if (!state.active || !state.cfg || !state.cfg.snow || !state.user || !state.user.snow || state.user.reducedMotion) return;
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
        var mult = state.cfg.intensity === 'minimal' ? 0.55 : (state.cfg.intensity === 'immersive' ? 1.15 : 0.9);

        function makeFlake(randomY) {
            var roll = Math.random();
            var d = roll < 0.48 ? 0 : (roll < 0.86 ? 1 : 2);
            var r = d === 0 ? (1.0 + Math.random() * 0.9) : (d === 1 ? (2.1 + Math.random() * 1.4) : (5.0 + Math.random() * 2.6));
            var vy = d === 0 ? (13 + Math.random() * 9) : (d === 1 ? (23 + Math.random() * 13) : (36 + Math.random() * 16));
            return {
                d: d,
                x: Math.random() * width,
                y: randomY ? Math.random() * height : -14 - Math.random() * 30,
                r: r,
                vy: vy,
                vx: (Math.random() - 0.5) * (d === 2 ? 16 : 9) + (d === 0 ? 3 : 6),
                swayAmp: d === 0 ? (5 + Math.random() * 7) : (10 + Math.random() * 14),
                swayFreq: 0.32 + Math.random() * 0.7,
                phase: Math.random() * Math.PI * 2,
                alpha: d === 0 ? 0.45 : (d === 1 ? 0.72 : 0.58)
            };
        }

        function resize() {
            width = window.innerWidth;
            height = window.innerHeight;
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = Math.floor(width * dpr);
            canvas.height = Math.floor(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            var base = width < 640 ? 16 : 38;
            var target = Math.max(10, Math.min(45, Math.round(base * mult)));
            while (flakes.length < target) flakes.push(makeFlake(true));
            if (flakes.length > target) flakes.length = target;
        }

        resize();
        var resizeTimer = 0;
        var onResize = function () { clearTimeout(resizeTimer); resizeTimer = setTimeout(resize, 150); };
        window.addEventListener('resize', onResize, { passive: true });

        var rafId = 0;
        var alive = true;
        var last = performance.now();

        function tick(now) {
            if (!alive || document.hidden) { rafId = 0; return; }
            var dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
            last = now;
            var t = now / 1000;
            var focus = state.user && state.user.focusMode;

            ctx.clearRect(0, 0, width, height);
            for (var i = 0; i < flakes.length; i++) {
                var f = flakes[i];
                if (focus && f.d === 2) continue;
                f.y += f.vy * dt;
                f.x += (f.vx + Math.sin(t * f.swayFreq + f.phase) * f.swayAmp) * dt;
                if (f.y - f.r > height) { f.y = -f.r - 6; f.x = Math.random() * width; }
                if (f.x < -16) f.x = width + 16;
                else if (f.x > width + 16) f.x = -16;

                if (f.d === 2) {
                    var grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
                    grad.addColorStop(0, 'rgba(255, 255, 255, ' + f.alpha + ')');
                    grad.addColorStop(0.55, 'rgba(186, 230, 253, ' + (f.alpha * 0.42) + ')');
                    grad.addColorStop(1, 'rgba(186, 230, 253, 0)');
                    ctx.fillStyle = grad;
                    ctx.beginPath();
                    ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
                    ctx.fill();
                } else {
                    ctx.globalAlpha = f.alpha;
                    ctx.fillStyle = '#FFFFFF';
                    ctx.beginPath();
                    ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
                    ctx.fill();
                    if (f.d === 1) {
                        ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
                        ctx.lineWidth = 0.55;
                        ctx.stroke();
                    }
                }
            }
            ctx.globalAlpha = 1;
            rafId = requestAnimationFrame(tick);
        }

        var onVis = function () {
            if (!document.hidden && alive && !rafId) {
                last = performance.now();
                rafId = requestAnimationFrame(tick);
            }
        };
        document.addEventListener('visibilitychange', onVis);
        rafId = requestAnimationFrame(tick);

        state.snowStop = function () {
            alive = false;
            if (rafId) cancelAnimationFrame(rafId);
            clearTimeout(resizeTimer);
            window.removeEventListener('resize', onResize);
            document.removeEventListener('visibilitychange', onVis);
            if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
        };
    }

    function stopSnow() {
        if (state.snowStop) {
            state.snowStop();
            state.snowStop = null;
        }
    }

    var ICON_PLAY = '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.14v14l11-7-11-7z"/></svg>';
    var ICON_PAUSE = '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';
    var ICON_VOL = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>';
    var ICON_MUTE = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';
    var ICON_CLOSE = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';

    function cleanTrackName(name) {
        return String(name || 'Nhạc Noel').replace(/\.(mp3|wav|ogg)$/i, '').trim() || 'Nhạc Noel';
    }

    function attachPlayerToHeader() {
        if (!state.playerNode) return;
        var slot = document.getElementById('xmas-header-slot');
        if (slot && state.playerNode.parentNode !== slot) {
            slot.appendChild(state.playerNode);
        }
    }

    /* Audio Ducking: giảm nhạc nền xuống 20% khi phát âm từ vựng / AI Voice, sau đó tăng mượt trở lại */
    function duck(durationMs) {
        var audio = state.audio;
        if (!audio || audio.paused || audio.muted) return;
        clearTimeout(state.duckTimer);
        if (!state.ducked) {
            state.ducked = true;
            var pref = readMusicPref(state.cfg && state.cfg.musicVolume);
            audio.volume = Math.max(0.04, pref.volume * 0.2);
        }
        state.duckTimer = setTimeout(unduck, Math.max(1200, Math.min(8000, Number(durationMs) || 2200)));
    }

    function unduck() {
        clearTimeout(state.duckTimer);
        var audio = state.audio;
        if (!audio || !state.ducked) return;
        state.ducked = false;
        var pref = readMusicPref(state.cfg && state.cfg.musicVolume);
        var target = pref.muted ? 0 : pref.volume;
        var start = audio.volume;
        var t0 = performance.now();
        var ramp = function (now) {
            if (state.ducked || !state.audio) return;
            var p = Math.min(1, (now - t0) / 420);
            audio.volume = start + (target - start) * p;
            if (p < 1) requestAnimationFrame(ramp);
        };
        requestAnimationFrame(ramp);
    }

    function createHeaderPlayer(musicUrl, musicName, defaultVol) {
        if (!musicUrl || state.playerNode || (state.user && !state.user.music)) return;

        var pref = readMusicPref(defaultVol);
        var trackTitle = cleanTrackName(musicName);
        var audio = document.createElement('audio');
        audio.src = musicUrl;
        audio.loop = true;
        audio.preload = 'auto';
        audio.volume = pref.volume;
        audio.muted = pref.muted;
        state.audio = audio;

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
        bars.innerHTML = '<i></i><i></i><i></i><i></i>';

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

        var pct = document.createElement('span');
        pct.className = 'xmas-pct';
        pct.textContent = volInput.value + '%';

        var closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'xmas-ic-btn';
        closeBtn.innerHTML = ICON_CLOSE;
        closeBtn.setAttribute('aria-label', 'Thu gọn trình phát nhạc');
        closeBtn.title = 'Thu gọn';

        drawer.appendChild(marquee);
        drawer.appendChild(muteBtn);
        drawer.appendChild(volInput);
        drawer.appendChild(pct);
        drawer.appendChild(closeBtn);

        wrap.appendChild(playBtn);
        wrap.appendChild(trigger);
        wrap.appendChild(drawer);

        state.playerNode = wrap;
        attachPlayerToHeader();

        var waitingGesture = false;
        var open = false;
        var dragging = false;
        var collapseTimer = 0;

        function checkOverflow() {
            marquee.classList.remove('is-overflow');
            if (marqueeSpan.scrollWidth > marquee.clientWidth + 4) marquee.classList.add('is-overflow');
        }

        function setOpen(next) {
            open = !!next;
            wrap.classList.toggle('is-open', open);
            trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
            clearTimeout(collapseTimer);
            if (open) {
                requestAnimationFrame(checkOverflow);
                scheduleCollapse();
            }
        }

        function scheduleCollapse() {
            clearTimeout(collapseTimer);
            if (dragging || wrap.contains(document.activeElement)) return;
            collapseTimer = setTimeout(function () {
                if (!dragging && !wrap.contains(document.activeElement)) setOpen(false);
            }, 4000);
        }

        wrap.addEventListener('mouseenter', function () {
            if (window.innerWidth >= 768) { clearTimeout(collapseTimer); setOpen(true); clearTimeout(collapseTimer); }
        });
        wrap.addEventListener('mouseleave', function () { if (open) scheduleCollapse(); });
        wrap.addEventListener('focusin', function () { clearTimeout(collapseTimer); });
        wrap.addEventListener('focusout', function () { if (open) scheduleCollapse(); });
        volInput.addEventListener('pointerdown', function () { dragging = true; clearTimeout(collapseTimer); });
        window.addEventListener('pointerup', function () { if (dragging) { dragging = false; if (open) scheduleCollapse(); } }, { passive: true });

        trigger.addEventListener('click', function (e) { e.stopPropagation(); setOpen(!open); });
        closeBtn.addEventListener('click', function (e) { e.stopPropagation(); setOpen(false); });
        document.addEventListener('pointerdown', function (e) { if (open && !wrap.contains(e.target)) setOpen(false); }, { passive: true });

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
            pct.textContent = volInput.value + '%';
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
            if (pref.wantPlay && audio.paused) audio.play().then(renderState).catch(function () {});
        }

        function tryAutoplay() {
            if (!pref.wantPlay) { renderState(); return; }
            var p = audio.play();
            if (p && typeof p.then === 'function') {
                p.then(function () { disarmGesture(); renderState(); }).catch(function () {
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
                saveMusicPref(pref);
                audio.play().then(renderState).catch(renderState);
            } else {
                pref.wantPlay = false;
                saveMusicPref(pref);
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
            saveMusicPref(pref);
            renderState();
            scheduleCollapse();
        });

        volInput.addEventListener('input', function () {
            var v = Math.max(0, Math.min(1, Number(volInput.value) / 100));
            audio.volume = v;
            audio.muted = v === 0;
            pref.volume = v > 0 ? v : pref.volume;
            pref.muted = v === 0;
            saveMusicPref(pref);
            renderState();
        });

        audio.addEventListener('play', renderState);
        audio.addEventListener('pause', renderState);
        renderState();
        tryAutoplay();
    }

    function destroyPlayer() {
        clearTimeout(state.duckTimer);
        if (state.audio) {
            try { state.audio.pause(); state.audio.src = ''; } catch (e) {}
            state.audio = null;
        }
        if (state.playerNode && state.playerNode.parentNode) {
            state.playerNode.parentNode.removeChild(state.playerNode);
        }
        state.playerNode = null;
    }

    /* Micro-interaction: 8 ngôi sao vàng / bông tuyết nhỏ tỏa ra nhẹ khi hoàn thành ca hoặc nhận phiếu */
    function celebrate(anchorEl) {
        if (!state.active || !state.user || state.user.reducedMotion || state.user.focusMode) return;
        if (document.querySelector('.eos-shell')) return;
        var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (reduce) return;

        var rect = anchorEl && anchorEl.getBoundingClientRect ? anchorEl.getBoundingClientRect() : null;
        var cx = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
        var cy = rect ? rect.top + rect.height / 2 : Math.min(240, window.innerHeight * 0.28);
        var glyphs = ['✦', '❄', '✧', '✦', '❄', '✧', '✦', '✧'];
        for (var i = 0; i < glyphs.length; i++) {
            var sp = document.createElement('span');
            sp.className = 'xmas-spark';
            sp.textContent = glyphs[i];
            var angle = (Math.PI * 2 * i) / glyphs.length + (Math.random() - 0.5) * 0.35;
            var dist = 34 + Math.random() * 34;
            sp.style.left = cx + 'px';
            sp.style.top = cy + 'px';
            sp.style.color = i % 2 === 0 ? '#E7C780' : '#BAE6FD';
            sp.style.setProperty('--dx', Math.round(Math.cos(angle) * dist) + 'px');
            sp.style.setProperty('--dy', Math.round(Math.sin(angle) * dist - 14) + 'px');
            sp.style.setProperty('--rot', Math.round((Math.random() - 0.5) * 90) + 'deg');
            document.body.appendChild(sp);
            (function (el) { setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 820); })(sp);
        }
        /* Nháy nhẹ candy progress bar khi vừa có tiến trình */
        var bar = document.querySelector('.xmas-candy-bar');
        if (bar) {
            bar.classList.remove('is-moving');
            void bar.offsetWidth;
            bar.classList.add('is-moving');
        }
    }

    function applyClasses() {
        var rootEl = document.documentElement;
        if (!state.active || !state.cfg) return;
        var c = state.cfg;
        var u = state.user || readUserPrefs();
        rootEl.classList.add('fpass-xmas');
        rootEl.classList.toggle('xmas-minimal', c.intensity === 'minimal');
        rootEl.classList.toggle('xmas-no-lights', !c.lights || u.focusMode);
        rootEl.classList.toggle('xmas-no-snowcaps', !c.snowCaps);
        rootEl.classList.toggle('xmas-no-pet', !c.petDecor);
        rootEl.classList.toggle('xmas-no-bg', !c.seasonalBg || !u.seasonalBg);
        rootEl.classList.toggle('xmas-reduced', !!u.reducedMotion);
        rootEl.classList.toggle('xmas-focus', !!u.focusMode);
    }

    function watchDom() {
        swapLogos();
        mountGarland();
        attachPlayerToHeader();
        if (typeof MutationObserver === 'undefined') return;
        var scheduled = false;
        var mo = new MutationObserver(function () {
            if (scheduled) return;
            scheduled = true;
            requestAnimationFrame(function () {
                scheduled = false;
                swapLogos();
                mountGarland();
                attachPlayerToHeader();
            });
        });
        mo.observe(document.body || document.documentElement, { childList: true, subtree: true });
    }

    function activate(cfg) {
        if (!cfg || !cfg.enabled) return;
        state.active = true;
        state.cfg = cfg;
        state.user = readUserPrefs();
        injectStyles();
        applyClasses();
        var boot = function () {
            mountBackground();
            if (cfg.musicUrl && state.user.music) createHeaderPlayer(cfg.musicUrl, cfg.musicName, cfg.musicVolume);
            watchDom();
            startSnow();
            notify();
        };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
        else boot();
    }

    function getUserPrefs() {
        return Object.assign({}, state.user || readUserPrefs());
    }

    function setUserPrefs(patch) {
        if (!state.active) return getUserPrefs();
        var next = Object.assign({}, state.user || readUserPrefs(), patch || {});
        state.user = next;
        saveUserPrefs(next);
        applyClasses();
        if (next.snow && !next.reducedMotion) startSnow();
        else stopSnow();
        if (!next.music) destroyPlayer();
        else if (state.cfg && state.cfg.musicUrl && !state.playerNode) createHeaderPlayer(state.cfg.musicUrl, state.cfg.musicName, state.cfg.musicVolume);
        notify();
        return getUserPrefs();
    }

    function seasonalGreeting() {
        var h = new Date().getHours();
        if (h < 12) return 'Một mùa đông ấm áp, một ngày tiến bộ.';
        if (h < 18) return 'Mỗi ngày học một chút, mỗi ngày gần hơn với mục tiêu.';
        return 'Giáng Sinh này, thêm một chút giỏi hơn mỗi ngày.';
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

    root.FPassChristmas = {
        init: init,
        activate: activate,
        isEnabled: function () { return state.active; },
        getConfig: function () { return state.cfg; },
        getUserPrefs: getUserPrefs,
        setUserPrefs: setUserPrefs,
        duck: duck,
        unduck: unduck,
        celebrate: celebrate,
        seasonalGreeting: seasonalGreeting,
        subscribe: function (fn) {
            state.listeners.push(fn);
            return function () { state.listeners = state.listeners.filter(function (f) { return f !== fn; }); };
        }
    };
    init();
})(typeof window !== 'undefined' ? window : globalThis);

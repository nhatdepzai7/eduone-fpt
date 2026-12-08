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
        var fallback = typeof defaultVol === 'number' && isFinite(defaultVol) ? Math.max(0, Math.min(1, defaultVol)) : 0.15;
        try {
            var raw = localStorage.getItem(MUSIC_KEY);
            if (!raw) return { wantPlay: true, volume: fallback, hasUserVol: false, muted: false };
            var d = JSON.parse(raw);
            var hasUserVol = d.hasUserVol === true && typeof d.volume === 'number' && isFinite(d.volume);
            return {
                wantPlay: d.wantPlay !== false,
                volume: hasUserVol ? Math.max(0, Math.min(1, d.volume)) : fallback,
                hasUserVol: hasUserVol,
                muted: d.muted === true
            };
        } catch (e) {
            return { wantPlay: true, volume: fallback, hasUserVol: false, muted: false };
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

    /* ===== V3 VOLUMETRIC 3D SVG ASSETS (Sculpted Snow Caps, Plush Santa Hat, Holly Sprig, Snowflake) ===== */
    var SNOW_FULL_A = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 22' preserveAspectRatio='none'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='0' y2='1'%3E%3Cstop offset='0%25' stop-color='%23FFFFFF'/%3E%3Cstop offset='68%25' stop-color='%23F1F6FC'/%3E%3Cstop offset='100%25' stop-color='%23CBD8EA'/%3E%3C/linearGradient%3E%3C/defs%3E%3Cpath d='M0 10 C18 2 42 1 64 7 C82 12 96 18 114 11 C134 3 158 2 184 9 C204 14 218 20 238 11 C258 2 284 1 312 8 C332 13 348 19 368 10 C382 4 392 5 400 9 L400 2 C390 0 10 0 0 2 Z' fill='url(%23g)'/%3E%3Cpath d='M6 5 C34 1 62 2 88 7 C118 2 152 1 186 6 C220 2 260 1 304 6 C340 2 372 2 394 5' fill='none' stroke='%23FFFFFF' stroke-width='2.2' stroke-linecap='round' opacity='.95'/%3E%3C/svg%3E\")";
    var SNOW_FULL_B = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 22' preserveAspectRatio='none'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='0' y2='1'%3E%3Cstop offset='0%25' stop-color='%23FFFFFF'/%3E%3Cstop offset='68%25' stop-color='%23F1F6FC'/%3E%3Cstop offset='100%25' stop-color='%23CBD8EA'/%3E%3C/linearGradient%3E%3C/defs%3E%3Cpath d='M0 8 C24 1 48 16 74 10 C98 4 122 2 148 11 C170 18 190 9 216 6 C244 2 270 17 296 10 C320 3 346 2 374 10 C386 13 394 11 400 8 L400 2 C390 0 10 0 0 2 Z' fill='url(%23g)'/%3E%3Cpath d='M8 5 C44 1 82 3 120 6 C164 1 214 2 256 6 C300 2 346 1 392 5' fill='none' stroke='%23FFFFFF' stroke-width='2.2' stroke-linecap='round' opacity='.95'/%3E%3C/svg%3E\")";
    var SNOW_BUTTON = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 220 18' preserveAspectRatio='none'%3E%3Cdefs%3E%3ClinearGradient id='b' x1='0' y1='0' x2='0' y2='1'%3E%3Cstop offset='0%25' stop-color='%23FFFFFF'/%3E%3Cstop offset='72%25' stop-color='%23EEF4FC'/%3E%3Cstop offset='100%25' stop-color='%23C6D6EA'/%3E%3C/linearGradient%3E%3C/defs%3E%3Cpath d='M2 12 C12 2 34 1 56 6 C72 10 86 15 104 9 C122 3 144 3 166 9 C182 13 196 10 206 12 C196 16 178 15 158 12 C136 9 116 16 92 14 C68 12 44 16 20 14 C10 13 4 14 2 12 Z' fill='url(%23b)'/%3E%3Cpath d='M12 6 C36 2 62 3 88 7 C116 3 144 3 176 7' fill='none' stroke='%23FFFFFF' stroke-width='2' stroke-linecap='round'/%3E%3C/svg%3E\")";
    var SNOW_CORNER = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 96 16' preserveAspectRatio='none'%3E%3Cdefs%3E%3ClinearGradient id='c' x1='0' y1='0' x2='0' y2='1'%3E%3Cstop offset='0%25' stop-color='%23FFFFFF'/%3E%3Cstop offset='75%25' stop-color='%23ECF2FA'/%3E%3Cstop offset='100%25' stop-color='%23C8D7EA'/%3E%3C/linearGradient%3E%3C/defs%3E%3Cpath d='M2 11 C12 2 34 1 58 6 C72 9 84 10 92 12 C80 15 62 13 42 14 C24 15 10 14 2 11 Z' fill='url(%23c)'/%3E%3C/svg%3E\")";
    var SNOW_MINI = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 12'%3E%3Cpath d='M3 9 C8 2 20 1 32 5 C36 7 38 9 37 10 C30 11 22 9 14 10 C8 11 4 10 3 9 Z' fill='%23FFFFFF' stroke='%23CBD8EA' stroke-width='.7'/%3E%3C/svg%3E\")";
    var HOLLY_SVG = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 36 30'%3E%3Cpath d='M16 15 C11 6 3 5 1 11 C4 12 6 15 9 18 C12 17 14 16 16 15 Z' fill='%231B5E3F' stroke='%230F3D27' stroke-width='1.1'/%3E%3Cpath d='M17 13 C21 4 30 4 35 9 C30 11 27 15 26 19 C22 17 19 15 17 13 Z' fill='%23247A4F' stroke='%230F3D27' stroke-width='1.1'/%3E%3Cpath d='M16 15 C18 20 22 25 27 27 C24 23 23 19 23 16 Z' fill='%23166534' opacity='.9'/%3E%3Ccircle cx='15.5' cy='15.5' r='3.6' fill='%23DC2626' stroke='%237F1D1D' stroke-width='.8'/%3E%3Ccircle cx='21' cy='16.5' r='3.3' fill='%23B91C1C' stroke='%237F1D1D' stroke-width='.8'/%3E%3Ccircle cx='18' cy='20.2' r='3.2' fill='%23EF4444' stroke='%237F1D1D' stroke-width='.8'/%3E%3Ccircle cx='14.4' cy='14.3' r='1.1' fill='%23FFE4E6'/%3E%3Ccircle cx='20' cy='15.4' r='.9' fill='%23FFE4E6'/%3E%3C/svg%3E\")";
    var SANTA_HAT_SVG = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 52'%3E%3Cdefs%3E%3ClinearGradient id='r' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%23D62839'/%3E%3Cstop offset='55%25' stop-color='%23A51D2D'/%3E%3Cstop offset='100%25' stop-color='%236B111E'/%3E%3C/linearGradient%3E%3ClinearGradient id='f' x1='0' y1='0' x2='0' y2='1'%3E%3Cstop offset='0%25' stop-color='%23FFFFFF'/%3E%3Cstop offset='100%25' stop-color='%23D8E3F0'/%3E%3C/linearGradient%3E%3C/defs%3E%3Cpath d='M12 36 C16 14 34 6 50 18 C54 21 56 26 54 30 C49 24 44 23 39 27 C34 31 32 35 32 37 Z' fill='url(%23r)' stroke='%235B0E18' stroke-width='1.2'/%3E%3Cpath d='M17 28 C23 15 35 12 45 18' fill='none' stroke='%23FF8FA3' stroke-width='1.6' stroke-linecap='round' opacity='.35'/%3E%3Cpath d='M7 38 C7 33 15 30 28 31 C40 32 47 35 46 40 C45 45 36 46 25 45 C13 44 7 42 7 38 Z' fill='url(%23f)' stroke='%23C2D1E3' stroke-width='1'/%3E%3Ccircle cx='55' cy='31' r='6.5' fill='url(%23f)' stroke='%23C2D1E3' stroke-width='1'/%3E%3Ccircle cx='53.5' cy='29' r='2' fill='%23FFFFFF' opacity='.9'/%3E%3C/svg%3E\")";
    var FLAKE_SVG = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23FFFFFF' stroke-width='1.8' stroke-linecap='round'%3E%3Cpath d='M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9L4.9 19.1'/%3E%3Cpath d='M10 4l2 2 2-2M10 20l2-2 2 2M4 10l2 2-2 2M20 10l-2 2 2 2'/%3E%3C/svg%3E\")";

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
            '  --xmas-burgundy-hover: #801B2C;',
            '  --xmas-pine: #24543F;',
            '  --xmas-gold: #D6B46A;',
            '  --xmas-ivory: #FFF7E8;',
            '  --xmas-ink: #172033;',
            '  --christmas-accent: #A51D2D;',
            '  --christmas-accent-hover: #801B2C;',
            '  --christmas-decoration: #D6B46A;',
            '  --vocab-word-color: #8F1828;',
            '  --vocab-ipa-color: #475569;',
            '  --vocab-phonetic-color: #64748B;',
            '  --vocab-meaning-color: #172033;',
            '  --vocab-index-color: #64748B;',
            '  --surface-hover: #F1F6FC;',
            '  --primary: var(--christmas-accent);',
            '  --primary-hover: var(--christmas-accent-hover);',
            '  --primary-soft: #FDF2F4;',
            '  --bg: var(--xmas-frost);',
            '  --surface: var(--xmas-snow);',
            '  --surface-2: #F1F6FC;',
            '  --border: var(--xmas-mist);',
            '  --ink: var(--xmas-ink);',
            '}',
            'html.fpass-xmas .app-root[data-tier="obsidian"] {',
            '  color-scheme: dark;',
            '  --bg: #0B111B;',
            '  --surface: #141D29;',
            '  --surface-2: #202B39;',
            '  --surface-hover: #1C2735;',
            '  --border: #2B3645;',
            '  --ink: #F4F6FA;',
            '  --ink-2: #CBD5E1;',
            '  --muted: #94A3B8;',
            '  --christmas-accent: #A52A3C;',
            '  --christmas-accent-hover: #801B2C;',
            '  --christmas-decoration: #E7C780;',
            '  --vocab-word-color: #F2D99B;',
            '  --vocab-ipa-color: #CBD5E1;',
            '  --vocab-phonetic-color: #A8B5C7;',
            '  --vocab-meaning-color: #E2E8F0;',
            '  --vocab-index-color: #94A3B8;',
            '  --primary: #A52A3C;',
            '  --primary-hover: #801B2C;',
            '  --primary-soft: rgba(165, 42, 60, .22);',
            '  --success: #34D399;',
            '  --success-soft: rgba(16, 185, 129, .14);',
            '  --warn: #FBBF24;',
            '  --warn-soft: rgba(245, 158, 11, .14);',
            '  --danger: #FB7185;',
            '  --danger-soft: rgba(244, 63, 94, .14);',
            '  --xmas-midnight: #0B111B;',
            '  --xmas-obsidian: #101722;',
            '  --xmas-elevated: #1C2735;',
            '  --xmas-ruby: #A52A3C;',
            '  --xmas-emerald: #174D3B;',
            '  --xmas-gold: #E7C780;',
            '  --xmas-warm: #FFE4AA;',
            '  --xmas-ink: #F4F6FA;',
            '  color: #F4F6FA;',
            '}',
            /* Sổ từ — Tách riêng semantic tokens cho từ vựng, IPA, phiên âm Việt, nghĩa & trạng thái hover */
            'html.fpass-xmas .cell-ta.text-primary,',
            'html.fpass-xmas .lib-word { color: var(--vocab-word-color); }',
            'html.fpass-xmas .word-ipa { color: var(--vocab-ipa-color); }',
            'html.fpass-xmas .word-say .text-muted { color: var(--vocab-phonetic-color); }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .cell-ta:not(.text-primary) { color: var(--vocab-meaning-color); }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .cell-ta::placeholder { color: #64748B; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .cell-ta:focus { background: rgba(231, 199, 128, .1); box-shadow: inset 0 0 0 1.5px rgba(231, 199, 128, .65); }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .word-say-btn { background: #1C2735; border-color: #334155; color: #CBD5E1; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .word-say-btn:hover { background: #243244; border-color: #E7C780; color: #F2D99B; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] table tbody tr:not(.grp-tr):not(.row-sel):hover { background: var(--surface-hover); }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] table tbody td:first-child button:not([aria-pressed="true"]) { color: var(--vocab-index-color); }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] select.field { background: #101722; border-color: #334155; color: #F4F6FA; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] select.field option { background: #101722; color: #F4F6FA; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .learn-badge.is-new { background: #1E293B; color: #CBD5E1; box-shadow: inset 0 0 0 1px #334155; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .learn-badge.is-mid { background: rgba(245, 158, 11, .16); color: #FCD34D; box-shadow: inset 0 0 0 1px rgba(251, 191, 36, .4); }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .learn-badge.is-done { background: rgba(16, 185, 129, .16); color: #6EE7B7; box-shadow: inset 0 0 0 1px rgba(52, 211, 153, .38); }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .grp-add,',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .sg-pos,',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .lib-menu svg,',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .ai-pin,',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .fund-cta.is-soft,',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .fund-cta.is-soft svg { color: #E7C780; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .ai-pin,',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .fund-cta.is-soft { background: rgba(231, 199, 128, .12); border-color: rgba(231, 199, 128, .35); }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .lib-act:hover:not(:disabled) { background: #243244; color: #F2D99B; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .sg-item.is-hi { background: rgba(231, 199, 128, .12); }',
            /* Obsidian Dark: đồng bộ toàn bộ thẻ, tiêu đề, badge, nút phụ, dropdown, flashcard, practice, billing, sidebar */
            'html.fpass-xmas .app-root[data-tier="obsidian"] h1 { color: #F4F6FA; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] h1 .text-primary { color: #E7C780; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .card,',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .pillar { background: #141D29; border-color: #2B3645; color: #F4F6FA; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .stat-pill { background: #1C2735; border-color: #2B3645; color: #F4F6FA; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .btn-secondary { background: #1C2735; border-color: #2B3645; color: #F4F6FA; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .btn-secondary:hover:not(:disabled) { background: #243244; border-color: rgba(231, 199, 128, .45); }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .btn-ghost { color: #B7C2D0; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .btn-ghost:hover:not(:disabled) { background: rgba(255, 255, 255, .07); color: #F4F6FA; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .imp-btn,',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .qp-xls { background: #1C2735; border-color: #334155; color: #F4F6FA; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .imp-btn svg,',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .qp-xls svg { color: #E7C780; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .imp-btn:hover,',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .qp-xls:hover { background: #243244; border-color: #E7C780; color: #F2D99B; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .btn-ai { background: linear-gradient(135deg, rgba(124, 58, 237, .24) 0%, rgba(165, 42, 60, .24) 100%); border-color: rgba(231, 199, 128, .42); color: #F2D99B; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .btn-ai svg { color: #E7C780; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .flash-actions { background: rgba(20, 29, 41, .92); box-shadow: 0 10px 26px rgba(0, 0, 0, .48), 0 0 0 1px #2B3645; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .drill-stage { background: rgba(16, 23, 34, .62); box-shadow: inset 0 0 0 1px #2B3645; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .drill-head,',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .q-card { background: #141D29; color: #F4F6FA; box-shadow: 0 16px 32px -12px rgba(0, 0, 0, .55), 0 0 0 1px #2B3645; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .choice { background: #1C2735; color: #F4F6FA; border-color: #334155; border-bottom-color: #475569; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .choice:hover:not(:disabled) { background: #243244; border-color: #E7C780; border-bottom-color: #C49B4E; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .keycap { background: #101722; border-color: #334155; color: #CBD5E1; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .jack-tip { background: #1C2735; color: #F2D99B; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .jack-labels span.is-now { color: #F2D99B; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .bnav { background: rgba(11, 17, 27, .94); border-top-color: #2B3645; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .bnav button[aria-current="page"] { color: #E7C780; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .bnav button[aria-current="page"]::before { background: #E7C780; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .bill-tabs { background: #101722; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .bill-tab[aria-selected="true"] { background: #1C2735; color: #F2D99B; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .bill-plan:not(.is-dark):not(.is-on) { background: #141D29; border-color: #2B3645; color: #F4F6FA; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .pay-gate { background: #141D29; border-color: rgba(231, 199, 128, .45); color: #F4F6FA; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .hub-row { background: #1C2735; border-color: #334155; color: #F4F6FA; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .hub-row:hover { background: #243244; border-color: #E7C780; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .bill-stat-ic { background: rgba(231, 199, 128, .16); color: #E7C780; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] [role="dialog"] .text-primary,',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .xmas-settings-title { color: #F2D99B; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .xmas-settings-box { background: #101722; border-color: #2B3645; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .xmas-settings-box input[type="checkbox"],',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .xmas-settings-box input[type="range"] { accent-color: #E7C780; }',
            /* Obsidian Dark — Toàn bộ Modal (AI Quét bài đọc, Góp ý, Cài đặt, Billing) & Pillar cards: không còn chữ chìm hay nền trắng lạc tông */
            'html.fpass-xmas .app-root[data-tier="obsidian"] [role="dialog"] textarea:not(.cell-ta),',
            'html.fpass-xmas .app-root[data-tier="obsidian"] [role="dialog"] input:not([type="checkbox"]):not([type="radio"]):not([type="range"]) { background: #101722; border-color: #334155; color: #F4F6FA; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] [role="dialog"] textarea::placeholder,',
            'html.fpass-xmas .app-root[data-tier="obsidian"] [role="dialog"] input::placeholder { color: #64748B; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] [role="dialog"] textarea:focus,',
            'html.fpass-xmas .app-root[data-tier="obsidian"] [role="dialog"] input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):focus { border-color: #E7C780; box-shadow: 0 0 0 3px rgba(231, 199, 128, .18); }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] [role="dialog"] .text-slate-700,',
            'html.fpass-xmas .app-root[data-tier="obsidian"] [role="dialog"] .text-slate-600 { color: #CBD5E1; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] [role="dialog"] .text-slate-900 { color: #F4F6FA; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] [role="dialog"] .bg-white:not(img),',
            'html.fpass-xmas .app-root[data-tier="obsidian"] [role="dialog"] .bg-white\\/95 { background: #1C2735; color: #F4F6FA; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] img.bg-white { background: #FFFFFF; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .bg-indigo-50 { background: rgba(231, 199, 128, .16); border-color: rgba(231, 199, 128, .42); color: #F2D99B; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .bg-slate-100,',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .bg-slate-100\\/80 { background: #1C2735; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .bg-amber-50 { background: rgba(245, 158, 11, .16); border-color: rgba(251, 191, 36, .42); color: #FDE68A; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .bg-indigo-100 { background: rgba(231, 199, 128, .16); }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .bg-emerald-100 { background: rgba(16, 185, 129, .18); }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .text-indigo-700 { color: #E7C780; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .text-emerald-700 { color: #6EE7B7; }',
            /* ClockStudio (.ck-drop) + Billing (.code-box/.code-login/.shared-code/.plan-cta) + EOS badge + Reward toast */
            'html.fpass-xmas .app-root[data-tier="obsidian"] .ck-drop { background: #101722; border-color: #334155; color: #E7C780; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .ck-drop.is-drag { background: #1C2735; border-color: #E7C780; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .ck-drop.is-locked { background: rgba(231, 199, 128, .1); border-color: rgba(231, 199, 128, .42); color: #F2D99B; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .code-box { background: #101722; border-color: #334155; color: #F4F6FA; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .code-login { background: rgba(245, 158, 11, .14); border-color: rgba(251, 191, 36, .42); color: #FDE68A; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .shared-code { background: #1C2735; border-color: #475569; color: #F2D99B; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .eos-ai { background: rgba(231, 199, 128, .16); color: #F2D99B; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .plan-cta { background: #1C2735; border-color: rgba(231, 199, 128, .45); color: #F2D99B; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .reward-toast { background: #141D29; border-color: rgba(52, 211, 153, .45); color: #F4F6FA; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .bg-ink { background: #1C2735; color: #F4F6FA; border: 1px solid #334155; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .sched-card .src-opt { background: #1C2735; border-color: #2B3645; color: #B7C2D0; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .sched-card .src-opt.is-on { background: #243244; color: #FFE4AA; box-shadow: inset 0 0 0 1px rgba(231, 199, 128, .55); }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .sched-card [aria-current="date"] { background: #A52A3C; color: #FFF9F0; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .field { background: #101722; border-color: #2B3645; color: #F4F6FA; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .app-side { background: #0B1018; border-right-color: #1F2A38; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .app-side .side-link { color: #B7C2D0; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .app-side .side-link svg { color: #8998AA; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .app-side .side-link:hover:not([aria-current="page"]) { background: rgba(255, 255, 255, .06); color: #F4F6FA; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] [role="progressbar"] { background: #202B39; }',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .text-\\[\\#4338CA\\] { color: #E7C780; }',
            'html.fpass-xmas .cmd-go svg { color: #FFF9F0; stroke: #FFF9F0; }',
            'html.fpass-xmas .cmd-alt svg { color: #432A22; stroke: #432A22; }',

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
            /* Không gán z-index lên #root/main/footer để không nhốt Modal (z-50) vào stacking context thấp; position: relative theo DOM order đã nằm trên #fpass-xmas-bg (firstChild, z-index: 0) */
            'html.fpass-xmas body > main, html.fpass-xmas body > footer, html.fpass-xmas body > #root { position: relative; }',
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
               3. TOP HEADER — FROSTED GLASS, RICHER GARLAND & LOGO SPARKLE
               ========================================================================= */
            'html.fpass-xmas header.sticky {',
            '  background: rgba(250, 252, 255, .86) !important;',
            '  backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);',
            '  border-bottom: 1px solid rgba(214, 180, 106, .38) !important;',
            '}',
            'html.fpass-xmas .app-root[data-tier="obsidian"] header.sticky {',
            '  background: rgba(8, 15, 28, .88) !important; color: #F4F6FA;',
            '  border-bottom: 1px solid rgba(231, 199, 128, .3) !important;',
            '}',
            '#' + GARLAND_ID + ' {',
            '  position: absolute; left: 0; right: 0; bottom: -14px; width: 100%; height: 18px;',
            '  pointer-events: none !important; z-index: 48; overflow: visible;',
            '}',
            'html.fpass-xmas.xmas-no-lights #' + GARLAND_ID + ', html.fpass-xmas.xmas-focus #' + GARLAND_ID + ' { display: none !important; }',
            '@media (max-width: 639px) { #' + GARLAND_ID + ' .xmas-g-desk { display: none; } }',
            'html.fpass-xmas .xmas-g-a { animation: xmasTwinkle 3.2s ease-in-out infinite; }',
            'html.fpass-xmas .xmas-g-b { animation: xmasTwinkle 3.2s ease-in-out 1.6s infinite; }',
            '@keyframes xmasTwinkle { 0%, 100% { opacity: 1; } 50% { opacity: .52; } }',
            'html.fpass-xmas img[data-fpass-noel="1"] { transition: filter .2s ease; }',
            'html.fpass-xmas img[data-fpass-noel="1"]:hover { filter: drop-shadow(0 0 8px rgba(255, 228, 170, .78)); }',

            /* =========================================================================
               4. OBSIDIAN BLACK & GOLD CHRISTMAS BADGE
               ========================================================================= */
            'html.fpass-xmas .ob-chip {',
            '  position: relative; overflow: hidden;',
            '  background: linear-gradient(135deg, #0D1524 0%, #172231 100%) !important;',
            '  color: #FFE4AA !important;',
            '  box-shadow: inset 0 0 0 1px rgba(231, 199, 128, .58), 0 4px 14px -6px rgba(231, 199, 128, .45) !important;',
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
            '  background: linear-gradient(180deg, #A52A3C 0%, #801B2C 100%);',
            '  box-shadow: 0 10px 24px -10px rgba(128, 27, 44, .58), 0 0 0 1px rgba(243, 211, 140, .4) inset;',
            '}',

            /* =========================================================================
               6. CHRISTMAS CARD SYSTEM — VOLUMETRIC 3D SNOW CAPS & CORNER ACCENTS
               ========================================================================= */
            'html.fpass-xmas .app-root:not([data-tier="obsidian"]) .card {',
            '  background: var(--xmas-snow); border-color: var(--xmas-mist);',
            '  box-shadow: 0 1px 2px rgba(23, 32, 51, .05), 0 14px 32px -22px rgba(23, 32, 51, .22), inset 0 1px 0 rgba(255, 255, 255, .92);',
            '}',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .card {',
            '  box-shadow: 0 1px 2px rgba(0, 0, 0, .35), 0 18px 38px -22px rgba(0, 0, 0, .65), inset 0 1px 0 rgba(231, 199, 128, .16);',
            '}',
            'html.fpass-xmas:not(.xmas-no-snowcaps):not(.xmas-dyn-snow) .xmas-snow-card { position: relative; overflow: visible !important; }',
            'html.fpass-xmas:not(.xmas-no-snowcaps):not(.xmas-dyn-snow) .xmas-snow-card::before {',
            '  content: ""; position: absolute; left: 6px; right: 6px; top: -5px; height: 15px;',
            '  background-image: ' + SNOW_FULL_A + '; background-size: 100% 100%; background-repeat: no-repeat;',
            '  filter: drop-shadow(0 3px 4px rgba(15, 23, 42, .2));',
            '  pointer-events: none; z-index: 6;',
            '}',
            'html.fpass-xmas:not(.xmas-no-snowcaps):not(.xmas-dyn-snow) .xmas-snow-card.xmas-snow-b::before {',
            '  background-image: ' + SNOW_FULL_B + ';',
            '}',
            'html.fpass-xmas .xmas-card-holly { position: relative; overflow: visible !important; }',
            'html.fpass-xmas:not(.xmas-minimal) .xmas-card-holly::after {',
            '  content: ""; position: absolute; top: -10px; right: 10px; width: 30px; height: 25px;',
            '  background-image: ' + HOLLY_SVG + '; background-size: contain; background-repeat: no-repeat;',
            '  pointer-events: none; z-index: 7; filter: drop-shadow(0 2px 4px rgba(15, 23, 42, .28));',
            '}',
            'html.fpass-xmas .xmas-holly-btn { position: relative; overflow: visible !important; }',
            'html.fpass-xmas:not(.xmas-minimal) .xmas-holly-btn::after {',
            '  content: ""; position: absolute; top: -10px; right: -8px; width: 26px; height: 22px;',
            '  background-image: ' + HOLLY_SVG + '; background-size: contain; background-repeat: no-repeat;',
            '  pointer-events: none; z-index: 5; filter: drop-shadow(0 2px 3px rgba(15, 23, 42, .28));',
            '}',

            /* =========================================================================
               7. PET CARD — CHRISTMAS BACKGROUND, LOCALIZED SCRIM, SANTA HAT ON TITLE,
                  PRIMARY BURGUNDY SNOW BUTTON, WARM IVORY BUTTON, CREAM PET BUBBLE,
                  ORNAMENT TIMELINE & FROSTED WINTER GLASS STATS PANEL
               ========================================================================= */
            /* Ảnh nền Giáng Sinh mặc định + Scrim cục bộ bảo vệ chữ mà không làm tối ảnh */
            'html.fpass-xmas .cmd-card.is-xmas-bg {',
            '  background-size: cover !important; background-position: center 54% !important; background-repeat: no-repeat !important;',
            '  box-shadow: 0 24px 48px -18px rgba(8, 15, 28, .65), 0 0 0 1px rgba(243, 211, 140, .38) inset !important;',
            '}',
            'html.fpass-xmas .cmd-card.is-xmas-bg::before {',
            '  content: ""; position: absolute; inset: 0; pointer-events: none; z-index: 1;',
            '  background: linear-gradient(180deg, rgba(8, 15, 28, .62) 0%, rgba(8, 15, 28, .28) 28%, rgba(8, 15, 28, .06) 52%, rgba(8, 15, 28, .44) 82%, rgba(8, 15, 28, .68) 100%);',
            '}',
            'html.fpass-xmas .cmd-card.is-xmas-bg h2, html.fpass-xmas .cmd-card.is-xmas-bg .slot-time, html.fpass-xmas .cmd-card.is-xmas-bg .slot-name {',
            '  text-shadow: 0 2px 10px rgba(8, 15, 28, .82);',
            '}',
            'html.fpass-xmas .cmd-card.is-xmas-bg .cmd-pill { background: rgba(10, 18, 32, .56); border: 1px solid rgba(255, 244, 225, .22); backdrop-filter: blur(6px); }',

            /* Mũ Noel nhung đỏ gắn lên chữ cái đầu tiên của tiêu đề chính (SantaHatDecoration) */
            '.xmas-title-hat { position: relative; display: inline-block; }',
            'html.fpass-xmas .xmas-title-hat::before {',
            '  content: ""; position: absolute; left: -0.34em; top: -0.44em; width: 0.96em; height: 0.78em;',
            '  background-image: ' + SANTA_HAT_SVG + '; background-size: contain; background-repeat: no-repeat;',
            '  transform: rotate(-22deg); pointer-events: none; z-index: 12;',
            '  filter: drop-shadow(0 3px 5px rgba(8, 15, 28, .45));',
            '}',

            /* Nút chính "Học đủ ca" — Christmas Burgundy Primary Button + Holly */
            'html.fpass-xmas .cmd-go {',
            '  position: relative; overflow: visible !important; border-radius: 999px !important;',
            '  background: linear-gradient(180deg, #A52A3C 0%, #801B2C 100%) !important;',
            '  color: #FFF9F0 !important;',
            '  border: 1px solid rgba(243, 211, 140, .68) !important;',
            '  box-shadow: 0 10px 24px -8px rgba(128, 27, 44, .75), 0 0 16px -6px rgba(248, 178, 41, .45), inset 0 1px 0 rgba(255, 244, 225, .28) !important;',
            '  transition: transform .18s ease, box-shadow .18s ease, filter .18s ease;',
            '}',
            'html.fpass-xmas .cmd-go:hover { transform: translateY(-1.5px); filter: brightness(1.07); box-shadow: 0 14px 28px -8px rgba(128, 27, 44, .85), 0 0 22px -4px rgba(248, 178, 41, .55) !important; }',
            'html.fpass-xmas .cmd-go:active { transform: translateY(0) scale(0.98); }',
            'html.fpass-xmas:not(.xmas-no-snowcaps):not(.xmas-dyn-snow) .cmd-go::before {',
            '  content: ""; position: absolute; left: 12px; right: 34px; top: -4px; height: 10px;',
            '  background-image: ' + SNOW_BUTTON + '; background-size: 100% 100%; background-repeat: no-repeat;',
            '  pointer-events: none; z-index: 4; filter: drop-shadow(0 2px 3px rgba(15, 23, 42, .3));',
            '}',
            'html.fpass-xmas:not(.xmas-minimal) .cmd-go::after {',
            '  content: ""; position: absolute; top: -11px; right: -4px; width: 30px; height: 25px;',
            '  background-image: ' + HOLLY_SVG + '; background-size: contain; background-repeat: no-repeat;',
            '  pointer-events: none; z-index: 5; filter: drop-shadow(0 2px 4px rgba(8, 15, 28, .4));',
            '}',

            /* Nút phụ "Chạm đáy 30s" — Warm Ivory Button */
            'html.fpass-xmas .cmd-alt {',
            '  position: relative; overflow: visible !important; border-radius: 999px !important;',
            '  background: linear-gradient(180deg, #FFF4E1 0%, #E9C9A5 100%) !important;',
            '  color: #432A22 !important; border: 1px solid rgba(255, 250, 240, .85) !important;',
            '  box-shadow: 0 8px 20px -8px rgba(15, 23, 42, .45), inset 0 1px 0 #FFFFFF !important;',
            '  transition: transform .18s ease, filter .18s ease;',
            '}',
            'html.fpass-xmas .cmd-alt:hover { transform: translateY(-1.5px); filter: brightness(1.03); }',
            'html.fpass-xmas .cmd-alt:active { transform: scale(0.98); }',
            'html.fpass-xmas:not(.xmas-no-snowcaps):not(.xmas-dyn-snow) .cmd-alt::before {',
            '  content: ""; position: absolute; left: 14px; top: -4px; width: 52px; height: 9px;',
            '  background-image: ' + SNOW_CORNER + '; background-size: 100% 100%; background-repeat: no-repeat;',
            '  pointer-events: none; z-index: 4; filter: drop-shadow(0 1px 2px rgba(15, 23, 42, .22));',
            '}',

            /* Bong bóng hội thoại Pet — Warm Cream Christmas Bubble + Snowflake + Coral Hearts */
            'html.fpass-xmas .ck-pet-say {',
            '  background: linear-gradient(180deg, #FFFDF8 0%, #F4E3CA 100%) !important;',
            '  color: #2C1D16 !important; border: 1px solid rgba(255, 255, 255, .9) !important;',
            '  box-shadow: 0 12px 28px -8px rgba(8, 15, 28, .48), 0 0 0 1px rgba(214, 180, 106, .35) !important;',
            '  overflow: visible !important;',
            '}',
            'html.fpass-xmas .ck-pet-say::before { background: #F6E9D5 !important; border-color: rgba(214, 180, 106, .35) !important; }',
            'html.fpass-xmas .ck-pet-say::after {',
            '  content: ""; position: absolute; top: -8px; right: -7px; width: 20px; height: 20px;',
            '  background-image: ' + FLAKE_SVG + '; background-size: contain; background-repeat: no-repeat;',
            '  pointer-events: none; filter: drop-shadow(0 1px 3px rgba(8, 15, 28, .45));',
            '}',
            'html.fpass-xmas .ck-pet-say svg path { fill: #E5484D; }',

            /* Thanh thống kê cuối Pet Card — Frosted Winter Glass + Champagne Icons */
            'html.fpass-xmas .cmd-sum-wrap { position: relative; }',
            'html.fpass-xmas .cmd-sum {',
            '  background: rgba(20, 29, 48, .64) !important;',
            '  backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);',
            '  border: 1px solid rgba(255, 244, 225, .28) !important;',
            '  border-radius: 18px !important; gap: 0 !important;',
            '  box-shadow: 0 12px 28px -12px rgba(8, 15, 28, .65) !important;',
            '}',
            'html.fpass-xmas .cmd-sum > div { background: transparent !important; display: flex; align-items: center; gap: 10px; padding: 13px 14px !important; }',
            'html.fpass-xmas .cmd-sum > div + div { border-left: 1px solid rgba(255, 244, 225, .16); }',
            'html.fpass-xmas:not(.xmas-no-snowcaps):not(.xmas-dyn-snow) .cmd-sum-wrap::before {',
            '  content: ""; position: absolute; left: 4px; right: 4px; top: -6px; height: 15px;',
            '  background-image: ' + SNOW_FULL_A + '; background-size: 100% 100%; background-repeat: no-repeat;',
            '  pointer-events: none; z-index: 8; filter: drop-shadow(0 3px 4px rgba(8, 15, 28, .35));',
            '}',
            '.xmas-stat-ic { display: none; }',
            'html.fpass-xmas .xmas-stat-ic { display: inline-flex; color: #E7C780; flex-shrink: 0; opacity: .92; }',
            '@media (max-width: 440px) { html.fpass-xmas .xmas-stat-ic { display: none; } html.fpass-xmas .cmd-sum > div { padding: 10px 8px !important; } }',

            /* Dây đèn ấm trong FocusCard + Phụ kiện Pet (Mũ Noel & Khăn quàng đỏ) */
            '.xmas-fairy-lights { display: none; }',
            'html.fpass-xmas:not(.xmas-no-lights):not(.xmas-focus) .xmas-fairy-lights {',
            '  display: block; position: absolute; top: 0; left: 0; right: 0; height: 38px;',
            '  width: 100%; pointer-events: none; z-index: 8; opacity: .95;',
            '}',
            'html.fpass-xmas .xmas-bulb-a { animation: xmasTwinkle 2.8s ease-in-out infinite; }',
            'html.fpass-xmas .xmas-bulb-b { animation: xmasTwinkle 2.8s ease-in-out 1.4s infinite; }',
            '.xmas-pet-scarf, .xmas-pet-hat { display: none; }',
            'html.fpass-xmas:not(.xmas-no-pet) .xmas-pet-scarf, html.fpass-xmas:not(.xmas-no-pet) .xmas-pet-hat { display: inline; }',

            /* =========================================================================
               8. CANDY CANE PROGRESS BAR & CHRISTMAS ORNAMENTS TIMELINE
               ========================================================================= */
            'html.fpass-xmas .xmas-candy-bar {',
            '  background: repeating-linear-gradient(-45deg, #A51D2D 0px, #A51D2D 6px, #FFF7E8 6px, #FFF7E8 11px) !important;',
            '  background-size: 24px 24px !important;',
            '  transition: width .45s cubic-bezier(.2, .8, .2, 1);',
            '}',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .xmas-candy-bar {',
            '  background: repeating-linear-gradient(-45deg, #B72D40 0px, #B72D40 6px, #E7C780 6px, #E7C780 11px) !important;',
            '}',
            'html.fpass-xmas .xmas-candy-bar.is-moving { animation: xmasCandy 1.4s linear 2; }',
            '@keyframes xmasCandy { from { background-position: 0 0; } to { background-position: 24px 0; } }',
            /* Timeline 3 ca học — Quả châu Giáng Sinh tối giản + đường nối ánh sáng */
            'html.fpass-xmas .slot-path::before {',
            '  height: 2px !important;',
            '  background: linear-gradient(90deg, rgba(231, 199, 128, .85) 0%, rgba(255, 228, 170, .9) 50%, rgba(255, 255, 255, .42) 100%) !important;',
            '  box-shadow: 0 0 8px rgba(255, 228, 170, .45);',
            '}',
            'html.fpass-xmas .slot-dot { position: relative; overflow: visible !important; }',
            'html.fpass-xmas:not(.xmas-no-snowcaps):not(.xmas-dyn-snow) .slot-node:not(.is-off) .slot-dot::after {',
            '  content: ""; position: absolute; left: 4px; right: 4px; top: -4px; height: 8px;',
            '  background-image: ' + SNOW_MINI + '; background-size: 100% 100%; background-repeat: no-repeat;',
            '  pointer-events: none;',
            '}',
            'html.fpass-xmas .slot-node.is-now .slot-dot {',
            '  background: radial-gradient(circle at 35% 30%, #243B64 0%, #0E1B33 100%) !important;',
            '  color: #FFFFFF !important; border: 1.5px solid rgba(231, 199, 128, .75);',
            '  box-shadow: 0 6px 14px -4px rgba(8, 15, 28, .7), 0 0 0 3px rgba(231, 199, 128, .28) !important;',
            '}',
            'html.fpass-xmas .slot-node.is-done .slot-dot {',
            '  background: radial-gradient(circle at 32% 28%, #FFF1C2 0%, #E7C780 48%, #C48B28 100%) !important;',
            '  color: #5C3409 !important; border: 1.5px solid #FFE4AA;',
            '  box-shadow: 0 0 16px -2px rgba(248, 178, 41, .72), 0 4px 10px -4px rgba(8, 15, 28, .55) !important;',
            '}',
            'html.fpass-xmas .slot-node:not(.is-done):not(.is-now):not(.is-off) .slot-dot {',
            '  background: radial-gradient(circle at 35% 30%, #FFFDF8 0%, #EED6B5 100%) !important;',
            '  color: #2C1D16 !important; border: 1.5px solid rgba(255, 255, 255, .85);',
            '  box-shadow: 0 4px 12px -4px rgba(8, 15, 28, .5) !important;',
            '}',
            /* Streak badge glow + Week dots ornament highlight */
            'html.fpass-xmas .xmas-streak-glow {',
            '  display: inline-flex; align-items: center; gap: 3px; padding: 1px 8px; border-radius: 999px;',
            '  background: rgba(214, 180, 106, .16); border: 1px solid rgba(214, 180, 106, .52); color: #7C5310;',
            '}',
            'html.fpass-xmas .app-root[data-tier="obsidian"] .xmas-streak-glow { color: #FFE4AA; background: rgba(231, 199, 128, .15); border-color: rgba(231, 199, 128, .42); }',
            'html.fpass-xmas .ticket-streak, html.fpass-xmas .stat-pill.is-streak.is-on {',
            '  box-shadow: 0 0 0 1px rgba(214, 180, 106, .55) inset, 0 4px 12px -4px rgba(214, 180, 106, .45) !important;',
            '}',
            'html.fpass-xmas .week-dots li.is-on .week-dot {',
            '  background: radial-gradient(circle at 35% 30%, #FFE4AA, #D6B46A) !important;',
            '  box-shadow: 0 0 8px rgba(214, 180, 106, .6);',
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
               10. GLOBAL SNOWFALL LAYER (z-35) & LOCAL DOM-ATTACHED SNOW ACCUMULATION
               ========================================================================= */
            '#' + SNOW_ID + ' {',
            '  position: fixed; inset: 0; width: 100%; height: 100%;',
            '  pointer-events: none !important; z-index: 35; transition: opacity .15s ease;',
            '}',
            'body:has(.eos-shell) #' + SNOW_ID + ', body:has(.eos-shell) #' + PLAYER_ID + ', body:has(.eos-shell) #' + GARLAND_ID + ' { display: none !important; }',
            'body:has([role="dialog"][aria-modal="true"]) #' + SNOW_ID + ' { opacity: 0 !important; }',
            'html.fpass-xmas.xmas-focus #' + SNOW_ID + ' { opacity: .2; }',
            'html.fpass-xmas.xmas-focus .xmas-local-snow { opacity: 0; }',
            'html.fpass-xmas [data-snow-surface]:not([data-snow-surface="pet-bottom"]) { position: relative; overflow: visible !important; }',
            '.xmas-local-snow { position: absolute; pointer-events: none !important; display: block; z-index: 8; }',
            '.xmas-local-snow.is-top { left: -2px; top: -18px; }',
            '.xmas-local-snow.is-bottom { left: 0; bottom: 0; z-index: 12; border-bottom-left-radius: inherit; border-bottom-right-radius: inherit; }',

            /* =========================================================================
               11. TOP HEADER MINI MUSIC PLAYER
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
            '.xmas-btn:hover { background: #801B2C; transform: scale(1.05); }',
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
               12. CELEBRATION MICRO-INTERACTION PARTICLES
               ========================================================================= */
            '.xmas-spark { position: fixed; pointer-events: none; z-index: 95; font-size: 13px; will-change: transform, opacity; animation: xmasBurst 760ms cubic-bezier(.16, 1, .3, 1) forwards; }',
            '@keyframes xmasBurst { 0% { opacity: 1; transform: translate(0, 0) scale(.6); } 70% { opacity: .95; } 100% { opacity: 0; transform: translate(var(--dx), var(--dy)) scale(1.15) rotate(var(--rot)); } }',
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

    /* Richer Christmas Garland with visible warm glowing bulbs along bottom of Top Header */
    function mountGarland() {
        var header = document.querySelector('header.sticky');
        if (!header || document.getElementById(GARLAND_ID)) return;
        var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('id', GARLAND_ID);
        svg.setAttribute('viewBox', '0 0 1200 22');
        svg.setAttribute('preserveAspectRatio', 'none');
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('focusable', 'false');
        svg.innerHTML =
            '<path d="M0 1 Q100 16 200 2 Q300 16 400 2 Q500 16 600 2 Q700 16 800 2 Q900 16 1000 2 Q1100 16 1200 1" fill="none" stroke="rgba(214,180,106,0.58)" stroke-width="1.3"/>' +
            '<g class="xmas-g-a">' +
            '<circle cx="100" cy="10" r="8" fill="rgba(255,228,170,0.22)"/><circle cx="100" cy="10" r="3.4" fill="#FFE4AA"/>' +
            '<circle cx="300" cy="10" r="8" fill="rgba(248,178,41,0.22)"/><circle cx="300" cy="10" r="3.4" fill="#F8B229"/>' +
            '<circle cx="500" cy="10" r="7.5" fill="rgba(183,45,64,0.22)" class="xmas-g-desk"/><circle cx="500" cy="10" r="3.2" fill="#B72D40" class="xmas-g-desk"/>' +
            '<circle cx="700" cy="10" r="8" fill="rgba(255,228,170,0.22)"/><circle cx="700" cy="10" r="3.4" fill="#FFE4AA"/>' +
            '<circle cx="900" cy="10" r="7.5" fill="rgba(36,84,63,0.22)" class="xmas-g-desk"/><circle cx="900" cy="10" r="3.2" fill="#24543F" class="xmas-g-desk"/>' +
            '<circle cx="1100" cy="10" r="8" fill="rgba(248,178,41,0.22)"/><circle cx="1100" cy="10" r="3.4" fill="#F8B229"/>' +
            '</g>' +
            '<g class="xmas-g-b">' +
            '<circle cx="200" cy="5" r="7" fill="rgba(248,178,41,0.2)" class="xmas-g-desk"/><circle cx="200" cy="5" r="3" fill="#E7C780" class="xmas-g-desk"/>' +
            '<circle cx="400" cy="5" r="7" fill="rgba(255,228,170,0.22)"/><circle cx="400" cy="5" r="3.1" fill="#FFE4AA"/>' +
            '<circle cx="600" cy="5" r="7.5" fill="rgba(255,228,170,0.24)"/><circle cx="600" cy="5" r="3.2" fill="#FFE4AA"/>' +
            '<circle cx="800" cy="5" r="7" fill="rgba(248,178,41,0.2)" class="xmas-g-desk"/><circle cx="800" cy="5" r="3" fill="#E7C780" class="xmas-g-desk"/>' +
            '<circle cx="1000" cy="5" r="7" fill="rgba(183,45,64,0.22)"/><circle cx="1000" cy="5" r="3" fill="#B72D40"/>' +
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

    /* Layer 4 — Split Snow Architecture:
       - Global Snowfall Canvas (#fpass-xmas-snow, z-35): falling flakes & brushed scatter particles ONLY
       - Local Snow Accumulation Canvases (.xmas-local-snow): DOM-attached inside each [data-snow-surface] component
         in 100% local coordinates — 0px scroll drift on mobile/iOS Safari and 100% isolated behind modals */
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
        var scatters = [];
        var surfaces = [];
        var STEP = 3.5;
        var PAD_X = 2;
        var PAD_TOP = 18;
        var LOCAL_H = 36;
        var physicsOn = state.cfg.snowPhysics !== false;
        var accumOn = physicsOn && state.cfg.snowAccumulation !== false && state.cfg.snowCaps !== false;
        var brushOn = physicsOn && accumOn && state.cfg.snowBrush !== false;
        var mult = state.cfg.intensity === 'minimal' ? 0.55 : (state.cfg.intensity === 'immersive' ? 1.2 : 0.92);

        if (accumOn) document.documentElement.classList.add('xmas-dyn-snow');
        else document.documentElement.classList.remove('xmas-dyn-snow');

        function smoothstep(t) {
            var x = Math.max(0, Math.min(1, t));
            return x * x * (3 - 2 * x);
        }

        function orgWave(u, seed) {
            return 0.52 * Math.sin(u * 4.3 + seed) +
                0.31 * Math.sin(u * 9.7 + seed * 1.9 + 1.1) +
                0.17 * Math.sin(u * 15.1 + seed * 0.6 + 2.4);
        }

        function roundedRectPath(c2d, x, y, w, h, r) {
            var rad = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
            c2d.beginPath();
            c2d.moveTo(x + rad, y);
            c2d.lineTo(x + w - rad, y);
            c2d.quadraticCurveTo(x + w, y, x + w, y + rad);
            c2d.lineTo(x + w, y + h - rad);
            c2d.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
            c2d.lineTo(x + rad, y + h);
            c2d.quadraticCurveTo(x, y + h, x, y + h - rad);
            c2d.lineTo(x, y + rad);
            c2d.quadraticCurveTo(x, y, x + rad, y);
            c2d.closePath();
        }

        function ensureLocalCanvas(el, anchor, cssW, cssH) {
            var lc = null;
            for (var ch = 0; ch < el.children.length; ch++) {
                if (el.children[ch].classList && el.children[ch].classList.contains('xmas-local-snow')) {
                    lc = el.children[ch];
                    break;
                }
            }
            if (!lc) {
                lc = document.createElement('canvas');
                lc.className = 'xmas-local-snow ' + (anchor === 'bottom' ? 'is-bottom' : 'is-top');
                lc.setAttribute('aria-hidden', 'true');
                el.appendChild(lc);
            }
            var bw = Math.max(1, Math.round(cssW * dpr));
            var bh = Math.max(1, Math.round(cssH * dpr));
            if (lc.width !== bw || lc.height !== bh) {
                lc.width = bw;
                lc.height = bh;
                lc.style.width = cssW + 'px';
                lc.style.height = cssH + 'px';
            }
            return lc;
        }

        function renderLocalSegment(c2d, s, a0, b0, dx) {
            var minTopY = 1e9;
            var maxBotY = -1e9;
            for (var k = a0; k <= b0; k++) {
                var ty = s.contourY[k] - s.heights[k];
                var tap = Math.min(1, s.heights[k] / 3.0);
                var by = s.anchor === 'bottom'
                    ? (s.cssH + 2)
                    : (s.contourY[k] + (s.overlap + s.drips[k]) * tap);
                if (ty < minTopY) minTopY = ty;
                if (by > maxBotY) maxBotY = by;
            }
            if (maxBotY - minTopY < 1.0) return;

            c2d.beginPath();
            c2d.moveTo(s.drawLeft + a0 * dx, s.contourY[a0] - s.heights[a0]);
            for (var i = a0; i < b0; i++) {
                var x1 = s.drawLeft + i * dx;
                var y1 = s.contourY[i] - s.heights[i];
                var x2 = s.drawLeft + (i + 1) * dx;
                var y2 = s.contourY[i + 1] - s.heights[i + 1];
                c2d.quadraticCurveTo(x1, y1, (x1 + x2) * 0.5, (y1 + y2) * 0.5);
            }
            c2d.lineTo(s.drawLeft + b0 * dx, s.contourY[b0] - s.heights[b0]);

            if (s.anchor === 'bottom') {
                c2d.lineTo(s.drawLeft + b0 * dx, s.cssH + 4);
                c2d.lineTo(s.drawLeft + a0 * dx, s.cssH + 4);
            } else {
                var tapEnd = Math.min(1, s.heights[b0] / 3.0);
                c2d.lineTo(s.drawLeft + b0 * dx, s.contourY[b0] + (s.overlap + s.drips[b0]) * tapEnd);
                for (var j = b0; j > a0; j--) {
                    var bx1 = s.drawLeft + j * dx;
                    var bt1 = Math.min(1, s.heights[j] / 3.0);
                    var by1 = s.contourY[j] + (s.overlap + s.drips[j]) * bt1;
                    var bx2 = s.drawLeft + (j - 1) * dx;
                    var bt2 = Math.min(1, s.heights[j - 1] / 3.0);
                    var by2 = s.contourY[j - 1] + (s.overlap + s.drips[j - 1]) * bt2;
                    c2d.quadraticCurveTo(bx1, by1, (bx1 + bx2) * 0.5, (by1 + by2) * 0.5);
                }
                var tapStart = Math.min(1, s.heights[a0] / 3.0);
                c2d.lineTo(s.drawLeft + a0 * dx, s.contourY[a0] + (s.overlap + s.drips[a0]) * tapStart);
            }
            c2d.closePath();

            var grad = c2d.createLinearGradient(0, minTopY, 0, maxBotY);
            if (s.anchor === 'bottom') {
                grad.addColorStop(0, '#FFFFFF');
                grad.addColorStop(0.45, '#EEF4FD');
                grad.addColorStop(0.82, '#C7D6EE');
                grad.addColorStop(1, '#AEBEE0');
            } else {
                grad.addColorStop(0, '#FFFFFF');
                grad.addColorStop(0.58, '#F3F8FE');
                grad.addColorStop(1, '#C9D9EC');
            }

            c2d.save();
            if (s.anchor !== 'bottom') {
                c2d.shadowColor = 'rgba(8, 15, 28, 0.32)';
                c2d.shadowBlur = s.kind === 'timeline-node' ? 3 : 5;
                c2d.shadowOffsetX = 0;
                c2d.shadowOffsetY = s.kind === 'timeline-node' ? 1.5 : 2;
            }
            c2d.fillStyle = grad;
            c2d.fill();

            c2d.shadowColor = 'transparent';
            c2d.clip();
            var sheen = c2d.createLinearGradient(0, minTopY, 0, minTopY + Math.max(4, (maxBotY - minTopY) * 0.45));
            sheen.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
            sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
            c2d.fillStyle = sheen;
            c2d.fillRect(s.drawLeft + a0 * dx - 2, minTopY - 1, (b0 - a0) * dx + 4, (maxBotY - minTopY) * 0.55 + 2);
            c2d.restore();
        }

        function renderLocalSurface(s) {
            var c2d = s.lctx;
            if (!c2d) return;
            c2d.setTransform(dpr, 0, 0, dpr, 0, 0);
            c2d.clearRect(0, 0, s.cssW, s.cssH);

            var dx = s.w / Math.max(1, s.cols - 1);
            c2d.save();
            if (s.anchor === 'bottom' && s.brBot > 0) {
                roundedRectPath(c2d, 0, -s.brBot, s.cssW, s.cssH + s.brBot, s.brBot);
                c2d.clip();
            }

            var c = 0;
            while (c < s.cols) {
                while (c < s.cols && s.heights[c] <= 0.35) c++;
                if (c >= s.cols) break;
                var a = c;
                while (c < s.cols && s.heights[c] > 0.35) c++;
                var b = c - 1;
                var a0 = Math.max(0, a - 1);
                var b0 = Math.min(s.cols - 1, b + 1);
                if (b0 > a0) renderLocalSegment(c2d, s, a0, b0, dx);
            }
            c2d.restore();
            s.dirty = false;
        }

        function syncSurfaces() {
            if (!accumOn) { surfaces = []; return; }
            var nodes = document.querySelectorAll('[data-snow-surface]');
            var mobile = window.innerWidth < 640;
            var prevMap = new Map();
            for (var p = 0; p < surfaces.length; p++) prevMap.set(surfaces[p].el, surfaces[p]);
            var next = [];
            var seen = new Set();

            for (var i = 0; i < nodes.length; i++) {
                var el = nodes[i];
                var r = el.getBoundingClientRect();
                if (r.width < 18 || r.height < 14) continue;
                seen.add(el);
                var kind = el.getAttribute('data-snow-surface') || 'card';
                var cs = getComputedStyle(el);
                var br = parseFloat(cs.borderTopLeftRadius) || 16;
                var brBot = parseFloat(cs.borderBottomLeftRadius) || 24;

                var anchor = kind === 'pet-bottom' ? 'bottom' : 'top';
                var cssW = anchor === 'bottom' ? Math.round(r.width) : Math.round(r.width + PAD_X * 2);
                var cssH = LOCAL_H;
                var lc = ensureLocalCanvas(el, anchor, cssW, cssH);
                var lctx = lc.getContext('2d');

                var old = prevMap.get(el);
                if (old && old.kind === kind && Math.abs(old.elW - r.width) < 1.5 && Math.abs(old.elH - r.height) < 1.5 && old.lc === lc) {
                    old.rect = r;
                    next.push(old);
                    continue;
                }

                var localLeft, localRight, w, drawLeft, cols, contourY, drips, maxHArr, overlap = 2.8;
                var seed = 1.7 + i * 2.31;

                if (kind === 'pet-bottom') {
                    localLeft = 0;
                    localRight = r.width;
                    w = r.width;
                    drawLeft = 0;
                    cols = Math.max(14, Math.ceil(w / STEP) + 1);
                    contourY = new Float32Array(cols);
                    drips = new Float32Array(cols);
                    maxHArr = new Float32Array(cols);
                    for (var cb = 0; cb < cols; cb++) {
                        var ub = cb / (cols - 1);
                        contourY[cb] = cssH;
                        var side = Math.pow(Math.abs(ub * 2 - 1), 1.45);
                        maxHArr[cb] = (mobile ? 8.5 : 13) + side * (mobile ? 5.5 : 11);
                    }
                } else if (kind === 'timeline-node') {
                    var cx = r.width * 0.5;
                    var cy = r.height * 0.5;
                    var rad = r.width * 0.5;
                    var span = rad * 0.86;
                    localLeft = cx - span;
                    localRight = cx + span;
                    w = localRight - localLeft;
                    drawLeft = PAD_X + localLeft;
                    overlap = 2.2;
                    cols = Math.max(11, Math.ceil(w / 2.2) + 1);
                    contourY = new Float32Array(cols);
                    drips = new Float32Array(cols);
                    maxHArr = new Float32Array(cols);
                    for (var ct = 0; ct < cols; ct++) {
                        var ut = ct / (cols - 1);
                        var xt = localLeft + ut * w;
                        var dxt = xt - cx;
                        contourY[ct] = PAD_TOP + (cy - Math.sqrt(Math.max(0, rad * rad - dxt * dxt)));
                        var arcFade = Math.pow(Math.sin(ut * Math.PI), 0.52);
                        drips[ct] = 0.7 * arcFade;
                        maxHArr[ct] = 4.6 * arcFade;
                    }
                } else if (kind === 'cta-primary' || kind === 'cta-secondary') {
                    var isPri = kind === 'cta-primary';
                    localLeft = r.width * (isPri ? 0.10 : 0.12);
                    localRight = r.width * (isPri ? 0.75 : 0.62);
                    w = Math.max(24, localRight - localLeft);
                    drawLeft = PAD_X + localLeft;
                    var pillR = r.height * 0.5;
                    overlap = isPri ? 2.8 : 2.5;
                    cols = Math.max(10, Math.ceil(w / 3) + 1);
                    contourY = new Float32Array(cols);
                    drips = new Float32Array(cols);
                    maxHArr = new Float32Array(cols);
                    for (var cc = 0; cc < cols; cc++) {
                        var uc = cc / (cols - 1);
                        var xc = localLeft + uc * w;
                        var cyTop = 0.5;
                        if (xc < pillR) {
                            var dxc = pillR - xc;
                            cyTop = pillR - Math.sqrt(Math.max(0, pillR * pillR - dxc * dxc));
                        } else if (xc > r.width - pillR) {
                            var dxcR = xc - (r.width - pillR);
                            cyTop = pillR - Math.sqrt(Math.max(0, pillR * pillR - dxcR * dxcR));
                        }
                        contourY[cc] = PAD_TOP + cyTop;
                        var endFade = smoothstep(Math.min(uc, 1 - uc) / 0.22);
                        var dripRaw = Math.max(0, Math.sin(uc * 9.2 + seed) * 0.65 + Math.sin(uc * 16.4 + 1.2) * 0.35);
                        drips[cc] = Math.pow(dripRaw, 2) * (isPri ? 3.2 : 2.5) * endFade;
                        maxHArr[cc] = (isPri ? 7.2 : 6.4) * endFade;
                    }
                } else {
                    var isStats = kind === 'pet-stats';
                    localLeft = 2.5;
                    localRight = r.width - 2.5;
                    w = Math.max(24, localRight - localLeft);
                    drawLeft = PAD_X + localLeft;
                    var cornerR = Math.min(br, r.height * 0.45, w * 0.18);
                    overlap = isStats ? 3.0 : 2.8;
                    cols = Math.max(12, Math.ceil(w / STEP) + 1);
                    contourY = new Float32Array(cols);
                    drips = new Float32Array(cols);
                    maxHArr = new Float32Array(cols);
                    for (var csIdx = 0; csIdx < cols; csIdx++) {
                        var us = csIdx / (cols - 1);
                        var xs = localLeft + us * w;
                        var syTop = 0.5;
                        if (xs < cornerR) {
                            var dxs = cornerR - xs;
                            syTop = cornerR - Math.sqrt(Math.max(0, cornerR * cornerR - dxs * dxs));
                        } else if (xs > r.width - cornerR) {
                            var dxsR = xs - (r.width - cornerR);
                            syTop = cornerR - Math.sqrt(Math.max(0, cornerR * cornerR - dxsR * dxsR));
                        }
                        contourY[csIdx] = PAD_TOP + syTop;
                        var distEdge = Math.min(xs - localLeft, localRight - xs);
                        var cFade = smoothstep(distEdge / Math.max(10, cornerR * 0.9));
                        var dWave = Math.max(0, Math.sin(us * 11.2 + seed) * 0.58 + Math.sin(us * 19.3 + 1.4) * 0.42);
                        drips[csIdx] = Math.pow(dWave, 1.8) * (isStats ? 4.2 : 3.4) * cFade;
                        maxHArr[csIdx] = (isStats ? 11.5 : 10.5) * cFade;
                    }
                }

                var hArr = new Float32Array(cols);
                for (var k = 0; k < cols; k++) {
                    var uk = k / (cols - 1);
                    var wv = orgWave(uk, seed) * 0.5 + 0.5;
                    if (kind === 'pet-bottom') {
                        var sb = Math.pow(Math.abs(uk * 2 - 1), 1.45);
                        var hill1 = Math.exp(-Math.pow((uk - 0.14) / 0.12, 2)) * (mobile ? 3.5 : 7);
                        var hill2 = Math.exp(-Math.pow((uk - 0.84) / 0.13, 2)) * (mobile ? 4.0 : 8);
                        var hill3 = Math.exp(-Math.pow((uk - 0.46) / 0.16, 2)) * (mobile ? 1.8 : 4);
                        hArr[k] = Math.min(maxHArr[k], (mobile ? 4.5 : 7.0) + sb * (mobile ? 4.5 : 9.5) + wv * (mobile ? 2.2 : 4.0) + hill1 + hill2 + hill3);
                    } else if (kind === 'timeline-node') {
                        var tf = Math.pow(Math.sin(uk * Math.PI), 0.52);
                        hArr[k] = Math.min(maxHArr[k], (2.6 + wv * 1.6) * tf);
                    } else if (kind === 'cta-primary' || kind === 'cta-secondary') {
                        var ef = smoothstep(Math.min(uk, 1 - uk) / 0.22);
                        var baseCta = kind === 'cta-primary' ? (3.8 + wv * 3.0) : (3.2 + wv * 2.6);
                        hArr[k] = Math.min(maxHArr[k], baseCta * ef);
                    } else {
                        var isSt = kind === 'pet-stats';
                        var dEdge = Math.min((localLeft + uk * w) - localLeft, localRight - (localLeft + uk * w));
                        var cf = smoothstep(dEdge / Math.max(10, (Math.min(br, r.height * 0.45, w * 0.18)) * 0.9));
                        var mound1 = Math.exp(-Math.pow((uk - 0.24) / 0.12, 2)) * (isSt ? 3.8 : 3.0);
                        var mound2 = Math.exp(-Math.pow((uk - 0.72) / 0.14, 2)) * (isSt ? 3.4 : 2.6);
                        var baseCard = isSt ? (4.8 + wv * 3.2 + mound1 + mound2) : (4.2 + wv * 3.0 + mound1 + mound2);
                        hArr[k] = Math.min(maxHArr[k], baseCard * cf);
                    }
                }

                var surf = {
                    el: el, lc: lc, lctx: lctx, kind: kind, anchor: anchor,
                    elW: r.width, elH: r.height, cssW: cssW, cssH: cssH, brBot: brBot,
                    localLeft: localLeft, localRight: localRight, drawLeft: drawLeft, w: w,
                    cols: cols, heights: hArr, maxHArr: maxHArr, contourY: contourY,
                    drips: drips, overlap: overlap, rect: r, dirty: true
                };
                renderLocalSurface(surf);
                next.push(surf);
            }

            /* Remove stale local canvases from elements no longer present */
            for (var rm = 0; rm < surfaces.length; rm++) {
                if (!seen.has(surfaces[rm].el) && surfaces[rm].lc && surfaces[rm].lc.parentNode) {
                    surfaces[rm].lc.parentNode.removeChild(surfaces[rm].lc);
                }
            }
            surfaces = next;
        }

        function refreshRects() {
            for (var i = 0; i < surfaces.length; i++) {
                surfaces[i].rect = surfaces[i].el.getBoundingClientRect();
            }
        }

        function deposit(s, col, amount) {
            if (col < 0 || col >= s.cols) return;
            var cap = s.maxHArr[col];
            if (cap <= 0.4) return;
            s.heights[col] = Math.min(cap, s.heights[col] + amount);
            if (col > 0 && s.maxHArr[col - 1] > 0.4) s.heights[col - 1] = Math.min(s.maxHArr[col - 1], s.heights[col - 1] + amount * 0.45);
            if (col + 1 < s.cols && s.maxHArr[col + 1] > 0.4) s.heights[col + 1] = Math.min(s.maxHArr[col + 1], s.heights[col + 1] + amount * 0.45);
            s.dirty = true;
        }

        function smoothSurface(s) {
            var h = s.heights;
            for (var i = 1; i < s.cols - 1; i++) {
                if (h[i] <= 0.01 && h[i - 1] <= 0.01 && h[i + 1] <= 0.01) continue;
                h[i] = h[i] * 0.86 + (h[i - 1] + h[i + 1]) * 0.07;
                if (h[i] < 0.35) h[i] = 0;
            }
            s.dirty = true;
        }

        function spawnScatter(x, y, vx, vy) {
            if (scatters.length >= 64) return;
            scatters.push({
                x: x, y: y,
                vx: vx * (0.22 + Math.random() * 0.32) + (Math.random() - 0.5) * 48,
                vy: vy * 0.14 - 22 - Math.random() * 36,
                r: 1.4 + Math.random() * 1.9,
                life: 0.52 + Math.random() * 0.45,
                age: 0
            });
        }

        var modalOpen = false;
        var lastPtr = { x: -999, y: -999, t: 0 };
        var onPointerMove = function (e) {
            /* Chỉ gạt tuyết bằng chuột desktop; tắt touch brushing trên mobile để không bao giờ xung đột với cuộn trang iOS/Android */
            if (!brushOn || !surfaces.length || document.hidden || modalOpen || e.pointerType !== 'mouse') return;
            var px = e.clientX;
            var py = e.clientY;
            var now = performance.now();
            var dt = Math.max(8, now - lastPtr.t);
            var vx = lastPtr.t ? ((px - lastPtr.x) / dt) * 1000 : 0;
            var vy = lastPtr.t ? ((py - lastPtr.y) / dt) * 1000 : 0;
            var speed = Math.hypot(vx, vy);
            lastPtr.x = px; lastPtr.y = py; lastPtr.t = now;
            if (speed < 30) return;

            var radius = 32;
            var power = Math.min(1, speed / 750);

            for (var i = 0; i < surfaces.length; i++) {
                var s = surfaces[i];
                var r = s.el.getBoundingClientRect();
                s.rect = r;
                var lx = px - r.left;
                if (lx + radius < s.localLeft || lx - radius > s.localRight) continue;
                var surfTopVp = s.anchor === 'bottom' ? (r.bottom - 28) : (r.top - 16);
                var surfBotVp = s.anchor === 'bottom' ? (r.bottom + 6) : (r.top + 18);
                if (py + radius < surfTopVp || py - radius > surfBotVp) continue;

                var dx = s.w / Math.max(1, s.cols - 1);
                var cStart = Math.max(0, Math.floor((lx - radius - s.localLeft) / dx));
                var cEnd = Math.min(s.cols - 1, Math.ceil((lx + radius - s.localLeft) / dx));
                var displaced = 0;
                for (var c = cStart; c <= cEnd; c++) {
                    var cx = s.localLeft + c * dx;
                    var dist = Math.abs(cx - lx);
                    if (dist >= radius) continue;
                    var cyVp = s.anchor === 'bottom'
                        ? (r.bottom - s.heights[c] * 0.5)
                        : (r.top + (s.contourY[c] - PAD_TOP) - s.heights[c] * 0.5);
                    if (Math.abs(py - cyVp) > radius) continue;
                    var factor = (1 - dist / radius) * (0.42 + 0.58 * power);
                    var removed = s.heights[c] * factor;
                    if (removed > 0.12) {
                        var rem = s.heights[c] - removed;
                        s.heights[c] = rem < 0.45 ? 0 : rem;
                        displaced += removed;
                    }
                }
                if (displaced > 0.35) {
                    var push = displaced * 0.14;
                    if (cStart > 1) deposit(s, cStart - 1, push);
                    if (cEnd + 1 < s.cols) deposit(s, cEnd + 1, push);
                    smoothSurface(s);
                    var count = Math.min(7, 3 + Math.floor(power * 4));
                    var midCol = Math.min(s.cols - 1, Math.max(0, Math.round((lx - s.localLeft) / dx)));
                    var syVp = s.anchor === 'bottom' ? (r.bottom - 4) : (r.top + (s.contourY[midCol] - PAD_TOP) - 2);
                    for (var n = 0; n < count; n++) {
                        spawnScatter(px + (Math.random() - 0.5) * 14, syVp, vx, vy);
                    }
                }
            }
        };

        function makeFlake(randomY) {
            var roll = Math.random();
            var d = roll < 0.36 ? 0 : (roll < 0.86 ? 1 : 2);
            var r = d === 0 ? (1.1 + Math.random() * 0.8) : (d === 1 ? (2.1 + Math.random() * 1.4) : (5.0 + Math.random() * 2.5));
            var vy = d === 0 ? (14 + Math.random() * 9) : (d === 1 ? (26 + Math.random() * 16) : (38 + Math.random() * 16));
            return {
                d: d,
                x: Math.random() * width,
                y: randomY ? Math.random() * height : -14 - Math.random() * 30,
                r: r,
                vy: vy,
                vx: (Math.random() - 0.5) * (d === 2 ? 16 : 10) + (d === 0 ? 3 : 6),
                swayAmp: d === 0 ? (5 + Math.random() * 7) : (10 + Math.random() * 14),
                swayFreq: 0.32 + Math.random() * 0.7,
                phase: Math.random() * Math.PI * 2,
                alpha: d === 0 ? 0.44 : (d === 1 ? 0.78 : 0.56)
            };
        }

        function resize() {
            width = window.innerWidth;
            height = window.innerHeight;
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = Math.floor(width * dpr);
            canvas.height = Math.floor(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            var base = width < 640 ? 16 : 40;
            var target = Math.max(12, Math.min(46, Math.round(base * mult)));
            while (flakes.length < target) flakes.push(makeFlake(true));
            if (flakes.length > target) flakes.length = target;
            syncSurfaces();
        }

        resize();
        var resizeTimer = 0;
        var scrollTimer = 0;
        var onResize = function () { clearTimeout(resizeTimer); resizeTimer = setTimeout(resize, 140); };
        var onScroll = function () {
            /* Visual local snow moves automatically via native DOM layout; refresh collision rects only after scroll settles */
            clearTimeout(scrollTimer);
            scrollTimer = setTimeout(refreshRects, 140);
        };
        window.addEventListener('resize', onResize, { passive: true });
        window.addEventListener('scroll', onScroll, { passive: true });
        if (brushOn) document.addEventListener('pointermove', onPointerMove, { passive: true });

        var ro = null;
        if (typeof ResizeObserver !== 'undefined' && accumOn) {
            ro = new ResizeObserver(function () { onResize(); });
            var rootMain = document.getElementById('main') || document.body;
            if (rootMain) ro.observe(rootMain);
        }

        var rafId = 0;
        var alive = true;
        var last = performance.now();
        var resyncAt = last + 1200;
        var quietStudy = false;
        var quietCheckAt = 0;

        function tick(now) {
            if (!alive || document.hidden) { rafId = 0; return; }
            var dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
            last = now;
            var t = now / 1000;
            var focus = state.user && state.user.focusMode;

            if (now > quietCheckAt) {
                quietCheckAt = now + 260;
                modalOpen = !!document.querySelector('[role="dialog"][aria-modal="true"]');
                quietStudy = modalOpen || !!document.querySelector('.drill-stage, .scene');
            }

            if (accumOn && now > resyncAt) {
                resyncAt = now + 1800;
                syncSurfaces();
            }

            ctx.clearRect(0, 0, width, height);

            /* 1. Redraw ONLY dirty local snow canvases (zero work during scroll or idle!) */
            if (accumOn && !focus) {
                for (var sIdx = 0; sIdx < surfaces.length; sIdx++) {
                    if (surfaces[sIdx].dirty) renderLocalSurface(surfaces[sIdx]);
                }
            }

            /* 2. Global Snowfall Layer (paused visually via CSS when modal is open) */
            if (!modalOpen) {
                for (var i = 0; i < flakes.length; i++) {
                    var f = flakes[i];
                    if ((focus || quietStudy) && f.d === 2) continue;
                    var prevY = f.y;
                    f.y += f.vy * dt;
                    f.x += (f.vx + Math.sin(t * f.swayFreq + f.phase) * f.swayAmp) * dt;

                    var landed = false;
                    if (accumOn && !focus && f.d === 1 && surfaces.length) {
                        for (var si = 0; si < surfaces.length; si++) {
                            var s = surfaces[si];
                            var sr = s.rect;
                            if (!sr || sr.bottom < 0 || sr.top > height) continue;
                            var lx = f.x - sr.left;
                            if (lx < s.localLeft || lx > s.localRight) continue;
                            var col = Math.min(s.cols - 1, Math.max(0, Math.round(((lx - s.localLeft) / s.w) * (s.cols - 1))));
                            var topVp = s.anchor === 'bottom'
                                ? (sr.bottom - s.heights[col])
                                : (sr.top + (s.contourY[col] - PAD_TOP) - s.heights[col]);
                            if (prevY <= topVp + 3 && f.y >= topVp - 1) {
                                deposit(s, col, s.kind === 'pet-bottom' ? 1.1 : 0.65);
                                smoothSurface(s);
                                f.y = -10 - Math.random() * 20;
                                f.x = Math.random() * width;
                                landed = true;
                                break;
                            }
                        }
                    }
                    if (landed) continue;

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
                    }
                }

                /* 3. Brushed scatter particles */
                for (var sc = scatters.length - 1; sc >= 0; sc--) {
                    var p = scatters[sc];
                    p.age += dt;
                    if (p.age >= p.life) { scatters.splice(sc, 1); continue; }
                    p.vy += 155 * dt;
                    p.vx *= 0.96;
                    p.x += p.vx * dt;
                    p.y += p.vy * dt;
                    ctx.globalAlpha = Math.max(0, (1 - p.age / p.life) * 0.9);
                    ctx.fillStyle = '#FFFFFF';
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
                    ctx.fill();
                }
            }

            ctx.globalAlpha = 1;
            rafId = requestAnimationFrame(tick);
        }

        var onVis = function () {
            if (!document.hidden && alive && !rafId) {
                last = performance.now();
                syncSurfaces();
                rafId = requestAnimationFrame(tick);
            }
        };
        document.addEventListener('visibilitychange', onVis);
        rafId = requestAnimationFrame(tick);

        state.snowStop = function () {
            alive = false;
            document.documentElement.classList.remove('xmas-dyn-snow');
            if (rafId) cancelAnimationFrame(rafId);
            clearTimeout(resizeTimer);
            clearTimeout(scrollTimer);
            window.removeEventListener('resize', onResize);
            window.removeEventListener('scroll', onScroll);
            document.removeEventListener('pointermove', onPointerMove);
            document.removeEventListener('visibilitychange', onVis);
            if (ro) try { ro.disconnect(); } catch (e) {}
            if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
            var locals = document.querySelectorAll('.xmas-local-snow');
            for (var l = 0; l < locals.length; l++) {
                if (locals[l].parentNode) locals[l].parentNode.removeChild(locals[l]);
            }
        };
    }

    function stopSnow() {
        document.documentElement.classList.remove('xmas-dyn-snow');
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

    /* =========================================================================
       SHARED SINGLETON AUDIO ENGINE (Web Audio API GainNode + Autoplay Unlock)
       - Works on iOS Safari / Android Chrome where HTMLAudioElement.volume is read-only
       - Single audio instance across route/theme/modal transitions
       - Smooth fade-in, Audio Ducking during pronunciation, synced sliders everywhere
       ========================================================================= */
    var audioCtrl = {
        el: null,
        ctx: null,
        srcNode: null,
        gainNode: null,
        webAudioOk: false,
        pref: null,
        trackTitle: 'Nhạc Noel',
        waitingGesture: false,
        ducked: false,
        duckTimer: 0,
        gestureBound: false,
        subs: []
    };

    function notifyAudio() {
        var snap = getAudioState();
        for (var i = 0; i < audioCtrl.subs.length; i++) {
            try { audioCtrl.subs[i](snap); } catch (e) {}
        }
    }

    function getAudioState() {
        var el = audioCtrl.el;
        var pref = audioCtrl.pref || readMusicPref(state.cfg && state.cfg.musicVolume);
        var playing = !!(el && !el.paused && !el.ended);
        var muted = !!(pref.muted || pref.volume <= 0);
        return {
            ready: !!el,
            playing: playing,
            waitingGesture: audioCtrl.waitingGesture,
            volume: muted ? 0 : pref.volume,
            savedVolume: pref.volume,
            muted: muted,
            trackTitle: audioCtrl.trackTitle,
            webAudio: audioCtrl.webAudioOk
        };
    }

    function ensureAudioGraph() {
        var el = audioCtrl.el;
        if (!el) return false;
        if (audioCtrl.ctx) {
            if (audioCtrl.ctx.state === 'suspended') {
                try { audioCtrl.ctx.resume().catch(function () {}); } catch (e) {}
            }
            return audioCtrl.webAudioOk;
        }
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        try {
            var ac = new AC();
            var src = ac.createMediaElementSource(el);
            var gain = ac.createGain();
            src.connect(gain);
            gain.connect(ac.destination);
            audioCtrl.ctx = ac;
            audioCtrl.srcNode = src;
            audioCtrl.gainNode = gain;
            audioCtrl.webAudioOk = true;
            /* Keep native audio.volume = 1 so GainNode controls 100% of output without double attenuation */
            el.volume = 1;
            if (ac.state === 'suspended') {
                try { ac.resume().catch(function () {}); } catch (e) {}
            }
            return true;
        } catch (e) {
            audioCtrl.webAudioOk = false;
            return false;
        }
    }

    function applyAudioGain(rampSec) {
        var el = audioCtrl.el;
        var pref = audioCtrl.pref;
        if (!el || !pref) return;
        var muted = !!(pref.muted || pref.volume <= 0);
        var target = muted ? 0 : (pref.volume * (audioCtrl.ducked ? 0.2 : 1));
        el.muted = muted;
        if (audioCtrl.webAudioOk && audioCtrl.gainNode && audioCtrl.ctx) {
            var now = audioCtrl.ctx.currentTime;
            var tc = typeof rampSec === 'number' && rampSec > 0 ? rampSec : 0.035;
            try {
                audioCtrl.gainNode.gain.cancelScheduledValues(now);
                audioCtrl.gainNode.gain.setTargetAtTime(target, now, tc);
            } catch (e) {
                audioCtrl.gainNode.gain.value = target;
            }
            el.volume = 1;
        } else {
            el.volume = Math.max(0, Math.min(1, target));
        }
    }

    function disarmGesture() {
        if (!audioCtrl.gestureBound) return;
        audioCtrl.gestureBound = false;
        audioCtrl.waitingGesture = false;
        window.removeEventListener('click', onFirstGesture, true);
        window.removeEventListener('pointerdown', onFirstGesture, true);
        window.removeEventListener('keydown', onFirstGesture, true);
        notifyAudio();
    }

    function onFirstGesture(ev) {
        if (state.playerNode && ev && ev.target && state.playerNode.contains(ev.target)) return;
        if (!audioCtrl.el || !audioCtrl.pref || !audioCtrl.pref.wantPlay) {
            disarmGesture();
            return;
        }
        ensureAudioGraph();
        if (audioCtrl.webAudioOk && audioCtrl.gainNode && audioCtrl.ctx) {
            try { audioCtrl.gainNode.gain.setValueAtTime(0.0001, audioCtrl.ctx.currentTime); } catch (e) {}
        }
        var p = audioCtrl.el.play();
        if (p && typeof p.then === 'function') {
            p.then(function () {
                disarmGesture();
                applyAudioGain(0.16);
                notifyAudio();
            }).catch(function () {
                /* Wait for next valid activation (e.g. click/tap) if pointerdown wasn't accepted */
            });
        } else {
            disarmGesture();
            applyAudioGain(0.16);
            notifyAudio();
        }
    }

    function armGesture() {
        if (audioCtrl.gestureBound) return;
        audioCtrl.gestureBound = true;
        audioCtrl.waitingGesture = true;
        window.addEventListener('click', onFirstGesture, { capture: true, passive: true });
        window.addEventListener('pointerdown', onFirstGesture, { capture: true, passive: true });
        window.addEventListener('keydown', onFirstGesture, { capture: true, passive: true });
        notifyAudio();
    }

    function setAudioVolume(v) {
        var pref = audioCtrl.pref;
        if (!pref) return;
        var clamped = Math.max(0, Math.min(1, Number(v) || 0));
        ensureAudioGraph();
        pref.hasUserVol = true;
        if (clamped <= 0) {
            pref.muted = true;
        } else {
            pref.volume = clamped;
            pref.muted = false;
        }
        saveMusicPref(pref);
        applyAudioGain(0.03);
        notifyAudio();
    }

    function toggleAudioMute() {
        var pref = audioCtrl.pref;
        if (!pref) return;
        ensureAudioGraph();
        var defaultVol = state.cfg && typeof state.cfg.musicVolume === 'number' ? state.cfg.musicVolume : 0.15;
        if (pref.muted || pref.volume <= 0) {
            pref.muted = false;
            if (pref.volume <= 0) pref.volume = defaultVol > 0 ? defaultVol : 0.15;
            pref.hasUserVol = true;
        } else {
            pref.muted = true;
        }
        saveMusicPref(pref);
        applyAudioGain(0.04);
        notifyAudio();
    }

    function toggleAudioPlay() {
        var el = audioCtrl.el;
        var pref = audioCtrl.pref;
        if (!el || !pref) return;
        disarmGesture();
        ensureAudioGraph();
        if (el.paused) {
            pref.wantPlay = true;
            if (pref.muted || pref.volume <= 0) {
                pref.muted = false;
                if (pref.volume <= 0) {
                    var defV = state.cfg && typeof state.cfg.musicVolume === 'number' && state.cfg.musicVolume > 0 ? state.cfg.musicVolume : 0.15;
                    pref.volume = defV;
                }
            }
            saveMusicPref(pref);
            if (audioCtrl.webAudioOk && audioCtrl.gainNode && audioCtrl.ctx) {
                try { audioCtrl.gainNode.gain.setValueAtTime(0.0001, audioCtrl.ctx.currentTime); } catch (e) {}
            }
            var p = el.play();
            if (p && typeof p.then === 'function') {
                p.then(function () { applyAudioGain(0.14); notifyAudio(); }).catch(notifyAudio);
            } else {
                applyAudioGain(0.14);
                notifyAudio();
            }
        } else {
            pref.wantPlay = false;
            saveMusicPref(pref);
            el.pause();
            notifyAudio();
        }
    }

    /* Audio Ducking: giảm nhạc nền xuống 20% khi phát âm từ vựng / luyện nghe, sau đó tăng mượt trở lại */
    function duck(durationMs) {
        var el = audioCtrl.el;
        if (!el || el.paused || (audioCtrl.pref && audioCtrl.pref.muted)) return;
        clearTimeout(audioCtrl.duckTimer);
        if (!audioCtrl.ducked) {
            audioCtrl.ducked = true;
            applyAudioGain(0.06);
        }
        audioCtrl.duckTimer = setTimeout(unduck, Math.max(1200, Math.min(8000, Number(durationMs) || 2200)));
    }

    function unduck() {
        clearTimeout(audioCtrl.duckTimer);
        if (!audioCtrl.ducked) return;
        audioCtrl.ducked = false;
        /* Không khôi phục nếu người dùng đã chủ động Pause hoặc Mute */
        if (!audioCtrl.el || audioCtrl.el.paused || (audioCtrl.pref && audioCtrl.pref.muted)) return;
        applyAudioGain(0.15);
    }

    function createHeaderPlayer(musicUrl, musicName, defaultVol) {
        if (!musicUrl || state.playerNode || (state.user && !state.user.music)) return;
        if (state.cfg && state.cfg.musicEnabled === false) return;

        var pref = readMusicPref(defaultVol);
        var trackTitle = cleanTrackName(musicName);
        audioCtrl.pref = pref;
        audioCtrl.trackTitle = trackTitle;

        if (!audioCtrl.el) {
            var audio = document.createElement('audio');
            audio.crossOrigin = 'anonymous';
            audio.setAttribute('playsinline', '');
            audio.setAttribute('webkit-playsinline', '');
            audio.src = musicUrl;
            audio.loop = !(state.cfg && state.cfg.loopEnabled === false);
            audio.preload = 'auto';
            audio.volume = pref.muted ? 0 : pref.volume;
            audio.muted = pref.muted;
            audio.addEventListener('play', notifyAudio);
            audio.addEventListener('pause', notifyAudio);
            audioCtrl.el = audio;
            state.audio = audio;
        } else {
            audioCtrl.el.loop = !(state.cfg && state.cfg.loopEnabled === false);
            applyAudioGain(0.03);
        }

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

        function renderState(snap) {
            var s = snap || getAudioState();
            wrap.classList.toggle('is-playing', s.playing);
            playBtn.classList.toggle('is-waiting', !s.playing && s.waitingGesture);
            playBtn.innerHTML = s.playing ? ICON_PAUSE : ICON_PLAY;
            playBtn.setAttribute('aria-label', s.playing ? 'Tạm dừng nhạc Giáng Sinh' : 'Phát nhạc Giáng Sinh');
            playBtn.title = s.playing ? 'Tạm dừng nhạc' : (s.waitingGesture ? 'Chạm bất kỳ đâu hoặc bấm để phát nhạc Noel' : 'Phát nhạc Giáng Sinh');
            muteBtn.innerHTML = s.muted ? ICON_MUTE : ICON_VOL;
            muteBtn.setAttribute('aria-label', s.muted ? 'Bật tiếng nhạc nền' : 'Tắt tiếng nhạc nền');
            var pVal = String(Math.round(s.volume * 100));
            if (volInput.value !== pVal) volInput.value = pVal;
            pct.textContent = pVal + '%';
        }

        audioCtrl.subs.push(renderState);

        playBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            toggleAudioPlay();
            if (open) scheduleCollapse();
        });

        muteBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            toggleAudioMute();
            scheduleCollapse();
        });

        volInput.addEventListener('input', function () {
            setAudioVolume(Number(volInput.value) / 100);
        });

        renderState();

        /* Autoplay policy: thử phát nếu Admin bật autoplay & user không Pause; nếu bị chặn thì mở khóa ở tương tác hợp lệ đầu tiên */
        var allowAuto = !(state.cfg && state.cfg.autoplayEnabled === false);
        if (allowAuto && pref.wantPlay && audioCtrl.el && audioCtrl.el.paused) {
            var p = audioCtrl.el.play();
            if (p && typeof p.then === 'function') {
                p.then(function () {
                    ensureAudioGraph();
                    applyAudioGain(0.16);
                    disarmGesture();
                    notifyAudio();
                }).catch(function () {
                    armGesture();
                });
            }
        }
    }

    function destroyPlayer() {
        clearTimeout(audioCtrl.duckTimer);
        disarmGesture();
        audioCtrl.subs = [];
        if (audioCtrl.el) {
            try { audioCtrl.el.pause(); audioCtrl.el.src = ''; } catch (e) {}
            audioCtrl.el = null;
            state.audio = null;
        }
        if (audioCtrl.ctx) {
            try { audioCtrl.ctx.close(); } catch (e) {}
            audioCtrl.ctx = null;
            audioCtrl.srcNode = null;
            audioCtrl.gainNode = null;
            audioCtrl.webAudioOk = false;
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
            if (cfg.musicUrl && cfg.musicEnabled !== false && state.user.music) {
                createHeaderPlayer(cfg.musicUrl, cfg.musicName, cfg.musicVolume);
            }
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
        else if (state.cfg && state.cfg.musicUrl && state.cfg.musicEnabled !== false && !state.playerNode) {
            createHeaderPlayer(state.cfg.musicUrl, state.cfg.musicName, state.cfg.musicVolume);
        }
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
        audio: {
            getState: getAudioState,
            setVolume: setAudioVolume,
            toggleMute: toggleAudioMute,
            togglePlay: toggleAudioPlay,
            subscribe: function (fn) {
                audioCtrl.subs.push(fn);
                return function () { audioCtrl.subs = audioCtrl.subs.filter(function (f) { return f !== fn; }); };
            }
        },
        subscribe: function (fn) {
            state.listeners.push(fn);
            return function () { state.listeners = state.listeners.filter(function (f) { return f !== fn; }); };
        }
    };
    init();
})(typeof window !== 'undefined' ? window : globalThis);

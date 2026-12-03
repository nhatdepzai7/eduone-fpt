/**
 * Cài đặt hiển thị chung của trang: danh sách video hướng dẫn.
 * Lưu ở fpass:site:guide. Admin sửa trong trang quản trị, trang chủ và /app đọc qua GET /api/exams?only=guide.
 */

import { redisCommand } from './ledger.js';

const KEY = 'fpass:site:guide';
const MAX_VIDEOS = 8;

function clip(value, max) {
    return String(value == null ? '' : value).replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, max);
}

function bad(message) {
    const err = new Error(message);
    err.code = 'bad-exam';
    return err;
}

/* Chỉ nhận link https của nơi trang nhúng được (khớp CSP frame-src và media-src). */
const ALLOWED = /^https:\/\/(?:(?:www\.|m\.)?youtube\.com|youtu\.be|(?:www\.|vt\.|vm\.)?tiktok\.com|drive\.google\.com)\/|^https:\/\/[^\s"'<>]+\.(?:mp4|webm)(?:\?[^\s"'<>]*)?$/i;

export function cleanGuide(input) {
    const list = Array.isArray(input && input.videos) ? input.videos : [];
    const videos = [];
    list.slice(0, MAX_VIDEOS).forEach((row, i) => {
        const url = clip(row && row.url, 400);
        if (!url) return;
        if (!ALLOWED.test(url)) throw bad('Video ' + (i + 1) + ': chỉ nhận link YouTube, TikTok, Google Drive hoặc file .mp4/.webm (https).');
        videos.push({ title: clip(row && row.title, 60) || ('Video ' + (videos.length + 1)), url });
    });
    return { videos };
}

export async function readGuide(env) {
    const raw = await redisCommand(env, ['GET', KEY]);
    if (!raw || typeof raw !== 'string') return { videos: [] };
    try {
        return cleanGuide(JSON.parse(raw));
    } catch (e) {
        return { videos: [] };
    }
}

export async function saveGuide(env, input) {
    const guide = cleanGuide(input);
    await redisCommand(env, ['SET', KEY, JSON.stringify(Object.assign({ updated: Date.now() }, guide))]);
    return guide;
}

/* ---------- Giao diện Giáng Sinh (Christmas Mode) & Nhạc nền ---------- */
const XMAS_KEY = 'fpass:site:christmas';
const XMAS_AUDIO_PREFIX = 'fpass:site:xmas:audio:';
const XMAS_UPLOAD_PREFIX = 'fpass:site:xmas:up:';
const XMAS_MAX_BYTES = 8 * 1024 * 1024;
const XMAS_MAX_CHUNKS = 16;
const XMAS_MAX_CHUNK_B64 = 760000;

const AUDIO_MIME_MAP = {
    'audio/mpeg': 'audio/mpeg',
    'audio/mp3': 'audio/mpeg',
    'audio/wav': 'audio/wav',
    'audio/x-wav': 'audio/wav',
    'audio/wave': 'audio/wav',
    'audio/ogg': 'audio/ogg',
    'application/ogg': 'audio/ogg'
};

function audioMimeFrom(type, name) {
    const t = String(type || '').toLowerCase().split(';')[0].trim();
    if (AUDIO_MIME_MAP[t]) return AUDIO_MIME_MAP[t];
    const ext = String(name || '').toLowerCase().match(/\.(mp3|wav|ogg)$/);
    if (!ext) return '';
    if (ext[1] === 'mp3') return 'audio/mpeg';
    if (ext[1] === 'wav') return 'audio/wav';
    return 'audio/ogg';
}

function cleanUploadId(value) {
    const id = String(value || '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 32);
    return id.length >= 8 ? id : '';
}

function base64ToBytes(b64) {
    if (typeof Buffer !== 'undefined' && typeof Buffer.from === 'function') {
        const buf = Buffer.from(b64, 'base64');
        return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
    }
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
}

function cleanVolume(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return 0.15;
    return Math.round(Math.max(0, Math.min(1, n)) * 100) / 100;
}

function cleanIntensity(value) {
    const v = String(value || '').toLowerCase().trim();
    return (v === 'minimal' || v === 'balanced' || v === 'immersive') ? v : 'balanced';
}

function cleanIso(value) {
    const s = clip(value, 32);
    if (!s) return '';
    const t = Date.parse(s);
    return Number.isFinite(t) ? s : '';
}

function defaultChristmas() {
    return {
        enabled: false,
        intensity: 'balanced',
        snow: true,
        snowPhysics: true,
        snowAccumulation: true,
        snowBrush: true,
        lights: true,
        snowCaps: true,
        petDecor: true,
        seasonalBg: true,
        startAt: '',
        endAt: '',
        musicEnabled: true,
        autoplayEnabled: true,
        loopEnabled: true,
        musicUrl: '',
        musicName: '',
        musicType: '',
        musicSize: 0,
        musicChunks: 0,
        musicVolume: 0.15,
        updated: 0
    };
}

export function isChristmasActive(cfg) {
    if (!cfg || !cfg.enabled) return false;
    const now = Date.now();
    if (cfg.startAt) {
        const s = Date.parse(cfg.startAt);
        if (Number.isFinite(s) && now < s) return false;
    }
    if (cfg.endAt) {
        const e = Date.parse(cfg.endAt);
        if (Number.isFinite(e) && now > e) return false;
    }
    return true;
}

export async function readChristmas(env) {
    const raw = await redisCommand(env, ['GET', XMAS_KEY]);
    if (!raw || typeof raw !== 'string') return defaultChristmas();
    try {
        const d = JSON.parse(raw);
        return {
            enabled: d.enabled === true,
            intensity: cleanIntensity(d.intensity),
            snow: d.snow !== false,
            snowPhysics: d.snowPhysics !== false,
            snowAccumulation: d.snowAccumulation !== false,
            snowBrush: d.snowBrush !== false,
            lights: d.lights !== false,
            snowCaps: d.snowCaps !== false,
            petDecor: d.petDecor !== false,
            seasonalBg: d.seasonalBg !== false,
            startAt: cleanIso(d.startAt),
            endAt: cleanIso(d.endAt),
            musicEnabled: d.musicEnabled !== false,
            autoplayEnabled: d.autoplayEnabled !== false,
            loopEnabled: d.loopEnabled !== false,
            musicUrl: clip(d.musicUrl, 240),
            musicName: clip(d.musicName, 120),
            musicType: clip(d.musicType, 40),
            musicSize: Math.max(0, Math.floor(Number(d.musicSize) || 0)),
            musicChunks: Math.max(0, Math.min(XMAS_MAX_CHUNKS, Math.floor(Number(d.musicChunks) || 0))),
            musicVolume: cleanVolume(d.musicVolume),
            updated: Math.max(0, Math.floor(Number(d.updated) || 0))
        };
    } catch (e) {
        return defaultChristmas();
    }
}

export async function saveChristmasToggle(env, enabled) {
    const prev = await readChristmas(env);
    const next = Object.assign({}, prev, {
        enabled: !!enabled,
        updated: Date.now()
    });
    await redisCommand(env, ['SET', XMAS_KEY, JSON.stringify(next)]);
    return next;
}

export async function saveChristmasVolume(env, volume) {
    const prev = await readChristmas(env);
    const next = Object.assign({}, prev, {
        musicVolume: cleanVolume(volume),
        updated: Date.now()
    });
    await redisCommand(env, ['SET', XMAS_KEY, JSON.stringify(next)]);
    return next;
}

export async function saveChristmasSettings(env, input) {
    const prev = await readChristmas(env);
    const d = input && typeof input === 'object' ? input : {};
    const next = Object.assign({}, prev, {
        enabled: d.enabled != null ? !!d.enabled : prev.enabled,
        intensity: d.intensity != null ? cleanIntensity(d.intensity) : prev.intensity,
        snow: d.snow != null ? !!d.snow : prev.snow,
        snowPhysics: d.snowPhysics != null ? !!d.snowPhysics : prev.snowPhysics,
        snowAccumulation: d.snowAccumulation != null ? !!d.snowAccumulation : prev.snowAccumulation,
        snowBrush: d.snowBrush != null ? !!d.snowBrush : prev.snowBrush,
        lights: d.lights != null ? !!d.lights : prev.lights,
        snowCaps: d.snowCaps != null ? !!d.snowCaps : prev.snowCaps,
        petDecor: d.petDecor != null ? !!d.petDecor : prev.petDecor,
        seasonalBg: d.seasonalBg != null ? !!d.seasonalBg : prev.seasonalBg,
        startAt: d.startAt !== undefined ? cleanIso(d.startAt) : prev.startAt,
        endAt: d.endAt !== undefined ? cleanIso(d.endAt) : prev.endAt,
        musicEnabled: d.musicEnabled != null ? !!d.musicEnabled : prev.musicEnabled,
        autoplayEnabled: d.autoplayEnabled != null ? !!d.autoplayEnabled : prev.autoplayEnabled,
        loopEnabled: d.loopEnabled != null ? !!d.loopEnabled : prev.loopEnabled,
        musicName: d.musicName !== undefined ? (clip(d.musicName, 120) || prev.musicName) : prev.musicName,
        musicVolume: d.musicVolume != null ? cleanVolume(d.musicVolume) : prev.musicVolume,
        updated: Date.now()
    });
    await redisCommand(env, ['SET', XMAS_KEY, JSON.stringify(next)]);
    return next;
}

export async function resetChristmasSettings(env) {
    const prev = await readChristmas(env);
    const base = defaultChristmas();
    const next = Object.assign({}, base, {
        enabled: prev.enabled,
        musicUrl: prev.musicUrl,
        musicName: prev.musicName,
        musicType: prev.musicType,
        musicSize: prev.musicSize,
        musicChunks: prev.musicChunks,
        updated: Date.now()
    });
    await redisCommand(env, ['SET', XMAS_KEY, JSON.stringify(next)]);
    return next;
}

export async function uploadChristmasChunk(env, input) {
    const uploadId = cleanUploadId(input && input.uploadId);
    const index = Math.floor(Number(input && input.index));
    const total = Math.floor(Number(input && input.total));
    const data = String(input && input.data || '').replace(/\s+/g, '');
    if (!uploadId) throw bad('Mã tải lên không hợp lệ.');
    if (!Number.isFinite(total) || total < 1 || total > XMAS_MAX_CHUNKS) throw bad('File nhạc quá lớn (tối đa 8MB).');
    if (!Number.isFinite(index) || index < 0 || index >= total) throw bad('Thứ tự phần tải lên không hợp lệ.');
    if (!data || data.length > XMAS_MAX_CHUNK_B64 || !/^[A-Za-z0-9+/=]+$/.test(data)) {
        throw bad('Dữ liệu âm thanh không hợp lệ.');
    }
    await redisCommand(env, ['SET', XMAS_UPLOAD_PREFIX + uploadId + ':' + index, data, 'EX', '600']);
    return { ok: true, index, total };
}

export async function commitChristmasAudio(env, input) {
    const uploadId = cleanUploadId(input && input.uploadId);
    const total = Math.floor(Number(input && input.total));
    const name = clip(input && input.name, 120) || 'christmas-music.mp3';
    const mime = audioMimeFrom(input && input.type, name);
    const size = Math.max(0, Math.floor(Number(input && input.size) || 0));
    if (!uploadId) throw bad('Mã tải lên không hợp lệ.');
    if (!mime) throw bad('Chỉ hỗ trợ file nhạc .mp3, .wav hoặc .ogg.');
    if (!Number.isFinite(total) || total < 1 || total > XMAS_MAX_CHUNKS || size > XMAS_MAX_BYTES) {
        throw bad('File nhạc quá lớn (tối đa 8MB).');
    }

    const tempKeys = [];
    for (let i = 0; i < total; i++) tempKeys.push(XMAS_UPLOAD_PREFIX + uploadId + ':' + i);
    const chunks = await redisCommand(env, ['MGET'].concat(tempKeys));
    if (!Array.isArray(chunks) || chunks.length !== total || chunks.some((c) => typeof c !== 'string' || !c)) {
        throw bad('Thiếu dữ liệu khi tải nhạc. Hãy tải lại file.');
    }

    const prev = await readChristmas(env);
    for (let i = 0; i < total; i++) {
        await redisCommand(env, ['SET', XMAS_AUDIO_PREFIX + i, chunks[i]]);
    }
    if (prev.musicChunks > total) {
        const extraKeys = [];
        for (let i = total; i < prev.musicChunks; i++) extraKeys.push(XMAS_AUDIO_PREFIX + i);
        if (extraKeys.length) await redisCommand(env, ['DEL'].concat(extraKeys)).catch(() => {});
    }
    await redisCommand(env, ['DEL'].concat(tempKeys)).catch(() => {});

    const now = Date.now();
    const next = Object.assign({}, prev, {
        musicUrl: '/api/exams?only=xmas-audio&v=' + now,
        musicName: name,
        musicType: mime,
        musicSize: size,
        musicChunks: total,
        updated: now
    });
    await redisCommand(env, ['SET', XMAS_KEY, JSON.stringify(next)]);
    return next;
}

export async function deleteChristmasAudio(env) {
    const prev = await readChristmas(env);
    if (prev.musicChunks > 0) {
        const keys = [];
        for (let i = 0; i < prev.musicChunks; i++) keys.push(XMAS_AUDIO_PREFIX + i);
        await redisCommand(env, ['DEL'].concat(keys)).catch(() => {});
    }
    const next = Object.assign({}, prev, {
        musicUrl: '',
        musicName: '',
        musicType: '',
        musicSize: 0,
        musicChunks: 0,
        updated: Date.now()
    });
    await redisCommand(env, ['SET', XMAS_KEY, JSON.stringify(next)]);
    return next;
}

export async function readChristmasAudio(env) {
    const cfg = await readChristmas(env);
    if (!cfg.musicChunks || !cfg.musicType) return null;
    const keys = [];
    for (let i = 0; i < cfg.musicChunks; i++) keys.push(XMAS_AUDIO_PREFIX + i);
    const chunks = await redisCommand(env, ['MGET'].concat(keys));
    if (!Array.isArray(chunks) || chunks.some((c) => typeof c !== 'string' || !c)) return null;
    const parts = chunks.map((c) => base64ToBytes(c));
    const totalLen = parts.reduce((sum, arr) => sum + arr.byteLength, 0);
    const bytes = new Uint8Array(totalLen);
    let offset = 0;
    for (let i = 0; i < parts.length; i++) {
        bytes.set(parts[i], offset);
        offset += parts[i].byteLength;
    }
    return { bytes, type: cfg.musicType, name: cfg.musicName, updated: cfg.updated };
}


import { listOfficial } from '../server/exams-store.js';
import { fail, json, mount, sameOrigin } from '../server/http.js';
import { isChristmasActive, readChristmas, readChristmasAudio, readGuide } from '../server/site.js';

function only(req) {
    try {
        return new URL(req.url).searchParams.get('only') || '';
    } catch (e) {
        return '';
    }
}

async function handle(req, env) {
    try {
        if (req.method !== 'GET') return json(405, { error: 'Chỉ nhận GET.' });
        const kind = only(req);
        if (kind === 'christmas') {
            const cfg = await readChristmas(env);
            return json(200, {
                christmas: {
                    enabled: isChristmasActive(cfg),
                    intensity: cfg.intensity,
                    snow: cfg.snow,
                    snowPhysics: cfg.snowPhysics,
                    snowAccumulation: cfg.snowAccumulation,
                    snowBrush: cfg.snowBrush,
                    lights: cfg.lights,
                    snowCaps: cfg.snowCaps,
                    petDecor: cfg.petDecor,
                    seasonalBg: cfg.seasonalBg,
                    musicEnabled: cfg.musicEnabled,
                    autoplayEnabled: cfg.autoplayEnabled,
                    loopEnabled: cfg.loopEnabled,
                    musicUrl: cfg.musicUrl,
                    musicName: cfg.musicName,
                    musicVolume: cfg.musicVolume,
                    updated: cfg.updated
                }
            }, { 'Cache-Control': 'public, max-age=30' });
        }
        if (kind === 'xmas-audio') {
            const audio = await readChristmasAudio(env);
            if (!audio) return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
            return new Response(audio.bytes, {
                status: 200,
                headers: {
                    'Content-Type': audio.type,
                    'Content-Length': String(audio.bytes.byteLength),
                    'Accept-Ranges': 'none',
                    'Cache-Control': 'public, max-age=86400'
                }
            });
        }
        if (!sameOrigin(req)) return json(403, { error: 'Chỉ xem đề từ chính trang này.' });
        /* Trang chủ chỉ cần link video, không tải cả kho đề. */
        if (kind === 'guide') return json(200, { guide: await readGuide(env) }, { 'Cache-Control': 'public, max-age=60' });
        const exams = await listOfficial(env);
        return json(200, { exams });
    } catch (e) {
        return fail(e, 'exams');
    }
}

const { onRequest, handler } = mount(handle);
export { onRequest };
export default handler;

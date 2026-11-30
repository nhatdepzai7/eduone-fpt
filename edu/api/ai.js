/**
 * POST /api/ai
 * Vercel: file này là Serverless / Edge Function.
 * Cloudflare Pages: cùng file được gọi lại từ functions/api/ai.js.
 *
 * Key chỉ đọc từ OPENAI_API_KEY trên server. Không ghi key vào phản hồi, log, hay header.
 * Client không được chọn model, max_tokens, hay system prompt.
 */

import { chargeAiWords, readPassageCache, redisCommand, releaseAiFill, releasePassage, reserveAiFill, reservePassage, writePassageCache } from '../server/ledger.js';

const MODEL = 'gpt-4o-mini';
const MAX_TOKENS = 1500;
const MAX_ITEMS = 15;
const MAX_CHARS = 3000;
const PASSAGE_CHARS = 2500;
const MAX_BODY = 12000;
const FREE_PER_DAY = 5;
const LICENSED_PER_DAY = 30;
/* Mỗi mã quỹ mới có 100 lượt AI miễn phí; giới hạn số mã mới một IP được mở mỗi ngày để không ai tự bịa mã vô hạn. */
const NEW_CODES_PER_IP = 20;

const TASKS = {
    enrich: 0.3,
    structure: 0.2,
    passage: 0.2,
    recall: 0.4,
    grade: 0,
    explain: 0.3
};

const SYS = 'Bạn là trợ lý soạn học liệu cho sinh viên đại học Việt Nam. Luôn trả về JSON hợp lệ, không markdown. Chỉ làm đúng tác vụ được giao, không đóng vai chatbot tự do.';
const GRADE_SYS = 'Check English grammar for a Vietnamese learner. Reply JSON only: {"ok":true|false,"note":"one short Vietnamese sentence"}. ok is false only when the sentence is not understandable English or clearly misses the requested grammar.';

/* Quét bài đọc: chọn từ như giáo viên IELTS bóc từ cho học viên band 6.0–7.5, không chọn từ phổ thông.
   Đổi nội dung prompt thì tăng PASSAGE_VERSION để cache cũ (Redis + máy người dùng) không trả lại kết quả cũ. */
const PASSAGE_VERSION = 'ielts3';
const PASSAGE_SYS = 'You are an experienced IELTS teacher in Vietnam picking vocabulary from a reading passage for students aiming at band 6.5-7.5. You only pick words that literally appear in the given passage. Always reply with one line of valid JSON, no markdown.';
/* Không đặt từ ví dụ cụ thể trong prompt: gpt-4o-mini hay chép ví dụ vào kết quả dù đoạn không có (lỗi bản ielts2). */
const PASSAGE_TASK = [
    'Chọn từ 3 đến 10 mục từ vựng HỌC THUẬT đáng học nhất CÓ TRONG ĐOẠN, như giáo viên IELTS bóc từ cho học viên.',
    'ƯU TIÊN (theo thứ tự):',
    '1. Collocation hoặc cụm học thuật 2-5 từ có trong đoạn (động từ + danh từ, tính từ + danh từ, cụm có giới từ cố định).',
    '2. Từ thuộc Academic Word List hoặc trình độ B2-C2.',
    '3. Thuật ngữ theo chủ đề của đoạn hay gặp trong IELTS.',
    '4. Từ dùng để paraphrase câu hỏi Reading hoặc nâng band Writing.',
    'KHÔNG CHỌN: từ A1-B1 quen thuộc, tên riêng (tổ chức, người, địa danh), số, ngày tháng, mạo từ, giới từ hay đại từ đứng một mình.',
    'QUY TẮC BẮT BUỘC: "w" phải được CHÉP NGUYÊN VĂN từ đoạn, đúng từng chữ như trong đoạn. Không thêm, không đổi dạng, không lấy từ ngoài đoạn. Đoạn ngắn thì chọn ít mục hơn, không bịa cho đủ 10. Không trùng lặp. Sắp mục đáng học nhất lên trước.',
    'Khóa: w = từ/cụm chép từ đoạn; t = n|v|adj|adv|phr; p = IPA; m = nghĩa tiếng Việt ngắn ĐÚNG NGỮ CẢNH đoạn; h = "≈ 1-2 từ đồng nghĩa học thuật | 1 collocation hay" (tiếng Anh, dưới 60 ký tự); s = số thứ tự câu chứa từ, bắt đầu từ 0.',
    '{"w":[{"w":"","t":"","p":"","m":"","h":"","s":0}]}'
].join('\n');

/* Chuẩn hóa để so khớp: chữ thường, nháy cong thành nháy thẳng, gộp khoảng trắng. */
function passageNorm(value) {
    return String(value || '').toLowerCase().replace(/[‘’ʼ`]/g, "'").replace(/[“”]/g, '"').replace(/[‐-—]/g, '-').replace(/\s+/g, ' ').trim();
}

/* Bỏ mục AI trả về mà không nằm nguyên văn trong đoạn (app không highlight được) và mục trùng. */
function keepInPassage(content, text) {
    try {
        const match = String(content || '').match(/\{[\s\S]*\}/);
        if (!match) return content;
        const parsed = JSON.parse(match[0]);
        const list = Array.isArray(parsed.w) ? parsed.w : (Array.isArray(parsed.words) ? parsed.words : []);
        const source = String(text || '');
        const seen = {};
        const kept = [];
        list.forEach((row) => {
            const key = passageNorm(row && (row.w || row.word));
            if (!key || seen[key]) return;
            /* Tìm lại đúng chuỗi gốc trong đoạn (nháy cong/thẳng, gạch nối, xuống dòng đều khớp) để app highlight được. */
            const pattern = key.split('').map((ch) => {
                if (ch === "'") return "['‘’ʼ`]";
                if (ch === '-') return '[-‐-—]';
                if (ch === ' ') return '\\s+';
                return ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            }).join('');
            const hit = source.match(new RegExp(pattern, 'i'));
            if (!hit) return;
            seen[key] = 1;
            kept.push(Object.assign({}, row, { w: hit[0].replace(/\s+/g, ' ') }));
        });
        return JSON.stringify({ w: kept });
    } catch (e) {
        return content;
    }
}

const buckets = new Map();

function envGet(env, name) {
    if (env && typeof env[name] === 'string' && env[name]) return env[name];
    if (typeof process !== 'undefined' && process.env && process.env[name]) return String(process.env[name]);
    return '';
}

function clip(value, max) {
    return String(value == null ? '' : value).slice(0, max);
}

function json(status, obj, extra) {
    const headers = Object.assign({
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
    }, extra || {});
    return new Response(JSON.stringify(obj), { status: status, headers: headers });
}

function sameOrigin(req) {
    const origin = req.header('origin');
    if (!origin) return req.header('sec-fetch-site') === 'same-origin';
    const hosts = (req.header('host') + ',' + req.header('x-forwarded-host'))
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    try {
        return hosts.indexOf(new URL(origin).host) >= 0;
    } catch (e) {
        return false;
    }
}

function cors(req) {
    const origin = req.header('origin');
    const headers = {};
    if (origin && sameOrigin(req)) {
        headers['Access-Control-Allow-Origin'] = origin;
        headers.Vary = 'Origin';
        headers['Access-Control-Allow-Headers'] = 'Content-Type, X-Edu-Device';
        headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
    }
    return headers;
}

/* cf-connecting-ip chỉ đáng tin trên Cloudflare. Trên Vercel người gọi tự đặt được, nên dùng x-real-ip do Vercel ghi. */
function clientIp(req) {
    if (req.edge) {
        const cf = req.header('cf-connecting-ip');
        if (cf) return cf.trim().slice(0, 64);
    }
    const real = req.header('x-real-ip');
    if (real) return real.trim().slice(0, 64);
    const fwd = req.header('x-forwarded-for');
    if (fwd) return fwd.split(',')[0].trim().slice(0, 64);
    return '0';
}

function normalizeKey(value) {
    return String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function fundCode(value) {
    const code = String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
    return code.length >= 4 ? code : '';
}

function hasLicense(raw, env) {
    const key = normalizeKey(raw);
    if (!/^EDU[A-Z0-9]{12}$/.test(key)) return false;
    const list = envGet(env, 'EDU_LICENSE_KEYS');
    if (!list.trim()) return false;
    return list.split(/[\s,;]+/).some((part) => normalizeKey(part) === key);
}

function dayStamp() {
    return new Date().toISOString().slice(0, 10);
}

async function takeSlot(env, bucket, limit) {
    try {
        const key = 'fpass:ai:free:' + bucket;
        const n = Number(await redisCommand(env, ['INCR', key]));
        if (n === 1) await redisCommand(env, ['EXPIRE', key, 90000]);
        return n <= limit;
    } catch (e) {
        /* Chưa nối Redis: dùng bộ đếm tạm trong bộ nhớ như trước. */
    }
    let used = buckets.get(bucket) || 0;
    const cacheUrl = 'https://quota.fpass.local/' + encodeURIComponent(bucket);
    try {
        if (typeof caches !== 'undefined' && caches.default) {
            const hit = await caches.default.match(cacheUrl);
            if (hit) used = Math.max(used, parseInt(await hit.text(), 10) || 0);
        }
    } catch (e) {}
    if (used >= limit) return false;
    used += 1;
    buckets.set(bucket, used);
    if (buckets.size > 4000) {
        const today = dayStamp();
        buckets.forEach((_, k) => { if (k.slice(0, 10) !== today) buckets.delete(k); });
    }
    try {
        if (typeof caches !== 'undefined' && caches.default) {
            await caches.default.put(cacheUrl, new Response(String(used), {
                headers: { 'Cache-Control': 'max-age=86400' }
            }));
        }
    } catch (e) {}
    return true;
}

async function allowNewCode(env, code, ip) {
    const known = Number(await redisCommand(env, ['EXISTS', 'fpass:quota:' + code])) === 1;
    if (known) return true;
    const key = 'fpass:ai:newcodes:' + dayStamp() + ':' + ip;
    await redisCommand(env, ['SADD', key, code]);
    await redisCommand(env, ['EXPIRE', key, 90000]);
    const count = Number(await redisCommand(env, ['SCARD', key])) || 0;
    return count <= NEW_CODES_PER_IP;
}

function countItems(task, body) {
    if (task === 'passage') return String(body.text || '').trim().length >= 40 ? 1 : 0;
    if (task === 'enrich' || task === 'recall') return Array.isArray(body.items) ? body.items.length : 0;
    if (task === 'grade') return Array.isArray(body.sentences) ? body.sentences.length : 0;
    if (task === 'explain') return body.item ? 1 : 0;
    const lines = String(body.text || '').split(/\n+/).map((s) => s.trim()).filter(Boolean);
    return lines.length;
}

function userText(task, body) {
    if (task === 'structure' || task === 'passage') return String(body.text || '');
    if (task === 'grade') return JSON.stringify(body.sentences || []) + String(body.instruction || '');
    if (task === 'explain') return JSON.stringify(body.item || {});
    return JSON.stringify(body.items || []);
}

function messagesFor(task, body) {
    if (task === 'enrich') {
        const input = body.items.slice(0, MAX_ITEMS).map((t) => ({
            id: clip(t && t.id, 80),
            word: clip(t && (t.word || t.questionOrWord), 120),
            wordType: clip(t && t.wordType, 16),
            meaning: clip(t && (t.meaning || t.answerOrMeaning), 200),
            example: clip(t && (t.example || t.explanationOrExample), 240)
        }));
        return [
            { role: 'system', content: SYS },
            { role: 'user', content: 'Bổ sung thông tin còn thiếu cho từng từ tiếng Anh. Giữ nguyên giá trị đã có.\nTrả về {"items":[{"id":"...","wordType":"n|v|adj|adv|prep|conj|pron|phr","meaning":"nghĩa tiếng Việt ngắn","example":"1 câu ví dụ tiếng Anh","exampleVi":"dịch câu ví dụ","ipa":"/.../","keywords":["cụm 1","cụm 2"]}]}\n' + JSON.stringify(input) }
        ];
    }
    if (task === 'structure') {
        return [
            { role: 'system', content: SYS },
            { role: 'user', content: 'Tách văn bản sau thành tối đa 15 mục học liệu. Có 2 loại:\n- "vocab": từ tiếng Anh, điền wordType, ipa, meaning (tiếng Việt), example, exampleVi.\n- "mcq": câu trắc nghiệm, options đúng 4 phần tử (không kèm chữ A./B.), answer là "A"|"B"|"C"|"D", explanation tiếng Việt ngắn.\nMỗi mục có "keywords": 2-4 cụm xuất hiện nguyên văn trong câu hỏi hoặc đáp án đúng.\nTrả về {"items":[{"type":"vocab|mcq","word":"","question":"","options":[],"answer":"","wordType":"","ipa":"","meaning":"","example":"","exampleVi":"","explanation":"","keywords":[]}]}\n---\n' + clip(body.text, MAX_CHARS) }
        ];
    }
    if (task === 'passage') {
        return [
            { role: 'system', content: PASSAGE_SYS },
            { role: 'user', content: PASSAGE_TASK + '\n---\n' + clip(body.text, PASSAGE_CHARS) }
        ];
    }
    if (task === 'recall') {
        const input = body.items.slice(0, MAX_ITEMS).map((t) => ({
            id: clip(t && t.id, 80),
            word: clip(t && t.word, 120),
            meaning: clip(t && t.meaning, 200),
            example: clip(t && t.example, 240)
        }));
        return [
            { role: 'system', content: SYS },
            { role: 'user', content: 'Tạo câu hỏi gợi nhớ từ vựng tiếng Anh cho người học Việt. Mỗi câu là tiếng Việt, dưới 18 từ, không chứa từ tiếng Anh cần nhớ, không phiên âm.\nTrả về {"items":[{"id":"...","prompt":"..."}]}\n' + JSON.stringify(input) }
        ];
    }
    if (task === 'grade') {
        const lines = body.sentences.slice(0, MAX_ITEMS).map((c, i) => (i + 1) + '. ' + clip(c, 400));
        return [
            { role: 'system', content: GRADE_SYS },
            { role: 'user', content: 'Yêu cầu: ' + clip(body.instruction, 300) + '\n' + lines.join('\n') }
        ];
    }
    const item = body.item || {};
    return [
        { role: 'system', content: SYS },
        { role: 'user', content: 'Giải thích ngắn (tối đa 4 câu, tiếng Việt) vì sao đáp án đúng, và mẹo loại trừ đáp án sai. Trả về {"explanation":"..."}\n' + JSON.stringify({
            question: clip(item.question, 800),
            options: Array.isArray(item.options) ? item.options.slice(0, 4).map((o) => clip(o, 240)) : [],
            answer: clip(item.answer, 80)
        }) }
    ];
}

function textHash(value) {
    let h = 5381;
    const text = String(value || '');
    for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
    return h.toString(16);
}

const PASSAGE_STOP = {
    the: 1, and: 1, that: 1, with: 1, from: 1, this: 1, have: 1, were: 1, been: 1, their: 1,
    about: 1, which: 1, when: 1, where: 1, while: 1, into: 1, over: 1, after: 1, before: 1,
    would: 1, could: 1, there: 1, these: 1, those: 1, your: 1, you: 1, she: 1, her: 1, his: 1,
    they: 1, them: 1, for: 1, not: 1, but: 1, are: 1, was: 1, has: 1, had: 1, its: 1, also: 1
};

const ACADEMIC_TAIL = /(tion|sion|ment|ity|ance|ence|ism|ous|ive|ible|able|ical|ise|ize|ify|ate)$/i;

function syntheticPassage(text) {
    const found = String(text || '').match(/[A-Za-z][A-Za-z'-]{3,}/g) || [];
    const seen = {};
    const ranked = [];
    found.forEach((word) => {
        const low = word.toLowerCase();
        if (PASSAGE_STOP[low] || seen[low]) return;
        seen[low] = 1;
        ranked.push(word);
    });
    /* Bản xem trước không gọi AI: ưu tiên từ có đuôi học thuật (-tion, -ment, -ity, -ous, -ive...) rồi tới độ dài. */
    const score = (w) => w.length + (ACADEMIC_TAIL.test(w) ? 6 : 0);
    ranked.sort((a, b) => score(b) - score(a));
    const cards = ranked.slice(0, 3).map((word) => ({ w: word, t: '', p: '', m: '', h: '', s: 0 }));
    while (cards.length < 3) cards.push({ w: 'sample', t: '', p: '', m: '', h: '', s: 0 });
    for (let i = 0; i < 7; i++) cards.push({ w: 'locked', t: 'n', p: '', m: '', h: '', s: 0 });
    return { w: cards };
}

function passageWordCount(content) {
    try {
        const match = String(content || '').match(/\{[\s\S]*\}/);
        if (!match) return 0;
        const parsed = JSON.parse(match[0]);
        const list = Array.isArray(parsed.w) ? parsed.w : parsed.words;
        const n = Array.isArray(list) ? list.length : 0;
        return Math.max(0, Math.min(12, n));
    } catch (e) {
        return 0;
    }
}

function safeUpstream(status, text) {
    if (status === 401 || status === 403) return 'Máy chủ chưa kết nối được AI.';
    if (status === 429) return 'AI đang bận. Thử lại sau ít phút.';
    let msg = 'AI không trả lời được.';
    try {
        const parsed = JSON.parse(text);
        const inner = parsed && parsed.error && (parsed.error.message || parsed.error);
        if (typeof inner === 'string' && inner) msg = inner.slice(0, 180);
    } catch (e) {}
    return msg
        .replace(/sk-(?:proj-)?[A-Za-z0-9_-]{8,}/g, '')
        .replace(/Bearer\s+\S+/gi, '')
        .trim() || 'AI không trả lời được.';
}

function adapt(incoming, edge) {
    if (incoming && typeof incoming.header === 'function') return incoming;
    return {
        edge: !!edge,
        method: incoming.method,
        header(name) { return (incoming.headers && incoming.headers.get(name)) || ''; },
        text() { return incoming.text(); }
    };
}

async function handleRequest(incoming, env, edge) {
    const req = adapt(incoming, edge);
    const extra = cors(req);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: extra });
    if (req.method !== 'POST') return json(405, { error: 'Chỉ nhận POST.' }, extra);
    if (!sameOrigin(req)) return json(403, { error: 'Chỉ gọi AI từ chính trang này.' }, extra);

    const key = envGet(env, 'OPENAI_API_KEY').trim();
    if (!key || key === 'your_secret_key_here') return json(503, { error: 'Máy chủ chưa bật AI.' }, extra);

    const declared = parseInt(req.header('content-length') || '0', 10);
    if (declared > MAX_BODY) return json(413, { error: 'Nội dung quá lớn.' }, extra);

    let raw = '';
    try { raw = await req.text(); } catch (e) { raw = ''; }
    if (raw.length > MAX_BODY) return json(413, { error: 'Nội dung quá lớn.' }, extra);

    let body;
    try { body = JSON.parse(raw || '{}'); } catch (e) { return json(400, { error: 'JSON không hợp lệ.' }, extra); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) return json(400, { error: 'Payload không hợp lệ.' }, extra);

    const forbidden = ['model', 'messages', 'system', 'max_tokens', 'temperature', 'prompt', 'tools', 'functions'];
    for (let i = 0; i < forbidden.length; i++) {
        if (Object.prototype.hasOwnProperty.call(body, forbidden[i])) {
            return json(400, { error: 'Máy chủ tự chọn model và prompt.' }, extra);
        }
    }

    const task = body.task;
    if (!Object.prototype.hasOwnProperty.call(TASKS, task)) return json(400, { error: 'Tác vụ không được hỗ trợ.' }, extra);

    if (task === 'passage' && String(body.text || '').trim().length > PASSAGE_CHARS) {
        return json(400, { error: 'Mỗi lần quét tối đa 2500 ký tự.' }, extra);
    }
    const n = countItems(task, body);
    if (!n) return json(400, { error: 'Chưa có nội dung để xử lý.' }, extra);
    if (n > MAX_ITEMS) return json(400, { error: 'Mỗi lần chỉ gửi tối đa 15 từ hoặc câu hỏi.' }, extra);
    if (userText(task, body).length > MAX_CHARS) return json(400, { error: 'Nội dung vượt 3000 ký tự.' }, extra);

    const passageTask = task === 'passage';
    const fillTask = task === 'enrich' || task === 'structure' || passageTask;
    let aiGate = null;
    let chargedCode = '';
    let heldPassage = false;
    let passagePrev = 0;
    let passagePreview = false;
    if (passageTask) {
        const code = fundCode(body.code);
        if (!code) return json(400, { error: 'Thiếu mã quỹ.' }, extra);
        const passageText = clip(body.text, PASSAGE_CHARS);
        const passageKey = textHash(PASSAGE_VERSION + '|' + passageText);
        const cached = await readPassageCache(env, passageKey);
        if (cached) {
            return json(200, { content: cached, preview: false, cached: true }, extra);
        }
        try {
            if (!(await allowNewCode(env, code, clientIp(req)))) {
                return json(429, { error: 'Mạng này đã mở quá nhiều mã quỹ mới hôm nay. Dùng lại mã cũ hoặc thử lại ngày mai.' }, extra);
            }
            aiGate = await reservePassage(env, code);
        } catch (e) {
            return json(503, { error: 'Máy chủ chưa kiểm tra được hạn mức AI.' }, extra);
        }
        if (aiGate.daily) return json(429, { error: 'Mã này đã dùng 15 lượt quét hôm nay. Mai quét tiếp.' }, extra);
        if (aiGate.busy) return json(429, { error: 'AI đang bận. Thử lại sau ít phút.' }, extra);
        if (aiGate.preview) {
            return json(200, {
                content: JSON.stringify(syntheticPassage(passageText)),
                preview: true,
                synthetic: true,
                aiUsed: aiGate.used,
                aiLimit: aiGate.limit,
                aiUnlocked: !!aiGate.unlocked,
                scans: aiGate.scans
            }, extra);
        }
        if (!aiGate.ok) {
            return json(402, {
                error: 'Đã hết lượt quét bài đọc miễn phí.',
                code: 'ai-locked',
                aiUsed: aiGate.used,
                aiLimit: aiGate.limit,
                aiUnlocked: false
            }, extra);
        }
        passagePreview = !!aiGate.preview;
        if (aiGate.pro) {
            chargedCode = '';
            heldPassage = false;
        } else {
            chargedCode = code;
            heldPassage = true;
            passagePrev = aiGate.prev;
        }
    } else if (fillTask) {
        const code = fundCode(body.code);
        if (!code) return json(400, { error: 'Thiếu mã quỹ.' }, extra);
        try {
            if (!(await allowNewCode(env, code, clientIp(req)))) {
                return json(429, { error: 'Mạng này đã mở quá nhiều mã quỹ mới hôm nay. Dùng lại mã cũ hoặc thử lại ngày mai.' }, extra);
            }
            aiGate = await reserveAiFill(env, code);
        } catch (e) {
            return json(503, { error: 'Máy chủ chưa kiểm tra được hạn mức AI.' }, extra);
        }
        if (aiGate.busy) return json(429, { error: 'AI đang bận. Thử lại sau ít phút.' }, extra);
        if (!aiGate.ok) {
            return json(402, {
                error: 'Đã hết lượt AI của mã này.',
                code: 'ai-locked',
                aiUsed: aiGate.used,
                aiLimit: aiGate.limit,
                aiUnlocked: false
            }, extra);
        }
        if (!aiGate.unlocked) chargedCode = code;
    } else {
        const limit = hasLicense(body.licenseKey, env) ? LICENSED_PER_DAY : FREE_PER_DAY;
        const bucket = dayStamp() + ':' + clientIp(req);
        if (!(await takeSlot(env, bucket, limit))) {
            return json(429, { error: 'Đã hết ' + limit + ' lượt AI hôm nay. Mai dùng tiếp.' }, extra);
        }
    }

    const aiMeta = aiGate ? { aiUsed: aiGate.used, aiLimit: aiGate.limit, aiUnlocked: aiGate.unlocked, preview: passagePreview, scans: aiGate.scans } : {};
    const refund = async () => {
        if (!chargedCode) return;
        if (heldPassage) await releasePassage(env, chargedCode, passagePrev).catch(() => {});
        else await releaseAiFill(env, chargedCode).catch(() => {});
    };

    let upstream;
    try {
        upstream = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: 'Bearer ' + key
            },
            body: JSON.stringify({
                model: MODEL,
                temperature: TASKS[task],
                max_tokens: task === 'passage' ? 800 : MAX_TOKENS,
                response_format: { type: 'json_object' },
                messages: messagesFor(task, body)
            })
        });
    } catch (e) {
        await refund();
        return json(502, { error: 'Không gọi được AI.' }, extra);
    }

    const text = await upstream.text();
    if (!upstream.ok) {
        await refund();
        return json(502, { error: safeUpstream(upstream.status, text) }, extra);
    }

    let content = '';
    try {
        const data = JSON.parse(text);
        content = String((data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '');
    } catch (e) {
        await refund();
        return json(502, { error: 'AI không trả về JSON hợp lệ.' }, extra);
    }
    if (content.length > 20000) content = content.slice(0, 20000);
    if (passageTask) content = keepInPassage(content, clip(body.text, PASSAGE_CHARS));
    if (heldPassage && !passagePreview) {
        const words = passageWordCount(content);
        if (!words) await refund();
        else {
            try { aiMeta.aiUsed = await chargeAiWords(env, chargedCode, 10); } catch (e) {}
            const passageText = clip(body.text, PASSAGE_CHARS);
            await writePassageCache(env, textHash(PASSAGE_VERSION + '|' + passageText), content);
        }
    }
    return json(200, Object.assign({ content: content }, aiMeta), extra);
}

async function nodeRequest(req) {
    const headerMap = {};
    Object.keys(req.headers || {}).forEach((name) => {
        const value = req.headers[name];
        headerMap[name.toLowerCase()] = Array.isArray(value) ? value.join(',') : String(value || '');
    });
    let raw = '';
    if (typeof req.body === 'string') raw = req.body;
    else if (typeof Buffer !== 'undefined' && Buffer.isBuffer && Buffer.isBuffer(req.body)) raw = req.body.toString('utf8');
    else if (req.body && typeof req.body === 'object') raw = JSON.stringify(req.body);
    else raw = await new Promise((resolve, reject) => {
        const chunks = [];
        req.on('data', (c) => chunks.push(c));
        req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
        req.on('error', reject);
    });
    return {
        method: req.method || 'GET',
        header(name) { return headerMap[String(name).toLowerCase()] || ''; },
        text() { return Promise.resolve(raw); }
    };
}

export async function onRequest(context) {
    return handleRequest(context.request, context.env || {}, true);
}

export default async function handler(req, res) {
    if (res && typeof res.status === 'function') {
        const response = await handleRequest(await nodeRequest(req), process.env);
        res.status(response.status);
        response.headers.forEach((value, name) => res.setHeader(name, value));
        res.send(await response.text());
        return;
    }
    return handleRequest(req, process.env);
}

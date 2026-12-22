import { get, put } from '@vercel/blob';

const ALLOWED_STATUS = new Set(['Not Started', 'In Progress', 'Completed', 'Review']);
const MAX_BODY_BYTES = 256 * 1024;

function send(res, status, payload) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.status(status).json(payload);
}

function validGuestId(value) {
  return typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function safeDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : '';
}

function sanitizeState(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Invalid progress payload');
  }

  const progress = {};
  for (const [id, item] of Object.entries(input.progress || {}).slice(0, 342)) {
    if (!/^Q\d{3}$/.test(id) || !item || typeof item !== 'object') continue;
    const status = ALLOWED_STATUS.has(item.status) ? item.status : 'Not Started';
    progress[id] = {
      status,
      notes: typeof item.notes === 'string' ? item.notes.slice(0, 2000) : '',
      confidence: Math.max(0, Math.min(5, Number(item.confidence) || 0)),
      solvedSolo: item.solvedSolo === true,
      nextReview: safeDate(item.nextReview),
      lastPracticed: safeDate(item.lastPracticed),
      attempts: Math.max(0, Math.min(100000, Math.floor(Number(item.attempts) || 0))),
      updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt.slice(0, 40) : ''
    };
  }

  const trackerChecklist = {};
  for (const [id, item] of Object.entries(input.trackerChecklist || {}).slice(0, 184)) {
    if (!/^TRK-\d{3}$/.test(id) || !item || typeof item !== 'object') continue;
    trackerChecklist[id] = {
      done: item.done === true,
      updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt.slice(0, 40) : ''
    };
  }

  return {
    progress,
    trackerChecklist,
    updatedAt: typeof input.updatedAt === 'string' ? input.updatedAt.slice(0, 40) : new Date().toISOString()
  };
}

function requestGuestId(req) {
  const origin = req.headers.origin;
  const host = req.headers.host;
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) return null;
    } catch {
      return null;
    }
  }
  const id = req.method === 'GET' ? req.query?.guestId : req.body?.guestId;
  return validGuestId(id) ? id : null;
}

export const config = {
  api: {
    bodyParser: { sizeLimit: '256kb' }
  }
};

export default async function handler(req, res) {
  const guestId = requestGuestId(req);
  if (!guestId) return send(res, 400, { error: 'A valid guest profile key is required.' });

  const pathname = 'guest-progress/' + guestId + '.json';

  try {
    if (req.method === 'GET') {
      const file = await get(pathname, { access: 'private' });
      if (!file || file.statusCode !== 200 || !file.stream) {
        return send(res, 200, { state: null });
      }
      const raw = await new Response(file.stream).text();
      const parsed = JSON.parse(raw);
      return send(res, 200, { state: sanitizeState(parsed) });
    }

    if (req.method === 'PUT') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      if (!body || body.guestId !== guestId) {
        return send(res, 400, { error: 'Guest profile key mismatch.' });
      }
      const serialized = JSON.stringify(sanitizeState(body.state));
      if (Buffer.byteLength(serialized, 'utf8') > MAX_BODY_BYTES) {
        return send(res, 413, { error: 'Progress payload is too large.' });
      }
      await put(pathname, serialized, {
        access: 'private',
        allowOverwrite: true,
        contentType: 'application/json'
      });
      return send(res, 200, { ok: true, updatedAt: new Date().toISOString() });
    }

    res.setHeader('Allow', 'GET, PUT');
    return send(res, 405, { error: 'Method not allowed.' });
  } catch (error) {
    console.error('Guest progress API error:', error);
    return send(res, 500, { error: 'Progress sync is temporarily unavailable.' });
  }
}

import os from 'node:os';
import path from 'node:path';
import { createPlannerStore, PlanError } from './core.js';

export const inject = ['webServer'];

const BASE_PATH = '/kaoyan-plan/api';
const MAX_BODY_BYTES = 128 * 1024;

function profileSlug() {
  const profile = process.env.DSH_PROFILE || 'default';
  return profile.replace(/[^a-zA-Z0-9._-]/g, '_') || 'default';
}

/** The plugin's own durable file under the DSH storage directory. */
export function resolveDataFile() {
  const home = process.env.DSH_HOME || path.join(os.homedir(), '.dsh');
  return path.join(home, 'storages', `kaoyan-plan-${profileSlug()}.json`);
}

function httpStatus(code) {
  if (code === 'not_found') return 404;
  if (code === 'schedule_overlap' || code === 'subject_in_use' || code === 'last_subject'
    || code === 'duplicate_subject' || code === 'too_many_subjects' || code === 'future_date') return 409;
  if (code === 'invalid_input' || code === 'invalid_date' || code === 'invalid_time'
    || code === 'invalid_subject' || code === 'unknown_action') return 400;
  if (code === 'payload_too_large') return 413;
  if (code === 'unsupported_media_type') return 415;
  if (code === 'method_not_allowed') return 405;
  if (code === 'cross_origin') return 403;
  if (code === 'data_invalid' || code === 'storage_unavailable') return 500;
  return 500;
}

function sendJson(res, status, payload) {
  if (res.writableEnded || res.destroyed) return;
  const body = JSON.stringify(payload);
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.setHeader('x-content-type-options', 'nosniff');
  res.setHeader('content-length', Buffer.byteLength(body));
  res.end(body);
}

async function readJsonBody(req) {
  const mediaType = String(req.headers['content-type'] || '').split(';', 1)[0].trim().toLowerCase();
  if (mediaType !== 'application/json') throw new PlanError('unsupported_media_type', '请求需要 application/json');
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new PlanError('payload_too_large', '请求内容过大');
    chunks.push(chunk);
  }
  let parsed;
  try {
    parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new PlanError('invalid_input', '请求内容不是有效的 JSON');
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new PlanError('invalid_input', '请求内容格式不正确');
  }
  return parsed;
}

function sameOrigin(req) {
  const fetchSite = req.headers['sec-fetch-site'];
  if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none') return false;
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
}

export function apply(ctx) {
  const store = createPlannerStore({ dataFile: resolveDataFile() });

  async function handle(req, res) {
    const pathname = new URL(req.url || '/', 'http://kaoyan-plan.invalid').pathname;
    const route = pathname.slice(BASE_PATH.length);
    try {
      if (route === '/state') {
        if (req.method !== 'GET') throw new PlanError('method_not_allowed', '该接口只接受 GET');
        const state = await store.load();
        sendJson(res, 200, { ok: true, state });
        return;
      }
      if (route === '/action') {
        if (req.method !== 'POST') throw new PlanError('method_not_allowed', '该接口只接受 POST');
        if (!sameOrigin(req)) throw new PlanError('cross_origin', '已拒绝跨来源写入请求');
        const body = await readJsonBody(req);
        if (typeof body.type !== 'string' || body.type.length === 0) {
          throw new PlanError('invalid_input', '缺少操作类型');
        }
        const state = await store.mutate(body.type, body.payload);
        sendJson(res, 200, { ok: true, state });
        return;
      }
      sendJson(res, 404, { ok: false, error: { code: 'not_found', message: '接口不存在' } });
    } catch (error) {
      const known = error instanceof PlanError;
      const code = known ? error.code : 'internal_error';
      const message = known ? error.message : '本地数据服务发生未知错误';
      const status = httpStatus(code);
      if (status >= 500) ctx.logger?.warn?.('kaoyan-plan: request failed', error);
      sendJson(res, status, { ok: false, error: { code, message } });
    }
  }

  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: BASE_PATH,
    auth: 'required',
    handler: handle,
  }), 'kaoyan-plan: local data API');
}

// POST /api/recommend (IF-02) as a Cloudflare Pages Function.
import { handleRecommend, type RecommendEnv } from '../lib/recommend';

interface PagesContext {
  request: Request;
  env: RecommendEnv;
  waitUntil?: (promise: Promise<unknown>) => void;
}

export const onRequest = (context: PagesContext): Promise<Response> | Response => {
  if (context.request.method === 'POST') {
    return handleRecommend(context.request, context.env, { waitUntil: context.waitUntil });
  }
  return new Response(JSON.stringify({ error: 'bad_request', message: 'POST로 요청해 주세요.' }), {
    status: 405,
    headers: { 'content-type': 'application/json; charset=utf-8', allow: 'POST' },
  });
};

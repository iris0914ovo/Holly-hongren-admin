import { authenticate } from '../src/auth.js';

export async function onRequest(context) {
  const url = new URL(context.request.url);
  if (!url.pathname.startsWith('/api/')) return context.next();
  try {
    context.data.identity = await authenticate(context.request, context.env);
    return context.next();
  } catch {
    return Response.json({error:'unauthorized'}, {status:401});
  }
}

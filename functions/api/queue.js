import {requireRole} from '../../src/auth.js';
export async function onRequestGet(c) {
  try {
    requireRole(c); const u=new URL(c.request.url),store=u.searchParams.get('store'),status=u.searchParams.get('status');
    if(!store || !['pending_review','ready','pool','contacted','rejected','accepted'].includes(status)) throw Error();
    const rows=await c.env.DB.prepare('SELECT sc.id,sc.status,sc.version,sc.updated_at,cr.handle,cr.original_url,cr.normalized_url FROM store_creators sc JOIN creators cr ON cr.id=sc.creator_id WHERE sc.store_slug=? AND sc.status=? ORDER BY sc.updated_at DESC LIMIT 100').bind(store,status).all();
    return Response.json(rows.results);
  } catch {return Response.json({error:'invalid_request'},{status:400});}
}

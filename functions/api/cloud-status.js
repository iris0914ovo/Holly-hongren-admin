import {requireRole} from '../../src/auth.js';
export async function onRequestGet(c) {
  try {
    requireRole(c);const store=new URL(c.request.url).searchParams.get('store');if(!store) throw Error();
    const rows=await c.env.DB.prepare("SELECT sc.store_slug AS store,cr.normalized_url AS normalized_url,sc.status,sc.updated_at FROM store_creators sc JOIN creators cr ON cr.id=sc.creator_id WHERE sc.store_slug=? AND sc.status IN ('contacted','accepted','rejected','pool') ORDER BY cr.normalized_url LIMIT 10000").bind(store).all();
    return Response.json(rows.results);
  } catch{return Response.json({error:'invalid_request'},{status:400});}
}

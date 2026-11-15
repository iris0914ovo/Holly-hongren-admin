import {requireRole} from '../../src/auth.js';
export async function onRequestGet(c) {
  try {
    requireRole(c);
    const store=new URL(c.request.url).searchParams.get('store');
    if(!store) throw Error('store');
    const rows=await c.env.DB.prepare('SELECT original_url,first_seen_at,last_reported_at,contact_status,source FROM legacy_history WHERE store_slug=? ORDER BY last_reported_at DESC LIMIT 200').bind(store).all();
    return Response.json(rows.results);
  } catch {return Response.json({error:'invalid_request'},{status:400});}
}

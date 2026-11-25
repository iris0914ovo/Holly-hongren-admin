import {requireRole} from '../../src/auth.js';
import {id,now} from '../../src/core.js';
const options=['product_selection','commission_discussion','sample_shipping','awaiting_photos','photos_received'];
export async function onRequestPost(c){
  try {
    const user=requireRole(c,'editor');
    if(new URL(c.request.headers.get('origin')||'https://invalid.local').origin!==new URL(c.request.url).origin) throw Error();
    const body=await c.request.json();
    if(typeof body.id!=='string'||!options.includes(body.progress)) throw Error();
    const current=await c.env.DB.prepare("SELECT sc.is_test,(SELECT e.to_status FROM workflow_events e WHERE e.store_creator_id=sc.id AND e.event_type='collaboration_progress' ORDER BY e.rowid DESC LIMIT 1) AS progress FROM store_creators sc WHERE sc.id=? AND sc.status='accepted'").bind(body.id).first();
    if(!current) return Response.json({error:'not_found'},{status:404});
    if(current.progress!==body.progress) await c.env.DB.prepare("INSERT INTO workflow_events(id,store_creator_id,event_type,from_status,to_status,actor,occurred_at,details_json,is_test) SELECT ?,id,'collaboration_progress',?,?,?,?,'{}',is_test FROM store_creators WHERE id=? AND status='accepted'").bind(id(),current.progress||null,body.progress,user.actor,now(),body.id).run();
    return Response.json({ok:true});
  } catch {return Response.json({error:'invalid_request'},{status:400});}
}

import {requireRole} from '../../src/auth.js';
import {id,now,assertClean} from '../../src/core.js';
const transitions={approve:['pending_review','ready'],reject_review:['pending_review','pool'],reopen:['pool','pending_review'],contact:['ready','contacted'],decline:['contacted','rejected'],accept:['contacted','accepted']};
export async function onRequestPost(c) {
  try {
    const user=requireRole(c,'editor');
    if(new URL(c.request.headers.get('origin')||'https://invalid.local').origin!==new URL(c.request.url).origin) throw Error('origin');
    const body=await c.request.json(), rule=transitions[body.action];
    if(!rule || !body.id || !Number.isInteger(body.version)) throw Error('bad_action');
    if(body.action==='approve' && !String(body.note||'').trim()) throw Error('note_required');
    if(body.action==='decline' && !String(body.reason||'').trim()) throw Error('reason_required');
    if(body.action==='contact' && (!['dm','email'].includes(body.channel) || !/^\d{4}-\d{2}-\d{2}$/.test(body.contact_date||''))) throw Error('contact_fields');
    const current=await c.env.DB.prepare('SELECT sc.*,cr.normalized_url FROM store_creators sc JOIN creators cr ON cr.id=sc.creator_id WHERE sc.id=?').bind(body.id).first();
    if(!current || current.status!==rule[0] || current.version!==body.version) return Response.json({error:'stale'},{status:409});
    if(body.action==='approve') {
      const risk=await c.env.DB.prepare("SELECT safety_flag FROM screening_results WHERE store_creator_id=? ORDER BY rowid DESC LIMIT 1").bind(body.id).first();
      if(risk?.safety_flag==='confirmed') return Response.json({error:'safety_block'},{status:403});
    }
    if(body.action==='contact' && !body.confirm_cross_store) {
      const other=await c.env.DB.prepare("SELECT sc.store_slug FROM store_creators sc WHERE sc.creator_id=? AND sc.store_slug<>? AND sc.status IN ('contacted','accepted','rejected') LIMIT 1").bind(current.creator_id,current.store_slug).first();
      if(other) return Response.json({error:'cross_store_contact',store:other.store_slug},{status:409});
    }
    const t=now(),detail={};
    if(body.action==='approve') detail.note=String(body.note).trim().slice(0,1000);
    if(body.action==='decline') detail.reason=String(body.reason).trim().slice(0,1000);
    if(body.action==='contact') {detail.channel=body.channel;detail.contact_date=body.contact_date;}
    assertClean(detail);
    const changes=await c.env.DB.batch([
      c.env.DB.prepare('UPDATE store_creators SET status=?,version=version+1,updated_at=? WHERE id=? AND status=? AND version=?').bind(rule[1],t,body.id,rule[0],body.version),
      c.env.DB.prepare('INSERT INTO workflow_events(id,store_creator_id,event_type,from_status,to_status,actor,occurred_at,details_json,is_test) SELECT ?,?,?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM store_creators WHERE id=? AND status=? AND version=?)').bind(id(),body.id,body.action,rule[0],rule[1],user.actor,t,JSON.stringify(detail),current.is_test,body.id,rule[1],body.version+1)
    ]);
    if(!changes[0].meta?.changes) return Response.json({error:'stale'},{status:409});
    return Response.json({status:rule[1]});
  } catch(e) {return Response.json({error:e.message==='forbidden'?'forbidden':'bad_action'},{status:e.message==='forbidden'?403:400});}
}

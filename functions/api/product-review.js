import {requireRole} from '../../src/auth.js';
import {id,now,sha} from '../../src/core.js';
export async function onRequestPost(c){
  try {
    const user=requireRole(c,'editor');
    if(new URL(c.request.headers.get('origin')||'https://invalid.local').origin!==new URL(c.request.url).origin) throw Error();
    const b=await c.request.json();
    if(typeof b.id!=='string'||!['approved','change_requested'].includes(b.decision)) throw Error();
    const row=await c.env.DB.prepare("SELECT sc.is_test,cc.product_url FROM store_creators sc JOIN current_collaborations cc ON cc.store_creator_id=sc.id WHERE sc.id=? AND sc.status='accepted'").bind(b.id).first();
    if(!row?.product_url) return Response.json({error:'请先填写产品链接'},{status:400});
    await c.env.DB.prepare("INSERT INTO workflow_events(id,store_creator_id,event_type,from_status,to_status,actor,occurred_at,details_json,is_test) VALUES(?,?,'product_review',NULL,?,?,?,?,?)").bind(id(),b.id,b.decision,user.actor,now(),JSON.stringify({product_hash:await sha(row.product_url)}),row.is_test).run();
    return Response.json({ok:true});
  } catch{return Response.json({error:'保存失败'},{status:400});}
}

import {requireRole} from '../../src/auth.js';
import {id,now,sha} from '../../src/core.js';
export async function onRequestGet(c){
  try{
    requireRole(c);const target=new URL(c.request.url).searchParams.get('id');
    const creator=await c.env.DB.prepare("SELECT id FROM store_creators WHERE id=? AND status='accepted'").bind(target).first();
    if(!creator)return Response.json({error:'not_found'},{status:404});
    const rows=(await c.env.DB.prepare('SELECT slot,product_url,decision,updated_at FROM collaboration_products WHERE store_creator_id=? ORDER BY slot').bind(target).all()).results;
    const legacy=await c.env.DB.prepare("SELECT to_status,occurred_at,json_extract(details_json,'$.product_hash') AS hash FROM workflow_events WHERE store_creator_id=? AND event_type='product_review' ORDER BY rowid DESC LIMIT 1").bind(target).first();
    const first=rows.find(r=>r.slot===1);
    if(first?.decision==='legacy') first.decision=legacy && legacy.hash===await sha(first.product_url)?legacy.to_status:'';
    return Response.json(rows);
  }catch{return Response.json({error:'无法读取产品'},{status:400});}
}
export async function onRequestPost(c){
  try{
    const user=requireRole(c,'editor');
    if(new URL(c.request.headers.get('origin')||'https://invalid.local').origin!==new URL(c.request.url).origin)throw Error();
    const b=await c.request.json();
    if(typeof b.id!=='string'||!Array.isArray(b.products)||b.products.length!==3)throw Error();
    for(const p of b.products)if(typeof p.url!=='string'||p.url.length>1000||(p.url&&!/^https:\/\//i.test(p.url))||!['','approved','change_requested'].includes(p.decision)||(!p.url&&p.decision))throw Error();
    const creator=await c.env.DB.prepare("SELECT id,is_test FROM store_creators WHERE id=? AND status='accepted'").bind(b.id).first();if(!creator)return Response.json({error:'not_found'},{status:404});
    const t=now(),statements=[];
    for(let i=0;i<3;i++){const p=b.products[i];statements.push(c.env.DB.prepare('INSERT INTO collaboration_products(store_creator_id,slot,product_url,decision,updated_at,updated_by) VALUES(?,?,?,?,?,?) ON CONFLICT(store_creator_id,slot) DO UPDATE SET product_url=excluded.product_url,decision=excluded.decision,updated_at=excluded.updated_at,updated_by=excluded.updated_by').bind(b.id,i+1,p.url.trim(),p.decision,t,user.actor));}
    statements.push(c.env.DB.prepare('UPDATE current_collaborations SET product_url=? WHERE store_creator_id=?').bind(b.products[0].url.trim(),b.id));
    statements.push(c.env.DB.prepare("INSERT INTO workflow_events(id,store_creator_id,event_type,actor,occurred_at,details_json,is_test) VALUES(?,?,'collaboration_products',?,?,?,?)").bind(id(),b.id,user.actor,t,JSON.stringify({slots:await Promise.all(b.products.map(async(p,i)=>({slot:i+1,product_hash:p.url?await sha(p.url.trim()):null,decision:p.decision})))}),creator.is_test));
    await c.env.DB.batch(statements);return Response.json({ok:true});
  }catch{return Response.json({error:'保存失败，请检查链接'},{status:400});}
}

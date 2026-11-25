import {requireRole} from '../../src/auth.js';
import {id,now} from '../../src/core.js';

export async function onRequestGet(c) {
  try {
    const user=requireRole(c), target=new URL(c.request.url).searchParams.get('id');
    if(!target) throw Error();
    const row=await c.env.DB.prepare("SELECT cc.country,cc.commission,cc.product_url,cc.address,cc.shipping_completed_on,(SELECT json_extract(e.details_json,'$.clothing_cost') FROM workflow_events e WHERE e.store_creator_id=sc.id AND e.event_type='collaboration_details' AND json_type(e.details_json,'$.clothing_cost') IS NOT NULL ORDER BY e.rowid DESC LIMIT 1) AS clothing_cost FROM store_creators sc LEFT JOIN current_collaborations cc ON cc.store_creator_id=sc.id WHERE sc.id=? AND sc.status='accepted'").bind(target).first();
    if(!row) return Response.json({error:'not_found'},{status:404});
    if(user.role!=='editor') delete row.address;
    return Response.json(row);
  } catch {return Response.json({error:'forbidden'},{status:403});}
}

export async function onRequestPost(c) {
  try {
    const user=requireRole(c,'editor');
    if(new URL(c.request.headers.get('origin')||'https://invalid.local').origin!==new URL(c.request.url).origin) throw Error();
    const b=await c.request.json();
    if(typeof b.id!=='string'||['country','address','commission','product_url'].some(k=>typeof b[k]!=='string'||b[k].length>1000)) throw Error();
    if(b.product_url && !/^https:\/\//i.test(b.product_url)) throw Error();
    if(typeof b.clothing_cost!=='string'||b.clothing_cost.length>60||!/^[-\d.,\s¥￥$€£a-zA-Z]*$/.test(b.clothing_cost)) throw Error();
    if(typeof b.shipping_completed_on!=='string'||(b.shipping_completed_on && !/^\d{4}-\d{2}-\d{2}$/.test(b.shipping_completed_on))) throw Error();
    if(b.address && b.shipping_completed_on && Date.parse(b.shipping_completed_on+'T00:00:00+08:00')+90*86400000<=Date.now()) throw Error();
    const existing=await c.env.DB.prepare("SELECT id,is_test FROM store_creators WHERE id=? AND status='accepted'").bind(b.id).first();
    if(!existing) return Response.json({error:'not_found'},{status:404});
    const t=now();
    await c.env.DB.batch([
      c.env.DB.prepare('INSERT INTO current_collaborations(store_creator_id,country,address,commission,product_url,shipping_completed_on,updated_at,updated_by) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(store_creator_id) DO UPDATE SET country=excluded.country,address=excluded.address,commission=excluded.commission,product_url=excluded.product_url,shipping_completed_on=excluded.shipping_completed_on,updated_at=excluded.updated_at,updated_by=excluded.updated_by').bind(b.id,b.country.trim(),b.address.trim(),b.commission.trim(),b.product_url.trim(),b.shipping_completed_on||null,t,user.actor),
      c.env.DB.prepare("INSERT INTO workflow_events(id,store_creator_id,event_type,from_status,to_status,actor,occurred_at,details_json,is_test) VALUES(?,?,'collaboration_details','accepted','accepted',?,?,?,?)").bind(id(),b.id,user.actor,t,JSON.stringify({fields:['country','address','commission','product_url','clothing_cost'],clothing_cost:b.clothing_cost.trim()}),existing.is_test)
    ]);
    return Response.json({ok:true});
  } catch {return Response.json({error:'invalid_request'},{status:400});}
}

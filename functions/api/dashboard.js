import stores from '../../config/stores.json' with {type:'json'};
import {requireRole} from '../../src/auth.js';

export async function onRequestGet(c) {
  try {
    requireRole(c);
    const summary=[];
    for(const store of stores) {
      const rows=await c.env.DB.prepare('SELECT status, count(*) AS n FROM store_creators WHERE store_slug=? GROUP BY status').bind(store.slug).all();
      const counts=Object.fromEntries(rows.results.map(row=>[row.status,row.n]));
      const qualified=await c.env.DB.prepare("SELECT count(DISTINCT sr.store_creator_id) n FROM imports i JOIN screening_results sr ON sr.import_id=i.id WHERE i.store_slug=? AND sr.result='qualified'").bind(store.slug).first();
      summary.push({store:store.slug,name:store.name,total:Object.values(counts).reduce((a,b)=>a+b,0),pool:counts.pool||0,qualified:qualified.n,pending:counts.pending_review||0,contacted:(counts.contacted||0)+(counts.accepted||0)+(counts.rejected||0),ready:counts.ready||0});
    }
    const unique=await c.env.DB.prepare('SELECT count(*) n FROM creators').first();
    return Response.json({stores:summary,total:unique.n,pool:summary.reduce((a,s)=>a+s.pool,0),qualified:summary.reduce((a,s)=>a+s.qualified,0),pending:summary.reduce((a,s)=>a+s.pending,0),contacted:summary.reduce((a,s)=>a+s.contacted,0),ready:summary.reduce((a,s)=>a+s.ready,0)});
  } catch {return Response.json({error:'forbidden'},{status:403});}
}

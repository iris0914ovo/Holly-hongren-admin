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
      summary.push({
        store:store.slug,
        name:store.name,
        total:Object.values(counts).reduce((a,b)=>a+b,0),
        pool:counts.pool||0,
        qualified:qualified.n,
        pending:counts.pending_review||0,
        contacted:(counts.contacted||0)+(counts.accepted||0)+(counts.rejected||0),
        ready:counts.ready||0,
        accepted:counts.accepted||0,
        rejected:counts.rejected||0
      });
    }
    const [recentBatches,recentEvents]=await Promise.all([
      c.env.DB.prepare(`SELECT i.id,i.store_slug,i.report_date,i.run_id,i.created_at,
        (SELECT count(*) FROM screening_results sr WHERE sr.import_id=i.id AND sr.result='qualified') AS qualified,
        (SELECT count(*) FROM screening_results sr WHERE sr.import_id=i.id AND sr.result='pending_review') AS pending
        FROM imports i ORDER BY i.report_date DESC,i.created_at DESC LIMIT 6`).all(),
      c.env.DB.prepare(`SELECT e.event_type,e.from_status,e.to_status,e.actor,e.occurred_at,sc.store_slug,cr.handle
        FROM workflow_events e
        JOIN store_creators sc ON sc.id=e.store_creator_id
        JOIN creators cr ON cr.id=sc.creator_id
        ORDER BY e.occurred_at DESC,e.rowid DESC LIMIT 8`).all()
    ]);
    return Response.json({
      stores:summary,
      total:summary.reduce((a,s)=>a+s.total,0),
      pool:summary.reduce((a,s)=>a+s.pool,0),
      qualified:summary.reduce((a,s)=>a+s.qualified,0),
      pending:summary.reduce((a,s)=>a+s.pending,0),
      contacted:summary.reduce((a,s)=>a+s.contacted,0),
      ready:summary.reduce((a,s)=>a+s.ready,0),
      accepted:summary.reduce((a,s)=>a+s.accepted,0),
      rejected:summary.reduce((a,s)=>a+s.rejected,0),
      recent_batches:recentBatches.results,
      recent_events:recentEvents.results
    });
  } catch {return Response.json({error:'forbidden'},{status:403});}
}

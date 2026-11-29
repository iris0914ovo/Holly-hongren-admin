import {requireRole} from '../../src/auth.js';
import stores from '../../config/stores.json' with {type:'json'};

export async function onRequestGet(c) {
  try {
    requireRole(c);
    const results=await Promise.all(stores.map(async store=>{
      const rows=await c.env.DB.prepare(`SELECT i.id AS batch_id,i.store_slug,i.report_date,i.run_id,i.created_at,
        (SELECT count(*) FROM screening_results sr WHERE sr.import_id=i.id AND sr.result='qualified') AS qualified,
        (SELECT count(*) FROM screening_results sr WHERE sr.import_id=i.id AND sr.result='pending_review') AS pending
        FROM imports i WHERE i.store_slug=? ORDER BY i.report_date DESC,i.created_at DESC`).bind(store.slug).all();
      return rows.results;
    }));
    return Response.json(results.flat().sort((a,b)=>b.report_date.localeCompare(a.report_date)||b.created_at.localeCompare(a.created_at)));
  } catch {return Response.json({error:'invalid_request'},{status:400});}
}

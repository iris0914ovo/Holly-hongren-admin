import {requireRole} from '../../src/auth.js';
export async function onRequestGet(c) {
  try {
    requireRole(c,'editor');
    const rows=await c.env.DB.prepare('SELECT template_key,title,body,updated_at FROM outreach_templates ORDER BY template_key LIMIT 100').all();
    return Response.json(rows.results);
  } catch {return Response.json({error:'forbidden'},{status:403});}
}

import {requireRole} from '../../src/auth.js';
const counts={
  collaboration_products:'SELECT count(*) n FROM collaboration_products WHERE store_creator_id IN (SELECT id FROM store_creators WHERE is_test=1)',
  current_collaborations:'SELECT count(*) n FROM current_collaborations WHERE store_creator_id IN (SELECT id FROM store_creators WHERE is_test=1)',
  historical_collaborations:'SELECT count(*) n FROM historical_collaborations WHERE is_test=1',
  legacy_history:'SELECT count(*) n FROM legacy_history WHERE is_test=1',
  outreach_templates:'SELECT count(*) n FROM outreach_templates WHERE is_test=1',
  workflow_events:'SELECT count(*) n FROM workflow_events WHERE is_test=1',
  screening_results:'SELECT count(*) n FROM screening_results WHERE is_test=1',
  imports:'SELECT count(*) n FROM imports WHERE is_test=1',
  store_creators:'SELECT count(*) n FROM store_creators WHERE is_test=1',
  creators:'SELECT count(*) n FROM creators WHERE is_test=1',
  users:'SELECT count(*) n FROM users WHERE is_test=1'
};
async function getCounts(db){const result={};for(const [key,sql] of Object.entries(counts))result[key]=(await db.prepare(sql).first()).n;return result;}
function owner(c){const user=requireRole(c,'editor');if(user.actor!==c.env.CF_ACCESS_OWNER_EMAIL?.toLowerCase())throw Error('forbidden');}
export async function onRequestGet(c){try{owner(c);return Response.json(await getCounts(c.env.DB))}catch{return Response.json({error:'forbidden'},{status:403})}}
export async function onRequestPost(c){
  try{
    owner(c);
    if(new URL(c.request.headers.get('origin')||'https://invalid.local').origin!==new URL(c.request.url).origin)throw Error('origin');
    const body=await c.request.json(),actual=await getCounts(c.env.DB);
    if(body.confirm!=='PURGE_TEST' || JSON.stringify(body.expected)!==JSON.stringify(actual))return Response.json({error:'counts_changed',actual},{status:409});
    const sql=[
      'DELETE FROM collaboration_products WHERE store_creator_id IN (SELECT id FROM store_creators WHERE is_test=1)',
      'DELETE FROM current_collaborations WHERE store_creator_id IN (SELECT id FROM store_creators WHERE is_test=1)',
      'DELETE FROM historical_collaborations WHERE is_test=1',
      'DELETE FROM legacy_history WHERE is_test=1',
      'DELETE FROM outreach_templates WHERE is_test=1',
      'DELETE FROM workflow_events WHERE is_test=1',
      'DELETE FROM screening_results WHERE is_test=1',
      'DELETE FROM imports WHERE is_test=1',
      'DELETE FROM store_creators WHERE is_test=1',
      'DELETE FROM creators WHERE is_test=1 AND NOT EXISTS (SELECT 1 FROM store_creators WHERE creator_id=creators.id)',
      'DELETE FROM users WHERE is_test=1'
    ];
    await c.env.DB.batch(sql.map(q=>c.env.DB.prepare(q)));
    return Response.json({deleted:actual,remaining:await getCounts(c.env.DB)});
  }catch{return Response.json({error:'purge_failed'},{status:400})}
}

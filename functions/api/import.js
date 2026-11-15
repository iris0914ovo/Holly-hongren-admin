import stores from '../../config/stores.json' with {type:'json'};
import {requireUpload} from '../../src/auth.js';
import {normalizeUrl,assertClean,sha,id,now} from '../../src/core.js';
export async function onRequestPost(c) {
  try {
    requireUpload(c);
    const body=await c.request.json();
    if (!stores.some(s=>s.slug===body.store) || !/^\d{4}-\d{2}-\d{2}$/.test(body.date) || !/^[\w-]{3,100}$/.test(body.run_id) || !Array.isArray(body.rows) || body.rows.length>10 || typeof body.is_test!=='boolean') throw Error('invalid_batch');
    if(body.is_test && !body.run_id.startsWith('TEST-')) throw Error('test_marker_required');
    if(!body.is_test && body.run_id.startsWith('TEST-')) throw Error('test_marker_mismatch');
    const allowed=['handle','homepage','result','reason_code','reason','followers','evidence_url','verified_at','safety_flag'];
    const seen=new Set();
    for(const row of body.rows) {
      if (Object.keys(row).some(k=>!allowed.includes(k)) || !row.handle || !row.homepage || !['qualified','pending_review'].includes(row.result)) throw Error('invalid_row');
      const normalized=normalizeUrl(row.homepage);
      if(seen.has(normalized)) throw Error('duplicate_homepage');
      seen.add(normalized);
      if (row.evidence_url && !/^https:\/\//.test(row.evidence_url)) throw Error('evidence');
    }
    assertClean(body);
    for(const row of body.rows) {
      const known=await c.env.DB.prepare('SELECT is_test FROM creators WHERE normalized_url=?').bind(normalizeUrl(row.homepage)).first();
      if(known && Boolean(known.is_test)!==body.is_test) throw Error('test_collision');
    }
    const hash=await sha(body.rows), existing=await c.env.DB.prepare('SELECT payload_hash FROM imports WHERE store_slug=? AND run_id=?').bind(body.store,body.run_id).first();
    if(existing) return existing.payload_hash===hash?Response.json({status:'already_imported'}):Response.json({error:'run_conflict'},{status:409});
    const statements=[], importId=id(), t=now();
    statements.push(c.env.DB.prepare('INSERT OR IGNORE INTO stores(slug,name) VALUES(?,?)').bind(body.store,stores.find(s=>s.slug===body.store).name));
    statements.push(c.env.DB.prepare('INSERT INTO imports(id,store_slug,run_id,report_date,payload_hash,created_at,is_test) VALUES(?,?,?,?,?,?,?)').bind(importId,body.store,body.run_id,body.date,hash,t,Number(body.is_test)));
    for(const row of body.rows) {
      const normalized=normalizeUrl(row.homepage), creatorId=id(), storeCreatorId=id();
      statements.push(c.env.DB.prepare('INSERT OR IGNORE INTO creators(id,normalized_url,original_url,handle,is_test) VALUES(?,?,?,?,?)').bind(creatorId,normalized,row.homepage,row.handle,Number(body.is_test)));
      statements.push(c.env.DB.prepare("INSERT OR IGNORE INTO store_creators(id,store_slug,creator_id,status,updated_at,is_test) SELECT ?,?,id,?,?,? FROM creators WHERE normalized_url=?").bind(storeCreatorId,body.store,row.result==='qualified'?'ready':'pending_review',t,Number(body.is_test),normalized));
      statements.push(c.env.DB.prepare('INSERT OR IGNORE INTO screening_results(id,import_id,store_creator_id,result,reason_code,reason,followers,evidence_url,verified_at,safety_flag,is_test) SELECT ?,?,sc.id,?,?,?,?,?,?,?,? FROM store_creators sc JOIN creators cr ON cr.id=sc.creator_id WHERE sc.store_slug=? AND cr.normalized_url=?').bind(id(),importId,row.result,row.reason_code||null,row.reason||null,row.followers||null,row.evidence_url||null,row.verified_at||null,row.safety_flag||'unknown',Number(body.is_test),body.store,normalized));
    }
    await c.env.DB.batch(statements);
    return Response.json({status:'imported',rows:body.rows.length});
  } catch(e) {return Response.json({error:e.message==='forbidden'?'forbidden':'invalid_import'},{status:e.message==='forbidden'?403:400});}
}

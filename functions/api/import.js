import stores from '../../config/stores.json' with {type:'json'};
import {requireUpload} from '../../src/auth.js';
import {normalizeUrl,assertClean,sha,id,now} from '../../src/core.js';
export async function onRequestPost(c) {
  try {
    const identity=requireUpload(c);
    const body=await c.request.json();
    if(identity.scope==='screening' && (body.kind || !identity.stores.includes(body.store))) throw Error('forbidden');
    if(body.kind==='pool' || body.kind==='contact_history') return await importHistory(c,body);
    if(body.kind==='templates') return await importTemplates(c,body);
    if(body.kind==='legacy_history') return await importLegacy(c,body);
    if(body.kind==='historical_collaborations') return await importCollaborations(c,body);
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
      if(row.result==='qualified' && row.safety_flag!=='confirmed') {
        const eventId=id();
        const eligible="sc.store_slug=? AND cr.normalized_url=? AND sc.status IN ('pool','pending_review') AND NOT EXISTS (SELECT 1 FROM workflow_events e WHERE e.store_creator_id=sc.id) AND NOT EXISTS (SELECT 1 FROM screening_results prior JOIN imports pi ON pi.id=prior.import_id WHERE prior.store_creator_id=sc.id AND pi.report_date>?)";
        statements.push(c.env.DB.prepare(`INSERT INTO workflow_events(id,store_creator_id,event_type,from_status,to_status,actor,occurred_at,details_json,is_test) SELECT ?,sc.id,'screening_qualified',sc.status,'ready',?,?,?,sc.is_test FROM store_creators sc JOIN creators cr ON cr.id=sc.creator_id WHERE ${eligible}`).bind(eventId,identity.actor||'upload',t,JSON.stringify({run_id:body.run_id}),body.store,normalized,body.date));
        statements.push(c.env.DB.prepare("UPDATE store_creators SET status='ready',version=version+1,updated_at=? WHERE id=(SELECT store_creator_id FROM workflow_events WHERE id=?)").bind(t,eventId));
      }
      statements.push(c.env.DB.prepare('INSERT OR IGNORE INTO screening_results(id,import_id,store_creator_id,result,reason_code,reason,followers,evidence_url,verified_at,safety_flag,is_test) SELECT ?,?,sc.id,?,?,?,?,?,?,?,? FROM store_creators sc JOIN creators cr ON cr.id=sc.creator_id WHERE sc.store_slug=? AND cr.normalized_url=?').bind(id(),importId,row.result,row.reason_code||null,row.reason||null,row.followers||null,row.evidence_url||null,row.verified_at||null,row.safety_flag||'unknown',Number(body.is_test),body.store,normalized));
    }
    await c.env.DB.batch(statements);
    return Response.json({status:'imported',rows:body.rows.length});
  } catch(e) {return Response.json({error:e.message==='forbidden'?'forbidden':'invalid_import'},{status:e.message==='forbidden'?403:400});}
}

async function importCollaborations(c,body) {
  if(!Array.isArray(body.rows) || body.rows.length<1 || body.rows.length>50) throw Error('invalid_collaborations');
  const seen=new Set(),statements=[],t=now();
  for(const row of body.rows) {
    if(Object.keys(row).some(key=>!['handle','homepage','store','sales_amount'].includes(key)) || !row.handle || !row.homepage || row.store!==null && !stores.some(s=>s.slug===row.store) || row.sales_amount!==null && (typeof row.sales_amount!=='number'||!Number.isFinite(row.sales_amount)||row.sales_amount<0)) throw Error('invalid_collaboration_row');
    const normalized=normalizeCollaborationUrl(row.homepage);
    if(seen.has(normalized)) throw Error('duplicate_homepage');
    seen.add(normalized);
    assertClean(row);
    statements.push(c.env.DB.prepare('INSERT INTO historical_collaborations(normalized_url,original_url,handle,store_slug,sales_amount,source,imported_at,is_test) VALUES(?,?,?,?,?,?,?,0) ON CONFLICT(normalized_url) DO NOTHING').bind(normalized,row.homepage,row.handle,row.store,row.sales_amount,'historical_conversion_facts',t));
  }
  await c.env.DB.batch(statements);
  return Response.json({status:'imported',rows:body.rows.length});
}

function normalizeCollaborationUrl(raw) {
  const url=new URL(raw);
  if(url.protocol!=='https:' || !['instagram.com','www.instagram.com','facebook.com','www.facebook.com'].includes(url.hostname.toLowerCase())) throw Error('invalid_collaboration_url');
  const path=url.pathname.replace(/\/+$/,'').toLowerCase();
  if(!path || path==='/' || !/^\/[a-z0-9._/-]+$/.test(path)) throw Error('invalid_collaboration_url');
  return `https://www.${url.hostname.toLowerCase().replace(/^www\./,'')}${path}/`;
}

async function importLegacy(c,body) {
  if(!stores.some(s=>s.slug===body.store) || !Array.isArray(body.rows) || body.rows.length<1 || body.rows.length>100) throw Error('invalid_legacy');
  const statements=[],t=now();
  for(const row of body.rows) {
    if(Object.keys(row).some(k=>!['homepage','first_seen_at','last_reported_at','contact_status','source'].includes(k)) || !row.homepage || !row.contact_status) throw Error('invalid_legacy_row');
    const url=new URL(row.homepage);
    if(url.protocol!=='https:' || !['instagram.com','www.instagram.com'].includes(url.hostname.toLowerCase())) throw Error('invalid_legacy_url');
    const normalized=`https://www.instagram.com${url.pathname.replace(/\/+$/,'').toLowerCase()}/`;
    assertClean(row);
    statements.push(c.env.DB.prepare('INSERT INTO legacy_history(store_slug,normalized_url,original_url,first_seen_at,last_reported_at,contact_status,source,imported_at,is_test) VALUES(?,?,?,?,?,?,?,?,0) ON CONFLICT(store_slug,normalized_url) DO NOTHING').bind(body.store,normalized,row.homepage,row.first_seen_at||null,row.last_reported_at||null,row.contact_status,row.source||null,t));
  }
  await c.env.DB.batch(statements);
  return Response.json({status:'imported',rows:body.rows.length});
}

async function importTemplates(c,body) {
  if(!Array.isArray(body.rows) || body.rows.length<1 || body.rows.length>50) throw Error('invalid_templates');
  const statements=[],t=now();
  for(const row of body.rows) {
    if(Object.keys(row).some(k=>!['key','title','body'].includes(k)) || !/^[A-Z0-9_-]{2,30}$/.test(row.key||'') || !row.title || !row.body || row.title.length>150 || row.body.length>12000) throw Error('invalid_template');
    assertClean(row);
    statements.push(c.env.DB.prepare('INSERT INTO outreach_templates(template_key,title,body,source_hash,updated_at,is_test) VALUES(?,?,?,?,?,0) ON CONFLICT(template_key) DO UPDATE SET title=excluded.title,body=excluded.body,source_hash=excluded.source_hash,updated_at=excluded.updated_at WHERE source_hash<>excluded.source_hash').bind(row.key,row.title,row.body,await sha(row),t));
  }
  await c.env.DB.batch(statements);
  return Response.json({status:'imported',rows:body.rows.length});
}

async function importHistory(c,body) {
  const pool=body.kind==='pool';
  if(!stores.some(s=>s.slug===body.store) || !Array.isArray(body.rows) || body.rows.length>100 || body.rows.length===0) throw Error('invalid_history');
  const seen=new Set(), normalizedRows=[];
  for(const row of body.rows) {
    if(Object.keys(row).some(k=>!['handle','homepage','status','contacted','date','note'].includes(k)) || !row.handle || !row.homepage || pool && !['pool','pending_review'].includes(row.status) || !pool && (typeof row.contacted!=='boolean' || !/^\d{4}-\d{2}-\d{2}$/.test(row.date||''))) throw Error('invalid_history_row');
    const normalized=normalizeUrl(row.homepage);
    if(seen.has(normalized)) throw Error('duplicate_homepage');
    seen.add(normalized);normalizedRows.push({...row,normalized});
  }
  assertClean(body);
  for(const row of normalizedRows) {
    const known=await c.env.DB.prepare('SELECT is_test FROM creators WHERE normalized_url=?').bind(row.normalized).first();
    if(known?.is_test) throw Error('test_collision');
  }
  const statements=[], t=now();
  statements.push(c.env.DB.prepare('INSERT OR IGNORE INTO stores(slug,name) VALUES(?,?)').bind(body.store,stores.find(s=>s.slug===body.store).name));
  for(const row of normalizedRows) {
    statements.push(c.env.DB.prepare('INSERT OR IGNORE INTO creators(id,normalized_url,original_url,handle,is_test) VALUES(?,?,?,?,0)').bind(id(),row.normalized,row.homepage,row.handle));
    statements.push(c.env.DB.prepare("INSERT OR IGNORE INTO store_creators(id,store_slug,creator_id,status,updated_at,is_test) SELECT ?,?,id,?,?,0 FROM creators WHERE normalized_url=?").bind(id(),body.store,row.status||'pool',t,row.normalized));
  }
  await c.env.DB.batch(statements);
  if(!pool) for(const row of normalizedRows) if(row.contacted) {
    const record=await c.env.DB.prepare('SELECT sc.id,sc.status FROM store_creators sc JOIN creators cr ON cr.id=sc.creator_id WHERE sc.store_slug=? AND cr.normalized_url=?').bind(body.store,row.normalized).first();
    const existing=await c.env.DB.prepare("SELECT id FROM workflow_events WHERE store_creator_id=? AND event_type='contact' AND occurred_at=? LIMIT 1").bind(record.id,row.date+'T00:00:00+08:00').first();
    if(existing) continue;
    await c.env.DB.batch([
      c.env.DB.prepare("UPDATE store_creators SET status='contacted',version=version+1,updated_at=? WHERE id=? AND status NOT IN ('accepted','rejected')").bind(t,record.id),
      c.env.DB.prepare("INSERT INTO workflow_events(id,store_creator_id,event_type,from_status,to_status,actor,occurred_at,details_json,is_test) VALUES(?,?,?,?,?,?,?,?,0)").bind(id(),record.id,'contact',record.status,'contacted','historical_import',row.date+'T00:00:00+08:00',JSON.stringify({source:'contact_workbook',note:row.note||''}))
    ]);
  }
  return Response.json({status:'imported',rows:normalizedRows.length});
}

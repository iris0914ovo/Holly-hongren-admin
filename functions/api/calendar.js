import {requireRole} from '../../src/auth.js';
import stores from '../../config/stores.json' with {type:'json'};

export async function onRequestGet(c) {
  try {
    requireRole(c);
    const query=new URL(c.request.url).searchParams;
    const store=query.get('store');
    const month=query.get('month');
    if(!stores.some(item=>item.slug===store) || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month||'')) throw Error('input');
    const [year,number]=month.split('-').map(Number);
    const next=number===12?`${year+1}-01-01`:`${year}-${String(number+1).padStart(2,'0')}-01`;
    const rows=await c.env.DB.prepare('SELECT DISTINCT report_date FROM imports WHERE store_slug=? AND report_date>=? AND report_date<? ORDER BY report_date').bind(store,`${month}-01`,next).all();
    return Response.json(rows.results.map(row=>row.report_date));
  } catch {return Response.json({error:'invalid_request'},{status:400});}
}

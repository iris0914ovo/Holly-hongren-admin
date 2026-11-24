export default {
  async scheduled(controller, env) {
    const today=new Date(controller.scheduledTime+8*3600000).toISOString().slice(0,10);
    const cutoff=new Date(Date.parse(today+'T00:00:00Z')-90*86400000).toISOString().slice(0,10);
    const due=await env.DB.prepare("SELECT cc.store_creator_id,sc.is_test FROM current_collaborations cc JOIN store_creators sc ON sc.id=cc.store_creator_id WHERE cc.address<>'' AND cc.shipping_completed_on<=?").bind(cutoff).all();
    for(const row of due.results){
      await env.DB.batch([
        env.DB.prepare("INSERT INTO workflow_events(id,store_creator_id,event_type,actor,occurred_at,details_json,is_test) SELECT ?,store_creator_id,'address_expired','retention_worker',?,'{}',? FROM current_collaborations WHERE store_creator_id=? AND address<>'' AND shipping_completed_on<=?").bind(crypto.randomUUID(),new Date(controller.scheduledTime).toISOString(),row.is_test,row.store_creator_id,cutoff),
        env.DB.prepare("UPDATE current_collaborations SET address='' WHERE store_creator_id=? AND address<>'' AND shipping_completed_on<=?").bind(row.store_creator_id,cutoff)
      ]);
    }
  }
};

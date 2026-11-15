import stores from '../../config/stores.json' with {type:'json'};
import {requireRole} from '../../src/auth.js';
export function onRequestGet(c) { try {requireRole(c);return Response.json(stores);} catch{return Response.json({error:'forbidden'},{status:403});} }

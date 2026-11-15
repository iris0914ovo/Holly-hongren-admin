import {requireRole} from '../../src/auth.js';

export function onRequestGet(c) {
  try {const identity=requireRole(c);return Response.json({email:identity.actor,role:identity.role});}
  catch {return Response.json({error:'forbidden'},{status:403});}
}

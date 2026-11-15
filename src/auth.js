const decode = value => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')), c => c.charCodeAt(0))));
const bytes = value => Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')), c => c.charCodeAt(0));
export async function authenticate(request, env) {
  const token = request.headers.get('cf-access-jwt-assertion');
  if (!token || !env.CF_ACCESS_TEAM_DOMAIN || !env.CF_ACCESS_AUD) throw Error('access');
  const parts = token.split('.');
  if (parts.length !== 3) throw Error('jwt');
  const header=decode(parts[0]), claims=decode(parts[1]);
  const issuer=`https://${env.CF_ACCESS_TEAM_DOMAIN}`;
  const uploadPath=new URL(request.url).pathname==='/api/import';
  const expectedAud=uploadPath?env.CF_ACCESS_UPLOAD_AUD:env.CF_ACCESS_AUD;
  if (!expectedAud || claims.iss!==issuer || !([].concat(claims.aud||[])).includes(expectedAud) || claims.exp*1000<=Date.now() || claims.nbf && claims.nbf*1000>Date.now()) throw Error('claims');
  const jwks=await fetch(`${issuer}/cdn-cgi/access/certs`).then(r=>r.json());
  const jwk=jwks.keys.find(k=>k.kid===header.kid);
  if (!jwk || header.alg!=='RS256') throw Error('key');
  const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
  if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,bytes(parts[2]),new TextEncoder().encode(`${parts[0]}.${parts[1]}`))) throw Error('signature');
  if (uploadPath && claims.common_name && claims.common_name===env.CF_ACCESS_UPLOAD_SERVICE_NAME) return {kind:'service',actor:claims.common_name,scope:'owner'};
  if (uploadPath && env.CF_ACCESS_HOLLY_SERVICE_NAME && claims.common_name===env.CF_ACCESS_HOLLY_SERVICE_NAME) {
    const allowed=(env.CF_ACCESS_HOLLY_STORES||'').split(',').map(value=>value.trim()).filter(Boolean);
    if(!allowed.length) throw Error('service_scope');
    return {kind:'service',actor:claims.common_name,scope:'screening',stores:allowed};
  }
  if (!claims.sub || !claims.email) throw Error('person');
  if (claims.email.toLowerCase()===env.CF_ACCESS_OWNER_EMAIL?.toLowerCase()) return {kind:'person',actor:claims.email.toLowerCase(),role:'editor'};
  const user=await env.DB.prepare('SELECT role FROM users WHERE email=? AND active=1').bind(claims.email.toLowerCase()).first();
  if (!user) throw Error('user');
  return {kind:'person',actor:claims.email.toLowerCase(),role:user.role};
}
export function requireRole(context, role='viewer') {
  const identity=context.data.identity;
  if (!identity || identity.kind!=='person' || role==='editor' && identity.role!=='editor') throw Error('forbidden');
  return identity;
}
export function requireUpload(context) {
  if (context.data.identity?.kind!=='service') throw Error('forbidden');
  return context.data.identity;
}

export function normalizeUrl(raw) {
  const u=new URL(raw);
  if (u.protocol!=='https:' || !['instagram.com','www.instagram.com'].includes(u.hostname.toLowerCase())) throw Error('homepage');
  const parts=u.pathname.split('/').filter(Boolean);
  if (parts.length!==1 || !/^[a-zA-Z0-9._]+$/.test(parts[0])) throw Error('homepage');
  return `https://www.instagram.com/${parts[0].toLowerCase()}/`;
}
export const now=()=>new Date().toISOString();
export const id=()=>crypto.randomUUID();
export function assertClean(value) {
  const raw=JSON.stringify(value);
  if (/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(raw) || /(?:secret|token|api[_-]?key|password|authorization|bearer)\s*[:=]/i.test(raw)) throw Error('sensitive_content');
}
export async function sha(value) {const bytes=new TextEncoder().encode(JSON.stringify(value));return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');}

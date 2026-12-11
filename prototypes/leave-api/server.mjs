import { PGlite } from '@electric-sql/pglite';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const kind = new Set(['연차','오전 반차','오후 반차','오프']);
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const schema = await readFile(new URL('./schema.sql', import.meta.url), 'utf8');
const template = await readFile(new URL('./index.html', import.meta.url), 'utf8');
const isDate = d => /^20\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(d) && new Date(d+'T00:00:00Z').toISOString().slice(0,10) === d;
export const connect = async directory => {
  const db = new PGlite(directory);
  await db.exec(schema);
  return db;
};
export function serve(db, token=randomBytes(32).toString('hex')) {
  const tokenBuf=Buffer.from(token);
  const server=createServer(async (req,res) => {
    const origin = 'http://127.0.0.1:' + server.address().port;
    const send = (status, body) => {
      res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'});
      res.end(JSON.stringify(body));
    };
    if (req.headers.host !== '127.0.0.1:'+server.address().port) return send(403,{status:'local_only'});
    if (req.method === 'GET' && req.url === '/') {
      res.writeHead(200, {'content-type':'text/html; charset=utf-8','cache-control':'no-store'});
      return res.end(template.replace('__DEMO_TOKEN__',token));
    }
    if (req.url !== '/leave' || req.method !== 'POST') return send(404,{status:'not_found'});
    const got=Buffer.from(req.headers.authorization||'');
    const expected=Buffer.concat([Buffer.from('Bearer '),tokenBuf]);
    if (req.headers.origin !== origin || got.length !== expected.length || !timingSafeEqual(got,expected)) return send(403,{status:'forbidden'});
    if (!req.headers['content-type']?.startsWith('application/json')) return send(415,{status:'invalid_input'});
    let b;
    try {
      let buf=''; for await (const part of req) { buf+=part; if (Buffer.byteLength(buf)>4096) return send(413,{status:'invalid_input'}); }
      b = JSON.parse(buf);
      if (!b || !uuid.test(b.key) || !['add','cancel'].includes(b.op) || !/^demo-[1-3]$/.test(b.employee)
          || typeof b.day !== 'string' || !isDate(b.day) || !kind.has(b.kind) || typeof b.memo !== 'string' || b.memo.length>60) return send(400,{status:'invalid_input'});
    } catch {return send(400,{status:'invalid_input'});}
    try {
      const args=[b.op,b.employee,b.day,b.kind,b.memo.trim()];
      const digest=createHash('sha256').update(JSON.stringify(args)).digest('hex');
      const {rows:[{saved}]}=await db.query('SELECT commit_leave($1,$2,$3,$4,$5,$6,$7,$8) AS saved',['demo-admin',b.key,digest,...args]);
      return send(saved.status==='saved'?200:409,saved); // SELECT returns only after implicit transaction commits
    } catch {return send(503,{status:'storage_error'});}
  });
  return server;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.env.DEMO_DB_DIR) throw Error('Set DEMO_DB_DIR to a scratch directory');
  const db=await connect(process.env.DEMO_DB_DIR),server=serve(db);
  server.listen(Number(process.env.PORT||8765),'127.0.0.1',()=>console.log('Demo: http://127.0.0.1:'+server.address().port));
  const shutdown=()=>server.close(async()=>{await db.close();process.exit(0);});
  process.on('SIGTERM',shutdown);process.on('SIGINT',shutdown);
}

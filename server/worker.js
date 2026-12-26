// Bay City online: serves the game and relays players in a room to each other.
// One Durable Object per room code. Every client owns its own player and car; the room only checks and forwards.
import { DurableObject } from 'cloudflare:workers';

const MAX_PLAYERS = 12, MAX_BYTES = 1200, MSG_PER_SEC = 45, CODE = /^[A-Z0-9]{3,12}$/;
const num = (v, lo, hi) => typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : 0;
const text = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, n);

export default {
  async fetch(req, env) {
    const u = new URL(req.url), m = u.pathname.match(/^\/api\/room\/([^/]+)$/);
    if (u.pathname === '/api/health') return Response.json({ online: true });
    if (!m) return u.pathname.startsWith('/api/') ? new Response('Not found', { status: 404 }) : env.ASSETS.fetch(req);
    if (!CODE.test(m[1])) return new Response('Bad room code', { status: 400 });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    const o = req.headers.get('Origin'); let same = false; try { same = new URL(o).host === u.host; } catch { }
    if (!same) return new Response('Wrong origin', { status: 403 });
    return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(req);
  },
};

export class Room extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.rate = new Map(); }
  peers() { return this.ctx.getWebSockets().filter(w => w.readyState === 1); }
  info(ws) { return ws.deserializeAttachment(); }
  cast(o, not) { const s = JSON.stringify(o); for (const w of this.peers()) if (w !== not && this.info(w)?.name) try { w.send(s); } catch { } }

  fetch() {
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    const used = new Set(this.peers().filter(w => w !== server).map(w => this.info(w)?.id));
    if (used.size >= MAX_PLAYERS) { server.close(4001, 'Room is full'); return new Response(null, { status: 101, webSocket: client }); }
    let id = 1; while (used.has(id)) id++;
    server.serializeAttachment({ id });
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > MAX_BYTES) return ws.close(4002, 'Bad message');
    const me = this.info(ws); if (!me) return;
    const now = Date.now(), r = this.rate.get(me.id) || { t: now, n: 0 };
    if (now - r.t > 1000) { r.t = now; r.n = 0; } this.rate.set(me.id, r); if (++r.n > MSG_PER_SEC) return;
    let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return;

    if (m.t === 'hi') {
      if (me.name) return;
      me.name = text(m.name, 16) || 'Player ' + me.id; me.skin = text(m.skin, 32); ws.serializeAttachment(me);
      const others = this.peers().filter(w => w !== ws).map(w => this.info(w)).filter(p => p?.name);
      ws.send(JSON.stringify({ t: 'welcome', id: me.id, peers: others })); this.cast({ t: 'join', p: me }, ws); return;
    }
    if (!me.name) return;
    if (m.t === 's' && Array.isArray(m.s) && m.s.length <= 24) this.cast({ t: 's', i: me.id, n: num(m.n, 0, 1e12), s: m.s.map(v => num(v, -1e8, 1e8)) }, ws);
    else if (m.t === 'skin') { me.skin = text(m.skin, 32); ws.serializeAttachment(me); this.cast({ t: 'skin', i: me.id, skin: me.skin }, ws); }
    else if (m.t === 'shot') this.cast({ t: 'shot', i: me.id }, ws);
    else if (m.t === 'sky') this.cast({ t: 'sky', h: num(m.h, 0, 24), r: m.r ? 1 : 0 }, ws);
    else if (m.t === 'heist') { const h = text(m.h, 16), k = text(m.k, 8); if (h && k) this.cast({ t: 'heist', i: me.id, k, h, n: num(m.n, 0, 50), c: num(m.c, 0, 1e7), a: num(m.a, 0, 1e6) }, ws); }
    else if (m.t === 'chat') { const x = text(m.x, 120); if (x) this.cast({ t: 'chat', i: me.id, x }); }
    else if (m.t === 'hit' || m.t === 'died') {
      const to = num(m.to, 1, MAX_PLAYERS), w = this.peers().find(q => this.info(q)?.id === to);
      if (w && w !== ws) w.send(JSON.stringify({ t: m.t, i: me.id, d: num(m.d, 0, 60), k: m.k ? 1 : 0, x: num(m.x, -8, 8), z: num(m.z, -8, 8) }));
    }
  }
  webSocketClose(ws, code) { this.gone(ws); try { ws.close(code === 1006 || code === 1005 ? 1000 : code); } catch { } }
  webSocketError(ws) { this.gone(ws); }
  gone(ws) { const me = this.info(ws); if (!me || me.gone) return; ws.serializeAttachment({ ...me, gone: 1 }); this.rate.delete(me.id); if (me.name) this.cast({ t: 'leave', i: me.id }, ws); }
}

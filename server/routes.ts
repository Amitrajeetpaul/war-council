import crypto from 'crypto';
import express from 'express';
import { getDb } from './db.ts';
import {
  AuthedRequest,
  clearSessionCookie,
  findUserById,
  hashPassword,
  optionalUserId,
  rateLimit,
  requireAuth,
  setSessionCookie,
  verifyPassword,
} from './auth.ts';

// Document kinds the client may sync. 'singleton' kinds hold one blob; 'collection' kinds hold many by id.
const KINDS: Record<string, 'singleton' | 'collection'> = {
  knowledge: 'singleton',
  player: 'singleton',
  village: 'singleton',
  codemap: 'singleton',
  outcomes: 'singleton',
  plans: 'collection',
  raids: 'collection',
};
const MAX_DOC_BYTES = 2_000_000;

const emailOk = (s: unknown): s is string =>
  typeof s === 'string' && s.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

export function createApiRouter() {
  const r = express.Router();

  r.post('/auth/register', rateLimit('auth', 10, 60_000), async (req, res) => {
    try {
      const { email, password, name } = req.body ?? {};
      if (!emailOk(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
      if (typeof password !== 'string' || password.length < 8 || password.length > 200)
        return res.status(400).json({ error: 'Password must be at least 8 characters.' });
      const db = await getDb();
      const e = email.toLowerCase();
      if ((await db.all('SELECT id FROM users WHERE email = ?', [e])).length)
        return res.status(409).json({ error: 'An account with this email already exists.' });
      const id = crypto.randomUUID();
      const display = (typeof name === 'string' && name.trim().slice(0, 60)) || e.split('@')[0];
      await db.run('INSERT INTO users (id, email, name, pw_hash, created_at) VALUES (?, ?, ?, ?, ?)', [
        id, e, display, hashPassword(password), Date.now(),
      ]);
      setSessionCookie(res, id);
      res.status(201).json({ user: { id, email: e, name: display } });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Registration failed.' });
    }
  });

  r.post('/auth/login', rateLimit('auth', 10, 60_000), async (req, res) => {
    try {
      const { email, password } = req.body ?? {};
      if (!emailOk(email) || typeof password !== 'string')
        return res.status(400).json({ error: 'Enter your email and password.' });
      const rows = await (await getDb()).all<any>('SELECT * FROM users WHERE email = ?', [email.toLowerCase()]);
      const u = rows[0];
      if (!u || !verifyPassword(password, u.pw_hash))
        return res.status(401).json({ error: 'Incorrect email or password.' });
      setSessionCookie(res, u.id);
      res.json({ user: { id: u.id, email: u.email, name: u.name } });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Login failed.' });
    }
  });

  r.post('/auth/logout', (_req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  r.get('/auth/me', async (req, res) => {
    try {
      const uid = optionalUserId(req);
      const user = uid ? await findUserById(uid) : null;
      res.json({ user });
    } catch {
      res.json({ user: null });
    }
  });

  // Pull everything for the signed-in user in one request.
  r.get('/sync', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const rows = await (await getDb()).all<any>(
        'SELECT kind, doc_id, data, updated_at FROM documents WHERE user_id = ?',
        [req.userId]
      );
      const out: Record<string, any> = {};
      for (const row of rows) {
        const val = { id: row.doc_id, data: JSON.parse(row.data), updatedAt: Number(row.updated_at) };
        if (KINDS[row.kind] === 'singleton') out[row.kind] = val;
        else (out[row.kind] ??= []).push(val);
      }
      res.json(out);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Sync failed.' });
    }
  });

  // Upsert a singleton or collection item.
  r.put('/sync/:kind/:id?', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const { kind } = req.params;
      const type = KINDS[kind];
      if (!type) return res.status(404).json({ error: 'Unknown data kind.' });
      const id = type === 'singleton' ? 'main' : (req.params.id ?? '').slice(0, 80);
      if (!id) return res.status(400).json({ error: 'Missing item id.' });
      const raw = JSON.stringify(req.body?.data ?? null);
      if (raw === 'null') return res.status(400).json({ error: 'Missing data.' });
      if (raw.length > MAX_DOC_BYTES) return res.status(413).json({ error: 'Document too large.' });
      const updatedAt = Date.now();
      await (await getDb()).run(
        `INSERT INTO documents (user_id, kind, doc_id, data, updated_at) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (user_id, kind, doc_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`,
        [req.userId, kind, id, raw, updatedAt]
      );
      res.json({ ok: true, id, updatedAt });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Save failed.' });
    }
  });

  r.delete('/sync/:kind/:id', requireAuth, async (req: AuthedRequest, res) => {
    try {
      if (KINDS[req.params.kind] !== 'collection') return res.status(400).json({ error: 'Not a collection.' });
      await (await getDb()).run('DELETE FROM documents WHERE user_id = ? AND kind = ? AND doc_id = ?', [
        req.userId, req.params.kind, req.params.id,
      ]);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Delete failed.' });
    }
  });

  return r;
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { FileHistoryStore } from '../dist/src/server/history-store.js';
import { startLocalServer } from '../dist/src/server/index.js';
import { HistoryClient } from '../src/ui/history-client.js';
const empty = () => ({ validReports: [], failedAudits: [] });
const report = (id, html = '') => ({ target: { url: `https://example.com/${id}` }, generatedAt: `2026-11-15T12:00:0${id}Z`, snapshot: { url: `https://example.com/${id}`, capturedAt: '2026-11-15T12:00:00Z', elements: [{ html }], images: [] }, results: [] });
const batch = r => ({ validReports: [r], failedAudits: [] });

test('history API persists more than browser quota and survives server restart', async () => {
 const dir = await mkdtemp(path.join(tmpdir(), 'access-history-')); const file = path.join(dir, 'history.json');
 let server = await startLocalServer({ historyFile: file });
 try {
  const large = report(1, 'x'.repeat(6 * 1024 * 1024));
  const post = await fetch(`${server.url}/api/history`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(batch(large)) });
  assert.equal(post.status, 200);
  await server.close(); server = await startLocalServer({ historyFile: file });
  const saved = await (await fetch(`${server.url}/api/history`)).json();
  assert.equal(saved.validReports[0].snapshot.elements[0].html.length, 6 * 1024 * 1024);
  const foreign = await fetch(`${server.url}/api/history`, { method: 'POST', headers: { origin: 'https://other.example', 'content-type': 'application/json' }, body: JSON.stringify(empty()) });
  assert.equal(foreign.status, 403);
  const invalid = await fetch(`${server.url}/api/history`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ validReports: [{}], failedAudits: [] }) });
  assert.equal(invalid.status, 400);
 } finally { await server.close(); await rm(dir, { recursive: true, force: true }); }
});

test('concurrent merges keep all reports; repeated migration does not duplicate them', async () => {
 const dir = await mkdtemp(path.join(tmpdir(), 'access-history-')); const file = path.join(dir, 'history.json');
 try { const store = new FileHistoryStore(file); await Promise.all([store.merge(batch(report(1))), store.merge(batch(report(2))), store.merge(batch(report(1)))]); assert.equal((await store.list()).validReports.length, 2); }
 finally { await rm(dir, { recursive: true, force: true }); }
});

test('corrupt history is preserved instead of overwritten', async () => {
 const dir = await mkdtemp(path.join(tmpdir(), 'access-history-')); const file = path.join(dir, 'history.json');
 try { await writeFile(file, 'broken original'); const store = new FileHistoryStore(file); await assert.rejects(store.merge(batch(report(1)))); assert.equal(await readFile(file, 'utf8'), 'broken original'); }
 finally { await rm(dir, { recursive: true, force: true }); }
});

test('client migrates legacy reports and never writes to quota-exhausted localStorage', async () => {
 const legacy = batch(report(1)); let removed = false; const disk = empty();
 const client = new HistoryClient({ storage: () => ({ getItem: () => JSON.stringify(legacy), setItem: () => { throw new DOMException('Quota exceeded', 'QuotaExceededError'); }, removeItem: () => { removed = true; } }), fetcher: async (_url, options) => {
  if (options.method === 'POST') { const incoming = JSON.parse(options.body); disk.validReports.push(...incoming.validReports); }
  return { ok: true, json: async () => options.method === 'GET' ? disk : { saved: true } };
 } });
 await client.initialize(); assert.equal(removed, true);
 assert.equal(await client.append(batch(report(2, 'x'.repeat(6 * 1024 * 1024)))), true);
 assert.equal(client.snapshot().validReports.length, 2); assert.equal(disk.validReports.length, 2);
});

test('disk failures preserve results for export and retry without clearing legacy history', async () => {
 let available = false; let removed = false; const incoming = [];
 const client = new HistoryClient({ storage: () => ({ getItem: () => JSON.stringify(batch(report(1))), removeItem: () => { removed = true; } }), fetcher: async (_url, options) => {
  if (!available) throw new Error('Disk unavailable');
  incoming.push(JSON.parse(options.body)); return { ok: true, json: async () => ({ saved: true }) };
 } });
 assert.equal(await client.append(batch(report(2))), false);
 assert.equal(client.snapshot().validReports.length, 2); assert.equal(removed, false); assert.match(client.message, /exporte/);
 available = true; assert.equal(await client.append(batch(report(3))), true); assert.equal(incoming[0].validReports.length, 3); assert.equal(removed, true);
});

test('browser storage denied does not prevent server history', async () => {
 const client = new HistoryClient({ storage: () => { throw new Error('Storage denied'); }, fetcher: async () => ({ ok: true, json: async () => empty() }) });
 await client.initialize(); assert.equal(await client.append(batch(report(1))), true);
 assert.equal(client.snapshot().validReports.length, 1);
});

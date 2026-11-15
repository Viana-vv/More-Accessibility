import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { auditSnapshot } from '../dist/src/engine/index.js';
const target = await (await fetch('http://127.0.0.1:9222/json/new?about:blank', { method: 'PUT' })).json();
const ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let seq = 0; const pending = new Map(); const errors = [];
ws.onmessage = event => { const m = JSON.parse(event.data); if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text); if (m.id) { const entry = pending.get(m.id); pending.delete(m.id); m.error ? entry.reject(m.error) : entry.resolve(m.result); } };
const call = (method, params = {}) => new Promise((resolve, reject) => { const id = ++seq; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })); });
const evaluate = async expression => { const result = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (result.exceptionDetails) throw Error(JSON.stringify(result.exceptionDetails)); return result.result.value; };
try {
 await call('Page.enable'); await call('Runtime.enable');
 await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
 await call('Page.navigate', { url: 'http://127.0.0.1:8787/' });
 await evaluate(`new Promise(resolve => { const check = () => document.querySelector('#history-search') ? resolve(true) : setTimeout(check, 50); check(); })`);
 await new Promise(r => setTimeout(r, 400));
 const element = { id: 'button', tagName: 'button', textContent: '', html: '<button></button>', attributes: {}, parentIds: [], computedStyle: {}, rect: { x: 0, y: 0, width: 20, height: 20 } };
 const report = auditSnapshot({ url: 'https://example.com/contato', title: 'Contato — página de exemplo', capturedAt: new Date().toISOString(), elements: [element], images: [], captureState: 'captured' });
 const initial = await evaluate(`localStorage.getItem('wcag-audit-history')`);
 try {
 await evaluate(`localStorage.setItem('wcag-audit-history', ${JSON.stringify(JSON.stringify({ validReports: [report], failedAudits: [{ occurredAt: new Date().toISOString(), target: { url: 'https://example.com/privado' }, message: 'A página exige autenticação.' }] }))}); location.hash='relatorios';`);
 await new Promise(r => setTimeout(r, 250));
 assert.equal(await evaluate(`document.querySelectorAll('.history-card').length`), 2);
 assert.equal(await evaluate(`document.querySelector('#relatorios .empty-state') === null`), true);
 await call('Page.captureScreenshot').then(r => writeFile('test-results/reports-desktop.png', Buffer.from(r.data, 'base64')));
 await evaluate(`document.querySelector('#history-type').value='reports';document.querySelector('#history-type').dispatchEvent(new Event('change'));`);
 assert.equal(await evaluate(`document.querySelectorAll('.history-card').length`), 1);
 await evaluate(`document.querySelector('.history-card button').click()`);
 assert.equal(await evaluate(`document.querySelectorAll('#analysis-metrics .metric-card').length`), 4);
 assert.equal(await evaluate(`getComputedStyle(document.querySelector('#analysis-empty')).display`), 'none');
 await evaluate(`window.scrollTo(0, 0)`);
 assert.equal(await evaluate(`document.querySelectorAll('#coverage-section li').length`), 55);
 await evaluate(`document.querySelector('#result-search').value='inexistente';document.querySelector('#result-search').dispatchEvent(new Event('input'));`);
 assert.equal(await evaluate(`document.querySelectorAll('#rule-results .criterion-item').length`), 0);
 await evaluate(`document.querySelector('#result-search').value='';document.querySelector('#result-search').dispatchEvent(new Event('input'));`);
 await call('Page.captureScreenshot').then(r => writeFile('test-results/analysis-desktop.png', Buffer.from(r.data, 'base64')));
 for (const hash of ['analises', 'relatorios']) {
  await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await evaluate(`location.hash='${hash}'`); await new Promise(r => setTimeout(r, 100));
  assert.equal(await evaluate(`document.documentElement.scrollWidth <= window.innerWidth`), true, hash + ' mobile overflow');
  await call('Page.captureScreenshot').then(r => writeFile(`test-results/${hash}-mobile.png`, Buffer.from(r.data, 'base64')));
 }
 assert.deepEqual(errors, []);
 console.log('Browser checks passed: history, filters, analysis, 55 criteria, no JS errors, mobile overflow.');
 } finally { await evaluate(initial === null ? `localStorage.removeItem('wcag-audit-history')` : `localStorage.setItem('wcag-audit-history', ${JSON.stringify(initial)})`); }
} finally { ws.close(); await fetch('http://127.0.0.1:9222/json/close/' + target.id); }

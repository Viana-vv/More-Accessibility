import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { startLocalServer } from '../../dist/src/server/index.js';
import { auditSnapshot, contrastRatio } from '../../dist/src/engine/index.js';
import { FileHistoryStore } from '../../dist/src/server/history-store.js';
const temp = await mkdtemp(path.join(tmpdir(), 'more-a11y-browser-'));
const historyFile = path.join(temp, 'history.json');
const element = { id: 'button', tagName: 'button', textContent: '', html: '<button></button>', attributes: {}, parentIds: [], computedStyle: {}, rect: { x: 0, y: 0, width: 20, height: 20 } };
const snapshot = { url: 'https://example.com/contato', title: 'Contato de exemplo', capturedAt: new Date().toISOString(), elements: [element], images: [], captureState: 'captured' };
const report = auditSnapshot(snapshot);
const store = new FileHistoryStore(historyFile);
await store.merge({ validReports: [report], failedAudits: [] });
const running = await startLocalServer({ historyFile, fixture: snapshot, staticRoot: 'src/ui', logoPath: path.resolve('Logo de olho estilizado em janela roxa.png') });
let ws, target;
const findings = [];
try {
 target = await (await fetch('http://127.0.0.1:9222/json/new?about:blank', { method: 'PUT' })).json();
 ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise(resolve => ws.onopen = resolve);
 let id = 0; const pending = new Map(); const errors = [];
 ws.onmessage = event => { const m = JSON.parse(event.data); if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text); if (m.id) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(m.error) : p.resolve(m.result); } };
 const call = (method, params = {}) => new Promise((resolve, reject) => { const timer = setTimeout(() => reject(new Error('CDP timeout: ' + method)), 12000); const done = resolve; resolve = value => { clearTimeout(timer); done(value); }; const key = ++id; pending.set(key, { resolve, reject }); ws.send(JSON.stringify({ id: key, method, params })); });
 const evaluate = async expression => { const r = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw Error(JSON.stringify(r.exceptionDetails)); return r.result.value; };
 const key = async (value, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'keyDown', key: value, code: value === ' ' ? 'Space' : value, ...(value === 'Enter' ? { text: '\r', unmodifiedText: '\r' } : value === ' ' ? { text: ' ', unmodifiedText: ' ' } : {}), windowsVirtualKeyCode: { Enter: 13, Tab: 9, Escape: 27, ' ': 32 }[value], modifiers }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: value, modifiers }); };
 const wait = expression => evaluate(`new Promise((resolve, reject) => { const deadline = Date.now() + 8000; const check = () => { if (${expression}) resolve(true); else if (Date.now() > deadline) reject(new Error('Timed out: ' + ${JSON.stringify(expression)})); else setTimeout(check, 30); }; check(); })`);
 await call('Page.enable'); await call('Runtime.enable'); await call('Accessibility.enable');
 await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
 await call('Page.navigate', { url: running.url });
 await wait(`document.querySelector('#history-search') && document.querySelector('#main-content').tabIndex === -1`);
 // Simulate a full browser storage quota. Saving a completed analysis must still succeed.
 await evaluate(`Storage.prototype.setItem = function(){ throw new DOMException('Quota exceeded', 'QuotaExceededError'); }`);
 await evaluate(`document.querySelector('.skip-link').focus()`); await key('Enter');
 assert.equal(await evaluate(`document.activeElement.id`), 'main-content');
 await evaluate(`document.querySelector('[href="#analises"][data-view]').focus()`); await key('Enter');
 await wait(`document.querySelector('.history-row') && document.activeElement.id === 'reports-title'`);
 const ax = await call('Accessibility.getFullAXTree');
 assert.ok(ax.nodes.some(n => n.role?.value === 'table'));
 assert.equal(ax.nodes.filter(n => n.role?.value === 'columnheader').length, 5);
 assert.ok(ax.nodes.filter(n => ['button', 'textbox', 'combobox'].includes(n.role?.value)).every(n => n.name?.value));
 await evaluate(`document.querySelector('.table-action').focus()`); await key('Enter');
 await wait(`document.activeElement.id === 'analyses-title' && !document.querySelector('#analysis-results').hidden`);
 await evaluate(`document.querySelector('.occurrence-trigger').focus()`); await key(' ');
 await wait(`!document.querySelector('#detail-modal').hidden`);
 assert.equal(await evaluate(`document.querySelector('main').inert`), true);
 await key('Tab', 8); // Shift+Tab from initial dialog focus wraps to the final control.
 assert.equal(await evaluate(`document.activeElement.closest('#detail-modal') !== null`), true);
 await key('Escape');
 assert.equal(await evaluate(`document.activeElement.classList.contains('occurrence-trigger')`), true);
 assert.equal(await evaluate(`document.querySelector('main').inert`), false);
 for (const width of [1440, 768, 390, 320]) {
  await call('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 760 });
  for (const view of ['inicio', 'analises', 'relatorios']) {
   await evaluate(`location.hash='${view}'`); await wait(`!document.querySelector('#${view}').hidden`);
   assert.equal(await evaluate(`document.documentElement.scrollWidth <= innerWidth`), true, `${view} at ${width}px`);
   // Exercise WCAG text spacing without losing controls or introducing page overflow.
   await evaluate(`(() => { const style=document.createElement('style'); style.id='text-spacing-test'; style.textContent='*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}'; document.head.append(style); })()`);
   assert.equal(await evaluate(`document.documentElement.scrollWidth <= innerWidth`), true, `${view} text spacing at ${width}px`);
   await evaluate(`document.querySelector('#text-spacing-test').remove()`);
  }
 }
 await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
 // Check visible text against rendered background colors, including gradient stops.
 const contrastCheck = async () => {
  const samples = await evaluate(String.raw`(() => {
    const rgba = value => { const m = value.match(/[\d.]+/g); return m ? m.map(Number) : [0,0,0,0]; };
    const blend = (fg,bg) => { const a=fg[3]??1; return [0,1,2].map(i=>fg[i]*a+bg[i]*(1-a)).concat(1); };
    const background = e => { if (!e) return [[255,255,255,1]]; const style=getComputedStyle(e); const parents=background(e.parentElement); const gradients=style.backgroundImage.match(/rgba?\([^)]+\)/g); const colors=gradients?.length ? gradients.map(rgba) : [rgba(style.backgroundColor)]; return colors.flatMap(c=>parents.map(p=>blend(c,p))); };
    return [...document.querySelectorAll('body *')].filter(e => e.checkVisibility() && !e.closest('.sr-only') && e.getClientRects().length && [...e.childNodes].some(n=>n.nodeType===3 && n.textContent.trim()) && !e.closest('[inert]')).map(e=>{const s=getComputedStyle(e);return {text:e.textContent.trim().slice(0,90), color:rgba(s.color), bg:background(e), size:parseFloat(s.fontSize), bold:parseInt(s.fontWeight)>=700};});
  })()`);
  for (const sample of samples) {
   const rgb = c => ({ r:c[0],g:c[1],b:c[2] });
   const min = Math.min(...sample.bg.map(bg => contrastRatio(rgb(sample.color), rgb(bg))));
   const required = sample.size >= 24 || sample.bold && sample.size >= 18.6666666667 ? 3 : 4.5;
   if (min < required) findings.push({ text: sample.text, ratio: min, required });
  }
 };
 for (const view of ['inicio', 'analises', 'relatorios']) { await evaluate(`location.hash='${view}'`); await wait(`!document.querySelector('#${view}').hidden`); await contrastCheck(); if (process.env.UPDATE_SCREENSHOTS === '1') { await evaluate(`window.scrollTo(0,0)`); const shot = await call('Page.captureScreenshot'); await mkdir('docs/images', { recursive: true }); const name = {inicio:'inicio',analises:'analises',relatorios:'relatorio'}[view]; await writeFile(`docs/images/${name}.png`, Buffer.from(shot.data, 'base64')); } }
 await evaluate(`location.hash='inicio'`); await wait(`!document.querySelector('#inicio').hidden`);
 await evaluate(`document.querySelector('#target-url').value='https://example.com/contato';document.querySelector('#scan-form').requestSubmit()`);
 await wait(`location.hash==='#relatorios' && !document.querySelector('#scan-form').hasAttribute('aria-busy')`);
 assert.match(await evaluate(`document.querySelector('#form-status').textContent`), /salva/);
 assert.equal((await store.list()).validReports.length, 2);
 await call('Page.reload'); await wait(`document.querySelector('#main-content').tabIndex===-1 && document.querySelector('#coverage-section')`);
 assert.equal(await evaluate(`document.querySelector('#history-storage-status').textContent`), '');
 assert.deepEqual(errors, []);
 await mkdir('test-results', { recursive: true });
 await writeFile('test-results/accessibility-browser.json', JSON.stringify({ contrastFindings: findings, checks: ['keyboard navigation', 'skip link', 'dialog focus return', 'AX names and table headers', '320px reflow', 'text spacing', 'quota error fallback', 'disk reload'] }, null, 2));
 assert.deepEqual(findings, []);
 console.log('Browser accessibility and quota checks passed.');
} finally {
 ws?.close(); if (target) await fetch('http://127.0.0.1:9222/json/close/' + target.id, { signal: AbortSignal.timeout(3000) }).catch(() => {});
 running.server.closeAllConnections(); await running.close(); await rm(temp, { recursive: true, force: true });
}

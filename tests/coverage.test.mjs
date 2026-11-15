import test from 'node:test';
import assert from 'node:assert/strict';
import { auditSnapshot, rules } from '../dist/src/engine/index.js';
import { exportAuditHtml } from '../dist/src/reports/export.js';
const el = (id, tagName, options = {}) => ({ id, tagName, html: `<${tagName}></${tagName}>`, textContent: '', attributes: {}, computedStyle: {}, parentIds: [], ...options });
const snap = elements => ({ url: 'https://example.test/', title: 'Teste', elements, images: [], capturedAt: '2026-11-15T00:00:00Z' });
const finding = (report, id) => report.results.find(item => item.ruleId === id);

test('55 criteria distinguish partial checks from pending manual evaluation', () => {
 const report = auditSnapshot(snap([]));
 assert.equal(report.coverage.length, 55);
 assert.equal(new Set(report.coverage.map(c => c.criterion)).size, 55);
 assert.equal(report.coverage.some(c => c.criterion === '4.1.1'), false);
 assert.equal(rules.length, 14);
 assert.equal(report.coverage.filter(c => c.mode === 'partial').length, 13);
 assert.equal(report.coverage.find(c => c.criterion === '2.1.1').mode, 'manual');
 assert.ok(report.coverage.every(c => c.evaluation !== 'evaluated'));
 const blocked = auditSnapshot({ ...snap([]), captureState: 'blocked' });
 assert.ok(blocked.coverage.every(c => c.evaluation === 'not-evaluated'));
 assert.match(exportAuditHtml(report), /Cobertura WCAG/);
});

test('contrast uses CSS pixels at large text boundaries', () => {
 for (const [size, weight, expected] of [[18, '400', 'violation'], [24, '400', 'pass'], [14, '700', 'violation'], [19, '600', 'violation'], [14 * 96 / 72, '700', 'pass']]) {
  const report = auditSnapshot(snap([el('text', 'p', { textContent: 'Example', computedStyle: { color: '#777777', backgroundColor: '#ffffff', fontSize: `${size}px`, fontWeight: weight } })]));
  assert.equal(finding(report, 'wcag-1.4.3-contrast').status, expected, `${size}px / ${weight}`);
 }
});

test('static outline and tabindex do not prove focused visibility', () => {
 for (const attributes of [{}, { tabindex: '-1' }]) {
  const report = auditSnapshot(snap([el('button', 'button', { attributes, textContent: 'Save', computedStyle: { outlineStyle: 'solid', outlineWidth: '3px' } })]));
  assert.equal(finding(report, 'wcag-2.4.7-focus').status, 'review');
 }
});

test('document language and title require content review, missing values fail', () => {
 const root = el('root', 'html');
 let report = auditSnapshot(snap([root]));
 assert.equal(finding(report, 'wcag-3.1.1-language').status, 'violation');
 assert.equal(finding(report, 'wcag-2.4.2-page-title').status, 'violation');
 report = auditSnapshot(snap([{ ...root, attributes: { lang: 'pt-BR' } }, el('title', 'title', { parentIds: ['head', 'root'], textContent: 'Contact' })]));
 assert.equal(finding(report, 'wcag-3.1.1-language').status, 'review');
 assert.equal(finding(report, 'wcag-2.4.2-page-title').status, 'review');
});

test('visible label mismatches fail; nested content remains reviewable', () => {
 const button = el('button', 'button', { textContent: 'Save', accessibleName: 'Delete' });
 assert.equal(finding(auditSnapshot(snap([button])), 'wcag-2.5.3-label-in-name').status, 'violation');
 assert.equal(finding(auditSnapshot(snap([{ ...button, accessibleName: 'Save changes' }])), 'wcag-2.5.3-label-in-name').status, 'pass');
 assert.equal(finding(auditSnapshot(snap([button, el('child', 'span', { parentIds: ['button'] })])), 'wcag-2.5.3-label-in-name').status, 'review');
});

test('tables, personal fields and zoom restrictions generate guidance, not inferred violations', () => {
 const report = auditSnapshot(snap([el('table', 'table'), el('field', 'input'), el('viewport', 'meta', { attributes: { name: 'viewport', content: 'user-scalable=no' } })]));
 for (const id of ['wcag-1.3.1-tables', 'wcag-1.3.5-input-purpose', 'wcag-1.4.4-zoom']) assert.equal(finding(report, id).status, 'review');
});

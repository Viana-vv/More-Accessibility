import { HistoryClient } from './history-client.js';
import { filterResults, summarizeCategories } from './filter-model.js';

(() => {
  const links = [...document.querySelectorAll('[data-view]')];
  const views = [...document.querySelectorAll('.view')];
  const form = document.querySelector('#scan-form');
  const status = document.querySelector('#form-status');
  const resultUrl = document.querySelector('#result-url');
  const resultStatus = document.querySelector('#result-status');
  const captureContext = document.querySelector('#capture-context');
  const captureAlert = document.querySelector('#capture-alert');
  const ruleResults = document.querySelector('#rule-results');
  const imageResults = document.querySelector('#image-results');
  const categoryList = document.querySelector('#category-list');
  const modal = document.querySelector('#detail-modal');
  const modalContent = document.querySelector('#modal-content');
  const modalTitle = document.querySelector('#modal-title');
  const modalPanel = document.querySelector('.modal-panel');
  let currentResults = [];
  let analyzing = false;
  document.querySelector('#main-content').tabIndex = -1;
  document.querySelector('.skip-link').addEventListener('click', event => { event.preventDefault(); document.querySelector('#main-content').focus(); });
  let resultQuery = '';
  const dateLabel = value => { const date = new Date(value); return Number.isNaN(date.getTime()) ? 'Data não informada' : date.toLocaleString('pt-BR'); };
  const totals = report => (report?.results || []).reduce((counts, item) => { counts[item.status] = (counts[item.status] || 0) + 1; return counts; }, {});
  function metrics(target, entries) { target?.replaceChildren(...entries.map(([label, value, tone]) => { const card = make('article', `metric-card ${tone || ''}`); card.append(make('span', 'summary-label', label), make('strong', 'metric-value', String(value))); return card; })); }
  let activeStatus = 'all';
  let activeCategory = 'all';
  let lastFocusedElement;
  let lastReport;
  let currentSuggestions = [];

  const captureLabels = {
    captured: 'Captura concluída',
    'authentication-required': 'Autenticação necessária',
    blocked: 'Captura bloqueada',
    'network-error': 'Erro de rede',
    timeout: 'Tempo esgotado',
    'content-unavailable': 'Conteúdo indisponível',
  };
  const statusLabels = { pass: 'Aprovado', violation: 'Violação', review: 'Revisão necessária', 'not-applicable': 'Não aplicável' };
  const purposeLabels = { decorative: 'Decorativa', 'informative-or-functional': 'Informativa ou funcional', indeterminate: 'Indeterminada' };

  const escape = (value) => String(value ?? '').replace(/[&<>'"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));
  const text = (value, fallback = 'Não informado') => value === undefined || value === null || value === '' ? fallback : String(value);
  const make = (tag, className, content = '') => { const element = document.createElement(tag); if (className) element.className = className; if (content) element.textContent = content; return element; };

  function icon(name) { const node = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); node.setAttribute('class', 'regen-icon'); node.setAttribute('aria-hidden', 'true'); node.setAttribute('focusable', 'false'); const use = document.createElementNS('http://www.w3.org/2000/svg', 'use'); use.setAttribute('href', `/icons/sprite.svg#${name}`); node.append(use); return node; }

  function showView(name) {
    const target = links.find((link) => link.dataset.view === name) ?? links[0];
    const viewId = target?.getAttribute('href')?.slice(1);
    links.forEach((link) => { const active = link === target; link.classList.toggle('is-active', active); if (active) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current'); });
    views.forEach((view) => { view.hidden = view.id !== viewId; });
  }

  function route({ focus = false } = {}) {
    const hash = window.location.hash.slice(1);
    if (hash && !['inicio', 'analises', 'relatorios'].includes(hash)) return;
    const viewId = hash || 'inicio';
    showView(viewId === 'analises' ? 'analyses' : viewId === 'relatorios' ? 'reports' : 'home');
    if (viewId === 'analises') renderHistory();
    if (viewId === 'relatorios' && !lastReport) {
      const saved = historyState().validReports?.[0];
      if (saved) { document.querySelector('#analysis-empty').hidden = true; document.querySelector('#analysis-results').hidden = false; renderReport(saved); }
    }
    const heading = document.querySelector(`#${viewId} h1`);
    document.title = `${heading.textContent} | More-Accessibility`;
    if (focus) heading.focus();
  }

  // Migrate legacy localStorage entries; all new writes go to the local server.
  const historyClient = new HistoryClient();
  function historyState() { return historyClient.snapshot(); }
  function historyNotice() { document.querySelector('#history-storage-status').textContent = historyClient.message; }
  async function saveHistory(batch) { const saved = await historyClient.append(batch); historyNotice(); return saved; }
  function download(name, content, type) { const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([content], { type })); link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 1000); }
  function reportHtml(report) {
    const rows = (report.results || []).filter(item => item.status === 'violation' || item.status === 'review');
    return `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Relatório de acessibilidade</title><style>body{font:16px/1.6 system-ui;max-width:960px;margin:40px auto;padding:0 24px;color:#202232}article,details{padding:20px;border:1px solid #aaa;border-radius:12px;margin:16px 0}pre{white-space:pre-wrap;overflow-wrap:anywhere}h1,h2{line-height:1.2}</style><main><h1>${escape(report.snapshot?.title || 'Relatório de acessibilidade')}</h1><p>${escape(report.target?.url)} · ${escape(dateLabel(report.generatedAt))}</p><p>Verificações parciais do motor. Os resultados não comprovam conformidade integral; avaliações manuais continuam necessárias.</p><h2>Ocorrências para tratar</h2>${rows.length ? rows.map(item => `<article><h3>${escape(item.criterion)} · ${escape(item.description)}</h3><p>${escape(statusLabels[item.status])}</p><p>Elemento: ${escape(item.selector || 'Não informado')}</p><p>${escape(item.remediation || '')}</p><pre>${escape(item.html || '')}</pre><ul>${(item.evidence || []).map(e => `<li>${escape(e.kind)}: ${escape(e.value)}</li>`).join('')}</ul></article>`).join('') : '<p>Nenhuma ocorrência registrada. Isso não significa conformidade integral.</p>'}<h2>Cobertura e avaliação manual</h2>${(report.coverage || []).map(item => `<details><summary>${escape(item.criterion)} · ${escape(item.title)} (${escape(item.level)})</summary><p>${item.mode === 'partial' ? 'Verificação parcial disponível' : 'Avaliação manual pendente'}</p><p>${escape(item.guidance)}</p></details>`).join('') || '<p>Cobertura não registrada neste relatório.</p>'}</main></html>`;
  }
  function exportReport(report, format) { download(`analise-wcag.${format}`, format === 'json' ? JSON.stringify(report, null, 2) : reportHtml(report), format === 'json' ? 'application/json' : 'text/html'); }
  function renderHistory() {
    const state = historyState(); const reports = state.validReports || []; const failures = state.failedAudits || [];
    metrics(document.querySelector('#history-metrics'), [['Relatórios salvos', reports.length], ['Falhas de captura', failures.length, 'metric-warning'], ['URLs analisadas', new Set(reports.map(item => item.target?.url)).size]]);
    const list = document.querySelector('#history-list'); list.replaceChildren();
    const query = document.querySelector('#history-search').value.trim().toLocaleLowerCase();
    const type = document.querySelector('#history-type').value;
    const items = [...reports.map(report => ({ report, date: report.generatedAt })), ...failures.map(failure => ({ failure, date: failure.occurredAt }))].filter(item => {
      if (type === 'reports' && !item.report || type === 'failures' && !item.failure) return false;
      const data = item.report || item.failure;
      return `${data.target?.url || ''} ${data.snapshot?.title || ''}`.toLocaleLowerCase().includes(query);
    }).sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0));
    document.querySelector('#history-count').textContent = `${items.length} registro(s) encontrado(s)`;
    if (!items.length) {
      const empty = make('div', 'empty-state'); empty.append(make('h2', '', reports.length || failures.length ? 'Nenhum relatório corresponde à busca' : 'Seu histórico começa aqui'), make('p', '', reports.length || failures.length ? 'Tente outra URL ou altere o filtro.' : 'Analise uma página para consultar os resultados e exportar seu primeiro relatório.')); list.append(empty); return;
    }
    const table = make('table', 'history-table'); table.setAttribute('role', 'table');
    const caption = make('caption', 'sr-only', 'Histórico das análises realizadas, com problemas e revisões pendentes'); table.append(caption);
    const thead = make('thead'); thead.setAttribute('role', 'rowgroup'); const header = make('tr'); header.setAttribute('role', 'row');
    for (const label of ['URL', 'Data', 'Problemas', 'Revisão', 'Ações']) { const th = make('th', '', label); th.scope = 'col'; th.setAttribute('role', 'columnheader'); header.append(th); } thead.append(header); table.append(thead);
    const tbody = make('tbody'); tbody.setAttribute('role', 'rowgroup');
    items.forEach(({ report, failure, date }) => {
      const data = report || failure; const counts = totals(report); const row = make('tr', 'history-row'); row.setAttribute('role', 'row');
      const url = make('td', 'history-url'); url.dataset.label = 'URL'; url.append(make('span', '', data.target?.url || 'URL não informada')); if (failure) url.append(make('small', 'failure-note', failure.message));
      const when = make('td', 'history-date', dateLabel(date)); when.dataset.label = 'Data'; row.append(url, when);
      for (const [label, count, tone] of [['Problemas', counts.violation || 0, 'status-violation'], ['Revisão', counts.review || 0, 'status-review']]) { const cell = make('td', 'history-number'); cell.dataset.label = label; cell.append(make('span', `status-chip ${failure ? 'status-neutral' : tone}`, failure ? '—' : String(count))); row.append(cell); }
      const actions = make('td', 'history-row-actions'); actions.dataset.label = 'Ações';
      if (report) { const open = make('button', 'table-action'); open.type = 'button'; open.title = 'Ver relatório'; open.setAttribute('aria-label', `Ver relatório de ${data.target?.url}`); open.append(icon('eye'), make('span', '', 'Abrir relatório')); open.addEventListener('click', () => { renderReport(report); window.location.hash = 'relatorios'; document.querySelector('#analysis-empty').hidden = true; document.querySelector('#analysis-results').hidden = false; document.querySelector('#analyses-title').focus(); }); actions.append(open); }
      else actions.append(make('span', 'failure-label', 'Falha de captura'));
      row.append(actions); row.querySelectorAll('td').forEach(cell => cell.setAttribute('role', 'cell')); tbody.append(row);
    }); table.append(tbody); list.append(table);

  }

  function filteredResults() { return filterResults(currentResults, { status: activeStatus, category: activeCategory }).filter(item => `${item.criterion} ${item.description} ${item.selector || ''}`.toLocaleLowerCase().includes(resultQuery)); }
  function drawCategories() {
    const counts = summarizeCategories(currentResults);
    categoryList.replaceChildren(...Object.entries(counts).map(([name, count]) => { const button = make('button', 'category-button'); button.type = 'button'; button.dataset.category = name; button.setAttribute('aria-pressed', String(activeCategory === name)); button.append(make('span', 'category-label', name), make('span', 'category-count', String(count.total))); button.addEventListener('click', () => { activeCategory = activeCategory === name ? 'all' : name; drawCategories(); drawResults(); }); return button; }));
  }
  function drawResults() { const results = filteredResults(); document.querySelector('#criteria-count').textContent = `${results.length} ocorrência(s)`; ruleResults.replaceChildren(...(results.length ? results.map((item) => renderOccurrence(item, false)) : [make('p', 'empty-result', 'Nenhum problema corresponde ao filtro selecionado.')])); }

  function openModal(item, opener) { lastFocusedElement = opener || document.activeElement; modalTitle.textContent = `${text(item.criterion)} · ${text(item.ruleId)}`; const details = renderOccurrence(item, false); const body = details.querySelector('.criterion-body'); body.hidden = false; modalContent.replaceChildren(body); document.querySelector('#modal-status').textContent = ''; modal.hidden = false; document.querySelector('main').inert = true; document.querySelector('.topbar').inert = true; modalPanel.focus(); }
  function closeModal() { modal.hidden = true; document.querySelector('main').inert = false; document.querySelector('.topbar').inert = false; modalContent.replaceChildren(); lastFocusedElement?.focus(); }

  function codeBlock(label, value, language = 'html') {
    const wrapper = make('div', 'code-block');
    const header = make('div', 'code-header');
    header.append(make('span', 'code-label', label));
    if (value) {
      const button = make('button', 'copy-button', 'Copiar');
      button.type = 'button';
      button.dataset.copy = value; button.setAttribute('aria-label', `Copiar ${label}`);
      button.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(value); button.textContent = 'Copiado'; document.querySelector('#modal-status').textContent = `${label} copiado.`; setTimeout(() => { button.textContent = 'Copiar'; }, 1400); }
        catch { button.textContent = 'Cópia indisponível'; document.querySelector('#modal-status').textContent = 'Não foi possível copiar. Você pode selecionar o código manualmente.'; }
      });
      header.append(button);
    }
    wrapper.append(header);
    const pre = make('pre');
    pre.className = `language-${language}`;
    pre.textContent = value || 'Nenhum trecho fornecido pelo relatório.';
    wrapper.append(pre);
    return wrapper;
  }

  function field(label, value, className = '') {
    const wrapper = make('div', `detail-field ${className}`.trim());
    wrapper.append(make('dt', '', label), make('dd', '', text(value)));
    return wrapper;
  }

  function renderOccurrence(item, captureBlocked) {
    const template = document.querySelector('#rule-template');
    const details = template.content.firstElementChild.cloneNode(true);
    const summary = details.querySelector('.occurrence-trigger');
    const title = details.querySelector('.criterion-title');
    const badge = details.querySelector('.criterion-status');
    title.textContent = text(item.description, item.ruleId);
    details.classList.add(`occurrence-${item.status}`);
    const criterion = make('span', 'criterion-code', `WCAG ${text(item.criterion)}`); summary.append(criterion, icon('chevron-right'));
    badge.textContent = captureBlocked ? 'Sem resultado' : statusLabels[item.status] || text(item.status);
    badge.classList.add(captureBlocked ? 'status-neutral' : `status-${item.status || 'review'}`);
    summary.addEventListener('click', (event) => { event.preventDefault(); openModal(item, summary); });
    const body = details.querySelector('.criterion-body');
    const suggestion = currentSuggestions.find((entry) => entry.ruleId === item.ruleId);
    const heading = make('p', 'occurrence-description', captureBlocked ? 'A captura não permitiu aplicar este critério.' : text(item.description));
    body.append(heading);
    const grid = make('dl', 'detail-grid');
    grid.append(field('ID da ocorrência', item.occurrenceId || item.ruleId), field('Nível', item.level), field('Elemento / seletor', item.selector), field('Impacto', item.impact), field('Resultado', captureBlocked ? 'Não avaliado' : statusLabels[item.status]));
    body.append(grid);
    if (!captureBlocked) {
      const evidence = make('div', 'evidence-block');
      evidence.append(make('h3', '', 'Evidência'));
      const list = make('ul', 'evidence-list');
      (item.evidence || []).forEach((entry) => { const li = make('li'); li.textContent = `${text(entry.kind)}: ${text(entry.value)}${entry.source ? ` (${entry.source})` : ''}`; list.append(li); });
      if (!list.childElementCount) list.append(make('li', '', 'Nenhuma evidência fornecida.'));
      evidence.append(list);
      body.append(evidence);
      if (item.html) body.append(codeBlock('HTML original', item.html));
      const comparison = make('div', 'comparison-card');
      comparison.append(make('h3', '', 'Comparação antes / depois'));
      const columns = make('div', 'comparison-grid');
      columns.append(codeBlock('Antes', item.html || '', 'html'));
      const correctedCode = item.correctedHtml || suggestion?.html || suggestion?.css;
      if (correctedCode) columns.append(codeBlock('Depois', correctedCode, suggestion?.css && !suggestion?.html ? 'css' : 'html'));
      else columns.append(make('p', 'technical-guidance', item.remediation || 'Correção automática não disponível para esta ocorrência.'));
      comparison.append(columns);
      if (item.correctedHtml || suggestion?.html || suggestion?.css || item.remediation || item.expectedResult) {
        const guidance = make('dl', 'detail-grid'); guidance.append(field('Correção sugerida', suggestion?.rationale || item.remediation), field('Resultado esperado', suggestion?.expectedResult || item.expectedResult)); comparison.append(guidance);
        body.append(comparison);
      }
    }
    return details;
  }

  function renderImage(item) {
    const card = make('article', 'image-card');
    if (item.source) { const image = document.createElement('img'); image.src = item.source; image.alt = `Miniatura da imagem ${text(item.elementId)}`; image.loading = 'lazy'; card.append(image); }
    const content = make('div', 'image-card-content');
    const heading = make('div', 'image-heading'); heading.append(make('h3', '', text(item.elementId))); heading.append(make('span', `purpose-chip purpose-${item.purpose || 'indeterminate'}`, purposeLabels[item.purpose] || 'Indeterminada')); content.append(heading);
    const grid = make('dl', 'detail-grid'); grid.append(field('Origem', item.source), field('Revisão humana', item.humanReviewRequired ? 'Necessária' : 'Não indicada'), field('Critérios', (item.relatedCriteria || []).join(', '))); content.append(grid);
    const evidence = make('p', 'image-evidence', `Evidências: ${(item.evidence || []).map((entry) => `${text(entry.kind)} — ${text(entry.value)}`).join('; ') || 'Nenhuma fornecida.'}`); content.append(evidence);
    if (item.html) content.append(codeBlock('HTML original', item.html));
    if (item.suggestedFix) content.append(codeBlock('Sugestão de correção', item.suggestedFix));
    if (item.issues?.length) { const list = make('ul', 'issue-list'); item.issues.forEach((issue) => list.append(make('li', '', issue))); content.append(list); }
    card.append(content); return card;
  }

  function renderCoverage(report, blocked) {
    let section = document.querySelector('#coverage-section');
    if (!section) {
      section = make('section', 'report-section'); section.id = 'coverage-section';
      section.setAttribute('aria-labelledby', 'coverage-heading');
      const disclosure = make('details', 'optional-section'); disclosure.append(make('summary', '', 'O que foi verificado e o que precisa de avaliação manual'), section); document.querySelector('#analysis-results').append(disclosure);
    }
    section.replaceChildren();
    const heading = make('h2', '', 'Cobertura WCAG 2.2 A/AA'); heading.id = 'coverage-heading'; section.append(heading);
    if (!report.coverage) { section.append(make('p', '', 'Este relatório antigo não registra a cobertura. Execute uma nova análise.')); return; }
    const partial = report.coverage.filter(item => item.mode === 'partial').length;
    section.append(make('p', '', blocked ? 'Captura não concluída: nenhum critério foi avaliado.' : `${report.coverage.length} critérios no catálogo: ${partial} com verificações parciais e ${report.coverage.length - partial} com avaliação manual. Isso não representa percentual de conformidade.`));
    section.append(make('p', '', 'Aprovações se referem somente à verificação executada. Critérios manuais continuam pendentes, mesmo quando a análise não encontra violações.'));
    for (const principle of ['1', '2', '3', '4']) {
      const names = { '1': 'Perceptível', '2': 'Operável', '3': 'Compreensível', '4': 'Robusto' };
      const group = make('details', 'result-card'); group.append(make('summary', '', names[principle]));
      const list = make('ul', 'evidence-list');
      for (const item of report.coverage.filter(entry => entry.criterion.startsWith(principle + '.'))) {
        const li = make('li');
        const state = blocked ? 'Não avaliado' : item.evaluation === 'evaluated' ? 'Verificação parcial executada' : item.evaluation === 'no-observations' ? 'Sem ocorrências observáveis; aplicabilidade não confirmada' : 'Avaliação manual pendente';
        li.append(make('strong', '', `${item.criterion} · ${item.title} (${item.level})`), make('p', '', state), make('p', '', item.guidance)); list.append(li);
      }
      group.append(list); section.append(group);
    }
  }

  function renderReport(report, suggestions = []) {
    const snapshot = report?.snapshot || {};
    const captureState = report?.captureState || snapshot.captureState || 'captured';
    const captureBlocked = captureState !== 'captured';
    const results = captureBlocked ? [] : (report?.results || []);
    renderCoverage(report, captureBlocked);
    lastReport = report;
    currentSuggestions = suggestions.length ? suggestions : (report.suggestions || report._suggestions || []);
    currentResults = results.filter((item) => item.status === 'violation' || item.status === 'review');
    activeStatus = 'all';
    activeCategory = 'all';
    resultQuery = ''; document.querySelector('#result-search').value = '';
    document.querySelectorAll('.filter-button').forEach(button => { const selected = button.dataset.filter === 'all'; button.classList.toggle('is-active', selected); button.setAttribute('aria-pressed', String(selected)); });
    const images = captureBlocked ? [] : (snapshot.images || []);
    const counts = results.reduce((acc, item) => { acc[item.status] = (acc[item.status] || 0) + 1; return acc; }, {});
    metrics(document.querySelector('#analysis-metrics'), [['Violações encontradas', captureBlocked ? '—' : counts.violation || 0, 'metric-danger'], ['Revisões humanas', captureBlocked ? '—' : counts.review || 0, 'metric-warning'], ['Verificações aprovadas', captureBlocked ? '—' : counts.pass || 0, 'metric-success'], ['Critérios com regras parciais', captureBlocked ? '—' : report.coverage?.filter(item => item.mode === 'partial').length ?? '—']]);
    resultUrl.textContent = text(report?.target?.url);
    resultStatus.textContent = captureLabels[captureState] || 'Estado da captura';
    resultStatus.className = `status-chip ${captureBlocked ? 'status-warning' : 'status-pass'}`;
    captureContext.textContent = captureBlocked ? 'Nenhum resultado WCAG foi atribuído.' : `“${text(snapshot.title, 'Título não informado')}” · ${dateLabel(report.generatedAt)}. Resultados referentes ao estado capturado.`;
    captureAlert.hidden = !captureBlocked;
    captureAlert.textContent = captureBlocked ? `${captureLabels[captureState] || 'Captura não concluída'}: ${text(report?.captureMessage || snapshot.captureMessage, 'Não foi possível obter o conteúdo analisável.')} Nenhum resultado WCAG foi atribuído.` : '';
    document.querySelector('#audit-summary').textContent = captureBlocked ? 'Auditoria não executada porque a captura não foi concluída.' : `${counts.violation || 0} violação(ões), ${counts.review || 0} revisão(ões), ${counts.pass || 0} aprovação(ões) e ${counts['not-applicable'] || 0} não aplicável(is).`;
    document.querySelector('#image-summary').textContent = captureBlocked ? 'As imagens não foram analisadas.' : `${images.length} imagem(ns) encontrada(s); ${images.filter((item) => item.humanReviewRequired).length} exige(m) revisão humana.`;
    document.querySelector('#criteria-count').textContent = `${results.length} ocorrência(s)`;
    document.querySelector('#images-count').textContent = `${images.length} imagem(ns)`;
    drawCategories();
    drawResults();
    imageResults.replaceChildren(...(images.length ? images.map(renderImage) : [make('p', 'empty-result', captureBlocked ? 'Sem imagens: a captura não foi concluída.' : 'Nenhuma imagem foi encontrada.') ]));
  }

  document.querySelector('#result-search').addEventListener('input', event => { resultQuery = event.target.value.trim().toLocaleLowerCase(); drawResults(); });
  document.querySelector('#history-search').addEventListener('input', renderHistory);
  document.querySelector('#history-type').addEventListener('change', renderHistory);
  document.querySelector('#export-current-json').addEventListener('click', () => { if (lastReport) exportReport(lastReport, 'json'); });
  document.querySelector('#export-current-html').addEventListener('click', () => { if (lastReport) exportReport(lastReport, 'html'); });
  document.querySelector('#export-history-json').addEventListener('click', () => download('historico-wcag.json', JSON.stringify(historyState(), null, 2), 'application/json'));
  document.querySelector('#export-history-html').addEventListener('click', () => { const state = historyState(); download('historico-wcag.html', `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Histórico de acessibilidade</title><main><h1>Histórico de acessibilidade</h1>${(state.validReports || []).map(report => `<article><h2>${escape(report.snapshot?.title || report.target?.url)}</h2><p>${escape(report.target?.url)} · ${escape(dateLabel(report.generatedAt))}</p><p>${totals(report).violation || 0} violações; ${totals(report).review || 0} revisões humanas.</p></article>`).join('')}<h2>Falhas de captura</h2>${(state.failedAudits || []).map(item => `<p>${escape(item.target?.url)}: ${escape(item.message)}</p>`).join('')}</main></html>`, 'text/html'); });
  window.addEventListener('hashchange', () => route({ focus: true }));
  document.querySelectorAll('.filter-button').forEach((button) => button.addEventListener('click', () => { activeStatus = button.dataset.filter || 'all'; document.querySelectorAll('.filter-button').forEach((item) => { item.classList.toggle('is-active', item === button); item.setAttribute('aria-pressed', String(item === button)); }); drawResults(); }));
  document.querySelector('#modal-close')?.addEventListener('click', closeModal);
  document.querySelector('[data-close-modal]')?.addEventListener('click', closeModal);
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && modal && !modal.hidden) { closeModal(); return; } if (event.key === 'Tab' && modal && !modal.hidden) { const focusable = [...modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]; if (!focusable.length) return; const first = focusable[0]; const last = focusable[focusable.length - 1]; if (event.shiftKey && (document.activeElement === first || document.activeElement === modalPanel)) { event.preventDefault(); last.focus(); } else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); } } });
  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (analyzing) return;
    const url = String(new FormData(form).get('url') ?? '').trim();
    if (!url) return;
    analyzing = true; form.setAttribute('aria-busy', 'true'); const submit = form.querySelector('[type=submit]'); submit.disabled = true; submit.querySelector('span').textContent = 'Analisando…';
    status.textContent = 'Analisando a URL informada…';
    try {
      const response = await fetch('/api/analyze', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Não foi possível analisar a URL.');
      const report = payload.report || { target: { url }, snapshot: payload.snapshot, results: [], generatedAt: new Date().toISOString(), captureState: payload.snapshot?.captureState || 'content-unavailable', captureMessage: payload.snapshot?.captureMessage };
      renderReport(report, payload.suggestions || []); report._suggestions = payload.suggestions || []; const batch = { validReports: [], failedAudits: [] }; if ((report.captureState || report.snapshot?.captureState || 'captured') === 'captured') batch.validReports = [report]; else batch.failedAudits = [{ id: crypto.randomUUID(), occurredAt: new Date().toISOString(), target: { url }, message: report.captureMessage || 'A captura não foi concluída.' }]; const saved = await saveHistory(batch); status.textContent = saved ? 'Análise concluída e salva. Os resultados estão disponíveis na aba Relatórios.' : historyClient.message; window.location.hash = 'relatorios'; document.querySelector('#analysis-empty')?.setAttribute('hidden', ''); document.querySelector('#analysis-results')?.removeAttribute('hidden');
    } catch (error) { status.textContent = error instanceof Error ? error.message : 'Falha na análise.'; }
    finally { analyzing = false; form.removeAttribute('aria-busy'); submit.disabled = false; submit.querySelector('span').textContent = 'Iniciar análise'; }
  });
  route();
  void historyClient.initialize().then(() => { historyNotice(); route(); });
})();

const empty = () => ({ validReports: [], failedAudits: [] });
function normalize(state) { return { validReports: Array.isArray(state?.validReports) ? state.validReports : [], failedAudits: Array.isArray(state?.failedAudits) ? state.failedAudits : [] }; }
function merge(a, b) {
  const unique = (items, key) => [...new Map(items.map(item => [key(item), item])).values()];
  return { validReports: unique([...a.validReports, ...b.validReports], r => JSON.stringify([r.target?.url, r.generatedAt, r.snapshot?.capturedAt])), failedAudits: unique([...a.failedAudits, ...b.failedAudits], f => f.id) };
}

export class HistoryClient {
  constructor({ fetcher = (...args) => fetch(...args), storage = () => globalThis.localStorage } = {}) {
    this.fetcher = fetcher; this.storage = storage; this.state = empty(); this.pending = empty(); this.message = ''; this.initializing = null; this.writes = Promise.resolve();
    try { this.pending = normalize(JSON.parse(this.storage().getItem('wcag-audit-history') || 'null')); this.state = this.pending; } catch {}
  }
  snapshot() { return this.state; }
  async request(method, value) {
    const response = await this.fetcher('/api/history', { method, ...(value ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(value) } : {}) });
    if (!response.ok) throw new Error('Histórico indisponível');
    return response.json();
  }
  initialize() {
    if (!this.initializing) this.initializing = (async () => {
      try {
        const disk = normalize(await this.request('GET'));
        this.state = merge(disk, this.state);
        if (this.pending.validReports.length || this.pending.failedAudits.length) await this.flush();
        this.message = '';
      } catch { this.message = 'Histórico em disco indisponível. Os resultados desta sessão continuam acessíveis e podem ser exportados.'; }
    })();
    return this.initializing;
  }
  async flush() {
    // Send only unsaved entries, never rewrite the whole browser history.
    const batch = this.pending;
    await this.request('POST', batch);
    this.pending = empty();
    try { this.storage().removeItem('wcag-audit-history'); } catch {}
  }
  append(batch) {
    const operation = this.writes.then(async () => {
      await this.initialize();
      this.state = merge(this.state, normalize(batch));
      this.pending = merge(this.pending, normalize(batch));
      try { await this.flush(); this.message = ''; return true; }
      catch { this.message = 'A análise terminou, mas o histórico não pôde ser salvo em disco. O resultado está disponível nesta sessão; exporte uma cópia.'; return false; }
    });
    this.writes = operation.catch(() => undefined);
    return operation;
  }
}

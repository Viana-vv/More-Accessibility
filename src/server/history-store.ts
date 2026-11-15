import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { AuditHistoryState } from '../reports/history.js';

export function parseHistory(value: unknown): AuditHistoryState {
  const state = value as AuditHistoryState | null;
  if (!state || !Array.isArray(state.validReports) || !Array.isArray(state.failedAudits) ||
      !state.validReports.every(r => r && typeof r.generatedAt === 'string' && typeof r.target?.url === 'string' && r.snapshot && Array.isArray(r.results)) ||
      !state.failedAudits.every(f => f && typeof f.id === 'string' && typeof f.message === 'string' && typeof f.occurredAt === 'string')) throw new Error('Histórico inválido.');
  return state;
}

// Serialize read/merge/write operations so concurrent tabs cannot overwrite one another.
export class FileHistoryStore {
  private queue: Promise<unknown> = Promise.resolve();
  constructor(private readonly file: string) {}
  private async read(): Promise<AuditHistoryState> {
    try { return parseHistory(JSON.parse(await readFile(this.file, 'utf8'))); }
    catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { validReports: [], failedAudits: [] }; throw error; }
  }
  async list(): Promise<AuditHistoryState> { await this.queue; return this.read(); }
  merge(incoming: AuditHistoryState): Promise<AuditHistoryState> {
    const operation = this.queue.then(async () => {
      const existing = await this.read();
      const unique = <T>(items: T[], key: (item: T) => string): T[] => [...new Map(items.map(item => [key(item), item])).values()];
      const state: AuditHistoryState = {
        validReports: unique([...existing.validReports, ...incoming.validReports], r => JSON.stringify([r.target.url, r.generatedAt, r.snapshot.capturedAt])).sort((a, b) => b.generatedAt.localeCompare(a.generatedAt)),
        failedAudits: unique([...existing.failedAudits, ...incoming.failedAudits], f => f.id).sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)),
      };
      await mkdir(path.dirname(this.file), { recursive: true });
      const temporary = `${this.file}.${randomUUID()}.tmp`;
      await writeFile(temporary, JSON.stringify(state), 'utf8');
      await rename(temporary, this.file);
      return state;
    });
    this.queue = operation.catch(() => undefined);
    return operation;
  }
}

import type { RenderedElement, RuleResult } from '../shared/contracts.js';
import { elementEvidence, makeResult, normalized } from './evidence.js';
import type { WcagRule } from './types.js';

function result(id: string, criterion: string, description: string, level: 'A' | 'AA', status: RuleResult['status'], element: RenderedElement, observed: string, guidance: string): RuleResult {
  return makeResult(id, criterion, description, level, status, element,
    [elementEvidence(element, 'observed', observed)], {
      occurrenceKey: `${id}|${element.id}`, impact: status === 'violation' ? 'serious' : status === 'review' ? 'moderate' : 'none',
      remediation: guidance, expectedResult: guidance,
    });
}

export const additionalRules: WcagRule[] = [
  {
    id: 'wcag-3.1.1-language', criterion: '3.1.1', description: 'Idioma principal declarado', level: 'A',
    evaluate: ({ elements }) => elements.filter(e => e.tagName === 'html').map(e => {
      const lang = normalized(e.attributes.lang);
      // Well-formed tags alone do not prove that the declared language matches the content.
      let valid = false;
      try { valid = !!lang && Intl.getCanonicalLocales(lang).length === 1; } catch {}
      return result('wcag-3.1.1-language', '3.1.1', 'Idioma principal declarado', 'A', valid ? 'review' : 'violation', e,
        lang || 'lang ausente', 'Declare um idioma válido no elemento html e confirme se corresponde ao conteúdo.');
    }),
  },
  {
    id: 'wcag-2.4.2-page-title', criterion: '2.4.2', description: 'Título da página', level: 'A',
    evaluate: ({ elements }) => elements.filter(e => e.tagName === 'html').map(e => {
      const title = elements.find(candidate => candidate.tagName === 'title' && candidate.parentIds.includes(e.id));
      // CDP collects all ancestors, so titles remain associated with their own document.
      return result('wcag-2.4.2-page-title', '2.4.2', 'Título da página', 'A', normalized(title?.textContent) ? 'review' : 'violation', e,
        normalized(title?.textContent) || 'title ausente ou vazio', 'Forneça um título que descreva o assunto ou a finalidade da página; confirme sua adequação.');
    }),
  },
  {
    id: 'wcag-2.5.3-label-in-name', criterion: '2.5.3', description: 'Texto visível no nome acessível', level: 'A',
    evaluate: ({ elements }) => elements.filter(e => ['button', 'a'].includes(e.tagName) && normalized(e.textContent) && e.accessibleName).map(e => {
      const visible = normalized(e.textContent).toLocaleLowerCase();
      const name = normalized(e.accessibleName).toLocaleLowerCase();
      const uncertain = elements.some(child => child.parentIds.includes(e.id));
      return result('wcag-2.5.3-label-in-name', '2.5.3', 'Texto visível no nome acessível', 'A', uncertain ? 'review' : name.includes(visible) ? 'pass' : 'violation', e,
        `Texto: ${visible}; nome: ${name}`, 'O nome acessível deve conter o texto do rótulo visível. Confira descendentes ocultos e ícones.');
    }),
  },
  {
    id: 'wcag-1.3.1-tables', criterion: '1.3.1', description: 'Relações em tabelas', level: 'A',
    evaluate: ({ elements }) => elements.filter(e => e.tagName === 'table' && !['presentation', 'none'].includes(e.attributes.role ?? '')).map(e => {
      const headers = elements.filter(child => child.tagName === 'th' && child.parentIds.includes(e.id));
      return result('wcag-1.3.1-tables', '1.3.1', 'Relações em tabelas', 'A', 'review', e,
        `${headers.length} cabeçalho(s) th observado(s)`, 'Confirme se a tabela apresenta dados e se cabeçalhos e células possuem associações corretas, inclusive em tabelas complexas.');
    }),
  },
  {
    id: 'wcag-1.3.5-input-purpose', criterion: '1.3.5', description: 'Finalidade dos campos', level: 'AA',
    evaluate: ({ elements }) => elements.filter(e => ['input', 'select', 'textarea'].includes(e.tagName) && !['hidden', 'submit', 'reset', 'button'].includes(e.attributes.type ?? '')).map(e =>
      result('wcag-1.3.5-input-purpose', '1.3.5', 'Finalidade dos campos', 'AA', 'review', e,
        `autocomplete: ${e.attributes.autocomplete ?? '(ausente)'}`, 'Determine se o campo coleta informações sobre o usuário e, quando aplicável, use o token autocomplete apropriado. Ausência isolada não comprova violação.')),
  },
  {
    id: 'wcag-1.4.4-zoom', criterion: '1.4.4', description: 'Restrições de ampliação', level: 'AA',
    evaluate: ({ elements }) => elements.filter(e => e.tagName === 'meta' && e.attributes.name?.toLowerCase() === 'viewport' && /user-scalable\s*=\s*(no|0)|maximum-scale\s*=/i.test(e.attributes.content ?? '')).map(e =>
      result('wcag-1.4.4-zoom', '1.4.4', 'Restrições de ampliação', 'AA', 'review', e,
        e.attributes.content ?? '', 'Verifique se o usuário consegue ampliar o texto a 200% sem perda de conteúdo ou funcionalidade; remova restrições de zoom desnecessárias.')),
  },
];

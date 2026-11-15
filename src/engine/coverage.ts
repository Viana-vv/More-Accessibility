import type { CriterionCoverage, RuleResult } from '../shared/contracts.js';
import type { WcagRule } from './types.js';

// Catalogue adapted from referencia-acessibility.html; implementation is deliberately partial.
const catalogue = [
  {
    "criterion": "1.1.1",
    "title": "Conteúdo não textual",
    "level": "A",
    "guidance": "Imagens informativas e ícones de ação com nome acessível; imagens decorativas ocultas da tecnologia assistiva; CAPTCHA com alternativa."
  },
  {
    "criterion": "1.2.1",
    "title": "Somente áudio e somente vídeo (pré-gravado)",
    "level": "A",
    "guidance": "Transcrição para áudio; transcrição ou faixa de áudio para vídeo sem som."
  },
  {
    "criterion": "1.2.2",
    "title": "Legendas (pré-gravadas)",
    "level": "A",
    "guidance": "Vídeos com áudio têm legendas sincronizadas."
  },
  {
    "criterion": "1.2.3",
    "title": "Audiodescrição ou mídia alternativa",
    "level": "A",
    "guidance": "Informação visual relevante do vídeo descrita em áudio ou em texto."
  },
  {
    "criterion": "1.2.4",
    "title": "Legendas (ao vivo)",
    "level": "AA",
    "guidance": "Transmissões ao vivo com legenda em tempo real."
  },
  {
    "criterion": "1.2.5",
    "title": "Audiodescrição (pré-gravada)",
    "level": "AA",
    "guidance": "Vídeos pré-gravados com audiodescrição."
  },
  {
    "criterion": "1.3.1",
    "title": "Informações e relações",
    "level": "A",
    "guidance": "Títulos, listas, tabelas, rótulos de formulário e agrupamentos expostos semanticamente, não só visualmente."
  },
  {
    "criterion": "1.3.2",
    "title": "Sequência significativa",
    "level": "A",
    "guidance": "Ordem de leitura do leitor de tela corresponde à ordem lógica do conteúdo."
  },
  {
    "criterion": "1.3.3",
    "title": "Características sensoriais",
    "level": "A",
    "guidance": "Instruções não dependem só de forma, cor, posição ou som (“toque no botão verde à direita”)."
  },
  {
    "criterion": "1.3.4",
    "title": "Orientação",
    "level": "AA",
    "guidance": "Funciona em retrato e paisagem, salvo quando essencial."
  },
  {
    "criterion": "1.3.5",
    "title": "Identificar o propósito da entrada",
    "level": "AA",
    "guidance": "Campos de dados pessoais com autocomplete/tipo de conteúdo (nome, e-mail, CPF, telefone, CEP)."
  },
  {
    "criterion": "1.4.1",
    "title": "Uso de cor",
    "level": "A",
    "guidance": "Cor não é o único meio de transmitir informação (erros, status, links no texto, gráficos)."
  },
  {
    "criterion": "1.4.2",
    "title": "Controle de áudio",
    "level": "A",
    "guidance": "Áudio automático com mais de 3 s pode ser pausado ou ter o volume ajustado."
  },
  {
    "criterion": "1.4.3",
    "title": "Contraste (mínimo)",
    "level": "AA",
    "guidance": "Texto com contraste de 4,5:1; texto grande (≥ 18pt ou 14pt negrito) com 3:1."
  },
  {
    "criterion": "1.4.4",
    "title": "Redimensionar texto",
    "level": "AA",
    "guidance": "Texto ampliável até 200% sem perda de conteúdo ou função (web: zoom; nativo: tamanho de fonte do sistema)."
  },
  {
    "criterion": "1.4.5",
    "title": "Imagens de texto",
    "level": "AA",
    "guidance": "Usar texto real, não imagens com texto."
  },
  {
    "criterion": "1.4.10",
    "title": "Refluxo",
    "level": "AA",
    "guidance": "Conteúdo em 320 px CSS de largura sem rolagem horizontal (exceto tabelas, mapas, gráficos)."
  },
  {
    "criterion": "1.4.11",
    "title": "Contraste não textual",
    "level": "AA",
    "guidance": "Bordas de campos, ícones, estados de componentes e elementos de gráficos com 3:1."
  },
  {
    "criterion": "1.4.12",
    "title": "Espaçamento de texto",
    "level": "AA",
    "guidance": "Nada se perde quando o usuário aumenta altura de linha, espaçamento de letras, palavras e parágrafos."
  },
  {
    "criterion": "1.4.13",
    "title": "Conteúdo em hover ou foco",
    "level": "AA",
    "guidance": "Tooltips e popovers podem ser dispensados, são “pairáveis” e persistem até o usuário sair."
  },
  {
    "criterion": "2.1.1",
    "title": "Teclado",
    "level": "A",
    "guidance": "Toda funcionalidade operável por teclado (e, em nativo, por leitor de tela, switch e teclado físico)."
  },
  {
    "criterion": "2.1.2",
    "title": "Sem armadilha de teclado",
    "level": "A",
    "guidance": "O foco sempre consegue sair de qualquer componente (players, modais, iframes, mapas)."
  },
  {
    "criterion": "2.1.4",
    "title": "Atalhos de teclado por caractere",
    "level": "A",
    "guidance": "Atalhos de uma única tecla podem ser desligados ou remapeados."
  },
  {
    "criterion": "2.2.1",
    "title": "Tempo ajustável",
    "level": "A",
    "guidance": "Limites de tempo (sessão, token, OTP) avisados e extensíveis, salvo exceções legais/de segurança."
  },
  {
    "criterion": "2.2.2",
    "title": "Pausar, parar, ocultar",
    "level": "A",
    "guidance": "Carrosséis, animações e conteúdo que se atualiza sozinho podem ser pausados."
  },
  {
    "criterion": "2.3.1",
    "title": "Três flashes ou abaixo do limite",
    "level": "A",
    "guidance": "Nada pisca mais de três vezes por segundo."
  },
  {
    "criterion": "2.4.1",
    "title": "Ignorar blocos",
    "level": "A",
    "guidance": "Link “pular para o conteúdo” e landmarks na web; títulos navegáveis em nativo."
  },
  {
    "criterion": "2.4.2",
    "title": "Página com título",
    "level": "A",
    "guidance": "Cada página/tela tem título único e descritivo, anunciado ao abrir."
  },
  {
    "criterion": "2.4.3",
    "title": "Ordem do foco",
    "level": "A",
    "guidance": "Foco segue ordem lógica; ao abrir modal o foco entra nele e ao fechar volta ao gatilho."
  },
  {
    "criterion": "2.4.4",
    "title": "Finalidade do link (em contexto)",
    "level": "A",
    "guidance": "Links e botões com texto que faz sentido (evitar “clique aqui”, “saiba mais” isolados)."
  },
  {
    "criterion": "2.4.5",
    "title": "Várias formas",
    "level": "AA",
    "guidance": "Mais de um caminho para encontrar páginas (menu, busca, mapa do site)."
  },
  {
    "criterion": "2.4.6",
    "title": "Cabeçalhos e rótulos",
    "level": "AA",
    "guidance": "Títulos e rótulos descrevem o tópico ou propósito."
  },
  {
    "criterion": "2.4.7",
    "title": "Foco visível",
    "level": "AA",
    "guidance": "Indicador de foco sempre visível e perceptível."
  },
  {
    "criterion": "2.4.11",
    "title": "Foco não obscurecido (mínimo)",
    "level": "AA",
    "guidance": "Elemento focado não fica totalmente coberto por elementos fixos."
  },
  {
    "criterion": "2.5.1",
    "title": "Gestos de acionamento",
    "level": "A",
    "guidance": "Gestos multiponto ou baseados em trajetória (pinça, deslizar) têm alternativa de toque simples."
  },
  {
    "criterion": "2.5.2",
    "title": "Cancelamento de acionamento",
    "level": "A",
    "guidance": "Ações disparam ao soltar (up-event), permitindo cancelar arrastando para fora."
  },
  {
    "criterion": "2.5.3",
    "title": "Rótulo no nome acessível",
    "level": "A",
    "guidance": "O nome acessível contém o texto visível (essencial para comando de voz)."
  },
  {
    "criterion": "2.5.4",
    "title": "Acionamento por movimento",
    "level": "A",
    "guidance": "Funções por chacoalhar/inclinar têm alternativa e podem ser desativadas."
  },
  {
    "criterion": "2.5.7",
    "title": "Movimentos de arrastar",
    "level": "AA",
    "guidance": "Arrastar tem alternativa com toque simples."
  },
  {
    "criterion": "2.5.8",
    "title": "Tamanho do alvo (mínimo)",
    "level": "AA",
    "guidance": "Alvos de no mínimo 24×24 px CSS (nativo: 48dp/44pt recomendados)."
  },
  {
    "criterion": "3.1.1",
    "title": "Idioma da página",
    "level": "A",
    "guidance": "Idioma principal declarado (lang=\"pt-BR\"; locale do app)."
  },
  {
    "criterion": "3.1.2",
    "title": "Idioma das partes",
    "level": "AA",
    "guidance": "Trechos em outro idioma marcados para pronúncia correta."
  },
  {
    "criterion": "3.2.1",
    "title": "Em foco",
    "level": "A",
    "guidance": "Receber foco não muda contexto (não abre página, não submete)."
  },
  {
    "criterion": "3.2.2",
    "title": "Em entrada",
    "level": "A",
    "guidance": "Alterar um campo não muda contexto sem aviso prévio."
  },
  {
    "criterion": "3.2.3",
    "title": "Navegação consistente",
    "level": "AA",
    "guidance": "Menus e navegação repetidos mantêm a mesma ordem."
  },
  {
    "criterion": "3.2.4",
    "title": "Identificação consistente",
    "level": "AA",
    "guidance": "Componentes com a mesma função têm o mesmo nome e ícone."
  },
  {
    "criterion": "3.2.6",
    "title": "Ajuda consistente",
    "level": "A",
    "guidance": "Canais de ajuda na mesma posição relativa."
  },
  {
    "criterion": "3.3.1",
    "title": "Identificação de erro",
    "level": "A",
    "guidance": "Erros identificados em texto e associados ao campo."
  },
  {
    "criterion": "3.3.2",
    "title": "Rótulos ou instruções",
    "level": "A",
    "guidance": "Campos com rótulo visível e instruções de formato (ex.: data, CPF)."
  },
  {
    "criterion": "3.3.3",
    "title": "Sugestão de erro",
    "level": "AA",
    "guidance": "Mensagem de erro explica como corrigir."
  },
  {
    "criterion": "3.3.4",
    "title": "Prevenção de erros (legais, financeiros, dados)",
    "level": "AA",
    "guidance": "Transações reversíveis, verificadas ou com tela de confirmação."
  },
  {
    "criterion": "3.3.7",
    "title": "Entrada redundante",
    "level": "A",
    "guidance": "Dados já informados no fluxo são reaproveitados."
  },
  {
    "criterion": "3.3.8",
    "title": "Autenticação acessível (mínimo)",
    "level": "AA",
    "guidance": "Sem testes cognitivos no login; permitir colar, autofill, biometria, passkeys."
  },
  {
    "criterion": "4.1.2",
    "title": "Nome, função, valor",
    "level": "A",
    "guidance": "Todo componente expõe nome, papel (botão, aba, switch…), estado (selecionado, expandido, desativado) e valor; mudanças são notificadas."
  },
  {
    "criterion": "4.1.3",
    "title": "Mensagens de status",
    "level": "AA",
    "guidance": "Mensagens como “item adicionado”, “3 resultados”, “salvando…” são anunciadas sem mover o foco (live regions)."
  }
] as const;

export function buildCoverage(rules: WcagRule[], results: RuleResult[], captured: boolean): CriterionCoverage[] {
  return catalogue.map(entry => {
    const ruleIds = rules.filter(rule => rule.criterion === entry.criterion).map(rule => rule.id);
    return { ...entry, mode: ruleIds.length ? 'partial' : 'manual', ruleIds,
      evaluation: !captured ? 'not-evaluated' : ruleIds.length ? (results.some(result => result.criterion === entry.criterion) ? 'evaluated' : 'no-observations') : 'not-evaluated' };
  });
}

# Acessibilidade da própria plataforma

O More-Accessibility adota WCAG 2.2 A/AA como objetivo para a sua interface. O mockup orienta o visual; semântica, contraste e interação devem permitir o uso por teclado e tecnologias assistivas.

## Medidas implementadas

- Idioma `pt-BR`, título atualizado por página, regiões semânticas e um título principal visível por tela.
- Link para pular ao conteúdo, foco no título após a navegação e foco visível nos controles.
- Campo de URL com rótulo visível, instruções e associação à mensagem de status; estados de carregamento anunciados sem permitir submissões duplicadas.
- Resultados identificados por texto além da cor, contagem de resultados anunciada e filtros com estado pressionado exposto.
- Ocorrências abertas por botões que informam a existência de um diálogo. O modal mantém o foco, torna o restante da interface inerte, fecha com Escape e devolve o foco ao botão de origem.
- Mensagens de cópia expostas ao leitor de tela e blocos de descrição com estrutura semântica adequada.
- Tabelas com legenda, cabeçalhos e papéis preservados na apresentação mobile.
- Texto e bordas de controles com contraste reforçado; o gradiente do item ativo do menu foi escurecido para manter o contraste do texto branco.
- Layout adaptado a 320 px e espaçamento ampliado, sem bloquear zoom; ícones decorativos ocultos da árvore de acessibilidade e suporte a cores forçadas.

## Legibilidade e simplicidade

As páginas de Análises e Relatórios priorizam a leitura em relação à reprodução literal do mockup; a Home preserva a apresentação aprovada. O tamanho base do texto é 112,5% da preferência do navegador (18 px quando o padrão é 16 px), com tamanhos relativos em `rem`. Textos auxiliares, rótulos e ações deixam de usar letras muito pequenas.

Superfícies sólidas substituem gradientes e formas decorativas. Botões e campos têm contornos destacados e foco espesso; as ações exibem nomes visíveis. No relatório, as ocorrências permanecem em primeiro plano, enquanto informações complementares de imagens e cobertura ficam em seções expansíveis. Isso reduz a quantidade de informação exibida de uma vez sem remover conteúdo.

Essas escolhas ainda precisam ser avaliadas com pessoas com baixa visão e pessoas que usam leitores de tela; não há uma apresentação única que atenda a todas as preferências.

## Verificação automatizada em navegador

Com Chrome/Edge disponível em CDP na porta 9222 (por exemplo, depois de iniciar `npm run dev` em outro terminal):

```sh
npm run test:browser
```

A verificação abre um servidor isolado com dados de exemplo e um arquivo de histórico temporário. Não altera `data/audit-history.json` nem o histórico do navegador usado para acessar a aplicação.

O roteiro verifica teclado, link de salto, nomes na árvore de acessibilidade, cabeçalhos da tabela, modal e devolução de foco, larguras de 320/390/768/1440 px, espaçamento de texto e contraste dos textos visíveis contra as cores de fundo observadas. Também simula cota de armazenamento esgotada e confirma que a análise é salva em disco e pode ser recuperada após recarregar. Um resumo é gravado em `test-results/accessibility-browser.json`.

A largura de 320 px testa o comportamento de refluxo correspondente a um viewport de 1280 px com zoom de 400%; não substitui todas as verificações de zoom do navegador.

## Avaliações manuais ainda necessárias

- NVDA com Chrome/Edge e VoiceOver com Safari para validar anúncios, leitura, tabelas e diálogos em jornadas completas.
- Zoom real de 200% e 400%, ampliação apenas de texto e preferências de alto contraste no sistema operacional.
- Revisão contextual dos conteúdos, das sugestões de correção e dos arquivos exportados.
- Testes de usabilidade com pessoas com deficiência.

Os testes realizados não constituem certificação ou comprovação integral de conformidade.

# More-Accessibility

O More-Accessibility é uma aplicação local para encontrar barreiras de acessibilidade em páginas web e orientar sua correção. Você informa uma URL, o sistema captura o conteúdo renderizado no navegador e executa regras próprias baseadas na WCAG 2.2.

Os resultados mostram o elemento afetado, as evidências encontradas, o critério relacionado e uma orientação de melhoria. A interface também distingue problemas detectados de situações que precisam de avaliação humana.

## Conheça a interface

### Início

Informe a URL da página para começar a análise.

![Tela inicial do More-Accessibility, com menu lateral, campo de URL e botão Iniciar análise.](docs/images/inicio.png)

### Análises

Consulte o histórico, busque uma URL e abra o relatório de uma análise.

![Histórico de análises em tabela, com URL, data, quantidade de problemas, revisões e ação para abrir o relatório.](docs/images/analises.png)

### Relatórios

Veja os indicadores, filtre as ocorrências e consulte as evidências e orientações de correção.

![Relatório de acessibilidade com indicadores de violações e revisões humanas, filtros e lista de ocorrências por critério WCAG.](docs/images/relatorio.png)

As capturas de análises e relatórios usam dados de exemplo para demonstrar a interface.

## Por que usar

Uma página pode parecer correta visualmente e ainda apresentar dificuldades para quem usa teclado, leitor de tela, ampliação de texto ou comandos de voz. O projeto ajuda quem desenvolve, testa ou mantém interfaces a identificar essas barreiras e organizar o trabalho de correção.

A proposta é tornar o diagnóstico mais compreensível: mostrar o que foi observado, por que merece atenção e o que verificar em seguida. Os relatórios podem ser exportados para compartilhar os achados com a equipe.

O motor é próprio, com captura via Chrome DevTools Protocol (CDP), sem axe-core, Lighthouse, Playwright ou Puppeteer. Isso permite evoluir as regras e suas evidências dentro do próprio projeto.

## O que o projeto oferece

- Análise da URL informada, a partir do DOM renderizado.
- Verificações de contraste, imagens, nomes de controles, rótulos, links, títulos, foco, tamanho de alvo, idioma, tabelas, finalidade de campos e restrições de zoom.
- Resultados com evidências, impacto e orientações de correção; exemplos de código quando disponíveis.
- Busca por critério, descrição ou elemento, com filtros de categoria e revisão humana.
- Catálogo dos 55 critérios WCAG 2.2 A/AA, organizado em Perceptível, Operável, Compreensível e Robusto.
- Histórico em arquivo local, com busca, filtro de capturas e exportação em HTML ou JSON.

## Como instalar e executar

### Pré-requisitos

- Node.js 22.4 ou superior, com a API global `WebSocket` disponível, e npm.
- Google Chrome ou Microsoft Edge instalado, ou outro Chromium informado por `CHROME_PATH`.
- Acesso à internet para instalar as dependências e carregar páginas externas.

A detecção automática do navegador procura caminhos de instalação do Windows. Em outros sistemas, informe o executável por `CHROME_PATH`.

Na pasta do projeto, execute:

```sh
npm install
npm run dev
```

Abra [http://127.0.0.1:8787](http://127.0.0.1:8787) no navegador.

O comando compila o TypeScript e inicia o servidor local. Se não houver um navegador com CDP disponível na porta `9222`, a aplicação tenta iniciar Chrome ou Edge em segundo plano, sem janela, com um perfil temporário. Para encerrar o servidor, pressione `Ctrl+C` no terminal.

### Configuração opcional no PowerShell

Se o navegador não for encontrado, indique o caminho do executável:

```powershell
$env:CHROME_PATH = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
npm run dev
```

Se a porta da aplicação estiver ocupada, escolha outra:

```powershell
$env:PORT = '8788'
npm run dev
```

Nesse caso, acesse `http://127.0.0.1:8788`. A porta do navegador CDP continua sendo `9222`.

## Como usar

1. Na página **Início**, cole uma URL pública completa, como `https://example.com`, e clique em **Iniciar análise**.
2. Em **Relatórios**, confira a URL, o estado da captura e os indicadores de violações, revisões humanas e verificações aprovadas.
3. Use os filtros e a busca para localizar um problema. Abra a ocorrência para consultar evidências, elemento afetado e orientação de correção.
4. Consulte a classificação das imagens e a seção de cobertura WCAG para identificar o que ainda exige avaliação manual.
5. Baixe o relatório em **HTML** para leitura e compartilhamento ou em **JSON** para preservar os dados estruturados.
6. Em **Análises**, busque análises anteriores, filtre capturas concluídas ou falhas e abra ou exporte um relatório salvo.
7. Depois de corrigir a página, execute uma nova análise e confira os resultados.

O histórico é salvo pelo servidor em `data/audit-history.json`, no computador onde o projeto é executado. Ele continua disponível após reiniciar a aplicação e não depende da cota de `localStorage` do navegador. O histórico antigo do navegador é importado automaticamente e só é removido de lá depois da confirmação de gravação em disco. Não há sincronização entre computadores; faça backup do arquivo ou exporte os relatórios. Se o disco não permitir gravar, a análise continua disponível na sessão com um aviso para exportar uma cópia.

## Como interpretar os resultados

| Resultado | O que significa |
| --- | --- |
| Violação | A regra encontrou evidência de um problema no elemento analisado. |
| Revisão necessária | A captura não permite concluir; é preciso avaliar o contexto ou testar o comportamento. |
| Aprovado | A verificação executada passou para aquela ocorrência. Não significa aprovação integral do critério ou da página. |
| Não aplicável | A regra registrou que aquela verificação não se aplica à ocorrência. |

O motor possui **14 regras em 13 critérios**, com cobertura parcial. Os **42 critérios restantes** recebem orientações para avaliação manual. Ter um critério no catálogo não significa que ele foi testado automaticamente. A ausência de ocorrências também não confirma que o critério é inaplicável.

O guia [referencia-acessibility.html](referencia-acessibility.html) serve de referência para o catálogo. A base normativa é a [WCAG 2.2 do W3C](https://www.w3.org/TR/WCAG22/).

## Limites da análise

- A execução analisa somente a URL informada e o estado capturado; não percorre automaticamente outras páginas nem jornadas completas.
- Interações como abrir um modal, navegar por teclado, validar um formulário e testar autenticação exigem avaliação adicional.
- Nome acessível e finalidade de imagens são avaliados com os dados disponíveis no DOM; o contexto pode exigir revisão humana.
- Estilos de foco em uma captura estática não comprovam a visibilidade do foco durante a navegação.
- Páginas que exigem autenticação, bloqueiam a captura ou não carregam podem impedir a análise. Uma falha de captura não é um resultado de conformidade.
- Endereços locais, redes privadas e outros destinos restritos são bloqueados pela política de segurança de URLs.
- O projeto analisa conteúdo web; não audita aplicativos Android ou iOS nativos.

Uma análise sem violações detectadas não certifica acessibilidade. Complete o diagnóstico com testes de teclado, leitores de tela, zoom e avaliação com pessoas com deficiência.

## Desenvolvimento e verificação

```sh
npm run build
npm test
```

`npm run build` compila o TypeScript para `dist/`. `npm test` executa o build e a suíte de testes automatizados em arquivos `.test.mjs`. Testes de navegador e avaliações manuais complementam essa suíte.

| Pasta | Responsabilidade |
| --- | --- |
| `src/server` | Servidor HTTP, captura CDP e validação de URLs. |
| `src/engine` | Regras de acessibilidade, imagens e catálogo de cobertura. |
| `src/ui` | Páginas de início, análises e relatórios. |
| `src/comparisons` | Sugestões de correção baseadas nos resultados. |
| `src/reports` | Utilitários de histórico e exportação. |
| `src/shared` | Contratos de dados compartilhados. |
| `tests` | Testes automatizados e páginas de exemplo. |

## API local

`GET /health` verifica se o servidor está disponível.

`GET /api/history` consulta o histórico em disco; `POST /api/history` adiciona registros sem substituir os existentes.

`POST /api/analyze` recebe um corpo JSON:

```json
{
  "url": "https://example.com"
}
```

Quando a captura é concluída, a resposta contém `snapshot`, `report` e `suggestions`. Quando a captura não permite análise, a resposta pode conter apenas o `snapshot`, com `captureState` e `captureMessage`. Confira esse estado antes de interpretar os resultados: uma resposta HTTP 200, sozinha, não indica que a auditoria foi executada.

## Referência visual e ícones

A Home preserva o visual do arquivo `Mockup de Analisador de Acessibilidade WCAG 2.2.png`. As páginas de Análises e Relatórios recebem adaptações para facilitar a leitura: texto maior, superfícies brancas, ações em roxo escuro e menos decoração. **Análises** reúne o histórico em tabela; **Relatórios** apresenta o diagnóstico selecionado. Em celulares, o menu passa para o topo e o histórico se adapta a cartões.

Os ícones usados na navegação e em ações pontuais são do [Regen Icons](https://github.com/kazdenc/regen-icons), incluídos localmente em `src/ui/icons`, sob a licença MIT preservada nessa pasta. Não há dependência de CDN para carregá-los.

## Acessibilidade da própria interface

A plataforma também adota WCAG 2.2 A/AA como objetivo: navegação por teclado, foco visível, rótulos, mensagens de status, contraste e adaptação a telas estreitas. Consulte as medidas implementadas, a verificação de navegador e as avaliações manuais pendentes em [Acessibilidade da plataforma](docs/accessibility.md).

Com CDP disponível na porta 9222, execute `npm run test:browser` para verificar os fluxos da interface em um ambiente isolado, incluindo a simulação de cota esgotada no navegador.

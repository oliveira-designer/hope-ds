# Hope — Direção de arte

> Versão 0.1 (rascunho, 15/12/2026). Autor: Renan Moura, com apoio do Claude.
> Este documento diz **como o Hope deve parecer e se mover**. Ele não define tokens nem regras de componente.

## 1. Para que serve este documento

Três documentos, três perguntas:

| Documento | Responde | Exemplo |
|---|---|---|
| Brandbook v4.1 (Figma) | O que a marca é | Tese: "design é infraestrutura de decisão" |
| `DESIGN.md` + `tokens.css` | Quais são as regras e os valores | `--duration-normal: 150ms` |
| **Este documento** | Qual é o clima e por quê, com exemplos | "Respiro generoso, cor com função, movimento curto" |

Quando dois documentos divergirem, a ordem é: GOVERNANCE, DESIGN.md, este documento. Aqui moram o julgamento e o gosto. Se uma ideia daqui virar regra (um token, uma variante), ela passa pelos três testes da GOVERNANCE e entra no DESIGN.md. Esse caminho é sempre MINOR.

**Como usar com IA.** Anexe este arquivo, o `DESIGN.md` e o CSS do componente ao pedir uma tela ou um componente. Ele evita o "genérico" que a IA produz sem direção.

## 2. Clima e princípios

O Hope é **sóbrio, claro e calmo**. Parece uma ferramenta de trabalho bem feita, não uma vitrine.

1. **Leve primeiro.** O Hope precisa rodar em qualquer computador e qualquer conexão. Isso é uma escolha de marca: um design system democrático. Todo efeito paga um custo de CPU, GPU ou bytes, e a pergunta é sempre "vale o custo para quem tem a máquina mais fraca?". Detalhes na seção 9.
   - *Por quê:* a acessibilidade vem antes da sofisticação. (Decisão do Renan, 15/12/2026.)
2. **Flat por padrão.** Sem gradiente, sem vidro decorativo, sem sombra em superfície, borda só quando for a única forma de mostrar um limite. *Por quê:* GOVERNANCE 12.8. *Referência:* Isidor e Mobbin chegam à sofisticação sem efeito nenhum.
3. **Cor com função.** Tinta e neutras falam e agem. Âncora estrutura, discreta. Solar aparece uma vez por peça. Funcionais (verde, vermelho, âmbar, roxo) só quando há status. *Por quê:* se tudo é destaque, nada é.
4. **Respiro é conteúdo.** Espaço em branco não é sobra, é hierarquia. *Referência:* Mobbin (títulos grandes, muita margem) e Siteinspire.
5. **Movimento explica, não enfeita.** Uma animação existe para mostrar causa e efeito. *Por quê:* DESIGN.md, Motion. *Referência:* Cofounder e jobnagringa.
6. **Calor sem enfeite.** Superfícies levemente quentes e cantos generosos fazem o sóbrio parecer humano. *Referência:* jobnagringa, Strider, Sydopia (fundos creme).

## 3. Composição e espaço

- **Escala de espaço** existente: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96, 128 (`--space-*`). Use sempre os tokens. Entre seções, `--space-16` a `--space-24`; dentro de um grupo, `--space-2` a `--space-4`.
- **Um foco por tela.** Uma ação primária (botão Tinta), uma ideia principal. Os demais elementos ficam em peso baixo.
- **Alinhamento forte à esquerda.** Títulos e blocos compartilham a mesma borda. *Referência:* BehaviorAI, Siteinspire.
- **Quebre títulos longos em linhas curtas** (2 a 4 linhas) em páginas de apresentação. *Referência:* Mobbin, jobnagringa. Em telas de produto, título de uma linha.
- **Densidade:** produto (Checkbox) usa espaço médio e listas compactas. Páginas de apresentação (portfólio, docs) usam espaço largo. Detalhes em DESIGN.md, Content Density.
- **Raio:** use a escala `--radius-xs` a `--radius-xl` e a pílula só em Tag, Badge e Switch. Um mesmo raio dentro de um grupo. Cantos assimétricos (balões de chat) não entram.

## 4. Tipografia em uso

- Família única: **Plus Jakarta Sans** (`--font-display` e `--font-body`). Auto-hospedada, sem requisição a terceiros, o que ajuda o peso e a privacidade.
- Contraste vem de **tamanho e peso**, não de uma segunda família. Serifa itálica (Sydopia) e fonte pontilhada (Ardor) ficam de fora.
- Título forte, corpo regular, rótulo pequeno em peso médio. Poucos pesos: cada peso extra é um arquivo a mais.
- Texto principal em `--color-text-1` (Tinta), apoio em `--color-text-2`, terciário em `--color-text-3`. Não crie cinzas novos.
- Tamanhos, linha e espaçamento seguem a seção Typography do `DESIGN.md`.

## 5. Cor em uso

| Papel | Cor | Uso | Nunca |
|---|---|---|---|
| Voz e ação | Tinta `#0D0D0F` e neutras | Texto, Button Primary, controles marcados | — |
| Estrutura | Âncora `#1C5FA8` | Link, anel de foco, item atual | Preenchimento grande, ilustração |
| Toque | Solar `#F5C842` | Um por peça (logo, uma ilustração, Warning) | Dois Solar na mesma tela sem ser status |
| Função | Verde, vermelho, âmbar, roxo | Status e feedback | Decoração |

**Fundo base (decidido em 15/12/2026).** Aplicações de produto usam `--color-bg-alt` (`#F7F7F9`) como fundo, com cards e campos em branco por cima, como no Checkbox. O portfólio segue em branco (`--color-bg`) por ser página de apresentação. Cinco das doze referências usam fundos off-white. Sem token novo.

**Tema escuro.** Mesma voz, outra base (Abismo). Sem brilho, sem glow. *Referência:* Berry Reader (Paper, Dusk, Ink) como exemplo de temas que parecem a mesma marca.

## 6. Ilustração

- Base: as 12 ilustrações do componente **Illustration** (Core Components, página └ Illustration): Empty, Success, Error, Offline, Checklist, Image review, Progress, Notification, Security, Profile, Calendar, Search.
- 96x96, grade de 4, área útil 80. Flat: sem gradiente, sombra ou contorno.
- Tinta no elemento principal, neutras para volume. Solar uma vez, só em Empty, Progress e Notification. Verde e vermelho só no emblema de status.
- Uma ilustração por estado vazio ou de sucesso. Nunca como papel de parede ou fundo.
- Para gerar novas (ImagineArt, estilo Nubank), peça "sólido, sem gradiente, sem vidro, Tinta e cinzas neutros, um toque amarelo". O azul e o dourado dos primeiros prompts estão aposentados.
- *Peso:* SVG inline com poucos caminhos. Sem PNG pesado, sem animação Lottie.

## 7. Superfícies, borda e sombra

Resumo da GOVERNANCE 12.8:

- Separação por **fundo**: `--color-bg`, `--color-bg-alt`, `--color-bg-tertiary` (Tinta a 10%).
- **Borda** só em foco, campos, controles desmarcados, erro, tabelas, divisores.
- **Sombra** só em quem flutua: Toast, Menu, Popover, painel do Multiselect.
- Card tem a variante Gray. Elevated não existe mais.
- Sombra de flutuante: suave e curta (`--shadow-md`). As sombras grandes e as sombras internas empilhadas de Cofounder e Berry Reader ficam de fora.

## 8. Movimento e micro-animações

Os valores já existem em `tokens.css` e no DESIGN.md (Motion). Esta seção diz **o que animar em cada estado**, com os tokens atuais. Nenhum token novo é necessário. As referências usam curvas e tempos muito próximos: Cofounder e jobnagringa `cubic-bezier(0.23,1,0.32,1)` em 120 a 200ms, Mobbin `ease-out` em 150ms.

**Receita padrão.** `transition: <propriedade> var(--duration-normal) var(--ease-out)`. Só `color`, `background-color`, `opacity` e `transform`.

| Estado | O que muda | Duração | Curva | Exemplo |
|---|---|---|---|---|
| Hover | cor ou fundo | `duration-normal` (150ms) | `ease-out` | Button Secondary escurece; Menu item ganha Tertiary |
| Pressionado | `transform: scale(0.98)` e fundo mais escuro | `duration-fast` (100ms) | `ease-out` | Button, Icon Button, Card interactive |
| Foco (teclado) | anel de foco aparece | **instantâneo** | — | Todos. Foco nunca espera animação |
| Selecionado | fundo e cor; ícone de marca com `opacity` | 150ms | `ease-out` | Checkbox, Radio, Switch (thumb com `transform`) |
| Abrir | `opacity` + `translateY` de até 4px | `duration-slow` (250ms) | `ease-out` | Menu, Popover, Tooltip, Toast, Modal |
| Fechar | `opacity` | `duration-fast` (100ms) | `ease-in` | Os mesmos |
| Escolher (Answer choice) | preenchimento, marcador e linha deslizando 4px à direita | 250ms | `ease-in-out` | Exceção deliberada: é a interação de resposta, a mais frequente do Checkbox |
| Expandir | linha do grid 0fr para 1fr, chevron gira | 250ms | `ease-out` | Accordion (exceção registrada no DESIGN.md) |
| Carregando | giro ou pulso lento | ciclo | `linear` / `ease-in-out` | Spinner, Skeleton |
| Desabilitado | sem movimento | — | — | — |

**Princípios**
- Saída mais rápida que entrada. Quanto mais íntima a interação, mais rápido o retorno.
- Movimento de até 4px, escala de até 0,98 a 1,02. Deslocamentos maiores só em transição de página.
- Exceções (16/12/2026), porque em peças de 20px 2% não se vê: a marca de Checkbox e Radio cresce de 0,6 a 1 com `opacity`, a caixa cede a 0,92 no pressionado (Switch a 0,96) e o Bottom sheet entra de baixo por inteiro.
- Superfícies grandes (Card interactive, Answer choice) usam `scale(0.99)` no pressionado, não 0,98: quanto maior a área, menos ela se move.
- **Sem mola e sem bounce.** O overshoot de Strider (`0.175, 0.885, 0.32, 1.2`) é o oposto do tom. `--ease-bounce` está obsoleto (15/12/2026) e sai na próxima MAJOR.
- **Toda animação respeita `prefers-reduced-motion`.** Em modo reduzido: sem `transform` nem deslocamento, só troca de cor e `opacity` curta. O bloco canônico já está em `tokens.css`.
- Cada estado tem **a mesma animação em todos os componentes**. Consistência vale mais que variedade.

**Já decidido (15/12/2026)**
1. Press com `scale(0.98)`: Button, Icon Button, Card interactive e Answer choice já fazem.
2. Accordion animado sobe ao Hope (CHANGELOG, "Não lançado").
3. Entrada em fade com `translateY` de até 4px para Menu, Popover e Toast: conferir no CSS antes de propor.

## 9. Leve e acessível (regra de orçamento)

Aplica-se a todo componente e a toda aplicação do Hope.

- Só anime `transform`, `opacity`, `color` e `background-color`. Eles não forçam reflow.
- **Nada de efeito em tela cheia:** sem `backdrop-filter` animado, sem blur de fundo pesado, sem vídeo ou Lottie decorativo, sem parallax, sem animação presa ao scroll. (Os fundos com blur do Ardor e o glow do Dropshot servem de anti-exemplo.)
- Sem JavaScript de animação por padrão. CSS puro resolve os estados da seção 8.
- `prefers-reduced-motion` e `prefers-reduced-transparency` sempre respeitados.
- Sem fonte extra, sem requisição a terceiros, sem imagem decorativa pesada. SVG inline para ilustração e ícone.
- Contraste mínimo WCAG AA (4,5:1 para texto, 3:1 para controles). O foco é sempre visível.
- Teste de aceitação: a tela abre e responde bem num notebook antigo, sem GPU e com a conexão lenta, e o app funciona com a animação desligada.

## 10. O que NÃO fazer

| Evite | Por quê | Aparece em |
|---|---|---|
| Glow, brilho colorido, sombra de cor | Peso visual e de GPU, ruído | Dropshot |
| Vidro e blur decorativo | Custo de GPU, contraste | Ardor, Cofounder |
| Gradiente em superfície ou ilustração | Contra o flat | Awwwards (posts de tendência), Ardor |
| Sombra interna empilhada em botão | Vira efeito, não estado | Cofounder |
| Bounce e overshoot | Contra o tom sóbrio | Strider |
| Parallax e animação de scroll | Acessibilidade e desempenho | Awwwards |
| Hover lento (300ms+) | Parece travado | Isidor |
| Segunda família tipográfica de efeito | Peso, ruído | Sydopia, Ardor |
| Cantos assimétricos ou tipos exóticos | Identidade confusa | BehaviorAI (balões) |

## 11. Referências

Colunas: o que aproveitar / o que não combina. Snapshots coletados em 15/12/2026 (texto e estilos computados, sem inspeção de animações de scroll).

| Fonte | Aproveitar | Não combina |
|---|---|---|
| [Cofounder](https://cofounder.co/) | Curva `0.23,1,0.32,1`, 160 a 200ms, cor em 60ms, press com escala | Sombras internas empilhadas, brilho |
| [jobnagringa](https://www.jobnagringa.com.br/) | Calor off-white `#F8F8F1`, texto marrom-escuro, mesma curva, pílulas | Sombra grande de card, Inter + Jakarta |
| [BehaviorAI](https://behaviorai.eu/) | Branco limpo, hierarquia, fade com translate, 200 a 250ms | Balões assimétricos, inset-ring |
| [Mobbin](https://mobbin.com/) | Títulos quebrados, respiro, raio 12 a 32px, sombra quase invisível, `ease-out` 150ms | Carrossel de screenshots, logos de clientes |
| [Siteinspire](https://www.siteinspire.com/) | Densidade editorial, bordas 2 a 4px, tempos 100 a 150ms | Vitrine de terceiros, sem componentes |
| [Awwwards](https://www.awwwards.com/) | Termômetro de tendência | Gradiente, parallax |
| [Sydopia](https://www.sydopia.com/) | Fundo creme `#FFFFF9`, sombra de 1px | Serifa itálica |
| [Strider](https://www.onstrider.com/) | Calor, raios 24 e 36px | Overshoot na curva |
| [Berry Reader](https://berryreader.com/) | Calma, temas Paper, Dusk e Ink | Sombra profunda 40/80px |
| [Dropshot](https://www.usedropshot.com/) | Modo escuro limpo, hover 150ms | Glow azul, fundo cinematográfico |
| [Isidor](https://www.isidor.ai/) | Zero sombra, mono só como rótulo | Hover de 300ms, frieza |
| [Ardor](https://ardor.cloud/) | Transição 150ms em `ease` | Blur pastel, fonte pontilhada |

## 12. Como ampliar

1. Abra a referência e anote: fundo, fonte, raios, sombras, transições (`getComputedStyle` ajuda), e uma frase de clima.
2. Acrescente uma linha na tabela da seção 11 com "aproveitar" e "não combina".
3. Se aparecer um padrão em duas ou mais referências, ele pode virar princípio (seção 2) ou linha da seção 8.
4. Se o padrão pedir token ou variante, abra proposta na GOVERNANCE. Este documento nunca altera o CSS sozinho.
5. Aumente a versão no topo e registre a data.

## Pendências

- [x] Entrada em fade com 4px aplicada a Menu, Popover, Tooltip, Toast, painel do Multiselect, Modal e Bottom sheet (16/12/2026).
- [x] Limpar Lua no DESIGN.md (16/12/2026).
- [x] Fundo `bg-alt` em aplicações de produto registrado no DESIGN.md (16/12/2026).

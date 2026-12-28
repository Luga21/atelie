# Contrato de importação — formato `atelie-course` v1

Referência do JSON que o Saipos Kitchen importa (**Painel → Importar → Arquivo JSON… / Colar JSON…**).
Destinado a agentes de IA e a quem gera cursos fora da ferramenta. Um exemplo completo e válido está em
[`exemplo.course.json`](exemplo.course.json).

## 1. Envelope

```json
{
  "format": "atelie-course",
  "formatVersion": 1,
  "course": { },
  "assets": {}
}
```

- `assets` deve ser sempre `{}`: mídias não são geradas pelo agente (ver §5).
- Não inclua `id`, `createdAt`, `updatedAt`, `theme`, `status`, `lms` nem `gamification`.
  A ferramenta preenche esses campos, e o tema visual é escolhido pelo autor.

## 2. Treinamento, módulos e aulas

```json
"course": {
  "title": "Título do treinamento",
  "description": "1 a 2 frases sobre o que o aluno vai aprender.",
  "cover": { "eyebrow": "Rótulo curto opcional", "buttonLabel": "Começar", "showOutline": true },
  "modules": [
    { "title": "Título do módulo", "lessons": [
      { "title": "Título da aula", "blocks": [ ] }
    ]}
  ]
}
```

Todo módulo precisa ter ao menos uma aula, e toda aula, ao menos um bloco.

## 3. Bloco

```json
{ "type": "multiple-choice", "content": { }, "settings": { } }
```

- `type` é obrigatório e deve ser um dos tipos da §4. Tipos desconhecidos aparecem como "não suportado".
- `content` traz o conteúdo. Campos omitidos recebem o padrão do bloco.
- `settings` é **opcional**: só inclua quando quiser algo diferente do padrão.
- Itens de lista (alternativas, cards, etapas…) **não precisam de `id`**, que é gerado na importação.
  **Exceção:** as cenas do `scenario` precisam de `id`, porque as escolhas apontam para elas.

### Texto rico (HTML)
Os campos marcados como **HTML** aceitam apenas: `<p> <br> <strong> <b> <em> <i> <u> <s> <a href> <ul> <ol> <li> <mark>`.
Todo o resto é removido. Se vier texto puro, cada parágrafo (separado por linha em branco) vira um `<p>`.
Os demais campos são **texto simples** (sem HTML).

## 4. Tipos de bloco

Legenda: **HTML** = texto rico; *texto* = texto simples. Em `settings`, o primeiro valor listado é o padrão.

### Conteúdo
| `type` | `content` | `settings` (opcional) |
|---|---|---|
| `heading` | `title` *texto*, `subtitle` *texto* | `size`: `"h2"`\|`"h1"`\|`"h3"`; `align`: `"left"`\|`"center"`; `showSubtitle`: `true`; `accentLine`: `true` |
| `text` | `html` **HTML** | `variant`: `"paragraph"`\|`"lead"` (destaque)\|`"callout"` (nota com barra lateral); `align` |
| `list` | `title` *texto*, `items`: `[{ "text" }]` | `style`: `"bullet"`\|`"number"`\|`"check"`; `columns`: `1`\|`2`; `showTitle`: `true` |
| `quote` | `text`, `author`, `role` (*textos*) | `style`: `"classic"`\|`"highlight"` |
| `divider` | `label` *texto* (opcional) | `style`: `"line"`\|`"dots"`\|`"space"` |
| `text-image` | `title` *texto*, `html` **HTML**, `media`: `null`, `alt` *texto* | `imageSide`: `"right"`\|`"left"`; `imageRatio`: `"1/2"`\|`"1/3"`; `showTitle`: `true` |
| `image` | `media`: `null`, `alt` *texto*, `caption` *texto* | `size`: `"l"`\|`"s"`\|`"m"`\|`"full"` |
| `video` | `source`: `null` ou `{ "kind": "url", "url": "https://youtube.com/…" }`, `caption` *texto* | `aspect`: `"16:9"`\|`"4:3"`\|`"1:1"`\|`"9:16"` |
| `audio` | `source`: `null`, `title`, `description`, `transcript` (*textos*) | `showTranscript`: `true` |

### Interatividade
| `type` | `content` | `settings` (opcional) |
|---|---|---|
| `accordion` | `items`: `[{ "title" *texto*, "html" **HTML** }]` | `allowMultiple`: `false`; `firstOpen`: `false` |
| `tabs` | `items`: `[{ "title" *texto*, "html" **HTML** }]` | `style`: `"underline"`\|`"pills"` |
| `flashcards` | `cards`: `[{ "front" *texto*, "back" *texto* }]` | `layout`: `"grid"`\|`"stack"`; `columns`: `3`\|`2` |
| `reveal-cards` | `cards`: `[{ "title" *texto*, "summary" *texto*, "html" **HTML** }]` | `columns`: `3`\|`2` |
| `process` | `introTitle` *texto*, `introHtml` **HTML**, `steps`: `[{ "title" *texto*, "html" **HTML** }]`, `summaryTitle` *texto*, `summaryHtml` **HTML** | `showIntro`: `true`; `showSummary`: `true`; `numbered`: `true` |
| `timeline` | `items`: `[{ "date" *texto*, "title" *texto*, "html" **HTML** }]` | `layout`: `"vertical"`\|`"alternate"` |

### Estrutura
| `type` | `content` | `settings` (opcional) |
|---|---|---|
| `columns` | `columns`: `[{ "title" *texto*, "html" **HTML** }]` (2 ou 3) | `count`: `2`\|`3` (deve bater com a quantidade); `card`: `true` |
| `table` | `caption` *texto*, `columns`: `[{ "label" }]`, `rows`: `[{ "cells": ["…", "…"] }]` (uma célula por coluna) | `headerRow`: `true`; `firstColumnHeader`: `false`; `striped`: `true` |

### Atividades (contam pontos)
Configurações comuns: `attempts`: `0` (ilimitadas)\|`1`\|`2`\|`3`; `showCorrectAnswer`: `true`; `points`: `1`.

| `type` | `content` | Regras |
|---|---|---|
| `multiple-choice` | `question` **HTML**, `options`: `[{ "text" *texto*, "correct" bool, "feedback" *texto* }]`, `feedbackCorrect` *texto*, `feedbackIncorrect` *texto* | 3 a 5 alternativas, **exatamente 1** `correct: true` |
| `multiple-select` | igual a `multiple-choice` | **2 ou mais** `correct: true` |
| `true-false` | igual a `multiple-choice` | **exatamente 2** alternativas, `"Verdadeiro"` e `"Falso"`, nessa ordem; 1 correta |
| `matching` | `prompt` **HTML**, `pairs`: `[{ "left" *texto*, "right" *texto* }]`, `feedbackCorrect`, `feedbackIncorrect` | 3 a 6 pares; escreva cada par **já correto** (a ferramenta embaralha) |
| `sorting` | `prompt` **HTML**, `items`: `[{ "text" }]`, `feedbackCorrect`, `feedbackIncorrect` | 3 a 6 itens, **na ordem correta** (a ferramenta embaralha) |
| `open-question` | `question` **HTML**, `placeholder` *texto*, `modelAnswer` **HTML** | Sem nota; `modelAnswer` descreve o que uma boa resposta contém |

`feedback` de cada alternativa: **explique por que** está certa ou errada, em 1 frase.

### Experiências
| `type` | `content` | Regras |
|---|---|---|
| `scenario` | `title` *texto*, `intro` *texto*, `startSceneId` *texto*, `scenes`: `[{ "id", "title" *texto*, "html" **HTML**, "outcome", "choices": [{ "text", "feedback", "target" }] }]` | Ver abaixo |
| `gate` | `label` *texto*, `lockedMessage` *texto* | Esconde o restante da aula até o aluno concluir as atividades acima e clicar no botão |
| `performance` | `title` *texto* | Use no fim do treinamento com `"settings": { "scope": "course" }` |

**Regras do `scenario`:**
- Cada cena tem um `id` curto e único (ex.: `"inicio"`, `"cliente-calmo"`), e `startSceneId` aponta para a cena inicial.
- `target` de cada escolha é o `id` de outra cena, ou `"__end__"` para encerrar.
- **Cenas finais** têm `"choices": []` e `outcome`: `"success"`, `"neutral"` ou `"failure"`.
- Deve haver ao menos 1 final `"success"`, e todas as cenas devem ser alcançáveis a partir do início.

## 5. Mídias
O agente **não gera nem transfere imagens, vídeos ou áudios**. Quando o documento tiver uma imagem importante:
- use um bloco `image` (ou `text-image`) com `"media": null`;
- em `alt`, descreva a imagem esperada (ex.: "Tela de fechamento de caixa com o botão Confirmar destacado").

O relatório de importação lista essas mídias como **pendentes**, para o autor adicionar no editor.
Vídeos do YouTube ou Vimeo citados no documento podem entrar como `{ "kind": "url", "url": "…" }`.

## 6. O que a importação corrige sozinha
- `id` ausentes em itens de lista.
- Texto puro em campos HTML (vira parágrafos).
- Listas de textos simples no lugar de objetos (`"items": ["A", "B"]`).
- Campos do bloco fora de `content` (`{ "type": "text", "html": "…" }`).
- Campos ausentes, que recebem o padrão.
- Desfecho inválido de cena (vira `"neutral"`) e destino inexistente (vira `"__end__"`).
- Cercas de código (```` ```json ````) e texto antes ou depois do JSON, ao colar.

E sinaliza para revisão, sem bloquear a importação:
- atividades sem resposta correta ou com respostas demais;
- listas vazias;
- cenários sem final positivo;
- mídias pendentes;
- tipos desconhecidos.

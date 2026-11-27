# Gerar cursos com IA (Toqan → Ateliê)

Fluxo: **documento (Word/PDF) → agente na Toqan → JSON → Importar no Ateliê → revisar no editor.**

## Arquivos desta pasta
| Arquivo | Para quê |
|---|---|
| [`PROMPT-AGENTE.md`](PROMPT-AGENTE.md) | Instruções para colar no agente |
| [`CONTRATO.md`](CONTRATO.md) | Formato do JSON e de cada um dos 28 blocos (anexar como conhecimento do agente) |
| [`exemplo.course.json`](exemplo.course.json) | Curso completo e válido, usado como modelo pelo agente e para testar a importação |

## 1. Criar o agente na Toqan (uma vez)
Os nomes dos menus podem variar na Toqan; o importante é o conteúdo de cada campo.

1. Crie um agente com o nome **Gerador de cursos Ateliê**.
2. Nas **instruções** (prompt de sistema), cole o bloco de texto do [`PROMPT-AGENTE.md`](PROMPT-AGENTE.md).
3. Como **conhecimento** ou anexos do agente, adicione `CONTRATO.md` e `exemplo.course.json`.
   - Se a Toqan não aceitar anexos no agente, cole o conteúdo do `CONTRATO.md` ao final das instruções.
4. Se houver opção de modelo, prefira um com **janela de saída grande**: o JSON de um curso médio tem de 15 a 40 mil caracteres.

## 2. Gerar um curso
1. Envie o documento ao agente, por exemplo: *"Gere o curso a partir deste documento."*
   - Pode orientar: *"público: atendentes novos"*, *"inclua um cenário sobre reclamação de delivery"*, *"no máximo 3 módulos"*.
2. Leia as **Notas para o autor** que o agente escreve antes do JSON.
3. Copie a resposta inteira. Não precisa recortar só o JSON: o Ateliê ignora o texto ao redor e as cercas de código.

## 3. Importar no Ateliê
1. No painel: **Importar → Colar JSON…**, cole e clique em **Importar**.
   - Se o agente devolver um arquivo `.json`, use **Importar → Arquivo JSON…**.
2. O **relatório de importação** mostra o que entrou (módulos, aulas e blocos por tipo) e os **pontos para revisar**, como atividade sem resposta correta, mídia pendente ou cenário sem final positivo.
3. Clique em **Abrir no editor**, revise o conteúdo, adicione as imagens pendentes e escolha o tema (por exemplo, **Saipos**).

> O curso importado é sempre um **treinamento novo**: importar não sobrescreve nada.

## Problemas comuns
| Sintoma | Causa provável | O que fazer |
|---|---|---|
| "JSON inválido: Unexpected end of JSON input" | A resposta foi cortada (curso grande demais) | Peça ao agente para dividir: um módulo por vez, cada um como um curso |
| "Não encontrei um objeto JSON no conteúdo" | O agente respondeu só com texto | Peça: *"Agora gere o JSON completo conforme o contrato"* |
| Muitos "pontos para revisar" | O documento tem pouco material para as atividades | Corrija no editor ou peça ao agente para refazer as atividades |
| Bloco aparece como "não suportado" | O agente inventou um tipo de bloco | Troque o bloco no editor e reforce o contrato no prompt |

## Limites conhecidos
- **Mídias:** as imagens do documento não são transferidas; o autor insere pelo editor (veja os itens "mídia pendente" no relatório).
- **Tamanho:** depende do limite de resposta do modelo usado na Toqan.
- **Revisão humana:** a IA pode errar no conteúdo. Revise sempre antes de publicar.

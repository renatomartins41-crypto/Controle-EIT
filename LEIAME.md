# Controle de Obra · Cluster 8 — versão 10.37

App web instalável (PWA) para controle de campo de:

Acompanhamento diário das atividades de elétrica e instrumentação, com as etapas das planilhas de controle da obra:

- **Lançamento de cabos**: lançamento conforme DE x PARA, amarração, terminação 1ª e 2ª ponta, identificação 1ª e 2ª ponta, cabo testado (nº do relatório e resultado).
- **Montagem de instrumentos**: calibração (nº do certificado), plaqueta de identificação, instalação no local, aterramento, conexão elétrica, instalação ao processo, anilhas estranguladas, teste da linha de processo/tubing (nº do relatório), teste de malha (nº do relatório).

Cada etapa: Feito / Pendente / N/A, data de execução e observação. O item fica **Concluído** quando todas as etapas estão feitas (ou N/A) e os testes aprovados; senão, **Pendente**.

- **Infraestrutura**: trechos de banco de dutos (S-xx-xx), eletrocalhas (EC-...) e eletrodutos (ELE-xx), criados automaticamente a partir da coluna ROTA da lista de cabos, mais os trechos expostos sem identificação, que você cadastra no campo (EXP-001, EXP-002…). Cada trecho tem as etapas Montado / Suportado / Aterrado e um lançamento de produção diária em metros ou unidades.

- **Equipamentos** (menu Mais): transformador da concessionária, placas fotovoltaicas (produção em unidades), postes de iluminação, biruta, compressores etc. O botão *Sugestões da lista de cabos* cadastra os equipamentos que aparecem como DE/PARA na lista (postes, biruta, compressor) e os itens comuns.
- **RDO por período** (aba RDO): escolha **Dia**, **Vários dias** (toque nos dias, que não precisam ser seguidos), **Período** (de/até) ou **Geral** (tudo até hoje). E-mail, texto, PDF e Excel saem do período escolhido, com a programação × executado somada nos dias e o avanço acumulado.
- **Lançar por mensagem do WhatsApp** (Início ou Mais): copie o avanço mandado no grupo e cole. Uma linha por item, com a TAG (pode ser sem traço ou só o final) e o que foi feito, ex.: `PIT-001 calibração ok cert 2345`, `CABO lançado 85 m`, `EXP-004 12 m`, `postes SPDA +1`. O app mostra o que entendeu, avisa as linhas que não reconheceu e só grava o que você confirmar. Mensagens copiadas com data e nome do WhatsApp usam a data da mensagem; "ontem" e "dia 10/12" também valem.
- **Tipos de equipamento**: além dos anteriores, poste da concessionária, medidor de energia, poste de SPDA, malha de aterramento, hastes de aterramento e caixa/poço de inspeção. Itens em conjunto (ex.: 8 postes) usam a quantidade prevista e a produção em unidades.
- **Fibra óptica**: cadastre o cabo com a disciplina *Fibra óptica*; o *Cabo testado* vale para a certificação/OTDR.
- **Testes e calibrações**: aprovados, em análise (executado sem resultado), reprovados e a executar, para calibração, teste de cabos, fibra, tubing, malha e equipamentos.
- **Pendências**: as automáticas (teste reprovado, resultado em análise, etapa pendente com observação) abrem e fecham sozinhas; as demais você cadastra. Filtros, gráficos e exportação em Excel/PDF.
- **Várias obras**: toque no nome da obra no topo para trocar ou criar outra. Cada obra tem os seus dados; no servidor, cada obra fica numa aba própria (registros = Cluster 8, registros_<obra> = demais) e a aba *Obras* lista as obras.

- **Programação × executado** (menu Mais → Programação): importe o Excel da programação semanal da contratada (segunda a sexta) e, quando houver, a programação extra de sábado e domingo. O app lê as atividades com quantidade programada por dia, só de elétrica e instrumentação (as demais disciplinas ficam de fora), busca o realizado nos controles (ex.: metros de eletroduto na Infraestrutura, postes com base liberada, tubings testados, OTDR) ou deixa você digitar o realizado do dia. Mostra a aderência do dia (atividades atendidas e % das quantidades), o quadro da semana e o que foi executado fora da programação (registrado nos controles ou lançado à mão). Tudo entra no e-mail do RDO e pode ser exportado em Excel.
- **Planilha da contratada com o realizado** (Programação → botão): o app devolve o próprio arquivo da programação, com o mesmo layout e as mesmas fórmulas, preenchendo a coluna *Real* de cada dia nas atividades de E&I e a seção *ATIVIDADES EXECUTADAS FORA DA PROGRAMAÇÃO*. Os totais e o % são recalculados quando o arquivo é aberto no Excel. Se a programação foi importada numa versão anterior, importe-a de novo antes.

## Conteúdo da pasta

| Arquivo | Para quê |
|---|---|
| `index.html`, `app.js` | O app |
| `sw.js`, `manifest.webmanifest`, `icon*.png`, `icon.svg` | Funcionamento off-line e instalação na tela inicial |
| `servidor/Code.gs` | Servidor de sincronização (Google Planilhas + Apps Script) |

## 1. Publicar o app (uma vez, grátis)

O app precisa estar num endereço **https** para funcionar off-line e ser instalado.

**Opção A — GitHub Pages**
1. Crie uma conta em github.com e um repositório novo (ex.: `controle-ei`).
2. *Add file → Upload files*: envie todos os arquivos desta pasta (a pasta `servidor` é opcional).
3. *Settings → Pages → Branch: main / root → Save*.
4. Em 1–2 minutos o endereço aparece: `https://SEU-USUARIO.github.io/controle-ei/`.

**Opção B — Netlify Drop**: entre em app.netlify.com/drop no notebook e arraste esta pasta.

## 2. Instalar no celular

1. Abra o endereço no Chrome (Android) ou Safari (iPhone) **com internet**.
2. Android: menu ⋮ → *Instalar app* / *Adicionar à tela inicial*. iPhone: Compartilhar → *Adicionar à Tela de Início*.
3. Pronto: a partir daí o app abre sem sinal. Na primeira abertura ele guarda também as bibliotecas de PDF e Excel.

## 3. Servidor da equipe e integrantes (Google Planilhas)

1. Crie uma planilha no Google Drive (ex.: *Controle E&I – Cluster 8 – Banco*).
2. *Extensões → Apps Script*. Apague o conteúdo, cole o arquivo `servidor/Code.gs` e salve.
3. *Implantar → Nova implantação → Tipo: App da Web*. Executar como: **Eu**. Quem pode acessar: **Qualquer pessoa**. Autorize.
4. Copie a **URL do app da Web** (termina em `/exec`).
5. **Seu primeiro acesso (você vira o administrador):** abra o app, toque em *Entrar na equipe* e informe a URL, um código de acesso que você escolher (mínimo 4 caracteres, guarde bem) e o seu nome. Como a lista de integrantes está vazia, esse primeiro acesso vira o **Administrador**.
6. **Incluir a equipe:** em *Ajustes → Integrantes*, digite o nome, escolha o perfil e toque em *Incluir integrante*. O app gera um código para a pessoa. Toque em *Enviar convite* para mandar pelo WhatsApp um link que já leva o servidor e o código. No iPhone, a pessoa instala o app primeiro e digita o servidor e o código, que também vão no convite.

**Perfis**

| Perfil | Pode |
|---|---|
| Administrador | Tudo: importar listas, cadastrar, dar avanço, excluir itens e gerenciar integrantes |
| Técnico | Cadastrar itens novos e dar avanço nas etapas. Não exclui nem importa |
| Consulta | Ver o avanço e tirar relatórios |

- **Bloquear alguém:** *Ajustes → Integrantes → Bloquear*. A pessoa perde o acesso na próxima vez que o app dela sincronizar. Os outros continuam normalmente.
- **Mudar o perfil:** escolha na lista. A mudança vale na próxima sincronização da pessoa.
- A lista também fica na aba **Integrantes** da planilha. Você pode editar por lá (Perfil, Ativo = Sim/Não), mas não apague a coluna de códigos.
- O nome gravado em cada avanço vem do código de acesso, não do que a pessoa digita.
- As regras valem também no servidor: um Técnico não consegue excluir nem com o app adulterado, e quem é Consulta não envia alterações.

Como funciona a sincronização: cada registro fica no aparelho e entra na fila. Com sinal, o app envia a fila e baixa o que os colegas lançaram. Se duas pessoas mexerem no mesmo cabo, cada etapa fica com o registro mais recente. A aba `registros` é o banco de dados: não edite à mão.

Ao alterar o `Code.gs`, use *Implantar → Gerenciar implantações → Editar → Nova versão* para manter a mesma URL.

**Ao atualizar para a versão 7:** substitua o `Code.gs` e publique uma nova versão da implantação (Gerenciar implantações → Editar → Nova versão), para o servidor aceitar várias obras.

**Quem usava a versão 2:** substitua o `Code.gs` pelo novo e publique uma nova versão da implantação. A chave da equipe deixa de existir: cada pessoa passa a ter o próprio código.

## 4. Uso diário

- **Início**: as duas atividades com total, concluídos e pendentes, e a busca por TAG. Se a TAG não existir, o app oferece o cadastro.
- **Importar** (só o administrador): escolha o arquivo Excel da lista como veio do projeto (LCA de cabos, LIN de instrumentos). O app reconhece o cabeçalho de várias linhas e as células mescladas, lê todas as abas que têm lista, sugere a disciplina pelo nome do arquivo e, nos instrumentos, marca N/A nas etapas quando a lista indica típico elétrico, típico de processo ou diagrama de malha N/A. Confira a prévia antes de importar.
- **Lista do painel WHCP (fornecedor)**: os itens já vêm montados de fábrica. Ao importar essa lista (o app reconhece pelo nome do arquivo), entram só os transmissores e as solenoides, acompanhados na calibração (só o transmissor), no aterramento, na conexão elétrica e no teste de malha, e as PCVs, os manômetros, os pressostatos e as PSVs, só na calibração. As XVs e o visor de nível entram para instalação ao processo, anilhas e teste do tubing. O próprio painel entra como item **08-0000-UH-001** (painel WHCP), para acompanhar a montagem dele e dos tubings que o interligam ao processo. As demais etapas ficam N/A ("montado de fábrica") e as válvulas manuais ficam de fora.
- **TAG dupla na lista de instrumentos** (ex.: 08-0000-TIT/TE-001): vira dois itens, o transmissor (08-0000-TIT-001) e o elemento (08-0000-TE-001, "integrado ao TIT"). Se já existia o item combinado, as etapas lançadas são copiadas para os dois e o combinado sai da lista.
- **Cabos do mesmo circuito**: cada linha da lista é um cabo. Trechos para PARA diferentes ou cabos singelos por cor (ex.: VERMELHO, PRETO, VERDE) ficam como itens separados com a mesma TAG.
- **Importar (detalhes)**: escolha *Lista de cabos* ou *Lista de instrumentos* e o arquivo (Excel, CSV ou PDF com texto). O app acha a linha do cabeçalho e as colunas sozinho; confira na prévia e corrija o que precisar. Importar de novo uma revisão da lista **atualiza os dados de referência sem apagar o que já foi lançado em campo**.
- **Modelos Excel**: na tela Importar há modelos com as colunas que o app reconhece de imediato.
- **Dar avanço**: abra a TAG e toque em *Feito* na etapa. A data de hoje entra sozinha (dá para mudar). Tudo é salvo na hora.
- **Planilhas de controle**: em RDO, os botões *Controle de cabos* e *Controle de instrumentos* geram o Excel no formato das suas planilhas (título verde, colunas iguais, OK / N/A / Aprovado / Reprovado por etapa, status e observações), mais uma aba com as datas de execução. A coluna *Lançamento* foi acrescentada ao controle de cabos.
- **Concluir em lote**: em Infraestrutura, *Concluir trechos em lote* marca todos os trechos pendentes de um tipo (ex.: banco de dutos) como concluídos. Com a opção *Já estava pronto*, eles não entram no avanço do dia.
- **Rota do cabo**: a ficha do cabo mostra a situação de cada trecho da rota e avisa se a rota está liberada para lançamento. Na lista de cabos, o filtro *A lançar com rota liberada* mostra o que já pode ser lançado.
- **Metros**: o controle de cabos mostra os metros lançados (previsto da lista × lançado) e os do dia. Ao marcar *Lançamento* como feito, o comprimento da lista entra sozinho (dá para corrigir).
- **Logo**: o logo da Eneva já vem como padrão (arquivo `logo-rdo.png`). Em Ajustes, o administrador pode trocar por outro arquivo. O logo vai para o cabeçalho do e-mail, do PDF e das planilhas de controle.
- **E-mail do RDO**: em RDO, *Copiar para e-mail* copia o relatório do dia com tabelas, cores e barras (resumo, avanço por etapa, itens executados, pontos de atenção e ritmo dos últimos 7 dias). Cole no corpo do e-mail; o assunto sugerido também tem botão de copiar.
- **RDO**: escolha o dia e gere o PDF ou Excel (avanço do dia, acumulado e TAGs que avançaram), ou copie o texto pronto para colar no RDO. O avanço do dia conta pela data de execução informada em cada etapa.
- **Cópia de segurança**: em Ajustes, exporte um `.json` de vez em quando.

## 5. Ajustar campos

Os campos ficam no início do `app.js`, no bloco `MODS`: `ref` (colunas da lista da obra; `sin` = nomes de coluna aceitos na importação) e `etapas` (o que se preenche em campo). Depois de alterar, aumente `VERSAO` no `sw.js` para os aparelhos receberem a atualização.

## Limites desta versão

- PDF escaneado (imagem) não é lido; precisa de OCR antes. Listas em Excel dão o melhor resultado.
- As etapas e colunas são provisórias: serão ajustadas pelas planilhas de controle da obra.
- O Excel gerado é uma planilha nova a cada vez (ainda não preenche um modelo seu já formatado).
- Dados da versão 1 não são aproveitados (a estrutura das etapas mudou).

## Novidades da versão 10.37

- **RDO: itens feitos e observações separados.** Cada item feito de uma atividade sem meta aparece com marcador (•) e a observação desse item logo abaixo, com a seta (↳). A observação do dia da atividade com meta continua com a seta direto sob a atividade. E-mail, PDF e texto, enxuto e detalhado, todos os períodos.

## Novidades da versão 10.36

- **Atividade sem meta (oportunidade ou principal sem meta):** no dia, escolha a situação (Não executado / Em andamento / Concluído) e use "O que foi feito no dia" para lançar vários itens (ex.: cada banco de dutos montado), cada um com quantidade opcional, avanço (Concluído / Em andamento) e observação. "Salvar e adicionar outro" agiliza. O nome sugere os bancos de dutos do cadastro, mas aceita qualquer texto.
- **Atividade principal com meta:** novo campo "Observação do dia".
- No RDO (e-mail, PDF e texto; enxuto e detalhado; todos os períodos) os itens e a observação saem abaixo da atividade, com seta. A atividade sem meta com avanço "Em andamento" aparece na tabela.

## Novidades da versão 10.35

- **RDO detalhado: não programadas em tabela própria, em todas as disciplinas.** Civil, Mecânica (e E&I, que já era assim) mostram "Programação × executado" só com o que veio da programação e, logo abaixo, "Atividades não programadas (disciplina)" com Atividade, Qtd e Avanço, sem etiqueta. Fora da aderência e dos percentuais. Vale para e-mail, PDF e texto, em dia, vários dias, período, semana e geral. Sem não programadas, o título não aparece.

## Novidades da versão 10.34

- **Atividade não programada sem etiqueta.** O formulário "+ Registrar atividade não programada" agora tem Dia, Disciplina, Atividade, Quantidade/Unidade, Avanço (Concluída / Em andamento) e Observação. Sempre cria uma atividade não programada (não lança mais dentro de uma atividade programada de mesmo nome).
- **"Adicionar e lançar outra"** salva e deixa o formulário aberto, mantendo o dia, para a próxima.
- No RDO (e-mail, PDF, texto, Excel; enxuto e detalhado) as não programadas aparecem só com o avanço, sem "atividade principal" nem outra marca. A programação recebida por e-mail segue como antes (principal / se houver oportunidade).
- Programação lançada à mão não pergunta mais a prioridade.
- Atividades já lançadas antes como "principal" continuam como estão.

## Novidades da versão 10.33

- **Escaneador com detecção automática**: a câmera contorna a folha em amarelo e, com ela parada por cerca de 1 s, tira a foto sozinha ("Auto ✓/✕" liga e desliga; o botão manual continua). Depois vem "Ajustar cantos" (4 pontos arrastáveis) e "Recortar e endireitar" (corrige a perspectiva) ou "Usar sem recortar". Com fundo claro parecido com o papel a detecção falha: use o botão e ajuste os cantos.

## Novidades da versão 10.32

- **Escaneador próprio** no botão "Escanear documento" do cadastro de relatório: abre a câmera, uma página por vez, com filtros Original / Documento (fundo branco, texto escuro) / Cinza, "+ Outra página" e "Concluir". As páginas viram um único PDF e o app lê o nº, o tipo e a data (só sugere; confira). Precisa de permissão da câmera. Não recorta nem endireita a folha.

## Novidades da versão 10.31

- **Data do laudo**: ao marcar Aprovado ou Reprovado aparece "Data do laudo" (vem com a data de hoje; mude se avaliou em outro dia). A data do cabeçalho do formulário passou a ser a "Data de emissão". A data do laudo é usada no RDO, na etapa do TAG e nos Excel; a lista mostra "emissão · laudo".
- **RDO (e-mail, PDF, texto e Excel; enxuto e detalhado)**: a coluna Laudo mostra "em dd/mm/aaaa". A tabela "Status dos relatórios analisados" no e-mail agora tem a mesma faixa azul no cabeçalho do PDF.
- **Escanear documento**: novo botão ao lado de "Tirar foto" (Escolher arquivos → ⋯ → Escanear documentos).
- **Leitura automática** de foto ou PDF: sugere nº, tipo, data de emissão e fornecedor (se houver "Fornecedor:"). Só sugere: confira antes de salvar. Não lê laudo, TAGs nem NF. Na primeira vez precisa de internet para baixar a biblioteca de leitura.

## Novidades da versão 10.30

- **Controle de Relatórios** (novo nome do módulo): sai do menu "Mais" e ganha um cartão na tela **Itens**, com cadastrados, aprovados, reprovados, quantos estão no RDO e a barra de situação.
- **Botão "+ Lançar"**: abre uma janela com Avanço de um item, Mensagem do WhatsApp, **Relatório** (já abre o cadastro) e Ponto de atenção. Perfil de consulta continua indo direto à tela de lançar.

## Novidades da versão 10.29

- **Relatórios** (Mais → Relatórios; no notebook, na barra lateral): cadastro de RIR, inspeções de montagem, testes de cabos, calibração, tubing, aterramento/SPDA, topografia e outros. Foto/escaneamento pela câmera ou PDF anexado; nº, tipo, data, laudo (Aprovado, Reprovado com RNC, ou A informar), descrição, TAGs (vários por relatório), fornecedor, NF, quem emitiu e revisão. Em PDF com texto o app sugere nº e data; em foto o usuário digita.
- **Duplicidade**: nº já cadastrado com outro TAG (adicionar o TAG ao mesmo relatório, cadastrar mesmo assim ou cancelar); reprovado reemitido com o mesmo nº (atualiza o existente); TAG que já tem outro relatório (avisa; mais forte se já houver aprovado do mesmo tipo).
- **Etapa do TAG**: relatório aprovado de teste de cabos, calibração ou tubing registra o nº e o resultado na etapa correspondente (opção na tela do relatório). A ficha do TAG lista os relatórios dele.
- **No RDO**: "Selecionar p/ RDO" na lista (ou o interruptor na tela do relatório) escolhe quais relatórios entram, e em que dia. Seção **Status dos relatórios analisados** em todos os RDO (dia, vários dias, período, semana e geral; enxuto e detalhado; e-mail, texto, PDF e Excel, que ganha a aba "Relatórios analisados"). Sem nenhum selecionado, a seção não aparece. Nos RDO de mais de um dia a tabela ganha a coluna Data.
- **Arquivos** ficam só no aparelho (como as fotos do RDO) e não entram na limpeza de fotos antigas. Botões **Excel do controle** e **ZIP com os arquivos** (cópia de segurança). Os dados do relatório sincronizam; os arquivos não.

## Novidades da versão 10.28

- **Registro fotográfico**: 6 fotos por página (2 colunas × 3 linhas), faixa azul no topo com o título e faixa azul no rodapé com o número da página (à direita). No PDF completo do RDO o registro continua no fim, com a numeração seguindo o PDF todo.
- **Só o registro fotográfico**: na tela do RDO (dia, vários dias, período e semana) há os botões "Compartilhar registro fotográfico" e "Baixar", que geram um PDF só com as fotos, para anexar ao e-mail quando o RDO for colado no corpo.
- **Bancos de dutos com nome por disciplina**: BD de Inst, BD de Elet/Ilum, BD de CFTV e BD de Fibra + S-xx-xx (ex.: BD de Inst S-01-01), com o documento de referência ao lado. O app converte sozinho o que já estava lançado (BD-IG-S-01-01 vira BD de Inst S-01-01), inclusive cópias de segurança antigas. A busca pelo código antigo continua achando o banco.

## Novidades da versão 10.27
- RDO: nas "Atividades não programadas", cada item mostra o seu desenho de referência ("· ref. ...") quando os itens do grupo têm documentos diferentes (antes só aparecia se todos fossem iguais). E-mail e PDF; texto simples já mostrava.

## Novidades da versão 10.26
- RDO: etapa por unidade (poste, placa etc.) só sai "concluída" quando o total chega ao previsto ou é marcada "Feito"; marcada "Parcial" fica "em andamento" (com a obs. do lançamento).
- RDO: lançamento por unidade sem etapa ("Produção +x un") só sai concluído ao atingir o previsto.

## Novidades da versão 10.25
- Painel: seletor de dia no cartão "Programado" (‹ data › e "Hoje"); o Real lançado vai para o dia escolhido.
- "Mover para outro dia": move a quantidade programada (atividades com quantidade por dia). O dia de origem fica "Reprogramada · para dd/mm" (fora da aderência) e o dia novo soma o programado.
- RDO: linha "Reprogramada" no dia/vários dias/período (enxuto e detalhado; e-mail, texto, PDF). Semana/geral absorvem a movimentação dentro do período.
- Correção: vários dias/período somavam o movido como programado.

## Novidades da versão 10.24
- App abre sempre na tela de Obras (sem faixa de menus); dentro da obra o topo mostra "‹ Obras" e o nome da obra. "Início" virou "Painel" (sem saudação/data).
- Painel: cartão "Programado hoje" com grupos recolhíveis, por disciplina, com campo Real.
- Programação: "Identificadas nesta semana", "Acompanhar todas", caixa para civil/mecânica em programações novas; lançar fora da programação com nome igual ao programado lança na atividade; Quadro e Excel da semana incluem civil/mecânica acompanhadas.
- Registro fora da programação mesmo sem programação, com data, sugestões de nomes e disciplinas Civil/Mecânica/Outra.
- RDO (todos os tipos, enxuto e detalhado; e-mail, texto e PDF): aviso "Nenhuma atividade de E&I programada…"; seções Civil/Mecânica com "Não prog."; RDO semanal enxuto traz civil/mecânica; corrigido erro no texto/PDF semanais.
- Limitação: Excel do RDO não traz Programado × executado.

## Novidades da versão 10.23

- Etapas com contador por unidade (postes, suportes, placas, hastes, poço): o campo "Postes do dia" e "Obs. do lançamento" fica sempre visível, inclusive com a etapa em "Feito" (só some em N/A).
- Nessas etapas, "Em andamento" passou a se chamar "Parcial" (botão e subtítulo), para não parecer que a atividade de um poste específico está inacabada. O RDO não mudou: cada lançamento sai "concluída".

## Novidades da versão 10.22

- **Menu:** Cabos, Instrum., Infra e Equip. saíram do menu lateral; entra **Itens**, que reúne todas as roscas (Cabos, Instrumentos, Infraestrutura, Equipamentos, Aterramento, SPDA, Iluminação, Fibra óptica, CFTV, Eletrocentro, Compressor, Biruta, Testes e calibrações). A tela Início não mostra mais as roscas.
- **Compressor e Biruta:** grupos próprios (rosca e RDO). Se não existirem, o app cria um de cada na primeira abertura (TAG da lista de cabos ou "COMPRESSOR"/"BIRUTA"); basta atualizar o TAG.
- **Instalação de suportes:** infraestrutura (antes "Suportado") passa a ter lançamento por dia em quantidade de suportes, com observação; instrumentos ganham a etapa "Instalação de suportes" (Feito, Em andamento ou N/A), antes de "Instalação ao processo". Sem previsto: RDO mostra "+X un (total acumulado: Y un)".
- **Contador por unidade em todos os itens com mais de 1 unidade:** Poste de SPDA, Poste da concessionária, Placas fotovoltaicas, Hastes e Poços (etapas contadas, com observação por lançamento). Totais antigos foram migrados para as etapas.
- **RDO:** nas etapas com contador, só aparecem as observações dos lançamentos do período (não repete a observação fixa da etapa); "Produção" corrigida (em metros fica "em andamento"); aviso ao lançar acima do previsto e destaque "acima do previsto"; o "+1 un" redundante some dos equipamentos de 1 unidade.

## Novidades da versão 10.21

- RDO (todos os tipos, e-mail, PDF e texto): cada etapa em uma linha, com "concluída" em verde ou "em andamento" em âmbar, e a observação logo abaixo.
- RDO enxuto: só o que foi feito no dia. RDO detalhado: todas as etapas, com as datas.
- Postes de SPDA: observação em cada lançamento (ex.: poste G); etapas lançadas em postes saem como "+1 un (total: 2 de 7 un) — concluída".
- Correção do total de Montagem de equipamentos: a malha de aterramento passa a ser mostrada em metros, separada das unidades.

## Novidades da versão 10.20

- Poste de SPDA: Escavação, Posicionamento e nivelamento e Concretagem passam a ter contador próprio ("x de 7 un"), com lançamento de postes por dia em cada etapa.
- No RDO (todos os tipos), cada etapa sai em linha própria, por exemplo "escavação +1 un (1 de 7 un)".
- Lançamentos antigos da tabela Produção do poste contam como Posicionamento.

## Novidades da versão 10.19
- Tabela Produção do item cabe na tela: botão × de apagar sempre visível; coluna "Por" passou para baixo da observação.

## Novidades da versão 10.18
- Poste de SPDA com 5 etapas: Escavação, Posicionamento e nivelamento, Concretagem, Aterramento e Teste. Avanços já lançados (ex.: 3 de 7 posicionados) e sugestões de N/A foram mantidos.

## Novidades da versão 10.17
- PDF do RDO (enxuto e detalhado; dia, vários dias, período, geral e semanal) refeito no mesmo padrão do e-mail: cabeçalho, cores, setas, pontos coloridos, quadros de ponto de atenção (inclusive o quadro vermelho de gerais), pendências, Curva S, Panorama e Testes.
- Pontos de atenção de atividade não programada aparecem sob a atividade; fundo do PDF branco.

## Novidades da versão 10.16

- **RDO de vários dias separado por dia** (opção "Separar as atividades por dia", ligada por padrão em Vários dias e Período): resumo do período, um bloco por dia com programado × executado e o que foi feito, e pendências, panorama e testes uma vez no fim.
- **Cabeçalho de vários dias:** "Status das atividades de dd/mm a dd/mm/aaaa", "nos dias …", "da semana …" ou "Status geral até …".
- **Etapas no RDO:** "Etapa concluída / Etapas concluídas" e "Etapa em andamento / Etapas em andamento"; observação logo abaixo da etapa (↳); etapa concluída em outro dia com "em dd/mm"; sem o destaque amarelo e sem "[no dia]" / "*".
- **Nome do item sem repetição:** a descrição não repete a TAG nem o nome da obra (RDO e ficha).
- **Pendência só quando existe:** na ficha, "+ Registrar pendência nesta etapa" fica dentro do detalhe da etapa; no RDO, a seção de pendências só aparece com pendência aberta.
- Anotações automáticas do app (ex.: "via mensagem") não aparecem como observação no RDO.

## Novidades da versão 10.15

- **Eletrocentro:** nova etapa "Alimentação elétrica do eletrocentro", a última das 5 (instalação no local, aterramento, SPDA, estrutura de acesso, alimentação elétrica).

## Novidades da versão 10.14

- **Cabeçalho do RDO:** "Status das atividades do dia dd/mm/aaaa (dia da semana)" logo abaixo do título e, quando o RDO é feito em outro dia, "Emitido em dd/mm/aaaa" (e-mail, texto e PDF, enxuto e detalhado).
- **Lançamento retroativo:** campo "Data dos lançamentos" no topo da ficha. Com data passada, Feito, Em andamento e metros entram com essa data e não aparecem no RDO de hoje. Vale até tocar em "Voltar para hoje" ou fechar o app.
- **Etapas em andamento em coluna** no avanço do dia, com a observação de cada etapa e "(desde dd/mm)"; etapas concluídas em outro dia mostram a data; observação de etapa concluída no dia aparece abaixo.
- **Panorama geral** com "acumulado até dd/mm"; no eletrocentro, cada etapa com a data (concluída em / em andamento desde / não iniciada).
- No texto do RDO, "[no dia]" no lugar de "[hoje]".

## Novidades da versão 10.13

- **Documentos de referência** (Mais → Documentos de referência): lista automática das plantas e listas citadas nos itens, com quantos itens usam cada uma, a revisão usada no levantamento e o registro de revisão nova recebida. Documento com revisão nova fica em destaque e gera aviso no Início até você tocar em "Levantamento conferido". Dá para cadastrar documentos que ainda não têm itens. Os PDFs não ficam no app.

## Novidades da versão 10.0

- **Tela inicial nova:** busca de TAG, atalhos (Lançar por mensagem, Gerar RDO), quadro **Hoje** (lançamentos, programadas atendidas, fora da programação, aderência do dia e da semana) e o **panorama** em cartões por atividade.
- **Barra de baixo com 5 botões:** Início, Itens, **Lançar** (botão central), RDO e Mais. No notebook, a lista lateral continua completa.
- **Grupos:** os equipamentos se dividem em **Equipamentos**, **Aterramento** (malha, hastes, poços de inspeção), **SPDA** (postes de SPDA, captores e descidas) e **Iluminação** (postes de iluminação). Novo tipo **Eletrocentro**, com as etapas posicionamento, fixação na base, aterramento e instalação do SPDA.
- **RDO enxuto** (padrão; desmarque para o completo): Atividades executadas comparadas com a programação semanal (Programadas Sxx · itens do cronograma, Programadas Sxx · não detalhadas no cronograma, Não programadas na Sxx; sem programação aparece "Avanço sem programação"), **Avanço por atividade** com Concluído / Pendente de cada TAG (feito no dia destacado em amarelo; no instrumento, a situação do cabo), **panorama** em gráficos de rosca e pendências. O cabeçalho traz cliente, contratada e a semana.
- **Montagem programada por TAG:** se a programação citar a TAG (ex.: "Montagem do 08-0000-PIT-001"), o app liga a atividade ao item. Conta como atendida quando todas as etapas estiverem feitas (no instrumento, exceto o teste de malha); antes disso aparece "Parcial · X de 9 etapas".
- **RDO da semana** (aba RDO → Semana): Parte 1 com as atividades do dia escolhido, Parte 2 com o avanço da semana (aderência por dia, programado × real da semana, avanço por atividade) e Parte 3 com o panorama geral.
- **Curva S** (programado × executado das programações semanais): só a semana do relatório, semanas escolhidas ou todas. Cada atividade programada num dia vale 1 ponto; o executado vale a fração atendida. Sábado e domingo entram quando a programação de fim de semana for importada.
- **Minhas obras:** com duas obras ou mais, o app abre na lista de obras com a situação de cada uma (não iniciado, em andamento, concluído). **Mais → Dados da obra:** cliente e contratada.
- O PDF do RDO enxuto segue o formato do e-mail. O Excel continua com o detalhe completo de cada item.

## Novidades da versão 10.1: Pontos de atenção

- **Lançar → Ponto de atenção** (ou Mais → Pontos de atenção): título, descrição, prioridade (Alta, Média, Informativo), TAGs relacionadas (opcional), data e a opção **Manter nos próximos RDOs até ser resolvido** (desmarcada: aparece só no RDO do dia).
- **Histórico de cada ponto:** ↻ **Adicionar tratativa** (pode haver várias) e ✅ **Marcar como resolvido**, informando o que resolveu. Dá para reabrir.
- **No RDO:** ligado a uma TAG que aparece nas atividades do RDO, o ponto entra junto dela (completo na primeira vez, depois só a referência). Os demais vão para o quadro **Pontos de atenção gerais**, depois do avanço e antes dos gráficos. Se a TAG sair da programação e não tiver avanço, o ponto em aberto volta para o quadro geral. O ponto resolvido aparece no RDO do dia da resolução (e no RDO da semana) e depois sai.
- O aviso também aparece na ficha do item e na tela inicial (quantidade em aberto).

## Novidades da versão 10.2: N/A fora da conta do avanço

- **Avanço sem N/A:** a etapa marcada N/A não conta mais como feita. Um item com 7 etapas e 1 N/A tem 6 aplicáveis; com 3 feitas, mostra 3 de 6. Sem nenhuma etapa feita, o item aparece como Não iniciado.
- **N/A automáticos:** em Ajustes → Etapas N/A automáticas, o administrador desmarca, de uma vez, os N/A que o app marcou sozinho (pela lista ou pelo tipo do item). Os N/A marcados à mão não mudam.
- **Dica de N/A:** a etapa fica pendente e mostra "💡 Sugestão de N/A". Quem confirmar na obra toca em N/A.
- **Importações:** não marcam mais N/A sozinhas; só guardam a dica.

## Novidades da versão 10.3

- **Novo visual:** tema azul, ícone da planta de processo, nome **Controle de Obra** e tela de abertura. A planta aparece como marca d'água no app e no PDF do RDO. Para o iPhone mostrar o ícone e o nome novos, remova o app da tela de início e adicione de novo pelo Safari (os dados não se perdem).
- **Excel do RDO formatado:** abas Resumo, Avanço, Pontos de atenção e uma por atividade, com uma coluna por etapa (✓ data em verde, ✗ reprovado, Aguarda, N/A), filtros, cabeçalho fixo e impressão em A4.
- **PDF do RDO:** fundo azul-claro com marca d'água e seção **Registro fotográfico** no final.
- **Registro fotográfico:** fotos no ponto de atenção e fotos gerais do dia na tela do RDO (câmera ou galeria). Ficam só no aparelho; em Ajustes dá para apagar as com mais de 60 dias.
- **Malha de aterramento:** abertura de vala, cabo de cobre nu, reaterro e compactação, teste da malha (com resistência em Ω). O teste mostra o que falta e fica bloqueado enquanto houver ponto de atenção aberto ligado à malha, às hastes ou aos poços.
- **Hastes:** cravação e conexão à malha com conector.
- **Postes da concessionária:** perfuração, posicionamento e nivelamento, concretagem, isoladores, transformador, chave seccionadora, cabo de média e aterramento.
- **Compressor, placas fotovoltaicas, biruta, câmera do CFTV e fibras F01/F02:** etapas próprias; as etapas de cabos mostram a situação dos cabos da lista; fibras com metros lançados por dia. Cadastre pelo botão **Sugestões de equipamentos**.

## Novidades da versão 10.4

- **Etapas com quatro situações** em todas as atividades: Não iniciada · Em andamento · Feito · N/A. Concluir uma etapa não altera as seguintes.
- **Metros do dia por etapa** no lançamento de cabos, no banco de dutos (todas as etapas) e na malha de aterramento (vala, cabo e reaterro). O app soma os lançamentos: o primeiro deixa a etapa Em andamento; ao atingir o previsto, ela vira Feito sozinha. Cada lançamento pode ser apagado no ✕.
- **Bancos de dutos** com prefixo por documento (BD-EA, BD-IG, BD-CFTV) e as etapas abertura de vala, montagem de eletrodutos, montagem de forma, concretagem, fita de sinalização e reaterro. Os metros de eletrodutos montados entram no Início e no RDO.
- **Malha de aterramento**: abertura de vala, lançamento do cabo de aterramento, reaterro e compactação, e teste.
- **RDO** com a linha "Em andamento" separada de Concluído e Pendente (e-mail, texto, PDF e Excel); o resumo do dia mostra só os metros feitos no dia.
- Os dados dos bancos de dutos e da malha entram pelo arquivo `Atualizacao_Cluster8_bancos_e_malha.json` (Ajustes → Restaurar cópia), não pelo código.

## Novidades da versão 10.5

- **Caixas de passagem** com as etapas Instalação · Dimensões (campo para as medidas conferidas) · Reaterro · Aterramento · Acabamento · Tampa · Identificação. O Aterramento não recebe N/A automático: marque N/A nas caixas que não têm.
- **Bancos de dutos de fibra** com o prefixo BD-FO, como os demais.
- Infraestrutura passa a contar "itens" (trechos e caixas); no RDO, as caixas aparecem como "caixa/caixas".
- Os dados das 11 caixas e dos 4 bancos de fibra entram pelo arquivo `Atualizacao_Cluster8_caixas_e_fibra.json` (Ajustes → Restaurar cópia). Coordenadas e cotas ficam na observação da etapa Instalação.
- Alterações de campo ainda sem revisão do projeto: registre como ponto de atenção ligado à TAG e resolva quando a revisão sair.

## Novidades da versão 10.6

- **Programação semanal com fórmulas:** o app reconhece a planilha da contratada mesmo quando as datas dos dias, a linha Prev/Real e a numeração dos itens são fórmulas salvas sem o resultado calculado (caso da S51). As datas saem do texto do período ("14/12 a 18/12").
- Se ainda assim a tabela não for encontrada, a mensagem orienta: abrir no Excel, salvar e importar de novo.

## Novidades da versão 10.7

- **Motivo das atividades programadas não atendidas ou parciais**, em Programação × executado: botão "Informar motivo do dia" (aplica a todas de uma vez) ou "+ Informar motivo" em cada atividade, com atalhos dos motivos já usados.
- No RDO (e-mail, texto e PDF), o motivo aparece logo abaixo da aderência quando é o mesmo para todas; quando são diferentes, aparece na linha de cada atividade. No RDO da semana ou do período, os motivos dos dias se juntam por atividade.

## Novidades da versão 10.8

- **Data de início na etapa Em andamento:** ao marcar Em andamento, a etapa abre o campo "Data de início" (vem com hoje e pode ser trocada). O topo da etapa mostra "Em andamento · desde dd/mm/aaaa". Nas etapas com metros do dia, a data de início é a do primeiro lançamento.
- No RDO, a etapa iniciada entra no dia da data de início, destacada como "(iniciada)". Assim, todo avanço tem data e pode ser lançado depois com o dia certo.

## Novidades da versão 10.11

- **Nova programação** com três opções: importar o Excel, colar o texto do e-mail da contratada ou lançar à mão.
- **Colar texto do e-mail:** o app separa as atividades pelos "•", identifica principal e "se houver oportunidade", a meta (ex.: "meta de 400 metros"), a disciplina e o período. Na conferência você ajusta disciplina, prioridade, meta, vínculo com os controles do app e liga a chave "acompanhar no RDO". Avisa quando "aterramento" significa aterro (reaterro). Colar de novo o mesmo e-mail atualiza a programação.
- **Lista de programações recebidas** (Excel, e-mail, manual), com semanas pendentes (com anotação) e opção de excluir uma programação inteira.
- **Outras disciplinas (Civil, Mecânica):** podem ser acompanhadas no RDO, com realizado lançado à mão ou "Executado no dia". O Excel passa a trazer também essas atividades, desligadas por padrão.
- **RDO:** seções "Atividades – E&I", "E&I executado fora da programação" e "Atividades – Civil"; programação base no cabeçalho; avanço da programação por disciplina (dia e acumulado); atividade com meta mostra o realizado no dia, % da meta e acumulado; oportunidades sem avanço numa linha só. O efetivo informado pela contratada não entra no RDO.

## Novidades da versão 10.10

- **Pendência marcada à parte:** cada etapa não concluída tem "⚠ Marcar pendência" (texto e data). Só as pendências marcadas e os testes reprovados vão para a lista de pendências e o RDO. Observações comuns não viram mais pendência. Marcar a etapa como Feito ou N/A encerra a pendência.
- **RDO enxuto reorganizado:** abre com "Programado × executado" em três blocos sempre presentes (Programadas, Programadas não detalhadas, Não programadas), com "sem avanço" quando nada andou. O avanço de cada item aparece logo abaixo da atividade programada correspondente; o que não tem atividade vai para "Não programadas". Atividades mostram só o nome dado pela contratada. Depois vêm "Pendências em aberto" e, no fim, o panorama geral.
- **Aviso de programação não importada** sempre que faltar a programação da semana.
- **RDO detalhado:** os percentuais saíram do topo e foram para "Panorama geral da obra", depois dos avanços do dia.
- **Curva S opcional no RDO do dia** (só a semana do dia ou desde a 1ª semana), até a data do relatório.
- **Atendida acima do programado:** mostra "+N além do programado"; na aderência conta 100%.
- **Reconhecimento automático na importação:** abertura de vala, forma, concretagem/envelopamento, reaterro de banco de dutos, caixas de passagem e "Montagem de instrumentos". Ao reimportar, atividades "lançado à mão" recebem a ligação; as trocadas à mão continuam como estão. Atividades em metros ligadas a uma etapa contam os metros lançados no dia.
- **Montagem de instrumentos = instalação no local** (Feito ou Em andamento no dia), com as demais etapas listadas como "Pendente (a definir com a contratada)" no RDO, sem entrar na lista de pendências.
- **Banco de dutos por disciplina:** se a semana tem a mesma atividade mais de uma vez com disciplinas diferentes, elétrica conta BD-EA e instrumentação conta BD-IG (+ BD-FO, se não houver atividade da fibra). Se aparece uma vez só, conta todos os bancos.

## Novidades da versão 10.9

- **Banco de dutos com 8 etapas:** abertura de vala, montagem de eletrodutos, montagem de forma, concretagem, fita de sinalização, reaterro, **aterramento dos eletrodutos** (pode ser N/A) e **limpeza e teste com gabarito** (nº do relatório, resultado e dutos testados).
- **Cabos:** nova etapa **Cabo ligado**, depois do teste (também na planilha de controle e no Lançar por mensagem: "TAG ligado dia dd/mm").
- **Iluminação:** postes de projetores (base, montagem do poste, instalação dos projetores, aterramento, cabos ligados, identificação, teste/acendimento) e o tipo **Luminárias** (infraestrutura, luminárias instaladas, cabo lançado, cabo ligado, teste/acendimento).
- **Itens separados:** Equipamentos mostra só equipamentos; Iluminação, Aterramento, SPDA, **Fibra óptica** e **CFTV** têm tela própria. Fibra e CFTV mostram, para consulta, os bancos de dutos e caixas deles.
- **Medidor de energia da concessionária:** caixa/padrão de medição, aterramento, cabos ligados, vistoria e energização.
- **RDO com projeto de referência** (nomenclatura completa e sem revisão): abaixo do título da atividade quando todos os itens têm o mesmo documento; em cada item quando são diferentes.
- Ajustes: sugestões da lista de cabos não sugerem mais postes de iluminação; quadro "Produção" só onde faz sentido; o nome do grupo aparece corretamente nas listas e na busca.
- Dados (importar em Ajustes → Restaurar cópia, nesta ordem): `Atualizacao_Cluster8_10-12-2026.json`, `Atualizacao_Cluster8_bancos_e_malha.json`, `Atualizacao_Cluster8_caixas_e_fibra.json` e `Atualizacao_Cluster8_iluminacao_medidor_e_documentos.json`.

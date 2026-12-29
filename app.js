'use strict';
{
/* ================= CONFIGURAÇÃO DAS ATIVIDADES =================
   "ref"    = dados de cadastro (vêm da lista de cabos / lista de instrumentos). sin = nomes de coluna aceitos na importação.
   "etapas" = checklist de campo. Cada etapa tem: Feito / Pendente / N/A, data, observação e, se precisar, campos extras (x).
   teste: 1 → a etapa só conta como concluída com Resultado = Aprovado.
   Para mudar etapas ou campos, edite estas listas e aumente VERSAO no sw.js. */
const RES = { k: 'res', l: 'Resultado', t: 'sel', o: ['Aprovado', 'Reprovado'] };
const NA = v => /^(n\s*\/?\s*a|-+|na)$/i.test(String(v ?? '').trim());
const METROS_TIPO = ['Fibra óptica', 'Malha de aterramento'];
const SO_LISTA = ['Compressor', 'Placas fotovoltaicas', 'Biruta', 'Câmera CFTV', 'Fibra óptica', 'Luminárias', 'Medidor de energia'];
const MAL = ['Malha de aterramento'], HST = ['Hastes de aterramento'], PCO = ['Poste da concessionária'], MH = [...MAL, ...HST], MHP = [...MH, ...PCO];
/* Equipamentos com várias unidades: etapas contadas por unidade (lançamento por dia, "x de N") */
const POR_UN = { 'Poste de SPDA': ['esc', 'mont', 'conc', 'aterr'], 'Poste da concessionária': ['perf', 'mont', 'conc', 'isol', 'aterr'], 'Placas fotovoltaicas': ['mont', 'aterr', 'conex'], 'Hastes de aterramento': ['mont', 'conect'], 'Caixa / poço de inspeção': ['mont'] };
function porUn(r) { return r.mod === 'equip' && nn(r.ref.qtd) > 1 ? POR_UN[r.ref.tipo] || [] : []; }
const TIPOS_EQ = ['Transformador', 'Placas fotovoltaicas', 'Poste de iluminação', 'Luminárias', 'Poste da concessionária', 'Medidor de energia', 'Poste de SPDA', 'Malha de aterramento', 'Hastes de aterramento', 'Caixa / poço de inspeção', 'Captores e descidas (SPDA)', 'Eletrocentro', 'Biruta', 'Compressor', 'Câmera CFTV', 'Fibra óptica', 'Painel / eletrocentro', 'Outro'];
/* Grupos do panorama e do RDO: os equipamentos se dividem em Equipamentos, Aterramento, SPDA e Iluminação pelo tipo */
const GRUPO_EQ = { 'Malha de aterramento': 'aterr', 'Hastes de aterramento': 'aterr', 'Caixa / poço de inspeção': 'aterr', 'Poste de SPDA': 'spda', 'Captores e descidas (SPDA)': 'spda', 'Poste de iluminação': 'ilum', 'Luminárias': 'ilum', 'Câmera CFTV': 'cftv', 'Fibra óptica': 'fo', 'Eletrocentro': 'eletroc', 'Compressor': 'comp', 'Biruta': 'biru' };
const grupoDe = r => r.mod === 'equip' ? GRUPO_EQ[r.ref.tipo] || 'equip' : r.mod;
const MODS = {
  cabos: {
    nome: 'Lançamento de cabos', curto: 'Cabos', um: 'cabo', ums: 'cabos',
    titulo: 'CONTROLE DE LANÇAMENTO DE CABOS',
    filtro: { k: 'disc', l: 'Todas disciplinas', o: ['Elétrica', 'Instrumentação', 'Automação', 'Fibra óptica'] },
    /* Um mesmo circuito pode ter vários cabos (trechos para PARA diferentes, ou um cabo por cor).
       Por isso o cabo é identificado por TAG + PARA + formação. */
    chave: r => [r.tag, r.destino, r.formacao].map(normTag).join('|'),
    sub: r => `${r.origem || '?'} → ${r.destino || '?'}${r.formacao ? ' · ' + r.formacao : ''}`,
    sub2: r => [r.disc, r.classe ? 'classe ' + r.classe : '', r.comp ? r.comp + ' m' : '', r.rota].filter(Boolean).join(' · '),
    ref: [
      { k: 'tag', l: 'TAG do circuito', sin: ['circuito', 'tag do circuito', 'tag', 'cabo', 'n cabo', 'numero do cabo', 'cable tag'] },
      { k: 'disc', l: 'Disciplina', o: ['Elétrica', 'Instrumentação', 'Automação', 'Fibra óptica'], sin: ['disciplina', 'discipline'] },
      { k: 'formacao', l: 'Formação', sin: ['formacao do cabo', 'formacao', 'tipo de cabo', 'especificacao'] },
      { k: 'classe', l: 'Classe de isolação', sin: ['classe de isolacao do cabo', 'classe de isolacao', 'classe'] },
      { k: 'origem', l: 'DE (origem)', sin: ['origem de', 'origem', 'de', 'from'] },
      { k: 'areaDe', l: 'Área do DE', sin: ['origem area', 'area de', 'area origem'] },
      { k: 'destino', l: 'PARA (destino)', sin: ['destino para', 'destino', 'para', 'to'] },
      { k: 'areaPara', l: 'Área do PARA', sin: ['destino area', 'area para', 'area destino'] },
      { k: 'tensao', l: 'Tensão de serviço', sin: ['tensao de servico v', 'tensao de servico', 'tensao'] },
      { k: 'comp', l: 'Comprimento (m)', t: 'num', sin: ['compr cabo', 'comprimento do cabo', 'comprimento', 'compr circuito', 'comp'] },
      { k: 'rota', l: 'Rota', sin: ['rota', 'encaminhamento', 'route'] },
      { k: 'obsLista', l: 'Observação da lista', sin: ['observacao', 'observacoes', 'notas', 'nota'] },
      { k: 'rev', l: 'Revisão na lista', sin: ['rev', 'revisao'] },
      { k: 'doc', l: 'Lista de origem', sin: ['documento', 'lista'] }
    ],
    etapas: [
      { k: 'lanc', l: 'Lançamento conforme DE x PARA', c: 'Lançamento', dia: 1, x: [{ k: 'comp', l: 'Comprimento lançado (m)', t: 'num' }] },
      { k: 'amar', l: 'Amarração', c: 'Amarração' },
      { k: 'term1', l: 'Terminação 1ª ponta', c: 'Term. 1ª' },
      { k: 'term2', l: 'Terminação 2ª ponta', c: 'Term. 2ª' },
      { k: 'ident1', l: 'Identificação 1ª ponta', c: 'Ident. 1ª' },
      { k: 'ident2', l: 'Identificação 2ª ponta', c: 'Ident. 2ª' },
      { k: 'teste', l: 'Cabo testado', c: 'Testado', teste: 1, x: [{ k: 'cert', l: 'Nº do relatório' }, RES] },
      { k: 'lig', l: 'Cabo ligado', c: 'Ligado' }
    ],
    /* Planilha de controle no formato da obra: [cabeçalho, valor] */
    modelo: [
      ['Tag do Circuito', r => r.ref.tag, 17], ['Formação', r => r.ref.formacao, 16], ['Classe', r => r.ref.classe, 9],
      ['De', r => r.ref.origem, 16], ['Para', r => r.ref.destino, 16], ['Comprimento', r => num(r.ref.comp), 10],
      ['Lançamento', 'lanc', 10], ['Amarração', 'amar', 9], ['Terminação 1ª Ponta', 'term1', 10], ['Terminação 2ª Ponta', 'term2', 10],
      ['Identificação 1ª Ponta', 'ident1', 10], ['Identificação 2ª Ponta', 'ident2', 10], ['Cabo Testado', 'teste', 10],
      ['N° do Relatório', r => (r.et.teste || {}).cert, 12], ['Cabo Ligado', 'lig', 10]
    ]
  },
  instr: {
    nome: 'Montagem de instrumentos', curto: 'Instrumentos', um: 'instrumento', ums: 'instrumentos',
    titulo: 'CONTROLE DE MONTAGEM DE INSTRUMENTOS',
    chave: r => normTag(r.tag),
    sub: r => [r.tipo, r.servico].filter(Boolean).join(' · ') || '—',
    sub2: r => [r.integrado ? 'integrado ao ' + r.integrado : '', r.area, r.fabricante, r.modelo, r.lista].filter(Boolean).join(' · '),
    ref: [
      { k: 'tag', l: 'TAG do instrumento', sin: ['identificacao', 'tag instrumento', 'tag do instrumento', 'tag', 'instrumento', 'instrument tag'] },
      { k: 'tipo', l: 'Tipo', sin: ['tipo de instrumento', 'descricao', 'tipo', 'type', 'description'] },
      { k: 'servico', l: 'Serviço / linha / equipamento', sin: ['servico linha ou equipamento', 'servico', 'service', 'linha', 'equipamento'] },
      { k: 'area', l: 'Área', sin: ['area', 'unidade'] },
      { k: 'pid', l: 'P&ID', sin: ['p id', 'pid', 'fluxograma'] },
      { k: 'fd', l: 'Folha de dados', sin: ['folha de dados', 'datasheet'] },
      { k: 'tipProc', l: 'Típico de montagem · processo', sin: ['diagramas de instrumentacao detalhe tipico de montagem processo', 'detalhe tipico de montagem processo', 'tipico de processo', 'processo'] },
      { k: 'tipEle', l: 'Típico de montagem · elétrica', sin: ['eletrica', 'tipico eletrico', 'tipico de eletrica'] },
      { k: 'suporte', l: 'Típico de suporte', sin: ['suportes', 'suporte'] },
      { k: 'malha', l: 'Diagrama de malha', sin: ['diagrama de malha', 'malha'] },
      { k: 'fabricante', l: 'Fabricante', sin: ['fabricante', 'manufacturer'] },
      { k: 'modelo', l: 'Modelo', sin: ['modelo', 'model'] },
      { k: 'obsLista', l: 'Notas da lista', sin: ['notas', 'nota', 'observacao', 'observacoes'] },
      { k: 'lista', l: 'Lista de origem', sin: ['lista', 'documento'] }
    ],
    etapas: [
      { k: 'calib', l: 'Calibração do instrumento', c: 'Calibração', teste: 1, x: [{ k: 'cert', l: 'Nº do certificado de calibração' }, RES] },
      { k: 'plaq', l: 'Plaqueta de identificação', c: 'Plaqueta' },
      { k: 'local', l: 'Instalação no local', c: 'Instalação' },
      { k: 'infra', l: 'Infraestrutura (eletroduto/eletrocalha) montada e suportada', c: 'Infra' },
      { k: 'aterr', l: 'Aterramento', c: 'Aterramento' },
      { k: 'conex', l: 'Conexão elétrica', c: 'Conexão elét.' },
      { k: 'sup', l: 'Instalação de suportes', c: 'Suportes', dia: 1, un: 'un' },
      { k: 'proc', l: 'Instalação ao processo', c: 'Processo' },
      { k: 'anilha', l: 'Anilhas estranguladas', c: 'Anilhas' },
      { k: 'ttub', l: 'Teste da linha de processo (tubing)', c: 'Teste tubing', teste: 1, x: [{ k: 'cert', l: 'Nº do relatório de teste do tubing' }, RES] },
      { k: 'tmalha', l: 'Teste de malha', c: 'Teste malha', teste: 1, x: [{ k: 'cert', l: 'Nº do relatório de teste de malha' }, RES] }
    ],
    /* Etapas marcadas N/A na importação quando a lista de instrumentos indica N/A */
    autoNA: [
      { campo: 'tipEle', etapas: ['infra', 'aterr', 'conex'], motivo: 'típico elétrico N/A na lista' },
      { campo: 'malha', etapas: ['tmalha'], motivo: 'diagrama de malha N/A na lista' },
      { campo: 'tipProc', etapas: ['proc', 'anilha', 'ttub'], motivo: 'típico de processo N/A na lista' }
    ],
    /* Lista de painel do fornecedor (WHCP): os itens já vêm montados de fábrica.
       Só entram os que ainda têm atividade em campo; as demais etapas ficam N/A. */
    fornecedor: {
      detecta: /whcp|lin ig 0000 200/,
      area: 'Painel WHCP',
      motivo: 'N/A: montado de fábrica no painel WHCP',
      regras: [
        { re: /^(PIT|PT|PDIT|PDT|LIT|LT|TIT|TT|FIT|FT)$/, desc: /transmissor/i, nome: 'transmissores', aplica: ['calib', 'infra', 'aterr', 'conex', 'tmalha'] },
        { re: /^(XY|XSV|SOV|SV)$/, desc: /solen/i, nome: 'solenoides', aplica: ['infra', 'aterr', 'conex', 'tmalha'], obs: { calib: 'N/A: calibração não se aplica a solenoide' } },
        { re: /^(PCV|PG|PI|PSV|PS|PSH|PSHH|PSL|PSLL|PSHL|TG|TI)$/, nome: 'PCVs, manômetros, pressostatos e PSVs (só calibração)', aplica: ['calib'] },
        { re: /^(XV|LG)$/, nome: 'XVs e visor de nível (processo, anilhas e teste do tubing)', aplica: ['proc', 'anilha', 'ttub'] }
      ],
      /* O próprio painel entra como item, para a montagem dele e dos tubings que o interligam ao processo (não constam nas listas) */
      painel: { tag: '08-0000-UH-001', tipo: 'PAINEL WHCP', servico: 'Montagem do painel e tubings de interligação ao processo', na: { calib: 'N/A: calibração não se aplica ao painel' } }
    },
    modelo: [
      ['Tag do Instrumento', r => r.ref.tag, 17], ['Tipo', r => r.ref.tipo, 16],
      ['Calibração do Instrumento', 'calib', 11], ['N° do Certificado de Calibração', r => (r.et.calib || {}).cert, 13],
      ['Plaqueta de Identificação', 'plaq', 10], ['Instalação no Local', 'local', 11], ['Infraestrutura Montada e Suportada', 'infra', 12], ['Aterramento', 'aterr', 10], ['Conexão Elétrica', 'conex', 10],
      ['Instalação ao Processo', 'proc', 11], ['Anilhas Estranguladas', 'anilha', 10], ['Teste da Linha de Processo (Tubing)', 'ttub', 11],
      ['N° do Relatório de Teste do Tubing', r => (r.et.ttub || {}).cert, 12], ['Teste de Malha', 'tmalha', 10],
      ['N° do Relatório de Teste de Malha', r => (r.et.tmalha || {}).cert, 12]
    ]
  },
  infra: {
    nome: 'Infraestrutura', curto: 'Infraestrutura', um: 'item', ums: 'itens',
    titulo: 'CONTROLE DE MONTAGEM DE INFRAESTRUTURA',
    filtro: { k: 'tipo', l: 'Todos os tipos', o: ['Banco de dutos', 'Eletrocalha', 'Eletroduto', 'Leito', 'Perfilado', 'Caixa de passagem'] },
    chave: r => normTag(r.tag),
    sub: r => [r.tipo, r.dimensao, r.local].filter(Boolean).join(' · ') || '—',
    sub2: r => [r.comp ? 'previsto ' + r.comp + ' m' : '', r.doc].filter(Boolean).join(' · '),
    ref: [
      { k: 'tag', l: 'Identificação (trecho ou caixa)', sin: ['trecho', 'tag', 'identificacao'] },
      { k: 'tipo', l: 'Tipo', o: ['Banco de dutos', 'Eletrocalha', 'Eletroduto', 'Leito', 'Perfilado', 'Caixa de passagem'], sin: ['tipo'] },
      { k: 'dimensao', l: 'Dimensão (ex.: 1", 300x100)', sin: ['dimensao', 'diametro', 'bitola'] },
      { k: 'local', l: 'Local / de - para', sin: ['local', 'area'] },
      { k: 'comp', l: 'Comprimento previsto (m)', t: 'num', sin: ['comprimento', 'metros'] },
      { k: 'doc', l: 'Documento / referência', sin: ['documento', 'desenho'] }
    ],
    etapas: [
      { k: 'mont', l: 'Montado', c: 'Montado', x: [{ k: 'comp', l: 'Comprimento montado (m)', t: 'num' }] },
      { k: 'sup', l: 'Instalação de suportes', c: 'Suportes', dia: 1, un: 'un' },
      { k: 'aterr', l: 'Aterrado / equipotencializado', c: 'Aterrado' },
      { k: 'vala', l: 'Abertura de vala', c: 'Vala', soTipos: ['Banco de dutos'], dia: 1 },
      { k: 'eletr', l: 'Montagem de eletrodutos', c: 'Eletrodutos', soTipos: ['Banco de dutos'], dia: 1 },
      { k: 'forma', l: 'Montagem de forma', c: 'Forma', soTipos: ['Banco de dutos'], dia: 1 },
      { k: 'concr', l: 'Concretagem', c: 'Concretagem', soTipos: ['Banco de dutos'], dia: 1 },
      { k: 'fita', l: 'Fita de sinalização', c: 'Fita', soTipos: ['Banco de dutos'], dia: 1 },
      { k: 'reat', l: 'Reaterro', c: 'Reaterro', soTipos: ['Banco de dutos'], dia: 1 },
      { k: 'eaterr', l: 'Aterramento dos eletrodutos', c: 'Aterr. eletrodutos', soTipos: ['Banco de dutos'] },
      { k: 'gab', l: 'Limpeza e teste com gabarito', c: 'Gabarito', soTipos: ['Banco de dutos'], teste: 1, x: [{ k: 'cert', l: 'Nº do relatório (montagem, limpeza e teste)' }, RES, { k: 'dutos', l: 'Dutos testados' }] },
      { k: 'cinst', l: 'Instalação', c: 'Instalação', soTipos: ['Caixa de passagem'] },
      { k: 'cdim', l: 'Dimensões', c: 'Dimensões', soTipos: ['Caixa de passagem'], x: [{ k: 'med', l: 'Dimensões medidas' }] },
      { k: 'creat', l: 'Reaterro', c: 'Reaterro', soTipos: ['Caixa de passagem'] },
      { k: 'caterr', l: 'Aterramento', c: 'Aterramento', soTipos: ['Caixa de passagem'] },
      { k: 'cacab', l: 'Acabamento', c: 'Acabamento', soTipos: ['Caixa de passagem'] },
      { k: 'ctampa', l: 'Tampa', c: 'Tampa', soTipos: ['Caixa de passagem'] },
      { k: 'cident', l: 'Identificação', c: 'Identificação', soTipos: ['Caixa de passagem'] }
    ],
    /* N/A automático conforme o tipo do trecho */
    naTipo: { 'Eletroduto': { aterr: 'N/A: eletroduto (altere se precisar)' } },
    modelo: [
      ['Trecho', r => r.ref.tag, 16], ['Tipo', r => r.ref.tipo, 14], ['Dimensão', r => r.ref.dimensao, 11], ['Local', r => r.ref.local, 22],
      ['Comprimento Previsto (m)', r => num(r.ref.comp), 11], ['Montado', 'mont', 10], ['Metros Montados', r => metrosItem(r).m || '', 10],
      ['Suportado', 'sup', 10], ['Aterrado', 'aterr', 10]
    ]
  },
  equip: {
    nome: 'Montagem de equipamentos', curto: 'Equipamentos', um: 'equipamento', ums: 'equipamentos',
    titulo: 'CONTROLE DE MONTAGEM DE EQUIPAMENTOS',
    filtro: { k: 'tipo', l: 'Todos os tipos', o: TIPOS_EQ },
    chave: r => normTag(r.tag),
    sub: r => [r.tipo, r.descricao, r.local].filter(Boolean).join(' · ') || '—',
    sub2: r => [r.qtd ? 'previsto ' + r.qtd + (['Fibra óptica', 'Malha de aterramento'].includes(r.tipo) ? ' m' : ' un') : '', r.doc].filter(Boolean).join(' · '),
    ref: [
      { k: 'tag', l: 'TAG / identificação', sin: ['tag', 'identificacao'] },
      { k: 'tipo', l: 'Tipo', o: TIPOS_EQ, sin: ['tipo'] },
      { k: 'descricao', l: 'Descrição (potência, modelo…)', sin: ['descricao'] },
      { k: 'local', l: 'Local', sin: ['local', 'area'] },
      { k: 'qtd', l: 'Quantidade prevista (un) — se for um conjunto', t: 'num', sin: ['quantidade'] },
      { k: 'doc', l: 'Documento / referência', sin: ['documento', 'desenho'] }
    ],
    etapas: [
      { k: 'base', l: 'Base / fundação liberada', c: 'Base', naoTipos: MHP },
      { k: 'mont', l: 'Montagem / posicionamento', c: 'Montagem', naoTipos: MAL },
      { k: 'fix', l: 'Fixação / nivelamento', c: 'Fixação', naoTipos: MHP },
      { k: 'aterr', l: 'Aterramento', c: 'Aterramento', naoTipos: MH },
      { k: 'conex', l: 'Conexão elétrica', c: 'Conexão elét.', naoTipos: MHP },
      { k: 'ident', l: 'Identificação / plaquetas', c: 'Identificação', naoTipos: MHP },
      { k: 'teste', l: 'Teste / energização', c: 'Teste', teste: 1, x: [{ k: 'cert', l: 'Nº do relatório' }, RES], naoTipos: MHP },
      { k: 'spda', l: 'Instalação do SPDA', c: 'SPDA', soTipos: ['Eletrocentro'] },
      { k: 'acesso', l: 'Instalação da estrutura de acesso (escada / plataforma)', c: 'Estrutura de acesso', soTipos: ['Eletrocentro'] },
      { k: 'alim', l: 'Alimentação elétrica do eletrocentro', c: 'Alimentação elétrica', soTipos: ['Eletrocentro'] },
      { k: 'vala', l: 'Abertura de vala', c: 'Vala', soTipos: MAL, dia: 1 },
      { k: 'cabo', l: 'Lançamento do cabo de aterramento', c: 'Cabo de aterramento', soTipos: MAL, dia: 1 },
      { k: 'reat', l: 'Reaterro e compactação', c: 'Reaterro', soTipos: MAL, dia: 1 },
      { k: 'esc', l: 'Escavação', c: 'Escavação', soTipos: ['Poste de SPDA'] },
      { k: 'perf', l: 'Perfuração para instalação dos postes', c: 'Perfuração', soTipos: PCO, x: [{ k: 'un', l: 'Postes concluídos (un)', t: 'num' }] },
      { k: 'conc', l: 'Concretagem da base', c: 'Concretagem', soTipos: [...PCO, 'Poste de SPDA'], x: [{ k: 'un', l: 'Postes concluídos (un)', t: 'num' }] },
      { k: 'isol', l: 'Instalação dos isoladores', c: 'Isoladores', soTipos: PCO },
      { k: 'trafo', l: 'Instalação do transformador', c: 'Transformador', soTipos: PCO },
      { k: 'chave', l: 'Instalação da chave seccionadora', c: 'Chave seccionadora', soTipos: PCO },
      { k: 'cabmt', l: 'Lançamento e fixação do cabo de média tensão', c: 'Cabo de média', soTipos: PCO, x: [{ k: 'comp', l: 'Metros lançados (m)', t: 'num' }] },
      { k: 'infra', l: 'Infraestrutura montada', c: 'Infra', soTipos: SO_LISTA },
      { k: 'lcab', l: 'Cabos lançados', c: 'Cabos lançados', soTipos: SO_LISTA, x: [{ k: 'cabo', l: 'Cabo (identificação)' }, { k: 'comp', l: 'Metros lançados (m)', t: 'num' }] },
      { k: 'cxmed', l: 'Caixa / padrão de medição instalado', c: 'Padrão de medição', soTipos: SO_LISTA },
      { k: 'vist', l: 'Vistoria da concessionária', c: 'Vistoria', soTipos: SO_LISTA },
      { k: 'energ', l: 'Medidor instalado e energizado pela concessionária', c: 'Energizado', soTipos: SO_LISTA },
      { k: 'lum', l: 'Luminárias instaladas', c: 'Luminárias', soTipos: SO_LISTA, x: [{ k: 'un', l: 'Luminárias instaladas (un)', t: 'num' }] },
      { k: 'fus1', l: 'Fusão / terminação no Cluster 8', c: 'Fusão Cluster 8', soTipos: SO_LISTA },
      { k: 'fus2', l: 'Fusão / terminação no eletrocentro da UTG', c: 'Fusão UTG', soTipos: SO_LISTA },
      { k: 'conect', l: 'Conexão das hastes à malha (conector)', c: 'Conexão à malha', soTipos: HST, x: [{ k: 'un', l: 'Hastes conectadas (un)', t: 'num' }] },
      { k: 'tmal', l: 'Teste da malha de aterramento', c: 'Teste da malha', teste: 1, soTipos: MAL, x: [{ k: 'cert', l: 'Nº do relatório' }, { k: 'ohm', l: 'Resistência medida (Ω)', t: 'num' }, RES] }
    ],
    /* Nome da etapa conforme o tipo de equipamento */
    rotTipo: { 'Poste de iluminação': { base: 'Base / fundação', mont: 'Montagem do poste', fix: 'Instalação dos projetores', conex: 'Cabos ligados', teste: 'Teste / acendimento' },
      'Medidor de energia': { conex: 'Cabos ligados' },
      'Luminárias': { lcab: 'Cabo lançado', conex: 'Cabo ligado', teste: 'Teste / acendimento' },
      'Eletrocentro': { mont: 'Instalação no local (posicionamento e fixação)' }, 'Hastes de aterramento': { mont: 'Cravação das hastes' }, 'Poste da concessionária': { mont: 'Posicionamento e nivelamento', aterr: 'Aterramento' }, 'Poste de SPDA': { mont: 'Posicionamento e nivelamento', conc: 'Concretagem', teste: 'Teste' },
      'Compressor': { mont: 'Posicionamento', fix: 'Fixação', aterr: 'Aterramento', conex: 'Cabos ligados' },
      'Placas fotovoltaicas': { mont: 'Instalação das placas', aterr: 'Aterramento', conex: 'Cabos ligados' },
      'Biruta': { base: 'Base / fundação', mont: 'Montagem do mastro e da biruta', aterr: 'Aterramento', conex: 'Cabos ligados' },
      'Câmera CFTV': { mont: 'Montagem da câmera e do suporte', aterr: 'Aterramento', conex: 'Cabos ligados', teste: 'Teste de imagem' },
      'Fibra óptica': { mont: 'Lançamento da fibra', teste: 'Certificação (teste OTDR / power meter)' } },
    naTipo: {
      'Captores e descidas (SPDA)': { base: 'N/A', fix: 'N/A (altere se precisar)', conex: 'N/A', ident: 'N/A (altere se precisar)', teste: 'N/A (altere se tiver medição)' },
      'Medidor de energia': { base: 'N/A (altere se precisar)' },
      'Caixa / poço de inspeção': { fix: 'N/A', aterr: 'N/A', conex: 'N/A', teste: 'N/A' }
    },
    modelo: [
      ['TAG', r => r.ref.tag, 18], ['Tipo', r => r.ref.tipo, 16], ['Descrição', r => r.ref.descricao, 22], ['Local', r => r.ref.local, 18],
      ['Base', 'base', 9], ['Montagem', 'mont', 10], ['Unid. Montadas', r => metrosItem(r).u || '', 9], ['Fixação', 'fix', 9], ['Aterramento', 'aterr', 10],
      ['Conexão Elétrica', 'conex', 10], ['Identificação', 'ident', 10], ['Teste / Energização', 'teste', 11], ['N° do Relatório', r => (r.et.teste || {}).cert, 12]
    ]
  }
};
const LIBS = {
  xlsx: 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',
  jspdf: 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  autotable: 'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js',
  pdfjs: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
  pdfw: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
  exceljs: 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js',
  jszip: 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js',
  tess: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js'
};
let OBRA = 'Cluster 8';
const VERSAO_APP = '10.37';

/* ================= UTILIDADES ================= */
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/* Busca tolerante: ignora traços, barras, espaços e acentos (PIT001 encontra 08-0000-PIT-001) */
const compacto = s => norm(s).replace(/ /g, '');
/* Busca pelo código antigo do banco de dutos (BD-IG-S-01-01) acha o nome novo (BD de Inst S-01-01) */
const qBD = q => String(q ?? '').replace(/\bBD[-\s]?(EA|IG|CFTV|FO)\b[-\s]?/i, (_, x) => BDN[BDSIS[x.toUpperCase()]] + ' ');
const casa = (texto, q0) => { const q = qBD(q0), t = norm(q); if (!t) return true; return norm(texto).includes(t) || compacto(texto).includes(compacto(q)); };
/* Bancos de dutos: nome por disciplina (ex.: "BD de Inst S-01-01"); o código antigo BD-IG-S-01-01 é convertido */
const BDN = { 'ELET/ILUM': 'BD de Elet/Ilum', INST: 'BD de Inst', CFTV: 'BD de CFTV', FIBRA: 'BD de Fibra' }, BDSIS = { EA: 'ELET/ILUM', IG: 'INST', CFTV: 'CFTV', FO: 'FIBRA' };
const bdTag = (sis, t) => BDN[BDSIS[sis]] + ' ' + t;
const bdPx = px => { const m = /^BD-(EA|IG|CFTV|FO)$/.exec(px); return m ? ('BD DE ' + BDSIS[m[1]]) : px; };
const bdNomePx = px => String(px).split('|').map(x => { const m = /^BD-(EA|IG|CFTV|FO)$/.exec(x); return m ? BDN[BDSIS[m[1]]] : x; }).join(' + ');
const normTag = s => { const t = String(s ?? '').trim().toUpperCase().replace(/\s+/g, ' '), m = /^BD DE (ELET\/ILUM|INST|CFTV|FIBRA) (S-\d+-\d+)$/.exec(t); return m ? BDN[m[1]] + ' ' + m[2] : t; };
function migraBD() {
  const mud = [], now = Date.now();
  for (const r of S.recs.values()) { if (r.mod !== 'infra' || !r.ref) continue; const m = /^BD-(EA|IG|CFTV|FO)-(S-\d+-\d+)$/i.exec(String(r.ref.tag || '').trim()); if (!m) continue; r.ref = { ...r.ref, tag: bdTag(m[1].toUpperCase(), m[2].toUpperCase()) }; r.refAt = now; r.upd = now; r.dirty = 1; mud.push(r); }
  if (mud.length) { persist(mud); agendaSync(); }
  return mud.length;
}
const hoje = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/* Período do RDO: 'AAAA-MM-DD' (um dia) ou 'FIM|d1,d2,…' (vários dias) ou 'FIM|*' (geral até FIM) */
const ehPer = p => String(p || '').length > 10;
const fimP = p => String(p || '').slice(0, 10);
const _perC = new Map();
const diasP = p => { if (!ehPer(p)) return [p]; const l = p.slice(11); return l === '*' ? null : l.split(','); };
const noDia = (d, p) => { if (!d) return false; if (!ehPer(p)) return d === p; if (p.slice(11) === '*') return d <= fimP(p); let S2 = _perC.get(p); if (!S2) { S2 = new Set(diasP(p)); _perC.set(p, S2); } return S2.has(d); };
const nd = p => !ehPer(p) ? 'no dia' : 'no período';
const dm = d => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
function rotP(p) {
  if (!ehPer(p)) return brData(p);
  const ds = diasP(p), f = fimP(p);
  if (!ds) return `Geral até ${brData(f)}`;
  const seq = ds.every((d, i) => !i || dataMenos(d, 1) === ds[i - 1]);
  if (seq) return `${dm(ds[0])} a ${brData(ds[ds.length - 1])}`;
  return ds.slice(0, -1).map(dm).join(', ') + ' e ' + brData(ds[ds.length - 1]);
}
const arqP = p => !ehPer(p) ? p : diasP(p) ? diasP(p)[0] + '_a_' + fimP(p) : 'geral_ate_' + fimP(p);
const brData = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? `${m[3]}/${m[2]}/${m[1]}` : String(s || ''); };
const quando = ts => { if (!ts) return ''; const d = new Date(ts); return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };
const num = v => { const n = Number(String(v ?? '').trim().replace(',', '.')); return v === '' || v == null || !Number.isFinite(n) ? (v ?? '') : n; };
const fmt = (v, d = 1) => Number.isFinite(v) ? v.toLocaleString('pt-BR', { maximumFractionDigits: d }) : '';
const pct = (a, b) => b ? a / b * 100 : 0;
const loaded = {};
const load = name => loaded[name] || (loaded[name] = new Promise((ok, ko) => {
  const s = document.createElement('script'); s.src = LIBS[name]; s.onload = ok;
  s.onerror = () => { delete loaded[name]; ko(new Error('Biblioteca indisponível. Abra o app uma vez com internet para guardá-la no aparelho.')); };
  document.head.appendChild(s);
}));
let toastT;
const toast = (m, ms = 2600) => { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms); };

/* ================= BANCO LOCAL (IndexedDB) ================= */
const idb = {
  db: null,
  open(nome) { return new Promise((ok, ko) => { if (this.db) { try { this.db.close(); } catch (e) {} this.db = null; } const r = indexedDB.open(nome, 1); r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('rec', { keyPath: 'id' }); d.createObjectStore('kv', { keyPath: 'k' }); }; r.onsuccess = () => { this.db = r.result; ok(); }; r.onerror = () => ko(r.error); }); },
  all(s) { return new Promise((ok, ko) => { const q = this.db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => ok(q.result); q.onerror = () => ko(q.error); }); },
  put(s, vals) { return new Promise((ok, ko) => { const t = this.db.transaction(s, 'readwrite'); const o = t.objectStore(s); for (const v of [].concat(vals)) o.put(v); t.oncomplete = ok; t.onerror = () => ko(t.error); }); },
  del(s, keys) { return new Promise((ok, ko) => { const t = this.db.transaction(s, 'readwrite'); const o = t.objectStore(s); for (const k of [].concat(keys)) o.delete(k); t.oncomplete = ok; t.onerror = () => ko(t.error); }); }
};
const S = { recs: new Map(), cfg: { user: '', url: '', codigo: '', perfil: '', bloq: false, lastSrv: 0, lastSync: 0 }, syncing: false, syncErr: '', lim: 150, q: { cabos: { t: '', f: 'pend', d: '' }, instr: { t: '', f: 'pend', d: '' }, infra: { t: '', f: '', d: '' }, equip: { t: '', f: '', d: '' }, pend: { t: '', st: 'Aberta', or: '', mo: '', pr: '' } }, imp: null, dia: '' };
/* ---------- Obras: cada obra tem o seu banco no aparelho e a sua aba no servidor ---------- */
const OBRA_PADRAO = { id: 'cluster-8', nome: 'Cluster 8' };
const OB = { lista: [OBRA_PADRAO], atual: 'cluster-8' };
const dbObra = id => id === 'cluster-8' ? 'controle-ei-v2' : 'controle-ei-' + id;
const IDENT = ['user', 'url', 'codigo', 'perfil', 'bloq'];
const gdb = {
  db: null,
  open() { return new Promise((ok, ko) => { const r = indexedDB.open('controle-ei-global', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv', { keyPath: 'k' }); r.onsuccess = () => { this.db = r.result; ok(); }; r.onerror = () => ko(r.error); }); },
  get(k) { return new Promise(ok => { try { const q = this.db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => ok(q.result ? q.result.v : null); q.onerror = () => ok(null); } catch (e) { ok(null); } }); },
  put(k, v) { return new Promise(ok => { try { const t = this.db.transaction('kv', 'readwrite'); t.objectStore('kv').put({ k, v }); t.oncomplete = ok; t.onerror = () => ok(); } catch (e) { ok(); } }); }
};
/* Fotos: banco próprio, só neste aparelho (não sincronizam) */
const fdb = {
  db: null,
  open() { return new Promise(ok => { try { const r = indexedDB.open('controle-ei-fotos', 1); r.onupgradeneeded = () => r.result.createObjectStore('f', { keyPath: 'id' }); r.onsuccess = () => { this.db = r.result; ok(); }; r.onerror = () => ok(); } catch (e) { ok(); } }); },
  async all(obra) { if (!this.db) await this.open(); return new Promise(ok => { try { const q = this.db.transaction('f').objectStore('f').getAll(); q.onsuccess = () => ok((q.result || []).filter(f => f.obra === obra)); q.onerror = () => ok([]); } catch (e) { ok([]); } }); },
  async put(f) { if (!this.db) await this.open(); return new Promise(ok => { try { const t = this.db.transaction('f', 'readwrite'); t.objectStore('f').put(f); t.oncomplete = ok; t.onerror = () => ok(); } catch (e) { ok(); } }); },
  async del(ids) { if (!this.db) await this.open(); return new Promise(ok => { try { const t = this.db.transaction('f', 'readwrite'); for (const id of [].concat(ids)) t.objectStore('f').delete(id); t.oncomplete = ok; t.onerror = () => ok(); } catch (e) { ok(); } }); }
};
const saveCfg = () => { const id = {}, ob = {}; for (const [k, v] of Object.entries(S.cfg)) (IDENT.includes(k) ? id : ob)[k] = v; gdb.put('ident', id); gdb.put('obras', OB); return idb.put('kv', { k: 'cfg', v: ob }).catch(() => {}); };
async function abrirObra(id) {
  const o = OB.lista.find(x => x.id === id) || OB.lista[0];
  OB.atual = o.id; OBRA = o.nome; gdb.put('obras', OB);
  await idb.open(dbObra(o.id));
  S.recs = new Map(); S.imp = null; S.dia = ''; S.syncErr = ''; S.progSeg = ''; S.progDia = '';
  for (const k of Object.keys(S.q)) S.q[k] = k === 'pend' ? { t: '', st: 'Aberta', or: '', mo: '', pr: '' } : { t: '', f: k === 'cabos' || k === 'instr' ? 'pend' : '', d: '' };
  for (const r of await idb.all('rec')) S.recs.set(r.id, r);
  migraBD();
  const c = (await idb.all('kv')).find(x => x.k === 'cfg'); S.cfg.lastSrv = 0; S.cfg.lastSync = 0;
  if (c) for (const [k, v] of Object.entries(c.v)) if (!IDENT.includes(k)) S.cfg[k] = v;
  const b = $('#brandTxt'); if (b) b.textContent = OBRA;
  S.fotos = await fdb.all(o.id);
  migraMalha();
}
function migraMalha() {
  /* Eletrocentro (v10.12): cria o item e lança a instalação no local (posicionamento e fixação) feita em 11/12/2026 (S50), uma vez por aparelho */
  if (S.recs.size && OB.atual === 'cluster-8' && !S.cfg.migEletro1) {
    const now = Date.now(), quem = S.cfg.user || 'atualização do app', mont = { st: 'ok', data: '2026-12-11', obs: 'Posicionamento e fixação (S50)', at: now, by: quem };
    const L = [...S.recs.values()].filter(r => vivo(r) && r.mod === 'equip' && r.ref.tipo === 'Eletrocentro');
    if (!L.length) tocar({ id: 'equip:ELETROCENTRO', mod: 'equip', ref: { tag: 'ELETROCENTRO', tipo: 'Eletrocentro', descricao: 'Eletrocentro · ' + OBRA, local: '', qtd: '', doc: '', criadoPor: quem }, refAt: now, et: { mont } });
    else for (const r of L) if (!r.et.mont || r.et.mont.st !== 'ok') { r.et.mont = { ...mont }; tocar(r); }
    S.cfg.migEletro1 = 1; saveCfg();
  }
  for (const r of S.recs.values()) {
    if (!vivo(r) || r.mod !== 'equip' || r.ref.tipo !== 'Malha de aterramento' || r.et.cabo) continue;
    const m = r.et.mont; if (!m || m.st !== 'ok') continue;
    const now = Date.now();
    for (const k of ['vala', 'cabo', 'reat']) r.et[k] = { st: 'ok', data: m.data, at: now, by: m.by, obs: 'convertido da montagem' };
    tocar(r);
  }
  /* v10.22: cria Compressor e Biruta (grupos próprios) a partir da lista de cabos, uma vez; sem TAG na lista, cria "COMPRESSOR" / "BIRUTA" */
  if (S.recs.size && !S.cfg.migEq22) {
    const now = Date.now(), quem = S.cfg.user || 'atualização do app';
    for (const [tipo, re, padrao] of [['Compressor', /-K-\d+[A-Z]?$/, 'COMPRESSOR'], ['Biruta', /BIRUTA/, 'BIRUTA']]) {
      if ([...S.recs.values()].some(r => vivo(r) && r.mod === 'equip' && r.ref.tipo === tipo)) continue;
      const tags = new Set();
      for (const c of doMod('cabos')) for (const t of [c.ref.destino, c.ref.origem]) { const n = normTag(t); if (n && re.test(n)) tags.add(n); }
      for (const tag of tags.size ? tags : [padrao]) { const id = 'equip:' + tag; if (!S.recs.has(id)) tocar({ id, mod: 'equip', ref: { tag, tipo, descricao: '', local: '', qtd: '', doc: '', criadoPor: quem }, refAt: now, et: {} }); }
    }
    S.cfg.migEq22 = 1; saveCfg();
  }
  /* v10.22: etapa "Instalação de suportes" criada nos instrumentos; os já concluídos não voltam a pendentes: ficam N/A (a confirmar na obra) */
  if (S.recs.size && !S.cfg.migSupInstr) {
    for (const r of S.recs.values()) {
      if (!vivo(r) || r.mod !== 'instr' || r.et.sup) continue;
      const E = ets(r).filter(e => e.k !== 'sup'); if (!E.length || !E.every(e => feita(estado(e, r.et[e.k])))) continue;
      r.et.sup = { st: 'na', obs: 'N/A: etapa criada após a conclusão do instrumento', at: Date.now(), by: S.cfg.user || 'atualização do app' }; tocar(r);
    }
    S.cfg.migSupInstr = 1; saveCfg();
  }
  for (const r of S.recs.values()) {
    if (!vivo(r) || r.mod !== 'equip' || r.ref.tipo !== 'Hastes de aterramento' || r.et.conect) continue;
    const m = r.et.mont; if (!m || m.st !== 'ok') continue;
    r.et.conect = { st: 'ok', data: m.data, at: Date.now(), by: m.by, obs: 'convertido da instalação' }; tocar(r);
  }
  for (const r of S.recs.values()) {
    if (!vivo(r) || r.mod !== 'equip' || r.ref.tipo !== 'Poste da concessionária' || r.et.perf) continue;
    if (r.et.aterr && r.et.aterr.st === 'na' && r.et.aterr.auto) r.et.aterr = dicaNA(r.et.aterr.obs, Date.now(), S.cfg.user);
    const u = metrosItem(r).u || 0, q = nn(r.ref.qtd) || 0; if (!u) continue;
    r.et.perf = u >= q && q ? { st: 'ok', un: u, data: (r.et.mont || {}).data || hoje(), at: Date.now(), by: S.cfg.user, obs: 'convertido do posicionamento' } : { st: '', un: u, at: Date.now(), by: S.cfg.user, obs: `${u} de ${q} perfurados (convertido do posicionamento)` };
    tocar(r);
  }
  /* totais antigos ("Postes concluídos (un)" e similares) viram lançamento da etapa, para o contador por etapa */
  for (const r of S.recs.values()) {
    if (!vivo(r) || r.mod !== 'equip') continue;
    for (const k of porUn(r)) {
      const x = r.et[k]; if (!x || !(nn(x.un) > 0) || x.unMig) continue;
      if (Object.entries(r.et).some(([kk, v]) => kk.startsWith('m_') && v && v.e === k)) continue;
      r.et['m_mig_' + k] = { st: 'med', e: k, data: x.data || x.ini || '', qtd: String(nn(x.un)), un: 'un', obs: '', at: Date.now(), by: S.cfg.user };
      r.et[k] = { ...x, unMig: 1 }; tocar(r);
    }
  }
}
const slug = t => norm(t).replace(/\s+/g, '-').slice(0, 40) || 'obra';
function mesclarObras(lista) {
  let mud = false;
  for (const o of lista || []) { if (!o || !o.id) continue; const x = OB.lista.find(y => y.id === o.id); if (!x) { OB.lista.push({ id: o.id, nome: o.nome }); mud = true; } else if (o.nome && x.nome !== o.nome) { x.nome = o.nome; mud = true; if (o.id === OB.atual) OBRA = o.nome; } }
  if (mud) gdb.put('obras', OB);
  return mud;
}
async function novaObra(nome) {
  nome = String(nome || '').trim(); if (!nome) throw new Error('Informe o nome da obra');
  let id = slug(nome), n = 2; while (OB.lista.some(o => o.id === id)) id = slug(nome) + '-' + n++;
  if (S.cfg.url) await api({ action: 'obra', nova: { id, nome } });
  if (!OB.lista.some(o => o.id === id)) OB.lista.push({ id, nome }); gdb.put('obras', OB);
  const logo = S.recs.get('cfg:logo');
  if (vivo(logo)) { const ant = OB.atual; await abrirObra(id); tocar({ ...logo, srv: 0, upd: Date.now(), dirty: 1, refAt: Date.now() }); await abrirObra(ant); }
  return id;
}
const persist = recs => idb.put('rec', recs).catch(e => toast('Erro ao gravar no aparelho: ' + e.message, 5000));

/* Mescla: cadastro e cada etapa ficam com a versão mais recente (vale para a equipe inteira). */
function merge(a, b) {
  if (!a) return b; if (!b) return a;
  const r = { id: a.id, mod: a.mod, ref: a.ref, refAt: a.refAt || 0, et: {}, upd: Math.max(a.upd || 0, b.upd || 0), srv: Math.max(a.srv || 0, b.srv || 0) };
  if (a.ex || b.ex) r.ex = 1;
  if ((b.refAt || 0) > (a.refAt || 0)) { r.ref = b.ref; r.refAt = b.refAt; }
  const ea = a.et || {}, eb = b.et || {};
  for (const k of new Set([...Object.keys(ea), ...Object.keys(eb)])) { const x = ea[k], y = eb[k]; r.et[k] = !x ? y : !y ? x : ((y.at || 0) > (x.at || 0) ? y : x); }
  return r;
}
const vivo = r => r && r.ref && !r.ref._del;
const doMod = m => [...S.recs.values()].filter(r => r.mod === m && vivo(r));
const porTag = (a, b) => a.ref.tag.localeCompare(b.ref.tag, 'pt-BR', { numeric: true });

/* ================= STATUS ================= */
/* estado da etapa: 'ok' concluída · 'na' não se aplica · 'fail' teste reprovado · 'and' feito, falta resultado · '' pendente */
function estado(et, e) {
  if (!e) return '';
  if (e.st === 'na') return 'na';
  if (e.st === 'prog') return 'prog';
  if (e.st !== 'ok') return '';
  if (et.teste) { if (e.res === 'Reprovado') return 'fail'; if (e.res !== 'Aprovado') return 'and'; }
  return 'ok';
}
const feita = s => s === 'ok' || s === 'na';
/* Etapas que valem para o item (algumas só existem para um tipo, ex.: SPDA do eletrocentro) e o nome conforme o tipo */
const valeE = (e, r) => r.mod === 'infra' && ['Banco de dutos', 'Caixa de passagem'].includes(r.ref.tipo) ? !!(e.soTipos && e.soTipos.includes(r.ref.tipo)) : r.mod === 'equip' && (SO_LISTA.includes(r.ref.tipo) || ['Eletrocentro', 'Poste de SPDA'].includes(r.ref.tipo)) ? ORD_TIPO[r.ref.tipo].includes(e.k) : (!e.soTipos || e.soTipos.includes(r.ref.tipo)) && !(e.naoTipos || []).includes(r.ref.tipo);
const ORD_TIPO = { 'Poste de SPDA': ['esc', 'mont', 'conc', 'aterr', 'teste'], 'Eletrocentro': ['mont', 'aterr', 'spda', 'acesso', 'alim'], 'Poste da concessionária': ['perf', 'mont', 'conc', 'isol', 'trafo', 'chave', 'cabmt', 'aterr'],
  'Compressor': ['mont', 'fix', 'aterr', 'infra', 'lcab', 'conex'], 'Placas fotovoltaicas': ['mont', 'aterr', 'lcab', 'conex'],
  'Biruta': ['base', 'mont', 'aterr', 'infra', 'lcab', 'conex'], 'Câmera CFTV': ['mont', 'aterr', 'infra', 'lcab', 'conex', 'teste'], 'Fibra óptica': ['mont', 'fus1', 'fus2', 'teste'], 'Luminárias': ['infra', 'lum', 'lcab', 'conex', 'teste'], 'Medidor de energia': ['cxmed', 'aterr', 'conex', 'vist', 'energ'] };
const cE = (e, r) => { const t = ((MODS[r.mod].rotTipo || {})[r.ref.tipo] || {})[e.k]; return t || e.c || e.l; };
const ets = r => { const L = MODS[r.mod].etapas.filter(e => valeE(e, r)), o = r.mod === 'equip' && ORD_TIPO[r.ref.tipo]; return o ? L.sort((a, b) => o.indexOf(a.k) - o.indexOf(b.k)) : L; };
const rotE = (e, r) => ((MODS[r.mod].rotTipo || {})[r.ref.tipo] || {})[e.k] || e.l;
function status(r) {
  const E = ets(r); let n = 0, fail = 0, any = 0, na = 0;
  for (const et of E) { const s = estado(et, r.et[et.k]); if (s === 'na') { na++; continue; } if (s === 'ok') n++; if (s === 'fail') fail++; if (s) any++; }
  const tot = E.length - na;
  if (!any && (r.mod === 'infra' || r.mod === 'equip') && meds(r).length) any = 1;
  if (n === tot) return { k: 'ok', l: 'Concluído', n, tot, na };
  return { k: fail ? 'fail' : 'pend', l: fail ? 'Em andamento · teste reprovado' : any ? 'Em andamento' : 'Não iniciado', n, tot, na, ini: !!any };
}
const pendentes = r => ets(r).filter(et => !feita(estado(et, r.et[et.k])));

/* Estatísticas: acumulado e do dia (data informada na etapa). */
function stats(m, dia) {
  const M = MODS[m], rs = doMod(m);
  const et = M.etapas.map(e => { let ok = 0, na = 0, d = 0;
    let ap = 0; for (const r of rs) { if (!valeE(e, r)) continue; ap++; const x = r.et[e.k], s = estado(e, x); if (s === 'ok') { ok++; if (dia && noDia(x.data, dia)) d++; } if (s === 'na') na++; }
    return { e, ok, na, d, aplic: ap - na }; }).filter(x => x.aplic > 0 || !x.e.soTipos);
  let conc = 0, concDia = 0;
  const movDia = [];
  for (const r of rs) {
    const st = status(r); if (st.k === 'ok') conc++;
    if (dia) {
      const feitasDia = ets(r).filter(e => estado(e, r.et[e.k]) === 'ok' && noDia(r.et[e.k].data, dia));
      const md = m === 'infra' || m === 'equip' ? metrosItem(r, dia) : null;
      const det = ets(r).filter(e => ehDia(e, r)).map(e => ({ e, d: somaEt(r, e.k, dia), t: somaEt(r, e.k) })).filter(x => x.d);
      if (md) md.det = det;
      const iniDia = iniNo(r, dia).filter(e => !det.some(x => x.e.k === e.k));
      if (feitasDia.length || det.length || iniDia.length || (md && (md.d || md.ud))) movDia.push({ r, ets: feitasDia.filter(e => !det.some(x => x.e.k === e.k)), ini: iniDia, st, md });
      if (st.k === 'ok') { const datas = ets(r).map(e => r.et[e.k] && r.et[e.k].st === 'ok' ? r.et[e.k].data || '' : '').filter(Boolean).sort(); if (datas.length && noDia(datas[datas.length - 1], dia)) concDia++; }
    }
  }
  movDia.sort((a, b) => porTag(a.r, b.r));
  const okT = et.reduce((s, x) => s + x.ok, 0), apT = et.reduce((s, x) => s + x.aplic, 0);
  return { total: rs.length, conc, pend: rs.length - conc, concDia, et, movDia, fis: pct(okT, apT), etDia: et.reduce((s, x) => s + x.d, 0), mt: m === 'instr' ? null : metros(m, dia) };
}

/* ================= METROS, ROTAS E INFRAESTRUTURA ================= */
const meds = r => Object.entries(r.et || {}).filter(([k, v]) => k.startsWith('m_') && v && v.st === 'med').map(([k, v]) => ({ k, ...v, ...(porUn(r).includes('mont') && !v.e ? { e: 'mont' } : {}) })).sort((a, b) => (a.data || '').localeCompare(b.data || '') || a.at - b.at);
const medsEt = (r, k) => meds(r).filter(x => x.e === k);
const somaEt = (r, k, dia) => medsEt(r, k).reduce((a, x) => a + (dia ? (noDia(x.data, dia) ? nn(x.qtd) : 0) : nn(x.qtd)), 0);
const acimaP = (t, pv) => pv && t > pv + 0.05 ? ' — acima do previsto' : '';
const totT = (t, pv, un) => `total${pv ? '' : ' acumulado'}: ${fm(t)}${pv ? ' de ' + fm(pv) : ''} ${un}${acimaP(t, pv)}`;
const ehDia = (e, r) => !!e.dia || porUn(r).includes(e.k);
const unE = (e, r) => e.un || (e.dia ? 'm' : 'un');
const nomeUn = (e, r) => e.k === 'sup' ? 'Suportes' : /poste/i.test(r.ref.tipo || '') ? 'Postes' : /placa/i.test(r.ref.tipo || '') ? 'Placas' : /haste/i.test(r.ref.tipo || '') ? 'Hastes' : 'Unidades';
/* Previsto da etapa: suportes não têm previsto na lista */
const pvE = (e, r) => e.un === 'un' && e.dia ? 0 : prevM(r);
const prevM = r => r.mod === 'cabos' ? nn(r.ref.comp) : r.mod === 'infra' ? nn(r.ref.comp) : ['Fibra óptica', 'Malha de aterramento'].includes(r.ref.tipo) || porUn(r).length ? nn(r.ref.qtd) : 0;
const nn = v => { const x = num(v); return typeof x === 'number' ? x : 0; };
/* Metros de um item: cabo = comprimento lançado (ou o da lista); trecho = soma das medições, ou o comprimento montado */
function metrosItem(r, dia) {
  if (r.mod === 'cabos') { if (medsEt(r, 'lanc').length) return { m: somaEt(r, 'lanc'), d: dia ? somaEt(r, 'lanc', dia) : 0 }; const e = r.et.lanc; if (estado({}, e) !== 'ok') return { m: 0, d: 0 }; const m = nn(e.comp) || nn(r.ref.comp); return { m, d: dia && noDia(e.data, dia) ? m : 0 }; }
  if (r.mod === 'infra' || r.mod === 'equip') {
    if (porUn(r).includes('mont')) { const u = somaEt(r, 'mont') || (estado({}, r.et.mont) === 'ok' ? nn(r.ref.qtd) || 1 : 0); return { m: 0, d: 0, u, ud: dia ? somaEt(r, 'mont', dia) : 0 }; }
    const ms = meds(r).filter(x => !x.e);
    if (ms.length) { let m = 0, d = 0, u = 0, ud = 0; for (const x of ms) { const q = nn(x.qtd); if (x.un === 'un') { u += q; if (noDia(x.data, dia)) ud += q; } else { m += q; if (noDia(x.data, dia)) d += q; } } return { m, d, u, ud }; }
    if (r.ref.tipo === 'Banco de dutos') { const t = somaEt(r, 'eletr'), el = r.et.eletr || {}; if (t) return { m: t, d: dia ? somaEt(r, 'eletr', dia) : 0, u: 0, ud: 0 }; if (estado({}, el) !== 'ok') return { m: 0, d: 0, u: 0, ud: 0 }; const m = nn(el.comp) || nn(r.ref.comp); return { m, d: dia && noDia(el.data, dia) ? m : 0, u: 0, ud: 0 }; }
    const e = r.et.mont; if (estado({}, e) !== 'ok') return { m: 0, d: 0, u: 0, ud: 0 };
    if (r.mod === 'equip') { const u = nn(r.ref.qtd) || 1; return { m: 0, d: 0, u, ud: dia && noDia(e.data, dia) ? u : 0 }; }
    const m = nn(e.comp) || nn(r.ref.comp); return { m, d: dia && noDia(e.data, dia) ? m : 0, u: 0, ud: 0 };
  }
  return { m: 0, d: 0 };
}
function metros(m, dia) {
  const o = { prev: 0, feito: 0, dia: 0, un: 0, unDia: 0, semPrev: 0, mprev: 0, mfeito: 0, mdia: 0, mtipos: [] };
  for (const r of doMod(m)) { if (m === 'equip' && METROS_TIPO.includes(r.ref.tipo)) { const x = metrosItem(r, dia); o.mprev += nn(r.ref.qtd) || nn(r.ref.comp); o.mfeito += x.m || x.u || 0; o.mdia += x.d || x.ud || 0; const tn = r.ref.tipo.toLowerCase(); if (!o.mtipos.includes(tn)) o.mtipos.push(tn); continue; } const p = m === 'equip' ? nn(r.ref.qtd) || 1 : nn(r.ref.comp); o.prev += p; if (!p) o.semPrev++; const x = metrosItem(r, dia); o.feito += x.m; o.dia += x.d; o.un += x.u || 0; o.unDia += x.ud || 0; }
  return o;
}
const fm = v => fmt(Math.round(v * 10) / 10, 1);
/* Sistema do banco de dutos conforme a disciplina do cabo: a numeração S-xx-xx se repete entre os documentos */
const sisCabo = c => /fibra/i.test(c.ref.disc || '') ? 'FO' : /instrum|autom/i.test(c.ref.disc || '') ? 'IG' : /cftv/i.test((c.ref.disc || '') + ' ' + (c.ref.destino || '')) ? 'CFTV' : 'EA';
const idTrecho = (c, p) => { if (p.tipo !== 'Banco de dutos') return 'infra:' + p.t; const n = 'infra:BD-' + sisCabo(c) + '-' + p.t, n2 = 'infra:' + normTag(bdTag(sisCabo(c), p.t)); if (!vivo(S.recs.get(n)) && vivo(S.recs.get(n2))) return n2; return vivo(S.recs.get(n)) || !vivo(S.recs.get('infra:' + p.t)) ? n : 'infra:' + p.t; };
/* Trechos da rota de um cabo: S-xx-xx banco de dutos, EC-... eletrocalha, ELE-xx eletroduto; "ELETRODUTO" sem número = eletroduto exposto sem identificação */
function partesRota(rota) {
  return String(rota || '').split('/').map(x => normTag(x)).filter(Boolean).map(t =>
    /^S-\d+-\d+$/.test(t) ? { t, tipo: 'Banco de dutos' } : /^EC-/.test(t) ? { t, tipo: 'Eletrocalha' } : /^ELE-\d+/.test(t) ? { t, tipo: 'Eletroduto' } : t === 'ELETRODUTO' ? { t, tipo: 'exposto' } : null).filter(Boolean);
}
function situacaoRota(r) {
  const ps = partesRota(r.ref.rota); if (!ps.length) return null;
  const itens = ps.map(p => { if (p.tipo === 'exposto') return { ...p, k: 'exp' }; const ir = S.recs.get(idTrecho(r, p)); if (vivo(ir)) p = { ...p, t: ir.ref.tag }; const st = vivo(ir) ? status(ir) : null; return { ...p, id: vivo(ir) ? ir.id : '', k: !st ? 'nc' : st.k === 'ok' ? 'ok' : 'pend' }; });
  return { itens, liberada: itens.every(x => x.k === 'ok' || x.k === 'exp'), temExp: itens.some(x => x.k === 'exp') };
}
/* Dica de N/A: a lista ou o tipo indicam N/A, mas a etapa fica pendente até alguém confirmar na obra */
const dicaNA = (obs, at, by) => ({ st: '', sug: String(obs || '').replace(/^N\/A automático:\s*/, ''), at, by });
function aplicaNaTipo(r, now, quem) {
  const na = ((MODS[r.mod] || {}).naTipo || {})[r.ref.tipo] || {};
  for (const [k, obs] of Object.entries(na)) if (!r.et[k]) r.et[k] = dicaNA(obs, now, quem);
}
/* Cria os trechos identificados a partir das rotas da lista de cabos (sem apagar nada) */
function gerarTrechos() {
  const now = Date.now(), mud = [], usos = {};
  for (const c of doMod('cabos')) for (const p of partesRota(c.ref.rota)) if (p.tipo !== 'exposto') { const bd = p.tipo === 'Banco de dutos', t = bd ? 'BD-' + sisCabo(c) + '-' + p.t : p.t; usos[t] = usos[t] || { tipo: p.tipo, n: 0, tag: bd ? bdTag(sisCabo(c), p.t) : p.t }; usos[t].n++; }
  for (const [t, u] of Object.entries(usos)) {
    const id = 'infra:' + t, old = S.recs.get(id); if (vivo(old) || (u.tag !== t && vivo(S.recs.get('infra:' + normTag(u.tag))))) continue;
    const r = { id, mod: 'infra', ref: { tag: u.tag, tipo: u.tipo, doc: 'Rotas da lista de cabos' }, refAt: now, et: old ? old.et : {}, upd: now, dirty: 1 };
    aplicaNaTipo(r, now, S.cfg.user); S.recs.set(id, r); mud.push(r);
  }
  if (mud.length) { persist(mud); agendaSync(); }
  return mud.length;
}
const cabosDoTrecho = t => { let m = /^BD-(EA|IG|CFTV|FO)-(S-\d+-\d+)$/.exec(t); if (!m) { const n = /^BD DE (ELET\/ILUM|INST|CFTV|FIBRA) (S-\d+-\d+)$/i.exec(String(t).toUpperCase()); if (n) m = [0, Object.keys(BDSIS).find(k => BDSIS[k] === n[1]), n[2]]; } return doMod('cabos').filter(c => partesRota(c.ref.rota).some(p => m ? p.t === m[2] && sisCabo(c) === m[1] : p.t === t)).sort(porTag); };
function proximoExp() { let n = 0; for (const r of doMod('infra')) { const m = /^EXP-(\d+)$/.exec(r.ref.tag); if (m) n = Math.max(n, +m[1]); } return 'EXP-' + String(n + 1).padStart(3, '0'); }

/* ================= TELAS ================= */
const V = $('#view');
/* ================= GRÁFICOS ================= */
const COR = { cabos: '#1d5fd1', instr: '#0f7a6c', infra: '#a4561a', equip: '#6a3fb0', ok: '#1f7a3a', and: '#c98a00', nini: '#c9c9c3', fail: '#c0261b', hoje: '#ffd600', ink: '#141414', mut: '#6b6b66', lin: '#e2e2dd' };
const dataMenos = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() - n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const diaCurto = d => { const x = new Date(d + 'T12:00:00'); return x.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '') + ' ' + brData(d).slice(0, 5); };
/* Situação dos itens: concluídos, em andamento, não iniciados e com teste reprovado */
function situacao(m) {
  const o = { ok: 0, and: 0, nini: 0, fail: 0 };
  for (const r of doMod(m)) { const st = status(r); if (st.k === 'ok') o.ok++; else if (st.k === 'fail') o.fail++; else if (st.ini) o.and++; else o.nini++; }
  return o;
}
/* Etapas concluídas por dia (pela data de execução), nos últimos n dias até "dia" */
function serie(m, dia, n = 7) {
  const M = MODS[m], cont = {}; for (let i = n - 1; i >= 0; i--) cont[dataMenos(fimP(dia), i)] = 0;
  if (m === 'infra') { for (const r of doMod(m)) { const ms = meds(r); if (ms.length) { for (const x of ms) if (x.un !== 'un' && x.data in cont) cont[x.data] += nn(x.qtd); } else { const e = r.et.mont; if (estado({}, e) === 'ok' && e.data in cont) cont[e.data] += nn(e.comp) || nn(r.ref.comp); } } return Object.entries(cont).map(([d, v]) => [d, Math.round(v * 10) / 10]); }
  for (const r of doMod(m)) for (const e of M.etapas) { const x = r.et[e.k]; if (estado(e, x) === 'ok' && x.data in cont) cont[x.data]++; }
  return Object.entries(cont);
}
function rosca(sit, tam = 112, rot = 'concluído') {
  const tot = sit.ok + sit.and + sit.nini + sit.fail, r = 46, c = 2 * Math.PI * r; let ac = 0;
  const seg = [['ok', COR.ok], ['and', COR.and], ['fail', COR.fail]].map(([k, cor]) => { const v = tot ? sit[k] / tot : 0, s = `<circle cx="56" cy="56" r="${r}" fill="none" stroke="${cor}" stroke-width="14" stroke-dasharray="${c * v} ${c}" stroke-dashoffset="${-c * ac}" transform="rotate(-90 56 56)"/>`; ac += v; return v ? s : ''; }).join('');
  const p = pct(sit.ok, tot);
  return `<svg class="rosca" viewBox="0 0 112 112" width="${tam}" height="${tam}" role="img" aria-label="${fmt(p)}% concluído"><circle cx="56" cy="56" r="${r}" fill="none" stroke="var(--con)" stroke-width="14"/>${seg}<text x="56" y="58" text-anchor="middle" font-size="23" font-weight="700" fill="var(--ink)">${Math.round(p)}%</text><text x="56" y="76" text-anchor="middle" font-size="10" fill="var(--mut)">${rot}</text></svg>`;
}
const legendaSit = sit => `<div class="leg">${[['ok', 'Concluídos'], ['and', 'Em andamento'], ['nini', 'Não iniciados'], ['fail', 'Teste reprovado']].filter(([k]) => k !== 'fail' || sit.fail).map(([k, l]) => `<span><i style="background:${COR[k]}"></i><b>${sit[k]}</b> ${l}</span>`).join('')}</div>`;
function barras(st, m) {
  return `<div class="leg leg-s"><span><i style="background:${COR[m]}"></i>Acumulado</span><span><i style="background:${COR.hoje}"></i>Executado no dia</span></div>` + st.et.map(x => {
    const a = pct(x.ok - x.d, x.aplic), h = pct(x.d, x.aplic);
    return `<div class="bar"><span>${esc(x.e.l)}</span><div class="trk" role="img" aria-label="${esc(x.e.l)}: ${x.ok} de ${x.aplic}, ${x.d} no dia"><i style="width:${a}%;background:${COR[m]}"></i><i style="width:${h}%;background:${COR.hoje}"></i></div><span class="num">${x.ok}/${x.aplic} · ${Math.round(pct(x.ok, x.aplic))}%</span></div>`;
  }).join('');
}
function colunas7(m, dia) {
  const s = serie(m, dia), mx = Math.max(1, ...s.map(x => x[1]));
  return `<div class="c7" role="img" aria-label="Etapas concluídas nos últimos 7 dias">${s.map(([d, v]) => `<div class="c7c${noDia(d, dia) ? ' hj' : ''}"><b>${v || ''}</b><i style="height:${Math.max(v ? 6 : 2, v / mx * 100)}%;background:${noDia(d, dia) ? COR.hoje : COR[m]}"></i><span>${esc(diaCurto(d).split(' ')[0])}</span></div>`).join('')}</div>`;
}

/* ================= RDO PARA E-MAIL =================
   HTML com estilos na própria linha e tabelas, para colar no corpo do e-mail (Outlook, Gmail, Mail do iPhone). */
/* ---------- Logo do relatório (enviado pelo administrador, sincronizado com a equipe) ---------- */
const logoRDO = () => { const r = S.recs.get('cfg:logo'); return vivo(r) && r.ref.logo ? { src: r.ref.logo, w: +r.ref.w || 200, h: +r.ref.h || 60 } : r && r.ref && r.ref._del ? null : S.logoPadrao || null; };
/* Logo padrão que acompanha o app (arquivo logo-rdo.png na pasta do app) */
async function carregarLogoPadrao() {
  try {
    const r = await fetch('logo-rdo.png'); if (!r.ok) return;
    const b = await r.blob(), src = await new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(b); });
    const img = new Image(); await new Promise(ok => { img.onload = ok; img.onerror = ok; img.src = src; });
    if (img.naturalWidth) S.logoPadrao = { src, w: img.naturalWidth, h: img.naturalHeight };
  } catch (e) {}
}
function lerLogo(file) {
  return new Promise((ok, ko) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let k = Math.min(1, 140 / img.naturalHeight, 520 / img.naturalWidth), dados, w, h;
      for (let t = 0; t < 4; t++) {
        w = Math.max(1, Math.round(img.naturalWidth * k)); h = Math.max(1, Math.round(img.naturalHeight * k));
        const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h);
        dados = c.toDataURL('image/png');
        if (dados.length > 42000) { g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); dados = c.toDataURL('image/jpeg', 0.9); }
        if (dados.length <= 42000) break; k *= 0.75;
      }
      ok({ logo: dados, w, h });
    };
    img.onerror = () => { URL.revokeObjectURL(url); ko(new Error('Não foi possível ler a imagem. Use PNG ou JPG.')); };
    img.src = url;
  });
}

/* RDO detalhado de vários dias: cada dia com as suas atividades, e o fechamento (pendências, pontos de atenção, panorama, testes, fotos) uma vez só */
function emailRDOx(dia) {
  const ds = ehPer(dia) && (S.rdo || {}).porDia !== false ? diasP(dia) : null;
  if (!ds || ds.length < 2) return emailRDO(dia);
  const ban = d => `<h2 style="font-family:Segoe UI,Arial,Helvetica,sans-serif;font-size:17px;margin:30px 0 8px;color:#fff;background:#1e5aa8;padding:8px 12px">Atividades do dia ${esc(brData(d))} (${esc(new Date(d + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long' }))})</h2>`;
  ADX = adxPara(dia);
  return emailRDO(dia, 'cab') + ds.map(d => ban(d) + emailRDO(d, 'dia')).join('') + emailRDO(dia, 'fim');
}
function emailRDO(dia, parte) {
  if (!parte) { ADX = adxPara(dia); }
  const ND = nd(dia), NDc = ND[0].toUpperCase() + ND.slice(1), DD = ehPer(dia) ? 'do período' : 'do dia';
  const F = 'font-family:Segoe UI,Arial,Helvetica,sans-serif;', P = `${F}font-size:13px;color:${COR.ink};`;
  const barra = (parts, h = 10) => `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;background:#ecece8"><tr>${parts.filter(([w]) => w > 0).map(([w, c]) => `<td width="${w.toFixed(1)}%" style="height:${h}px;line-height:${h}px;font-size:1px;background:${c}">&nbsp;</td>`).join('')}${parts.reduce((s, [w]) => s + w, 0) < 99.5 ? `<td style="height:${h}px;line-height:${h}px;font-size:1px">&nbsp;</td>` : ''}</tr></table>`;
  const th = t => `<th style="${F}font-size:11px;color:${COR.mut};text-align:left;font-weight:600;padding:6px 8px;border-bottom:2px solid ${COR.ink}">${t}</th>`;
  const thn = t => th(t).replace('text-align:left', 'text-align:right');
  const td = (t, x = '') => `<td style="${P}padding:6px 8px;border-bottom:1px solid ${COR.lin};vertical-align:middle;${x}">${t}</td>`;
  const tdn = (t, x = '') => td(t, 'text-align:right;white-space:nowrap;' + x);
  const h2 = (t, cor) => `<h2 style="${F}font-size:17px;margin:26px 0 8px;color:${cor || COR.ink};border-left:5px solid ${cor || COR.ink};padding-left:8px">${t}</h2>`;
  let out = parte === 'dia' || parte === 'fim' ? '' : `<div style="${P}max-width:720px">
  ${(() => { const L = logoRDO(), dt = `<b style="font-size:14px">${esc(rotStatus(dia))}</b>${emitidoRDO(dia) ? '<br>' + esc(emitidoRDO(dia)) : ''}`;
    return L ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border-bottom:4px solid ${COR.ink}"><tr><td style="padding:8px 14px 10px 0;width:1%;white-space:nowrap"><img src="${L.src}" alt="Logo" width="${Math.round(L.w * 46 / L.h)}" height="46" style="display:block;height:46px;width:auto"></td><td style="padding:8px 0 10px"><span style="${F}font-size:18px;font-weight:700;color:${COR.ink}">RDO · Elétrica e Instrumentação · ${esc(OBRA)}</span><br><span style="${F}color:${COR.mut};font-size:13px">${dt}</span></td></tr></table>`
    : `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;background:${COR.ink}"><tr><td style="padding:14px 16px"><span style="${F}display:inline-block;background:#ffe600;color:${COR.ink};font-weight:700;font-size:13px;padding:2px 8px;border-radius:3px">E&amp;I</span>
  <span style="${F}color:#fff;font-size:18px;font-weight:700;padding-left:8px">RDO · Elétrica e Instrumentação · ${esc(OBRA)}</span><br><span style="${F}color:#cfcfc8;font-size:13px">${dt}</span></td></tr></table>`; })()}`;
  if (parte === 'cab') return out;
  const pontosTags = tags => tags.map(t => { const x = ADX.naTag(t, ADX.p, F); return x ? `<p style="${F}font-size:12.5px;font-weight:700;margin:10px 0 0">${esc(t)}</p>${x}` : ''; }).join('');
  /* Resumo */
  const MS = modsAtivos(), larg = Math.floor(100 / MS.length) + '%';
  const linhaM = (m, mt) => !mt ? '' : m === 'equip' ? `<b>${fm(mt.un)}</b> de ${fm(mt.prev)} un montadas (${fmt(pct(mt.un, mt.prev), 0)}%)${acimaP(mt.un, mt.prev)}${mt.unDia ? ` · <b>+${fm(mt.unDia)} un</b> ${ND}` : ''}${mt.mprev ? ` · ${esc(mt.mtipos.join(' e '))}: <b>${fm(mt.mfeito)}</b> de ${fm(mt.mprev)} m${mt.mdia ? ` · <b>+${fm(mt.mdia)} m</b> ${ND}` : ''}` : ''}` : m === 'cabos' ? `<b>${fm(mt.feito)}</b> de ${fm(mt.prev)} m lançados (${fmt(pct(mt.feito, mt.prev), 0)}%)${acimaP(mt.feito, mt.prev)}${mt.dia ? ` · <b>+${fm(mt.dia)} m</b> ${ND}` : ''}` : `<b>${fm(mt.feito)} m</b> montados${mt.un ? ` · ${fm(mt.un)} un` : ''}${mt.prev ? ` de ${fm(mt.prev)} m previstos` : ''}${mt.dia || mt.unDia ? ` · <b>+${fm(mt.dia)} m${mt.unDia ? ` / +${fm(mt.unDia)} un` : ''}</b> ${ND}` : ''}`;
  if (parte !== 'fim') {
  /* Programação × executado */
  const LP = progP(dia).filter(x => ehEI(x.r.ref.disc) && acompOn(x.r) && x.st !== 'prog'), FA = foraAutoP(dia), FM = foraManualP(dia);
  if (!LP.length && !FM.length) out += h2('Programação × executado (E&amp;I)') + `<p style="${F}font-size:13px;margin:0 0 8px;background:#fff8c5;border:1px solid #e9d985;padding:8px 10px">${semsDoPeriodo(dia).length ? `Nenhuma atividade de E&amp;I programada ${DD}.` : `Sem programação semanal importada: o avanço ${DD} foi registrado sem comparação com o programado.`}${FA.length ? '' : ' Sem avanço de atividades fora da programação.'}</p>`;
  if (LP.length || FM.length) {
    const AP = aderencia(LP), corA = AP.pAtiv >= 80 ? COR_A.ok : AP.pAtiv >= 50 ? COR_A.parc : COR_A.nao;
    out += h2('Programação × executado (E&amp;I)');
    if (LP.length) out += `${AP.n ? `<p style="${F}font-size:13px;margin:0 0 8px">Aderência ${DD}: <b style="color:${corA};font-size:16px">${Math.round(AP.pAtiv)}%</b> das atividades (${AP.ok} atendidas, ${AP.parc} parciais, ${AP.nao} não atendidas) · <b>${Math.round(AP.pQtd)}%</b> das quantidades programadas</p>` : ''}
    <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr>${th('Atividade programada')}${thn('Prog.')}${thn('Real')}${th('Un')}${th('Situação')}</tr>${LP.map(x => `<tr>${td(`${esc(x.r.ref.atividade)}<br><span style="font-size:11px;color:${COR.mut}">${esc(x.per ? [x.r.ref.desc, rotPrio(x)].filter(Boolean).join(' · ') : [x.r.ref.pai, x.r.ref.disc].filter(Boolean).join(' · '))}</span>${(x.st === 'nao' || x.st === 'parc') && motP(x.r, dia) ? `<br><span style="font-size:12px;color:#8a1c12"><b>Motivo:</b> ${esc(motP(x.r, dia))}</span>` : ''}${detH(x)}`)}${tdn(x.per ? (x.meta ? fm(x.meta) + '<br><span style="font-size:11px">meta</span>' : '—') : fm(x.prev))}${tdn(`<b>${fm(x.real)}</b>`)}${td(esc(x.r.ref.un || x.un || ''))}${td(`<b style="color:${COR_A[x.st]}">${x.per ? esc(linhaAtiv(x).txt) : (x.st === 'rep' ? linhaAtiv(x).txt : TXT_A[x.st])}</b>`, x.per ? '' : 'white-space:nowrap')}</tr>`).join('')}</table>`;
    { const MXd = mesclaAv(dadosRDO(dia)); if (MXd.n) out += `<p style="${F}font-size:13px;font-weight:700;margin:14px 0 0">Atividades não programadas · ${MXd.n}</p>` + npEmailHTML(MXd, it => ADX.naTag(it.tag, ADX.p, F)); }
  }
  { const Dx = dadosRDO(dia);
    if ((Dx.av || []).length) out += `<p style="${F}font-size:13px;margin:10px 0 4px">${Dx.av.map(a => `Avanço <b>${esc(a.g)}</b> (programação): dia <b style="color:#1e5aa8">${fmt(a.dia, 1)}%</b> · acumulado <b style="color:#1e5aa8">${fmt(a.acum, 1)}%</b>`).join(' &nbsp;|&nbsp; ')}</p>`;
    const npDia = G => G.NP.length ? `<p style="${F}font-size:13px;font-weight:700;margin:14px 0 0">Atividades não programadas (${esc(G.g)}) · ${G.NP.length}</p><table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr>${th('Atividade')}${thn('Qtd')}${th('Avanço')}</tr>${G.NP.map(x => `<tr>${td(`${esc(x.l)}${x.obs ? `<br><span style="font-size:11px;color:${COR.mut}">${esc(x.obs)}</span>` : ''}`)}${tdn(esc(x.qt))}${td(`<b style="color:${COR_A[x.st]}">${esc(x.av)}</b>`)}</tr>`).join('')}</table>` : '';
    for (const G of Dx.outras || []) out += (G.L.length ? h2(`Programação × executado (${esc(G.g)})`, '#7a7a72') + `<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr>${th('Atividade programada')}${thn('Meta / Prog.')}${thn('Real')}${th('Un')}${th('Situação')}</tr>${G.L.map(x => `<tr>${td(`${esc(x.l)}${x.per && rotPrio(x) ? `<br><span style="font-size:11px;color:${COR.mut}">${rotPrio(x)}</span>` : ''}${x.mot ? `<br><span style="font-size:12px;color:#8a1c12"><b>Motivo:</b> ${esc(x.mot)}</span>` : ''}${detH(x)}`)}${tdn(x.per ? (x.meta ? fm(x.meta) : '—') : fm(x.prev))}${tdn(`<b>${fm(x.real)}</b>`)}${td(esc(x.un))}${td(`<b style="color:${COR_A[x.st]}">${esc(x.txt)}</b>`)}</tr>`).join('')}</table>` : '') + npDia(G);
    if ((Dx.base || []).length) out += `<p style="${F}font-size:12px;color:${COR.mut};margin:6px 0 0">Programação base: ${esc(Dx.base.join(' + '))}</p>`; }
  /* Por atividade */
  for (const m of MS) {
    const s = stats(m, dia), M = MODS[m];
    out += h2(M.nome, COR[m]);
    if (s.mt) out += `<p style="${F}font-size:13px;margin:0 0 8px">${linhaM(m, s.mt)}</p>`;
    if (m === 'infra') {
      const prod = []; for (const r of doMod('infra')) for (const x of meds(r)) if (noDia(x.data, dia)) prod.push([r, x]);
      if (prod.length) out += `<p style="${F}font-size:13px;font-weight:700;margin:6px 0 4px">Produção ${DD}</p><table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-bottom:10px"><tr>${th('Trecho')}${th('Tipo / dimensão / local')}${thn('Quantidade')}${th('Obs.')}</tr>${prod.map(([r, x]) => `<tr>${td(`<b>${esc(r.ref.tag)}</b>`, 'white-space:nowrap')}${td(esc(M.sub(r.ref)), `font-size:12px;color:${COR.mut}`)}${tdn(`${esc(fm(nn(x.qtd)))} ${esc(x.un || 'm')}`)}${td(esc(x.obs || ''))}</tr>`).join('')}</table>`;
    }
    out += `<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr>${th('Etapa')}${thn(ehPer(dia) ? 'Período' : 'Dia')}${thn('Acum.')}${thn('Prev.')}${thn('%')}${th('Avanço')}</tr>
    ${s.et.map(x => `<tr>${td(esc(x.e.l), x.d ? 'font-weight:700' : '')}${tdn(x.d ? `<b>${x.d}</b>` : '–')}${tdn(x.ok)}${tdn(x.aplic)}${tdn(fmt(pct(x.ok, x.aplic), 0) + '%')}${td(barra([[pct(x.ok, x.aplic), COR[m]]]), 'width:28%')}</tr>`).join('')}</table>`;
    if (s.movDia.length) {
      const lim = 40;
      out += `<p style="${F}font-size:13px;font-weight:700;margin:14px 0 4px">Executado ${ND} · ${s.movDia.length} ${M.ums}</p>
      <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr>${th('TAG')}${th(m === 'cabos' ? 'DE → PARA' : 'Descrição')}${th(`Etapas ${ND}`)}${th('Situação')}</tr>
      ${s.movDia.slice(0, lim).map(v => `<tr>${td(`<b>${esc(v.r.ref.tag)}</b>`, 'white-space:nowrap')}${td(esc(m === 'cabos' ? `${v.r.ref.origem || '?'} → ${v.r.ref.destino || '?'}${v.r.ref.formacao ? ' · ' + v.r.ref.formacao : ''}` : m === 'infra' ? M.sub(v.r.ref) : (v.r.ref.tipo || '')), `font-size:12px;color:${COR.mut}`)}${td(esc(descMov(v)))}${td(v.st.k === 'ok' ? `<b style="color:${COR.ok}">Concluído</b>` : `${v.st.n}/${v.st.tot}`, 'white-space:nowrap')}</tr>`).join('')}</table>
      ${s.movDia.length > lim ? `<p style="${F}font-size:12px;color:${COR.mut}">… e mais ${s.movDia.length - lim} ${M.ums}.</p>` : ''}${pontosTags(s.movDia.slice(0, lim).map(v => v.r.ref.tag))}`;
    } else out += `<p style="${F}font-size:13px;color:${COR.mut};margin:10px 0 0">Sem avanço registrado ${ND}.</p>`;
  }
  }
  if (parte === 'dia') return out;
  out += relEmailHTML(dia);
  /* Panorama geral e testes: rosca, como no Início (o que entra é escolhido na tela do RDO) */
  { const PG = panF(panGrupos()), PT = panF(panTestes(dia));
    if (PG.length) out += h2(`Panorama geral da obra · acumulado até ${brData(dia).slice(0, 5)}`) + cardsRoscaEmail(PG);
    if (PT.length) out += h2('Testes e calibrações') + cardsRoscaEmail(PT.map(g => ({ ...g, nome: 'Resultado geral' }))) + tabTestesEmail(PT[0]); }
  /* Pendências */
  const RP = resumoP(dia);
  if (RP.ps.length) {
    out += h2('Pendências', COR.fail);
    out += `<p style="${F}font-size:13px;margin:0 0 8px"><b style="color:${COR.fail}">${RP.ab.length} abertas</b> (${PEND.prior.map(p => `${RP.porP[p]} ${p.toLowerCase()}`).join(', ')}) · ${RP.co.length} concluídas · ${ND}: ${RP.novas} novas e ${RP.fechadas} concluídas${RP.atrasadas ? ` · <b style="color:${COR.fail}">${RP.atrasadas} com prazo vencido</b>` : ''}</p>`;
    const lim = 25, ordP = p => PEND.prior.indexOf(p || 'Média'), ab = [...RP.ab].sort((a, b) => ordP(a.ref.prioridade) - ordP(b.ref.prioridade) || (a.ref.abertura || '').localeCompare(b.ref.abertura || ''));
    if (ab.length) out += `<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr>${th('Prior.')}${th('Pendência')}${th('TAG')}${th('Resp.')}${thn('Dias')}</tr>${ab.slice(0, lim).map(r => `<tr>${td(`<b style="color:${COR_P[r.ref.prioridade || 'Média']}">${esc(r.ref.prioridade || 'Média')}</b>`, 'white-space:nowrap')}${td(esc(r.ref.titulo || ''))}${td(esc(r.ref.tag || ''), 'white-space:nowrap')}${td(esc(r.ref.responsavel || ''), `font-size:12px;color:${COR.mut}`)}${tdn(diasEntre(r.ref.abertura, fimP(dia)))}</tr>`).join('')}</table>${ab.length > lim ? `<p style="${F}font-size:12px;color:${COR.mut}">… e mais ${ab.length - lim} pendências abertas.</p>` : ''}`;
  }
  /* Últimos 7 dias */
  out += h2('Ritmo dos últimos 7 dias · etapas concluídas por dia');
  const MR = MS.filter(m => m !== 'infra'), SR = MR.map(m => serie(m, dia)), mx = Math.max(1, ...SR[0].map((x, i) => SR.reduce((t, sr) => t + sr[i][1], 0)));
  out += `<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">${SR[0].map(([d], i) => `<tr>${td(esc(diaCurto(d)), `white-space:nowrap;width:90px;${noDia(d, dia) ? 'font-weight:700' : ''}`)}${td(barra(MR.map((m, j) => [SR[j][i][1] / mx * 100, COR[m]]), 12))}${tdn(MR.map((m, j) => `<span style="color:${COR[m]}">${SR[j][i][1]}</span>`).join(' + '), 'width:90px')}</tr>`).join('')}</table>
  <p style="${F}font-size:12px;color:${COR.mut};margin:6px 0 0">${MR.map(m => `<span style="color:${COR[m]}">■</span> ${MODS[m].nome}`).join(' &nbsp; ')}</p>
  ${ADX.orfHTML(ADX.p, F, n => `<p style="${F}font-size:13px;font-weight:700;margin:20px 0 0;border-left:5px solid #141414;padding-left:8px">Atividades não programadas · com ponto de atenção <span style="font-weight:400;color:${COR.mut}">· ${n}</span></p>`)}${atenBoxGeral(ADX.geral, ADX.p, F, ehPer(ADX.p) ? 'no período' : 'hoje', ADX.st.inline.size)}
  ${(n => n ? `<p style="margin:10px 0;font:13px Arial;color:#0f2a4a">📷 ${fotosLinha(n)}</p>` : '')((F2 => F2.ger.length + F2.at.length)(fotosRDO(dia, atenDoPeriodo(dia))))}
  <p style="${F}font-size:11px;color:${COR.mut};margin:22px 0 0;border-top:1px solid ${COR.lin};padding-top:8px">Gerado pelo app Controle de Obra · ${esc(OBRA)} · ${esc(new Date().toLocaleString('pt-BR'))}${S.cfg.user ? ' · ' + esc(S.cfg.user) : ''}</p></div>`;
  return out;
}
const hojeDe = ts => { const d = new Date(ts); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/* Observação de etapa sem as anotações automáticas do app */
const limpaObs = o => String(o || '').split(/\s*·\s*/).filter(x => x && !/^(via mensagem|convertido|importado)/i.test(x)).join(' · ');
/* Cabeçalho: o RDO é do dia das atividades (muitas vezes emitido no dia seguinte) */
const rotDiaRDO = d => `Status das atividades do dia ${brData(d)} (${new Date(d + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long' })})`;
const rotStatus = p => { if (!ehPer(p)) return rotDiaRDO(p); const ds = diasP(p); if (!ds) return `Status geral das atividades até ${brData(fimP(p))}`; const seq = ds.every((d, i) => !i || dataMenos(d, 1) === ds[i - 1]); return seq ? `Status das atividades de ${dm(ds[0])} a ${brData(ds[ds.length - 1])}` : `Status das atividades nos dias ${rotP(p)}`; };
const rotStatusSem = W => `Status das atividades da semana ${W.rot} (${dm(W.dias[0])} a ${brData(W.dias[W.dias.length - 1])})`;
const emitidoRDO = d => fimP(d) !== hoje() ? `Emitido em ${brData(hoje())}` : '';
const assuntoRDO = dia => `RDO E&I - ${OBRA} - ${rotP(dia)}`;
const assuntoRel = (dia, D) => D && D.semana ? `RDO semanal E&I - ${OBRA} - ${D.semana.rot} (${brData(D.semana.dias[0]).slice(0, 5)} a ${brData(D.semana.dias[D.semana.dias.length - 1])})` : assuntoRDO(dia);
async function copiarRico(html, txt, el) {
  try {
    if (!window.ClipboardItem || !navigator.clipboard || !navigator.clipboard.write) throw new Error('sem ClipboardItem');
    await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([txt], { type: 'text/plain' }) })]);
    return true;
  } catch (e) {
    const sel = getSelection(), rg = document.createRange(); rg.selectNodeContents(el); sel.removeAllRanges(); sel.addRange(rg);
    let ok = false; try { ok = document.execCommand('copy'); } catch (x) {}
    if (ok) sel.removeAllRanges();
    return ok;
  }
}

/* ---------- Testes e calibrações ---------- */
const TESTES = [
  { l: 'Calibração de instrumentos', m: 'instr', k: 'calib' },
  { l: 'Teste de cabos', m: 'cabos', k: 'teste', f: r => r.ref.disc !== 'Fibra óptica' },
  { l: 'Teste de fibra óptica', m: 'cabos', k: 'teste', f: r => r.ref.disc === 'Fibra óptica', opc: 1 },
  { l: 'Teste de tubing', m: 'instr', k: 'ttub' },
  { l: 'Teste de malha', m: 'instr', k: 'tmalha' },
  { l: 'Teste / energização de equipamentos', m: 'equip', k: 'teste', opc: 1 }
];
function testes(dia) {
  return TESTES.map(t => { const et = MODS[t.m].etapas.find(e => e.k === t.k), o = { ...t, aprov: 0, reprov: 0, anal: 0, pend: 0, tot: 0, dia: 0 };
    for (const r of doMod(t.m)) { if (t.f && !t.f(r)) continue; const x = r.et[t.k], s = estado(et, x); if (s === 'na') continue; o.tot++;
      if (s === 'ok') o.aprov++; else if (s === 'fail') o.reprov++; else if (s === 'and') o.anal++; else o.pend++;
      if (x && x.st === 'ok' && noDia(x.data, dia)) o.dia++; }
    return o; }).filter(o => o.tot || !o.opc);
}
const COR_T = { aprov: '#1f7a3a', reprov: '#c0261b', anal: '#c98a00', pend: '#c9c9c3' };
/* Panorama geral (acumulado) por atividade: o mesmo do Início */
function panGrupos() {
  return GRUPOS.map(g => {
    const rs = doGrupo(g); if (!rs.length) return null;
    const sit = porEtapa(g) ? sitEtapas(rs) : sitLista(rs); let ex = '';
    if (g.k === 'cabos') { const mt = metros('cabos'); ex = `${fm(mt.feito)} de ${fm(mt.prev)} m lançados (${Math.round(pct(mt.feito, mt.prev))}%)`; }
    else if (g.k === 'instr') { const e = MODS.instr.etapas[0]; let ok = 0, ap = 0; for (const r of rs) { const s = estado(e, r.et.calib); if (s !== 'na') ap++; if (s === 'ok') ok++; } ex = `Calibrados: ${ok} de ${ap}`; }
    else if (g.k === 'ilum') { const ps = rs.filter(r => r.ref.tipo === 'Poste de iluminação'), ls = rs.filter(r => r.ref.tipo === 'Luminárias'); let lu = 0, lp = 0; for (const r of ls) { const q = nn(r.ref.qtd), x = r.et.lum || {}; lp += q; lu += estado({}, x) === 'ok' ? q : Math.min(q, nn(x.un)); }
      ex = [ps.length ? `Postes de iluminação: ${ps.filter(r => status(r).k === 'ok').length} de ${ps.length} concluídos` : '', ls.length ? `Luminárias instaladas (abrigos e urbana): ${fm(lu)} de ${fm(lp)}` : ''].filter(Boolean).join(' · '); }
    else if (g.k === 'infra') { const mt = metros('infra'); ex = `${fm(mt.feito)} m montados${mt.prev ? ` de ${fm(mt.prev)} m previstos` : ''}`; }
    else if (g.k === 'eletroc') ex = rs.map(r => ets(r).map(e => { const x = r.et[e.k] || {}, z = estado(e, x), n = cE(e, r).replace(/ \(.*\)$/, ''), dt = v => v ? brData(v).slice(0, 5) : ''; return z === 'ok' ? `✓ ${n} (concluída em ${dt(x.data) || '—'})` : z === 'na' ? `N/A ${n}` : z === 'fail' ? `✗ ${n} (reprovada)` : z ? `» ${n} (em andamento${x.ini ? ' desde ' + dt(x.ini) : ''})` : `○ ${n} (não iniciada)`; }).join(' · ')).join(' | ');
    else ex = rs.slice(0, 5).map(r => { const q = nn(r.ref.qtd), st = status(r), t = r.ref.tipo && r.ref.tipo !== 'Outro' ? r.ref.tipo.replace(/ de aterramento| de inspeção/, '').replace('Caixa / poço', 'Poços de inspeção') : r.ref.tag; if (q > 1) { const u = metrosItem(r).u || 0; return `${t}: ${fm(u)} de ${fm(q)}${u > q + 0.05 ? ' (acima do previsto)' : ''}`; } return `${t}: ${st.k === 'ok' ? 'concluído' : st.ini ? 'em andamento' : 'pendente'}`; }).join(' · ') + (rs.length > 5 ? ` · e mais ${rs.length - 5}` : '');
    return { ...g, sit, tot: porEtapa(g) ? sit.ok + sit.and + sit.nini + sit.fail : rs.length, etp: porEtapa(g), ex };
  }).filter(Boolean);
}
function panTestes(p) { const T = testes(p).filter(t => t.tot); if (!T.length) return []; const sit = { ok: 0, and: 0, fail: 0, nini: 0 }; let dia = 0; for (const t of T) { sit.ok += t.aprov; sit.and += t.anal; sit.fail += t.reprov; sit.nini += t.pend; dia += t.dia; } const tot = sit.ok + sit.and + sit.fail + sit.nini;
  return [{ k: 'testes', nome: 'Testes e calibrações', curto: 'Testes e calibrações', cor: '#57574f', sit, tot, rot: 'aprovado', teste: 1, dia, T, ex: `${sit.ok + sit.and + sit.fail} de ${tot} executados${dia ? ` · ${dia} ${nd(p)}` : ''}` }]; }
/* Tabela por teste, abaixo da rosca única (e-mail) */
function tabTestesEmail(g) {
  const F = 'font-family:Segoe UI,Arial,Helvetica,sans-serif;', MU = '#6b6b66', LIN = '#e3e3de';
  const th = (t, r) => `<th style="${F}font-size:11px;color:${MU};text-align:${r ? 'right' : 'left'};font-weight:600;padding:6px 8px;border-bottom:2px solid #141414">${t}</th>`;
  const td = (t, x = '') => `<td style="${F}font-size:13px;color:#141414;padding:6px 8px;border-bottom:1px solid ${LIN};${x}">${t}</td>`, tn = (t, c) => td(t, `text-align:right;white-space:nowrap;${c ? 'color:' + c + ';' : ''}`);
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:4px 5px 0;width:calc(100% - 10px)"><tr>${th('Teste')}${th('Aprov.', 1)}${th('Em análise', 1)}${th('Reprov.', 1)}${th('A executar', 1)}${th('%', 1)}</tr>${g.T.map(t => `<tr>${td(esc(t.l))}${tn(t.aprov, COR.ok)}${tn(t.anal, COR.and)}${tn(t.reprov ? `<b>${t.reprov}</b>` : '–', COR.fail)}${tn(t.pend)}${tn(Math.round(pct(t.aprov, t.tot)) + '%')}</tr>`).join('')}</table>`;
}
const pdfTabTestes = (doc, g, y, M) => { doc.autoTable({ ...AT, startY: y, margin: { left: M, right: M }, head: T([['Teste', 'Aprov.', 'Em análise', 'Reprov.', 'A executar', '%']]), body: T(g.T.map(t => [t.l, t.aprov, t.anal, t.reprov || '-', t.pend, Math.round(pct(t.aprov, t.tot)) + '%'])), columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' } } }); return doc.lastAutoTable.finalY + 6; };
/* Escolha do que entra no RDO (gráficos de rosca): todos, só os escolhidos ou nenhum; vale para o enxuto e o detalhado */
const panCfg = () => S.cfg.rdoPan || { modo: 'todos', sel: [] };
const panOn = k => { const c = panCfg(); return c.modo === 'todos' || (c.modo === 'esc' && c.sel.includes(k)); };
const panF = L => (L || []).filter(g => panOn(g.k));
const linhasRosca = g => g.teste ? [[COR.ok, g.sit.ok, 'aprovados'], [COR.and, g.sit.and, 'em análise'], [COR.fail, g.sit.fail, 'reprovados'], ['#c9c9c3', g.sit.nini, 'a executar']] : g.etp ? [[COR.ok, g.sit.ok, g.sit.ok === 1 ? 'etapa concluída' : 'etapas concluídas'], [COR.and, g.sit.and, 'em andamento'], ['#c9c9c3', g.sit.nini, g.sit.nini === 1 ? 'não iniciada' : 'não iniciadas']] : [[COR.ok, g.sit.ok, g.sit.ok === 1 ? 'concluído' : 'concluídos'], [COR.and, g.sit.and, 'em andamento'], ['#c9c9c3', g.sit.nini, g.sit.nini === 1 ? 'não iniciado' : 'não iniciados'], ...(g.sit.fail ? [[COR.fail, g.sit.fail, 'teste reprovado']] : [])];
function cardsRoscaEmail(L) {
  const F = 'font-family:Segoe UI,Arial,Helvetica,sans-serif;', MU = '#6b6b66', LIN = '#e3e3de';
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr>${L.map((g, i) => { const ult = i === L.length - 1 && L.length % 2; return `${i && i % 2 === 0 ? '</tr><tr>' : ''}<td width="${ult ? 100 : 50}%"${ult ? ' colspan="2"' : ''} style="vertical-align:top;padding:5px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border:1px solid ${LIN};border-top:4px solid ${g.cor}"><tr><td style="${F}padding:10px 12px 4px;font-size:14px;font-weight:700;color:${g.cor}" colspan="2">${esc(g.nome)}</td></tr><tr><td style="padding:0 0 0 12px;width:92px"><img src="${roscaPNG(g.sit, 180, g.rot || 'concluído')}" width="88" height="88" alt="${Math.round(pct(g.sit.ok, g.tot))}% ${g.rot || 'concluído'}" style="display:block"></td><td style="${F}font-size:12px;line-height:1.7;padding:0 10px">${linhasRosca(g).map(([c, n, l]) => `<span style="color:${c}">■</span> <b>${n}</b> ${l}`).join('<br>')}<br><span style="color:${MU}">${g.tot} ${g.etp ? 'etapas' : 'no total'}</span></td></tr><tr><td colspan="2" style="${F}font-size:12px;padding:6px 12px 10px;border-top:1px solid ${LIN}">${esc(g.ex)}</td></tr></table></td>`; }).join('')}</tr></table>`;
}
function pdfRoscas(doc, L, y, M, W, novaPag) {
  const cw = (W - 2 * M) / 2;
  L.forEach((g, i) => { const cx = M + (i % 2) * cw, c = g.cor.match(/\w\w/g).map(h => parseInt(h, 16)); if (i % 2 === 0 && i) y += 34; if (i % 2 === 0 && y > 236) { y = novaPag(); } doc.setDrawColor(...c); doc.setLineWidth(1); doc.line(cx + 1, y, cx + cw - 2, y); doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(...c); doc.text(pdfTxt(g.nome), cx + 2, y + 5); doc.setTextColor(0); try { doc.addImage(roscaPNG(g.sit, 180, g.rot || 'concluído'), 'PNG', cx + 2, y + 7, 20, 20); } catch (e) {} doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.text([...linhasRosca(g).map(([, n, l]) => `${n} ${l}`), `${g.tot} ${g.etp ? 'etapas' : 'no total'}`].map(pdfTxt), cx + 25, y + 11); doc.setTextColor(90); doc.text(doc.splitTextToSize(pdfTxt(g.ex), cw - 6).slice(0, 2), cx + 2, y + 32); doc.setTextColor(0); });
  return y + 42;
}
/* Testes no mesmo formato do panorama: rosca (aprovado / em análise / reprovado / a executar) */
const sitT = t => ({ ok: t.aprov, and: t.anal, fail: t.reprov, nini: t.pend });
const COR_TST = { 'Calibração de instrumentos': '#1f7a6d', 'Teste de cabos': '#2557d6', 'Teste de fibra óptica': '#0e7490', 'Teste de tubing': '#4b7a1f', 'Teste de malha': '#7a4fb0', 'Teste / energização de equipamentos': '#6b3fb5' };
const CURTO_T = { 'Calibração de instrumentos': 'Calibração', 'Teste de cabos': 'Teste de cabos', 'Teste de fibra óptica': 'Teste de fibra', 'Teste de tubing': 'Teste de tubing', 'Teste de malha': 'Teste de malha', 'Teste / energização de equipamentos': 'Energização' };
function tileTestes() {
  const g = panTestes(hoje())[0]; if (!g) return '';
  return `<button type="button" class="tile" data-tsts style="--mc:${g.cor}"><b class="tn">Testes e calibrações</b><span class="tr">${rosca(g.sit, 58, 'aprovado')}<span class="tx"><b>${g.sit.ok + g.sit.and + g.sit.fail}</b> de ${g.tot} exec.<br><span style="color:${COR.and}">${g.sit.and} em análise</span><br>${g.sit.fail ? `<span style="color:${COR.fail};font-weight:700">${g.sit.fail} reprovado(s)</span>` : `<span class="note">${g.dia ? '+' + g.dia + ' hoje' : 'nenhum reprovado'}</span>`}</span></span></button>`;
}
/* Ao tocar na rosca dos testes: lista por teste; tocar num teste abre os itens com o teste pendente ou reprovado */
function abrirTestes() {
  const d = hoje(), T = testes(d).filter(t => t.tot);
  modal(`<h3>Testes e calibrações</h3><p class="sub" style="margin:0 0 6px">Toque num teste para ver os itens que faltam (pendentes, em análise ou reprovados).</p>
  <div class="leg leg-s"><span><i style="background:${COR_T.aprov}"></i>Aprovado</span><span><i style="background:${COR_T.anal}"></i>Em análise</span><span><i style="background:${COR_T.reprov}"></i>Reprovado</span><span><i style="background:${COR_T.pend}"></i>A executar</span></div>
  ${T.map((t, i) => `<button type="button" class="tst" data-ti="${i}" style="all:unset;box-sizing:border-box;display:block;width:100%;cursor:pointer;padding:10px 0;border-bottom:1px solid var(--con)"><div class="row" style="justify-content:space-between;margin:0"><b>${esc(t.l)}</b><span class="note">${t.aprov + t.reprov + t.anal} de ${t.tot} executados${t.dia ? ` · <b style="color:var(--ink)">+${t.dia} hoje</b>` : ''}</span></div>
   <div class="trk" style="margin:6px 0" role="img" aria-label="${esc(t.l)}: ${t.aprov} aprovados, ${t.anal} em análise, ${t.reprov} reprovados, ${t.pend} a executar">${['aprov', 'anal', 'reprov'].map(k => `<i style="width:${pct(t[k], t.tot)}%;background:${COR_T[k]}"></i>`).join('')}</div>
   <div class="row" style="justify-content:space-between;margin:0;font-size:14px"><span><b style="color:${COR_T.aprov}">${t.aprov}</b> aprov. · <b style="color:${COR_T.anal}">${t.anal}</b> em análise · <b style="color:${COR_T.reprov}">${t.reprov}</b> reprov. · <b>${t.pend}</b> a executar</span><span style="color:#1e5aa8;font-weight:700;white-space:nowrap">ver itens ›</span></div></button>`).join('')}
  <div class="row"><button class="btn" type="button" data-x>Fechar</button></div>`);
  for (const b of document.querySelectorAll('#mbox [data-ti]')) b.onclick = () => { const t = T[+b.dataset.ti], q = S.q[t.m]; fechaModal(); q.t = ''; q.d = ''; q.f = 'et:' + t.k; S.lim = 150;
    if (t.m === 'equip') { const c = {}; for (const r of doMod('equip')) if (valeE(MODS.equip.etapas.find(e => e.k === t.k), r) && !feita(estado({ teste: 1 }, r.et[t.k]))) c[grupoDe(r)] = (c[grupoDe(r)] || 0) + 1; q.g = Object.keys(c).sort((a, b) => c[b] - c[a])[0] || 'equip'; }
    location.hash = t.m; if (location.hash === '#' + t.m) render(); };
}
function metroBox(m, mt) {
  if (m === 'equip') return `<div class="mtr"><div class="row" style="justify-content:space-between"><span><b>${fm(mt.un)}</b> de ${fm(mt.prev)} unidades montadas</span><span class="note">${fmt(pct(mt.un, mt.prev), 0)}%${mt.unDia ? ` · <b style="color:var(--ink)">+${fm(mt.unDia)} un</b> hoje` : ''}</span></div><div class="trk"><i style="width:${pct(mt.un - mt.unDia, mt.prev)}%;background:${COR.equip}"></i><i style="width:${pct(mt.unDia, mt.prev)}%;background:${COR.hoje}"></i></div></div>`;
  if (m === 'cabos') return `<div class="mtr"><div class="row" style="justify-content:space-between"><span><b>${fm(mt.feito)}</b> de ${fm(mt.prev)} m lançados</span><span class="note">${fmt(pct(mt.feito, mt.prev), 0)}%${mt.dia ? ` · <b style="color:var(--ink)">+${fm(mt.dia)} m</b> hoje` : ''}</span></div><div class="trk"><i style="width:${pct(mt.feito - mt.dia, mt.prev)}%;background:${COR.cabos}"></i><i style="width:${pct(mt.dia, mt.prev)}%;background:${COR.hoje}"></i></div></div>`;
  return `<div class="mtr"><div class="row" style="justify-content:space-between"><span><b>${fm(mt.feito)} m</b> montados${mt.un ? ` · <b>${fm(mt.un)}</b> un` : ''}${mt.prev ? ` de ${fm(mt.prev)} m previstos` : ''}</span><span class="note">${mt.dia ? `<b style="color:var(--ink)">+${fm(mt.dia)} m</b> hoje` : 'sem produção hoje'}</span></div>${mt.prev ? `<div class="trk"><i style="width:${pct(mt.feito - mt.dia, mt.prev)}%;background:${COR.infra}"></i><i style="width:${pct(mt.dia, mt.prev)}%;background:${COR.hoje}"></i></div>` : ''}</div>`;
}

function vLista(m) {
  const M = MODS[m], q = S.q[m], s = stats(m, hoje());
  if (m === 'equip' && !q.g) q.g = 'equip';
  const t = norm(q.t);
  let rs = doMod(m).filter(r => {
    if (t && !casa(r.ref.tag, q.t) && !casa(Object.values(r.ref).join(' '), q.t)) return false;
    if (q.d && M.filtro && (r.ref[M.filtro.k] || '') !== q.d) return false;
    if (m === 'equip' && q.g && grupoDe(r) !== q.g) return false;
    const st = status(r);
    if (q.f === 'pend' && st.k === 'ok') return false;
    if (q.f === 'conc' && st.k !== 'ok') return false;
    if (q.f === 'nini' && (st.k === 'ok' || st.ini)) return false;
    if (q.f === 'rep' && st.k !== 'fail') return false;
    if (q.f === 'lib' || q.f === 'blq') { if (feita(estado(M.etapas[0], r.et.lanc))) return false; const sr = situacaoRota(r); if (!sr || sr.liberada !== (q.f === 'lib')) return false; }
    if (q.f.startsWith('et:')) { const et = M.etapas.find(e => e.k === q.f.slice(3)); if (feita(estado(et, r.et[et.k]))) return false; }
    return true;
  });
  if (t) { const c = compacto(qBD(q.t)), pos = r => { const x = compacto(r.ref.tag); return x === c ? 0 : x.endsWith(c) ? 1 : x.includes(c) ? 2 : 3; }; rs.sort((a, b) => pos(a) - pos(b) || porTag(a, b)); } else rs.sort(porTag);
  const tot = rs.length; rs = rs.slice(0, S.lim);
  const GQ = m === 'equip' && q.g ? grupo(q.g) : null;
  V.innerHTML = `<div class="h"><div><h1>${GQ ? GQ.nome : M.nome}</h1><p class="sub">${s.total} ${M.ums} · ${s.conc} concluídos · ${s.pend} pendentes${m === 'cabos' ? ` · <b>${fm(s.mt.feito)}</b> de ${fm(s.mt.prev)} m lançados` : m === 'infra' ? ` · <b>${fm(s.mt.feito)} m</b> montados${s.mt.un ? ` · ${fm(s.mt.un)} un` : ''}` : m === 'equip' ? ` · <b>${fm(s.mt.un)}</b> de ${fm(s.mt.prev)} un montadas` : ''}</p></div>${pode('editar') ? `<button class="btn pri" id="novo" type="button">+ Cadastrar ${GQ && GQ.k !== 'equip' ? 'item' : M.um}</button>` : ''}</div>
  ${m === 'equip' && ['equip', 'fo', 'cftv', 'comp', 'biru'].includes(q.g) && pode('editar') ? `<div class="row" style="margin:-6px 0 14px"><button class="btn sm" id="sugE" type="button">Sugestões da lista de cabos</button></div>` : ''}
  ${m === 'infra' && pode('editar') ? `<div class="row" style="margin:-6px 0 14px"><button class="btn sm" id="gerT" type="button">Gerar trechos das rotas dos cabos</button>${pode('admin') ? '<button class="btn sm" id="lote" type="button">Concluir trechos em lote</button>' : ''}</div>` : ''}
  <details class="card resumo" style="--mc:${COR[m]}"><summary>Avanço por etapa · ${fmt(s.fis)}%</summary>${legendaSit(situacao(m))}${barras(s, m)}</details>
  <div class="tools"><input class="inp q" id="busca" type="search" placeholder="Buscar TAG${m === 'cabos' ? ', DE, PARA' : ', tipo, área'}…" value="${esc(q.t)}" aria-label="Buscar">
   <select class="inp" id="filtro" aria-label="Filtro"><option value="">Todos</option><option value="pend">Pendentes</option><option value="conc">Concluídos</option><option value="nini">Não iniciados</option><option value="rep">Teste reprovado</option>${m === 'cabos' ? '<option value="lib">A lançar com rota liberada</option><option value="blq">A lançar com rota pendente</option>' : ''}${M.etapas.map(e => `<option value="et:${e.k}">Falta: ${esc(e.l)}</option>`).join('')}</select>
   ${M.filtro ? `<select class="inp" id="disc" aria-label="${esc(M.filtro.l)}"><option value="">${esc(M.filtro.l)}</option>${M.filtro.o.map(o => `<option>${esc(o)}</option>`).join('')}</select>` : '<span></span>'}</div>
  ${tot ? `<p class="note" style="margin:0 0 6px">${tot} encontrado(s)</p><div class="list">${rs.map(r => linha(r)).join('')}</div>${tot > S.lim ? `<p style="text-align:center"><button class="btn" id="mais" type="button">Mostrar mais (${tot - S.lim})</button></p>` : ''}`
    : q.t ? `<div class="nf"><p><b>${esc(normTag(q.t))}</b> não encontrado${q.f ? ' com este filtro' : ''}.</p><div class="row">${q.f ? '<button class="btn" type="button" id="semF">Buscar em todos</button>' : ''}${pode('editar') ? `<button class="btn pri" type="button" id="cadQ">Cadastrar ${esc(normTag(q.t))}</button>` : ''}</div></div>`
    : `<div class="empty"><h3>${doMod(m).length ? 'Nada com este filtro' : 'Lista vazia'}</h3><p>${doMod(m).length ? 'Troque o filtro para ver os demais.' : m === 'infra' ? 'Gere os trechos identificados (banco de dutos S-, eletrocalhas EC-, eletrodutos ELE-) a partir das rotas da lista de cabos e cadastre os trechos expostos no campo.' : 'Importe a lista da obra ou cadastre manualmente.'}</p>${doMod(m).length || !pode('admin') ? '' : '<a class="btn pri" href="#importar">Importar lista</a>'}</div>`}`;
  if (GQ && (GQ.k === 'fo' || GQ.k === 'cftv')) { const rx = GQ.k === 'fo' ? /fibra/i : /cftv/i, ri = doMod('infra').filter(r => rx.test(r.ref.doc || '')).sort(porTag); if (ri.length) V.insertAdjacentHTML('beforeend', `<details class="card" style="margin-top:16px"><summary style="font-weight:700;cursor:pointer;min-height:32px">Infraestrutura ${GQ.k === 'fo' ? 'da fibra óptica' : 'do CFTV'} · ${ri.length} (bancos de dutos e caixas)</summary><p class="note">Para consulta: o avanço é lançado em Infraestrutura.</p><div class="list">${ri.map(r => linha(r)).join('')}</div></details>`); }
  $('#filtro').value = q.f; if ($('#disc')) $('#disc').value = q.d;
  $('#busca').oninput = e => { q.t = e.target.value; S.lim = 150; const pos = e.target.selectionStart; vLista(m); const b = $('#busca'); b.focus(); try { b.setSelectionRange(pos, pos); } catch (x) {} };
  $('#filtro').onchange = e => { q.f = e.target.value; S.lim = 150; vLista(m); };
  for (const b of V.querySelectorAll('[data-gq]')) b.onclick = () => { q.g = b.dataset.gq; vLista(m); };
  if (GQ) { const rg = doGrupo(GQ), sg = sitLista(rg), sub = V.querySelector('.h .sub'); if (sub) sub.textContent = `${rg.length} ${rg.length === 1 ? 'item' : 'itens'} · ${sg.ok} concluído(s) · ${rg.length - sg.ok} pendente(s) · avanço por etapas ${fmt(fisLista(rg))}%`; const rz = V.querySelector('details.resumo'); if (rz) rz.remove(); }
  if ($('#disc')) $('#disc').onchange = e => { q.d = e.target.value; vLista(m); };
  if ($('#mais')) $('#mais').onclick = () => { S.lim += 300; vLista(m); };
  if ($('#semF')) $('#semF').onclick = () => { q.f = ''; q.d = ''; vLista(m); };
  if ($('#cadQ')) $('#cadQ').onclick = () => cadastro(m, q.t);
  if ($('#novo')) $('#novo').onclick = () => cadastro(m, q.t);
  if ($('#sugE')) $('#sugE').onclick = sugerirEquip;
  if ($('#gerT')) $('#gerT').onclick = () => { const n = gerarTrechos(); toast(n ? `${n} trechos criados a partir das rotas dos cabos` : 'Nenhum trecho novo: todos já estão cadastrados'); vLista(m); };
  if ($('#lote')) $('#lote').onclick = () => loteInfra(rsTodos());
  function rsTodos() { const keep = S.lim; S.lim = 1e9; const r = doMod(m).filter(r => (!q.d || r.ref.tipo === q.d) && status(r).k !== 'ok'); S.lim = keep; return r; }
}
/* Equipamentos citados como DE/PARA na lista de cabos (postes, biruta, compressor…) + itens comuns sem lista */
function sugerirEquip() {
  const tipoDe = t => /POSTE/.test(t) ? 'Poste de iluminação' : /BIRUTA/.test(t) ? 'Biruta' : /-K-\d/.test(t) ? 'Compressor' : /TRANSF|TRAFO/.test(t) ? 'Transformador' : /FOTOVOLT|SOLAR/.test(t) ? 'Placas fotovoltaicas' : 'Outro';
  const vist = new Map();
  for (const c of doMod('cabos')) for (const [t, a] of [[c.ref.destino, c.ref.areaPara], [c.ref.origem, c.ref.areaDe]]) {
    const n = normTag(t); if (!n || vist.has(n)) continue;
    if (/BIRUTA|TRANSF|TRAFO|FOTOVOLT|SOLAR/.test(n) || /-K-\d+[A-Z]?$/.test(n)) vist.set(n, { tag: n, tipo: tipoDe(n), local: a || '', descricao: '', origem: 'lista de cabos' });
  }
  for (const x of [{ tag: 'TRAFO-CONCESSIONARIA', tipo: 'Transformador', descricao: 'Transformador monofásico da concessionária (alimentação do eletrocentro)' }, { tag: 'PLACAS-FV', tipo: 'Placas fotovoltaicas', descricao: 'Conjunto de placas fotovoltaicas', qtd: '' }, { tag: 'CFTV-CAM-01', tipo: 'Câmera CFTV', descricao: 'Câmera do CFTV (TAG a definir)' }, { tag: 'FO-F01', tipo: 'Fibra óptica', descricao: 'Fibra óptica F01: Cluster 8 → eletrocentro da UTG', local: 'Cluster 8 → UTG' }, { tag: 'FO-F02', tipo: 'Fibra óptica', descricao: 'Fibra óptica F02: Cluster 8 → eletrocentro da UTG', local: 'Cluster 8 → UTG' }]) vist.set(x.tag, { ...x, origem: 'item comum' });
  const lista = [...vist.values()].filter(x => !vivo(S.recs.get('equip:' + x.tag)));
  if (!lista.length) return toast('Todas as sugestões já estão cadastradas');
  modal(`<h3>Sugestões de equipamentos</h3><p class="sub">Marque o que quer cadastrar. Dá para completar os dados depois.</p>
  <div class="list" style="margin-top:8px">${lista.map((x, i) => `<label class="chk" style="margin:0;border-bottom:1px solid var(--con)"><input type="checkbox" data-i="${i}" checked><span><b>${esc(x.tag)}</b> · ${esc(x.tipo)}<span class="d note" style="display:block">${esc([x.descricao, x.local, 'da ' + x.origem].filter(Boolean).join(' · '))}</span></span></label>`).join('')}</div>
  <div class="row"><button class="btn" type="button" data-x>Cancelar</button><button class="btn pri" type="button" id="sgOk">Cadastrar marcados</button></div>`);
  $('#sgOk').onclick = () => { const now = Date.now(); let n = 0;
    for (const cb of document.querySelectorAll('#mbox [data-i]')) if (cb.checked) { const x = lista[+cb.dataset.i], ref = { tag: x.tag, tipo: x.tipo, descricao: x.descricao || '', local: x.local || '', qtd: x.qtd || '', doc: '', criadoPor: S.cfg.user }, r = { id: 'equip:' + x.tag, mod: 'equip', ref, refAt: now, et: {} }; aplicaNaTipo(r, now, S.cfg.user); tocar(r); n++; }
    fechaModal(); toast(`${n} equipamento(s) cadastrados`); render(); };
}
function loteInfra(lista) {
  const tipos = [...new Set(lista.map(r => r.ref.tipo || 'Sem tipo'))];
  if (!lista.length) return toast('Nenhum trecho pendente neste filtro');
  modal(`<h3>Concluir trechos em lote</h3><p class="sub">Marca como feitas as etapas pendentes (as N/A ficam como estão).</p>
  <div class="fields" style="margin-top:10px"><label class="fld"><span>Tipo</span><select id="lTipo">${tipos.map(t => `<option${t === 'Banco de dutos' ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
  <label class="fld"><span>Data de execução</span><input type="date" id="lData" disabled></label></div>
  <label class="chk"><input type="checkbox" id="lSem" checked> Já estava pronto (sem data: não conta no avanço do dia)</label>
  <p class="note" id="lInfo"></p><div class="row"><button class="btn" type="button" data-x>Cancelar</button><button class="btn pri" type="button" id="lOk">Concluir</button></div>`);
  const info = () => { const n = lista.filter(r => (r.ref.tipo || 'Sem tipo') === $('#lTipo').value).length; $('#lInfo').textContent = `${n} trecho(s) pendente(s) deste tipo serão concluídos.`; };
  info(); $('#lTipo').onchange = info;
  $('#lSem').onchange = e => { $('#lData').disabled = e.target.checked; if (!e.target.checked && !$('#lData').value) $('#lData').value = hoje(); };
  $('#lOk').onclick = () => {
    const tipo = $('#lTipo').value, data = $('#lSem').checked ? '' : ($('#lData').value || hoje()), now = Date.now(); let n = 0;
    for (const r of lista) if ((r.ref.tipo || 'Sem tipo') === tipo) { for (const et of MODS.infra.etapas) if (!feita(estado(et, r.et[et.k]))) r.et[et.k] = { ...(r.et[et.k] || {}), st: 'ok', data, obs: (r.et[et.k] || {}).obs || (data ? '' : 'Concluído em lote (já executado)'), at: now, by: S.cfg.user }; tocar(r); n++; }
    fechaModal(); toast(`${n} trecho(s) concluídos`); render();
  };
}
function linha(r, mostraMod) {
  const M = MODS[r.mod], st = status(r);
  return `<button class="it" type="button" data-open="${esc(r.id)}"><span><span class="tag">${esc(r.ref.tag)}</span>${r.dirty ? ' <span class="note">· não sincronizado</span>' : ''}<span class="d">${mostraMod ? `<b>${esc((grupo(grupoDe(r)) || M).curto)}</b> · ` : ''}${esc(M.sub(r.ref))}${r.mod === 'infra' && metrosItem(r).m ? ` · ${fm(metrosItem(r).m)} m montados` : ''}</span></span>
  <span class="ir"><span class="mini" aria-hidden="true"><i style="width:${pct(st.n, st.tot)}%"></i></span><span class="num note">${st.n}/${st.tot}</span><span class="chip ${st.k === 'ok' ? 'ok' : st.k === 'fail' ? 'fail' : st.ini ? 'and' : ''}">${st.k === 'ok' ? 'Concluído' : st.k === 'fail' ? 'Reprovado' : st.ini ? 'Em andamento' : 'Não iniciado'}</span></span></button>`;
}

/* ---------- Ficha do item: checklist ---------- */
function campo(f, val, pref = '') {
  const n = pref + f.k, v = val ?? '', lab = `<span>${esc(f.l)}</span>`;
  if (f.t === 'sel') return `<label class="fld">${lab}<select name="${n}"><option value=""></option>${f.o.map(o => `<option${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`;
  if (f.t === 'txt') return `<label class="fld" style="grid-column:1/-1">${lab}<textarea name="${n}" rows="2">${esc(v)}</textarea></label>`;
  const typ = f.t === 'date' ? 'date' : 'text', im = f.t === 'num' ? ' inputmode="decimal"' : '', dl = f.o ? ` list="dl-${f.k}"` : '';
  return `<label class="fld">${lab}<input name="${n}" type="${typ}"${im}${dl} value="${esc(v)}">${f.o ? `<datalist id="dl-${f.k}">${f.o.map(o => `<option value="${esc(o)}">`).join('')}</datalist>` : ''}</label>`;
}
const SLAB = { ok: 'Concluída', na: 'Não se aplica', fail: 'Teste reprovado', and: 'Falta resultado do teste', prog: 'Em andamento', '': 'Não iniciada' };
function etapaHTML(r, et, i, aberta) {
  const e = r.et[et.k] || {}, s = estado(et, r.et[et.k]), sel = e.st || '';
  const extras = (et.x || []).filter(f => !(porUn(r).includes(et.k) && f.k === 'un')).map(f => campo(f, e[f.k])).join('');
  const pv = pvE(et, r), dI = ehDia(et, r), uI = unE(et, r), tEt = dI ? somaEt(r, et.k) : 0;
  const mEt = dI && tEt ? `${fm(tEt)}${pv ? ' de ' + fm(pv) : ''} ${uI}${tEt > pv + 0.05 && pv ? ' · acima do previsto' : ''}` : '';
  const resumo = [e.st === 'ok' && e.data ? brData(e.data) : e.st === 'prog' && e.ini && !mEt ? 'desde ' + brData(e.ini) : '', mEt, e.cert ? 'Nº ' + e.cert : '', e.obs ? 'obs.: ' + e.obs : ''].filter(Boolean).join(' · ');
  const sTx = !s && e.sug ? e.sug.replace(/^N\/A[:\s]*/i, '').replace(/\(?\s*altere se [^)]*\)?/i, '').replace(/^[(:\s]+|[)\s.]+$/g, '').trim() : '';
  const sug = !s && e.sug ? `<p class="sugna">💡 Sugestão de N/A${sTx ? ': ' + esc(sTx) : ''}. Se confirmar na obra, toque em <b>N/A</b>.</p>` : '';
  let avT = '';
  if (r.mod === 'equip' && (et.k === 'lcab' || et.k === 'conex') && SO_LISTA.includes(r.ref.tipo)) {
    const cs = cabosDoInstr(r);
    if (cs.length) {
      const li = cs.map(c => { const lado = compacto(c.ref.destino) === compacto(r.ref.tag) ? 'term2' : 'term1', k2 = et.k === 'lcab' ? 'lanc' : lado, x = c.et[k2], ok = estado({}, x) === 'ok';
        return `<li>${ok ? '✓' : '○'} <b>${esc(c.ref.tag)}</b> ${esc(c.ref.formacao || '')} <span class="note">${ok ? (et.k === 'lcab' ? 'lançado' : 'ligado') + (x.data ? ' em ' + brData(x.data).slice(0, 5) : '') : 'pendente'}</span></li>`; }).join('');
      const n = cs.filter(c => estado({}, c.et[et.k === 'lcab' ? 'lanc' : (compacto(c.ref.destino) === compacto(r.ref.tag) ? 'term2' : 'term1')]) === 'ok').length;
      avT = `<div class="avt cab"><b>Cabos da lista ligados a esta TAG: ${n} de ${cs.length} ${et.k === 'lcab' ? 'lançados' : 'ligados'}</b><ul>${li}</ul>${n === cs.length && s !== 'ok' ? 'Todos prontos: pode marcar esta etapa como feita.' : 'Atualiza sozinho com os lançamentos dos cabos.'}</div>`;
    } else if (r.ref.tipo === 'Placas fotovoltaicas') avT = `<p class="avt cab">Cabeamento fornecido pela Device (fora da lista de cabos): marque aqui quando concluir.</p>`;
    else if (et.k === 'lcab') avT = `<p class="avt cab">Nenhum cabo da lista está ligado a esta TAG. Informe à mão o cabo e os metros ao marcar como feito.</p>`;
  }
  if (r.ref.tipo === 'Fibra óptica' && et.k === 'mont' && s !== 'ok') { const x = metrosItem(r); avT = `<p class="avt cab">${x.m ? `<b>${fm(x.m)} m lançados até agora</b> (total ainda não definido). ` : ''}Lance os metros do dia em <b>Produção</b>, logo abaixo. Quando a fibra estiver toda lançada, marque esta etapa como feita.</p>`; }
  if (et.k === 'tmal' && s !== 'ok') {
    const falta = ets(r).filter(x => x.k !== 'tmal' && estado(x, r.et[x.k]) !== 'ok' && estado(x, r.et[x.k]) !== 'na').map(x => x.l.toLowerCase());
    const hs = [...S.recs.values()].filter(x => vivo(x) && x.mod === 'equip' && (x.ref.tipo === 'Hastes de aterramento' || x.ref.tipo === 'Caixa / poço de inspeção') && status(x).k !== 'ok');
    const it = [...falta, ...hs.map(x => `${x.ref.tipo.toLowerCase().replace('caixa / poço','poços')} (${x.ref.tag})`)];
    const tgs = [r, ...[...S.recs.values()].filter(x => vivo(x) && x.mod === 'equip' && GRUPO_EQ[x.ref.tipo] === 'aterr')].map(x => x.ref.tag);
    const pa = atenAbertos().filter(a => (a.ref.tags || []).some(t => tgs.some(g => tagCasa(t, g))));
    const paH = pa.map(a => `<li><a href="#aten" class="avl" data-atf="${esc(a.id)}">${esc(a.ref.titulo)}</a> <span class="note">desde ${brData(atenInfo(a).data).slice(0, 5)}</span></li>`).join('');
    avT = pa.length ? `<div class="avt bad"><b>⛔ Pendente para teste.</b> ${it.length ? 'Ainda falta: ' + esc(it.join('; ')) + '. ' : ''}Ponto(s) de atenção em aberto:<ul>${paH}</ul>Quando forem resolvidos, o aviso sai sozinho.</div>` : it.length ? `<p class="avt">⚠ Faça o teste depois de concluir a malha e as hastes. Ainda falta: ${esc(it.join('; '))}.</p>` : `<p class="avt ok">✓ Malha e hastes concluídas: a malha está liberada para o teste.</p>`;
  }
  return `<div class="stp ${s === 'prog' ? 'emand' : s}" data-k="${et.k}"><div class="sh"><span class="sn">${i + 1}</span><span class="sl">${esc(rotE(et, r))}<small>${esc(s === 'prog' && porUn(r).includes(et.k) ? 'Parcial' : SLAB[s])}${resumo ? ' · ' + esc(resumo) : ''}</small></span></div>${sug}${avT}
  <div class="seg" role="group" aria-label="${esc(rotE(et, r))}">${[['', 'Não iniciada'], ['prog', porUn(r).includes(et.k) ? 'Parcial' : 'Em andamento'], ['ok', 'Feito'], ['na', 'N/A']].map(([v, l]) => `<button type="button" data-st="${v}" aria-pressed="${sel === v}"${pode('editar') ? '' : ' disabled'}>${l}</button>`).join('')}</div>
  ${s !== 'ok' && s !== 'na' ? (e.pend ? `<div class="pdc">⚠ <b>Pendência:</b> ${esc(e.pend)} <span class="note">desde ${esc(brData(e.pendD || hojeDe(e.at || Date.now())))}</span>${pode('editar') ? ` · <button type="button" class="lnk" data-pnd="1">editar</button>` : ''}</div>` : '') : ''}
  ${dI && s !== 'na' ? `${s !== 'ok' || porUn(r).includes(et.k) ? '' : '<!--'}<form class="mdia" data-mdia="${et.k}"><input type="date" name="data" value="${dLanc()}" aria-label="Data"><input name="qtd" inputmode="decimal" placeholder="${uI === 'un' ? nomeUn(et, r) + ' do dia (un)' : 'Metros do dia'}" aria-label="${uI === 'un' ? nomeUn(et, r) + ' feitos no dia' : 'Metros feitos no dia'}" required><button class="btn sm pri" type="submit">+ Lançar</button>${uI === 'un' ? `<input name="obs" class="mobs" placeholder="${et.k === 'sup' ? 'Obs. do lançamento (ex.: 1 suporte para PIT-101 e PIT-102)' : 'Obs. do lançamento (ex.: poste G)'}" aria-label="Observação do lançamento" style="grid-column:1/-1;width:100%">` : ''}</form>${s !== 'ok' || porUn(r).includes(et.k) ? '' : '-->'}
  ${medsEt(r, et.k).length ? `<p class="note mdh">${medsEt(r, et.k).map(x => `${x.data ? brData(x.data).slice(0, 5) + ': ' : 'anteriores: '}${fm(nn(x.qtd))} ${uI}${x.obs ? ' (' + esc(x.obs) + ')' : ''}${pode('editar') ? ` <button type="button" class="lnk" data-delmed="${x.k}" aria-label="Apagar">✕</button>` : ''}`).join(' · ')}</p>` : ''}` : ''}
  <details ${aberta ? 'open' : ''}><summary>${e.st === 'prog' ? 'Data de início e observação' : e.st === 'ok' ? 'Data, ' + (extras ? (et.x || []).map(f => f.l.toLowerCase()).join(', ') + ' e ' : '') + 'observação' : extras ? (et.x || []).map(f => f.l).join(', ') + ' e observação' : e.obs ? 'Ver observação' : 'Adicionar observação'}</summary>
  <div class="fields">${e.st === 'ok' ? campo({ k: 'data', l: 'Data de execução', t: 'date' }, e.data) : e.st === 'prog' ? campo({ k: 'ini', l: 'Data de início', t: 'date' }, e.ini) : ''}${extras}${campo({ k: 'obs', l: 'Observação', t: 'txt' }, e.obs)}</div>
  ${s !== 'ok' && s !== 'na' && !e.pend && pode('editar') ? `<button type="button" class="lnk" data-pnd="1" style="margin-top:6px">+ Registrar pendência nesta etapa</button>` : ''}
  ${e.at ? `<p class="stamp">Atualizado por ${esc(e.by || '—')} em ${esc(quando(e.at))}</p>` : ''}</details></div>`;
}
/* Pendência marcada na etapa: só ela vai para a lista de pendências e para o RDO */
function pendModal(id, k, et) {
  const r = S.recs.get(id), e = r.et[k] || {};
  modal(`<h3>⚠ Pendência · ${esc(r.ref.tag)}</h3><p class="note">${esc(rotE(et, r))}</p>
  <form id="fPnd"><label class="fld"><span>O que está pendente</span><textarea name="tx" rows="3" class="inp" placeholder="Ex.: cabo rompido aguardando recomposição; falta material; aguardando liberação">${esc(e.pend || '')}</textarea></label>
  <label class="fld"><span>Desde</span><input type="date" name="d" class="inp" value="${esc(e.pendD || hoje())}"></label>
  <p class="note">A pendência sai no RDO e na lista de Pendências até ser removida ou até a etapa ficar Feita.</p>
  <div class="row">${e.pend ? '<button class="btn del" type="button" id="pndDel">Remover</button>' : ''}<button class="btn" type="button" data-x>Cancelar</button><button class="btn pri" type="submit">Salvar</button></div></form>`);
  $('#fPnd').onsubmit = ev => { ev.preventDefault(); const tx = String($('#fPnd [name=tx]').value || '').replace(/\s+/g, ' ').trim(); if (!tx) return toast('Descreva a pendência'); setEtapa(id, k, { pend: tx, pendD: $('#fPnd [name=d]').value || hoje() }); syncPendAuto(); fechaModal(); toast('Pendência marcada'); abrir(id, true); };
  if ($('#pndDel')) $('#pndDel').onclick = () => { setEtapa(id, k, { pend: '' }); syncPendAuto(); fechaModal(); toast('Pendência removida'); abrir(id, true); };
  $('#fPnd [name=tx]').focus();
}
/* Data dos lançamentos na ficha: hoje por padrão; com data passada, Feito / Em andamento / metros usam essa data (lançamento retroativo) */
const dLanc = () => S.dLanc && S.dLanc < hoje() ? S.dLanc : hoje();
function abrir(id, manter) {
  const r = S.recs.get(id); if (!vivo(r)) return;
  const M = MODS[r.mod], st = status(r), pane = $('#pane');
  const abertas = new Set(manter ? [...pane.querySelectorAll('.stp details[open]')].map(d => d.closest('.stp').dataset.k) : []);
  const topo = manter ? pane.scrollTop : 0;
  pane.innerHTML = `<div class="ph"><button class="btn sm" id="fechar" type="button" aria-label="Voltar">←</button><h2><span class="tag">${esc(r.ref.tag)}</span></h2><span class="chip ${st.k === 'ok' ? 'ok' : st.k === 'fail' ? 'fail' : st.ini ? 'and' : ''}">${st.k === 'ok' ? 'Concluído' : st.k === 'fail' ? 'Reprovado' : st.ini ? 'Em andamento' : 'Não iniciado'}</span></div>
  <div class="pb">
  ${r.mod === 'cabos' ? `<div class="dexpara"><div><span>DE${r.ref.areaDe ? ' · ' + esc(r.ref.areaDe) : ''}</span><b>${esc(r.ref.origem || '—')}</b></div><i aria-hidden="true">→</i><div><span>PARA${r.ref.areaPara ? ' · ' + esc(r.ref.areaPara) : ''}</span><b>${esc(r.ref.destino || '—')}</b></div></div>${r.ref.formacao ? `<p class="lead" style="font-size:17px;margin-top:8px">${esc(r.ref.formacao)}</p>` : ''}` : `<p class="lead">${esc(String(M.sub(r.ref) || '').split(/\s*·\s*/).filter((x, i, A) => x && A.findIndex(y => norm(y) === norm(x)) === i && norm(x) !== norm(r.ref.tag) && norm(x) !== norm(OBRA)).join(' · '))}</p>`}
  <p class="sub" style="margin:6px 0 10px">${esc(M.sub2(r.ref))}</p>${atenNaFicha(r)}${relNaFicha(r)}
  <div class="prog"><div class="trk"><i class="a" style="width:${pct(st.n, st.tot)}%"></i></div><span class="num">${st.n} de ${st.tot} etapas${st.na ? ` <span class="note">(${st.na} N/A não contam)</span>` : ''}</span></div>
  ${st.k !== 'ok' ? `<p class="note">Falta: ${esc(pendentes(r).map(e => cE(e, r)).join(', '))}</p>` : ''}
  ${pode('editar') ? `<div class="dlanc${dLanc() !== hoje() ? ' ret' : ''}"><label><span>Data dos lançamentos</span><input type="date" id="dLanc" value="${dLanc()}" max="${hoje()}"></label>${dLanc() !== hoje() ? `<p><b>Retroativo:</b> Feito, Em andamento e metros entram com a data de <b>${brData(dLanc())}</b> e não aparecem no RDO de hoje. <button type="button" class="lnk" id="dlHoje">Voltar para hoje</button></p>` : '<p class="note">Para lançar o que já foi feito antes, escolha a data real aqui antes de marcar as etapas.</p>'}</div>` : ''}
  ${r.mod === 'cabos' ? blocoRota(r) : ''}
  <div class="stps">${ets(r).map((et, i) => etapaHTML(r, et, i, abertas.has(et.k))).join('')}</div>
  ${r.mod === 'infra' || r.mod === 'equip' ? blocoInfra(r) : ''}
  <details class="card" style="margin-top:16px"><summary style="font-weight:700;cursor:pointer;min-height:32px">Dados de cadastro</summary><form id="fref" style="margin-top:10px"><div class="fields">${M.ref.map(f => campo(f, r.ref[f.k], 'ref_')).join('')}</div>
  ${pode('editar') ? `<div class="row" style="margin-top:12px"><button class="btn dk" type="submit">Salvar cadastro</button>${pode('admin') ? `<button class="btn sm del" type="button" id="excluir">Excluir ${M.um}</button>` : ''}</div>` : ''}</form></details>
  ${r.ref.criadoPor ? `<p class="stamp">Cadastrado por ${esc(r.ref.criadoPor)}</p>` : ''}</div>`;
  $('#sheet').classList.add('open'); document.body.style.overflow = 'hidden'; pane.scrollTop = topo;
  $('#fechar').onclick = fechar;
  if ($('#dLanc')) $('#dLanc').onchange = e => { const v = e.target.value; S.dLanc = v && v < hoje() ? v : ''; if (v > hoje()) toast('Não dá para lançar com data futura'); abrir(id, true); };
  if ($('#dlHoje')) $('#dlHoje').onclick = () => { S.dLanc = ''; abrir(id, true); };
  for (const a of pane.querySelectorAll('[data-relf]')) a.onclick = ev => { ev.preventDefault(); S.relId = a.dataset.relf; fechar(); if (location.hash === '#relats') vRelats(); else location.hash = 'relats'; };
  for (const a of pane.querySelectorAll('[data-atf]')) a.onclick = ev => { ev.preventDefault(); S.atenAbrir = a.dataset.atf; fechar(); if (location.hash === '#aten') { S.atenId = S.atenAbrir; S.atenAbrir = ''; render(); } else location.hash = 'aten'; };
  for (const box of pane.querySelectorAll('.stp')) {
    const k = box.dataset.k, et = M.etapas.find(x => x.k === k);
    for (const b of box.querySelectorAll('[data-st]')) b.onclick = () => {
      const cur = S.recs.get(id).et[k] || {}, p = { st: b.dataset.st };
      if (p.st === 'ok' && (!cur.data || dLanc() !== hoje())) p.data = dLanc();
      if (p.st === 'prog' && (!cur.ini || dLanc() !== hoje())) p.ini = dLanc();
      if ((p.st === 'ok' || p.st === 'na') && cur.pend) { p.pend = ''; toast('Pendência encerrada com a etapa'); }
      if (p.st === 'ok' && k === 'lanc' && !cur.comp && r.ref.comp) p.comp = r.ref.comp;
      setEtapa(id, k, p);
      if (p.st === 'ok' && et.teste && !cur.res) { abrir(id, true); const d = pane.querySelector(`.stp[data-k="${k}"] details`); d.open = true; const c = d.querySelector('[name=cert]'); if (c) c.focus(); toast('Informe o nº e o resultado do teste'); }
      else abrir(id, true);
    };
    for (const b of box.querySelectorAll('[data-pnd]')) b.onclick = () => pendModal(id, k, et);
    for (const inp of box.querySelectorAll('input,select,textarea')) if (!inp.closest('.mdia')) inp.onchange = () => { setEtapa(id, k, { [inp.name]: inp.value.trim() }); abrir(id, true); };
  }
  if (!pode('editar')) for (const el of pane.querySelectorAll('.stp input,.stp select,.stp textarea,#fref input,#fref select,#fMed input,#fMed select,#fMed button')) el.disabled = true;
  for (const f of pane.querySelectorAll('[data-mdia]')) f.onsubmit = ev => { ev.preventDefault(); if (!pode('editar')) return; const k = f.dataset.mdia, fd = Object.fromEntries(new FormData(f)), q = num(fd.qtd), r0 = S.recs.get(id), uu = r0 ? unE(ets(r0).find(x => x.k === k) || { dia: 1 }, r0) : 'm'; if (typeof q !== 'number' || q <= 0) return toast(uu === 'un' ? 'Informe a quantidade do dia' : 'Informe os metros do dia');
    const cur0 = r0 ? somaEt(r0, k) : 0, pv0 = r0 ? pvE(ets(r0).find(x => x.k === k) || { dia: 1 }, r0) : 0;
    const gravar = () => {
    setEtapa(id, 'm_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), { st: 'med', e: k, data: fd.data || hoje(), qtd: String(q), un: uu, obs: String(fd.obs || '').trim() });
    const rr = S.recs.get(id), pv = pvE(ets(rr).find(x => x.k === k) || { dia: 1 }, rr), t = somaEt(rr, k), cur = rr.et[k] || {};
    if (pv && t >= pv - 0.05 && estado({}, cur) !== 'ok') { setEtapa(id, k, Object.assign({ st: 'ok', data: fd.data || hoje() }, rr.mod === 'cabos' && k === 'lanc' ? { comp: String(Math.round(t * 10) / 10) } : {})); toast(`${fm(t)} ${uu}: etapa concluída`); } else { if (!cur.st) setEtapa(id, k, { st: 'prog', ini: fd.data || hoje() }); toast(`${fm(q)} ${uu} lançados · total ${fm(t)}${pv ? ' de ' + fm(pv) : ''} ${uu}`); }
    abrir(id, true); };
    if (pv0 && cur0 + q > pv0 + 0.05) confirmar(`Isso passa do previsto (${fm(pv0)} ${uu}): o total ficaria ${fm(cur0 + q)} ${uu}. Lançar mesmo assim?`, 'Lançar mesmo assim', gravar); else gravar(); };
  const fm2 = $('#fMed'); if (fm2) fm2.onsubmit = ev => { ev.preventDefault(); if (!pode('editar')) return; const fd = Object.fromEntries(new FormData(fm2)); const q = num(fd.qtd); if (typeof q !== 'number' || q <= 0) return toast('Informe a quantidade');
    const r1 = S.recs.get(id), t1 = metrosItem(r1), pv1 = r1.mod === 'equip' ? nn(r1.ref.qtd) : nn(r1.ref.comp), f1 = fd.un === 'un' ? t1.u || 0 : t1.m || 0;
    const grava = () => { setEtapa(id, 'm_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), { st: 'med', data: fd.data || hoje(), qtd: String(q), un: fd.un, obs: String(fd.obs || '').trim() }); abrir(id, true); };
    if (pv1 && f1 + q > pv1 + 0.05) confirmar(`Isso passa do previsto (${fm(pv1)} ${fd.un}): o total ficaria ${fm(f1 + q)} ${fd.un}. Lançar mesmo assim?`, 'Lançar mesmo assim', grava); else grava(); };
  for (const b of pane.querySelectorAll('[data-delmed]')) b.onclick = () => confirmar('Apagar esta medição?', 'Apagar', () => { setEtapa(id, b.dataset.delmed, { st: 'del' }); abrir(id, true); });
  $('#fref').onsubmit = ev => { ev.preventDefault(); if (pode('editar')) salvarRef(id, ev.target); };
  if ($('#excluir')) $('#excluir').onclick = () => confirmar(`Excluir ${r.ref.tag}? O item sai da lista de toda a equipe após sincronizar.`, 'Excluir', () => { const rr = S.recs.get(id); rr.ref = { ...rr.ref, _del: 1 }; rr.refAt = Date.now(); tocar(rr); fechar(); toast('Excluído'); });
}
function blocoRota(r) {
  const sr = situacaoRota(r); if (!sr) return '';
  const lanc = feita(estado(MODS.cabos.etapas[0], r.et.lanc));
  const cls = { ok: 'ok', pend: 'and', nc: '', exp: '' }, txt = { ok: 'concluído', pend: 'pendente', nc: 'não cadastrado', exp: 'exposto, sem identificação' };
  return `<div class="rota ${sr.liberada ? 'lib' : 'blq'}"><b>${lanc ? 'Rota' : sr.liberada ? 'Rota liberada para lançamento' : 'Rota com trecho pendente'}</b>
  <div class="chips" style="justify-content:flex-start;margin-top:6px">${sr.itens.map(x => x.id ? `<button type="button" class="chip ${cls[x.k]}" data-open="${esc(x.id)}">${esc(x.t)} · ${txt[x.k]}</button>` : `<span class="chip ${cls[x.k]}">${esc(x.t === 'ELETRODUTO' ? 'Eletroduto' : x.t)} · ${txt[x.k]}</span>`).join('')}</div>
  ${sr.temExp ? '<p class="note" style="margin:6px 0 0">O eletroduto exposto final não tem identificação: confira no campo ou cadastre o trecho em Infraestrutura.</p>' : ''}</div>`;
}
function blocoInfra(r) {
  const ms = meds(r), x = metrosItem(r), cab = /^(S-|EC-|ELE-|BD-|BD DE )/i.test(r.ref.tag) ? cabosDoTrecho(r.ref.tag) : [];
  const eq = r.mod === 'equip';
  const fo = METROS_TIPO.includes(r.ref.tipo);
  if (['Malha de aterramento', 'Luminárias', 'Poste de iluminação'].includes(r.ref.tipo) || porUn(r).length) return '';
  if (r.mod === 'equip' && nn(r.ref.qtd) <= 1 && !meds(r).length) return '';
  if (r.mod === 'infra' && (r.ref.tipo === 'Banco de dutos' || r.ref.tipo === 'Caixa de passagem')) return cab.length ? `<details class="card" style="margin-top:14px"><summary style="font-weight:700;cursor:pointer;min-height:32px">${cab.length} cabo(s) passam por ${r.ref.tipo === 'Caixa de passagem' ? 'esta caixa' : 'este trecho'}</summary><div class="list" style="margin-top:8px">${cab.map(r => linha(r)).join('')}</div></details>` : '';
  if (eq && !fo && !nn(r.ref.qtd) && !ms.length) return `<p class="note" style="margin-top:12px">Para conjuntos (ex.: placas fotovoltaicas), informe a quantidade prevista no cadastro e lance aqui a produção diária em unidades.</p>`;
  return `<section class="card" style="margin-top:14px"><h3 style="font-size:18px">Produção</h3><p class="sub">${fo ? (r.ref.tipo === 'Fibra óptica' ? 'Lance os metros de fibra lançados por dia. ' : 'Lance os metros de cabo de aterramento concluídos por dia. ') : 'Lance as quantidades montadas por dia. '}Total: ${eq && !fo ? `<b>${fm(x.u)} un</b>${nn(r.ref.qtd) ? ` de ${fm(nn(r.ref.qtd))} previstas (${fmt(pct(x.u, nn(r.ref.qtd)), 0)}%)` : ''}` : `<b>${fm(x.m)} m</b>${eq && fo && nn(r.ref.qtd) ? ` de ${fm(nn(r.ref.qtd))} m previstos (${fmt(100 * x.m / nn(r.ref.qtd), 0)}%)` : ''}${x.u ? ` · <b>${fm(x.u)} un</b>` : ''}${nn(r.ref.comp) ? ` de ${fm(nn(r.ref.comp))} m previstos (${fmt(pct(x.m, nn(r.ref.comp)), 0)}%)` : ''}`}</p>
  ${ms.length ? `<div style="margin-top:8px"><table class="tbl" style="width:100%"><thead><tr><th>Data</th><th class="num">Qtd.</th><th>Obs.</th><th></th></tr></thead><tbody>${ms.map(m => `<tr><td>${esc(brData(m.data))}</td><td class="num">${esc(fm(nn(m.qtd)))} ${esc(m.un || 'm')}</td><td style="white-space:normal;min-width:0">${esc(m.obs || '')}${m.by ? `<br><span class="note">${esc(m.by)}</span>` : ''}</td><td>${pode('editar') ? `<button class="btn sm del" type="button" data-delmed="${esc(m.k)}" aria-label="Apagar medição">×</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : ''}
  <form id="fMed" class="fields" style="margin-top:10px"><label class="fld"><span>Data</span><input type="date" name="data" value="${dLanc()}"></label><label class="fld"><span>Quantidade</span><input name="qtd" inputmode="decimal" required></label>
  <label class="fld"><span>Unidade</span><select name="un">${eq && !fo ? '<option value="un">unidades</option><option value="m">metros</option>' : '<option value="m">metros</option><option value="un">unidades</option>'}</select></label><label class="fld"><span>Observação</span><input name="obs"></label><div class="fld"><span>&nbsp;</span><button class="btn dk" type="submit">Lançar produção</button></div></form></section>
  ${cab.length ? `<details class="card" style="margin-top:14px"><summary style="font-weight:700;cursor:pointer;min-height:32px">${cab.length} cabo(s) passam por este trecho</summary><div class="list" style="margin-top:8px">${cab.map(r => linha(r)).join('')}</div></details>` : ''}`;
}
function fechar() { $('#sheet').classList.remove('open'); document.body.style.overflow = ''; render(); }
function tocar(r) { r.upd = Date.now(); r.dirty = 1; S.recs.set(r.id, r); persist(r); agendaSync(); }
function setEtapa(id, k, patch) {
  if (!pode('editar')) return toast('Seu perfil é de consulta');
  const r = S.recs.get(id), ctl = Object.hasOwn(MODS, r.mod), antes = ctl ? status(r).k : '';
  r.et[k] = { ...(r.et[k] || {}), ...patch, at: Date.now(), by: S.cfg.user };
  tocar(r);
  if (ctl && antes !== 'ok' && status(r).k === 'ok') toast(`${r.ref.tag} concluído ✓`);
  else toast(S.cfg.url && !navigator.onLine ? 'Salvo no aparelho · envia quando houver sinal' : 'Salvo', 1400);
}
function salvarRef(id, f) {
  const r = S.recs.get(id), M = MODS[r.mod], ref = { ...r.ref };
  for (const fl of M.ref) ref[fl.k] = String(f.elements['ref_' + fl.k].value).trim();
  ref.tag = normTag(ref.tag); if (!ref.tag) return toast('Informe a TAG');
  const nid = r.mod + ':' + M.chave(ref);
  if (nid !== id) {
    if (vivo(S.recs.get(nid))) return toast(r.mod === 'cabos' ? 'Já existe este cabo (mesma TAG, PARA e formação)' : 'Já existe um instrumento com essa TAG');
    const nr = { id: nid, mod: r.mod, ref, refAt: Date.now(), et: { ...r.et } };
    if (S.recs.get(nid)) nr.srv = S.recs.get(nid).srv;
    tocar(nr); r.ref = { ...r.ref, _del: 1 }; r.refAt = Date.now(); tocar(r); abrir(nid);
  } else { const mudouTipo = ref.tipo !== r.ref.tipo; r.ref = ref; r.refAt = Date.now(); if (mudouTipo && M.naTipo) aplicaNaTipo(r, Date.now(), S.cfg.user); tocar(r); abrir(id, true); }
  toast('Cadastro salvo');
}
function cadastro(m, tag) {
  const M = MODS[m];
  modal(`<h3>Cadastrar ${M.um}</h3><p class="note">${m === 'infra' ? 'Trecho exposto sem identificação? Deixe a identificação vazia que o app cria uma (EXP-001, EXP-002…).' : 'Preencha o que tiver; dá para completar depois.'}</p><form id="fn">${campo(M.ref[0], normTag(tag))}<div class="aviso" id="fnAviso" hidden></div><div class="fields" style="margin-top:12px">${M.ref.slice(1).map(f => campo(m === 'equip' && f.k === 'tipo' ? { ...f, o: TIPOS_EQ.filter(t => (GRUPO_EQ[t] || 'equip') === (S.q.equip.g || 'equip')) } : f, '')).join('')}</div><div class="row"><button class="btn" type="button" data-x>Cancelar</button><button class="btn pri" type="submit">Cadastrar</button></div></form>`);
  const avisoVivo = () => { const t = normTag($('#fn [name=tag]').value), box = $('#fnAviso'); delete $('#fn').dataset.confirmado; if (!t) { box.hidden = true; return; } const ps = doMod(m).filter(r => compacto(r.ref.tag) === compacto(t)); if (!ps.length) { box.hidden = true; return; } box.hidden = false; box.innerHTML = `Já cadastrado: ${ps.map(r => `<button type="button" class="chip" data-abrir="${esc(r.id)}">${esc(r.ref.tag)}${m === 'cabos' ? ' → ' + esc(r.ref.destino || '?') : ''}</button>`).join(' ')}`; for (const b of box.querySelectorAll('[data-abrir]')) b.onclick = () => { fechaModal(); abrir(b.dataset.abrir); }; };
  $('#fn [name=tag]').addEventListener('input', avisoVivo); avisoVivo();
  for (const el of $('#fn').querySelectorAll('input,select')) if (el.name !== 'tag') el.addEventListener('input', () => { delete $('#fn').dataset.confirmado; });
  $('#fn').onsubmit = ev => {
    ev.preventDefault(); const fd = Object.fromEntries(new FormData(ev.target)), t = normTag(fd.tag) || (m === 'infra' ? proximoExp() : '');
    if (!t) return toast('Informe a TAG');
    const ref = {}; for (const f of M.ref) ref[f.k] = String(fd[f.k] || '').trim(); ref.tag = t; ref.criadoPor = S.cfg.user;
    const id = m + ':' + M.chave(ref);
    if (vivo(S.recs.get(id))) { fechaModal(); abrir(id); return toast(`${t} já está cadastrado — abri o item existente`, 4000); }
    const parecidos = doMod(m).filter(r => compacto(r.ref.tag) === compacto(t));
    if (parecidos.length && !ev.target.dataset.confirmado) {
      const aviso = $('#fnAviso');
      aviso.innerHTML = `<b>Atenção: já existe${parecidos.length > 1 ? 'm' : ''} ${parecidos.length} ${parecidos.length > 1 ? M.ums : M.um} com esta TAG${parecidos.some(r => r.ref.tag !== t) ? ' (escrita parecida)' : ''}:</b><div class="list" style="margin:6px 0">${parecidos.map(r => `<button class="it" type="button" data-abrir="${esc(r.id)}"><span><span class="tag">${esc(r.ref.tag)}</span><span class="d">${esc(M.sub(r.ref))}</span></span><span class="seta">›</span></button>`).join('')}</div>${m === 'cabos' ? 'Se for outro cabo do mesmo circuito (outro PARA ou outra formação), toque em Cadastrar de novo.' : 'Toque no item para abri-lo, ou em Cadastrar de novo para criar mesmo assim.'}`;
      aviso.hidden = false; ev.target.dataset.confirmado = '1'; aviso.scrollIntoView({ block: 'center', behavior: 'smooth' });
      for (const b of aviso.querySelectorAll('[data-abrir]')) b.onclick = () => { fechaModal(); abrir(b.dataset.abrir); };
      return;
    }
    const old = S.recs.get(id), r = { id, mod: m, ref, refAt: Date.now(), et: old ? old.et : {} };
    if (MODS[m].naTipo) aplicaNaTipo(r, Date.now(), S.cfg.user);
    tocar(r); fechaModal(); abrir(id); toast('Cadastrado');
  };
}

/* ---------- Diálogos ---------- */
function modal(html) { $('#mbox').innerHTML = html; $('#modal').classList.add('open'); for (const b of $('#mbox').querySelectorAll('[data-x]')) b.onclick = fechaModal; const i = $('#mbox').querySelector('input,select'); if (i) i.focus(); }
function fechaModal() { $('#modal').classList.remove('open'); }
function confirmar(txt, ok, fn) { modal(`<h3>Confirmar</h3><p>${esc(txt)}</p><div class="row"><button class="btn" type="button" data-x>Cancelar</button><button class="btn del" type="button" id="cOk">${esc(ok)}</button></div>`); $('#cOk').onclick = () => { fechaModal(); fn(); }; }

/* ================= IMPORTAÇÃO ================= */
/* Lê Excel (todas as abas), repete o valor das células mescladas em toda a área mesclada
   e junta cabeçalhos de várias linhas (ex.: ORIGEM / DE / ÁREA) — formato das listas LCA e LIN da obra. */
async function lerArquivo(file) {
  const buf = await file.arrayBuffer();
  if (file.name.toLowerCase().endsWith('.pdf')) return { tipo: 'pdf', abas: { PDF: await pdfLinhas(buf) } };
  await load('xlsx');
  const wb = XLSX.read(buf, { type: 'array', cellDates: true }), abas = {};
  for (const n of wb.SheetNames) {
    const ws = wb.Sheets[n]; if (!ws || !ws['!ref']) continue;
    const rg = XLSX.utils.decode_range(ws['!ref']);
    const op = { header: 1, defval: '', blankrows: true, dateNF: 'yyyy-mm-dd', range: { s: { r: 0, c: 0 }, e: rg.e } };
    const A = XLSX.utils.sheet_to_json(ws, { ...op, raw: false }), B = XLSX.utils.sheet_to_json(ws, { ...op, raw: true });
    for (const m of ws['!merges'] || []) for (const T of [A, B]) {
      const v = (T[m.s.r] || [])[m.s.c] ?? '';
      for (let r = m.s.r; r <= m.e.r; r++) { T[r] = T[r] || []; for (let c = m.s.c; c <= m.e.c; c++) if (!(r === m.s.r && c === m.s.c)) T[r][c] = v; }
    }
    abas[n] = A.map((l, i) => Array.from(l || [], (c, j) => { const o = { s: String(c ?? '').replace(/\s+/g, ' ').trim(), v: ((B[i] || [])[j]) ?? '' }; if (!o.s || o.s === '0') { const x = ws[XLSX.utils.encode_cell({ r: i, c: j })]; if (x && x.f) { o.f = String(x.f); o.s = ''; o.v = ''; } } return o; }));
  }
  return { tipo: 'xlsx', abas };
}
let pdfWorker;
async function pdfLinhas(buf) {
  await load('pdfjs');
  if (!pdfWorker) pdfWorker = URL.createObjectURL(await (await fetch(LIBS.pdfw, { mode: 'cors' })).blob());
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;
  const doc = await pdfjsLib.getDocument({ data: buf }).promise, out = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const tc = await (await doc.getPage(p)).getTextContent(), lines = [];
    for (const it of tc.items) {
      if (!it.str || !it.str.trim()) continue;
      const x = it.transform[4], y = it.transform[5];
      let L = lines.find(l => Math.abs(l.y - y) < 3); if (!L) { L = { y, its: [] }; lines.push(L); }
      L.its.push({ x, w: it.width, s: it.str });
    }
    lines.sort((a, b) => b.y - a.y);
    for (const L of lines) {
      L.its.sort((a, b) => a.x - b.x); const cells = []; let cur = null;
      for (const it of L.its) { if (cur && it.x - (cur.x + cur.w) < 5) { cur.s += (it.x - (cur.x + cur.w) > 1.2 ? ' ' : '') + it.s; cur.w = it.x + it.w - cur.x; } else { cur = { ...it }; cells.push(cur); } }
      out.push(cells.map(c => ({ s: c.s.trim(), x: c.x })));
    }
  }
  return out;
}
/* Cabeçalho = linha h + linhas seguintes sem números (continuação do cabeçalho), no máximo 4. */
function tabela(L, h, tipo) {
  const head = L[h] || [];
  if (tipo === 'pdf') {
    const xs = head.map(c => c.x);
    return { cols: head.map(c => c.s), rows: L.slice(h + 1).map(l => { const o = xs.map(() => ''); for (const c of l) { let k = 0; for (let j = 0; j < xs.length; j++) if (c.x >= xs[j] - 6) k = j; o[k] = (o[k] ? o[k] + ' ' : '') + c.s; } return o; }) };
  }
  let k = h + 1;
  while (k < L.length && k <= h + 4 && !(L[k] || []).some(c => /\d/.test(c.s))) k++;
  const n = Math.max(0, ...L.slice(h, k).map(l => (l || []).length)), cols = [];
  for (let j = 0; j < n; j++) { const w = []; for (let r = h; r < k; r++) { const t = ((L[r] || [])[j] || {}).s; if (t && w[w.length - 1] !== t) w.push(t); } cols.push(w.join(' ')); }
  return { cols, rows: L.slice(k).map(l => (l || []).map(c => c.s)) };
}
function pontua(textos, M) {
  const n = textos.map(norm); let s = 0;
  for (const f of M.ref) if (n.some(x => x && f.sin.includes(x))) s += 2; else if (n.some(x => x && f.sin.some(y => y.length > 3 && x.includes(y)))) s += 1;
  return s;
}
function acharCab(L, M) {
  let best = 0, bs = -1;
  for (let i = 0; i < Math.min(40, L.length); i++) { const s = pontua((L[i] || []).map(c => c.s), M); if (s > bs) { bs = s; best = i; } }
  return { h: best, score: bs };
}
function adivinhar(cols, M) {
  const n = cols.map(norm), map = {}, usado = new Set();
  for (const pass of [0, 1]) for (const f of M.ref) {
    if (map[f.k] != null) continue;
    for (const y of f.sin) {
      const j = n.findIndex((x, i) => !usado.has(i) && x && (pass === 0 ? x === y : y.length > 3 && x.includes(y)));
      if (j >= 0) { map[f.k] = j; usado.add(j); break; }
    }
  }
  return map;
}
const tagValida = t => t.length >= 3 && t.length <= 45 && /^[A-Z0-9][A-Z0-9\-_/.#()]*$/.test(t) && /[A-Z]/.test(t) && /\d/.test(t);
const letrasTag = t => { const m = /-([A-Z]+)-\d+[A-Z]?$/.exec(t); return m ? m[1] : ''; };
const regraForn = (M, ref) => M.fornecedor && M.fornecedor.regras.find(x => x.re.test(letrasTag(ref.tag)) && (!x.desc || x.desc.test(ref.tipo || '')));
/* Projeto de referência no RDO: nomenclatura sem a revisão (ex.: XX-XX-XX-LCA-EA-0000-001-4 → …-001; "Rev. 3"/"R3" removidos) */
const semRev = d => d.replace(/((?:\d{2}-){3}[A-Z]{2,4}-[A-Z]{2}-\d{4}-\d{3})-\d{1,2}(?![\w-])/g, '$1').replace(/\s*(?:\bRev\.?\s*|\bR)\d{1,2}\b/gi, '').replace(/\s{2,}/g, ' ').trim();
const refProj = r => { const d = String(r.ref.doc || r.ref.lista || '').trim(); if (!d || /^(Rotas da lista de cabos|EXEMPLO)$/.test(d)) return ''; const i = d.lastIndexOf(' · '); return semRev(i >= 0 ? d.slice(i + 3) : d); };
const nomeLista = nome => { const b = nome.replace(/\.[^.]+$/, ''); const m = /^([0-9][\w-]*?)(?:[_ ]+-[_ ]+|$)/.exec(b); return (m ? m[1] : b).slice(0, 60); };
function analisar(I, aba, mapa) {
  const M = MODS[I.mod], L = I.abas[aba] || [];
  const { h, score } = acharCab(L, M), T = tabela(L, h, I.tipo), map = mapa || adivinhar(T.cols, M);
  const itens = [];
  if (map.tag != null && score >= 5) for (const row of T.rows) {
    const tag = normTag(row[map.tag]); if (!tagValida(tag)) continue;
    const ref = {};
    for (const f of M.ref) if (map[f.k] != null) { let v = String(row[map[f.k]] ?? '').trim(); if (f.t === 'num' && v) { const x = num(v); v = typeof x === 'number' ? String(Math.round(x * 100) / 100) : v; } if (v !== '') ref[f.k] = v; }
    ref.tag = tag;
    if (I.mod === 'cabos') { if (I.disc && !ref.disc) ref.disc = I.disc; if (!ref.doc) ref.doc = nomeLista(I.nome); }
    else if (!ref.lista) ref.lista = nomeLista(I.nome);
    itens.push(ref);
  }
  return { h, cols: T.cols, map, itens };
}
function vImportar() {
  if (!pode('admin')) { V.innerHTML = '<div class="empty"><h3>Importação restrita ao administrador</h3><p>Peça ao administrador para importar ou atualizar as listas da obra.</p></div>'; return; }
  V.innerHTML = `<div class="h"><div><h1>Importar listas da obra</h1><p class="sub">Listas de cabos (LCA) e de instrumentos (LIN) em Excel, como vêm do projeto. Reimportar uma revisão atualiza o cadastro e mantém as etapas já lançadas.</p></div></div>
  <section class="card"><div class="fields"><label class="fld"><span>Importar para</span><select id="iMod"><option value="cabos">Lista de cabos</option><option value="instr">Lista de instrumentos</option></select></label>
  <label class="fld"><span>Arquivo (.xlsx, .xls, .csv ou .pdf)</span><input type="file" id="iArq" accept=".xlsx,.xls,.xlsm,.csv,.pdf"></label></div>
  <div class="row" style="margin-top:12px"><button class="btn sm" id="modeloC" type="button">Modelo simples · cabos</button><button class="btn sm" id="modeloI" type="button">Modelo simples · instrumentos</button></div>
  <p class="note">As listas ficam só no seu servidor da equipe (planilha Google), não no código do app.</p></section><div id="iPrev"></div>`;
  $('#iMod').value = S.imp ? S.imp.mod : 'cabos';
  $('#iMod').onchange = () => { if (S.imp) { S.imp.mod = $('#iMod').value; prepImp(); } };
  $('#iArq').onchange = async e => {
    const f = e.target.files[0]; if (!f) return; $('#iPrev').innerHTML = '<p>Lendo arquivo…</p>';
    const nl = norm(f.name);
    if (/\blin\b|instrumentos/.test(nl) && !/cabos/.test(nl)) $('#iMod').value = 'instr'; else if (/\blca\b|cabos/.test(nl)) $('#iMod').value = 'cabos';
    try { const d = await lerArquivo(f); S.imp = { ...d, nome: f.name, mod: $('#iMod').value, na: true, forn: MODS.instr.fornecedor.detecta.test(nl), disc: /eletrica/.test(nl) ? 'Elétrica' : /instrumentac/.test(nl) ? 'Instrumentação' : /automac/.test(nl) ? 'Automação' : '' }; prepImp(); }
    catch (err) { $('#iPrev').innerHTML = `<p class="note" style="color:var(--bad)">Não foi possível ler: ${esc(err.message)}</p>`; }
  };
  $('#modeloC').onclick = () => modelo('cabos'); $('#modeloI').onclick = () => modelo('instr');
  if (S.imp) prevImp();
}
function prepImp() {
  const I = S.imp;
  I.res = {}; for (const a of Object.keys(I.abas)) I.res[a] = analisar(I, a);
  const boas = Object.keys(I.res).filter(a => I.res[a].itens.length);
  I.aba = boas.length > 1 ? '*' : boas[0] || Object.keys(I.abas)[0];
  prevImp();
}
/* TAG dupla da lista (ex.: 08-0000-TIT/TE-001) vira dois instrumentos: 08-0000-TIT-001 e 08-0000-TE-001 */
const TIPO_ELEM = { TE: 'ELEMENTO DE TEMPERATURA', PE: 'ELEMENTO DE PRESSÃO', FE: 'ELEMENTO DE VAZÃO', LE: 'ELEMENTO DE NÍVEL' };
function dividirTag(ref) {
  const m = /^(.*-)([A-Z]+)\/([A-Z]+)(-\d+[A-Z]?)$/.exec(ref.tag || ''); if (!m) return [ref];
  const a = m[1] + m[2] + m[4], b = m[1] + m[3] + m[4];
  return [{ ...ref, tag: a, origemTag: ref.tag, integrado: b }, { ...ref, tag: b, tipo: TIPO_ELEM[m[3]] || ref.tipo, origemTag: ref.tag, integrado: a }];
}
function itensImp(I) {
  const abas = I.aba === '*' ? Object.keys(I.res) : [I.aba], M = MODS[I.mod], vistos = new Map();
  for (const a of abas) for (const ref0 of I.res[a].itens) for (const ref of I.mod === 'instr' ? dividirTag(ref0) : [ref0]) { if (I.mod === 'instr' && I.forn && !regraForn(M, ref)) continue; const k = M.chave(ref); vistos.set(k, { ...(vistos.get(k) || {}), ...ref }); }
  return [...vistos.values()];
}
const abasTot = I => new Set((I.aba === '*' ? Object.keys(I.res) : [I.aba]).flatMap(a => I.res[a].itens.map(r => r.tag))).size;
function prevImp() {
  const I = S.imp, M = MODS[I.mod], uma = I.aba !== '*', R = uma ? I.res[I.aba] : null;
  const itens = itensImp(I), novos = itens.filter(r => !vivo(S.recs.get(I.mod + ':' + M.chave(r)))).length;
  const nNA = I.mod === 'instr' && I.na && !I.forn ? itens.reduce((s, r) => s + (M.autoNA || []).filter(x => NA(r[x.campo])).reduce((t, x) => t + x.etapas.length, 0), 0) : 0;
  const abasOk = Object.keys(I.res).filter(a => I.res[a].itens.length);
  const opt = sel => `<option value="">— não importar —</option>${R.cols.map((c, j) => `<option value="${j}"${sel === j ? ' selected' : ''}>${esc((c || 'Coluna ' + (j + 1)).slice(0, 60))}</option>`).join('')}`;
  const mostra = M.ref.filter(f => itens.some(r => r[f.k]));
  $('#iPrev').innerHTML = `<section style="margin-top:18px"><h3>${esc(I.nome)}</h3>
  <div class="fields" style="margin:12px 0"><label class="fld"><span>Aba</span><select id="iAba">${abasOk.length > 1 ? `<option value="*"${I.aba === '*' ? ' selected' : ''}>Todas as abas com lista (${abasOk.length})</option>` : ''}${Object.keys(I.abas).map(a => `<option value="${esc(a)}"${a === I.aba ? ' selected' : ''}>${esc(a)} · ${I.res[a].itens.length} itens</option>`).join('')}</select></label>
  ${uma ? `<label class="fld"><span>Linha do cabeçalho</span><input id="iH" type="number" min="1" value="${R.h + 1}" inputmode="numeric"></label>` : ''}
  ${I.mod === 'cabos' ? `<label class="fld"><span>Disciplina desta lista</span><select id="iDisc"><option value="">Não informar</option>${M.ref[1].o.map(o => `<option${o === I.disc ? ' selected' : ''}>${o}</option>`).join('')}</select></label>` : ''}</div>
 ${I.mod === 'instr' ? `<label class="chk"><input type="checkbox" id="iForn" ${I.forn ? 'checked' : ''}> Lista de painel do fornecedor (WHCP): importar só transmissores, solenoides e itens com calibração; as demais etapas ficam N/A (montado de fábrica)</label>
  ${I.forn ? `<p class="note" style="margin:4px 0 0 32px">${M.fornecedor.regras.map(x => `${itens.filter(r => x === regraForn(M, r)).length} ${x.nome}`).join(' · ')} · mais o próprio painel WHCP (montagem e tubings de interligação) · ${abasTot(I) - itens.length} válvulas manuais e outros itens ficam de fora</p>` : ''}` : ''}
  ${I.mod === 'instr' && !I.forn ? `<label class="chk"><input type="checkbox" id="iNA" ${I.na ? 'checked' : ''}> Guardar como dica as etapas que a lista indica N/A (típico elétrico, típico de processo, diagrama de malha) · ${nNA} etapa(s)</label>` : ''}
  ${uma ? `<details class="card" style="margin-top:10px"><summary style="font-weight:700;cursor:pointer;min-height:32px">Correspondência de colunas (${Object.keys(R.map).length} encontradas)</summary><div class="fields" style="margin-top:10px">${M.ref.map(f => `<label class="fld"><span>${esc(f.l)}${f.k === 'tag' ? ' (obrigatório)' : ''}</span><select data-map="${f.k}">${opt(R.map[f.k])}</select></label>`).join('')}</div></details>` : ''}
  <h3 style="font-size:17px;margin:16px 0 6px">Prévia</h3><div class="scroll"><table class="tbl"><thead><tr>${mostra.map(f => `<th>${esc(f.l)}</th>`).join('')}</tr></thead><tbody>${itens.slice(0, 8).map(r => `<tr>${mostra.map(f => `<td>${esc(r[f.k] ?? '')}</td>`).join('')}</tr>`).join('') || '<tr><td>Nenhum item encontrado. Confira a aba, a linha do cabeçalho e a coluna da TAG.</td></tr>'}</tbody></table></div>
  <div class="row" style="margin-top:14px"><button class="btn pri" id="iGo" type="button" ${itens.length ? '' : 'disabled'}>Importar ${itens.length} ${M.ums}</button><span class="note">${novos} novos · ${itens.length - novos} já cadastrados (cadastro atualizado, etapas mantidas)</span></div></section>`;
  $('#iAba').onchange = e => { I.aba = e.target.value; prevImp(); };
  if ($('#iDisc')) $('#iDisc').onchange = e => { I.disc = e.target.value; for (const a of Object.keys(I.abas)) I.res[a] = analisar(I, a, a === I.aba ? I.res[a].map : null); prevImp(); };
  if ($('#iForn')) $('#iForn').onchange = e => { I.forn = e.target.checked; prevImp(); };
  if ($('#iNA')) $('#iNA').onchange = e => { I.na = e.target.checked; prevImp(); };
  if ($('#iH')) $('#iH').onchange = e => { const h = Math.max(0, (parseInt(e.target.value, 10) || 1) - 1), L = I.abas[I.aba]; const T = tabela(L, h, I.tipo); I.res[I.aba] = analisarH(I, I.aba, h, adivinhar(T.cols, M)); prevImp(); };
  for (const s of document.querySelectorAll('[data-map]')) s.onchange = e => { const v = e.target.value, map = { ...R.map }; if (v === '') delete map[s.dataset.map]; else map[s.dataset.map] = +v; I.res[I.aba] = analisarH(I, I.aba, R.h, map); prevImp(); };
  $('#iGo').onclick = () => importar(I, itens);
}
/* Reanalisa com linha de cabeçalho e correspondência escolhidas pelo usuário */
function analisarH(I, aba, h, map) {
  const M = MODS[I.mod], T = tabela(I.abas[aba], h, I.tipo);
  const itens = [];
  if (map.tag != null) for (const row of T.rows) {
    const tag = normTag(row[map.tag]); if (!tagValida(tag)) continue;
    const ref = {}; for (const f of M.ref) if (map[f.k] != null) { const v = String(row[map[f.k]] ?? '').trim(); if (v !== '') ref[f.k] = f.t === 'num' ? v.replace(',', '.') : v; }
    ref.tag = tag;
    if (I.mod === 'cabos') { if (I.disc && !ref.disc) ref.disc = I.disc; if (!ref.doc) ref.doc = nomeLista(I.nome); } else if (!ref.lista) ref.lista = nomeLista(I.nome);
    itens.push(ref);
  }
  return { h, cols: T.cols, map, itens };
}
function importar(I, itens) {
  const M = MODS[I.mod], now = Date.now(), mud = [];
  let nNA = 0;
  for (const novo of itens) {
    const id = I.mod + ':' + M.chave(novo), comb = novo.origemTag ? S.recs.get(I.mod + ':' + normTag(novo.origemTag)) : null;
    if (vivo(comb) && !S.recs.get(id)) S.recs.set(id, { id, mod: I.mod, ref: { ...novo }, refAt: now, et: JSON.parse(JSON.stringify(comb.et || {})) });
    const old = S.recs.get(id);
    const ref = { ...(vivo(old) ? old.ref : {}), ...novo }; delete ref._del;
    const r = old ? { ...old, ref, refAt: now, et: { ...old.et } } : { id, mod: I.mod, ref, refAt: now, et: {} };
    const rf = I.mod === 'instr' && I.forn ? regraForn(M, ref) : null;
    if (rf) { if (!ref.area) ref.area = M.fornecedor.area; for (const et of M.etapas) if (!rf.aplica.includes(et.k) && !r.et[et.k]) { r.et[et.k] = dicaNA((rf.obs && rf.obs[et.k]) || M.fornecedor.motivo, now, S.cfg.user); nNA++; } }
    else if (I.mod === 'instr' && I.na) for (const x of M.autoNA || []) if (NA(ref[x.campo])) for (const k of x.etapas) if (!r.et[k]) { r.et[k] = dicaNA(x.motivo, now, S.cfg.user); nNA++; }
    r.upd = now; r.dirty = 1; S.recs.set(id, r); mud.push(r);
  }
  for (const tg of new Set(itens.map(x => x.origemTag).filter(Boolean))) { const c = S.recs.get(I.mod + ':' + normTag(tg)); if (vivo(c)) { c.ref = { ...c.ref, _del: 1 }; c.refAt = now; c.upd = now; c.dirty = 1; mud.push(c); } }
  if (I.mod === 'instr' && I.forn && M.fornecedor.painel) {
    const P = M.fornecedor.painel, ref = { tag: P.tag, tipo: P.tipo, servico: P.servico, area: M.fornecedor.area, lista: nomeLista(I.nome) }, id = 'instr:' + M.chave(ref);
    if (!vivo(S.recs.get(id))) { const et = {}; for (const [k, obs] of Object.entries(P.na)) et[k] = dicaNA(obs, now, S.cfg.user); const r = { id, mod: 'instr', ref, refAt: now, et, upd: now, dirty: 1 }; S.recs.set(id, r); mud.push(r); }
  }
  persist(mud); agendaSync(); S.imp = null; S.q[I.mod].f = ''; S.q[I.mod].t = '';
  const nT = I.mod === 'cabos' ? gerarTrechos() : 0;
  toast(`${mud.length} ${M.ums} importados${nNA ? ` · ${nNA} dicas de N/A da lista (as etapas ficam pendentes)` : ''}${nT ? ` · ${nT} trechos de infraestrutura criados pelas rotas` : ''}`, 4500); location.hash = I.mod;
}
async function modelo(m) {
  try { await load('xlsx'); const M = MODS[m]; const ws = XLSX.utils.aoa_to_sheet([M.ref.map(f => f.l)]); ws['!cols'] = M.ref.map(() => ({ wch: 24 }));
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, M.curto);
    await entregar(blobXlsx(wb), `Modelo_${M.curto}.xlsx`);
  } catch (e) { toast(e.message, 5000); }
}

/* ================= RELATÓRIOS (RDO) ================= */
const blobXlsx = wb => new Blob([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
async function entregar(blob, nome, compartilhar) {
  const file = new File([blob], nome, { type: blob.type });
  if (compartilhar) {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: nome }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    toast('Este aparelho não compartilha arquivos direto — baixando para você enviar.', 4000);
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
const listaTags = (arr0, n = 20) => { const c = new Map(); for (const t of arr0) c.set(t, (c.get(t) || 0) + 1); const arr = [...c].map(([t, q]) => q > 1 ? `${t} (${q} cabos)` : t); return arr.length > n ? arr.slice(0, n).join(', ') + ` e mais ${arr.length - n}` : arr.join(', '); };
/* "+X un" do item: não repete quando a etapa concluída/iniciada já aparece na linha (equipamento de 1 unidade) */
const udTxt = v => v.md && v.md.ud && !porUn(v.r).length && !(v.r.mod === 'equip' && nn(v.r.ref.qtd) <= 1 && (v.ets.length || (v.ini || []).length)) ? `+${fm(v.md.ud)} un` : '';
const descMov = (v, longo) => [...v.ets.map(e => longo ? e.l : e.c), ...(v.ini || []).map(e => `${longo ? e.l : e.c} iniciada`), ...((v.md && v.md.det) || []).map(x => `${longo ? x.e.l : capL(curtoE(x.e, v.r))} +${fm(x.d)} ${unE(x.e, v.r)} (${totT(x.t, pvE(x.e, v.r), unE(x.e, v.r))})`), v.md && v.md.d ? `+${fm(v.md.d)} m` : '', udTxt(v)].filter(Boolean).join(', ');
const dmx = d => d ? brData(d).slice(0, 5) : '';
const descMovD = v => [...v.ets.map(e => `${e.c} (concluída${(v.r.et[e.k] || {}).data ? ' em ' + dmx(v.r.et[e.k].data) : ''})`), ...(v.ini || []).map(e => `${e.c} (em andamento${(v.r.et[e.k] || {}).ini ? ' desde ' + dmx(v.r.et[e.k].ini) : ''})`), ...((v.md && v.md.det) || []).map(x => `${capL(curtoE(x.e, v.r))} +${fm(x.d)} ${unE(x.e, v.r)} (${totT(x.t, pvE(x.e, v.r), unE(x.e, v.r))})`), v.md && v.md.d ? `+${fm(v.md.d)} m` : '', udTxt(v)].filter(Boolean).join(', ');
const opcional = m => m === 'infra' || m === 'equip';
const modsAtivos = () => Object.keys(MODS).filter(m => !opcional(m) || doMod(m).length);
function textoRDO(dia) {
  const ND = nd(dia), NDc = ND[0].toUpperCase() + ND.slice(1), DD = ehPer(dia) ? 'do período' : 'do dia';
  const L = [`RDO - Elétrica e Instrumentação - ${OBRA}`, rotStatus(dia), ...(emitidoRDO(dia) ? [emitidoRDO(dia)] : []), ''];
  const LP = progP(dia).filter(x => ehEI(x.r.ref.disc)), FM = foraManualP(dia), FA = foraAutoP(dia);
  if (LP.length || FM.length) { const AP = aderencia(LP); L.push('PROGRAMAÇÃO × EXECUTADO'); if (LP.length) { L.push(`Aderência: ${Math.round(AP.pAtiv)}% das atividades (${AP.ok} atendidas, ${AP.parc} parciais, ${AP.nao} não atendidas) · ${Math.round(AP.pQtd)}% das quantidades`); for (const x of LP) L.push(`- ${x.r.ref.atividade}: prog. ${fm(x.prev)} ${x.r.ref.un} · real ${fm(x.real)} ${x.r.ref.un} (${(x.st === 'rep' ? linhaAtiv(x).txt : TXT_A[x.st])})${(x.st === 'nao' || x.st === 'parc') && motP(x.r, dia) ? ' · Motivo: ' + motP(x.r, dia) : ''}`); }
    if (FA.length || FM.length) { L.push('Fora da programação:'); for (const x of FA) L.push(`- ${x.l}: ${fm(x.q)} ${x.un}`); for (const r of FM) L.push(`- ${r.ref.atividade}${r.ref.qtd ? ': ' + fm(nn(r.ref.qtd)) + ' ' + (r.ref.un || '') : ''}${r.ref.sit ? ' (' + r.ref.sit.toLowerCase() + ')' : ''}`); } L.push(''); }
  for (const m of modsAtivos()) {
    const s = stats(m, dia), M = MODS[m];
    L.push(M.nome.toUpperCase());
    if (m === 'cabos') L.push(`Metros lançados: ${fm(s.mt.feito)} de ${fm(s.mt.prev)} m (${fmt(pct(s.mt.feito, s.mt.prev), 0)}%)${s.mt.dia ? ` · ${ND}: ${fm(s.mt.dia)} m` : ''}`);
    if (m === 'equip') L.push(`Montado: ${fm(s.mt.un)} de ${fm(s.mt.prev)} un${s.mt.unDia ? ` · ${ND}: ${fm(s.mt.unDia)} un` : ''}`);
    if (m === 'infra') { L.push(`Montado: ${fm(s.mt.feito)} m${s.mt.un ? ` e ${fm(s.mt.un)} un` : ''}${s.mt.dia || s.mt.unDia ? ` · ${ND}: ${fm(s.mt.dia)} m${s.mt.unDia ? ` e ${fm(s.mt.unDia)} un` : ''}` : ''}`);
      for (const r of doMod('infra')) for (const x of meds(r)) if (noDia(x.data, dia)) L.push(`- ${r.ref.tag} (${M.sub(r.ref)}): ${fm(nn(x.qtd))} ${x.un || 'm'}${x.obs ? ' - ' + x.obs : ''}`); }
    const ex = s.et.filter(x => x.d);
    if (!ex.length) L.push(`Executado ${ND}: sem avanço registrado.`);
    else { L.push(`Executado ${ND}:`); for (const x of ex) L.push(`- ${x.e.l}: ${x.d} (${listaTags(s.movDia.filter(v => v.ets.includes(x.e)).map(v => v.r.ref.tag))})`); }
    if (m === 'equip' || m === 'infra') for (const v of s.movDia) { const d = descMovD(v); if (!d) continue; L.push(`  * ${v.r.ref.tag}: ${d}`); const ob = [...v.ets, ...(v.ini || [])].map(e => porUn(v.r).includes(e.k) ? '' : limpaObs((v.r.et[e.k] || {}).obs)); for (const x of ((v.md && v.md.det) || [])) { const ms = meds(v.r).filter(y => y.e === x.e.k && noDia(y.data, dia) && y.obs).map(y => limpaObs(y.obs)); ob.push(ms.length ? ms.join('; ') : porUn(v.r).includes(x.e.k) ? '' : limpaObs((v.r.et[x.e.k] || {}).obs)); } for (const o of [...new Set(ob.filter(Boolean))]) L.push(`      > ${o}`); }
    if (s.concDia) L.push(`${M.ums[0].toUpperCase() + M.ums.slice(1)} concluídos ${ND}: ${s.concDia}`);
    L.push(`Avanço geral: ${s.conc} de ${s.total} ${M.ums} concluídos (${fmt(pct(s.conc, s.total))}%) · ${s.pend} pendentes · avanço por etapas ${fmt(s.fis)}%`, '');
  }
  { const PG = panF(panGrupos()); if (PG.length) { L.push(`PANORAMA GERAL (acumulado até ${brData(dia).slice(0, 5)})`); for (const g of PG) L.push(`- ${g.nome}: ${Math.round(pct(g.sit.ok, g.tot))}% concluído (${g.sit.ok} de ${g.tot}${g.etp ? ' etapas' : ''}) · ${g.ex}`); L.push(''); } }
  const TT = panOn('testes') ? testes(dia).filter(t => t.tot) : [];
  if (TT.length) { L.push('TESTES E CALIBRAÇÕES'); for (const t of TT) L.push(`- ${t.l}: ${t.aprov} aprovados, ${t.anal} em análise, ${t.reprov} reprovados, ${t.pend} a executar${t.dia ? ` (${t.dia} ${ND})` : ''}`); L.push(''); }
  const RP = resumoP(dia);
  if (RP.ps.length) { L.push('PENDÊNCIAS'); L.push(`${RP.ab.length} abertas (${PEND.prior.map(p => `${RP.porP[p]} ${p.toLowerCase()}`).join(', ')}) · ${RP.co.length} concluídas · ${ND}: ${RP.novas} novas, ${RP.fechadas} concluídas`); for (const r of RP.ab.filter(r => r.ref.prioridade === 'Alta').slice(0, 15)) L.push(`- [Alta] ${r.ref.tag ? r.ref.tag + ': ' : ''}${r.ref.titulo}`); }
  L.push(...relTexto(dia));
  L.push(...atenTexto(atenDoPeriodo(dia), dia));
  { const F2 = fotosRDO(dia, atenDoPeriodo(dia)), n = F2.ger.length + F2.at.length; if (n) L.push('', fotosLinha(n)); }
  return L.join('\n').trim();
}
function tabelaDia(s) {
  return `<div class="scroll"><table class="tbl"><thead><tr><th>Etapa</th><th class="num">No dia</th><th class="num">Acum.</th><th class="num">Prev.</th><th class="num">%</th></tr></thead><tbody>${s.et.map(x => `<tr${x.d ? ' class="hl"' : ''}><td>${esc(x.e.l)}</td><td class="num">${x.d || ''}</td><td class="num">${x.ok}</td><td class="num">${x.aplic}</td><td class="num">${fmt(pct(x.ok, x.aplic))}%</td></tr>`).join('')}</tbody></table></div>`;
}
/* ---------- Planilha de controle no formato da obra ---------- */
const XMIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
function marca(et, e) {
  const s = estado(et, e);
  if (s === 'na') return 'N/A';
  if (s === 'fail') return 'Reprovado';
  if (s === 'and') return 'Testado';
  if (s === 'ok') return et.teste ? 'Aprovado' : 'OK';
  return '';
}
const obsItem = r => MODS[r.mod].etapas.map(e => { const x = r.et[e.k]; return x && x.obs && !x.auto ? `${e.c}: ${x.obs}` : ''; }).filter(Boolean).join(' | ');
function linhasControle(m) {
  const M = MODS[m], rs = doMod(m).sort(porTag);
  const cols = [['Item', null, 6], ...M.modelo, ['Status', null, 11], ['Observações', null, 34]];
  const linhas = rs.map((r, i) => cols.map(([h, f]) => {
    if (h === 'Item') return i + 1;
    if (h === 'Status') return status(r).k === 'ok' ? 'Concluído' : 'Pendente';
    if (h === 'Observações') return obsItem(r);
    if (typeof f === 'function') { const v = f(r); return v ?? ''; }
    return marca(M.etapas.find(e => e.k === f), r.et[f]);
  }));
  const datas = [['TAG', ...(m === 'cabos' ? ['Formação', 'Para'] : ['Tipo']), ...M.etapas.map(e => e.l)], ...rs.map(r => [r.ref.tag, ...(m === 'cabos' ? [r.ref.formacao || '', r.ref.destino || ''] : [r.ref.tipo || '']), ...M.etapas.map(e => { const x = r.et[e.k]; return x && x.st === 'ok' ? brData(x.data) : x && x.st === 'na' ? 'N/A' : ''; })])];
  return { M, cols, linhas, datas };
}
async function gerarControle(m, share) {
  const { M, cols, linhas, datas } = linhasControle(m), titulo = `${M.titulo} - ${OBRA.toUpperCase()}`, nome = `Controle_${M.curto}_${OBRA.replace(/\s+/g, '')}_${hoje()}.xlsx`;
  let blob;
  try {
    await load('exceljs');
    const wb = new ExcelJS.Workbook(); wb.creator = S.cfg.user || 'Controle de Obra';
    const ws = wb.addWorksheet(M.curto, { views: [{ state: 'frozen', ySplit: 2 }], pageSetup: { orientation: 'landscape', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
    ws.columns = cols.map(c => ({ width: c[2] }));
    const brd = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } }, fonte = { name: 'Aptos Narrow', size: 9 };
    ws.mergeCells(1, 1, 1, cols.length);
    const t = ws.getCell(1, 1); t.value = titulo; t.font = { ...fonte, size: 16, bold: true, color: { argb: 'FFFFFFFF' } };
    t.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF275317' } }; t.alignment = { horizontal: 'center', vertical: 'middle' }; ws.getRow(1).height = 45;
    const hr = ws.getRow(2); hr.height = 48;
    cols.forEach((c, j) => { const x = hr.getCell(j + 1); x.value = c[0]; x.font = { ...fonte, bold: true, color: { argb: 'FF3A7D22' } }; x.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDAF2D0' } }; x.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; x.border = brd; });
    linhas.forEach((l, i) => { const row = ws.getRow(i + 3); l.forEach((v, j) => { const x = row.getCell(j + 1); x.value = v === '' ? null : v; x.border = brd;
      x.alignment = { horizontal: j === l.length - 1 ? 'left' : 'center', vertical: 'middle', wrapText: true };
      const cor = v === 'Reprovado' ? 'FFC0261B' : (v === 'Concluído' || v === 'Aprovado' || v === 'OK') ? 'FF1F7A3A' : v === 'Pendente' ? 'FF9A6A00' : null;
      x.font = cor ? { ...fonte, bold: j === l.length - 2, color: { argb: cor } } : fonte; }); });
    ws.autoFilter = { from: { row: 2, column: 1 }, to: { row: 2, column: cols.length } };
    const L = logoRDO(); if (L) { try { const id = wb.addImage({ base64: L.src, extension: /jpeg/.test(L.src.slice(0, 20)) ? 'jpeg' : 'png' }); const lh = 44; ws.addImage(id, { tl: { col: 0.15, row: 0.2 }, ext: { width: Math.round(L.w * lh / L.h), height: lh } }); } catch (e) {} }
    const wd = wb.addWorksheet('Datas de execução', { views: [{ state: 'frozen', ySplit: 1 }] });
    wd.addRows(datas); wd.columns = datas[0].map((h, j) => ({ width: j ? 14 : 20 }));
    wd.getRow(1).eachCell(x => { x.font = { ...fonte, bold: true, color: { argb: 'FF3A7D22' } }; x.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDAF2D0' } }; x.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; x.border = brd; });
    wd.getRow(1).height = 40;
    blob = new Blob([await wb.xlsx.writeBuffer()], { type: XMIME });
  } catch (e) {
    await load('xlsx');
    const ws = XLSX.utils.aoa_to_sheet([[titulo], cols.map(c => c[0]), ...linhas]);
    ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: cols.length - 1 } }]; ws['!cols'] = cols.map(c => ({ wch: c[2] }));
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, M.curto); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(datas), 'Datas de execução');
    blob = blobXlsx(wb);
  }
  await entregar(blob, nome, share);
}
function periodoRDO() {
  const R = S.rdo || (S.rdo = { modo: 'dia', de: '', ate: '', dias: [] }), h = hoje();
  if (R.enx === undefined) R.enx = true;
  if (R.modo === 'geral') return h + '|*';
  if (R.modo === 'semana') { const ss = semanas(); if (!R.seg || !ss.includes(R.seg)) R.seg = ss.includes(segunda(h)) ? segunda(h) : ss[0] || ''; const ds = R.seg ? diasDaSemana(R.seg).filter(d => d <= h) : []; return !ds.length ? h : ds.length === 1 ? ds[0] : ds[ds.length - 1] + '|' + ds.join(','); }
  if (R.modo === 'periodo') { let de = R.de || segunda(h), ate = R.ate || h; if (de > ate) [de, ate] = [ate, de]; const L = []; for (let d = de; d <= ate && L.length < 92; d = dataMenos(d, -1)) L.push(d); return L.length > 1 ? ate + '|' + L.join(',') : ate; }
  if (R.modo === 'varios') { const L = [...new Set(R.dias)].sort(); return !L.length ? h : L.length === 1 ? L[0] : L[L.length - 1] + '|' + L.join(','); }
  return S.dia || h;
}
function vRel() {
  syncPendAuto();
  const R = S.rdo || (S.rdo = { modo: 'dia', de: '', ate: '', dias: [] }), dia = periodoRDO(), h = hoje();
  const cont = {}; for (const m of Object.keys(MODS)) for (const r of doMod(m)) for (const x of Object.values(r.et || {})) if (x && x.data && (x.st === 'ok' || x.st === 'med')) cont[x.data] = (cont[x.data] || 0) + 1;
  const ult = []; for (let i = 0; i < 14; i++) ult.push(dataMenos(h, i));
  const sel = new Set(R.dias), ss = semanas().slice().sort(), dsSem = R.modo === 'semana' && R.seg ? diasDaSemana(R.seg) : [];
  if (R.modo === 'semana') { if (R.inclDia === undefined) R.inclDia = true; if (R.curva === undefined) R.curva = true; if (!R.cm) R.cm = 'so'; if (!R.cSel) R.cSel = []; const vd = dsSem.filter(d => d <= h); if (!R.diaDet || !vd.includes(R.diaDet)) R.diaDet = vd[vd.length - 1] || ''; }
  const segD = R.modo === 'dia' ? segunda(dia) : (R.modo === 'varios' || R.modo === 'periodo') ? segunda(fimP(dia)) : '', ssD = ss.filter(x => x <= segD), curvaDia = (R.modo === 'dia' || R.modo === 'varios' || R.modo === 'periodo') && R.curvaD && ssD.length ? (R.cmD === 'todas' ? ssD : ssD.includes(segD) ? [segD] : []) : [];
  const D = R.enx ? dadosRDO(dia, (R.modo === 'varios' || R.modo === 'periodo') ? { porDia: R.porDia !== false, ...(curvaDia.length ? { curva: curvaDia, curvaAte: fimP(dia) } : {}) } : R.modo === 'dia' ? (curvaDia.length ? { curva: curvaDia, curvaAte: dia } : {}) : R.modo === 'semana' && R.seg ? { seg: R.seg, diaDet: R.inclDia && R.diaDet ? dadosRDO(R.diaDet) : null, curva: R.curva ? (R.cm === 'todas' ? ss : R.cm === 'esc' ? (R.cSel.length ? R.cSel : [R.seg]) : [R.seg]) : null } : {}) : null;
  S.rdoD = D;
  const curvaBloco = (R.modo === 'varios' || R.modo === 'periodo') && R.enx && ssD.length ? `<div style="margin-top:12px"><label class="chk"><input type="checkbox" id="rCurvaD"${R.curvaD ? ' checked' : ''}> <span><b>Incluir a Curva S</b><br><span class="note">Programado × executado acumulado até o último dia do relatório</span></span></label>${R.curvaD ? `<div class="seg" role="group" aria-label="Semanas na curva" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));margin-top:8px">${[['so', 'Só a semana do relatório'], ['todas', 'Desde a 1ª semana']].map(([v, l]) => `<button type="button" data-cmd="${v}" aria-pressed="${(R.cmD || 'so') === v}">${l}</button>`).join('')}</div>` : ''}</div>` : '';
  const chipS = (on, attr, txt) => `<button type="button" class="chip" ${attr} aria-pressed="${on}" style="min-height:40px;font:inherit;font-size:14px;padding:6px 10px;cursor:pointer;${on ? 'background:#ffe600;color:#141414;border-color:#141414;font-weight:700' : 'background:none'}">${txt}</button>`;
  V.innerHTML = `<div class="h"><div><h1>Relatório para o RDO</h1><p class="sub">Avanço ${nd(dia)} (pela data informada em cada etapa) e avanço geral acumulado</p></div></div>
  <section class="card" style="margin-bottom:16px"><div class="seg" role="group" aria-label="Período do relatório" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr))">${[['dia', 'Dia'], ['varios', 'Vários dias'], ['periodo', 'Período'], ['semana', 'Semana'], ['geral', 'Geral (início até hoje)']].map(([v, l]) => `<button type="button" data-rm="${v}" aria-pressed="${R.modo === v}" style="padding:9px 2px;font-size:14px;line-height:1.15${v === 'geral' ? ';grid-column:span 2' : ''}">${l}</button>`).join('')}</div>
   <div style="margin-top:10px">${R.modo === 'dia' ? `<label class="fld" style="max-width:220px;margin:0"><span>Dia do relatório</span><input type="date" id="rDia" value="${esc(S.dia || h)}"></label>${R.enx && ssD.length ? `<label class="chk" style="margin-top:12px"><input type="checkbox" id="rCurvaD"${R.curvaD ? ' checked' : ''}> <span><b>Incluir a Curva S</b><br><span class="note">Programado × executado acumulado até o dia do relatório</span></span></label>${R.curvaD ? `<div class="seg" role="group" aria-label="Semanas na curva" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));margin-top:8px">${[['so', 'Só a semana do dia'], ['todas', 'Desde a 1ª semana']].map(([v, l]) => `<button type="button" data-cmd="${v}" aria-pressed="${(R.cmD || 'so') === v}">${l}</button>`).join('')}</div>${!ssD.includes(segD) && R.cmD !== 'todas' ? `<p class="note" style="margin:6px 0 0">A semana deste dia não tem programação importada.</p>` : ''}` : ''}` : ''}`
    : R.modo === 'periodo' ? `<div class="row"><label class="fld" style="margin:0"><span>De</span><input type="date" id="rDe" value="${esc(R.de || segunda(h))}"></label><label class="fld" style="margin:0"><span>Até</span><input type="date" id="rAte" value="${esc(R.ate || h)}"></label></div>`
    : R.modo === 'varios' ? `<p class="note" style="margin:0 0 6px">Toque nos dias que entram no relatório (o número é a quantidade de lançamentos do dia).</p><div class="chips" style="justify-content:flex-start">${ult.map(d => `<button type="button" class="chip" data-rd="${d}" aria-pressed="${sel.has(d)}" style="min-height:40px;font:inherit;font-size:14px;padding:6px 10px;cursor:pointer;${sel.has(d) ? 'background:#ffe600;color:#141414;border-color:#141414;font-weight:700' : 'background:none'}">${esc(diaCurto(d))}${cont[d] ? ` · ${cont[d]}` : ''}</button>`).join('')}</div>
      <div class="row" style="margin-top:8px"><label class="fld" style="margin:0"><span>Outro dia</span><input type="date" id="rMais"></label><button class="btn sm" type="button" id="rLimpa">Limpar seleção</button></div>${R.enx ? `<label class="chk" style="margin-top:12px"><input type="checkbox" id="rPorDia"${R.porDia !== false ? ' checked' : ''}> <span><b>Separar as atividades por dia</b><br><span class="note">Programado × executado de cada dia; pendências, panorama e testes uma vez no fim</span></span></label>` : ''}`
    : R.modo === 'semana' ? (!ss.length ? `<p class="note" style="margin:0">Importe a programação semanal (Mais → Programação) para gerar o RDO da semana.</p>` : `<p class="note" style="margin:0 0 6px">Semana da programação importada</p><div class="chips" style="justify-content:flex-start">${ss.map(s => { const dd = diasDaSemana(s); return chipS(s === R.seg, `data-rs="${s}"`, `${esc(rotSem(s))}${dd.length ? ' · ' + brData(dd[0]).slice(0, 2) + ' a ' + brData(dd[dd.length - 1]).slice(0, 5) : ''}`); }).join('')}</div>
      <label class="chk" style="margin-top:12px"><input type="checkbox" id="rInclDia"${R.inclDia ? ' checked' : ''}> <span><b>Incluir as atividades do dia</b><br><span class="note">Parte 1 do RDO: detalhe do dia escolhido</span></span></label>
      ${R.inclDia ? `<div class="chips" style="justify-content:flex-start;margin:6px 0 0 30px">${dsSem.filter(d => d <= h).map(d => chipS(d === R.diaDet, `data-rdd="${d}"`, `${dSem(d)} ${brData(d).slice(0, 2)}`)).join('')}</div>` : ''}
      <label class="chk" style="margin-top:12px"><input type="checkbox" id="rCurva"${R.curva ? ' checked' : ''}> <b>Incluir a Curva S</b></label>
      ${R.curva ? `<p class="note" style="margin:8px 0 6px">Semanas na curva</p><div class="seg" role="group" aria-label="Semanas na curva" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr))">${[['so', 'Só a semana do relatório'], ['esc', 'Escolher semanas'], ['todas', 'Todas as semanas']].map(([v, l]) => `<button type="button" data-cm="${v}" aria-pressed="${R.cm === v}" style="padding:8px 2px;font-size:13px;line-height:1.15">${l}</button>`).join('')}</div>
      ${R.cm === 'esc' ? `<div class="chips" style="justify-content:flex-start;margin-top:8px">${ss.map(s => chipS(R.cSel.includes(s), `data-cs="${s}"`, esc(rotSem(s)))).join('')}</div>` : ''}<p class="note" style="margin:6px 0 0">Sábado e domingo entram quando a programação de fim de semana for importada.</p>` : ''}`)
    : `<p class="note" style="margin:0">Tudo o que foi executado desde o início até hoje, com o avanço acumulado.</p>`}</div>
   ${curvaBloco}
   ${(() => { const c = panCfg(), L = [...panGrupos(), ...panTestes(dia)]; return `<div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--con)"><b>Avanço geral no RDO</b> <span class="note">(gráficos de rosca · vale para o enxuto e o detalhado)</span>
    <div class="seg" role="group" aria-label="Gráficos no RDO" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));margin-top:8px">${[['todos', 'Todos'], ['esc', 'Escolher'], ['nenhum', 'Nenhum']].map(([v, l]) => `<button type="button" data-pm="${v}" aria-pressed="${c.modo === v}">${l}</button>`).join('')}</div>
    ${c.modo === 'esc' ? `<div class="chips" style="justify-content:flex-start;margin-top:8px">${L.map(g => chipS(c.sel.includes(g.k), `data-pk="${esc(g.k)}"`, `<i style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${g.cor};margin-right:5px"></i>${esc(g.curto || g.nome)}`)).join('')}</div><p class="note" style="margin:6px 0 0">${c.sel.length ? c.sel.length + ' escolhido(s)' : 'Nenhum escolhido: o RDO sai sem gráficos'} · a escolha fica guardada para os próximos RDOs</p>` : c.modo === 'nenhum' ? '<p class="note" style="margin:6px 0 0">O RDO sai sem o panorama e sem os testes em rosca.</p>' : ''}</div>`; })()}
   <label class="chk" style="margin-top:12px;justify-content:space-between"><span><b>RDO enxuto</b><br><span class="note">Só o que avançou, com o panorama em gráficos. Desmarque para o RDO completo.</span></span><input type="checkbox" id="rEnx"${R.enx ? ' checked' : ''} style="width:24px;height:24px"></label>
   <p style="margin:10px 0 0"><b>Relatório:</b> ${esc(R.modo === 'semana' && R.seg ? `Semana ${rotSem(R.seg)} (${rotP(dia)})${R.inclDia && R.diaDet ? ' + dia ' + brData(R.diaDet).slice(0, 5) : ''}` : rotP(dia))}</p></section>
  ${fotosHTML('rdo:' + (ehPer(dia) ? fimP(dia) : dia), 'Registro fotográfico do dia', 'Fotos gerais das atividades. Entram no PDF, 6 por página. Desmarque "No RDO" para deixar uma foto de fora.')}
  <section class="card" style="margin-top:16px"><h2 style="font-size:21px">E-mail para o gestor</h2><p class="sub">Toque em <b>Copiar para e-mail</b> e cole no corpo do e-mail: tabelas, cores e barras vão junto.</p>
   <div class="assunto"><span class="note">Assunto</span><b id="rAss">${esc(assuntoRel(dia, D))}</b><button class="btn sm" type="button" id="rAssC">Copiar</button></div>
   <div class="row" style="margin-top:12px"><button class="btn pri" type="button" id="rMail">Copiar para e-mail</button><button class="btn" type="button" id="rTxt">Copiar texto simples</button></div>
   <div class="mailprev scroll" id="emailPrev">${D ? emailEnxuto(D) : emailRDOx(dia)}</div></section>
  <section class="card" style="margin-top:16px"><h2 style="font-size:21px">Arquivos</h2><p class="sub">${D ? 'PDF no mesmo formato do e-mail. O Excel traz o detalhe completo de cada item.' : `PDF e Excel com resumo, avanço ${esc(nd(dia))} e o detalhe de cada item.`}</p>
   <div class="row" style="margin-top:12px"><button class="btn pri" type="button" data-g="pdf" data-s="1">Compartilhar PDF</button><button class="btn" type="button" data-g="pdf">Baixar PDF</button><button class="btn" type="button" data-g="xlsx" data-s="1">Excel</button></div>
   ${(F2 => F2.ger.length + F2.at.length)(fotosRDO(D ? (D.semana ? D.semana.pw : D.p) : dia, atenDoPeriodo(D ? (D.semana ? D.semana.pw : D.p) : dia))) ? `<p class="note" style="margin:12px 0 4px">Só o registro fotográfico, sem o RDO — para anexar ao e-mail quando o RDO for colado no corpo.</p><div class="row"><button class="btn pri" type="button" data-gf="1">📷 Compartilhar registro fotográfico</button><button class="btn" type="button" data-gf="0">Baixar</button></div>` : ''}
   ${D ? '' : '<label class="chk"><input type="checkbox" id="rPend"> Incluir no PDF a lista de pendências por TAG</label>'}</section>
  <section class="card" style="margin-top:16px"><h2 style="font-size:21px">Planilhas de controle no formato da obra</h2><p class="sub">OK / N/A / Aprovado por etapa, status e observações, com uma aba das datas de execução.</p>
   <div class="row" style="margin-top:12px"><button class="btn pri" type="button" data-c="cabos" data-s="1">Controle de cabos</button><button class="btn" type="button" data-c="cabos">Baixar</button><button class="btn pri" type="button" data-c="instr" data-s="1">Controle de instrumentos</button><button class="btn" type="button" data-c="instr">Baixar</button><button class="btn pri" type="button" data-c="infra" data-s="1">Controle de infraestrutura</button><button class="btn" type="button" data-c="infra">Baixar</button></div></section>
  ${Object.keys(MODS).map(m => { const s = stats(m, dia), M = MODS[m]; return s.movDia.length ? `<details class="card" style="margin-top:16px"><summary style="font-weight:700;cursor:pointer;min-height:32px">${M.nome}: ${s.movDia.length} ${M.ums} com avanço ${nd(dia)} (abrir itens)</summary><div class="list" style="margin-top:8px">${s.movDia.map(v => `<button class="it" type="button" data-open="${esc(v.r.id)}"><span><span class="tag">${esc(v.r.ref.tag)}</span><span class="d">${esc(descMov(v))}</span></span><span class="chip ${v.st.k === 'ok' ? 'ok' : 'and'}">${v.st.k === 'ok' ? 'Concluído' : v.st.n + '/' + v.st.tot}</span></button>`).join('')}</div></details>` : ''; }).join('')}
  <details class="card" style="margin-top:16px"><summary style="font-weight:700;cursor:pointer">Texto simples (WhatsApp)</summary><pre class="rdo" id="rdoTxt">${esc(D ? textoEnxuto(D) : textoRDO(dia))}</pre></details>`;
  { const box = $('#emailPrev'), inner = box.firstElementChild, ajusta = () => { const w = box.clientWidth - 24; inner.style.zoom = w < 720 ? (w / 720).toFixed(3) : ''; }; ajusta(); const ro = new ResizeObserver(ajusta); ro.observe(box); }
  if ($('#rDia')) $('#rDia').onchange = e => { S.dia = e.target.value || hoje(); vRel(); };
  for (const b of V.querySelectorAll('[data-rs]')) b.onclick = () => { R.seg = b.dataset.rs; R.diaDet = ''; vRel(); };
  for (const b of V.querySelectorAll('[data-rdd]')) b.onclick = () => { R.diaDet = b.dataset.rdd; vRel(); };
  for (const b of V.querySelectorAll('[data-cm]')) b.onclick = () => { R.cm = b.dataset.cm; if (R.cm === 'esc' && !R.cSel.length && R.seg) R.cSel = [R.seg]; vRel(); };
  for (const b of V.querySelectorAll('[data-cs]')) b.onclick = () => { const s = b.dataset.cs; R.cSel = R.cSel.includes(s) ? R.cSel.filter(x => x !== s) : [...R.cSel, s]; vRel(); };
  if ($('#rInclDia')) $('#rInclDia').onchange = e => { R.inclDia = e.target.checked; vRel(); };
  if ($('#rCurva')) $('#rCurva').onchange = e => { R.curva = e.target.checked; vRel(); };
  $('#rEnx').onchange = e => { R.enx = e.target.checked; vRel(); };
  for (const b of V.querySelectorAll('[data-pm]')) b.onclick = () => { const c = panCfg(); S.cfg.rdoPan = { ...c, modo: b.dataset.pm }; saveCfg(); vRel(); };
  for (const b of V.querySelectorAll('[data-pk]')) b.onclick = () => { const c = panCfg(), k = b.dataset.pk; S.cfg.rdoPan = { ...c, sel: c.sel.includes(k) ? c.sel.filter(x => x !== k) : [...c.sel, k] }; saveCfg(); vRel(); };
  if ($('#rCurvaD')) $('#rCurvaD').onchange = e => { R.curvaD = e.target.checked; vRel(); };
  for (const b of V.querySelectorAll('[data-cmd]')) b.onclick = () => { R.cmD = b.dataset.cmd; vRel(); };
  for (const b of V.querySelectorAll('[data-rm]')) b.onclick = () => { R.modo = b.dataset.rm; if (R.modo === 'varios' && !R.dias.length) R.dias = [S.dia || h]; vRel(); };
  for (const b of V.querySelectorAll('[data-rd]')) b.onclick = () => { const d = b.dataset.rd; R.dias = R.dias.includes(d) ? R.dias.filter(x => x !== d) : [...R.dias, d]; vRel(); };
  if ($('#rPorDia')) $('#rPorDia').onchange = e => { R.porDia = e.target.checked; vRel(); };
  if ($('#rMais')) $('#rMais').onchange = e => { const d = e.target.value; if (d && !R.dias.includes(d)) R.dias = [...R.dias, d]; vRel(); };
  if ($('#rLimpa')) $('#rLimpa').onclick = () => { R.dias = []; vRel(); };
  if ($('#rDe')) $('#rDe').onchange = e => { R.de = e.target.value; vRel(); };
  if ($('#rAte')) $('#rAte').onchange = e => { R.ate = e.target.value; vRel(); };
  ligaFotos(vRel);
  $('#rMail').onclick = async () => { const ok = await copiarRico(D ? emailEnxuto(D) : emailRDOx(dia), D ? textoEnxuto(D) : textoRDO(dia), $('#emailPrev')); toast(ok ? 'Copiado — cole no corpo do e-mail' : 'Selecionei o relatório: toque em Copiar no menu do aparelho', 4000); };
  $('#rAssC').onclick = async () => { try { await navigator.clipboard.writeText(assuntoRel(dia, D)); toast('Assunto copiado'); } catch (e) { toast('Não foi possível copiar'); } };
  $('#rTxt').onclick = async () => { const t = D ? textoEnxuto(D) : textoRDO(dia); try { await navigator.clipboard.writeText(t); toast('Texto copiado'); } catch (e) { const d = $('#rdoTxt').closest('details'); d.open = true; const sel = getSelection(), rg = document.createRange(); rg.selectNodeContents($('#rdoTxt')); sel.removeAllRanges(); sel.addRange(rg); toast('Texto selecionado — use Copiar do aparelho'); } };
  for (const b of V.querySelectorAll('[data-c]')) b.onclick = async () => { b.disabled = true; const t = b.textContent; b.textContent = 'Gerando…'; try { await gerarControle(b.dataset.c, !!b.dataset.s); } catch (e) { toast(e.message, 5000); } b.disabled = false; b.textContent = t; };
  for (const b of V.querySelectorAll('[data-gf]')) b.onclick = async () => { b.disabled = true; const t = b.textContent; b.textContent = 'Gerando…'; try { await gerarPdfFotos(D ? (D.semana ? D.semana.pw : D.p) : dia, b.dataset.gf === '1'); } catch (e) { toast(e.message, 5000); } b.disabled = false; b.textContent = t; };
  for (const b of V.querySelectorAll('[data-g]')) b.onclick = async () => { b.disabled = true; const t = b.textContent; b.textContent = 'Gerando…'; try { await (b.dataset.g === 'pdf' ? (D ? pdfEnxuto(D, !!b.dataset.s) : gerarPdf(dia, $('#rPend').checked, !!b.dataset.s)) : gerarXlsx(dia, !!b.dataset.s)); } catch (e) { toast(e.message, 5000); } b.disabled = false; b.textContent = t; };
}
function linhasDetalhe(m) {
  const M = MODS[m], head = [...M.ref.map(f => f.l), 'Status', 'Etapas concluídas', 'Pendências'];
  for (const et of M.etapas) { head.push(`${et.l} · Situação`, `${et.l} · Data`); for (const f of et.x || []) head.push(`${et.l} · ${f.l}`); head.push(`${et.l} · Obs.`); }
  const rows = doMod(m).sort(porTag).map(r => { const st = status(r); const l = [...M.ref.map(f => r.ref[f.k] ?? ''), st.k === 'ok' ? 'Concluído' : 'Pendente', `${st.n}/${st.tot}`, pendentes(r).map(e => cE(e, r)).join(', ')];
    for (const et of M.etapas) { const e = r.et[et.k] || {}, s = estado(et, r.et[et.k]); l.push(SLAB[s], e.st === 'ok' ? brData(e.data) : ''); for (const f of et.x || []) l.push(e[f.k] ?? ''); l.push(e.obs ?? ''); }
    return l; });
  return [head, ...rows];
}
/* ================= EXCEL FORMATADO (gerado com JSZip, sem biblioteca extra) ================= */
const xEsc = v => String(v ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '');
const colL = n => { let s = ''; n++; while (n) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
class XW {
  constructor() {
    this.ws = []; this.fonts = ['<font><sz val="9"/><name val="Arial"/></font>']; this.fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'];
    this.borders = ['<border><left/><right/><top/><bottom/><diagonal/></border>']; this.xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>']; this.k = {}; this.media = [];
  }
  _i(list, xml) { let i = list.indexOf(xml); if (i < 0) { list.push(xml); i = list.length - 1; } return i; }
  st(o = {}) {
    const key = JSON.stringify(o); if (this.k[key] != null) return this.k[key];
    const f = this._i(this.fonts, `<font>${o.b ? '<b/>' : ''}${o.i ? '<i/>' : ''}<sz val="${o.sz || 9}"/><color rgb="FF${o.c || '141414'}"/><name val="Arial"/></font>`);
    const fi = o.bg ? this._i(this.fills, `<fill><patternFill patternType="solid"><fgColor rgb="FF${o.bg}"/><bgColor indexed="64"/></patternFill></fill>`) : 0;
    const side = (n, s, c) => s ? `<${n} style="${s}"><color rgb="FF${c}"/></${n}>` : `<${n}/>`;
    const bd = o.bd ? this._i(this.borders, `<border>${side('left', o.lt ? 'thick' : 'thin', o.lt || 'D3DCE8')}${side('right', 'thin', 'D3DCE8')}${side('top', 'thin', 'D3DCE8')}${side('bottom', 'thin', 'D3DCE8')}<diagonal/></border>`) : o.bb ? this._i(this.borders, `<border><left/><right/><top/>${side('bottom', 'thin', o.bb)}<diagonal/></border>`) : 0;
    const nf = { pct: 9, pct1: 164, n: 3, n1: 165 }[o.nf] || 0;
    const al = `<alignment horizontal="${o.al || 'left'}" vertical="center"${o.wrap === false ? '' : ' wrapText="1"'}${o.ind ? ` indent="${o.ind}"` : ''}/>`;
    this.xfs.push(`<xf numFmtId="${nf}" fontId="${f}" fillId="${fi}" borderId="${bd}" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"${nf ? ' applyNumberFormat="1"' : ''}>${al}</xf>`);
    return (this.k[key] = this.xfs.length - 1);
  }
  sheet(nome) {
    const ws = { nome: nome.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31), rows: {}, ht: {}, cols: {}, merges: [], cf: [], freeze: null, filter: null, titulos: null, img: null };
    ws.set = (r, c, v, s) => { (ws.rows[r] = ws.rows[r] || {})[c] = { v, s }; };
    ws.w = (c, w, extra) => { ws.cols[c] = { w, ...(extra || {}) }; };
    this.ws.push(ws); return ws;
  }
  addImg(b64, ext) { this.media.push({ b64, ext }); return this.media.length; }
  _sheetXml(ws, idx) {
    const cols = Object.keys(ws.cols).map(Number).sort((a, b) => a - b);
    const maxC = Math.max(0, ...cols, ...Object.values(ws.rows).flatMap(r => Object.keys(r).map(Number)));
    let x = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr><outlinePr summaryRight="0"/><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0" showGridLines="0"${idx === 0 ? ' tabSelected="1"' : ''}>`;
    if (ws.freeze) { const [fr, fc] = ws.freeze; x += `<pane${fc ? ` xSplit="${fc}"` : ''}${fr ? ` ySplit="${fr}"` : ''} topLeftCell="${colL(fc)}${fr + 1}" activePane="${fr && fc ? 'bottomRight' : fr ? 'bottomLeft' : 'topRight'}" state="frozen"/>`; }
    x += `</sheetView></sheetViews><sheetFormatPr defaultRowHeight="15" outlineLevelCol="${cols.some(c => ws.cols[c].lv) ? 1 : 0}"/>`;
    if (cols.length) x += '<cols>' + cols.map(c => { const o = ws.cols[c]; return `<col min="${c + 1}" max="${c + 1}" width="${o.w}" customWidth="1"${o.hid ? ' hidden="1"' : ''}${o.lv ? ` outlineLevel="${o.lv}"` : ''}/>`; }).join('') + '</cols>';
    x += '<sheetData>';
    for (const r of Object.keys({ ...ws.rows, ...ws.ht }).map(Number).sort((a, b) => a - b)) {
      x += `<row r="${r + 1}"${ws.ht[r] ? ` ht="${ws.ht[r]}" customHeight="1"` : ''}>`;
      const R = ws.rows[r] || {};
      for (const c of Object.keys(R).map(Number).sort((a, b) => a - b)) {
        const { v, s } = R[c], ref = colL(c) + (r + 1), sa = s ? ` s="${s}"` : '';
        if (v === '' || v == null) x += `<c r="${ref}"${sa}/>`;
        else if (typeof v === 'number' && Number.isFinite(v)) x += `<c r="${ref}"${sa}><v>${v}</v></c>`;
        else x += `<c r="${ref}"${sa} t="inlineStr"><is><t xml:space="preserve">${xEsc(v)}</t></is></c>`;
      }
      x += '</row>';
    }
    x += '</sheetData>';
    if (ws.filter) x += `<autoFilter ref="${ws.filter}"/>`;
    if (ws.merges.length) x += `<mergeCells count="${ws.merges.length}">${ws.merges.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>`;
    ws.cf.forEach((c, i) => { x += `<conditionalFormatting sqref="${c.ref}"><cfRule type="dataBar" priority="${i + 1}"><dataBar><cfvo type="num" val="0"/><cfvo type="num" val="1"/><color rgb="FF${c.cor}"/></dataBar></cfRule></conditionalFormatting>`; });
    x += `<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/><headerFooter><oddFooter>${xEsc(`&L${pdfTxt('Controle de Obra · ' + OBRA)}&RPágina &P de &N`)}</oddFooter></headerFooter>`;
    if (ws.img) x += '<drawing r:id="rId1"/>';
    return x + '</worksheet>';
  }
  async blob() {
    await load('jszip'); const z = new JSZip(), W = this.ws;
    const ct = ['<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>', '<Default Extension="xml" ContentType="application/xml"/>', '<Default Extension="png" ContentType="image/png"/>', '<Default Extension="jpeg" ContentType="image/jpeg"/>', '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>', '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'];
    let dn = '';
    W.forEach((ws, i) => {
      ct.push(`<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`);
      z.file(`xl/worksheets/sheet${i + 1}.xml`, this._sheetXml(ws, i));
      const nm = `'${ws.nome.replace(/'/g, "''")}'`;
      if (ws.filter) dn += `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">${xEsc(nm + '!' + ws.filter.replace(/([A-Z]+)(\d+)/g, '$$$1$$$2'))}</definedName>`;
      if (ws.titulos) dn += `<definedName name="_xlnm.Print_Titles" localSheetId="${i}">${xEsc(`${nm}!$${ws.titulos[0]}:$${ws.titulos[1]}`)}</definedName>`;
      if (ws.img) {
        const m = this.media[ws.img.id - 1], E = 9525, a = ws.img;
        ct.push(`<Override PartName="/xl/drawings/drawing${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`);
        z.file(`xl/worksheets/_rels/sheet${i + 1}.xml.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing${i + 1}.xml"/></Relationships>`);
        z.file(`xl/drawings/_rels/drawing${i + 1}.xml.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image${a.id}.${m.ext}"/></Relationships>`);
        z.file(`xl/drawings/drawing${i + 1}.xml`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><xdr:twoCellAnchor editAs="oneCell"><xdr:from><xdr:col>0</xdr:col><xdr:colOff>${a.x * E}</xdr:colOff><xdr:row>${a.r}</xdr:row><xdr:rowOff>${a.y * E}</xdr:rowOff></xdr:from><xdr:to><xdr:col>${a.c2}</xdr:col><xdr:colOff>${a.x2 * E}</xdr:colOff><xdr:row>${a.r2}</xdr:row><xdr:rowOff>${a.y2 * E}</xdr:rowOff></xdr:to><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="Logo"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${a.w * E}" cy="${a.h * E}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:twoCellAnchor></xdr:wsDr>`);
      }
    });
    this.media.forEach((m, i) => z.file(`xl/media/image${i + 1}.${m.ext}`, m.b64, { base64: true }));
    z.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">${ct.join('')}</Types>`);
    z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
    z.file('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets>${W.map((ws, i) => `<sheet name="${xEsc(ws.nome)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>${dn ? `<definedNames>${dn}</definedNames>` : ''}</workbook>`);
    z.file('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${W.map((ws, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${W.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
    z.file('xl/styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="0.0%"/><numFmt numFmtId="165" formatCode="#,##0.0"/></numFmts><fonts count="${this.fonts.length}">${this.fonts.join('')}</fonts><fills count="${this.fills.length}">${this.fills.join('')}</fills><borders count="${this.borders.length}">${this.borders.join('')}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${this.xfs.length}">${this.xfs.join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`);
    return z.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
}

/* ---------- Excel do RDO: Resumo, Avanço, Pontos de atenção e uma aba por atividade ---------- */
const XC = { navy: '0F2A4A', azul: '1E5AA8', tag: 'D6E6FA', zebra: 'F6F9FD', mut: '5C6B7E', hoje: 'D6E6FA', grp: '2B4C7E' };
const XSIT = { ok: ['E3F3E7', '1F7A3A'], and: ['FFF4CF', '9A6A00'], nini: ['EEF1F5', '5C6B7E'], fail: ['FBE5E3', 'C0261B'] };
const XVIS = { cabos: ['disc', 'formacao', 'origem', 'destino', 'comp', 'rota'], instr: ['tipo', 'servico', 'fabricante', 'modelo'], infra: ['tipo', 'dimensao', 'local', 'comp'], equip: ['tipo', 'descricao', 'local', 'qtd'] };
const XROT = { 'Dimensão (ex.: 1", 300x100)': 'Dimensão', 'Local / de - para': 'Local', 'Descrição (potência, modelo…)': 'Descrição', 'Serviço / linha / equipamento': 'Serviço / linha', 'DE (origem)': 'DE', 'PARA (destino)': 'PARA', 'Comprimento (m)': 'Compr. (m)', 'Comprimento previsto (m)': 'Compr. prev. (m)', 'Quantidade prevista (un) — se for um conjunto': 'Qtd. prevista' };
const sitX = r => { const st = status(r); return st.k === 'ok' ? 'ok' : st.k === 'fail' ? 'fail' : st.ini || st.n ? 'and' : 'nini'; };
const ROT_SIT = { ok: 'Concluído', and: 'Em andamento', nini: 'Não iniciado', fail: 'Teste reprovado' };
async function gerarXlsx(dia, share) {
  const X = new XW(), ob = dadosObra(), disc = ob.disciplina || 'E&I', ND = nd(dia), per = ehPer(dia);
  const lg = logoRDO(); let img = 0, lgW = 0;
  if (lg && lg.src) { const m = lg.src.match(/^data:image\/(png|jpe?g);base64,(.*)$/); if (m) { img = X.addImg(m[2], m[1] === 'png' ? 'png' : 'jpeg'); lgW = Math.round(50 * lg.w / lg.h); } }
  const linha1 = [ob.cliente ? 'Cliente: ' + ob.cliente : '', ob.contratada ? 'Contratada: ' + ob.contratada : '', 'Disciplina: ' + disc].filter(Boolean).join('  ·  ');
  const linha2 = `${rotP(dia)}  ·  Gerado por ${S.cfg.user || '—'} em ${new Date().toLocaleString('pt-BR')}`;
  const cab = (ws, ncol, tit, l2) => {
    ws.w(0, Math.max(10, Math.ceil((lgW + 18) / 7)));
    ws.ht[0] = 8; ws.ht[1] = 26; ws.ht[2] = 16; ws.ht[3] = 16; ws.ht[4] = 5;
    ws.set(1, 1, tit, X.st({ b: 1, sz: 16, c: XC.navy, wrap: false })); ws.set(2, 1, linha1, X.st({ b: 1, sz: 9.5, c: '3A4A5E', wrap: false })); ws.set(3, 1, l2 || linha2, X.st({ sz: 9, c: XC.mut, wrap: false }));
    const bar = X.st({ bg: XC.azul }); for (let c = 0; c <= ncol; c++) ws.set(4, c, '', bar);
    if (img) ws.img = { id: img, r: 1, y: 2, x: 8, w: lgW, h: 50, c2: 0, x2: 8 + lgW, r2: 3, y2: 21 };
  };
  const th = (ws, r, c, v, o = {}) => ws.set(r, c, v, X.st({ b: 1, c: 'FFFFFF', bg: o.bg || XC.navy, al: o.al || 'center', bd: 1 }));
  const td = (ws, r, c, v, o = {}) => ws.set(r, c, v, X.st({ bd: 1, al: o.al || 'left', ind: (o.al || 'left') === 'left' ? 1 : 0, b: o.b, c: o.c, bg: o.bg || (o.z ? XC.zebra : null), nf: o.nf, lt: o.lt, i: o.i, sz: o.sz }));
  const mods = modsAtivos();
  /* Resumo */
  const R = X.sheet('Resumo'); cab(R, 6, `RDO · ${disc} · ${OBRA}`);
  [38, 12, 13, 13, 13, 22].forEach((w, i) => R.w(i + 1, w));
  let r = 6; R.set(r, 1, 'PANORAMA DA OBRA', X.st({ b: 1, sz: 11, c: XC.navy })); r++;
  ['Atividade', 'Concluídos', 'Em andamento', 'Não iniciados', 'Total', '% concluído'].forEach((t, j) => th(R, r, j + 1, t, { al: j ? 'center' : 'left' })); R.ht[r] = 22;
  const r0 = r + 1;
  for (const m of mods) { r++; const c = { ok: 0, and: 0, nini: 0, fail: 0 }; for (const x of doMod(m)) c[sitX(x)]++; const tot = doMod(m).length, cor = COR[m].slice(1);
    td(R, r, 1, MODS[m].nome, { b: 1, c: cor, lt: cor }); td(R, r, 2, c.ok, { al: 'center', b: 1, c: '1F7A3A' }); td(R, r, 3, c.and + c.fail, { al: 'center', b: 1, c: '9A6A00' }); td(R, r, 4, c.nini, { al: 'center', c: XC.mut }); td(R, r, 5, tot, { al: 'center', b: 1 }); td(R, r, 6, tot ? c.ok / tot : 0, { al: 'center', b: 1, nf: 'pct1' }); R.ht[r] = 20; }
  R.cf.push({ ref: `G${r0 + 1}:G${r + 1}`, cor: '5CC77D' });
  for (const m of mods) {
    const s = stats(m, dia), cor = COR[m].slice(1); r += 2;
    for (let c = 1; c <= 6; c++) R.set(r, c, c === 1 ? MODS[m].nome.toUpperCase() : '', X.st({ b: 1, sz: 10.5, c: 'FFFFFF', bg: cor, wrap: false })); R.ht[r] = 22;
    r++; ['Etapa', per ? 'No período' : 'No dia', 'Acumulado', 'Previsto', '% concluído'].forEach((t, j) => th(R, r, j + 1, t, { bg: '3A4A5E', al: j ? 'center' : 'left' }));
    if (s.mt && (s.mt.prev || s.mt.feito || s.mt.un)) { r++; const eq = m === 'equip', a = eq ? s.mt.unDia : s.mt.dia, b = eq ? s.mt.un : s.mt.feito, p = s.mt.prev || 0;
      td(R, r, 1, eq ? 'Unidades montadas (un)' : m === 'cabos' ? 'Metros lançados (m)' : 'Metros montados (m)', { b: 1 }); td(R, r, 2, a || '', { al: 'center', b: 1, bg: a ? XC.hoje : null }); td(R, r, 3, b, { al: 'center', nf: 'n' }); td(R, r, 4, p || '', { al: 'center', nf: 'n' }); td(R, r, 5, p ? b / p : '', { al: 'center', b: 1, nf: 'pct1' }); if (p) R.cf.push({ ref: `F${r + 1}`, cor: '8FB0F0' }); }
    const r1 = r + 1;
    s.et.forEach((x, k) => { r++; const z = k % 2 === 1; td(R, r, 1, x.e.l, { z }); td(R, r, 2, x.d || '', { z, al: 'center', b: !!x.d, bg: x.d ? XC.hoje : null }); td(R, r, 3, x.ok, { z, al: 'center' }); td(R, r, 4, x.aplic, { z, al: 'center' }); td(R, r, 5, x.aplic ? x.ok / x.aplic : 0, { z, al: 'center', nf: 'pct1' }); });
    if (r >= r1) R.cf.push({ ref: `F${r1 + 1}:F${r + 1}`, cor: '9CC3F5' });
  }
  r += 2; R.set(r, 1, `Azul-claro = executado ${ND}. As etapas marcadas N/A não entram no previsto. As abas seguintes trazem o avanço ${ND} e a situação de cada item.`, X.st({ i: 1, sz: 8.5, c: XC.mut, wrap: false }));
  R.freeze = [5, 0]; R.titulos = [1, 5];
  /* Avanço do dia / período */
  const A = X.sheet(per ? 'Avanço do período' : 'Avanço do dia'); cab(A, 5, `Avanço ${ND} · ${OBRA}`);
  [26, 22, 44, 52, 22].forEach((w, i) => A.w(i + 1, w)); r = 6;
  ['Atividade', 'TAG', 'Descrição', `Etapas executadas ${ND}`, 'Situação do item'].forEach((t, j) => th(A, r, j + 1, t, { al: 'left' })); A.ht[r] = 22; const ra = r;
  let k = 0;
  for (const m of mods) for (const v of stats(m, dia).movDia) { r++; k++; const z = k % 2 === 0, cor = COR[m].slice(1), sx = sitX(v.r), st = status(v.r);
    td(A, r, 1, MODS[m].nome, { b: 1, c: cor, lt: cor }); td(A, r, 2, v.r.ref.tag, { b: 1, c: XC.navy, bg: XC.tag }); td(A, r, 3, MODS[m].sub(v.r.ref), { z }); td(A, r, 4, descMov(v), { z });
    td(A, r, 5, sx === 'ok' ? 'Concluído' : `${ROT_SIT[sx]} (${st.n}/${st.tot})`, { al: 'center', b: 1, c: XSIT[sx][1], bg: XSIT[sx][0] }); A.ht[r] = 30; }
  if (!k) { r++; A.set(r, 1, `Nenhum avanço registrado ${ND}.`, X.st({ i: 1, c: XC.mut, wrap: false })); }
  else A.filter = `B${ra + 1}:F${r + 1}`;
  A.freeze = [ra + 1, 2]; A.titulos = [ra + 1, ra + 1];
  /* Pontos de atenção do período */
  const LA = atenDoPeriodo(per ? dia : dia);
  if (LA.length) {
    const P = X.sheet('Pontos de atenção'); cab(P, 6, `Pontos de atenção · ${OBRA}`);
    [14, 36, 22, 13, 50, 16].forEach((w, i) => P.w(i + 1, w)); r = 6;
    ['Prioridade', 'Ponto de atenção', 'TAGs', 'Aberto em', 'Último registro', 'Situação'].forEach((t, j) => th(P, r, j + 1, t, { al: 'left' })); const rp = r;
    for (const a of LA) { r++; const c = atenInfo(a), Pr = PRIO[a.ref.prio] || PRIO['Média'], cor = Pr[1].slice(1), ult = c.res || c.trats[c.trats.length - 1];
      td(P, r, 1, Pr[0], { b: 1, c: 'FFFFFF', bg: cor, al: 'center' }); td(P, r, 2, a.ref.titulo + (a.ref.texto ? '\n' + a.ref.texto : ''), { b: 0 }); td(P, r, 3, (a.ref.tags || []).join(', ') || 'Geral'); td(P, r, 4, brData(c.data), { al: 'center' });
      td(P, r, 5, ult ? `${c.res ? 'Resolvido' : 'Tratativa'} · ${brData(ult.data)}: ${ult.texto || ''}` : '—'); td(P, r, 6, c.res ? 'Resolvido' : 'Em aberto', { al: 'center', b: 1, c: c.res ? '1F7A3A' : 'C0261B', bg: c.res ? 'E3F3E7' : 'FBE5E3' }); P.ht[r] = 42; }
    P.freeze = [rp + 1, 0]; P.titulos = [rp + 1, rp + 1];
  }
  { const LR = relsRDO(dia); if (LR.length) {
    const P = X.sheet('Relatórios analisados'), mu = relMulti(dia); cab(P, mu ? 6 : 5, `${REL_TITULO} · ${OBRA}`);
    const cl = [...(mu ? [['Data', 11]] : []), ['Nº do relatório', 30], ['Tipo', 22], ['Descrição / TAG', 44], ['Fornecedor · NF', 28], ['Laudo', 22]];
    cl.forEach(([, w], i) => P.w(i + 1, w)); r = 6;
    cl.forEach(([t], j) => th(P, r, j + 1, t, { al: 'left' })); const rp = r;
    for (const x of LR) { r++; let c = 1; if (mu) td(P, r, c++, dm(relDiaRDO(x)), { al: 'center' }); td(P, r, c++, x.ref.num, { b: 1 }); td(P, r, c++, REL_NOME[x.ref.tipo] || ''); td(P, r, c++, relDesc(x)); td(P, r, c++, relForn(x)); td(P, r, c++, relLaudoTxt(x) + (relDtLaudo(x) ? '\nem ' + relDtLaudo(x) : ''), { al: 'center', b: 1, c: relCorL(x).slice(1).toUpperCase() }); P.ht[r] = relDtLaudo(x) ? 30 : 24; }
    P.freeze = [rp + 1, 0]; P.titulos = [rp + 1, rp + 1];
  } }
  /* Uma aba por atividade: uma coluna por etapa */
  for (const m of mods) {
    const M = MODS[m], rs = doMod(m).sort(porTag); if (!rs.length) continue;
    const E = M.etapas.filter(e => rs.some(x => valeE(e, x))), XT = E.flatMap(e => (e.x || []).map(f => ({ e, f })));
    const vis = (XVIS[m] || []).map(k2 => M.ref.find(f => f.k === k2)).filter(Boolean), outros = M.ref.filter(f => f.k !== 'tag' && !vis.includes(f));
    const W = X.sheet(M.curto), cols = [['Nº', 5], [M.ref[0].l.replace(/ do (circuito|instrumento)$/, ''), 22], ...vis.map(f => [XROT[f.l] || f.l, { formacao: 20, rota: 28, disc: 14, comp: 11, qtd: 11 }[f.k] || 22]), ['Situação', 14], ['Avanço', 9], ...E.map(e => [e.c || e.l, 12]), ...XT.map(x => [`${x.e.c || x.e.l}\n${x.f.l}`, 13]), ['Falta', 44], ['Observações', 32], ...outros.map(f => [XROT[f.l] || f.l, 20])];
    const nc = cols.length, nv = nc - outros.length; cab(W, nv, `${M.nome} · situação por item`, `Situação em ${brData(fimP(dia))}  ·  ${rs.length} itens  ·  Gerado por ${S.cfg.user || '—'} em ${new Date().toLocaleString('pt-BR')}`);
    cols.forEach(([t, w], i) => W.w(i + 1, w, i >= nv ? { hid: 1, lv: 1 } : null));
    r = 6; let c0 = 1;
    for (const [t, n] of [['', 2], ['Dados da lista', vis.length], ['Situação', 2], ['Etapas (data de conclusão)', E.length], ['Certificados, relatórios e medições', XT.length], ['', 2], ['Mais dados da lista (clique no + para abrir)', outros.length]]) {
      if (!n) continue; for (let c = c0; c < c0 + n; c++) W.set(r, c, c === c0 ? t : '', X.st({ b: 1, c: t ? 'D6E6FA' : 'FFFFFF', bg: t ? XC.grp : XC.navy, al: 'center' }));
      if (n > 1) W.merges.push(`${colL(c0)}${r + 1}:${colL(c0 + n - 1)}${r + 1}`); c0 += n; }
    W.ht[r] = 18; r = 7; cols.forEach(([t], j) => th(W, r, j + 1, t)); W.ht[r] = 46; const rh = r;
    rs.forEach((x, i) => {
      r++; const z = i % 2 === 1, sx = sitX(x), st = status(x); let c = 1;
      td(W, r, c++, i + 1, { z, al: 'center', c: '8A94A3' }); td(W, r, c++, x.ref.tag, { b: 1, c: XC.navy, bg: XC.tag });
      for (const f of vis) { let v = x.ref[f.k] ?? ''; if (f.t === 'num' || f.k === 'comp' || f.k === 'qtd') { const n = num(v); if (typeof n === 'number') v = n; } td(W, r, c++, v, { z, al: typeof v === 'number' || f.k === 'disc' ? 'center' : 'left' }); }
      td(W, r, c++, ROT_SIT[sx], { al: 'center', b: 1, c: XSIT[sx][1], bg: XSIT[sx][0] }); td(W, r, c++, st.tot ? st.n / st.tot : 0, { z, al: 'center', nf: 'pct' });
      for (const e of E) {
        if (!valeE(e, x)) { td(W, r, c++, '—', { al: 'center', c: 'B8C2CF', bg: 'F3F5F8' }); continue; }
        const v = x.et[e.k] || {}, s = estado(e, x.et[e.k]), dt = v.data ? brData(v.data).slice(0, 5) : '';
        if (s === 'ok') td(W, r, c++, '✓ ' + dt, { al: 'center', b: 1, c: '1F7A3A', bg: 'E3F3E7' });
        else if (s === 'na') td(W, r, c++, 'N/A', { al: 'center', c: '8A8A85', bg: 'EDEDEA' });
        else if (s === 'fail') td(W, r, c++, '✗ ' + dt, { al: 'center', b: 1, c: 'C0261B', bg: 'FBE5E3' });
        else if (s === 'and') td(W, r, c++, 'Aguarda ' + dt, { al: 'center', b: 1, c: '9A6A00', bg: 'FFF4CF' });
        else if (s === 'prog' && !(ehDia(e, x) && somaEt(x, e.k))) td(W, r, c++, 'Em andamento', { al: 'center', b: 1, c: '9A6A00', bg: 'FFF4CF' });
        else if (ehDia(e, x) && somaEt(x, e.k)) td(W, r, c++, `${fm(somaEt(x, e.k))}${pvE(e, x) ? ' de ' + fm(pvE(e, x)) : ''} ${unE(e, x)}`, { al: 'center', b: 1, c: '9A6A00', bg: 'FFF4CF' });
        else { const mi = e.k === 'mont' && (m === 'equip' || m === 'infra') ? metrosItem(x) : null, q = nn(x.ref.qtd);
          if (mi && mi.u && q) td(W, r, c++, `${fm(mi.u)} de ${fm(q)}`, { al: 'center', b: 1, c: '9A6A00', bg: 'FFF4CF' });
          else if (mi && mi.m) td(W, r, c++, `${fm(mi.m)} m`, { al: 'center', b: 1, c: '9A6A00', bg: 'FFF4CF' });
          else td(W, r, c++, '', { z }); }
      }
      for (const { e, f } of XT) { let v = (x.et[e.k] || {})[f.k] ?? ''; const n = f.t === 'num' ? num(v) : null; td(W, r, c++, typeof n === 'number' ? n : v, { z, al: 'center' }); }
      const falta = pendentes(x).map(e => cE(e, x)); td(W, r, c++, sx === 'ok' ? '' : st.n ? 'Falta: ' + falta.join(', ') : 'Todas as etapas', { z, c: XC.mut });
      td(W, r, c++, ets(x).map(e => { const v = x.et[e.k]; return v && v.obs && v.st !== 'na' && !/via mensagem|convertido/.test(v.obs) ? `${cE(e, x)}: ${v.obs}` : ''; }).filter(Boolean).join(' | '), { z });
      for (const f of outros) td(W, r, c++, x.ref[f.k] ?? '', { z });
      const nl = Math.max(1, ...cols.slice(0, nv).map(([, w], j) => { const v = (W.rows[r][j + 1] || {}).v; return typeof v === 'string' ? Math.ceil(v.length * 1.08 / Math.max(w - 2, 4)) : 1; }));
      W.ht[r] = Math.max(22, 12.5 * Math.min(nl, 6) + 6);
    });
    const pc = colL(2 + vis.length + 2); W.cf.push({ ref: `${pc}${rh + 2}:${pc}${r + 1}`, cor: '5CC77D' });
    W.filter = `B${rh + 1}:${colL(nc)}${r + 1}`; W.freeze = [rh + 1, 3]; W.titulos = [rh, rh + 1];
    r += 2; W.set(r, 1, 'Legenda:  ✓ 10/12 = concluída na data  ·  ✗ = teste reprovado  ·  Aguarda = falta o resultado do teste  ·  amarelo = parcial  ·  N/A = não se aplica  ·  — = etapa não vale para o tipo  ·  em branco = pendente', X.st({ i: 1, sz: 8.5, c: XC.mut, wrap: false }));
  }
  await entregar(await X.blob(), `RDO_EI_${OBRA.replace(/\s+/g, '')}_${arqP(dia)}.xlsx`, share);
}
const pdfTxt = v => String(v ?? '').replace(/→/g, '->').replace(/[–—]/g, '-').replace(/[^\x00-\xFF]/g, '');
const T = a => a.map(l => l.map(pdfTxt));
/* Tabelas no estilo do e-mail: cabeçalho cinza com linha preta, linhas finas, situação colorida */
const AT_L = {
  theme: 'plain',
  styles: { fontSize: 8.5, cellPadding: { top: 2, bottom: 2, left: 1.6, right: 1.6 }, textColor: [20, 20, 20] },
  headStyles: { fillColor: false, textColor: [107, 107, 102], fontStyle: 'bold', fontSize: 7.5 },
  didParseCell: d => {
    if (d.section !== 'body') return;
    const h = d.table.head[0] && d.table.head[0].cells[d.column.index], hn = h ? String(h.raw || '') : '', t = String(d.cell.raw == null ? '' : d.cell.raw).split('\n')[0], neg = () => { d.cell.styles.fontStyle = 'bold'; };
    if (hn === 'Situação') { const c = /^(Atendida|Conclu)/i.test(t) ? [31, 122, 58] : /^Parcial/i.test(t) ? [201, 138, 0] : /^(Não atend|Reprov)/i.test(t) ? [192, 38, 27] : null; if (c) { d.cell.styles.textColor = c; neg(); } }
    else if (hn === 'Real') neg();
    else if (hn === 'Prioridade') { const c = /^ALTA/.test(t) ? [192, 38, 27] : /^M.DIA/.test(t) ? [201, 138, 0] : /^INFO/.test(t) ? [37, 87, 214] : null; if (c) { d.cell.styles.textColor = c; neg(); } }
  },
  didDrawCell: d => {
    const c = d.cell, y2 = c.y + c.height;
    if (d.section === 'head') { d.doc.setDrawColor(20, 20, 20); d.doc.setLineWidth(0.5); }
    else if (d.section === 'body') { d.doc.setDrawColor(227, 227, 222); d.doc.setLineWidth(0.2); }
    else return;
    d.doc.line(c.x, y2, c.x + c.width, y2);
  }
};
const AT = { ...AT_L, margin: { left: 12, right: 12, top: 24 } };
/* ---------- Visual dos PDFs: fundo azul-claro com a planta de processo como marca d'água ---------- */
const PLANTA_SVG = c => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><g fill="${c}"><rect x="88" y="214" width="92" height="196" rx="46"/><rect x="200" y="270" width="80" height="140" rx="16"/><rect x="380" y="132" width="22" height="278"/><path d="M391 52 C420 86 414 108 391 124 C368 108 362 86 391 52 Z"/><rect x="60" y="410" width="392" height="20" rx="6"/></g><g fill="none" stroke="${c}" stroke-width="16" stroke-linejoin="round"><path d="M180 300 H200 M280 330 H380 M134 214 V176 H330 V330"/></g><circle cx="330" cy="246" r="20" fill="none" stroke="${c}" stroke-width="10"/></svg>`;
let MARCA_PDF = null;
function marcaPDF() {
  if (MARCA_PDF) return Promise.resolve(MARCA_PDF);
  return new Promise(ok => { try { const im = new Image(); im.onload = () => { try { const c = document.createElement('canvas'); c.width = c.height = 600; const cx = c.getContext('2d'); cx.globalAlpha = 0.45; cx.drawImage(im, 0, 0, 600, 600); MARCA_PDF = c.toDataURL('image/png'); } catch (e) { MARCA_PDF = ''; } ok(MARCA_PDF); }; im.onerror = () => ok(''); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(PLANTA_SVG('#d2e1f3')); } catch (e) { ok(''); } });
}
/* Pinta o fundo e a marca d'água na página atual e em toda página nova (inclusive as que as tabelas criam) */
async function fundoPDF(doc) {
  const mk = await marcaPDF();
  const pinta = () => { const w = doc.internal.pageSize.getWidth(), h = doc.internal.pageSize.getHeight(); if (mk) { const t = Math.min(w, h) * 0.72; try { doc.addImage(mk, 'PNG', (w - t) / 2, (h - t) / 2 + 6, t, t, 'marcaRDO'); } catch (e) {} } };
  pinta();
  const add = doc.addPage.bind(doc);
  doc.addPage = (...a) => { const r = add(...a); pinta(); return r; };
}
function rodapePDF(doc) {
  const n = doc.getNumberOfPages(), w = doc.internal.pageSize.getWidth(), h = doc.internal.pageSize.getHeight();
  const FP = doc.__fotoPgs || new Set();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    if (FP.has(i)) { doc.setFontSize(8); doc.setTextColor(255, 255, 255); doc.text(`Página ${i} de ${n}`, w - 12, h - 4.2, { align: 'right' }); continue; } /* páginas do registro fotográfico: número no rodapé azul */
    doc.setFontSize(7.5); doc.setTextColor(110); doc.text(pdfTxt(`Controle de Obra · ${OBRA}`), 12, h - 6); doc.text(`Página ${i} de ${n}`, w - 12, h - 6, { align: 'right' });
  }
  doc.setTextColor(20);
}
/* Registro fotográfico no fim do PDF: 6 fotos por página (2 colunas x 3 linhas), faixa azul no topo e rodapé, com legenda e data */
function pdfFotos(doc, F, novaPag, solo) {
  const L = [...F.at, ...F.ger]; if (!L.length) return;
  const PER = 6, W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 12, gap = 6, gw = (W - 2 * M - gap) / 2, bh = 68, rowH = bh + 15, yIni = 26, nPag = Math.ceil(L.length / PER);
  const AZ = [30, 90, 168], dias = [...new Set(L.map(f => f.dia).filter(Boolean))].sort();
  const per = dias.length === 0 ? '' : dias.length === 1 ? brData(dias[0]) : `${brData(dias[0])} a ${brData(dias[dias.length - 1])}`;
  const pag = n => {
    doc.addPage(); (doc.__fotoPgs = doc.__fotoPgs || new Set()).add(doc.getNumberOfPages());
    doc.setFillColor(...AZ); doc.rect(0, 0, W, 17, 'F');
    doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text(pdfTxt('REGISTRO FOTOGRÁFICO'), M, 10.8);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.text(pdfTxt(`${OBRA}${per ? ' · ' + per : ''}`), W - M, 10.8, { align: 'right' });
    doc.setFillColor(...AZ); doc.rect(0, H - 11, W, 11, 'F');
    if (solo) { doc.setFontSize(8); doc.text(pdfTxt(`Página ${n} de ${nPag}`), W - 12, H - 4.2, { align: 'right' }); }
    doc.setTextColor(20, 20, 20);
  };
  L.forEach((f, k) => {
    const i = k % PER; if (i === 0) pag(Math.floor(k / PER) + 1);
    const col = i % 2, row = Math.floor(i / 2), x = M + col * (gw + gap), y = yIni + row * rowH;
    const r = (f.w && f.h) ? f.w / f.h : 4 / 3; let iw = gw, ih = gw / r; if (ih > bh) { ih = bh; iw = bh * r; }
    doc.setFillColor(244, 246, 250); doc.setDrawColor(210, 222, 238); doc.setLineWidth(0.25); doc.rect(x, y, gw, bh, 'FD');
    try { doc.addImage(f.src, 'JPEG', x + (gw - iw) / 2, y + (bh - ih) / 2, iw, ih); } catch (e) {}
    if (f.aten) { const P = PRIO[f.aten.ref.prio] || PRIO['Média'], c = P[1].match(/\w\w/g).map(h => parseInt(h, 16)); doc.setFillColor(...c); doc.rect(x, y, 1.6, bh, 'F'); }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(20, 20, 20); doc.text(doc.splitTextToSize(pdfTxt(legFoto(f, k)), gw)[0] || '', x, y + bh + 5);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(90, 90, 85);
    doc.text(pdfTxt(f.aten ? `Ponto de atenção · ${(f.aten.ref.tags || []).join(', ') || 'geral'} · ${brData(f.dia)}` : `Registro do dia · ${brData(f.dia)}`), x, y + bh + 9.5); doc.setTextColor(20, 20, 20);
  });
}
const fotosLinha = n => n ? `Registro fotográfico: ${n} foto${n === 1 ? '' : 's'} (ver PDF anexo)` : '';
function cabecalho(doc, titulo) {
  const w = doc.internal.pageSize.getWidth(), L = logoRDO();
  let xt = 12;
  if (L) { const lh = 11, lw = Math.min(40, L.w * lh / L.h); try { doc.addImage(L.src, /jpeg/.test(L.src.slice(0, 20)) ? 'JPEG' : 'PNG', 12, 5, lw, lh); } catch (e) {} xt = 12 + lw + 6; }
  doc.setTextColor(20, 20, 20); doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.text(pdfTxt(titulo), xt, 10);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(107, 107, 102); doc.text(pdfTxt(`${OBRA} · emitido em ${new Date().toLocaleString('pt-BR').slice(0, 17)}${S.cfg.user ? ' · ' + S.cfg.user : ''}`), xt, 15);
  doc.setDrawColor(30, 90, 168); doc.setLineWidth(1); doc.line(12, 19, w - 12, 19); doc.setLineWidth(0.2); doc.setTextColor(20, 20, 20);
}
/* Peças do visual do e-mail em PDF */
const rgbH = h => String(h).replace('#', '').match(/\w\w/g).map(x => parseInt(x, 16));
const RGB_OK = [31, 122, 58], RGB_PARC = [201, 138, 0], RGB_NAO = [192, 38, 27];
function pdfFaixa(doc, y, t, cor = [30, 90, 168]) {
  doc.setFillColor(...cor); doc.rect(12, y - 5.5, 186, 8, 'F'); doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(255, 255, 255);
  doc.text(pdfTxt(t), 15, y); doc.setTextColor(20, 20, 20); doc.setFont('helvetica', 'normal'); return y + 9;
}
function pdfSegs(doc, x, y, segs) { for (const g of segs) { doc.setFont('helvetica', g.b ? 'bold' : 'normal'); doc.setFontSize(g.fs || 9); doc.setTextColor(...(g.c || [20, 20, 20])); doc.text(pdfTxt(g.t), x, y); x += doc.getTextWidth(pdfTxt(g.t)) + (g.sp == null ? 1.2 : g.sp); } doc.setFont('helvetica', 'normal'); doc.setTextColor(20, 20, 20); return x; }
function pdfKpi(doc, y, a) {
  doc.setFillColor(243, 246, 251); doc.setDrawColor(210, 222, 238); doc.setLineWidth(0.2); doc.rect(12, y, 186, 15, 'FD');
  pdfSegs(doc, 15, y + 4.5, [{ t: `AVANÇO ${a.g} · PROGRAMAÇÃO`.toUpperCase(), b: 1, fs: 7, c: [107, 107, 102] }]);
  pdfSegs(doc, 15, y + 11.5, [{ t: 'dia', fs: 9 }, { t: fmt(a.dia, 1) + '%', b: 1, fs: 14, c: [37, 87, 214], sp: 5 }, { t: 'acumulado', fs: 9 }, { t: fmt(a.acum, 1) + '%', b: 1, fs: 14, c: [37, 87, 214] }]);
  return y + 19;
}
function pdfAder(doc, y, A, rot, ctx) {
  const c = A.pAtiv >= 80 ? RGB_OK : A.pAtiv >= 50 ? RGB_PARC : RGB_NAO;
  doc.setFillColor(243, 243, 239); doc.rect(12, y, 186, 15, 'F');
  pdfSegs(doc, 15, y + 5.5, [{ t: `Aderência à programação ${rot} ${ctx}:`, fs: 10 }, { t: Math.round(A.pAtiv) + '%', b: 1, fs: 13, c }]);
  pdfSegs(doc, 15, y + 11.5, [{ t: `${A.n} atividade(s) programada(s):`, fs: 8.5 }, { t: `${A.ok} atendida(s)`, b: 1, fs: 8.5, c: RGB_OK, sp: 1 }, { t: '·', fs: 8.5 }, { t: `${A.parc} parcial(is)`, b: 1, fs: 8.5, c: RGB_PARC, sp: 1 }, { t: '·', fs: 8.5 }, { t: `${A.nao} não atendida(s)`, b: 1, fs: 8.5, c: RGB_NAO }]);
  return y + 19;
}
function pdfResumo(doc, y, XS, nova) {
  const tot = XS.reduce((o, X) => { const a = X.prog.ader; o.n += a.n; o.ok += a.ok; o.parc += a.parc; o.nao += a.nao; return o; }, { n: 0, ok: 0, parc: 0, nao: 0 }), lanc = XS.reduce((n, X) => n + X.grupos.reduce((m, g) => m + g.itens.length, 0), 0);
  if (y > 250) y = nova();
  doc.setFillColor(20, 20, 20); doc.rect(12, y - 4, 1.6, 5.5, 'F'); doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(20); doc.text('Resumo do período', 15, y); y += 6;
  pdfSegs(doc, 12, y, tot.n ? [{ t: `${XS.length} dia(s) · ${tot.n} atividade(s) programada(s):` }, { t: `${tot.ok} atendida(s)`, b: 1, c: RGB_OK, sp: 1 }, { t: '·' }, { t: `${tot.parc} parcial(is)`, b: 1, c: RGB_PARC, sp: 1 }, { t: '·' }, { t: `${tot.nao} não atendida(s)`, b: 1, c: RGB_NAO, sp: 1 }, { t: `· ${lanc} lançamento(s)` }] : [{ t: `${XS.length} dia(s) · sem atividades programadas · ${lanc} lançamento(s) de itens` }]);
  return y + 8;
}
function titulo(doc, t, y) { doc.setFont('helvetica', 'bold'); let fs = 12; doc.setFontSize(fs); const tx = pdfTxt(t); while (doc.getTextWidth(tx) > 186 && fs > 8) { fs -= 0.5; doc.setFontSize(fs); } doc.text(tx, 12, y); doc.setFont('helvetica', 'normal'); }

/* Seções do RDO detalhado em PDF que o enxuto já tinha: programado × executado, atividades não programadas, pendências e pontos de atenção */
function pdfSecDet(doc, D, y, nova, parte, AD) {
  const M = 12, W = 210;
  const tit = (t, cor = [20, 20, 20]) => { if (y > 262) y = nova(); doc.setFillColor(...cor); doc.rect(M, y - 4, 1.6, 5.5, 'F'); doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(20); doc.text(pdfTxt(t), M + 3, y); doc.setFont('helvetica', 'normal'); y += 3; };
  const tab = (head, body, extra = {}) => { doc.autoTable({ ...AT, ...extra, startY: y, head: T([head]), body: T(body) }); y = doc.lastAutoTable.finalY + 6; };
  const vaz = t => { if (y > 280) y = nova(); doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(110); doc.text(pdfTxt(t), M + 3, y + 1); doc.setTextColor(0); y += 7; };
  const pr = D.prog, nd = D.p;
  if (parte === 'prog') {
    const ctx = ehPer(D.p) ? 'no período' : 'no dia';
    tit('Programado × executado'); y += 3;
    for (const a of (D.av || [])) { if (y > 258) y = nova(); y = pdfKpi(doc, y, a); }
    if (pr.cron.length || pr.nd.length) {
      if (pr.ader.n) { if (y > 258) y = nova(); y = pdfAder(doc, y, pr.ader, D.semRot, ctx); }
      if (pr.motG) { doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(138, 28, 18); const ls = doc.splitTextToSize(pdfTxt('Motivo das não atendidas: ' + pr.motG), 184); doc.text(ls, M + 3, y); doc.setTextColor(0); y += ls.length * 4.5 + 3; }
      const cel = x => x.l + (x.mot ? '\nMotivo: ' + x.mot : '') + detLinhas(x).map(detPdfT).join('');
      tit(pr.email ? 'Atividade principal' : `Programadas ${D.semRot} · itens do cronograma`); if (pr.cron.length) tab(['Atividade', 'Prog.', 'Real', 'Un', 'Situação'], pr.cron.map(x => [cel(x), x.per ? (x.meta ? fm(x.meta) : '—') : fm(x.prev), fm(x.real), x.un, x.txt]), { columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } } }); else vaz(`Nenhuma atividade de E&I programada ${ctx}.`);
      tit(pr.email ? 'Se houver oportunidade' : `Programadas ${D.semRot} · não detalhadas no cronograma`); if (pr.nd.length) tab(['Atividade', 'Prog.', 'Real', 'Un', 'Situação'], pr.nd.map(x => [cel(x), x.per ? (x.meta ? fm(x.meta) : '—') : fm(x.prev), fm(x.real), x.un, x.txt]), { columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } } }); else vaz(pr.email ? `Nenhuma atividade por oportunidade ${ctx}.` : `Nenhuma atividade não detalhada programada ${ctx}.`);
    } else vaz(temProgE(0, {}, D) ? `Nenhuma atividade de E&I programada ${ctx}: avanço registrado sem comparação com o programado.` : `Sem programação semanal importada ${ctx}: avanço registrado sem comparação com o programado.`);
    const MX = mesclaAv(D); tit('Atividades não programadas' + (MX.n ? ` · ${MX.n}` : '')); if (MX.n) y = pdfNP(doc, MX, y, AT, M, W, AD ? (it, yy) => pdfAtenTag(doc, yy, AD, it.tag, nova, M, W) : null, nova); else vaz('Sem avanço de atividades fora da programação.');
  } else {
    const PL = D.pendL || []; if (PL.length) { tit(`Pendências em aberto · ${PL.length}`, [192, 38, 27]); tab(['TAG', 'Pendência', 'Desde'], PL.map(x => [x.tag, x.tit + (x.cat ? '\n' + x.cat : ''), brData(x.desde)])); }
    if (AD) y = pdfAtenOrf(doc, y, AD, nova, M, W); const LA = AD ? AD.geral : atenDoPeriodo(D.p); if (AD && !LA.length && AD.st.inline.size) vaz(`${AD.st.inline.size} ponto(s) de atenção aparecem junto das atividades acima.`); if (LA.length) { y = pdfAtenGeral(doc, y, LA, AD ? AD.p : D.p, nova, AD ? AD.st.inline.size : 0, M, W); } if (0) { tab(['Prioridade', 'Ponto de atenção', 'Tratativas e resolução'], LA.map(r => { const c = atenInfo(r), fim = fimP(D.p), rs = c.res && c.res.data <= fim; return [(PRIO[r.ref.prio] || PRIO['Média'])[0] + (rs ? '\nRESOLVIDO' : ''), `${r.ref.titulo} (desde ${brData(c.data)})\n${r.ref.texto || ''}${(r.ref.tags || []).length ? '\nTAGs: ' + r.ref.tags.join(', ') : ''}`, [...c.trats.filter(t => (t.data || '') <= fim).map(t => `Tratativa ${brData(t.data)}: ${t.texto}`), rs ? `Resolvido ${brData(c.res.data)}: ${c.res.texto}` : ''].filter(Boolean).join('\n')]; }), { columnStyles: { 0: { cellWidth: 24 } } }); }
    if (D.curva && D.curva.tot) { if (y > 190) y = nova(); tit('Curva S · programado × executado'); try { doc.addImage(curvaPNG(D.curva), 'PNG', M, y, W - 2 * M, (W - 2 * M) * 0.4); y += (W - 2 * M) * 0.4 + 4; } catch (e) {} tab(['Semana', 'Programado (ativ.-dia)', 'Executado (equiv.)', 'Aderência'], D.curva.porSem.map(x => [x.rot, x.p, fmt(x.r, 1), x.p ? Math.round(x.r / x.p * 100) + '%' : '—'])); }
  }
  return y;
}
async function gerarPdfAnt(dia, comPend, share) {
  const ND = nd(dia), NDc = ND[0].toUpperCase() + ND.slice(1), DD = ehPer(dia) ? 'do período' : 'do dia';
  await load('jspdf'); await load('autotable');
  const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }), cab = `RDO E&I - ${rotStatus(dia)}`;
  await fundoPDF(doc); cabecalho(doc, cab); let y = 28;
  const DX = dadosRDO(dia), ADp = adxPara(dia), novaPg = () => { doc.addPage(); cabecalho(doc, cab); return 28; };
  const loopMods = (dd, ND, NDc) => { for (const m of modsAtivos()) {
    const s = stats(m, dd), M = MODS[m];
    if (y > 230) { doc.addPage(); cabecalho(doc, cab); y = 28; }
    titulo(doc, `${M.nome} - ${s.conc} de ${s.total} concluídos (${fmt(pct(s.conc, s.total))}%) · ${s.pend} pendentes${s.mt ? (m === 'equip' ? ` · ${fm(s.mt.un)} de ${fm(s.mt.prev)} un` : ` · ${fm(s.mt.feito)} m${m === 'cabos' ? ` de ${fm(s.mt.prev)} m` : ''}${s.mt.dia ? ` (+${fm(s.mt.dia)} m ${ND})` : ''}`) : ''}`, y);
    doc.autoTable({ ...AT, startY: y + 3, head: T([['Etapa', `${NDc}`, 'Acumulado', 'Previsto', '% concluído']]), body: T([...s.et.map(x => [x.e.l, x.d || '', x.ok, x.aplic, fmt(pct(x.ok, x.aplic)) + '%']), ['Itens concluídos', s.concDia || '', s.conc, s.total, fmt(pct(s.conc, s.total)) + '%']]), columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } }, didParseCell: d => { if (d.section === 'body' && d.row.index === s.et.length) d.cell.styles.fontStyle = 'bold'; } });
    y = doc.lastAutoTable.finalY + 5;
    if (s.movDia.length) {
      doc.setFontSize(9); doc.text(pdfTxt(`Executado ${ND} (${s.movDia.length} ${M.ums}):`), 12, y);
      doc.autoTable({ ...AT, startY: y + 2, head: T([['TAG', m === 'cabos' ? 'DE -> PARA' : 'Descrição', `Etapas executadas ${ND}`, 'Situação']]), body: T(s.movDia.map(v => [v.r.ref.tag, M.sub(v.r.ref), descMov(v), v.st.k === 'ok' ? 'Concluído' : `${v.st.n}/${v.st.tot}`])) });
      y = doc.lastAutoTable.finalY + 6; for (const v of s.movDia) y = pdfAtenTag(doc, y, ADp, v.r.ref.tag, novaPg, 12, 210, 3, true); y += 4;
    } else { doc.setFontSize(9); doc.text(`Sem avanço registrado ${ND}.`, 12, y); y += 10; }
  } };
  const dsPD = ehPer(dia) && (S.rdo || {}).porDia !== false ? diasP(dia) : null;
  if (dsPD && dsPD.length > 1) {
    y = pdfResumo(doc, y, dsPD.map(d => dadosRDO(d)), novaPg);
    for (const d of dsPD) {
      if (y > 236) y = novaPg();
      y = pdfFaixa(doc, y + 2, `Atividades do dia ${brData(d)} (${new Date(d + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long' })})`);
      y = pdfSecDet(doc, dadosRDO(d), y, novaPg, 'prog', ADp); y += 4;
      const ndx = nd(d); loopMods(d, ndx, ndx[0].toUpperCase() + ndx.slice(1)); y += 4;
    }
  } else { y = pdfSecDet(doc, DX, y, novaPg, 'prog', ADp); y += 4; loopMods(dia, ND, NDc); }
  if (comPend) for (const m of modsAtivos()) {
    const M = MODS[m], rs = doMod(m).filter(r => status(r).k !== 'ok').sort(porTag); if (!rs.length) continue;
    doc.addPage(); cabecalho(doc, `${M.nome} - pendências por TAG`);
    doc.autoTable({ ...AT, startY: 24, head: T([['TAG', m === 'cabos' ? 'DE -> PARA' : 'Descrição', 'Etapas', 'Falta', 'Observações']]), body: T(rs.map(r => { const st = status(r); return [r.ref.tag, M.sub(r.ref), `${st.n}/${st.tot}`, pendentes(r).map(e => cE(e, r)).join(', '), M.etapas.map(e => r.et[e.k] && r.et[e.k].obs ? `${e.c}: ${r.et[e.k].obs}` : '').filter(Boolean).join(' | ')]; })), columnStyles: { 2: { halign: 'right' } } });
  }
  y = pdfSecDet(doc, DX, y, novaPg, 'fim', ADp);
  { const PG = panF(panGrupos()), PT = panF(panTestes(dia)), np = () => { doc.addPage(); cabecalho(doc, cab); return 28; };
    if (PG.length) { if (y > 200) y = np(); titulo(doc, `Panorama geral da obra · acumulado até ${brData(dia).slice(0, 5)}`, y); y = pdfRoscas(doc, PG, y + 4, 12, 210, np); }
    if (PT.length) { if (y > 200) y = np(); titulo(doc, 'Testes e calibrações', y); y = pdfRoscas(doc, PT, y + 4, 12, 210, np) - 6; y = pdfTabTestes(doc, PT[0], y, 12); } }
  pdfFotos(doc, fotosRDO(dia, atenDoPeriodo(dia)), () => { doc.addPage(); cabecalho(doc, cab); });
  rodapePDF(doc);
  await entregar(doc.output('blob'), `RDO_EI_${OBRA.replace(/\s+/g, '')}_${arqP(dia)}.pdf`, share);
}


const SEGS_B = (t, o = {}) => ({ t, b: 1, ...o });
function pdfLinhaM(m, mt, ND) {
  if (!mt) return null; const B = t => SEGS_B(t);
  if (m === 'equip') return [B(fm(mt.un)), { t: ` de ${fm(mt.prev)} un montadas (${fmt(pct(mt.un, mt.prev), 0)}%)${acimaP(mt.un, mt.prev)}` }, ...(mt.unDia ? [{ t: ' · ' }, B(`+${fm(mt.unDia)} un`), { t: ' ' + ND }] : []), ...(mt.mprev ? [{ t: ` · ${mt.mtipos.join(' e ')}: ` }, B(fm(mt.mfeito)), { t: ` de ${fm(mt.mprev)} m${mt.mdia ? '' : ''}` }, ...(mt.mdia ? [{ t: ' · ' }, B(`+${fm(mt.mdia)} m`), { t: ' ' + ND }] : [])] : [])];
  if (m === 'cabos') return [B(fm(mt.feito)), { t: ` de ${fm(mt.prev)} m lançados (${fmt(pct(mt.feito, mt.prev), 0)}%)${acimaP(mt.feito, mt.prev)}` }, ...(mt.dia ? [{ t: ' · ' }, B(`+${fm(mt.dia)} m`), { t: ' ' + ND }] : [])];
  return [B(`${fm(mt.feito)} m`), { t: ` montados${mt.un ? ` · ${fm(mt.un)} un` : ''}${mt.prev ? ` de ${fm(mt.prev)} m previstos` : ''}` }, ...(mt.dia || mt.unDia ? [{ t: ' · ' }, B(`+${fm(mt.dia)} m${mt.unDia ? ` / +${fm(mt.unDia)} un` : ''}`), { t: ' ' + ND }] : [])];
}
function pdfDiaDet(doc, y, dia, ADp, nova) {
  const ND = nd(dia), DD = ehPer(dia) ? 'do período' : 'do dia', Dx = dadosRDO(dia), o = { x: 12, w: 186, nova };
  const LP = progP(dia).filter(x => ehEI(x.r.ref.disc) && acompOn(x.r) && x.st !== 'prog'), FA = foraAutoP(dia), FM = foraManualP(dia), RED = [138, 28, 18];
  if (!LP.length && !FM.length) {
    y = pdfH2(doc, y, 'Programação × executado (E&I)', { nova });
    y = pdfBox(doc, y - 3, { nova, bg: [255, 248, 197], bd: [233, 217, 133], lines: [{ segs: [{ t: (semsDoPeriodo(dia).length ? `Nenhuma atividade de E&I programada ${DD}.` : `Sem programação semanal importada: o avanço ${DD} foi registrado sem comparação com o programado.`) + (FA.length ? '' : ' Sem avanço de atividades fora da programação.') }] }] }) + 3;
  }
  if (LP.length || FM.length) {
    const AP = aderencia(LP), corA = AP.pAtiv >= 80 ? RGB_OK : AP.pAtiv >= 50 ? RGB_PARC : RGB_NAO;
    y = pdfH2(doc, y, 'Programação × executado (E&I)', { nova });
    if (LP.length) {
      if (AP.n) y = pdfLines(doc, y - 3, [{ segs: [{ t: `Aderência ${DD}: ` }, { t: Math.round(AP.pAtiv) + '%', b: 1, c: corA, fs: 11 }, { t: ` das atividades (${AP.ok} atendidas, ${AP.parc} parciais, ${AP.nao} não atendidas) · ` }, { t: Math.round(AP.pQtd) + '%', b: 1 }, { t: ' das quantidades programadas' }], gap: 1.5 }], { ...o, fs: 9 }) + 1;
      else y -= 3;
      y = pdfTable(doc, y, { nova, cols: [{ h: 'Atividade programada' }, { h: 'Prog.', a: 'r', w: 22 }, { h: 'Real', a: 'r', w: 20 }, { h: 'Un', w: 14 }, { h: 'Situação', w: 32 }], rows: LP.map(x => {
        const sub = x.per ? [x.r.ref.desc, rotPrio(x)].filter(Boolean).join(' · ') : [x.r.ref.pai, x.r.ref.disc].filter(Boolean).join(' · ');
        const ls = [[{ t: x.r.ref.atividade }], [{ t: sub, c: C_MU, fs: 7.5 }]]; if ((x.st === 'nao' || x.st === 'parc') && motP(x.r, dia)) ls.push([{ t: 'Motivo:', b: 1, c: RED, fs: 8 }, { t: ' ' + motP(x.r, dia), c: RED, fs: 8 }]);
        for (const l of detLinhas(x)) ls.push(detSegs(l));
        return { cells: [{ lines: ls }, x.per ? (x.meta ? { lines: [[{ t: fm(x.meta) }], [{ t: 'meta', c: C_MU, fs: 6.5 }]] } : '—') : fm(x.prev), { lines: [[{ t: fm(x.real), b: 1 }]] }, x.r.ref.un || x.un || '', { lines: [[{ t: x.per ? linhaAtiv(x).txt : (x.st === 'rep' ? linhaAtiv(x).txt : TXT_A[x.st]), b: 1, c: stCorP(x.st) }]] }] };
      }), gap: 2 });
    }
    { const MXd = mesclaAv(Dx); if (MXd.n) { y = pdfLines(doc, y + 2, [{ segs: [{ t: `Atividades não programadas · ${MXd.n}`, b: 1, fs: 10 }] }], { ...o, fs: 10 }); y = pdfNP2(doc, MXd, y, ADp, nova); } }
  }
  if ((Dx.av || []).length) { const sg = []; Dx.av.forEach((a, i) => { if (i) sg.push({ t: '  |  ' }); sg.push({ t: 'Avanço ' }, { t: a.g, b: 1 }, { t: ' (programação): dia ' }, { t: fmt(a.dia, 1) + '%', b: 1, c: [30, 90, 168] }, { t: ' · acumulado ' }, { t: fmt(a.acum, 1) + '%', b: 1, c: [30, 90, 168] }); }); y = pdfLines(doc, y + 2, [{ segs: sg }], { ...o, fs: 9 }) + 2; }
  doc_ = doc;
  for (const G of Dx.outras || []) { if (G.L.length) { y = pdfH2(doc, y, `Programação × executado (${G.g})`, { nova, cor: [122, 122, 114] }); y = pdfTable(doc, y - 3, { nova, cols: [{ h: 'Atividade programada' }, { h: 'Meta / Prog.', a: 'r', w: 24 }, { h: 'Real', a: 'r', w: 20 }, { h: 'Un', w: 14 }, { h: 'Situação', w: 32 }], rows: G.L.map(x => { const ls = [[{ t: x.l }]]; if (x.per && rotPrio(x)) ls.push([{ t: rotPrio(x), c: C_MU, fs: 7.5 }]); if (x.mot) ls.push([{ t: 'Motivo:', b: 1, c: RED, fs: 8 }, { t: ' ' + x.mot, c: RED, fs: 8 }]); for (const l of detLinhas(x)) ls.push(detSegs(l)); return { cells: [{ lines: ls }, x.per ? (x.meta ? fm(x.meta) : '—') : fm(x.prev), { lines: [[{ t: fm(x.real), b: 1 }]] }, x.un || '', { lines: [[{ t: x.txt, b: 1, c: stCorP(x.st) }]] }] }; }) }); } y = pdfNPOut(doc, y, G, nova); }
  if ((Dx.base || []).length) y = pdfNota(doc, y, `Programação base: ${Dx.base.join(' + ')}`, { nova, fs: 8 });
  for (const m of modsAtivos()) {
    const s = stats(m, dia), M = MODS[m], cm = rgbH(COR[m]);
    y = pdfH2(doc, y, M.nome, { nova, cor: cm, cTexto: 1 });
    const lm = pdfLinhaM(m, s.mt, ND); if (lm) y = pdfLines(doc, y - 3, [{ segs: lm, gap: 1 }], { ...o, fs: 9 }) + 1; else y -= 3;
    if (m === 'infra') {
      const prod = []; for (const r of doMod('infra')) for (const x of meds(r)) if (noDia(x.data, dia)) prod.push([r, x]);
      if (prod.length) { y = pdfLines(doc, y, [{ segs: [{ t: `Produção ${DD}`, b: 1 }] }], { ...o, fs: 9 }) + 1; y = pdfTable(doc, y, { nova, cols: [{ h: 'Trecho', w: 34 }, { h: 'Tipo / dimensão / local' }, { h: 'Quantidade', a: 'r', w: 28 }, { h: 'Obs.', w: 40 }], rows: prod.map(([r, x]) => ({ cells: [{ lines: [[{ t: r.ref.tag, b: 1 }]] }, { lines: [[{ t: M.sub(r.ref), c: C_MU, fs: 8 }]] }, `${fm(nn(x.qtd))} ${x.un || 'm'}`, x.obs || ''] })) }); }
    }
    y = pdfTable(doc, y, { nova, cols: [{ h: 'Etapa' }, { h: ehPer(dia) ? 'Período' : 'Dia', a: 'r', w: 18 }, { h: 'Acum.', a: 'r', w: 17 }, { h: 'Prev.', a: 'r', w: 17 }, { h: '%', a: 'r', w: 15 }, { h: 'Avanço', w: 52 }], rows: s.et.map(x => ({ cells: [{ lines: [[{ t: x.e.l, b: !!x.d }]] }, { lines: [[{ t: x.d ? String(x.d) : '–', b: !!x.d }]] }, String(x.ok), String(x.aplic), fmt(pct(x.ok, x.aplic), 0) + '%', { bar: { p: pct(x.ok, x.aplic), cor: cm } }] })), gap: 2 });
    if (s.movDia.length) {
      const lim = 40;
      y = pdfLines(doc, y + 1, [{ segs: [{ t: `Executado ${ND} · ${s.movDia.length} ${M.ums}`, b: 1 }] }], { ...o, fs: 9.5 }) + 1;
      y = pdfTable(doc, y, { nova, cols: [{ h: 'TAG', w: 36 }, { h: m === 'cabos' ? 'DE → PARA' : 'Descrição', w: 62 }, { h: `Etapas ${ND}` }, { h: 'Situação', w: 20 }], rows: s.movDia.slice(0, lim).map(v => ({ cells: [{ lines: [[{ t: v.r.ref.tag, b: 1 }]] }, { lines: [rt(m === 'cabos' ? `${v.r.ref.origem || '?'} → ${v.r.ref.destino || '?'}${v.r.ref.formacao ? ' · ' + v.r.ref.formacao : ''}` : m === 'infra' ? M.sub(v.r.ref) : (v.r.ref.tipo || ''), { c: C_MU, fs: 8 })] }, descMovD(v), { lines: [[v.st.k === 'ok' ? { t: 'Concluído', b: 1, c: RGB_OK } : { t: `${v.st.n}/${v.st.tot}` }]] }] })) });
      if (s.movDia.length > lim) y = pdfNota(doc, y, `… e mais ${s.movDia.length - lim} ${M.ums}.`, { nova, fs: 8 });
      for (const v of s.movDia.slice(0, lim)) y = pdfAtenTag(doc, y, ADp, v.r.ref.tag, nova, 12, 210, 3, true);
    } else y = pdfNota(doc, y + 1, `Sem avanço registrado ${ND}.`, { nova, fs: 9, c: C_MU, gap: 3 });
  }
  return y;
}
/* PDF só do registro fotográfico (para anexar ao e-mail quando o RDO é colado no corpo) */
async function gerarPdfFotos(p, share) {
  const F = fotosRDO(p, atenDoPeriodo(p)); if (!F.ger.length && !F.at.length) { toast('Sem fotos marcadas "No RDO" neste período.', 4000); return; }
  await load('jspdf');
  const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
  pdfFotos(doc, F, () => {}, true); doc.deletePage(1);
  const ds = diasP(p) || [], nome = `Registro fotografico ${ds.length > 1 ? brData(ds[0]).replace(/\//g, '-') + ' a ' + brData(ds[ds.length - 1]).replace(/\//g, '-') : brData(ds[0] || hoje()).replace(/\//g, '-')}.pdf`;
  await entregar(doc.output('blob'), nome, share);
}
async function gerarPdf(dia, comPend, share) {
  const ND = nd(dia);
  await load('jspdf'); await load('autotable');
  const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }); await fundoPDF(doc); doc_ = doc;
  let y; const nova = () => { doc.addPage(); y = 14; return 14; };
  const ADp = adxPara(dia); ADX = ADp;
  y = pdfCab1(doc, { obra: OBRA }, `RDO · Elétrica e Instrumentação · ${OBRA}`, rotStatus(dia), emitidoRDO(dia), null, [20, 20, 20]);
  const ds = ehPer(dia) && (S.rdo || {}).porDia !== false ? diasP(dia) : null;
  if (ds && ds.length > 1) for (const d of ds) { if (y > 240) nova(); y = pdfFaixa(doc, y + 9, `Atividades do dia ${brData(d)} (${new Date(d + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long' })})`); y = pdfDiaDet(doc, y, d, ADp, nova); }
  else y = pdfDiaDet(doc, y, dia, ADp, nova);
  if (comPend) for (const m of modsAtivos()) {
    const M = MODS[m], rs = doMod(m).filter(r => status(r).k !== 'ok').sort(porTag); if (!rs.length) continue;
    nova(); y = pdfH2(doc, y, `${M.nome} - pendências por TAG`, { nova }); y = pdfTable(doc, y - 3, { nova, cols: [{ h: 'TAG', w: 34 }, { h: m === 'cabos' ? 'DE → PARA' : 'Descrição', w: 48 }, { h: 'Etapas', a: 'r', w: 14 }, { h: 'Falta' }, { h: 'Observações', w: 42 }], rows: rs.map(r => { const st = status(r); return { cells: [{ lines: [[{ t: r.ref.tag, b: 1 }]] }, { lines: [rt(M.sub(r.ref), { c: C_MU, fs: 8 })] }, `${st.n}/${st.tot}`, pendentes(r).map(e => cE(e, r)).join(', '), M.etapas.map(e => r.et[e.k] && r.et[e.k].obs ? `${e.c}: ${r.et[e.k].obs}` : '').filter(Boolean).join(' | ')] }; }) }); }
  y = relPdf(doc, y, dia, nova);
  /* fim: panorama, testes, pendências, ritmo, pontos de atenção */
  { const PG = panF(panGrupos()), PT = panF(panTestes(dia));
    if (PG.length) { y = pdfH2(doc, y, `Panorama geral da obra · acumulado até ${brData(dia).slice(0, 5)}`, { nova }); y = pdfRoscasE(doc, PG, y - 3, nova); }
    if (PT.length) { y = pdfH2(doc, y, 'Testes e calibrações', { nova }); y = pdfRoscasE(doc, PT.map(g => ({ ...g, nome: 'Resultado geral' })), y - 3, nova); y = pdfTabTestesE(doc, PT[0], y, nova); } }
  const RP = resumoP(dia);
  if (RP.ps.length) {
    y = pdfH2(doc, y, 'Pendências', { nova, cor: RGB_NAO, cTexto: 1 });
    y = pdfLines(doc, y - 3, [{ segs: [{ t: `${RP.ab.length} abertas`, b: 1, c: RGB_NAO }, { t: ` (${PEND.prior.map(p => `${RP.porP[p]} ${p.toLowerCase()}`).join(', ')}) · ${RP.co.length} concluídas · ${ND}: ${RP.novas} novas e ${RP.fechadas} concluídas` }, ...(RP.atrasadas ? [{ t: ' · ' }, { t: `${RP.atrasadas} com prazo vencido`, b: 1, c: RGB_NAO }] : [])], gap: 1 }], { x: 12, w: 186, nova, fs: 9 }) + 1;
    const lim = 25, ordP = p => PEND.prior.indexOf(p || 'Média'), ab = [...RP.ab].sort((a, b) => ordP(a.ref.prioridade) - ordP(b.ref.prioridade) || (a.ref.abertura || '').localeCompare(b.ref.abertura || ''));
    if (ab.length) { y = pdfTable(doc, y, { nova, cols: [{ h: 'Prior.', w: 18 }, { h: 'Pendência' }, { h: 'TAG', w: 34 }, { h: 'Resp.', w: 24 }, { h: 'Dias', a: 'r', w: 12 }], rows: ab.slice(0, lim).map(r => ({ cells: [{ lines: [[{ t: r.ref.prioridade || 'Média', b: 1, c: rgbH(COR_P[r.ref.prioridade || 'Média']) }]] }, r.ref.titulo || '', { lines: [[{ t: r.ref.tag || '' }]] }, { lines: [[{ t: r.ref.responsavel || '', c: C_MU, fs: 8 }]] }, String(diasEntre(r.ref.abertura, fimP(dia)))] })) }); if (ab.length > lim) y = pdfNota(doc, y, `… e mais ${ab.length - lim} pendências abertas.`, { nova, fs: 8 }); }
  }
  y = pdfH2(doc, y, 'Ritmo dos últimos 7 dias · etapas concluídas por dia', { nova });
  { const MS = modsAtivos(), MR = MS.filter(m => m !== 'infra'), SR = MR.map(m => serie(m, dia)), mx = Math.max(1, ...SR[0].map((x, i) => SR.reduce((t, sr) => t + sr[i][1], 0)));
    y = pdfTable(doc, y - 3, { nova, noHead: 1, cols: [{ w: 30 }, { }, { a: 'r', w: 30 }], fs: 8.5, rows: SR[0].map(([d], i) => ({ cells: [{ lines: [[{ t: diaCurto(d), b: !!noDia(d, dia) }]] }, { bar: { parts: MR.map((m, j) => [SR[j][i][1] / mx * 100, rgbH(COR[m])]), h: 3.6 } }, { lines: [MR.flatMap((m, j) => [...(j ? [{ t: ' + ' }] : []), { t: String(SR[j][i][1]), c: rgbH(COR[m]) }])] }] })), gap: 1 });
    { const sg = []; MR.forEach((m, j) => { if (j) sg.push({ t: '   ' }); sg.push({ ic: 'sq', c: rgbH(COR[m]), iw: 3 }, { t: ' ' + MODS[m].nome, c: C_MU }); }); y = pdfLines(doc, y, [{ segs: sg }], { x: 12, w: 186, nova, fs: 8 }) + 2; } }
  y = pdfAtenOrf(doc, y, ADp, nova);
  if (ADp.geral.length) y = pdfAtenGeral(doc, y, ADp.geral, ADp.p, nova, ADp.st.inline.size); else if (ADp.st.inline.size) y = pdfNota(doc, y, `${ADp.st.inline.size} ponto(s) de atenção aparecem junto das atividades acima.`, { nova, fs: 8 });
  if (y > 276) y = nova(); doc.setDrawColor(...C_LIN); doc.line(12, y + 3, 198, y + 3); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...C_MU); doc.text(pdfTxt(`Gerado pelo app Controle de Obra · ${OBRA} · ${new Date().toLocaleString('pt-BR')}${S.cfg.user ? ' · ' + S.cfg.user : ''}`), 12, y + 7); doc.setTextColor(...C_INK);
  pdfFotos(doc, fotosRDO(dia, atenDoPeriodo(dia)), () => { doc.addPage(); });
  rodapePDF(doc);
  await entregar(doc.output('blob'), `RDO_EI_${OBRA.replace(/\s+/g, '')}_${arqP(dia)}.pdf`, share);
}

/* ================= PENDÊNCIAS =================
   Automáticas: teste reprovado, teste sem resultado (em análise) e etapa pendente com observação de campo.
   Elas abrem e fecham sozinhas conforme os controles. As cadastradas são registradas à mão. */
const PEND = {
  cats: ['Material', 'Projeto / documentação', 'Execução', 'Infraestrutura', 'Segurança', 'Qualidade', 'Outros'],
  prior: ['Alta', 'Média', 'Baixa'],
  resp: ['Contratada', 'Eneva', 'Fornecedor', 'Projeto', 'Outro'],
  mods: { cabos: 'Cabos', instr: 'Instrumentos', infra: 'Infraestrutura', equip: 'Equipamentos', geral: 'Geral' }
};
const COR_P = { Alta: '#c0261b', Média: '#c98a00', Baixa: '#6b6b66' };
const pends = () => doMod('pend');
const diasEntre = (a, b) => { if (!a) return 0; const x = new Date(a + 'T12:00:00'), y = new Date((b || hoje()) + 'T12:00:00'); return Math.max(0, Math.round((y - x) / 864e5)); };
function autoPendencias() {
  const A = new Map();
  for (const m of Object.keys(MODS)) for (const r of doMod(m)) for (const et of MODS[m].etapas) {
    const x = r.et[et.k], s = estado(et, x); if (!x) continue;
    const base = { tag: r.ref.tag, itemId: r.id, modulo: m, abertura: x.data || hojeDe(x.at || Date.now()) };
    if (s === 'fail') A.set(`${r.id}|${et.k}|rep`, { ...base, categoria: 'Teste reprovado', prioridade: 'Alta', titulo: `${et.l}: reprovado${x.cert ? ' (rel. ' + x.cert + ')' : ''}${x.obs ? ' – ' + x.obs : ''}` });
    else if (s === 'and') A.set(`${r.id}|${et.k}|anal`, { ...base, categoria: 'Resultado em análise', prioridade: 'Média', titulo: `${et.l}: executado, aguardando resultado${x.cert ? ' (rel. ' + x.cert + ')' : ''}` });
    if (x.pend && s !== 'ok' && s !== 'na' && s !== 'fail') A.set(`${r.id}|${et.k}|pend`, { ...base, categoria: 'Pendência de campo', prioridade: 'Média', abertura: x.pendD || hojeDe(x.at || Date.now()), titulo: `${et.l}: ${x.pend}` });
  }
  return A;
}
/* Atualiza as pendências automáticas: cria as novas, fecha as resolvidas e reabre as que voltaram */
function syncPendAuto() {
  if (!pode('editar')) return 0;
  const A = autoPendencias(), now = Date.now(), d = hoje(); let n = 0;
  for (const [key, p] of A) {
    const id = 'pend:auto:' + key, r = S.recs.get(id);
    if (!vivo(r)) { tocar({ id, mod: 'pend', ref: { origem: 'auto', key, num: 'A', status: 'Aberta', responsavel: '', prazo: '', obs: '', ...p }, refAt: now, et: {} }); n++; }
    else if (r.ref.status === 'Concluída' && r.ref.autoFechada) { r.ref = { ...r.ref, ...p, status: 'Aberta', autoFechada: 0, conclusao: '', reaberta: d }; r.refAt = now; tocar(r); n++; }
    else if (r.ref.status === 'Aberta' && r.ref.titulo !== p.titulo) { r.ref = { ...r.ref, titulo: p.titulo }; r.refAt = now; tocar(r); }
  }
  for (const r of pends()) if (r.ref.origem === 'auto' && /\|obs$/.test(r.ref.key || '')) { r.ref = { ...r.ref, _del: 1 }; r.refAt = now; tocar(r); n++; }
  for (const r of pends()) if (r.ref.origem === 'auto' && r.ref.status === 'Aberta' && !A.has(r.ref.key)) { r.ref = { ...r.ref, status: 'Concluída', conclusao: d, autoFechada: 1 }; r.refAt = now; tocar(r); n++; }
  return n;
}
function numPend() { let n = 0; for (const r of pends()) { const m = /^P-(\d+)$/.exec(r.ref.num || ''); if (m) n = Math.max(n, +m[1]); } return 'P-' + String(n + 1).padStart(3, '0'); }
function resumoP(dia) {
  const ps = pends(), ab = ps.filter(r => r.ref.status !== 'Concluída'), co = ps.filter(r => r.ref.status === 'Concluída');
  const porP = Object.fromEntries(PEND.prior.map(p => [p, ab.filter(r => (r.ref.prioridade || 'Média') === p).length]));
  const cat = {}; for (const r of ab) cat[r.ref.categoria || 'Outros'] = (cat[r.ref.categoria || 'Outros'] || 0) + 1;
  const idade = { '0–7 dias': 0, '8–30 dias': 0, 'mais de 30 dias': 0 }; for (const r of ab) { const x = diasEntre(r.ref.abertura, fimP(dia)); idade[x <= 7 ? '0–7 dias' : x <= 30 ? '8–30 dias' : 'mais de 30 dias']++; }
  return { ps, ab, co, porP, cat, idade, novas: ps.filter(r => noDia(r.ref.abertura, dia)).length, fechadas: co.filter(r => noDia(r.ref.conclusao, dia)).length, atrasadas: ab.filter(r => r.ref.prazo && r.ref.prazo < fimP(dia)).length };
}
function resumoPend() {
  const R = resumoP(hoje()); if (!R.ps.length) return '';
  return `<a class="mod" href="#pend" style="--mc:#c0261b;margin-top:16px"><div class="mt"><div><h2>Pendências</h2><p class="note" style="margin:2px 0 0">${R.ps.length} registradas · ${R.co.length} concluídas</p></div><span class="seta" aria-hidden="true">›</span></div>
  <div class="kp" style="margin-top:10px"><div><strong style="color:#c0261b">${R.ab.length}</strong>abertas</div>${PEND.prior.map(p => `<div><strong style="color:${COR_P[p]}">${R.porP[p]}</strong>${p.toLowerCase()}</div>`).join('')}${R.atrasadas ? `<div><strong style="color:#c0261b">${R.atrasadas}</strong>prazo vencido</div>` : ''}</div></a>`;
}
function vPend() {
  const nAuto = syncPendAuto(), q = S.q.pend, d = hoje(), R = resumoP(d), t = norm(q.t);
  let rs = R.ps.filter(r => (q.st === 'Todas' || (q.st === 'Concluída' ? r.ref.status === 'Concluída' : r.ref.status !== 'Concluída')) && (!q.or || r.ref.origem === q.or) && (!q.mo || r.ref.modulo === q.mo) && (!q.pr || (r.ref.prioridade || 'Média') === q.pr) && (!t || casa([r.ref.num, r.ref.titulo, r.ref.tag, r.ref.categoria, r.ref.responsavel, r.ref.obs].join(' '), q.t)));
  const ordP = p => PEND.prior.indexOf(p || 'Média');
  rs.sort((a, b) => (a.ref.status === 'Concluída') - (b.ref.status === 'Concluída') || ordP(a.ref.prioridade) - ordP(b.ref.prioridade) || (a.ref.abertura || '').localeCompare(b.ref.abertura || ''));
  S.pendLista = rs;
  const tot = R.ps.length || 1, maxC = Math.max(1, ...Object.values(R.cat));
  V.innerHTML = `<div class="h"><div><h1>Pendências</h1><p class="sub">${R.ab.length} abertas · ${R.co.length} concluídas · hoje: ${R.novas} novas, ${R.fechadas} concluídas${nAuto ? ` · ${nAuto} atualizada(s) automaticamente` : ''}</p></div>${pode('editar') ? '<button class="btn pri" id="pNova" type="button">+ Nova pendência</button>' : ''}</div>
  ${R.ps.length ? `<section class="card" style="--mc:#c0261b"><div class="pgraf">
   <div class="mg" style="margin:0">${rosca({ ok: R.co.length, and: 0, nini: R.ab.length, fail: 0 }).replace('concluído', 'concluídas')}<div class="leg"><span><i style="background:${COR.ok}"></i><b>${R.co.length}</b> Concluídas</span><span><i style="background:#c9c9c3"></i><b>${R.ab.length}</b> Abertas</span>${R.atrasadas ? `<span><i style="background:#c0261b"></i><b>${R.atrasadas}</b> Prazo vencido</span>` : ''}</div></div>
   <div><h3 class="gt">Abertas por prioridade</h3>${PEND.prior.map(p => `<div class="bar"><span>${p}</span><div class="trk"><i style="width:${pct(R.porP[p], R.ab.length || 1)}%;background:${COR_P[p]}"></i></div><span class="num">${R.porP[p]}</span></div>`).join('')}
   <h3 class="gt">Abertas há</h3>${Object.entries(R.idade).map(([k, v]) => `<div class="bar"><span>${k}</span><div class="trk"><i style="width:${pct(v, R.ab.length || 1)}%;background:${k.startsWith('mais') ? '#c0261b' : k.startsWith('8') ? '#c98a00' : '#6b6b66'}"></i></div><span class="num">${v}</span></div>`).join('')}</div>
   <div><h3 class="gt">Abertas por categoria</h3>${Object.entries(R.cat).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="bar"><span>${esc(k)}</span><div class="trk"><i style="width:${v / maxC * 100}%;background:#1d5fd1"></i></div><span class="num">${v}</span></div>`).join('') || '<p class="note">Nenhuma aberta.</p>'}</div></div></section>` : ''}
  <div class="tools p4" style="margin-top:14px"><input class="inp q" id="pBusca" type="search" placeholder="Buscar nº, TAG, descrição, responsável…" value="${esc(q.t)}">
   <select class="inp" id="pSt"><option value="Aberta">Abertas</option><option value="Concluída">Concluídas</option><option value="Todas">Todas</option></select>
   <select class="inp" id="pOr"><option value="">Automáticas e cadastradas</option><option value="auto">Só automáticas</option><option value="manual">Só cadastradas</option></select>
   <select class="inp" id="pMo"><option value="">Todos os controles</option>${Object.entries(PEND.mods).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
   <select class="inp" id="pPr"><option value="">Todas as prioridades</option>${PEND.prior.map(p => `<option>${p}</option>`).join('')}</select></div>
  <div class="row" style="margin-bottom:10px"><span class="note">${rs.length} na lista</span><button class="btn sm" type="button" data-pe="xlsx" data-s="1">Compartilhar Excel</button><button class="btn sm" type="button" data-pe="xlsx">Baixar Excel</button><button class="btn sm" type="button" data-pe="pdf" data-s="1">Compartilhar PDF</button><button class="btn sm" type="button" data-pe="pdf">Baixar PDF</button></div>
  ${rs.length ? `<div class="list">${rs.slice(0, S.lim).map(r => { const fe = r.ref.status === 'Concluída', di = fe ? diasEntre(r.ref.abertura, r.ref.conclusao) : diasEntre(r.ref.abertura, d), venc = !fe && r.ref.prazo && r.ref.prazo < d;
    return `<button class="it" type="button" data-pend="${esc(r.id)}"><span><span class="pnum">${esc(r.ref.origem === 'auto' ? 'Auto' : r.ref.num || 'P')}</span> <b>${esc(r.ref.titulo || '(sem descrição)')}</b><span class="d">${esc([r.ref.tag, PEND.mods[r.ref.modulo] || '', r.ref.categoria, r.ref.responsavel].filter(Boolean).join(' · '))}</span></span>
    <span class="chips"><span class="chip" style="border-color:${COR_P[r.ref.prioridade || 'Média']};color:${COR_P[r.ref.prioridade || 'Média']}">${esc(r.ref.prioridade || 'Média')}</span><span class="chip ${fe ? 'ok' : venc ? 'fail' : 'and'}">${fe ? 'Concluída ' + brData(r.ref.conclusao).slice(0, 5) : venc ? 'Prazo vencido' : di + ' dia(s)'}</span></span></button>`; }).join('')}</div>${rs.length > S.lim ? `<p style="text-align:center"><button class="btn" id="pMais" type="button">Mostrar mais</button></p>` : ''}`
    : `<div class="empty"><h3>${R.ps.length ? 'Nada com este filtro' : 'Nenhuma pendência'}</h3><p>As pendências automáticas aparecem quando um teste é reprovado, um teste fica sem resultado ou uma etapa pendente recebe observação. As demais, cadastre em “Nova pendência”.</p></div>`}`;
  $('#pSt').value = q.st; $('#pOr').value = q.or; $('#pMo').value = q.mo; $('#pPr').value = q.pr;
  $('#pBusca').oninput = e => { q.t = e.target.value; const pos = e.target.selectionStart; vPend(); const b = $('#pBusca'); b.focus(); try { b.setSelectionRange(pos, pos); } catch (x) {} };
  for (const [id, k] of [['pSt', 'st'], ['pOr', 'or'], ['pMo', 'mo'], ['pPr', 'pr']]) $('#' + id).onchange = e => { q[k] = e.target.value; vPend(); };
  if ($('#pNova')) $('#pNova').onclick = () => fichaPend(null);
  if ($('#pMais')) $('#pMais').onclick = () => { S.lim += 300; vPend(); };
  for (const b of V.querySelectorAll('[data-pend]')) b.onclick = () => fichaPend(b.dataset.pend);
  for (const b of V.querySelectorAll('[data-pe]')) b.onclick = async () => { b.disabled = true; try { await (b.dataset.pe === 'pdf' ? pdfPend : xlsxPend)(S.pendLista, !!b.dataset.s); } catch (e) { toast(e.message, 5000); } b.disabled = false; };
}
function fichaPend(id) {
  const r = id ? S.recs.get(id) : null, p = r ? r.ref : { num: numPend(), origem: 'manual', status: 'Aberta', prioridade: 'Média', abertura: hoje(), modulo: 'geral' }, auto = p.origem === 'auto', ed = pode('editar'), fe = p.status === 'Concluída';
  const sel = (n, ops, v, lab) => `<label class="fld"><span>${lab}</span><select name="${n}">${ops.map(o => Array.isArray(o) ? `<option value="${esc(o[0])}"${o[0] === v ? ' selected' : ''}>${esc(o[1])}</option>` : `<option${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`;
  $('#pane').innerHTML = `<div class="ph"><button class="btn sm" id="fechar" type="button" aria-label="Voltar">←</button><h2>${esc(auto ? 'Pendência automática' : (r ? p.num : 'Nova pendência'))}</h2>${r ? `<span class="chip ${fe ? 'ok' : 'and'}">${fe ? 'Concluída' : 'Aberta'}</span>` : ''}</div>
  <div class="pb">${auto ? `<p class="note">Criada pelo app a partir dos controles (${esc(p.categoria)}). Fecha sozinha quando a etapa for resolvida; você pode ajustar prioridade, responsável, prazo e observação.</p>` : ''}
  <form id="fPend"><div class="fields">
   <label class="fld" style="grid-column:1/-1"><span>Descrição da pendência</span><textarea name="titulo" rows="2" ${auto ? 'readonly' : 'required'}>${esc(p.titulo || '')}</textarea></label>
   <label class="fld"><span>TAG relacionada</span><input name="tag" value="${esc(p.tag || '')}" ${auto ? 'readonly' : ''} autocapitalize="characters"></label>
   ${auto ? `<label class="fld"><span>Controle</span><input value="${esc(PEND.mods[p.modulo] || '')}" readonly></label>` : sel('modulo', Object.entries(PEND.mods), p.modulo, 'Controle')}
   ${auto ? `<label class="fld"><span>Categoria</span><input value="${esc(p.categoria)}" readonly></label>` : sel('categoria', PEND.cats, p.categoria, 'Categoria')}
   ${sel('prioridade', PEND.prior, p.prioridade || 'Média', 'Prioridade')}
   <label class="fld"><span>Responsável</span><input name="responsavel" list="dl-resp" value="${esc(p.responsavel || '')}"><datalist id="dl-resp">${PEND.resp.map(o => `<option value="${o}">`).join('')}</datalist></label>
   <label class="fld"><span>Aberta em</span><input type="date" name="abertura" value="${esc(p.abertura || hoje())}" ${auto ? 'readonly' : ''}></label>
   <label class="fld"><span>Prazo</span><input type="date" name="prazo" value="${esc(p.prazo || '')}"></label>
   <label class="fld" style="grid-column:1/-1"><span>Observação / ação tomada</span><textarea name="obs" rows="3">${esc(p.obs || '')}</textarea></label></div>
   ${ed ? `<div class="row" style="margin-top:12px"><button class="btn dk" type="submit">Salvar</button>${r && !auto ? (fe ? '<button class="btn" type="button" id="pReab">Reabrir</button>' : '<button class="btn pri" type="button" id="pConc">Concluir pendência</button>') : ''}${r && !auto && pode('admin') ? '<button class="btn sm del" type="button" id="pDel">Excluir</button>' : ''}</div>` : ''}</form>
   ${p.itemId && vivo(S.recs.get(p.itemId)) ? `<p style="margin-top:14px"><button class="btn" type="button" data-open="${esc(p.itemId)}">Abrir ${esc(p.tag)} no controle</button></p>` : ''}
   ${fe ? `<p class="stamp">Concluída em ${esc(brData(p.conclusao))}${p.autoFechada ? ' (automaticamente, pelo controle)' : ''}</p>` : ''}${p.reaberta ? `<p class="stamp">Reaberta em ${esc(brData(p.reaberta))}</p>` : ''}${r && p.criadoPor ? `<p class="stamp">Registrada por ${esc(p.criadoPor)}</p>` : ''}</div>`;
  $('#sheet').classList.add('open'); document.body.style.overflow = 'hidden'; $('#pane').scrollTop = 0;
  $('#fechar').onclick = () => { $('#sheet').classList.remove('open'); document.body.style.overflow = ''; vPend(); };
  if (!ed) for (const el of $('#fPend').querySelectorAll('input,select,textarea')) el.disabled = true;
  const salvar = extra => { const fd = Object.fromEntries(new FormData($('#fPend'))), now = Date.now();
    const ref = { ...p, ...Object.fromEntries(Object.entries(fd).map(([k, v]) => [k, String(v).trim()])), ...extra };
    if (!auto) ref.tag = normTag(ref.tag);
    if (!ref.titulo) return toast('Descreva a pendência');
    const rid = r ? r.id : 'pend:' + now.toString(36) + Math.random().toString(36).slice(2, 6);
    if (!r) ref.criadoPor = S.cfg.user;
    tocar({ ...(r || { id: rid, mod: 'pend', et: {} }), ref, refAt: now }); toast('Pendência salva'); fichaPend(rid); };
  $('#fPend').onsubmit = ev => { ev.preventDefault(); if (ed) salvar({}); };
  if ($('#pConc')) $('#pConc').onclick = () => salvar({ status: 'Concluída', conclusao: hoje() });
  if ($('#pReab')) $('#pReab').onclick = () => salvar({ status: 'Aberta', conclusao: '', reaberta: hoje() });
  if ($('#pDel')) $('#pDel').onclick = () => confirmar('Excluir esta pendência?', 'Excluir', () => { r.ref = { ...r.ref, _del: 1 }; r.refAt = Date.now(); tocar(r); $('#sheet').classList.remove('open'); document.body.style.overflow = ''; vPend(); });
}
const COLS_P = [['Nº', 8], ['Status', 11], ['Prioridade', 10], ['Descrição', 46], ['TAG', 18], ['Controle', 13], ['Categoria', 18], ['Origem', 11], ['Responsável', 14], ['Aberta em', 11], ['Prazo', 11], ['Concluída em', 12], ['Dias', 6], ['Observação', 34]];
const linhaP = r => { const p = r.ref, fe = p.status === 'Concluída'; return [p.origem === 'auto' ? 'Auto' : p.num || '', fe ? 'Concluída' : (p.prazo && p.prazo < hoje() ? 'Aberta (prazo vencido)' : 'Aberta'), p.prioridade || 'Média', p.titulo || '', p.tag || '', PEND.mods[p.modulo] || '', p.categoria || '', p.origem === 'auto' ? 'Automática' : 'Cadastrada', p.responsavel || '', brData(p.abertura), brData(p.prazo), brData(p.conclusao), fe ? diasEntre(p.abertura, p.conclusao) : diasEntre(p.abertura), p.obs || '']; };
async function xlsxPend(lista, share) {
  const nome = `Pendencias_${OBRA.replace(/\s+/g, '')}_${hoje()}.xlsx`, titulo = `PENDÊNCIAS - ${OBRA.toUpperCase()} - ${brData(hoje())}`, linhas = lista.map(linhaP);
  let blob;
  try {
    await load('exceljs');
    const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet('Pendências', { views: [{ state: 'frozen', ySplit: 2 }], pageSetup: { orientation: 'landscape', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
    const brd = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } }, fonte = { name: 'Aptos Narrow', size: 9 };
    ws.columns = COLS_P.map(c => ({ width: c[1] })); ws.mergeCells(1, 1, 1, COLS_P.length);
    const t = ws.getCell(1, 1); t.value = titulo; t.font = { ...fonte, size: 16, bold: true, color: { argb: 'FFFFFFFF' } }; t.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF275317' } }; t.alignment = { horizontal: 'center', vertical: 'middle' }; ws.getRow(1).height = 45;
    const hr = ws.getRow(2); hr.height = 30; COLS_P.forEach((c, j) => { const x = hr.getCell(j + 1); x.value = c[0]; x.font = { ...fonte, bold: true, color: { argb: 'FF3A7D22' } }; x.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDAF2D0' } }; x.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; x.border = brd; });
    linhas.forEach((l, i) => { const row = ws.getRow(i + 3); l.forEach((v, j) => { const x = row.getCell(j + 1); x.value = v === '' ? null : v; x.border = brd; x.alignment = { horizontal: [3, 13].includes(j) ? 'left' : 'center', vertical: 'middle', wrapText: true };
      const cor = j === 1 ? (v === 'Concluída' ? 'FF1F7A3A' : 'FFC0261B') : j === 2 ? ({ Alta: 'FFC0261B', Média: 'FFC98A00', Baixa: 'FF6B6B66' }[v]) : null; x.font = cor ? { ...fonte, bold: true, color: { argb: cor } } : fonte; }); });
    ws.autoFilter = { from: { row: 2, column: 1 }, to: { row: 2, column: COLS_P.length } };
    const L = logoRDO(); if (L) { try { const id = wb.addImage({ base64: L.src, extension: /jpeg/.test(L.src.slice(0, 20)) ? 'jpeg' : 'png' }); ws.addImage(id, { tl: { col: 0.15, row: 0.2 }, ext: { width: Math.round(L.w * 44 / L.h), height: 44 } }); } catch (e) {} }
    blob = new Blob([await wb.xlsx.writeBuffer()], { type: XMIME });
  } catch (e) {
    await load('xlsx'); const ws = XLSX.utils.aoa_to_sheet([[titulo], COLS_P.map(c => c[0]), ...linhas]); ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: COLS_P.length - 1 } }]; ws['!cols'] = COLS_P.map(c => ({ wch: c[1] }));
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Pendências'); blob = blobXlsx(wb);
  }
  await entregar(blob, nome, share);
}
async function pdfPend(lista, share) {
  await load('jspdf'); await load('autotable');
  const doc = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' }), R = resumoP(hoje()); await fundoPDF(doc);
  cabecalho(doc, `Pendências - ${brData(hoje())}`);
  titulo(doc, `${R.ab.length} abertas · ${R.co.length} concluídas · ${PEND.prior.map(p => `${p}: ${R.porP[p]}`).join(' · ')}${R.atrasadas ? ` · ${R.atrasadas} com prazo vencido` : ''}`, 28);
  const idx = [0, 1, 2, 3, 4, 6, 8, 9, 10, 12, 13];
  doc.autoTable({ ...AT, startY: 32, head: T([idx.map(i => COLS_P[i][0])]), body: T(lista.map(r => { const l = linhaP(r); return idx.map(i => l[i]); })), columnStyles: { 3: { cellWidth: 70 }, 10: { cellWidth: 45 } },
    didParseCell: d => { if (d.section !== 'body') return; if (d.column.index === 1) d.cell.styles.textColor = String(d.cell.raw).startsWith('Concl') ? [31, 122, 58] : [192, 38, 27]; if (d.column.index === 2) d.cell.styles.textColor = { Alta: [192, 38, 27], 'Média': [201, 138, 0] }[d.cell.raw] || [107, 107, 102]; } });
  const n = doc.getNumberOfPages(), w = doc.internal.pageSize.getWidth(), h = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFontSize(8); doc.setTextColor(110); doc.text(`Página ${i} de ${n}`, w - 12, h - 6, { align: 'right' }); }
  await entregar(doc.output('blob'), `Pendencias_${OBRA.replace(/\s+/g, '')}_${hoje()}.pdf`, share);
}

/* ================= DOCUMENTOS DE REFERÊNCIA =================
   Plantas e listas usadas no levantamento dos itens: número completo, revisão usada no levantamento
   e aviso quando chega revisão nova (para conferir o levantamento). Os PDFs não ficam no app. */
const docId = n => 'doc:' + compacto(n);
const docRevBruta = r => { const d = String(r.ref.doc || r.ref.lista || ''), i = d.lastIndexOf(' · '), x = i >= 0 ? d.slice(i + 3) : d; const m = /(?:\bRev\.?\s*|\bR)(\d{1,2})\b/i.exec(x) || /(?:\d{2}-){3}[A-Z]{2,4}-[A-Z]{2}-\d{4}-\d{3}-(\d{1,2})(?![\w-])/.exec(x); return m ? m[1] : ''; };
const rotUso = r => { const t = r.ref.tipo || ''; return t && !['cabos', 'instr'].includes(r.mod) ? t : MODS[r.mod].curto; };
function docsRef() {
  const M = new Map();
  for (const m of Object.keys(MODS)) for (const r of doMod(m)) for (const n of refProj(r).split(/\s*[\/;,]\s*|\s+e\s+/).map(x => x.trim()).filter(x => /^\d{2}-\d{2}-\d{2}-/.test(x))) { const o = M.get(n) || { num: n, itens: [], usos: new Map(), revs: new Set() }; o.itens.push(r); const u = rotUso(r); o.usos.set(u, (o.usos.get(u) || 0) + 1); const rv = docRevBruta(r); if (rv) o.revs.add(rv); M.set(n, o); }
  for (const R of doMod('doc')) if (!M.has(R.ref.num)) M.set(R.ref.num, { num: R.ref.num, itens: [], usos: new Map(), revs: new Set() });
  return [...M.values()].map(o => { const R = S.recs.get(docId(o.num)), x = (R && vivo(R) && R.ref) || {}; const revLev = x.revLev != null ? x.revLev : [...o.revs].sort((a, b) => a - b).pop() || ''; return { ...o, id: docId(o.num), tit: x.tit || '', revLev, dataLev: x.dataLev || '', revNova: x.revNova || '', dataNova: x.dataNova || '', obs: x.obs || '', pend: !!(x.revNova && x.revNova !== revLev) }; })
    .sort((a, b) => b.pend - a.pend || a.num.localeCompare(b.num));
}
const docsPend = () => docsRef().filter(d => d.pend);
function salvaDoc(num, patch) { const id = docId(num), R = S.recs.get(id); tocar({ id, mod: 'doc', ref: { ...((R && R.ref) || {}), num, ...patch }, refAt: Date.now(), et: (R && R.et) || {} }); }
const rotRev = v => v === '' || v == null ? 'revisão não informada' : /^\d+$/.test(String(v)) ? 'Rev. ' + v : String(v);
function vDocs() {
  const L = docsRef(), P = L.filter(d => d.pend), ed = pode('editar');
  V.innerHTML = `<div class="h"><div><h1>Documentos de referência</h1><p class="sub">Plantas e listas usadas no levantamento dos itens</p></div>${ed ? '<button class="btn" type="button" id="dcNovo">+ Documento</button>' : ''}</div>
  <div class="kp" style="margin-bottom:12px"><div><strong>${L.length}</strong>documentos</div><div><strong style="color:${P.length ? '#b45309' : '#1f7a3a'}">${P.length}</strong>com revisão nova</div><div><strong>${L.filter(d => d.itens.length).length}</strong>usados nos itens</div></div>
  <p class="note" style="margin:0 0 10px">Os PDFs ficam na pasta da obra. Quando chegar revisão nova, registre aqui e mande o PDF ao Claude para comparar e atualizar os itens.</p>
  <div class="list">${L.map(d => `<button class="it" type="button" data-doc="${esc(d.num)}" style="align-items:flex-start${d.pend ? ';border-left:4px solid #d97706' : ''}"><span><b>${esc(d.num)}</b>${d.tit ? `<span class="d">${esc(d.tit)}</span>` : ''}
   <span class="d">Levantamento: <b>${esc(rotRev(d.revLev))}</b>${d.dataLev ? ' · ' + brData(d.dataLev) : ''}${d.itens.length ? ` · ${d.itens.length} ${d.itens.length === 1 ? 'item' : 'itens'}: ${esc([...d.usos].map(([u, n]) => `${u} (${n})`).join(', '))}` : ' · sem itens no app'}</span>
   ${d.pend ? `<span class="d" style="color:#b45309;font-weight:700">⚠ ${esc(rotRev(d.revNova))} recebida${d.dataNova ? ' em ' + brData(d.dataNova) : ''} · conferir o levantamento</span>` : ''}</span>
   <span class="chip" style="${d.pend ? 'background:#fff1dc;border-color:#fff1dc;color:#9a4a00' : 'background:#e3f2e7;border-color:#e3f2e7;color:#1f7a3a'};font-weight:700;white-space:nowrap">${d.pend ? 'REVISÃO NOVA' : 'EM DIA'}</span></button>`).join('') || '<p class="note">Nenhum documento: os números aparecem aqui quando os itens têm projeto de referência.</p>'}</div>`;
  for (const b of V.querySelectorAll('[data-doc]')) b.onclick = () => docModal(b.dataset.doc);
  if ($('#dcNovo')) $('#dcNovo').onclick = () => docModal('');
}
function docModal(num) {
  const d = num ? docsRef().find(x => x.num === num) : null, ed = pode('editar');
  modal(`<h3>${d ? esc(d.num) : 'Novo documento'}</h3>${d && d.itens.length ? `<p class="sub">${d.itens.length} item(ns) usam este documento</p>` : ''}
  <form id="fDoc" class="fields" style="margin-top:10px">
   ${d ? '' : '<label class="fld" style="grid-column:1/-1"><span>Número completo (sem revisão)</span><input name="num" required placeholder="Ex.: 26-25-08-PRP-EA-3000-001"></label>'}
   <label class="fld" style="grid-column:1/-1"><span>Título (opcional)</span><input name="tit" value="${esc(d ? d.tit : '')}" placeholder="Ex.: Planta de iluminação externa"></label>
   <label class="fld"><span>Revisão usada no levantamento</span><input name="revLev" value="${esc(d ? d.revLev : '')}" placeholder="Ex.: 2"></label><label class="fld"><span>Data do levantamento</span><input type="date" name="dataLev" value="${esc(d ? d.dataLev : '')}"></label>
   <div class="fld" style="grid-column:1/-1;margin-top:6px"><span style="font-weight:700">Revisão nova recebida</span></div>
   <label class="fld"><span>Revisão</span><input name="revNova" value="${esc(d ? d.revNova : '')}" placeholder="Ex.: 3"></label><label class="fld"><span>Recebida em</span><input type="date" name="dataNova" value="${esc(d ? d.dataNova : '')}"></label>
   <label class="fld" style="grid-column:1/-1"><span>Observação</span><input name="obs" value="${esc(d ? d.obs : '')}" placeholder="Ex.: incluiu 2 postes no trecho norte"></label></form>
  ${d && d.pend && ed ? `<div class="pdc" style="background:#fff1dc;border-color:#d97706">Depois de conferir os itens com a ${esc(rotRev(d.revNova))} (ou importar a atualização feita pelo Claude), toque em <b>Levantamento conferido</b>.</div>` : ''}
  ${d && d.itens.length ? `<details style="margin-top:10px"><summary style="cursor:pointer;font-weight:700">Itens que usam este documento</summary><div class="note" style="margin-top:6px;line-height:1.6">${[...d.usos.keys()].map(u => `<b>${esc(u)}:</b> ${d.itens.filter(r => rotUso(r) === u).map(r => esc(r.ref.tag)).join(', ')}`).join('<br>')}</div></details>` : ''}
  <div class="row" style="margin-top:12px"><button class="btn" type="button" data-x>Fechar</button>${ed && d && d.pend ? '<button class="btn" type="button" id="dcConf">Levantamento conferido</button>' : ''}${ed ? '<button class="btn pri" type="button" id="dcOk">Salvar</button>' : ''}</div>`);
  if (!ed) for (const i of $('#fDoc').querySelectorAll('input')) i.disabled = true;
  const pega = () => { const f = Object.fromEntries(new FormData($('#fDoc'))); const n = d ? d.num : semRev(String(f.num || '').trim().toUpperCase()); return { n, p: { tit: String(f.tit || '').trim(), revLev: String(f.revLev || '').trim(), dataLev: f.dataLev || '', revNova: String(f.revNova || '').trim(), dataNova: f.dataNova || '', obs: String(f.obs || '').trim() } }; };
  if ($('#dcOk')) $('#dcOk').onclick = () => { const { n, p } = pega(); if (!n) return toast('Informe o número do documento'); salvaDoc(n, p); fechaModal(); toast('Documento salvo'); vDocs(); };
  if ($('#dcConf')) $('#dcConf').onclick = () => { const { n, p } = pega(); salvaDoc(n, { ...p, revLev: p.revNova, dataLev: hoje(), revNova: '', dataNova: '' }); fechaModal(); toast('Levantamento atualizado para a ' + rotRev(p.revNova)); vDocs(); };
}

function vMais() {
  const L = [...(pode('editar') ? [['#msg', 'Lançar por mensagem', 'Cole o avanço mandado no WhatsApp e lance vários itens de uma vez']] : []), ['#aten', 'Pontos de atenção', 'Avisos ao gestor com tratativas e resolução; saem no RDO'], ['#pend', 'Pendências', 'Pendências automáticas e cadastradas, com exportação'], ['#prog', 'Programação × executado', 'Programação semanal da contratada, aderência e atividades fora da programação'], ['#docs', 'Documentos de referência', 'Plantas e listas usadas nos itens, revisão do levantamento e aviso de revisão nova'], ['#itens', 'Itens por atividade', 'Cabos, instrumentos, infraestrutura, equipamentos, aterramento, SPDA, iluminação, fibra óptica e CFTV'], ['#obras', 'Minhas obras', 'Situação de cada obra, trocar de obra ou criar uma nova'], ['#obra', 'Dados da obra', 'Cliente e contratada (aparecem no RDO)'], ...(pode('admin') ? [['#importar', 'Importar listas', 'Listas de cabos e de instrumentos da obra']] : []), ['#ajustes', 'Ajustes', 'Equipe, integrantes, logo e cópia de segurança']];
  V.innerHTML = `<div class="h"><div><h1>Mais</h1><p class="sub">${esc(OBRA)}</p></div></div><div class="list">${L.map(([h, t, d]) => `<a class="it" href="${h}" style="text-decoration:none;color:inherit"><span><b>${t}</b><span class="d">${d}</span></span><span class="seta">›</span></a>`).join('')}</div>`;
}

/* ================= PROGRAMAÇÃO SEMANAL DA CONTRATADA =================
   A programação vem por atividade e quantidade por dia (Prev). O realizado sai dos controles do app
   (ex.: metros de eletroduto, postes concretados, tubings testados) ou é lançado à mão. */
const colNum = l => [...l].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0);
const colLetra = n => { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
const DSEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const dSem = d => DSEM[new Date(d + 'T12:00:00').getDay()];
const pad2 = n => String(n).padStart(2, '0');
const segunda = d => { const x = new Date(d + 'T12:00:00'), k = (x.getDay() + 6) % 7; x.setDate(x.getDate() - k); return `${x.getFullYear()}-${pad2(x.getMonth() + 1)}-${pad2(x.getDate())}`; };
const ehEI = d => /eletric|instrument|automac|telecom|fibra|^e i$/.test(norm(d));
function paraData(c, ano) {
  const v = c && c.v;
  if (v instanceof Date && !isNaN(v)) { const x = new Date(v.getTime() + 12 * 3600e3); return `${x.getFullYear()}-${pad2(x.getMonth() + 1)}-${pad2(x.getDate())}`; }
  if (typeof v === 'number' && v > 30000 && v < 80000) { const x = new Date(Math.round((v - 25569) * 864e5)); return `${x.getUTCFullYear()}-${pad2(x.getUTCMonth() + 1)}-${pad2(x.getUTCDate())}`; }
  const t = String((c && c.s) || '');
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t); if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/.exec(t); if (m) return `${m[3] ? (m[3].length === 2 ? '20' + m[3] : m[3]) : ano}-${pad2(m[2])}-${pad2(m[1])}`;
  return '';
}
const fTxt = c => { if (!c) return ''; if (c.s) return c.s; const m = c.f ? [...c.f.matchAll(/"((?:[^"]|"")*)"/g)].map(x => x[1]).filter(Boolean) : []; return m.length ? m[m.length - 1] : ''; };
function lerProgramacao(abas) {
  for (const [aba, L] of Object.entries(abas)) {
    let h = -1; for (let i = 0; i < Math.min(40, L.length); i++) if ((L[i] || []).some(c => norm(c.s) === 'atividade')) { h = i; break; }
    if (h < 0) continue;
    const H = (L[h] || []).map(c => norm(c.s)), col = (...ns) => H.findIndex(x => ns.includes(x));
    const cA = col('atividade'), cEdt = col('edt'), cIt = col('item'), cD = col('disciplina'), cE = col('area', 'local', 'frente'), cF = H.findIndex(x => /^qtd prev/.test(x)), cU = col('un', 'unid', 'unidade');
    let pr = -1; for (let i = h + 1; i < h + 6 && i < L.length; i++) if ((L[i] || []).some(c => norm(fTxt(c)) === 'prev')) { pr = i; break; }
    if (pr < 0 || cA < 0) continue;
    const topo = L.slice(0, h).flat().map(c => c.s).join(' '), ano = (/(20\d{2})/.exec(topo) || [])[1] || String(new Date().getFullYear());
    const dias = []; (L[pr] || []).forEach((c, j) => { if (norm(fTxt(c)) === 'prev') dias.push({ j, d: paraData((L[h] || [])[j], ano) }); });
    if (dias.some(x => !x.d)) { const m = /(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\s*a\s*\d{1,2}\/\d{1,2}(?:\/(\d{4}))?/.exec(topo); if (m) { const x = new Date(`${m[3] || m[4] || ano}-${pad2(m[2])}-${pad2(m[1])}T12:00:00`); dias.forEach((y, k) => { const z = new Date(x); z.setDate(z.getDate() + k); y.d = `${z.getFullYear()}-${pad2(z.getMonth() + 1)}-${pad2(z.getDate())}`; }); } }
    if (!dias.length || dias.some(x => !x.d)) throw new Error('Não consegui ler as datas dos dias da programação.');
    const itens = [], pais = {}; let secao = 'Cronograma', nIt = 0;
    for (let i = pr + 1; i < L.length; i++) {
      const l = L[i] || [], g = j => (j >= 0 ? ((l[j] || {}).s || '') : '').trim(), na = norm(g(0));
      if (/nao detalhad/.test(na)) { secao = 'Não detalhada no cronograma'; nIt = 0; continue; }
      if (/fora da programa/.test(na)) { secao = 'Fora da programação'; nIt = 0; continue; }
      const at = g(cA); if (!at) continue;
      const it = g(cIt) || (cIt >= 0 && (l[cIt] || {}).f ? String(++nIt) : ''), edt = g(cEdt);
      if (!it && edt) { pais[edt.split('.').length] = at.replace(/\s*\(\d+ atividades?\)\s*$/i, ''); continue; }
      if (!it && secao === 'Cronograma') continue;
      const prev = {}, real = {}; let tot = 0;
      for (const x of dias) { const q = num((l[x.j] || {}).s), r = num((l[x.j + 1] || {}).s); if (typeof q === 'number' && q > 0) { prev[x.d] = q; tot += q; } if (typeof r === 'number' && r > 0) real[x.d] = r; }
      const pai = edt ? (pais[edt.split('.').length - 1] || '') : '';
      itens.push({ edt, item: it, atividade: at, disc: g(cD), area: g(cE), un: g(cU), qtdPrev: num(g(cF)), prev, tot, real, pai, secao, linha: i + 1 });
    }
    /* Onde fica cada coisa na planilha da contratada, para devolver o realizado nela */
    let foraIni = 0; for (let i = pr + 1; i < L.length; i++) if (/fora da programa/.test(norm(((L[i] || [])[0] || {}).s))) { foraIni = i + 3; break; }
    const ls = itens.map(x => x.linha).sort((a, b) => a - b), difs = ls.slice(1).map((x, k) => x - ls[k]).filter(x => x > 0);
    const passo = difs.length ? Math.min(...difs) : 1;
    const mapa = { realCol: Object.fromEntries(dias.map(x => [x.d, colLetra(x.j + 2)])), cA: colLetra(cA + 1), cD: cD >= 0 ? colLetra(cD + 1) : '', cE: cE >= 0 ? colLetra(cE + 1) : '', cU: cU >= 0 ? colLetra(cU + 1) : '', foraIni, passo };
    return { aba, dias: dias.map(x => x.d), itens, mapa };
  }
  throw new Error('Não encontrei a tabela da programação (coluna "Atividade" e colunas Prev/Real por dia). Se a planilha foi alterada, abra no Excel, salve e importe de novo.');
}
/* ---------- De onde vem o realizado ---------- */
function fontesDisp() {
  const F = [['manual', 'Lançar o realizado à mão'], ['cabos_m', 'Cabos: metros lançados'], ['cabos_m:Fibra óptica', 'Fibra óptica: metros lançados']];
  for (const t of MODS.infra.filtro.o) F.push(['infra_m:' + t, 'Infraestrutura: metros de ' + t.toLowerCase()]);
  F.push(['mont:instr', 'Instrumentos: montagem = instalação no local (nº de itens com avanço no dia)']);
  F.push(['equip_u', 'Equipamentos: unidades montadas (produção)']);
  for (const t of TIPOS_EQ) F.push(['equip_u:' + t, 'Equipamentos: unidades montadas de ' + t.toLowerCase()]);
  for (const m of Object.keys(MODS)) for (const e of MODS[m].etapas) F.push([`etapa:${m}:${e.k}`, `${MODS[m].curto}: ${e.l} (nº de itens)`]);
  for (const k of ['vala', 'forma', 'concr', 'reat']) { const e = MODS.infra.etapas.find(x => x.k === k); if (e) for (const [px, l] of [['BD-EA', 'elétrica e iluminação'], ['BD-IG', 'instrumentação']]) F.push([`etapa:infra:${k}:~${px}`, `Banco de dutos: ${e.l} · só ${bdNomePx(px)} (${l})`]); }
  F.push(['etapa:equip:base:Poste de iluminação', 'Postes: base / fundação liberada (nº)'], ['etapa:equip:mont:Poste de iluminação', 'Postes: montagem (nº)'], ['etapa:cabos:teste:Fibra óptica', 'Fibra óptica: cabos testados / OTDR (nº)']);
  return F;
}
const rotFonte = f => { if (String(f).startsWith('tag:')) { const r = S.recs.get(f.slice(4)); return vivo(r) ? `Item do app ${r.ref.tag} (montagem completa${r.mod === 'instr' ? ', exceto teste de malha' : ''})` : 'Item do app (não encontrado)'; } const m = /^(.*):~(.+)$/.exec(f); if (m) { const b = (fontesDisp().find(x => x[0] === m[1]) || [m[1], m[1]])[1]; return `${b} · só ${bdNomePx(m[2])}${m[2] === 'BD-EA' ? ' (elétrica e iluminação)' : m[2] === 'BD-IG' ? ' (instrumentação)' : ''}`; } return (fontesDisp().find(x => x[0] === f) || [f, f])[1]; };
function sugerirFonte(a, pai = '') {
  const ft = fonteTag(a); if (ft) return ft;
  const t = norm(a), tpai = norm(pai);
  if (/otdr|certificac/.test(t)) return 'etapa:cabos:teste:Fibra óptica';
  if (/fibra/.test(t) && /lanc/.test(t)) return 'cabos_m:Fibra óptica';
  if (/lancamento (de |dos )?cabo/.test(t)) return 'cabos_m';
  if (/eletroduto/.test(t) && !/forma|concret/.test(t)) return 'infra_m:Eletroduto';
  if (/eletrocalha/.test(t)) return 'infra_m:Eletrocalha';
  if (/\bleito/.test(t)) return 'infra_m:Leito';
  if (/perfilado/.test(t)) return 'infra_m:Perfilado';
  const tp = /spda|aterramento/.test(t + ' ' + tpai) ? 'Poste de SPDA' : /concession/.test(t) ? 'Poste da concessionária' : 'Poste de iluminação';
  if (/poste/.test(t) && /concret/.test(t)) return 'etapa:equip:base:' + tp;
  if (/poste/.test(t) && /montagem|instalac|icamento|levantamento/.test(t)) return 'equip_u:' + tp;
  if (/caixa/.test(t) && /passagem|inspec/.test(t)) { if (/reaterr/.test(t)) return 'etapa:infra:creat'; if (/tampa/.test(t)) return 'etapa:infra:ctampa'; if (/instalac|montagem|assentamento/.test(t)) return 'etapa:infra:cinst'; }
  const dBD = '';
  if (/abertura/.test(t) && /vala/.test(t)) return 'etapa:infra:vala' + dBD;
  if (/forma/.test(t) && /duto|banco|envelop|vala/.test(t)) return 'etapa:infra:forma' + dBD;
  if (/envelopamento/.test(t) || (/concret/.test(t) && /duto|banco|envelop/.test(t))) return 'etapa:infra:concr' + dBD;
  if (/reaterr/.test(t) && /vala|envelop|duto|banco/.test(t)) return 'etapa:infra:reat' + dBD;
  if (/teste/.test(t) && /tub/.test(t)) return 'etapa:instr:ttub';
  if (/montagem/.test(t) && /tub/.test(t)) return 'etapa:instr:proc';
  if (/calibrac/.test(t)) return 'etapa:instr:calib';
  if (/montagem (de |dos )?instrumento|instalacao (de |dos )?instrumento/.test(t)) return 'mont:instr';
  if (/malha/.test(t)) return 'etapa:instr:tmalha';
  if (/plaqueta/.test(t)) return 'etapa:instr:plaq';
  if (/amarrac/.test(t)) return 'etapa:cabos:amar';
  if (/terminac/.test(t)) return 'etapa:cabos:term1';
  if (/megger|isolac|teste (de |dos )?cabo/.test(t)) return 'etapa:cabos:teste';
  return 'manual';
}
/* Filtro da fonte: tipo, disciplina ou, com "~", o início da TAG (ex.: ~BD-EA = bancos de elétrica) */
const casaC = (r, c) => !c || r.ref.tipo === c || r.ref.disc === c || (c[0] === '~' && c.slice(1).split('|').some(px => { const T = String(r.ref.tag || '').toUpperCase(); return T.startsWith(bdPx(px)) || T.startsWith(px); }));
function realAuto(f, d, un) {
  if (!f || f === 'manual') return null;
  if (f.startsWith('tag:')) { const i = infoTag(f, d); return i ? i.real : 0; }
  const [tipo, a, b, c] = f.split(':');
  if (tipo === 'cabos_m') return doMod('cabos').filter(r => !a || r.ref.disc === a).reduce((s, r) => s + metrosItem(r, d).d, 0);
  if (tipo === 'infra_m') return doMod('infra').filter(r => !a || r.ref.tipo === a).reduce((s, r) => s + metrosItem(r, d).d, 0);
  if (tipo === 'equip_u') return doMod('equip').filter(r => !a || r.ref.tipo === a).reduce((s, r) => s + (metrosItem(r, d).ud || 0), 0);
  if (tipo === 'mont' && a === 'instr') return doMod('instr').filter(r => { const x = r.et.local || {}, s2 = estado(MODS.instr.etapas.find(e => e.k === 'local'), x); return (s2 === 'ok' && x.data === d) || (s2 === 'prog' && x.ini === d); }).length;
  if (tipo === 'etapa' && MODS[a]) { const et = MODS[a].etapas.find(e => e.k === b); if (!et) return 0; if (et.dia && /^m/i.test(un || '')) return doMod(a).filter(r => casaC(r, c)).reduce((s, r) => s + somaEt(r, b, d), 0); return doMod(a).filter(r => casaC(r, c) && estado(et, r.et[b]) === 'ok' && r.et[b].data === d).length; }
  return 0;
}
const ativs = () => doMod('prog').filter(r => r.ref.tipo === 'ativ');
/* Motivo de atividade programada não atendida (ou parcial), por dia */
const motDia = (r, d) => { const x = (r.et || {})['mot_' + d]; return x && x.st === 'mot' && x.tx ? x.tx : ''; };
const motP = (r, p) => { const ds = diasP(p), ks = ds ? ds.map(d => 'mot_' + d) : Object.keys(r.et || {}).filter(k => k.startsWith('mot_') && k.slice(4) <= fimP(p)); return [...new Set(ks.map(k => (r.et || {})[k]).filter(x => x && x.st === 'mot' && x.tx).map(x => x.tx))].join(' / '); };
const motivosUsados = () => [...new Set(ativs().flatMap(r => Object.entries(r.et || {}).filter(([k, x]) => k.startsWith('mot_') && x && x.st === 'mot' && x.tx).sort((a, b) => (b[1].at || 0) - (a[1].at || 0)).map(([, x]) => x.tx)))].slice(0, 5);
/* Banco de dutos: só separa por disciplina quando a semana tem mais de uma atividade da mesma etapa com disciplinas diferentes.
   Elétrica → BD-EA; instrumentação → BD-IG (+ BD-FO, se não houver atividade própria da fibra); fibra → BD-FO. */
function discAtiv(r) { const t = norm((r.ref.atividade || '') + ' ' + (r.ref.pai || '')), fo = /fibra|optic/.test(t), i = /instrument|sinais/.test(t), e = /eletric|forca|ilumin/.test(t); return fo && !e ? 'FO' : i && !e ? 'IG' : e && !i ? 'EA' : ''; }
function fonteEf(r) {
  const f = r.ref.fonte || ''; if (!/^etapa:infra:(vala|forma|concr|reat)$/.test(f)) return f;
  const my = discAtiv(r); if (!my) return f;
  const ds = new Set(doMod('prog').filter(o => o.id !== r.id && o.ref.tipo === 'ativ' && o.ref.seg === r.ref.seg && o.ref.fonte === f).map(discAtiv).filter(Boolean));
  if (![...ds].some(x => x !== my)) return f;
  return f + ':~' + (my === 'EA' ? 'BD-EA' : my === 'FO' ? 'BD-FO' : 'BD-IG' + (ds.has('FO') ? '' : '|BD-FO'));
}
function realDe(r, d) {
  const x = r.et['r_' + d];
  if (x && x.st === 'real') return { q: nn(x.qtd), src: 'manual' };
  const a = realAuto(fonteEf(r), d, r.ref.un);
  return a == null ? { q: 0, src: 'vazio' } : { q: Math.round(a * 100) / 100, src: 'app' };
}
/* ---------- Programação por período (e-mail da contratada ou lançada à mão) ---------- */
const listaDias = (a, b) => { const o = []; for (let d = a; d && b && d <= b && o.length < 62; d = addD(d, 1)) o.push(d); return o; };
const discGrupo = d => ehEI(d) ? 'E&I' : /mec/.test(norm(d)) ? 'Mecânica' : 'Civil';
const acompOn = r => r.ref.acomp != null ? !!r.ref.acomp : (ehEI(r.ref.disc) || !!S.cfg.acompOut);
function execDia(r, d) {
  const q = realDe(r, d).q, et = r.et || {}, xs = (et['x_' + d] || {}).st, dt = et['det_' + d], it = dt && dt.st === 'det' && Array.isArray(dt.it) ? dt.it : [], ob = et['obs_' + d], tx = ob && ob.st === 'obs' && ob.tx ? ob.tx : '';
  return { q, ex: q > 0 || xs === 'ok' || xs === 'and' || it.length > 0, and: xs === 'and' || (xs !== 'ok' && it.some(i => i.av === 'Em andamento')), it, tx };
}
function linhaPerDia(r, d) {
  const meta = nn(r.ref.meta), x = execDia(r, d); let acum = 0;
  for (const dd of listaDias(r.ref.ini, d)) if (dd <= hoje()) acum += execDia(r, dd).q;
  acum = Math.round(acum * 100) / 100;
  const st = d > hoje() ? 'prog' : meta ? (acum >= meta - 1e-9 ? 'ok' : x.q > 0 ? 'parc' : 'nao') : (x.ex ? (x.and ? 'parc' : 'ok') : 'nao');
  const qi = x.it.filter(i => i.q), ui = [...new Set(qi.map(i => i.un || ''))], soma = !meta && !x.q && qi.length && ui.length === 1 ? Math.round(qi.reduce((a, i) => a + nn(i.q), 0) * 100) / 100 : 0;
  return { r, prev: meta, real: x.q || soma, un: soma && !r.ref.un ? ui[0] : '', ex: x.ex, and: x.and, itens: x.it.map(i => ({ ...i, d })), obs: x.tx ? [{ d, tx: x.tx }] : [], acum, meta, per: true, prio: r.ref.prio || 'P', src: 'manual', st, det: '' };
}
function progDia(d) {
  return [...ativs().filter(r => !r.ref.per && r.ref.prev && r.ref.prev[d] > 0).map(r => {
    const prev = r.ref.prev[d], rl = realDe(r, d);
    let st = d > hoje() ? 'prog' : rl.q >= prev - 1e-9 ? 'ok' : rl.q > 0 ? 'parc' : 'nao', det = '';
    if (st === 'nao' && rl.src === 'app' && (r.ref.fonte || '').startsWith('tag:')) { const i = infoTag(r.ref.fonte, d); if (i && i.mexeu) { st = 'parc'; det = `${i.mt.n} de ${i.mt.tot} etapas`; } }
    return { r, prev, real: rl.q, src: rl.src, st, det };
  }), ...ativs().filter(r => !r.ref.per && (r.ref.mov || []).some(m => m.de === d)).map(r => { const m = r.ref.mov.find(m => m.de === d); return { r, prev: m.q, real: 0, src: 'app', st: 'rep', det: `reprogramada para ${brData(m.para).slice(0, 5)}` }; }), ...ativs().filter(r => r.ref.per && d >= r.ref.ini && d <= r.ref.fim).map(r => linhaPerDia(r, d))].sort((a, b) => ehEI(b.r.ref.disc) - ehEI(a.r.ref.disc) || (a.r.ref.disc || '').localeCompare(b.r.ref.disc || '') || (a.r.ref.atividade || '').localeCompare(b.r.ref.atividade || ''));
}
function aderencia(lista) {
  const p = lista.filter(x => x.st !== 'prog' && x.st !== 'rep' && !(x.per && x.prio === 'O')), o = { n: p.length, ok: 0, parc: 0, nao: 0, sp: 0, sr: 0 };
  for (const x of p) { o[x.st]++; if (!x.per) { o.sp += x.prev; o.sr += Math.min(x.real, x.prev); } else if (x.meta) { o.sp += x.meta; o.sr += Math.min(x.acum, x.meta); } }
  o.pAtiv = pct(o.ok, o.n); o.pQtd = pct(o.sr, o.sp); return o;
}
/* Executado nos controles que não tem atividade programada correspondente no dia */
function foraAuto(d, lista) {
  const cob = lista.map(x => (x.r.ref.fonte || 'manual').split(':')), out = [];
  const coberto = k => cob.some(f => f[0] === k[0] && (k[0] === 'etapa' ? f[1] === k[1] && f[2] === k[2] : (!f[1] || !k[1] || f[1] === k[1])));
  const add = (k, l, q, un) => { if (q > 0 && !coberto(k)) out.push({ l, q: Math.round(q * 10) / 10, un }); };
  const cm = realAuto('cabos_m', d); add(['cabos_m'], 'Cabos: metros lançados', cm, 'm');
  for (const t of MODS.infra.filtro.o) add(['infra_m', t], 'Infraestrutura: ' + t.toLowerCase() + ' montado', realAuto('infra_m:' + t, d), 'm');
  add(['equip_u'], 'Equipamentos: unidades montadas', realAuto('equip_u', d), 'un');
  for (const m of Object.keys(MODS)) for (const e of MODS[m].etapas) add(['etapa', m, e.k], `${MODS[m].curto}: ${e.l}`, realAuto(`etapa:${m}:${e.k}`, d), MODS[m].ums);
  return out;
}
function progP(p) {
  if (!ehPer(p)) return progDia(p);
  const ds = diasP(p) || [...new Set(ativs().flatMap(r => r.ref.per ? listaDias(r.ref.ini, r.ref.fim) : Object.keys(r.ref.prev || {})))].filter(d => d <= fimP(p)).sort();
  const A = new Map();
  const REP = new Map();
  for (const d of ds) for (const x of progDia(d)) { if (x.st === 'rep') { const o = REP.get(x.r.id); REP.set(x.r.id, o ? { ...o, prev: o.prev + x.prev } : x); continue; } if (x.st === 'prog') continue; const o = A.get(x.r.id) || { r: x.r, prev: 0, real: 0, src: x.src, per: x.per, prio: x.prio, meta: x.meta, ex: false, and: false, itens: [], obs: [] }; if (x.per) { o.prev = x.meta; o.acum = x.acum; o.ex = o.ex || x.ex; if (x.ex) o.and = !!x.and; o.itens.push(...(x.itens || [])); o.obs.push(...(x.obs || [])); } else o.prev += x.prev; o.real += x.real; A.set(x.r.id, o); }
  for (const [id, x] of REP) if (!A.has(id)) A.set(id, { r: x.r, prev: x.prev, real: 0, src: 'app', per: false, st: 'rep', det: x.det });
  return [...A.values()].map(o => o.st === 'rep' ? o : ({ ...o, st: o.per ? (o.meta ? (o.acum >= o.meta - 1e-9 ? 'ok' : o.real > 0 ? 'parc' : 'nao') : o.ex ? (o.and ? 'parc' : 'ok') : 'nao') : o.real >= o.prev - 1e-9 ? 'ok' : o.real > 0 ? 'parc' : 'nao' }));
}
function diasComAvanco(ate) {
  const D = new Set();
  for (const m of Object.keys(MODS)) for (const r of doMod(m)) for (const x of Object.values(r.et || {})) if (x && x.data && (x.st === 'ok' || x.st === 'med') && x.data <= ate) D.add(x.data);
  return [...D].sort();
}
function foraAutoP(p) {
  if (!ehPer(p)) return foraAuto(p, progDia(p));
  const A = new Map();
  for (const d of diasP(p) || diasComAvanco(fimP(p))) for (const x of foraAuto(d, progDia(d))) { const o = A.get(x.l) || { ...x, q: 0 }; o.q = Math.round((o.q + x.q) * 10) / 10; A.set(x.l, o); }
  return [...A.values()];
}
const npOutTxt = G => (G.NP || []).map(x => `- ${x.l}${x.obs ? ' (' + x.obs + ')' : ''}${x.qt !== '—' ? ': ' + x.qt : ''} - ${x.av.toLowerCase()}`);
const detLinhas = x => { const I = x.itens || [], O = x.obs || [], ds = new Set([...I, ...O].map(i => i.d).filter(Boolean)), pf = d => ds.size > 1 && d ? brData(d).slice(0, 5) + ': ' : '', R = [];
  for (const i of I) { R.push({ k: 'i', t: pf(i.d) + i.l + (i.q ? ` · ${fm(nn(i.q))} ${i.un || ''}`.trimEnd() : '') + ' — ' + String(i.av || 'Concluído').toLowerCase() }); if (i.obs) R.push({ k: 'o', t: i.obs }); }
  for (const o of O) R.push({ k: 'a', t: pf(o.d) + o.tx }); return R; };
const detH = x => detLinhas(x).map(l => l.k === 'i' ? `<br><span style="font-size:12px;color:#2b2b28">&#8226; ${esc(l.t)}</span>` : `<br><span style="font-size:12px;color:#57574f${l.k === 'o' ? ';margin-left:14px;display:inline-block' : ''}">↳ ${esc(l.t)}</span>`).join('');
const detSegs = l => l.k === 'i' ? [{ ic: 'dot', c: [20, 20, 20] }, { t: ' ' + l.t, c: [40, 40, 40], fs: 8 }] : rt((l.k === 'o' ? '    ↳ ' : '↳ ') + l.t, { c: C_MU, fs: 8 });
const detTxt = l => l.k === 'i' ? '     • ' + l.t : l.k === 'o' ? '         ↳ ' + l.t : '     ↳ ' + l.t;
const detPdfT = l => l.k === 'i' ? '\n> ' + l.t : l.k === 'o' ? '\n    -> ' + l.t : '\n-> ' + l.t;
const rotPrio = x => x.prio === 'O' ? 'se houver oportunidade' : (x.prio === 'F' || x.prio === 'M') ? '' : 'atividade principal';
const rotPrioT = x => x.prio === 'O' ? ' [oportunidade]' : (x.prio === 'F' || x.prio === 'M') ? '' : ' [principal]';
const foraManualP = p => doMod('prog').filter(r => r.ref.tipo === 'fora' && noDia(r.ref.data, p));
const foraManual = d => doMod('prog').filter(r => r.ref.tipo === 'fora' && r.ref.data === d);
const semanas = () => [...new Set(doMod('prog').filter(r => r.ref.tipo === 'semana').map(r => r.ref.seg))].sort().reverse();
const diasDaSemana = seg => [...new Set(doMod('prog').filter(r => r.ref.tipo === 'semana' && r.ref.seg === seg).flatMap(r => r.ref.dias || []))].sort();
const COR_A = { ok: '#1f7a3a', parc: '#c98a00', nao: '#c0261b', prog: '#8a8a84', rep: '#5b6b8a' }, TXT_A = { ok: 'Atendida', parc: 'Parcial', nao: 'Não atendida', prog: 'Programada', rep: 'Reprogramada' };


/* ---------- Nova programação: Excel, texto do e-mail ou lançamento manual ---------- */
const UNS = { metro: 'm', metros: 'm', m: 'm', m2: 'm²', 'm²': 'm²', m3: 'm³', 'm³': 'm³', un: 'un', unidade: 'un', unidades: 'un', peca: 'un', pecas: 'un' };
function discDoTexto(t) { const n = norm(t); return /instrument|eletric|cabo|eletroduto|eletrocalha|banco de dutos|spda|malha de aterramento|iluminac|luminar|fibra|painel|cftv/.test(n) ? 'E&I' : /tubulac|solda|mecanic|tanque|bomba|compressor/.test(n) ? 'Mecânica' : 'Civil'; }
const frase = t => { const w = String(t || '').trim().split(/(\s+)/).map((x, i) => /^[A-ZÀ-Ú0-9]{2,}$/.test(x.replace(/[^\wÀ-Ú]/g, '')) ? x : x.toLowerCase()).join(''); return w.charAt(0).toUpperCase() + w.slice(1); };
function lerProgEmail(txt) {
  const T = String(txt || '').replace(/\r/g, '').replace(/\u00a0/g, ' '), L = T.split('\n'), bul = /^\s*(?:[•●▪◦\-–*]|\d+[.)])\s+/;
  const at = [], ef = { grupos: [], equip: [], apoio: [] }; let modo = '', prio = 'P', cur = null, g = null;
  for (const raw of L) {
    const t = raw.trim(), n = norm(t); if (!t) { cur = null; continue; }
    if (!bul.test(t) && /^atividades? principa/.test(n)) { modo = 'at'; prio = 'P'; cur = null; continue; }
    if (!bul.test(t) && /oportunidade|caso surja|se houver/.test(n)) { modo = 'at'; prio = 'O'; cur = null; continue; }
    if (!bul.test(t) && /^efetivo/.test(n)) { modo = 'ef'; cur = null; continue; }
    if (!bul.test(t) && /^equipe/.test(n)) { const m = /(\d+)\s*colaborador/.exec(n); g = { nome: /etam/.test(n) ? 'Etam' : 'Equipe', n: m ? +m[1] : 0, itens: [] }; ef.grupos.push(g); modo = 'ef'; cur = null; continue; }
    if (!bul.test(t) && /^equipamento/.test(n)) { modo = 'eq'; continue; }
    if (!bul.test(t) && /^apoio/.test(n)) { modo = 'ap'; continue; }
    if (modo === 'ef' || modo === 'eq' || modo === 'ap') { if (bul.test(t)) { const it = t.replace(bul, '').replace(/[;.]\s*$/, '').trim(); (modo === 'eq' ? ef.equip : modo === 'ap' ? ef.apoio : g ? g.itens : ef.equip).push(it); } else modo = 'fim'; continue; }
    if (modo === '' && bul.test(t)) modo = 'at';
    if (modo !== 'at') continue;
    if (bul.test(t)) { cur = { tx: t.replace(bul, ''), prio }; at.push(cur); } else if (cur) cur.tx += ' ' + t; else modo = 'fim';
  }
  const A = at.map(o => {
    const tx = o.tx.replace(/\s+/g, ' ').replace(/[;.]\s*$/, '').trim(), k = tx.indexOf(':'), nome = (k > 0 ? tx.slice(0, k) : tx).trim(); let desc = k > 0 ? tx.slice(k + 1).trim() : '';
    const mm = /meta de ([\d.,]+)\s*(metros?|m2|m²|m3|m³|m|unidades?|un|pe[cç]as?)\b/i.exec(tx); desc = desc.replace(/,?\s*(com )?meta de.*$/i, '').replace(/^continuidade (das?|do) /i, m => m.charAt(0).toUpperCase() + m.slice(1));
    const disc = discDoTexto(tx), fonte = disc === 'E&I' ? sugerirFonte(nome + ' ' + desc) : 'manual';
    return { nome, desc: desc ? frase(desc) : '', prio: o.prio, disc, acomp: disc === 'E&I' || !!S.cfg.acompOut, meta: mm ? num(mm[1]) : '', un: mm ? (UNS[norm(mm[2]).replace(/ /g, '')] || 'm') : /^etapa:infra|infra_m|cabos_m/.test(fonte) ? 'm' : '', fonte, aviso: disc !== 'E&I' && /aterramento/.test(norm(tx)) ? 'aterro' : '' };
  });
  const elet = ef.grupos.flatMap(x => x.itens).filter(x => /eletricist/i.test(x)).map(x => (/^\d+/.exec(x) || ['1'])[0]).reduce((a, b) => a + +b, 0);
  const resumo = [ef.grupos.map(x => `${x.nome} ${x.n}`).join(' + '), elet ? `${elet} eletricista${elet > 1 ? 's' : ''}` : '', ...ef.equip.map(x => x.replace(/^0+(\d)/, '$1').toLowerCase())].filter(Boolean).join(' · ');
  const linhas = [...ef.grupos.map(x => `${x.nome}: ${x.n} colaboradores${x.itens.length ? ' (' + x.itens.map(i => i.toLowerCase()).join(', ') + ')' : ''}`), ef.equip.length ? 'Equipamentos: ' + ef.equip.map(i => i.toLowerCase()).join(', ') : '', ef.apoio.length ? 'Apoio: ' + ef.apoio.map(i => i.toLowerCase()).join(', ') : ''].filter(Boolean);
  let ini = '', fim = ''; const pm = /(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\s*(?:a|até|ate)\s*(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/i.exec(T);
  if (pm) { const y0 = +hoje().slice(0, 4), mk = (d, m, y) => { let a = y ? (+y < 100 ? 2000 + +y : +y) : y0; let x = `${a}-${pad2(+m)}-${pad2(+d)}`; if (!y && x < addD(hoje(), -120)) x = `${a + 1}-${pad2(+m)}-${pad2(+d)}`; return x; }; ini = mk(pm[1], pm[2], pm[3]); fim = mk(pm[4], pm[5], pm[6]); if (fim < ini) fim = mk(pm[4], pm[5], String(+ini.slice(0, 4) + 1)); }
  return { A, efetivo: resumo ? { resumo, linhas } : null, ini, fim };
}
function novaProg() {
  modal(`<h3>Nova programação</h3><p class="sub">Como a contratada enviou?</p>
  <div class="list" style="margin-top:10px">
   <button class="it" type="button" id="npX"><span><b>📊 Importar planilha Excel</b><span class="d">Formato de sempre (colunas fixas)</span></span></button>
   <button class="it" type="button" id="npE"><span><b>✉️ Colar texto do e-mail</b><span class="d">O app separa as atividades e você confere</span></span></button>
   <button class="it" type="button" id="npM"><span><b>✏️ Lançar manualmente</b><span class="d">Uma atividade por vez</span></span></button></div>
  <div class="row" style="margin-top:12px"><button class="btn" type="button" data-x>Cancelar</button></div>`);
  $('#npX').onclick = () => { fechaModal(); $('#pgArq').click(); };
  $('#npE').onclick = () => progEmailModal();
  $('#npM').onclick = () => progManualModal();
}
const chipSel = (nome, ops, v) => `<span class="segs" data-grp="${nome}">${ops.map(([k, l]) => `<button type="button" class="chip${k === v ? ' on' : ''}" data-v="${esc(k)}">${esc(l)}</button>`).join('')}</span>`;
function progEmailModal(st = {}) {
  modal(`<h3>Colar texto do e-mail</h3><p class="sub">Nova programação</p>
  <form id="fPE" class="fields" style="margin-top:10px">
   <label class="fld"><span>Período · de</span><input type="date" name="ini" value="${esc(st.ini || '')}"></label><label class="fld"><span>até</span><input type="date" name="fim" value="${esc(st.fim || '')}"></label>
   <label class="fld" style="grid-column:1/-1"><span>Origem</span><input name="origem" value="${esc(st.origem || '')}" placeholder="Ex.: E-mail Etam 17/12"></label>
   <label class="fld" style="grid-column:1/-1"><span>Texto colado</span><textarea name="tx" rows="9" class="inp" placeholder="Cole aqui o corpo do e-mail com a programação">${esc(st.tx || '')}</textarea></label></form>
  <p class="note">O app lê as linhas que começam com "•" depois de "Atividade principal" e "caso surja oportunidade", a meta (ex.: "meta de 400 metros") e o efetivo. Se o período estiver no texto, as datas são preenchidas sozinhas.</p>
  <div class="row"><button class="btn" type="button" data-x>Cancelar</button><button class="btn pri" type="button" id="peLer">Identificar atividades</button></div>`);
  const tx = $('#fPE [name=tx]'); tx.oninput = () => { const R = lerProgEmail(tx.value); if (R.ini && !$('#fPE [name=ini]').value) { $('#fPE [name=ini]').value = R.ini; $('#fPE [name=fim]').value = R.fim; } };
  $('#peLer').onclick = () => {
    const fd = Object.fromEntries(new FormData($('#fPE'))), R = lerProgEmail(fd.tx);
    fd.ini = fd.ini || R.ini; fd.fim = fd.fim || R.fim || fd.ini;
    if (!R.A.length) return toast('Não encontrei atividades. Confira se as linhas começam com "•".', 5000);
    if (!fd.ini) return toast('Informe o período da programação', 4000);
    progConferir({ ...fd, origem: String(fd.origem || '').trim() || 'E-mail da contratada', A: R.A, efetivo: R.efetivo, via: 'email' });
  };
}
function cardConf(a, i) {
  const F = fontesDisp();
  return `<section class="card cf${a.acomp ? ' on' : ''}" data-i="${i}" style="margin-top:10px;padding:14px">
  <div class="row" style="justify-content:space-between;flex-wrap:nowrap;align-items:flex-start"><div><b style="font-size:17px">${esc(a.nome)}</b>${a.desc ? `<div class="note">${esc(a.desc)}</div>` : ''}</div>
  <label class="sw" title="Acompanhar no RDO"><input type="checkbox" data-k="acomp"${a.acomp ? ' checked' : ''}><i></i></label></div>
  <div class="row" style="margin-top:8px;gap:6px;justify-content:flex-start">${chipSel('disc', [['E&I', 'E&I'], ['Civil', 'Civil'], ['Mecânica', 'Mecânica']], a.disc)}${chipSel('prio', [['P', 'Principal'], ['O', 'Se houver oportunidade']], a.prio)}</div>
  ${a.aviso === 'aterro' && a.disc !== 'E&I' ? `<div class="pdc" style="background:#fff8c5;border-color:#c98a00">⚠ "Aterramento" aqui foi entendido como <b>aterro (reaterro)</b>, não malha de aterramento. <button type="button" class="lnk" data-malha="${i}">É malha de aterramento</button></div>` : ''}
  <div class="fields" style="margin-top:8px"><label class="fld"><span>Meta no período (opcional)</span><input data-k="meta" inputmode="decimal" value="${esc(a.meta === '' ? '' : fm(a.meta))}" placeholder="Ex.: 400"></label><label class="fld"><span>Unidade</span><input data-k="un" value="${esc(a.un)}" placeholder="m, un…"></label>
  ${a.disc === 'E&I' ? `<label class="fld" style="grid-column:1/-1"><span>Realizado vem de</span><select data-k="fonte">${F.map(([k, l]) => `<option value="${esc(k)}"${k === (a.fonte || 'manual') ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>` : ''}</div></section>`;
}
function progConferir(C) {
  const dias = listaDias(C.ini, C.fim);
  const tela = () => {
    modal(`<h3>Conferir atividades</h3><p class="sub">${brData(C.ini).slice(0, 5)} a ${brData(C.fim).slice(0, 5)} · ${C.A.length} encontrada(s) · ${esc(C.origem)}</p>
    ${C.A.map(cardConf).join('')}
    <p class="note" style="text-align:center;margin-top:8px">Chave ligada = acompanhar no meu RDO</p>
    <div class="row"><button class="btn" type="button" id="cfVolta">Voltar</button><button class="btn pri" type="button" id="cfOk">Salvar programação (${dias.length} dia${dias.length > 1 ? 's' : ''})</button></div>`);
    for (const c of $('#mbox').querySelectorAll('.cf')) {
      const a = C.A[+c.dataset.i];
      for (const g of c.querySelectorAll('.segs')) for (const b of g.querySelectorAll('[data-v]')) b.onclick = () => { a[g.dataset.grp] = b.dataset.v; if (g.dataset.grp === 'disc') { if (a.disc === 'E&I') { a.fonte = sugerirFonte(a.nome + ' ' + a.desc); a.acomp = true; } else a.fonte = 'manual'; } tela(); };
      for (const i of c.querySelectorAll('[data-k]')) i.onchange = () => { const k = i.dataset.k; a[k] = i.type === 'checkbox' ? i.checked : k === 'meta' ? (String(i.value).trim() ? num(i.value) : '') : i.value; if (k === 'acomp') c.classList.toggle('on', i.checked); };
    }
    for (const b of $('#mbox').querySelectorAll('[data-malha]')) b.onclick = () => { const a = C.A[+b.dataset.malha]; a.disc = 'E&I'; a.aviso = ''; a.acomp = true; a.fonte = 'manual'; tela(); };
    $('#cfVolta').onclick = () => progEmailModal(C);
    $('#cfOk').onclick = () => { salvarProgPer(C); fechaModal(); toast(`Programação salva · ${C.A.length} atividade(s)`); S.progSeg = segunda(C.ini); S.progDia = ''; vProg(); };
  };
  tela();
}
function salvarProgPer(C) {
  const now = Date.now(), dias = listaDias(C.ini, C.fim), seg = segunda(C.ini), wid = `prog:per:${C.ini}:${C.fim}:${compacto(C.origem).slice(0, 24)}`, W = S.recs.get(wid);
  tocar({ id: wid, mod: 'prog', ref: { ...((W && W.ref) || {}), tipo: 'semana', via: C.via || 'email', seg, ini: C.ini, fim: C.fim, dias, nome: C.origem, origem: C.origem, efetivo: C.efetivo || (W && W.ref.efetivo) || null, importado: hoje(), por: S.cfg.user }, refAt: now, et: (W && W.et) || {} });
  const novos = new Set(C.A.map(a => `prog:per:${C.ini}:${compacto(a.nome).slice(0, 40)}`));
  if (W && C.via === 'email') for (const r of ativs().filter(r => r.ref.semana === wid && !novos.has(r.id))) { r.ref = { ...r.ref, _del: 1 }; r.refAt = now; tocar(r); }
  for (const a of C.A) {
    const id = `prog:per:${C.ini}:${compacto(a.nome).slice(0, 40)}`, old = S.recs.get(id);
    tocar({ id, mod: 'prog', ref: { tipo: 'ativ', per: true, seg, ini: C.ini, fim: C.fim, atividade: a.nome, desc: a.desc || '', disc: a.disc, prio: a.prio, acomp: !!a.acomp, meta: a.meta === '' ? '' : nn(a.meta), un: a.un || '', fonte: a.fonte || 'manual', fonteMan: a.disc === 'E&I' ? 1 : 0, origem: C.origem, secao: a.prio === 'O' ? 'Se houver oportunidade' : 'Atividade principal', semana: wid }, refAt: now, et: (old && old.et) || {} });
  }
}
function progManualModal(v = {}) {
  const sw = doMod('prog').find(w => w.ref.tipo === 'semana' && w.ref.seg === S.progSeg && (w.ref.via === 'email' || w.ref.via === 'manual')), F = fontesDisp();
  const a = { nome: '', desc: '', disc: 'E&I', prio: 'M', meta: '', un: 'm', fonte: 'manual', ...v };
  modal(`<h3>Lançar manualmente</h3><p class="sub">Uma atividade por vez</p>
  <form id="fPM" class="fields" style="margin-top:10px">
   <label class="fld"><span>Período · de</span><input type="date" name="ini" value="${esc(v.ini || (sw && sw.ref.ini) || hoje())}"></label><label class="fld"><span>até</span><input type="date" name="fim" value="${esc(v.fim || (sw && sw.ref.fim) || hoje())}"></label>
   <label class="fld" style="grid-column:1/-1"><span>Atividade</span><input name="nome" required value="${esc(a.nome)}" placeholder="Ex.: Envelope de Instrumentação"></label>
   <label class="fld" style="grid-column:1/-1"><span>Descrição</span><input name="desc" value="${esc(a.desc)}" placeholder="Ex.: Concretagem, compactação e aterro"></label>
   <div class="fld" style="grid-column:1/-1"><span>Disciplina</span>${chipSel('disc', [['E&I', 'E&I'], ['Civil', 'Civil'], ['Mecânica', 'Mecânica']], a.disc)}</div>
   ${v.prio === 'P' || v.prio === 'O' ? `<div class="fld" style="grid-column:1/-1"><span>Prioridade</span>${chipSel('prio', [['P', 'Principal'], ['O', 'Se houver oportunidade']], a.prio)}</div>` : ''}
   <label class="fld" style="grid-column:1/-1" id="pmF"><span>Vincular a itens do app (realizado vem de)</span><select name="fonte">${F.map(([k, l]) => `<option value="${esc(k)}"${k === a.fonte ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
   <label class="fld"><span>Meta no período (opcional)</span><input name="meta" inputmode="decimal" value="${esc(a.meta === '' ? '' : fm(a.meta))}" placeholder="Ex.: 50"></label><label class="fld"><span>Unidade</span><input name="un" value="${esc(a.un)}"></label>
   <label class="fld" style="grid-column:1/-1"><span>Origem</span><input name="origem" value="${esc(v.origem || (sw && sw.ref.origem) || '')}" placeholder="Ex.: E-mail Etam 17/12"></label></form>
  <div class="row"><button class="btn" type="button" data-x>Cancelar</button><button class="btn" type="button" id="pmMais">Adicionar e lançar outra</button><button class="btn pri" type="button" id="pmOk">Adicionar à programação</button></div>`);
  const sel = { disc: a.disc, prio: a.prio };
  const ajF = () => { $('#pmF').style.display = sel.disc === 'E&I' ? '' : 'none'; };
  for (const g of $('#mbox').querySelectorAll('.segs')) for (const b of g.querySelectorAll('[data-v]')) b.onclick = () => { sel[g.dataset.grp] = b.dataset.v; for (const x of g.querySelectorAll('[data-v]')) x.classList.toggle('on', x === b); ajF(); };
  ajF();
  const salva = mais => { const fd = Object.fromEntries(new FormData($('#fPM'))); if (!String(fd.nome || '').trim()) return toast('Informe a atividade'); if (!fd.ini) return toast('Informe o período');
    const C = { ini: fd.ini, fim: fd.fim && fd.fim >= fd.ini ? fd.fim : fd.ini, origem: String(fd.origem || '').trim() || 'Lançada à mão', via: 'manual', A: [{ nome: fd.nome.trim(), desc: String(fd.desc || '').trim(), disc: sel.disc, prio: sel.prio, acomp: true, meta: String(fd.meta || '').trim() ? num(fd.meta) : '', un: fd.un || '', fonte: sel.disc === 'E&I' ? fd.fonte : 'manual' }] };
    const W = doMod('prog').find(w => w.ref.tipo === 'semana' && w.ref.ini === C.ini && w.ref.fim === C.fim && w.ref.origem === C.origem); if (W) C.via = W.ref.via;
    salvarProgPer(C); toast('Atividade adicionada'); S.progSeg = segunda(C.ini); S.progDia = '';
    if (mais) progManualModal({ ini: C.ini, fim: C.fim, origem: C.origem, disc: sel.disc, prio: sel.prio }); else { fechaModal(); vProg(); } };
  $('#pmOk').onclick = () => salva(false); $('#pmMais').onclick = () => salva(true);
}
/* Lista das programações recebidas e das semanas ainda pendentes */
/* O que o app identificou em cada programação da semana, por disciplina */
function resumoIdent(seg) {
  const as = ativs().filter(r => r.ref.seg === seg), G = ['E&I', 'Civil', 'Mecânica'].map(g => { const L = as.filter(r => discGrupo(r.ref.disc) === g); return { g, n: L.length, on: L.filter(acompOn).length }; }).filter(x => x.n);
  if (!G.length) return '';
  return `<div class="card" style="margin:0 0 12px;padding:12px 14px"><b>Identificadas nesta semana</b><div class="row" style="margin-top:8px;gap:8px">${G.map(x => `<span class="chip" style="border-color:${x.on === x.n ? '#1f7a3a' : '#c98a00'};color:${x.on === x.n ? '#1f7a3a' : '#8a6d00'}"><b>${esc(x.g)}</b> ${x.n} · ${x.on === x.n ? 'todas no RDO' : x.on + ' no RDO'}</span>`).join('')}</div><p class="note" style="margin:8px 0 0">Toque em um dia para ver o que está programado. A disciplina vem do texto da programação; confira na lista e troque se estiver errada.</p></div>`;
}
function listaProgs() {
  const W = doMod('prog').filter(r => r.ref.tipo === 'semana').sort((a, b) => (b.ref.ini || b.ref.seg).localeCompare(a.ref.ini || a.ref.seg));
  const cob = new Set(W.flatMap(w => (w.ref.dias || []).map(segunda))), pend = [0, 1, 2].map(k => addD(segunda(hoje()), 7 * k)).filter(s => !cob.has(s));
  const bd = { excel: ['EXCEL', '#1f7a3a', '#e3f2e7'], email: ['E-MAIL', '#5b3fb8', '#efeafd'], manual: ['MANUAL', '#2557d6', '#e6eefd'] };
  const it = (t, d, b, x = '') => `<div class="it" ${x}><span><b>${t}</b><span class="d">${d}</span></span><span class="chip" style="border-color:${b[2]};background:${b[2]};color:${b[1]};font-weight:700">${b[0]}</span></div>`;
  return `<details class="card" style="margin:0 0 12px;padding:12px 14px"${W.length ? '' : ' open'}><summary style="font-weight:700;cursor:pointer">Programações recebidas${pend.length ? ` · <span style="color:#8a6d00">${pend.length} pendente(s)</span>` : ''}</summary><div class="list" style="margin-top:8px">
   ${pend.map(sg => { const n = S.recs.get('prog:pend:' + sg); return it(`${brData(sg).slice(0, 5)} a ${brData(addD(sg, 6)).slice(0, 5)}`, esc(n && n.ref.obs ? n.ref.obs : 'Aguardando envio da contratada') + (pode('editar') ? ' · <button type="button" class="lnk" data-pnota="' + sg + '">anotar</button>' : ''), ['PENDENTE', '#8a6d00', '#fff3c4']); }).join('')}
   ${W.map(w => it(`${brData(w.ref.dias[0]).slice(0, 5)} a ${brData(w.ref.dias[w.ref.dias.length - 1]).slice(0, 5)}`, esc(w.ref.via === 'email' || w.ref.via === 'manual' ? w.ref.origem : 'Programação semanal ' + rotSem(w.ref.seg)) + ` · ${ativsDaProg(w).length} atividade(s)` + (pode('editar') ? ` · <button type="button" class="lnk" data-delsem="${esc(w.id)}">excluir</button>` : ''), bd[w.ref.via || 'excel'] || bd.excel, `data-psem="${w.ref.seg}" style="cursor:pointer"`)).join('')}</div></details>`;
}
const ativsDaProg = w => ativs().filter(r => w.ref.via === 'email' || w.ref.via === 'manual' ? r.ref.semana === w.id : !r.ref.per && r.ref.ini === w.ref.ini);
function excluirProg(id) {
  const w = S.recs.get(id); if (!w) return; const L = ativsDaProg(w);
  confirmar(`Excluir a programação "${w.ref.via === 'email' || w.ref.via === 'manual' ? w.ref.origem : 'semana ' + rotSem(w.ref.seg)}" (${L.length} atividade(s))? O avanço lançado nos itens não é apagado.`, 'Excluir', () => { const now = Date.now(); for (const r of [w, ...L]) { r.ref = { ...r.ref, _del: 1 }; r.refAt = now; tocar(r); } toast('Programação excluída'); S.progSeg = ''; S.progDia = ''; vProg(); });
}
function notaPend(sg) {
  const n = S.recs.get('prog:pend:' + sg);
  modal(`<h3>Programação pendente</h3><p class="sub">${brData(sg).slice(0, 5)} a ${brData(addD(sg, 6)).slice(0, 5)}</p><label class="fld"><span>Anotação</span><input id="pnTx" class="inp" value="${esc(n ? n.ref.obs : '')}" placeholder="Ex.: prometido até 18/12"></label><div class="row" style="margin-top:10px"><button class="btn" type="button" data-x>Cancelar</button><button class="btn pri" type="button" id="pnOk">Salvar</button></div>`);
  $('#pnOk').onclick = () => { tocar({ id: 'prog:pend:' + sg, mod: 'prog', ref: { tipo: 'pend', seg: sg, obs: $('#pnTx').value.trim() }, refAt: Date.now(), et: {} }); fechaModal(); vProg(); };
}

function vProg() {
  const sems = semanas(), d0 = hoje();
  if (!S.progSeg || !sems.includes(S.progSeg)) S.progSeg = sems.includes(segunda(d0)) ? segunda(d0) : sems[0];
  const seg = S.progSeg, dias = seg ? diasDaSemana(seg) : [];
  if (seg && (!S.progDia || !dias.includes(S.progDia))) S.progDia = dias.includes(d0) ? d0 : dias.filter(x => x <= d0).pop() || dias[0];
  const d = S.progDia || d0, L = seg && d ? progDia(d) : [], A = aderencia(L), so = true, LV = L.filter(x => ehEI(x.r.ref.disc) && acompOn(x.r)), LO = L.filter(x => !ehEI(x.r.ref.disc) && acompOn(x.r)), LN = L.filter(x => !acompOn(x.r)), AV = aderencia(LV), LF = [...LV, ...LO];
  V.innerHTML = `<div class="h"><div><h1>Programação × executado</h1><p class="sub">${seg ? `Semana de ${brData(seg).slice(0, 5)} · ${doMod('prog').filter(r => r.ref.tipo === 'semana' && r.ref.seg === seg).map(r => esc(r.ref.nome)).join(' + ')}` : 'Cadastre a programação emitida pela contratada'}</p></div>
  ${pode('editar') ? '<button class="btn pri" type="button" id="pgNova">Nova programação</button><input type="file" id="pgArq" accept=".xlsx,.xls,.xlsm" hidden>' : ''}</div>
  ${listaProgs()}
  ${seg ? resumoIdent(seg) : ''}
  ${pode('editar') ? `<label class="chk" style="margin:0 0 12px"><input type="checkbox" id="pgAcOut"${S.cfg.acompOut ? ' checked' : ''}> Ao receber uma programação nova, já deixar civil e mecânica no RDO (quando eu cobrir a folga do fiscal)</label>` : ''}
  ${!seg ? `<div class="empty"><h3>Nenhuma programação cadastrada</h3><p>Toque em <b>Nova programação</b> para importar o Excel, colar o texto do e-mail da contratada ou lançar as atividades à mão. O app compara o programado com o executado e mostra a aderência no RDO.</p></div>
  <h3 style="margin:22px 0 6px">Executado sem programação</h3>
  <p class="note" style="margin:0 0 8px">Sem programação cadastrada, registre aqui o que foi feito (qualquer disciplina). Sai no RDO como atividade não programada.</p>
  <label class="fld" style="max-width:220px"><span>Data</span><input type="date" id="pgDataF" value="${d}" max="${d0}"></label>
  ${foraHTML(d, []).replace('<details ', '<details open ')}` : `
  <div class="row" style="margin-bottom:10px">${sems.length > 1 ? `<select class="inp" id="pgSem" style="width:auto">${sems.map(s => `<option value="${s}"${s === seg ? ' selected' : ''}>Semana de ${brData(s)}</option>`).join('')}</select>` : ''}
</div>
  <div class="dchips">${dias.map(x => { const ad = aderencia(progDia(x).filter(y => !so || ehEI(y.r.ref.disc))); return `<button type="button" class="dchip${x === d ? ' on' : ''}" data-dia="${x}"><b>${dSem(x)}</b> ${brData(x).slice(0, 5)}<span>${x > d0 ? 'programado' : ad.n ? Math.round(ad.pAtiv) + '%' : '—'}</span></button>`; }).join('')}</div>
  <section class="card" style="margin-top:12px"><div class="pgres">
   <div><div class="big" style="color:${AV.n ? (AV.pAtiv >= 80 ? COR_A.ok : AV.pAtiv >= 50 ? COR_A.parc : COR_A.nao) : 'var(--mut)'}">${AV.n ? Math.round(AV.pAtiv) + '%' : '—'}</div><div class="note">aderência do dia (atividades atendidas)</div></div>
   <div><div class="big" style="font-size:30px">${AV.n ? Math.round(AV.pQtd) + '%' : '—'}</div><div class="note">das quantidades programadas</div></div>
   <div class="leg">${['ok', 'parc', 'nao'].map(k => `<span><i style="background:${COR_A[k]}"></i><b>${AV[k]}</b> ${TXT_A[k].toLowerCase()}</span>`).join('')}</div></div></section>
  <h3 style="margin:18px 0 6px">Programado para ${esc(dSem(d))}, ${esc(brData(d))} · ${LV.length} atividade(s)</h3>
  ${pode('editar') && d <= d0 && LF.some(x => x.st === 'nao' || x.st === 'parc') ? `<button class="btn" type="button" data-mot="*" style="margin-bottom:8px">Informar motivo do dia (${LF.filter(x => x.st === 'nao' || x.st === 'parc').length} não atendida(s) ou parcial(is))</button>` : ''}
  ${LV.length ? `<div class="list">${LV.map(x => linhaProg(x, d)).join('')}</div>` : '<p class="note">Nada programado neste dia' + (so ? ' para elétrica e instrumentação' : '') + '.</p>'}
  ${['Civil', 'Mecânica'].map(g => { const LG = LO.filter(x => discGrupo(x.r.ref.disc) === g); return LG.length ? `<h3 style="margin:18px 0 6px">Atividades · ${g} (acompanhadas no RDO)</h3><div class="list">${LG.map(x => linhaProg(x, d)).join('')}</div>` : ''; }).join('')}
  ${LN.length ? `<details class="card" style="margin-top:14px;padding:12px 14px"><summary style="font-weight:700;cursor:pointer">Não acompanhadas no RDO · ${LN.length}</summary><p class="note" style="margin:6px 0">Ligue para acompanhar (ex.: quando cobrir a folga do fiscal de outra disciplina). ${pode('editar') ? '<button type="button" class="lnk" id="pgTodas">Acompanhar todas</button>' : ''}</p><div class="list">${LN.map(x => `<div class="it" style="cursor:default"><span><b>${esc(x.r.ref.atividade)}</b><span class="d">${esc([discGrupo(x.r.ref.disc), x.r.ref.per ? (x.r.ref.prio === 'O' ? 'se houver oportunidade' : 'principal') : x.r.ref.disc].filter(Boolean).join(' · '))}</span></span>${pode('editar') ? `<label class="sw"><input type="checkbox" data-acomp="${esc(x.r.id)}"><i></i></label>` : ''}</div>`).join('')}</div></details>` : ''}
  <h3 style="margin:22px 0 6px">Executado fora da programação</h3>
  ${foraHTML(d, L)}
  <details class="card" style="margin-top:18px"><summary style="font-weight:700;cursor:pointer;min-height:32px">Quadro da semana (programado / realizado)</summary>${quadroSemana(seg, so)}</details>
  <section class="card" style="margin-top:16px"><h2 style="font-size:20px">Planilha da contratada com o realizado</h2><p class="sub">Devolve a própria programação deles preenchida: colunas <b>Real</b> de cada dia das atividades de E&amp;I e a seção <b>Atividades executadas fora da programação</b>. Formatação e fórmulas ficam como estão.</p>
   <div class="row" style="margin-top:12px"><button class="btn pri" type="button" id="pgPre" data-s="1">Compartilhar planilha preenchida</button><button class="btn" type="button" id="pgPreB">Baixar</button></div></section>
  <div class="row" style="margin-top:14px"><button class="btn" type="button" id="pgX" data-s="1">Compartilhar resumo da semana (Excel do app)</button><button class="btn" type="button" id="pgXb">Baixar</button></div>`}`;
  { const pf = $('#pgDataF'); if (pf) pf.onchange = () => { S.progDia = pf.value || d0; vProg(); }; }
  { const pt = $('#pgTodas'); if (pt) pt.onclick = () => { for (const x of LN) { const r = S.recs.get(x.r.id); r.ref = { ...r.ref, acomp: true }; r.refAt = Date.now(); tocar(r); } toast('Acompanhando todas no RDO'); vProg(); }; }
  { const pa = $('#pgAcOut'); if (pa) pa.onchange = () => { S.cfg.acompOut = pa.checked; saveCfg(); toast(pa.checked ? 'Programações novas: civil e mecânica já entram no RDO' : 'Programações novas: civil e mecânica só entram se você ligar'); vProg(); }; }
  const arq = $('#pgArq'); if (arq) arq.onchange = e => importarProg(e.target.files[0]);
  if ($('#pgNova')) $('#pgNova').onclick = novaProg;
  for (const b of V.querySelectorAll('[data-psem]')) b.onclick = () => { S.progSeg = b.dataset.psem; S.progDia = ''; vProg(); };
  for (const b of V.querySelectorAll('[data-pnota]')) b.onclick = e => { e.stopPropagation(); notaPend(b.dataset.pnota); };
  for (const b of V.querySelectorAll('[data-delsem]')) b.onclick = e => { e.stopPropagation(); excluirProg(b.dataset.delsem); };
  for (const i of V.querySelectorAll('[data-acomp]')) i.onchange = () => { const r = S.recs.get(i.dataset.acomp); r.ref = { ...r.ref, acomp: i.checked }; r.refAt = Date.now(); tocar(r); toast(i.checked ? 'Acompanhando no RDO' : 'Fora do RDO'); vProg(); };
  for (const g of V.querySelectorAll('[data-sit]')) for (const b of g.querySelectorAll('[data-v]')) b.onclick = () => { const id = g.dataset.sit, r = S.recs.get(id), v = b.dataset.v, tem = ((r.et['det_' + d] || {}).it || []).length; if (v === 'nao' && tem) return toast('Apague os itens feitos para marcar como não executado', 4000); setEtapa(id, 'x_' + d, v === 'ok' ? { st: 'ok' } : v === 'and' ? { st: 'and' } : { st: 'del' }); vProg(); };
  for (const b of V.querySelectorAll('[data-ita]')) b.onclick = () => itemModal(b.dataset.ita, d, -1);
  for (const b of V.querySelectorAll('[data-ite]')) b.onclick = () => { const [id, n] = b.dataset.ite.split('|'); itemModal(id, d, +n); };
  for (const b of V.querySelectorAll('[data-itd]')) b.onclick = () => { const [id, n] = b.dataset.itd.split('|'); confirmar('Apagar este item?', 'Apagar', () => { const r = S.recs.get(id), arr = [...((r.et['det_' + d] || {}).it || [])]; arr.splice(+n, 1); setEtapa(id, 'det_' + d, { st: 'det', it: arr }); vProg(); }); };
  for (const i of V.querySelectorAll('[data-obs]')) i.onchange = () => { const v = String(i.value).replace(/\s+/g, ' ').trim(); setEtapa(i.dataset.obs, 'obs_' + d, v ? { st: 'obs', tx: v } : { st: 'del' }); vProg(); };
  for (const b of V.querySelectorAll('[data-delp]')) b.onclick = () => confirmar('Excluir esta atividade da programação?', 'Excluir', () => { const r = S.recs.get(b.dataset.delp); r.ref = { ...r.ref, _del: 1 }; r.refAt = Date.now(); tocar(r); vProg(); });
  if ($('#pgSem')) $('#pgSem').onchange = e => { S.progSeg = e.target.value; S.progDia = ''; vProg(); };
  for (const b of V.querySelectorAll('[data-dia]')) b.onclick = () => { S.progDia = b.dataset.dia; vProg(); };
  for (const i of V.querySelectorAll('[data-real]')) i.onchange = () => { const v = String(i.value).trim(); setEtapa(i.dataset.real, 'r_' + d, v === '' ? { st: 'del' } : { st: 'real', qtd: String(num(v)) }); vProg(); };
  for (const b of V.querySelectorAll('[data-fonte]')) b.onclick = () => trocarFonte(b.dataset.fonte);
  for (const b of V.querySelectorAll('[data-mot]')) b.onclick = () => motivoModal(b.dataset.mot, d, LF.filter(x => x.st === 'nao' || x.st === 'parc').map(x => x.r.id));
  for (const b of V.querySelectorAll('[data-delfora]')) b.onclick = () => confirmar('Apagar este registro?', 'Apagar', () => { const r = S.recs.get(b.dataset.delfora); r.ref = { ...r.ref, _del: 1 }; r.refAt = Date.now(); tocar(r); vProg(); });
  const ffa = $('#fFora'); if (ffa) ffa.elements.atividade.onchange = () => { const k = norm(ffa.elements.atividade.value), o = nomesAtiv().find(x => norm(x.n) === k); if (o) { if (o.disc && [...ffa.elements.disc.options].some(op => op.value === o.disc)) ffa.elements.disc.value = o.disc; if (o.un) ffa.elements.un.value = o.un; } };
  const ff = $('#fFora'); if (ff) { let sit = 'Concluída'; for (const bt of ff.querySelectorAll('#fForaSit [data-v]')) bt.onclick = () => { sit = bt.dataset.v; for (const x of ff.querySelectorAll('#fForaSit [data-v]')) x.classList.toggle('on', x === bt); };
    const grava = mais => { const fd = Object.fromEntries(new FormData(ff)); if (!String(fd.atividade || '').trim()) { toast('Informe a atividade'); return; } const dia = fd.data && fd.data <= hoje() ? fd.data : d;
      const now = Date.now(), id = 'prog:fora:' + now.toString(36) + Math.random().toString(36).slice(2, 5); tocar({ id, mod: 'prog', ref: { tipo: 'fora', data: dia, atividade: fd.atividade.trim(), disc: fd.disc, qtd: String(num(fd.qtd) || ''), un: fd.un, sit, obs: String(fd.obs || '').trim(), criadoPor: S.cfg.user }, refAt: now, et: {} });
      toast(mais ? 'Registrado. Lance a próxima' : 'Registrado como não programado'); S.foraOpen = !!mais; S.foraDisc = fd.disc; S.progDia = dia; vProg(); };
    ff.onsubmit = ev => { ev.preventDefault(); grava(false); }; $('#fForaMais').onclick = () => grava(true); } else S.foraOpen = false;
  for (const [id, sh] of [['pgPre', 1], ['pgPreB', 0]]) { const b = $('#' + id); if (b) b.onclick = async () => { b.disabled = true; const t = b.textContent; b.textContent = 'Preenchendo…'; try { await preencherSemana(seg, !!sh); } catch (e) { toast(e.message, 6000); } b.disabled = false; b.textContent = t; }; }
  for (const [id, sh] of [['pgX', 1], ['pgXb', 0]]) { const b = $('#' + id); if (b) b.onclick = async () => { b.disabled = true; try { await xlsxProg(seg, so, !!sh); } catch (e) { toast(e.message, 5000); } b.disabled = false; }; }
}
function linhaProg(x, d) {
  if (x.per) return linhaProgPer(x, d);
  const r = x.r, p = r.ref, ed = pode('editar') && d <= hoje(), man = r.et['r_' + d] && r.et['r_' + d].st === 'real', auto = realAuto(p.fonte, d);
  return `<div class="pg"><div class="pgt"><span class="chip" style="border-color:${COR_A[x.st]};color:${COR_A[x.st]}">${TXT_A[x.st]}</span><b>${esc(p.atividade)}</b><span class="d note">${esc([p.pai, p.disc, p.area, p.secao !== 'Cronograma' ? p.secao : ''].filter(Boolean).join(' · '))}</span></div>
  <div class="pgq"><span>Prog. <b>${fm(x.prev)}</b> ${esc(p.un)}</span><label>Real <input class="inp" inputmode="decimal" data-real="${esc(r.id)}" value="${man ? esc(fm(nn(r.et['r_' + d].qtd))) : ''}" placeholder="${auto != null ? fm(auto) : '0'}" ${ed ? '' : 'disabled'} aria-label="Realizado de ${esc(p.atividade)}"> ${esc(p.un)}</label></div>
  ${(x.st === 'nao' || x.st === 'parc') ? `<div class="pgm">${motDia(r, d) ? `Motivo: <b>${esc(motDia(r, d))}</b>${ed ? ` · <button type="button" class="lnk" data-mot="${esc(r.id)}">editar</button>` : ''}` : ed ? `<button type="button" class="lnk" data-mot="${esc(r.id)}">+ Informar motivo</button>` : ''}</div>` : ''}
  <div class="note pgf">${p.fonte && p.fonte !== 'manual' ? `${man ? 'Valor digitado (o app indicava ' + fm(auto) + ')' : 'Do app: <b>' + fm(auto) + '</b>'} · ${esc(rotFonte(p.fonte))}` : 'Realizado lançado à mão'}${pode('editar') ? ` · <button type="button" class="lnk" data-fonte="${esc(r.id)}">trocar</button>${!ehEI(p.disc) ? ` · <label class="chk" style="display:inline-flex;min-height:0;margin:0"><input type="checkbox" data-acomp="${esc(r.id)}"${acompOn(r) ? ' checked' : ''}> no RDO</label>` : ''}` : ''}</div></div>`;
}
const rotFonteUn = (f, un) => { const l = rotFonte(f); return /^etapa:/.test(f) && /^m/i.test(un || '') ? l.replace(/\s*\([^)]*\)\s*$/, '') + ' (metros lançados no dia)' : l; };
function semMetaUI(x, ed) {
  const r = x.r, sit = x.ex ? (x.and ? 'and' : 'ok') : 'nao', it = x.itens || [];
  if (x.st === 'prog') return '';
  return `<div class="pgd" style="margin-top:8px"><span class="segs" data-sit="${esc(r.id)}">${[['nao', 'Não executado'], ['and', 'Em andamento'], ['ok', 'Concluído']].map(([k, l]) => `<button type="button" class="chip${k === sit ? ' on' : ''}" data-v="${k}"${ed ? '' : ' disabled'}>${l}</button>`).join('')}</span>
  ${it.length || ed ? `<div class="note" style="margin-top:10px;font-weight:700">O que foi feito no dia</div>` : ''}
  ${it.map((i, n) => `<div style="padding:7px 0;border-top:1px solid var(--lin,#eee)"><b>${esc(i.l)}</b>${i.q ? ` · ${fm(nn(i.q))} ${esc(i.un || '')}` : ''} <span class="chip" style="font-size:11px">${esc(i.av || 'Concluído')}</span>${i.obs ? `<div class="note">${esc(i.obs)}</div>` : ''}${ed ? `<div class="note"><button type="button" class="lnk" data-ite="${esc(r.id)}|${n}">editar</button> · <button type="button" class="lnk" data-itd="${esc(r.id)}|${n}">apagar</button></div>` : ''}</div>`).join('')}
  ${ed ? `<button type="button" class="lnk" style="margin-top:6px" data-ita="${esc(r.id)}">+ Adicionar item feito</button>` : ''}</div>`;
}
function obsUI(x, ed) {
  const tx = ((x.obs || [])[0] || {}).tx || ''; if (!ed && !tx) return '';
  return `<label class="fld" style="margin-top:8px"><span>Observação do dia (opcional)</span><input class="inp" data-obs="${esc(x.r.id)}" value="${esc(tx)}" maxlength="300"${ed ? '' : ' disabled'}></label>`;
}
function itemModal(id, d, n) {
  const r = S.recs.get(id), cur = ((r.et['det_' + d] || {}).it || []), it = n >= 0 ? cur[n] : { l: '', q: '', un: r.ref.un || '', av: 'Concluído', obs: '' };
  const bds = [...new Set(doMod('infra').map(b => b.ref.tag).filter(t => /^BD de /.test(t || '')))].sort(), dd = d;
  modal(`<h3>${n >= 0 ? 'Editar item' : 'Item feito'} · ${esc(r.ref.atividade)}</h3><p class="note">${esc(dSem(dd))} ${esc(brData(dd))}</p>
  <form id="fIt"><label class="fld"><span>O que foi feito</span><input class="inp" name="l" required list="dl-it" autocomplete="off" value="${esc(it.l)}"><datalist id="dl-it">${bds.map(t => `<option value="${esc(t)}">`).join('')}</datalist></label>
  <div class="row" style="gap:8px"><label class="fld" style="flex:1"><span>Quantidade (opcional)</span><input class="inp" name="q" inputmode="decimal" value="${esc(it.q || '')}"></label><label class="fld" style="width:90px"><span>Unidade</span><input class="inp" name="un" value="${esc(it.un || '')}"></label></div>
  <div class="fld"><span>Avanço</span><span class="segs" id="fItAv">${['Concluído', 'Em andamento'].map(k => `<button type="button" class="chip${k === it.av ? ' on' : ''}" data-v="${k}">${k}</button>`).join('')}</span></div>
  <label class="fld"><span>Observação (opcional)</span><input class="inp" name="obs" value="${esc(it.obs || '')}"></label>
  <div class="row"><button class="btn" type="button" data-x>Cancelar</button>${n < 0 ? '<button class="btn" type="button" id="fItMais">Salvar e adicionar outro</button>' : ''}<button class="btn pri" type="submit">Salvar</button></div></form>`);
  let av = it.av || 'Concluído'; const f = $('#fIt');
  for (const b of f.querySelectorAll('#fItAv [data-v]')) b.onclick = () => { av = b.dataset.v; for (const x of f.querySelectorAll('#fItAv [data-v]')) x.classList.toggle('on', x === b); };
  const grava = mais => { const fd = Object.fromEntries(new FormData(f)), l = String(fd.l || '').trim(); if (!l) return toast('Informe o que foi feito');
    const novo = { l, q: String(num(fd.q) || ''), un: String(fd.un || '').trim(), av, obs: String(fd.obs || '').trim() }, arr = [...cur]; if (n >= 0) arr[n] = novo; else arr.push(novo);
    setEtapa(id, 'det_' + d, { st: 'det', it: arr }); fechaModal(); vProg(); if (mais) itemModal(id, d, -1); };
  f.onsubmit = ev => { ev.preventDefault(); grava(false); }; const m = $('#fItMais'); if (m) m.onclick = () => grava(true);
}
function linhaProgPer(x, d) {
  const r = x.r, p = r.ref, ed = pode('editar') && d <= hoje(), man = r.et['r_' + d] && r.et['r_' + d].st === 'real', auto = p.fonte && p.fonte !== 'manual' ? realAuto(fonteEf(r), d, p.un) : null, L = linhaAtiv(x);
  const pr = p.prio === 'O' ? '<span class="chip" style="border-color:#e9d985;background:#fff8c5;color:#7a5c00">Se houver oportunidade</span>' : '<span class="chip" style="border-color:#f3c9b5;background:#fdece4;color:#a8461c">Principal</span>';
  return `<div class="pg"><div class="pgt"><span class="chip" style="border-color:${COR_A[x.st]};color:${COR_A[x.st]}">${esc(TXT_A[x.st])}</span><b>${esc(p.atividade)}</b> ${pr}<span class="d note">${esc([p.desc, discGrupo(p.disc), p.origem].filter(Boolean).join(' · '))}</span></div>
  <div class="pgq"><span>${p.meta ? `Meta <b>${fm(p.meta)}</b> ${esc(p.un)} no período · acumulado <b>${fm(x.acum)}</b>` : 'Sem meta'}</span><label>Real no dia <input class="inp" inputmode="decimal" data-real="${esc(r.id)}" value="${man ? esc(fm(nn(r.et['r_' + d].qtd))) : ''}" placeholder="${auto != null ? fm(auto) : '0'}" ${ed ? '' : 'disabled'} aria-label="Realizado de ${esc(p.atividade)}"> ${esc(p.un)}</label>
</div>
  ${p.meta ? obsUI(x, ed) : semMetaUI(x, ed)}
  ${x.st !== 'prog' ? `<div class="note" style="color:${COR_A[x.st]}">${esc(L.txt)}</div>` : ''}
  ${(x.st === 'nao' || x.st === 'parc') ? `<div class="pgm">${motDia(r, d) ? `Motivo: <b>${esc(motDia(r, d))}</b>${ed ? ` · <button type="button" class="lnk" data-mot="${esc(r.id)}">editar</button>` : ''}` : ed ? `<button type="button" class="lnk" data-mot="${esc(r.id)}">+ Informar motivo</button>` : ''}</div>` : ''}
  <div class="note pgf">${p.fonte && p.fonte !== 'manual' ? `${man ? 'Valor digitado (o app indicava ' + fm(auto) + ')' : 'Do app: <b>' + fm(auto) + '</b>'} · ${esc(rotFonteUn(fonteEf(r), p.un))}` : 'Realizado lançado à mão'}${pode('editar') ? `${ehEI(p.disc) ? ` · <button type="button" class="lnk" data-fonte="${esc(r.id)}">trocar</button>` : ''} · <label class="chk" style="display:inline-flex"><input type="checkbox" data-acomp="${esc(r.id)}" checked> no RDO</label> · <button type="button" class="lnk" data-delp="${esc(r.id)}">excluir</button>` : ''}</div></div>`;
}
function motivoModal(id, d, ids) {
  const todos = id === '*', r = todos ? null : S.recs.get(id), atual = r ? motDia(r, d) : '', us = motivosUsados();
  modal(`<h3>Motivo · ${esc(dSem(d))} ${esc(brData(d))}</h3><p class="note">${todos ? `Vale para as ${ids.length} atividade(s) não atendida(s) ou parcial(is) do dia.` : esc(r.ref.atividade)}</p>
  <form id="fMot"><label class="fld"><span>Motivo</span><textarea name="tx" rows="3" class="inp" placeholder="Ex.: teste do poço de gás (Halliburton), frente paralisada">${esc(atual)}</textarea></label>
  ${us.length ? `<div class="chips" style="justify-content:flex-start;margin:8px 0">${us.map(t => `<button type="button" class="chip" data-usa="${esc(t)}" style="font:inherit;font-size:13px;cursor:pointer;background:none">${esc(t)}</button>`).join('')}</div>` : ''}
  ${!todos && ids.length > 1 ? `<label class="chk" style="display:flex;gap:8px;align-items:center;margin:8px 0"><input type="checkbox" name="todas"> Aplicar a todas as ${ids.length} não atendidas ou parciais do dia</label>` : ''}
  <div class="row">${atual ? '<button class="btn del" type="button" id="motDel">Apagar</button>' : ''}<button class="btn" type="button" data-x>Cancelar</button><button class="btn pri" type="submit">Salvar</button></div></form>`);
  for (const b of $('#mbox').querySelectorAll('[data-usa]')) b.onclick = () => { $('#fMot [name=tx]').value = b.dataset.usa; };
  const grava = tx => { const alvo = todos || ($('#fMot [name=todas]') || {}).checked ? ids : [id]; for (const k of alvo) setEtapa(k, 'mot_' + d, tx ? { st: 'mot', tx } : { st: 'del' }); fechaModal(); toast(tx ? `Motivo registrado em ${alvo.length} atividade(s)` : 'Motivo apagado'); vProg(); };
  $('#fMot').onsubmit = ev => { ev.preventDefault(); const tx = String($('#fMot [name=tx]').value || '').replace(/\s+/g, ' ').trim(); if (tx) grava(tx); };
  if ($('#motDel')) $('#motDel').onclick = () => grava('');
  $('#fMot [name=tx]').focus();
}
/* Nomes de atividades já usados (programação e registros fora da programação), para sugerir ao digitar */
function nomesAtiv() {
  const m = new Map();
  for (const r of doMod('prog')) {
    const x = r.ref; if (x.tipo !== 'fora' && !(x.tipo === 'ativ' && !ehEI(x.disc))) continue; if (!x.atividade) continue;
    const k = norm(x.atividade), o = m.get(k) || { n: x.atividade, disc: '', un: '', c: 0 };
    o.c++; o.disc = x.tipo === 'fora' ? x.disc : discGrupo(x.disc); if (x.un) o.un = x.un; m.set(k, o);
  }
  return [...m.values()].sort((a, b) => b.c - a.c || a.n.localeCompare(b.n));
}
function foraHTML(d, L) {
  const au = foraAuto(d, L), ma = foraManual(d);
  return `${au.length ? `<p class="note" style="margin:0 0 4px">Registrado nos controles do app sem atividade programada correspondente:</p><div class="list">${au.map(x => `<div class="it" style="cursor:default"><span><b>${esc(x.l)}</b></span><span class="num">${fm(x.q)} ${esc(x.un)}</span></div>`).join('')}</div>` : ''}
  ${ma.length ? `<div class="list" style="margin-top:8px">${ma.map(r => `<div class="it" style="cursor:default"><span><b>${esc(r.ref.atividade)}</b><span class="d">${esc([r.ref.disc, r.ref.sit, r.ref.obs, r.ref.criadoPor].filter(Boolean).join(' · '))}</span></span><span class="row"><span class="num">${esc(r.ref.qtd ? fm(nn(r.ref.qtd)) + ' ' + (r.ref.un || '') : '')}</span>${pode('editar') ? `<button class="btn sm del" type="button" data-delfora="${esc(r.id)}" aria-label="Apagar">×</button>` : ''}</span></div>`).join('')}</div>` : ''}
  ${!au.length && !ma.length ? '<p class="note">Nada registrado fora da programação neste dia.</p>' : ''}
  ${pode('editar') && d <= hoje() ? `<details style="margin-top:8px"${S.foraOpen ? ' open' : ''}><summary class="lnk" style="cursor:pointer">+ Registrar atividade não programada</summary><form id="fFora" class="fields" style="margin-top:8px"><label class="fld"><span>Dia</span><input type="date" name="data" value="${esc(d)}" max="${hoje()}"></label><label class="fld"><span>Disciplina</span><select name="disc"><option${S.foraDisc === 'Elétrica' ? ' selected' : ''}>Elétrica</option><option${S.foraDisc === 'Instrumentação e Automação' ? ' selected' : ''}>Instrumentação e Automação</option><option${S.foraDisc === 'Civil' ? ' selected' : ''}>Civil</option><option${S.foraDisc === 'Mecânica' ? ' selected' : ''}>Mecânica</option><option${S.foraDisc === 'Outra' ? ' selected' : ''}>Outra</option></select></label><label class="fld" style="grid-column:1/-1"><span>Atividade</span><input name="atividade" required list="dl-ativ" autocomplete="off"><datalist id="dl-ativ">${nomesAtiv().map(o => `<option value="${esc(o.n)}" label="${esc([o.disc, o.un].filter(Boolean).join(' · '))}">`).join('')}</datalist></label><label class="fld"><span>Quantidade (se houver)</span><input name="qtd" inputmode="decimal"></label><label class="fld"><span>Unidade</span><input name="un" list="dl-un" value="un"><datalist id="dl-un"><option value="un"><option value="m"><option value="m²"><option value="%"></datalist></label><div class="fld" style="grid-column:1/-1"><span>Avanço</span><span class="segs" id="fForaSit"><button type="button" class="chip on" data-v="Concluída">Concluída</button><button type="button" class="chip" data-v="Em andamento">Em andamento</button></span></div><label class="fld" style="grid-column:1/-1"><span>Observação (opcional)</span><input name="obs"></label><div class="fld" style="grid-column:1/-1;display:flex;gap:8px"><button class="btn" type="button" id="fForaMais" style="flex:1">Adicionar e lançar outra</button><button class="btn dk" type="submit" style="flex:1">Salvar</button></div></form></details>` : ''}`;
}
function quadroSemana(seg, so) {
  const dias = diasDaSemana(seg), as = ativs().filter(r => r.ref.seg === seg && (!so || ehEI(r.ref.disc) || acompOn(r)));
  if (!as.length) return '<p class="note">Nenhuma atividade programada na semana.</p>';
  return `<div class="scroll" style="margin-top:8px"><table class="tbl qs"><thead><tr><th>Atividade</th><th>Un</th>${dias.map(x => `<th class="num">${dSem(x)} ${brData(x).slice(0, 5)}</th>`).join('')}<th class="num">Semana</th></tr></thead><tbody>${as.map(r => { let tp = 0, tr = 0; const cs = dias.map(x => { const p = (r.ref.prev || {})[x] || 0, rl = realDe(r, x).q; tp += p; if (x <= hoje()) tr += rl; if (!p && !rl) return '<td class="num note">·</td>'; const st = x > hoje() ? 'prog' : !p ? 'ok' : rl >= p ? 'ok' : rl > 0 ? 'parc' : 'nao'; return `<td class="num" style="color:${COR_A[st]}">${fm(p)} / ${x > hoje() ? '–' : fm(rl)}</td>`; }).join('');
    return `<tr><td>${esc(r.ref.atividade)}<span class="d note" style="display:block">${esc(r.ref.disc)}</span></td><td>${esc(r.ref.un)}</td>${cs}<td class="num"><b>${fm(tr)}</b> / ${fm(tp)}</td></tr>`; }).join('')}</tbody></table></div><p class="note">Cada célula: programado / realizado.</p>`;
}
function trocarFonte(id) {
  const r = S.recs.get(id), F = fontesDisp(); if (!r) return;
  if (r.ref.fonte && !F.some(x => x[0] === r.ref.fonte)) F.push([r.ref.fonte, r.ref.fonte]);
  modal(`<h3>De onde vem o realizado?</h3><p class="sub">${esc(r.ref.atividade)} (${esc(r.ref.un)})</p><div class="fields" style="margin-top:10px"><label class="fld"><span>Fonte</span><select id="fSel">${F.map(([k, l]) => `<option value="${esc(k)}"${k === (r.ref.fonte || 'manual') ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label></div>
  <p class="note">O valor digitado no dia sempre prevalece sobre o do app.</p><div class="row"><button class="btn" type="button" data-x>Cancelar</button><button class="btn pri" type="button" id="fOk">Usar esta fonte</button></div>`);
  $('#fOk').onclick = () => { r.ref = { ...r.ref, fonte: $('#fSel').value, fonteMan: 1 }; r.refAt = Date.now(); tocar(r); fechaModal(); vProg(); };
}
async function importarProg(file) {
  if (!file) return;
  try {
    const d = await lerArquivo(file); const P = lerProgramacao(d.abas);
    const seg = segunda(P.dias[0]), ini = P.dias[0], nome = file.name.replace(/\.[^.]+$/, '').replace(/_/g, ' ').slice(0, 80);
    const ei = P.itens.filter(x => x.tot > 0 && ehEI(x.disc)).length, todas = P.itens.filter(x => x.tot > 0).length;
    modal(`<h3>Importar programação</h3><p><b>${esc(nome)}</b></p><p class="sub">Dias: ${P.dias.map(x => dSem(x) + ' ' + brData(x).slice(0, 5)).join(', ')}</p>
    <p><b>${ei}</b> atividade(s) de elétrica e instrumentação com quantidade programada (de ${todas} no total). As de outras disciplinas também entram, mas só aparecem no RDO se você ligar “Acompanhar no RDO” em Programação.</p>
    <p class="note">Atividades sem quantidade nos dias (ENTRA NA PROGRAMAÇÃO = NÃO) ficam de fora. Reimportar a mesma programação atualiza as quantidades e mantém o realizado lançado.</p>
    <div class="row"><button class="btn" type="button" data-x>Cancelar</button><button class="btn pri" type="button" id="pgOk">Importar</button></div>`);
    $('#pgOk').onclick = () => {
      const now = Date.now(); let n = 0;
      tocar({ id: `prog:sem:${ini}`, mod: 'prog', ref: { tipo: 'semana', via: 'excel', seg, ini, dias: P.dias, nome, arquivo: file.name, mapa: P.mapa, importado: hoje(), por: S.cfg.user }, refAt: now, et: (S.recs.get(`prog:sem:${ini}`) || {}).et || {} });
      file.arrayBuffer().then(buf => idb.put('kv', { k: 'progArq:' + ini, v: { nome: file.name, buf } })).catch(() => {});
      for (const x of P.itens) {
        if (!(x.tot > 0)) continue;
        const id = `prog:${ini}:${compacto(x.edt || 's')}:${compacto(x.item)}:${compacto(x.atividade).slice(0, 40)}`, old = S.recs.get(id);
        const ref = { tipo: 'ativ', seg, ini, ...x, real: undefined, acomp: old && old.ref.acomp != null ? old.ref.acomp : undefined, fonte: old && old.ref.fonte && (old.ref.fonte !== 'manual' || old.ref.fonteMan) ? old.ref.fonte : ehEI(x.disc) ? sugerirFonte(x.atividade, x.pai || '') : 'manual' };
        const et = { ...((old && old.et) || {}) }; for (const [dd, q] of Object.entries(x.real || {})) if (!et['r_' + dd]) et['r_' + dd] = { st: 'real', qtd: String(q), at: now, by: 'programação' };
        tocar({ id, mod: 'prog', ref, refAt: now, et }); n++;
      }
      fechaModal(); S.progSeg = seg; S.progDia = ''; toast(`${n} atividade(s) programadas importadas`); vProg();
    };
  } catch (e) { toast(e.message, 6000); }
}
async function xlsxProg(seg, so, share) {
  const dias = diasDaSemana(seg), as = ativs().filter(r => r.ref.seg === seg && (!so || ehEI(r.ref.disc) || acompOn(r)));
  const head = ['EDT', 'Item', 'Atividade', 'Disciplina', 'Área', 'Qtd. Prev.', 'Qtd. Real', '% Avanço', 'Un', ...dias.flatMap(x => [`${dSem(x)} ${brData(x).slice(0, 5)} Prev`, 'Real']), 'Fonte do realizado'];
  const rows = as.map(r => { let tp = 0, tr = 0; const ds = dias.flatMap(x => { const p = (r.ref.prev || {})[x] || 0, rl = x <= hoje() ? realDe(r, x).q : ''; tp += p; tr += nn(rl); return [p || '', rl === 0 && !p ? '' : rl]; }); return [r.ref.edt || '', r.ref.item || '', r.ref.atividade, r.ref.disc, r.ref.area, tp, tr, tp ? tr / tp : '', r.ref.un, ...ds, rotFonte(r.ref.fonte || 'manual')]; });
  const fora = []; for (const x of dias) if (x <= hoje()) { for (const f of foraAuto(x, progDia(x))) fora.push([brData(x), f.l, f.q, f.un, 'registrado no app']); for (const r of foraManual(x)) fora.push([brData(x), r.ref.atividade, nn(r.ref.qtd) || '', r.ref.un || '', r.ref.obs || '']); }
  await load('xlsx');
  const ws = XLSX.utils.aoa_to_sheet([[`PROGRAMAÇÃO × EXECUTADO - ${OBRA} - semana de ${brData(seg)}`], head, ...rows, [], ['ATIVIDADES EXECUTADAS FORA DA PROGRAMAÇÃO'], ['Data', 'Atividade', 'Qtd.', 'Un', 'Observação'], ...fora]);
  ws['!cols'] = head.map((h, i) => ({ wch: i === 2 ? 46 : i === head.length - 1 ? 34 : 10 }));
  for (let i = 0; i < rows.length; i++) { const c = ws[XLSX.utils.encode_cell({ r: i + 2, c: 7 })]; if (c && typeof c.v === 'number') c.z = '0%'; }
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Programação');
  await entregar(blobXlsx(wb), `Programacao_x_Executado_${OBRA.replace(/\s+/g, '')}_${seg}.xlsx`, share);
}
/* ---------- Devolver o realizado na planilha da contratada (edita o próprio arquivo .xlsx) ---------- */
function pedirArquivoProg(sem) {
  return new Promise((ok, ko) => {
    modal(`<h3>Arquivo da programação</h3><p class="sub">Este aparelho não tem o arquivo original de <b>${esc(sem.ref.arquivo || sem.ref.nome)}</b>. Escolha o mesmo arquivo Excel da contratada para preenchê-lo.</p><div class="row"><label class="btn pri">Escolher arquivo<input type="file" id="paArq" accept=".xlsx,.xlsm" hidden></label><button class="btn" type="button" data-x>Cancelar</button></div>`);
    $('#paArq').onchange = async e => { const f = e.target.files[0]; if (!f) return; const buf = await f.arrayBuffer(); idb.put('kv', { k: 'progArq:' + sem.ref.ini, v: { nome: f.name, buf } }).catch(() => {}); fechaModal(); ok({ nome: f.name, buf }); };
    for (const b of $('#mbox').querySelectorAll('[data-x]')) b.addEventListener('click', () => ko(new Error('Preenchimento cancelado')));
  });
}
async function preencherSemana(seg, share) {
  const sems = doMod('prog').filter(r => r.ref.tipo === 'semana' && r.ref.seg === seg).sort((a, b) => a.ref.ini.localeCompare(b.ref.ini));
  if (!sems.length) throw new Error('Nenhuma programação nesta semana');
  for (const sem of sems) {
    if (!sem.ref.mapa) throw new Error('Reimporte a programação para poder preencher a planilha da contratada.');
    const kv = (await idb.all('kv')).find(x => x.k === 'progArq:' + sem.ref.ini);
    const arq = kv && kv.v && kv.v.buf ? kv.v : await pedirArquivoProg(sem);
    const blob = await preencherArquivo(sem, arq.buf);
    await entregar(blob, arq.nome.replace(/\.[^.]+$/, '') + ' - realizado ' + brData(hoje()).replace(/\//g, '-') + '.xlsx', share);
  }
}
async function preencherArquivo(sem, buf) {
  await load('jszip');
  const zip = await JSZip.loadAsync(buf), P = new DOMParser(), X = new XMLSerializer(), M = sem.ref.mapa;
  const wbx = P.parseFromString(await zip.file('xl/workbook.xml').async('string'), 'application/xml');
  const sh = wbx.getElementsByTagName('sheet')[0], RNS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const rid = sh.getAttributeNS(RNS, 'id') || sh.getAttribute('r:id');
  const rels = P.parseFromString(await zip.file('xl/_rels/workbook.xml.rels').async('string'), 'application/xml');
  const tgt = [...rels.getElementsByTagName('Relationship')].find(r => r.getAttribute('Id') === rid).getAttribute('Target');
  const caminho = tgt.startsWith('/') ? tgt.slice(1) : 'xl/' + tgt.replace(/^\.\//, '');
  const doc = P.parseFromString(await zip.file(caminho).async('string'), 'application/xml'), NS = doc.documentElement.namespaceURI, sd = doc.getElementsByTagName('sheetData')[0];
  const linhaEl = n => { for (const r of sd.getElementsByTagName('row')) { const k = +r.getAttribute('r'); if (k === n) return r; if (k > n) { const nr = doc.createElementNS(NS, 'row'); nr.setAttribute('r', n); sd.insertBefore(nr, r); return nr; } } const nr = doc.createElementNS(NS, 'row'); nr.setAttribute('r', n); sd.appendChild(nr); return nr; };
  const achar = (n, cn) => { for (const r of sd.getElementsByTagName('row')) if (+r.getAttribute('r') === n) { for (const c of r.getElementsByTagName('c')) if (colNum(/^[A-Z]+/.exec(c.getAttribute('r'))[0]) === cn) return c; } return null; };
  const celula = ref => {
    const m = /^([A-Z]+)(\d+)$/.exec(ref), n = +m[2], cn = colNum(m[1]), row = linhaEl(n);
    let novo = null;
    for (const c of row.getElementsByTagName('c')) { const cc = colNum(/^[A-Z]+/.exec(c.getAttribute('r'))[0]); if (cc === cn) return c; if (cc > cn) { novo = doc.createElementNS(NS, 'c'); row.insertBefore(novo, c); break; } }
    if (!novo) { novo = doc.createElementNS(NS, 'c'); row.appendChild(novo); }
    novo.setAttribute('r', ref);
    const mod = achar(n - (M.passo || 1), cn) || achar(n - 2 * (M.passo || 1), cn); if (mod && mod.getAttribute('s')) novo.setAttribute('s', mod.getAttribute('s'));
    return novo;
  };
  const limpa = c => { while (c.firstChild) c.removeChild(c.firstChild); c.removeAttribute('t'); };
  const temF = c => c.getElementsByTagName('f').length > 0;
  const num_ = (ref, v) => { const c = celula(ref); if (temF(c)) return; limpa(c); const e = doc.createElementNS(NS, 'v'); e.textContent = String(Math.round(v * 1000) / 1000); c.appendChild(e); };
  const txt = (ref, t) => { if (!ref || /^\d/.test(ref)) return; const c = celula(ref); if (temF(c)) return; limpa(c); c.setAttribute('t', 'inlineStr'); const is = doc.createElementNS(NS, 'is'), te = doc.createElementNS(NS, 't'); te.textContent = t; is.appendChild(te); c.appendChild(is); };
  const dias = (sem.ref.dias || []).filter(d => d <= hoje() && M.realCol[d]);
  let n = 0;
  for (const a of ativs().filter(r => r.ref.ini === sem.ref.ini && r.ref.linha && acompOn(r))) for (const d of dias) {
    const rl = realDe(a, d).q, pv = (a.ref.prev || {})[d] || 0;
    if (rl > 0 || pv > 0) { num_(M.realCol[d] + a.ref.linha, rl); n++; }
  }
  /* Fora da programação: uma linha por atividade, com o realizado em cada dia */
  const fora = new Map(), discDe = l => /^Instrumentos/.test(l) ? 'Instrumentação e Automação' : /^Cabos/.test(l) ? 'Elétrica / Instrumentação' : 'Elétrica';
  for (const d of dias) {
    for (const x of foraAuto(d, progDia(d))) { const k = x.l + '|' + x.un; const o = fora.get(k) || { at: x.l, disc: discDe(x.l), un: x.un, q: {} }; o.q[d] = (o.q[d] || 0) + x.q; fora.set(k, o); }
    for (const r of foraManual(d)) { const k = norm(r.ref.atividade) + '|' + (r.ref.un || ''); const o = fora.get(k) || { at: r.ref.atividade, disc: r.ref.disc || '', un: r.ref.un || '', q: {} }; o.q[d] = (o.q[d] || 0) + nn(r.ref.qtd); fora.set(k, o); }
  }
  let lf = M.foraIni;
  if (lf) for (const o of fora.values()) {
    txt(M.cA + lf, o.at); if (M.cD) txt(M.cD + lf, o.disc); if (M.cE) txt(M.cE + lf, OBRA); if (M.cU) txt(M.cU + lf, o.un);
    for (const [d, q] of Object.entries(o.q)) if (q) num_(M.realCol[d] + lf, q);
    lf += M.passo || 1; n++;
  }
  zip.file(caminho, X.serializeToString(doc));
  let cp = wbx.getElementsByTagName('calcPr')[0];
  if (!cp) { cp = wbx.createElementNS(wbx.documentElement.namespaceURI, 'calcPr'); wbx.documentElement.appendChild(cp); }
  cp.setAttribute('fullCalcOnLoad', '1');
  zip.file('xl/workbook.xml', X.serializeToString(wbx));
  if (!n) toast('Nenhum realizado para preencher ainda nesta programação.', 4000);
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: XMIME });
}
function cardProgHoje() {
  const d = hoje(), L = progDia(d).filter(x => ehEI(x.r.ref.disc) && acompOn(x.r)); if (!L.length) return '';
  const A = aderencia(L), cor = A.n ? (A.pAtiv >= 80 ? COR_A.ok : A.pAtiv >= 50 ? COR_A.parc : COR_A.nao) : '#8a8a84';
  return `<a class="mod" href="#prog" style="--mc:${cor};margin-top:16px"><div class="mt"><div><h2>Programação de hoje</h2><p class="note" style="margin:2px 0 0">${L.length} atividade(s) de E&amp;I programadas</p></div><span class="seta" aria-hidden="true">›</span></div>
  <div class="kp" style="margin-top:10px"><div><strong style="color:${cor}">${Math.round(A.pAtiv)}%</strong>aderência</div>${['ok', 'parc', 'nao'].map(k => `<div><strong style="color:${COR_A[k]}">${A[k]}</strong>${TXT_A[k].toLowerCase()}</div>`).join('')}</div></a>`;
}

/* ================= PERFIS DE ACESSO ================= */
/* Sem servidor configurado o app funciona só no aparelho, com acesso total. */
const perfil = () => !S.cfg.url ? 'Administrador' : S.cfg.bloq ? 'Bloqueado' : (S.cfg.perfil || 'Consulta');
const pode = acao => { const p = perfil(); if (acao === 'admin') return p === 'Administrador'; if (acao === 'editar') return p === 'Administrador' || p === 'Técnico'; return true; };
const PERFIL_TXT = { Administrador: 'Tudo: importa listas, exclui itens e gerencia integrantes', 'Técnico': 'Cadastra e dá avanço nas etapas; não exclui nem importa', Consulta: 'Só consulta o avanço e tira relatórios' };
function navPerfil() { const a = document.querySelector('#nav a[href="#importar"]'); if (a) a.hidden = !pode('admin'); }

/* ================= AJUSTES / EQUIPE ================= */
const linkApp = () => location.origin + location.pathname;
const convite = m => `${linkApp()}?s=${encodeURIComponent(S.cfg.url)}&c=${encodeURIComponent(m.codigo)}`;
const textoConvite = m => `Olá, ${m.nome}! Seu acesso ao app Controle de Obra · ${OBRA} (perfil ${m.perfil}).\n\n1. Abra este link no celular: ${convite(m)}\n2. Instale o app na tela inicial.\n\nNo iPhone, se pedir: endereço do servidor ${S.cfg.url}\nSeu código de acesso: ${m.codigo}`;
async function enviarConvite(m) {
  const t = textoConvite(m);
  if (navigator.share) { try { await navigator.share({ title: 'Acesso ao Controle de Obra', text: t }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(t); toast('Convite copiado — cole no WhatsApp'); } catch (e) { modal(`<h3>Convite para ${esc(m.nome)}</h3><pre class="rdo">${esc(t)}</pre><div class="row"><button class="btn" type="button" data-x>Fechar</button></div>`); }
}
function formEquipe(pref = '') {
  return `<div class="fields"><label class="fld"><span>Endereço do servidor da equipe</span><input id="${pref}Url" type="url" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(S.cfg.url)}"></label>
  <label class="fld"><span>Seu código de acesso</span><input id="${pref}Cod" autocapitalize="characters" autocomplete="off" value="${esc(S.cfg.codigo || '')}"></label>
  <label class="fld"><span>Seu nome (só no primeiro acesso do administrador)</span><input id="${pref}Nome" autocomplete="name" value="${esc(S.cfg.user)}"></label></div>`;
}
async function entrar(url, codigo, nome) {
  url = String(url || '').trim(); codigo = String(codigo || '').trim().toUpperCase();
  if (!/^https:\/\//.test(url)) throw new Error('Informe o endereço do servidor (começa com https://)');
  if (codigo.length < 4) throw new Error('O código de acesso tem pelo menos 4 caracteres');
  const antes = { url: S.cfg.url, codigo: S.cfg.codigo };
  S.cfg.url = url; S.cfg.codigo = codigo;
  try { const j = await api({ action: 'login', nome: String(nome || '').trim() }); if (antes.url !== url) S.cfg.lastSrv = 0; S.syncErr = ''; saveCfg(); return j.eu; }
  catch (e) { if (!S.cfg.bloq) { S.cfg.url = antes.url; S.cfg.codigo = antes.codigo; } S.cfg.bloq = false; saveCfg(); throw e; }
}
function naAuto() { const o = {}; for (const r of S.recs.values()) { if (!vivo(r) || !MODS[r.mod]) continue; for (const [k, e] of Object.entries(r.et || {})) if (e && e.st === 'na' && e.auto) { (o[r.mod] = o[r.mod] || { n: 0, it: new Set() }).n++; o[r.mod].it.add(r.id); } } return o; }
const addD = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
function cardFotos() {
  const FT = S.fotos.filter(f => !String(f.ref).startsWith('rel:')), n = FT.length, mb = FT.reduce((a, f) => a + (f.src || '').length * 0.75, 0) / 1048576, lim = addD(hoje(), -60), vel = FT.filter(f => f.dia < lim).length;
  return `<section class="card" style="margin-top:16px"><h2 style="font-size:20px;margin-bottom:6px">Fotos neste aparelho</h2><p class="sub" style="margin-bottom:10px">${n ? `${n} foto${n === 1 ? '' : 's'} · cerca de ${fmt(mb, 1)} MB. Ficam só neste aparelho e entram no PDF do RDO.` : 'Nenhuma foto guardada.'}</p>${vel ? `<button class="btn del" id="ftLimpa" type="button">Apagar as ${vel} foto(s) com mais de 60 dias</button>` : ''}</section>`;
}
function cardNA() {
  const o = naAuto(), tot = Object.values(o).reduce((a, x) => a + x.n, 0);
  return `<section class="card" style="margin-top:16px"><h2 style="font-size:20px;margin-bottom:6px">Etapas N/A automáticas</h2>
  <p class="sub" style="margin-bottom:10px">Marcadas pelo app na importação da lista ou pelo tipo do item. As que você marcou à mão não entram aqui.</p>
  ${tot ? `<ul class="nal">${Object.entries(o).map(([m, x]) => `<li><label><input type="checkbox" data-nam="${m}" checked> <b>${esc(MODS[m].nome)}</b></label><span>${x.n} etapa(s) em ${x.it.size} item(ns)</span></li>`).join('')}</ul>
  <button class="btn del" id="naLimpa" type="button">Desmarcar N/A das atividades marcadas</button>
  <p class="note" style="margin-top:8px">Elas voltam a ficar pendentes e contam no avanço. Na ficha, a etapa mostra a dica da lista; você marca N/A só quando confirmar na obra.</p>`
  : '<p class="note">Nenhuma etapa N/A automática. As próximas importações também não marcam N/A sozinhas.</p>'}</section>`;
}
function limpaNA(ms) { const now = Date.now(); let n = 0; for (const r of S.recs.values()) { if (!vivo(r) || !MODS[r.mod] || !ms.includes(r.mod)) continue; let mud = 0; for (const [k, e] of Object.entries(r.et || {})) if (e && e.st === 'na' && e.auto) { r.et[k] = { st: '', sug: (e.obs || '').replace(/^N\/A automático:\s*/, ''), at: now, by: S.cfg.user }; mud = 1; n++; } if (mud) tocar(r); } return n; }
function vAjustes() {
  const pend = [...S.recs.values()].filter(r => r.dirty).length, p = perfil();
  V.innerHTML = `<div class="h"><div><h1>Ajustes</h1><p class="sub">${pend} registro(s) aguardando envio</p></div></div>
  <section class="card"><h2 style="font-size:20px;margin-bottom:6px">Equipe</h2>
  ${S.cfg.url ? `<p class="lead" style="font-size:18px">${esc(S.cfg.user || '—')}</p><p class="sub">Perfil: <b>${esc(p)}</b> · ${esc(PERFIL_TXT[p] || 'Acesso bloqueado. Fale com o administrador.')}</p>
   <div class="row" style="margin-top:12px"><button class="btn pri" id="aSync" type="button">Sincronizar agora</button><button class="btn sm" id="aTudo" type="button">Baixar tudo de novo</button><button class="btn sm del" id="aSair" type="button">Sair da equipe</button></div>
   <p class="note">${S.cfg.lastSync ? 'Última sincronização: ' + esc(quando(S.cfg.lastSync)) : 'Ainda não sincronizado.'}${S.syncErr ? ' · Último erro: ' + esc(S.syncErr) : ''}</p>`
  : `<p class="sub" style="margin-bottom:12px">Hoje os dados ficam só neste aparelho. Para trabalhar com a equipe, informe o servidor e o seu código de acesso (vêm no convite do administrador). Na primeira vez, quem instalou o servidor escolhe o próprio código e vira o administrador.</p>${formEquipe('a')}
   <div class="row" style="margin-top:12px"><button class="btn pri" id="aEntrar" type="button">Entrar na equipe</button></div>
   <div class="fields" style="margin-top:14px"><label class="fld"><span>Nome neste aparelho (uso sem equipe)</span><input id="aUser" value="${esc(S.cfg.user)}" autocomplete="name"></label></div>`}
  </section>
  ${cardFotos()}
  ${pode('admin') ? cardNA() : ''}
  ${S.cfg.url && pode('admin') ? `<section class="card" style="margin-top:16px"><h2 style="font-size:20px;margin-bottom:6px">Integrantes</h2><p class="sub" style="margin-bottom:10px">Só você, como administrador, inclui pessoas, muda o perfil e bloqueia o acesso.</p>
   <form id="fMem" class="fields"><label class="fld"><span>Nome</span><input name="nome" required></label><label class="fld"><span>Perfil</span><select name="perfil"><option>Técnico</option><option>Consulta</option><option>Administrador</option></select></label><div class="fld"><span>&nbsp;</span><button class="btn pri" type="submit">Incluir integrante</button></div></form>
   <div id="mems" style="margin-top:14px"><p class="note">${navigator.onLine ? 'Carregando integrantes…' : 'Sem sinal: a lista aparece quando houver internet.'}</p></div></section>` : ''}
  <section class="card" style="margin-top:16px"><h2 style="font-size:20px;margin-bottom:6px">Cópia de segurança</h2><p class="sub" style="margin-bottom:12px">Todos os dados deste aparelho num arquivo, para guardar ou passar para outro aparelho.</p>
  <div class="row"><button class="btn" id="bExp" type="button">Exportar cópia (.json)</button>${pode('editar') ? '<label class="btn">Restaurar cópia<input id="bImp" type="file" accept=".json" hidden></label>' : ''}</div></section>
  ${pode('admin') ? `<section class="card" style="margin-top:16px"><h2 style="font-size:20px;margin-bottom:6px">Logo do RDO</h2><p class="sub" style="margin-bottom:12px">Aparece no cabeçalho do e-mail, do PDF e das planilhas de controle.${S.logoPadrao && !vivo(S.recs.get('cfg:logo')) ? ' Hoje está sendo usado o logo que acompanha o app.' : ''} Para trocar, use o arquivo oficial (PNG ou JPG).</p>
   ${logoRDO() ? `<div class="logoPrev"><img src="${logoRDO().src}" alt="Logo atual"></div>` : ''}
   <div class="row"><label class="btn">${logoRDO() ? 'Trocar logo' : 'Escolher arquivo do logo'}<input id="lgArq" type="file" accept="image/png,image/jpeg" hidden></label>${logoRDO() ? '<button class="btn sm del" id="lgDel" type="button">Remover logo</button>' : ''}</div></section>` : ''}
  ${pode('admin') ? `<section class="card" style="margin-top:16px"><h2 style="font-size:20px;margin-bottom:6px">Exemplo e limpeza</h2><div class="row"><button class="btn" id="exA" type="button">Carregar exemplo</button><button class="btn" id="exR" type="button">Remover itens de exemplo</button><button class="btn del" id="zera" type="button">Apagar dados deste aparelho</button></div></section>` : ''}
  <p class="note" style="margin-top:14px">Versão ${VERSAO_APP} · dados guardados no aparelho e enviados ao servidor da equipe quando houver sinal.</p>`;
  if ($('#ftLimpa')) $('#ftLimpa').onclick = () => confirmar('Apagar deste aparelho as fotos com mais de 60 dias? Os PDFs já enviados não mudam.', 'Apagar', async () => { const lim = addD(hoje(), -60), velha = f => f.dia < lim && !String(f.ref).startsWith('rel:'), ids = S.fotos.filter(velha).map(f => f.id); S.fotos = S.fotos.filter(f => !velha(f)); await fdb.del(ids); toast(ids.length + ' foto(s) apagada(s)'); vAjustes(); });
  if ($('#naLimpa')) $('#naLimpa').onclick = () => { const ms = [...document.querySelectorAll('[data-nam]:checked')].map(c => c.dataset.nam); if (!ms.length) return toast('Marque ao menos uma atividade'); confirmar('Desmarcar todas as etapas N/A automáticas? Elas voltam a ficar pendentes para toda a equipe.', 'Desmarcar', () => { const n = limpaNA(ms); toast(n + ' etapas desmarcadas'); vAjustes(); }); };
  const on = (id, fn) => { const el = $('#' + id); if (el) el.onclick = fn; };
  on('aEntrar', async () => { const b = $('#aEntrar'); b.disabled = true; b.textContent = 'Entrando…';
    try { const eu = await entrar($('#aUrl').value, $('#aCod').value, $('#aNome').value || $('#aUser').value); toast(`Bem-vindo, ${eu.nome} · ${eu.perfil}`); await sync(); } catch (e) { toast(e.message, 5000); }
    vAjustes(); navPerfil(); });
  const u = $('#aUser'); if (u) u.onchange = () => { S.cfg.user = u.value.trim(); saveCfg(); toast('Nome salvo'); };
  on('aSync', async () => { await sync(); toast(S.syncErr ? 'Erro: ' + S.syncErr : 'Sincronizado'); vAjustes(); });
  on('aTudo', async () => { S.cfg.lastSrv = 0; saveCfg(); await sync(); toast(S.syncErr ? 'Erro: ' + S.syncErr : 'Dados da equipe baixados'); });
  on('aSair', () => confirmar(pend ? `Há ${pend} registro(s) ainda não enviados. Saindo da equipe eles ficam só neste aparelho. Sair mesmo assim?` : 'Sair da equipe neste aparelho? Os dados continuam aqui e no servidor.', 'Sair', () => { Object.assign(S.cfg, { url: '', codigo: '', perfil: '', bloq: false, lastSrv: 0 }); saveCfg(); setSyncUI(); navPerfil(); vAjustes(); }));
  on('bExp', () => entregar(new Blob([JSON.stringify({ app: 'controle-ei', v: 2, em: Date.now(), recs: [...S.recs.values()] })], { type: 'application/json' }), `Backup_ControleEI_${hoje()}.json`));
  const bi = $('#bImp'); if (bi) bi.onchange = async e => { try { const d = JSON.parse(await e.target.files[0].text()); if (d.app !== 'controle-ei' || d.v !== 2) throw new Error('Arquivo não é uma cópia desta versão do app'); const mud = [], agora = Date.now(); for (const r0 of d.recs) { const r = d.atualizacao ? { ...r0, refAt: agora, upd: agora } : r0; const m = merge(S.recs.get(r.id), r); m.dirty = 1; S.recs.set(m.id, m); mud.push(m); } await persist(mud); migraBD(); agendaSync(); toast(`${mud.length} registros restaurados`); vAjustes(); } catch (err) { toast(err.message, 5000); } };
  on('exA', exemplo);
  const lg = $('#lgArq'); if (lg) lg.onchange = async e => { try { const f = e.target.files[0]; if (!f) return; const d = await lerLogo(f); const old = S.recs.get('cfg:logo'); tocar({ id: 'cfg:logo', mod: 'cfg', ref: { tag: '', ...d }, refAt: Date.now(), et: {}, srv: old ? old.srv : 0 }); toast('Logo salvo'); vAjustes(); } catch (err) { toast(err.message, 5000); } };
  on('lgDel', () => { const r = S.recs.get('cfg:logo') || { id: 'cfg:logo', mod: 'cfg', et: {} }; r.ref = { tag: '', _del: 1 }; r.refAt = Date.now(); tocar(r); toast('Logo removido dos relatórios'); vAjustes(); });
  on('exR', () => { const mud = []; for (const r of S.recs.values()) if (r.ex && vivo(r)) { r.ref = { ...r.ref, _del: 1 }; r.refAt = Date.now(); r.upd = Date.now(); r.dirty = 1; mud.push(r); } persist(mud); agendaSync(); toast(`${mud.length} itens de exemplo removidos`); });
  on('zera', () => confirmar('Apagar todos os dados deste aparelho? O que já foi sincronizado continua no servidor da equipe; o que não foi será perdido.', 'Apagar', async () => { await idb.del('rec', [...S.recs.keys()]); S.recs.clear(); S.cfg.lastSrv = 0; saveCfg(); toast('Dados apagados'); vAjustes(); }));
  if ($('#fMem')) {
    $('#fMem').onsubmit = async ev => { ev.preventDefault(); const fd = Object.fromEntries(new FormData(ev.target)); try { const j = await api({ action: 'membro', membro: { nome: fd.nome.trim(), perfil: fd.perfil } }); ev.target.reset(); listaMembros(j.membros); const novo = j.membros.filter(m => m.nome === fd.nome.trim()).pop(); toast('Integrante incluído'); if (novo) modal(`<h3>${esc(novo.nome)} incluído</h3><p>Código de acesso: <span class="tag" style="font-size:20px">${esc(novo.codigo)}</span></p><p class="note">Envie o convite: ele traz o link do app já com o servidor e o código.</p><div class="row"><button class="btn" type="button" data-x>Fechar</button><button class="btn pri" type="button" id="mConv">Enviar convite</button></div>`), $('#mConv').onclick = () => enviarConvite(novo); } catch (e) { toast(e.message, 5000); } };
    if (navigator.onLine) api({ action: 'membros' }).then(j => listaMembros(j.membros)).catch(e => { const m = $('#mems'); if (m) m.innerHTML = `<p class="note" style="color:var(--bad)">${esc(e.message)}</p>`; });
  }
}
function listaMembros(ms) {
  const box = $('#mems'); if (!box) return;
  ms = [...ms].sort((a, b) => (b.ativo - a.ativo) || a.nome.localeCompare(b.nome, 'pt-BR'));
  box.innerHTML = `<p class="note">${ms.filter(m => m.ativo).length} ativo(s) de ${ms.length}</p><div class="list">${ms.map((m, i) => `<div class="mem${m.ativo ? '' : ' off'}"><div><b>${esc(m.nome)}</b>${m.codigo === S.cfg.codigo ? ' <span class="note">(você)</span>' : ''}<span class="d">Código ${esc(m.codigo)}${m.ativo ? '' : ' · bloqueado'}</span></div>
   <div class="row"><select class="inp" data-i="${i}" data-a="perfil" aria-label="Perfil de ${esc(m.nome)}" ${m.codigo === S.cfg.codigo ? 'disabled' : ''}>${['Administrador', 'Técnico', 'Consulta'].map(p => `<option${p === m.perfil ? ' selected' : ''}>${p}</option>`).join('')}</select>
   ${m.codigo === S.cfg.codigo ? '' : `<button class="btn sm ${m.ativo ? 'del' : ''}" type="button" data-i="${i}" data-a="ativo">${m.ativo ? 'Bloquear' : 'Reativar'}</button>`}<button class="btn sm" type="button" data-i="${i}" data-a="conv">Convite</button></div></div>`).join('')}</div>`;
  const salvar = async m => { try { const j = await api({ action: 'membro', membro: m }); listaMembros(j.membros); toast('Integrante atualizado'); } catch (e) { toast(e.message, 5000); listaMembros(ms); } };
  for (const el of box.querySelectorAll('[data-a]')) {
    const m = ms[+el.dataset.i];
    if (el.dataset.a === 'perfil') el.onchange = () => salvar({ ...m, perfil: el.value });
    if (el.dataset.a === 'ativo') el.onclick = () => m.ativo ? confirmar(`Bloquear o acesso de ${m.nome}? Ele não envia nem recebe mais dados a partir da próxima sincronização.`, 'Bloquear', () => salvar({ ...m, ativo: false })) : salvar({ ...m, ativo: true });
    if (el.dataset.a === 'conv') el.onclick = () => enviarConvite(m);
  }
}

/* ================= SINCRONIZAÇÃO ================= */
const limpo = r => { const { dirty, ...o } = r; return o; };
async function api(body) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 45000);
  try {
    const res = await fetch(S.cfg.url, { method: 'POST', body: JSON.stringify({ ...body, codigo: S.cfg.codigo, obra: OB.atual }), signal: ctl.signal, redirect: 'follow' });
    let j; try { j = await res.json(); } catch (e) { throw new Error('O servidor não respondeu como esperado. Confira o endereço e se a implantação está com acesso "Qualquer pessoa".'); }
    if (j.acesso === false) { S.cfg.bloq = true; S.cfg.perfil = ''; saveCfg(); navPerfil(); throw new Error(j.erro || 'Acesso negado'); }
    if (j.obras && mesclarObras(j.obras) && location.hash === '#obras') vObras();
    if (j.eu) { const mudou = j.eu.perfil !== S.cfg.perfil || S.cfg.bloq; S.cfg.user = j.eu.nome; S.cfg.perfil = j.eu.perfil; S.cfg.bloq = false; saveCfg(); if (mudou) { navPerfil(); if (!$('#sheet').classList.contains('open')) render(); } }
    if (!j.ok) throw new Error(j.erro || 'Resposta inválida do servidor');
    return j;
  } finally { clearTimeout(t); }
}
let syncT;
function agendaSync() { setSyncUI(); clearTimeout(syncT); syncT = setTimeout(sync, 1500); }
async function sync() {
  if (!S.cfg.url || !S.cfg.codigo || !navigator.onLine || S.syncing) { setSyncUI(); return; }
  S.syncing = true; setSyncUI();
  const ob = OB.atual;
  try {
    const mud = [];
    if (pode('editar')) {
      const sujos = [...S.recs.values()].filter(r => r.dirty), snap = new Map(sujos.map(r => [r.id, r.upd]));
      for (let i = 0; i < sujos.length; i += 150) await api({ action: 'push', records: sujos.slice(i, i + 150).map(limpo) });
      for (const r of sujos) { const cur = S.recs.get(r.id); if (cur && cur.upd === snap.get(r.id)) { cur.dirty = 0; mud.push(cur); } }
    }
    const p = await api({ action: 'pull', since: S.cfg.lastSrv || 0 });
    if (OB.atual !== ob) throw new Error('obra trocada durante a sincronização');
    for (const rr of p.records || []) { const loc = S.recs.get(rr.id), m = merge(loc, rr); m.dirty = loc && loc.dirty ? 1 : 0; S.recs.set(m.id, m); mud.push(m); }
    await persist(mud); migraBD();
    S.cfg.lastSrv = p.now; S.cfg.lastSync = Date.now(); S.syncErr = ''; saveCfg();
    if (!$('#sheet').classList.contains('open') && !$('#modal').classList.contains('open') && (p.records || []).length && !['#importar', '#ajustes'].includes(location.hash)) render();
  } catch (e) { S.syncErr = e.name === 'AbortError' ? 'tempo esgotado' : /obra trocada/.test(e.message) ? '' : e.message; }
  S.syncing = false; setSyncUI();
}
function setSyncUI() {
  const pend = [...S.recs.values()].filter(r => r.dirty).length, d = $('#syncDot'), t = $('#syncTxt');
  if (S.cfg.url && S.cfg.bloq) { d.className = 'dot off'; t.textContent = 'Acesso bloqueado'; }
  else if (!navigator.onLine) { d.className = 'dot off'; t.textContent = `Off-line${pend ? ' · ' + pend + ' a enviar' : ''}`; }
  else if (!S.cfg.url) { d.className = 'dot'; t.textContent = 'Só neste aparelho'; }
  else if (S.syncing) { d.className = 'dot wait'; t.textContent = 'Sincronizando…'; }
  else if (S.syncErr) { d.className = 'dot off'; t.textContent = 'Erro ao sincronizar'; }
  else { d.className = pend ? 'dot wait' : 'dot on'; t.textContent = pend ? `${pend} a enviar` : (perfil() === 'Consulta' ? 'Atualizado · consulta' : 'Sincronizado'); }
}

/* ================= EXEMPLO ================= */
function exemplo() {
  const now = Date.now(), u = S.cfg.user || 'Exemplo', mud = [], d0 = hoje();
  const ontem = (() => { const d = new Date(); d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })();
  const F = (data, o) => ({ st: 'ok', data, ...o, at: now, by: u }), N = obs => ({ st: 'na', obs, at: now, by: u });
  const add = (mod, ref, et) => { const id = mod + ':' + MODS[mod].chave(ref); if (vivo(S.recs.get(id))) return; const r = { id, mod, ref, refAt: now, et: et || {}, upd: now, dirty: 1, ex: 1 }; S.recs.set(id, r); mud.push(r); };
  add('cabos', { tag: 'EX-PN-001-F-001', disc: 'Elétrica', formacao: '3x1/C#16mm²', classe: '0,6/1,0', origem: 'EX-PN-001', areaDe: 'EXTERNA', destino: 'EX-PN-006', areaPara: 'ELETROCENTRO', comp: '15', rota: 'S-01-01', doc: 'EXEMPLO' },
    { lanc: F(ontem, { comp: '15' }), amar: F(ontem), term1: F(d0), term2: F(d0), ident1: F(d0), ident2: F(d0), teste: F(d0, { cert: 'RT-0001', res: 'Aprovado' }) });
  for (const [cor, et] of [['VERMELHO', { lanc: F(d0), amar: F(d0) }], ['PRETO', { lanc: F(d0) }], ['VERDE', {}]])
    add('cabos', { tag: 'EX-GER-001-F-001', disc: 'Elétrica', formacao: '1x1/C#6mm² ' + cor, classe: '1,5 DC', origem: 'EX-GER-001', areaDe: 'ELETROCENTRO', destino: 'EX-PN-004A', areaPara: 'ELETROCENTRO', comp: '42', doc: 'EXEMPLO' }, et);
  add('cabos', { tag: 'EX-PIT-001', disc: 'Instrumentação', formacao: '1P x 1,5mm2 + Shield', classe: '0.3', origem: 'EX-PIT-001', areaDe: 'CAMPO', destino: 'EX-PN-002', areaPara: 'Painel/PLC', comp: '58', doc: 'EXEMPLO' },
    { lanc: F(ontem), amar: F(ontem), term1: F(ontem), term2: F(ontem), ident1: F(ontem), ident2: F(ontem), teste: F(d0, { cert: 'RT-0002', res: 'Reprovado', obs: 'Isolação baixa; refazer terminação no painel' }) });
  add('instr', { tag: 'EX-PIT-001', tipo: 'TRANS. PRESSÃO', servico: 'Linha de exemplo', area: 'CLUSTER', tipProc: 'TIP-01', tipEle: 'TIP-E-01', malha: 'DM-01', fabricante: 'Fabricante A', modelo: 'Modelo X', lista: 'EXEMPLO' },
    { calib: F(ontem, { cert: 'CAL-0001', res: 'Aprovado' }), plaq: F(d0), local: F(ontem), aterr: F(d0), conex: F(d0), proc: F(ontem), anilha: F(ontem), ttub: F(d0, { cert: 'TT-0010', res: 'Aprovado' }), tmalha: F(d0, { cert: 'TM-0005', res: 'Aprovado' }) });
  add('instr', { tag: 'EX-PG-001', tipo: 'MANOMETRO', servico: 'Linha de exemplo', area: 'CLUSTER', tipProc: 'TIP-02', tipEle: 'N/A', malha: 'N/A', lista: 'EXEMPLO' },
    { calib: F(ontem, { cert: 'CAL-0002', res: 'Aprovado' }), local: F(d0), aterr: N('N/A automático: típico elétrico N/A na lista'), conex: N('N/A automático: típico elétrico N/A na lista'), tmalha: N('N/A automático: diagrama de malha N/A na lista') });
  add('instr', { tag: 'EX-AIT-001', tipo: 'DETECTOR DE GÁS', servico: 'Detector de exemplo', area: 'CLUSTER', tipProc: 'N/A', tipEle: 'TIP-E-02', malha: 'DM-02', lista: 'EXEMPLO' },
    { proc: N('N/A automático: típico de processo N/A na lista'), anilha: N('N/A automático: típico de processo N/A na lista'), ttub: N('N/A automático: típico de processo N/A na lista') });
  add('infra', { tag: 'EX-S-01-01', tipo: 'Banco de dutos', local: 'Eletrocentro → campo', doc: 'EXEMPLO' }, { mont: F(ontem), sup: N('N/A: banco de dutos enterrado'), aterr: N('N/A: banco de dutos enterrado') });
  add('infra', { tag: 'EX-EXP-001', tipo: 'Eletroduto', dimensao: '1"', local: 'Abrigo do compressor', comp: '60', doc: 'EXEMPLO' }, { aterr: N('N/A: eletroduto (altere se precisar)'), m_ex1: { st: 'med', data: ontem, qtd: '18', un: 'm', at: now, by: u }, m_ex2: { st: 'med', data: d0, qtd: '24', un: 'm', obs: 'Trecho até a caixa CP-02', at: now, by: u } });
  persist(mud); agendaSync(); toast(`${mud.length} itens de exemplo carregados (TAGs EX-)`); render();
}

function boasVindas() {
  modal(`<h3>Bem-vindo ao Controle de Obra</h3><p class="sub">Recebeu um convite? Abra o link dele, ou informe abaixo o servidor e o seu código. Quem instalou o servidor escolhe aqui o próprio código e vira o administrador.</p>
  ${formEquipe('w')}<div class="row"><button class="btn" type="button" id="wLocal">Usar só neste aparelho</button><button class="btn pri" type="button" id="wEntrar">Entrar na equipe</button></div>`);
  $('#wEntrar').onclick = async () => { const b = $('#wEntrar'); b.disabled = true; b.textContent = 'Entrando…';
    try { const eu = await entrar($('#wUrl').value, $('#wCod').value, $('#wNome').value); fechaModal(); toast(`Bem-vindo, ${eu.nome} · perfil ${eu.perfil}`, 4000); await sync(); render(); }
    catch (e) { toast(e.message, 5000); b.disabled = false; b.textContent = 'Entrar na equipe'; } };
  $('#wLocal').onclick = () => { const n = $('#wNome').value.trim(); if (!n) { $('#wNome').focus(); return toast('Informe seu nome'); } S.cfg.user = n; saveCfg(); fechaModal(); render(); };
}

/* ================= LANÇAR POR MENSAGEM (colar do WhatsApp) =================
   Cada linha: TAG + etapa(s) + extras (cert/relatório, metros, un, aprovado/reprovado, N/A, pendente).
   O app mostra o que entendeu e só grava o que for confirmado. */
const MSG_ET = {
  cabos: [
    ['lanc', /\blanc|\bpuxad|\bpassad/], ['amar', /amarr/],
    ['term1', /termin\w*\s*(da\s*)?(1|1a|primeira|ponta\s*1|origem|\bde\b)/], ['term2', /termin\w*\s*(da\s*)?(2|2a|segunda|ponta\s*2|destino|\bpara\b)/], ['term*', /termin|conectoriz/],
    ['ident1', /identif\w*\s*(da\s*)?(1|1a|primeira|ponta\s*1|origem)/], ['ident2', /identif\w*\s*(da\s*)?(2|2a|segunda|ponta\s*2|destino)/], ['ident*', /identif|anilhad/],
    ['teste', /test|megger|isolac|continuid|otdr|certific/], ['lig', /\bligad|\bligac|\bconectad/]
  ],
  instr: [
    ['calib', /calib/], ['plaq', /plaq/], ['proc', /processo|impuls/], ['anilha', /anilh|estrangul/],
    ['ttub', /(test\w*\s*(do|de|da)?\s*(tubing|linha|estanq|pressao))|(tubing\s*test)/], ['tmalha', /(test\w*\s*(de|da)?\s*malha)|loop/],
    ['infra', /infra|eletrodut|eletrocalh|suport/], ['aterr', /aterr/], ['conex', /conex|ligad|ligac|interlig/],
    ['local', /instalad\w*(\s*no\s*local)?$|instalac\w*\s*no\s*local|\bmontad|posicion|fixad|\binstalad/]
  ],
  infra: [['mont', /mont|instal|lancad/], ['sup', /suport/], ['aterr', /aterr|equipot/]],
  equip: [['base', /base|funda|concret|engast/], ['mont', /mont|instal|posicion|icad|levant/], ['fix', /fixa|nivel/], ['aterr', /aterr/], ['conex', /conex|ligad|ligac/], ['ident', /identif|plaq/], ['teste', /test|energiz/]]
};
function indiceTags() {
  const I = new Map();
  for (const m of Object.keys(MODS)) for (const r of doMod(m)) { const k = compacto(r.ref.tag); if (!k) continue; if (!I.has(k)) I.set(k, []); I.get(k).push(r.id); }
  return I;
}
function acharTag(palavras, I, chaves) {
  let melhor = null;
  for (let i = 0; i < palavras.length; i++) for (let n = 3; n >= 1; n--) {
    if (i + n > palavras.length) continue;
    const c = compacto(palavras.slice(i, i + n).join(' ')); if (c.length < 3) continue;
    if (I.has(c)) { if (!melhor || c.length > melhor.c.length) melhor = { ids: I.get(c), i, n, c }; continue; }
    if (/[a-z]/.test(c) && /\d/.test(c) && c.length >= 4) {
      let ks = chaves.filter(k => k.endsWith(c));
      if (!ks.length) { const core = (/[a-z]+\d+[a-z]?$/.exec(c) || [''])[0]; if (core.length >= 4 && core !== c) ks = chaves.filter(k => k.endsWith(core) && /^\d/.test(c) === /^\d/.test(k)); }
      if (ks.length === 1 && (!melhor || c.length > melhor.c.length)) melhor = { ids: I.get(ks[0]), i, n, c, parcial: 1 };
      else if (ks.length > 1 && !melhor) melhor = { amb: [...new Set(ks.map(k => S.recs.get(I.get(k)[0]).ref.tag))].slice(0, 4), i, n, c };
    }
    if (/^[a-z]+$/.test(c) && c.length >= 5 && !melhor) {
      const ks = chaves.filter(k => k.startsWith(c) && !/\d/.test(k));
      if (ks.length === 1) melhor = { ids: I.get(ks[0]), i, n, c, parcial: 1 };
    }
  }
  return melhor;
}
function lerMensagem(texto, dataPadrao) {
  const I = indiceTags(), chaves = [...I.keys()], out = [];
  for (let linha of String(texto || '').split(/\r?\n/)) {
    let data = dataPadrao;
    const w = /^\s*\[?(\d{1,2})\/(\d{1,2})\/(\d{2,4})[ ,]+\d{1,2}:\d{2}(?::\d{2})?\]?\s*(?:-\s*)?([^:]{1,40}):\s*/.exec(linha);
    if (w) { data = `${w[3].length === 2 ? '20' + w[3] : w[3]}-${pad2(w[2])}-${pad2(w[1])}`; linha = linha.slice(w[0].length); }
    const orig = linha.trim(); if (!orig || /^<.*>$/.test(orig)) continue;
    const dm = /\b(?:dia|em)\s*(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/i.exec(orig) || /\bontem\b/i.exec(orig);
    if (dm) { if (/ontem/i.test(dm[0])) { const x = new Date(dataPadrao + 'T12:00:00'); x.setDate(x.getDate() - 1); data = `${x.getFullYear()}-${pad2(x.getMonth() + 1)}-${pad2(x.getDate())}`; } else data = `${dm[3] ? (dm[3].length === 2 ? '20' + dm[3] : dm[3]) : data.slice(0, 4)}-${pad2(dm[2])}-${pad2(dm[1])}`; }
    const pal = orig.split(/[\s,;]+/).filter(Boolean), T = acharTag(pal, I, chaves);
    const L = { orig, data, acoes: [], erro: '' };
    if (!T) { L.erro = 'Não achei uma TAG cadastrada nesta linha'; L.ign = !/\d/.test(orig); out.push(L); continue; }
    if (T.amb) { L.erro = 'TAG incompleta, pode ser: ' + T.amb.join(', ') + '…'; out.push(L); continue; }
    const resto = pal.filter((_, k) => k < T.i || k >= T.i + T.n).join(' '), t = norm(resto);
    let ids = T.ids;
    const mods = new Set(ids.map(id => S.recs.get(id).mod));
    if (mods.size > 1 && mods.has('cabos')) { const deCabo = /cabo|lanc|puxad|amarr|termin|megger|isolac|continuid|identif\w* (da )?(1|2|ponta)/.test(t); ids = ids.filter(id => (S.recs.get(id).mod === 'cabos') === deCabo); if (!ids.length) ids = T.ids; }
    const cm = /(?:cert\w*|rel\w*|\brt|\bn[ºo°.]?)\s*[:nº°o.]*\s*([A-Za-z]*[-\/]?\d[\w\-\/.]*)/i.exec(resto);
    const cert = cm ? cm[1] : '';
    const qm = /(\d+(?:[.,]\d+)?)\s*(m|mts?|metros?|un|und|unid\w*|p[cç]s?)\b/i.exec(resto) || /\+\s*(\d+(?:[.,]\d+)?)/.exec(resto);
    const qtd = qm ? Number(qm[1].replace(',', '.')) : 0, un = qm && qm[2] && /^m/i.test(qm[2]) ? 'm' : 'un';
    const st = /\bn\s*a\b|nao se aplica/.test(t) ? 'na' : /pendente|desfaz|desmarc|nao (foi|feito|esta)/.test(t) ? '' : 'ok';
    const res = /reprov|falhou|nao passou/.test(t) ? 'Reprovado' : 'Aprovado';
    const vistos = {};
    for (const id of ids.slice(0, 4)) {
      const mm = S.recs.get(id).mod, j = vistos[mm] = (vistos[mm] ?? -1) + 1;
      const r = S.recs.get(id), M = MODS[r.mod]; let ks = [];
      for (const [k, re] of MSG_ET[r.mod]) if (re.test(t)) {
        if (k.endsWith('*')) { const b = k.slice(0, -1); if (!ks.some(x => x.startsWith(b))) ks.push(b + '1', b + '2'); }
        else if (!ks.includes(k)) ks.push(k);
      }
      if (r.mod === 'instr' && ks.includes('ttub')) ks = ks.filter(k => k !== 'proc' || /processo/.test(t.replace(/test\w*\s*\w*\s*processo/, '')));
      if (r.mod === 'instr' && ks.includes('tmalha')) ks = ks.filter(k => k !== 'local');
      if (r.mod === 'instr' && ks.length > 1) ks = ks.filter(k => k !== 'local' || /no local|instalad\w* no/.test(t));
      if (r.mod === 'cabos' && ks.includes('teste') && ks.length > 1 && !/test|megger|isolac/.test(t)) ks = ks.filter(k => k !== 'teste');
      if (!ks.length && (r.mod === 'infra' || r.mod === 'equip') && /conclu|finaliz|pront/.test(t)) ks = ['mont'];
      const med = (r.mod === 'infra' || r.mod === 'equip') && qtd > 0;
      if (med) ks = ks.filter(k => k !== 'mont' || (r.mod === 'infra' ? /conclu|finaliz|100/.test(t) : /conclu|finaliz|todos|100/.test(t)));
      for (const k of ks) {
        const et = M.etapas.find(e => e.k === k); if (!et) continue;
        const p = { st, data };
        if (et.teste && st === 'ok') { p.res = res; if (cert) p.cert = cert; }
        if (k === 'lanc' && qtd > 0 && un === 'm') p.comp = String(qtd);
        L.acoes.push({ id, k, rot: et.l, p, ant: estado(et, r.et[k]), extra: j > 0 });
      }
      if (med) L.acoes.push({ id, k: 'med', rot: `Produção: ${fm(qtd)} ${r.mod === 'infra' && un === 'un' ? 'm' : un}`, p: { st: 'med', data, qtd: String(qtd), un: r.mod === 'infra' ? 'm' : un }, extra: j > 0 });
      L.tag = r.ref.tag; L.mod = r.mod;
    }
    if (!L.acoes.length) L.erro = `Achei ${L.tag}, mas não reconheci a etapa`;
    out.push(L);
  }
  return out;
}
function vMsg() {
  if (!pode('editar')) { V.innerHTML = '<div class="empty"><h3>Seu perfil é de consulta</h3><p>Só quem lança avanço pode usar esta tela.</p></div>'; return; }
  const ex = '08-0000-PIT-001 calibração ok cert 2345\nPIT-002 conexão e aterramento ok\nCBL-0123 lançado 85 m\nEXP-004 eletroduto 12 m\npostes SPDA +1\nTT-005 teste de malha reprovado rel 88';
  V.innerHTML = `<div class="h"><div><h1>Lançar por mensagem</h1><p class="sub">Copie o avanço do WhatsApp e cole aqui. Uma linha por item.</p></div></div>
  <section class="card"><label class="fld"><span>Mensagem</span><textarea id="mTxt" rows="8" class="inp" placeholder="${esc(ex)}">${esc(S.msgTxt || '')}</textarea></label>
  <div class="row" style="margin-top:8px;align-items:flex-end"><label class="fld" style="margin:0"><span>Data do avanço</span><input type="date" id="mData" class="inp" value="${S.msgData || hoje()}"></label>
  <button class="btn" id="mColar" type="button">Colar</button><button class="btn pri" id="mLer" type="button">Ler mensagem</button></div>
  <details style="margin-top:10px"><summary class="lnk" style="cursor:pointer">Como escrever</summary><div class="note" style="margin-top:6px;line-height:1.5">
  TAG + o que foi feito. A TAG pode vir sem traço ou só o final (<b>PT001</b> acha 08-0000-PT-001).<br>
  <b>Cabos:</b> lançado (+ metros), amarração, terminação 1ª/2ª (sem número = as duas pontas), identificação, testado, ligado.<br>
  <b>Instrumentos:</b> calibração, plaqueta, instalado no local, infra, aterramento, conexão, processo, anilhas, teste do tubing, teste de malha.<br>
  <b>Infra e equipamentos:</b> quantidade em m ou un vira produção do dia (ex.: <b>EXP-004 12 m</b>, <b>postes SPDA +1</b>); "concluído" fecha o item.<br>
  <b>Extras:</b> cert/rel + número, aprovado/reprovado, N/A, pendente (desfaz), ontem ou dia 10/12.<br>
  Mensagens copiadas com data e nome do WhatsApp também são lidas (a data da mensagem vale).<br>
  <pre style="white-space:pre-wrap;margin:6px 0 0">${esc(ex)}</pre><button class="btn sm" id="mModelo" type="button">Copiar exemplo para a equipe</button></div></details></section>
  <div id="mRes" style="margin-top:12px"></div>`;
  const ler = () => {
    S.msgTxt = $('#mTxt').value; S.msgData = $('#mData').value || hoje();
    const R = lerMensagem(S.msgTxt, S.msgData); S.msgR = R;
    const ok = R.filter(l => l.acoes.length), nOk = ok.reduce((s, l) => s + l.acoes.length, 0), err = R.filter(l => !l.acoes.length && !l.ign);
    const stTxt = a => a.k === 'med' ? '' : a.p.st === 'ok' ? 'Feito' + (a.p.res ? ' · ' + a.p.res : '') + (a.p.cert ? ' · nº ' + a.p.cert : '') + (a.p.comp ? ' · ' + a.p.comp + ' m' : '') : a.p.st === 'na' ? 'N/A' : 'Voltar para pendente';
    let i = 0;
    $('#mRes').innerHTML = !R.length ? '<p class="note">Nada para ler.</p>' : `<section class="card"><h2 style="margin:0 0 6px">Entendi ${nOk} lançamento(s)${err.length ? ` · ${err.length} linha(s) sem lançamento` : ''}</h2>
    <div class="list">${R.map(l => l.acoes.length ? `<div class="it" style="cursor:default;display:block"><span class="note">${esc(l.orig)}</span>
      ${l.acoes.map(a => `<label class="chk" style="margin:4px 0 0"><input type="checkbox" style="flex:0 0 auto" data-a="${i++}"${a.extra ? '' : ' checked'}><span><b>${esc(S.recs.get(a.id).ref.tag)}</b>${S.recs.get(a.id).mod === 'cabos' && S.recs.get(a.id).ref.destino ? ' <span class="note">→ ' + esc(S.recs.get(a.id).ref.destino) + '</span>' : ''} · ${esc(a.rot)}${stTxt(a) ? ' → ' + esc(stTxt(a)) : ''} <span class="note">${esc(brData(a.p.data))}${a.ant === 'ok' && a.p.st === 'ok' ? ' · já estava feito' : ''}</span></span></label>`).join('')}</div>`
      : l.ign ? `<div class="it" style="cursor:default;display:block;opacity:.6"><span class="note">${esc(l.orig)} · ignorada (sem TAG)</span></div>`
      : `<div class="it" style="cursor:default;display:block;border-left:3px solid #c0261b;padding-left:8px"><span class="note">${esc(l.orig)}</span><span class="d" style="color:#c0261b">${esc(l.erro)}. Corrija a linha acima e toque em Ler de novo, ou cadastre o item.</span></div>`).join('')}</div>
    ${nOk ? `<div class="row" style="margin-top:10px"><button class="btn pri" id="mOk" type="button">Lançar marcados</button></div>` : ''}</section>`;
    const todas = ok.flatMap(l => l.acoes);
    if ($('#mOk')) $('#mOk').onclick = () => {
      const now = Date.now(), mud = new Set(); let n = 0;
      for (const cb of document.querySelectorAll('#mRes [data-a]')) if (cb.checked) {
        const a = todas[+cb.dataset.a], r = S.recs.get(a.id);
        const key = a.k === 'med' ? 'm_' + now.toString(36) + n + Math.random().toString(36).slice(2, 5) : a.k;
        r.et[key] = { ...(a.k === 'med' ? {} : r.et[key] || {}), ...a.p, obs: [a.k === 'med' ? '' : (r.et[key] || {}).obs, 'via mensagem'].filter(Boolean).join(' · ').replace(/(via mensagem)( · via mensagem)+/, '$1'), at: now + n, by: S.cfg.user };
        if (a.p.st === '') { r.et[key].st = ''; delete r.et[key].res; }
        mud.add(r); n++;
      }
      for (const r of mud) tocar(r);
      toast(`${n} lançamento(s) gravados em ${mud.size} item(ns)`); S.msgTxt = ''; vMsg();
    };
  };
  $('#mLer').onclick = ler;
  $('#mColar').onclick = async () => { try { $('#mTxt').value = await navigator.clipboard.readText(); ler(); } catch (e) { toast('Toque e segure na caixa e escolha Colar'); $('#mTxt').focus(); } };
  $('#mModelo').onclick = async () => { const t = 'Avanço E&I (uma linha por item):\n' + ex; try { await navigator.clipboard.writeText(t); toast('Exemplo copiado'); } catch (e) { toast('Não consegui copiar'); } };
  if (S.msgTxt) ler();
}

/* ================= PONTOS DE ATENÇÃO =================
   Registro 'aten:…': ref { titulo, texto, prio, tags[], data, manter, criadoPor }; et: tratativas 't_…' {st:'trat'} e resolução 'res' {st:'res'}. */
const PRIO = { 'Alta': ['ALTA', '#c0261b', '#fff5f3'], 'Média': ['MÉDIA', '#c98a00', '#fff8e6'], 'Informativo': ['INFORMATIVO', '#2557d6', '#eef3ff'] };
const ORD_P = { 'Alta': 0, 'Média': 1, 'Informativo': 2 };
const atens = () => [...S.recs.values()].filter(r => r.mod === 'aten' && vivo(r));
function atenInfo(r) {
  const res = r.et && r.et.res && r.et.res.st === 'res' ? r.et.res : null;
  const trats = Object.entries(r.et || {}).filter(([k, x]) => k.startsWith('t_') && x && x.st === 'trat').map(([, x]) => x).sort((a, b) => (a.data || '').localeCompare(b.data || '') || (a.at || 0) - (b.at || 0));
  return { res, trats, data: r.ref.data || hojeDe(r.refAt || Date.now()) };
}
const atenAbertos = () => atens().filter(r => !atenInfo(r).res);
/* Pontos que entram num RDO: abertos até o fim do período (os de "só no dia" apenas na data deles) e os resolvidos dentro do período */
function atenDoPeriodo(p) {
  const fim = fimP(p), ds = diasP(p), ini = ds ? ds[0] : fim;
  return atens().filter(r => {
    const { res, data } = atenInfo(r); if (data > fim) return false;
    if (res && res.data <= fim) return res.data >= ini;
    return r.ref.manter ? true : noDia(data, p);
  }).sort((a, b) => (ORD_P[a.ref.prio] ?? 3) - (ORD_P[b.ref.prio] ?? 3) || atenInfo(a).data.localeCompare(atenInfo(b).data));
}
/* HTML para o e-mail */
function atenCorpo(r, p, F) {
  const { res, trats, data } = atenInfo(r), fim = fimP(p), dias = diasEntre(data, res && res.data <= fim ? res.data : fim);
  const resolv = res && res.data <= fim;
  let h = `<div style="${F}font-size:13px;line-height:1.5">${esc(r.ref.texto || '')}</div>`;
  for (const t of trats.filter(t => (t.data || '') <= fim)) h += `<div style="${F}margin-top:6px;border-left:4px solid #2557d6;background:#eef3ff;padding:5px 9px;font-size:12.5px;line-height:1.45"><b style="color:#2557d6">↻ Tratativa · ${esc(brData(t.data).slice(0, 5))}</b><br>${esc(t.texto || '')}</div>`;
  if (resolv) h += `<div style="${F}margin-top:6px;border-left:4px solid #1f7a3a;background:#e6f4ea;padding:5px 9px;font-size:12.5px;line-height:1.45"><b style="color:#1f7a3a">✅ Resolvido · ${esc(brData(res.data).slice(0, 5))}</b><br>${esc(res.texto || '')}</div>`;
  return { h, dias, resolv, data, res };
}
const selo = (t, c) => `<span style="background:${c};color:#fff;font-size:11px;font-weight:800;border-radius:9px;padding:1px 8px">${t}</span>`;
function atenLinhaGeral(r, p, F, ult) {
  const P = PRIO[r.ref.prio] || PRIO['Média'], c = atenCorpo(r, p, F);
  const quando = c.resolv ? `${brData(c.data).slice(0, 5)} a ${brData(c.res.data).slice(0, 5)} (${c.dias} dia${c.dias === 1 ? '' : 's'})` : c.dias ? `desde ${brData(c.data).slice(0, 5)} (${c.dias} dia${c.dias === 1 ? '' : 's'})` : brData(c.data).slice(0, 5);
  return `<tr><td style="${F}padding:11px 0;${ult ? '' : 'border-bottom:1px solid #f0c9c4;'}font-size:13px;line-height:1.5">${selo(P[0], P[1])}${c.resolv ? ' ' + selo('RESOLVIDO', '#1f7a3a') : ''} <b style="font-size:14px">${esc(r.ref.titulo || '')}</b> <span style="font-size:11px;color:#6b6b66">· ${quando}</span>${c.h}${(r.ref.tags || []).length ? `<div style="${F}font-size:11px;color:#57574f;margin-top:4px">Relacionado: ${r.ref.tags.map(t => '<b>' + esc(t) + '</b>').join(', ')}${c.resolv ? '' : r.ref.manter ? ' · em aberto até ser resolvido' : ''}</div>` : ''}</td></tr>`;
}
function atenInline(r, p, F, outras) {
  const P = PRIO[r.ref.prio] || PRIO['Média'], c = atenCorpo(r, p, F);
  return `<div style="${F}margin-top:6px;border:1.5px solid ${P[1]};border-left:5px solid ${P[1]};background:${P[2]};border-radius:4px;padding:6px 9px;font-size:12.5px;line-height:1.45"><b style="color:${P[1]}">⚠ PONTO DE ATENÇÃO</b> ${selo(P[0], P[1])}${c.resolv ? ' ' + selo('RESOLVIDO', '#1f7a3a') : ''} <b>${esc(r.ref.titulo || '')}</b>${c.h}<div style="${F}font-size:11px;color:#57574f;margin-top:3px">${c.resolv ? '' : c.dias ? `desde ${brData(c.data).slice(0, 5)} (${c.dias} dia${c.dias === 1 ? '' : 's'})` : brData(c.data).slice(0, 5)}${outras.length ? ` · também afeta ${outras.map(esc).join(', ')}` : ''}</div></div>`;
}
function atenBoxGeral(L, p, F, contexto, nInline) {
  if (!L.length) return nInline ? `<p style="${F}font-size:11px;color:#6b6b66;margin:14px 0 0">⚠ ${nInline} ponto(s) de atenção aparecem junto das atividades acima.</p>` : '';
  const ab = L.filter(r => !(atenInfo(r).res && atenInfo(r).res.data <= fimP(p))).length, rs = L.length - ab;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:26px 0 6px;border:2px solid #c0261b;background:#fff5f3"><tr><td style="${F}background:#c0261b;color:#fff;padding:9px 14px;font-size:16px;font-weight:800">⚠ PONTOS DE ATENÇÃO${nInline ? ' GERAIS' : ''} <span style="font-weight:400;font-size:12px;color:#ffd9d4">· ${[ab ? `${ab} em aberto` : '', rs ? `${rs} resolvido(s) ${contexto}` : ''].filter(Boolean).join(' · ')}</span></td></tr><tr><td style="padding:2px 14px 8px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">${L.map((r, i) => atenLinhaGeral(r, p, F, i === L.length - 1)).join('')}</table></td></tr></table>${nInline ? `<p style="${F}font-size:11px;color:#6b6b66;margin:0 0 4px">Os pontos ligados a TAGs com atividade neste RDO aparecem junto da atividade (${nInline}).</p>` : ''}`;
}
/* Distribui os pontos: junto da TAG (a primeira vez completo, depois só a referência) ou no quadro geral */
const tagCasa = (t, tagItem) => { const a = compacto(t), b = compacto(tagItem); return !!a && (a === b || (a.length >= 4 && /[a-z]/.test(a) && /\d/.test(a) && b.endsWith(a))); };
function atenDistrib(L, presentes) {
  const st = { shown: new Map(), inline: new Set() }, P = [...presentes];
  const casaT = (r, t) => (r.ref.tags || []).some(x => tagCasa(x, t));
  const temTag = r => (r.ref.tags || []).length > 0, presente = r => (r.ref.tags || []).some(t => P.some(b => tagCasa(t, b)));
  const geral = L.filter(r => !temTag(r)), orf = L.filter(r => temTag(r) && !presente(r));
  const pick = tag => {
    const o = [];
    for (const r of L) if (!geral.includes(r) && !orf.includes(r) && casaT(r, tag)) {
      if (!st.shown.has(r.id)) { st.shown.set(r.id, tag); st.inline.add(r.id); o.push({ r, first: true, outras: (r.ref.tags || []).filter(t => !tagCasa(t, tag)) }); }
      else o.push({ r, first: false, from: st.shown.get(r.id) });
    }
    return o;
  };
  const naTag = (tag, p, F) => pick(tag).map(x => x.first ? atenInline(x.r, p, F, x.outras) : `<div style="${F}margin-top:4px;font-size:12px;color:${(PRIO[x.r.ref.prio] || PRIO['Média'])[1]}"><b>⚠ Ponto de atenção:</b> ${esc(x.r.ref.titulo || '')} (detalhe em ${esc(x.from)})</div>`).join('');
  const grupos = () => { const g = new Map(); for (const r of orf) { const k = r.ref.tags[0]; if (!g.has(k)) g.set(k, []); g.get(k).push(r); } return g; };
  const orfHTML = (p, F, head) => {
    if (!orf.length) return '';
    let h = head(orf.length);
    for (const [tag, rs] of grupos()) { h += `<p style="${F}font-size:13px;margin:12px 0 0;padding-bottom:3px;border-bottom:1px solid #e3e3de"><b>${esc(tag)}</b> <span style="font-size:12px;color:#6b6b66">· sem avanço no período</span></p>`; for (const r of rs) { st.inline.add(r.id); h += atenInline(r, p, F, (r.ref.tags || []).slice(1)); } }
    return h;
  };
  return { geral, orf, pick, naTag, orfHTML, grupos, st };
}
function adPara(D) {
  const Pp = D.semana ? D.semana.pw : D.p, pres = new Set();
  const junta = X => { if (!X) return; for (const x of [...X.prog.cron, ...X.prog.nd]) if (x.tagApp) pres.add(compacto(x.tagApp)); for (const g of X.grupos || []) for (const i of g.itens) pres.add(compacto(i.tag)); };
  if (D.semana) { junta(D.o.diaDet); junta({ prog: D.semana.prog, grupos: [] }); } else junta(D);
  const AD = atenDistrib(atenDoPeriodo(Pp), pres); AD.p = Pp; return AD;
}
/* Detalhado: o que aparece no RDO é o que foi executado no período (módulos) e as atividades programadas */
let ADX = null;
function adxPara(dia) {
  const X = dadosRDO(dia), pres = new Set();
  for (const x of [...X.prog.cron, ...X.prog.nd]) if (x.tagApp) pres.add(compacto(x.tagApp));
  for (const g of X.grupos || []) for (const i of g.itens) pres.add(compacto(i.tag));
  for (const m of modsAtivos()) for (const v of stats(m, dia).movDia) pres.add(compacto(v.r.ref.tag));
  const AD = atenDistrib(atenDoPeriodo(dia), pres); AD.p = dia; return AD;
}

/* PDF: quadro vermelho "Pontos de atenção", igual ao do e-mail */
/* ================= PDF no estilo do e-mail (peças em comum) ================= */
const C_INK = [20, 20, 20], C_MU = [107, 107, 102], C_SUB = [87, 87, 79], C_LIN = [227, 227, 222];
const rt = (s, o = {}) => String(s == null ? '' : s).split(/(→|↳)/).filter(x => x !== '').map(p => p === '→' ? { ic: 'arr', ...o } : p === '↳' ? { ic: 'hook', ...o } : { t: p, ...o });
const ICW = 3.6;
function pdfIcon(doc, ic, x, y, c) {
  c = c || C_INK; doc.setDrawColor(...c); doc.setFillColor(...c); doc.setLineWidth(0.25);
  if (ic === 'arr') { doc.line(x + .4, y - 1, x + 2.9, y - 1); doc.line(x + 2.9, y - 1, x + 2.1, y - 1.8); doc.line(x + 2.9, y - 1, x + 2.1, y - .2); }
  else if (ic === 'hook') { doc.line(x + .7, y - 2.5, x + .7, y - 1); doc.line(x + .7, y - 1, x + 3, y - 1); doc.line(x + 3, y - 1, x + 2.2, y - 1.8); doc.line(x + 3, y - 1, x + 2.2, y - .2); }
  else if (ic === 'warn') { doc.triangle(x + .1, y - .1, x + 3.1, y - .1, x + 1.6, y - 2.9, 'F'); doc.setFillColor(255, 255, 255); doc.rect(x + 1.45, y - 2.0, .32, 1.1, 'F'); doc.rect(x + 1.45, y - .75, .32, .32, 'F'); }
  else if (ic === 'redo') { doc.setLineWidth(.35); doc.circle(x + 1.6, y - 1.2, 1.1, 'S'); doc.triangle(x + 1.9, y - 2.8, x + 1.9, y - 1.6, x + 3.0, y - 2.2, 'F'); }
  else if (ic === 'ok') { doc.setFillColor(...RGB_OK); doc.roundedRect(x, y - 3, 3.1, 3.1, .6, .6, 'F'); doc.setDrawColor(255, 255, 255); doc.setLineWidth(.4); doc.line(x + .7, y - 1.4, x + 1.4, y - .7); doc.line(x + 1.4, y - .7, x + 2.5, y - 2.3); }
  else if (ic === 'dot') { doc.circle(x + 1.5, y - 1.1, 1.1, 'F'); }
  else if (ic === 'chk') { doc.setLineWidth(.45); doc.line(x + .3, y - 1.3, x + 1.2, y - .4); doc.line(x + 1.2, y - .4, x + 2.8, y - 2.4); }
  else if (ic === 'circ') { doc.setLineWidth(.3); doc.circle(x + 1.5, y - 1.1, .9, 'S'); }
  else if (ic === 'sq') { doc.rect(x, y - 2.5, 2.4, 2.4, 'F'); }
  doc.setDrawColor(20, 20, 20); doc.setLineWidth(0.2);
}
function segsLines(doc, segs, mw, fs) {
  const toks = [];
  for (const g of segs) { if (g.ic || g.pl) { toks.push(g); continue; } for (const p of String(g.t).split(/(\s+)/)) if (p !== '') toks.push({ ...g, t: p }); }
  const L = [[]]; let w = 0;
  for (const k of toks) {
    let kw; if (k.pl) { doc.setFont('helvetica', 'bold'); doc.setFontSize(7); kw = doc.getTextWidth(pdfTxt(k.pl)) + 3.8; } else if (k.ic) kw = k.iw || ICW; else { doc.setFont('helvetica', k.b ? 'bold' : 'normal'); doc.setFontSize(k.fs || fs); kw = doc.getTextWidth(pdfTxt(k.t)); }
    const sp = !k.ic && !k.pl && /^\s+$/.test(k.t);
    if (!sp && w + kw > mw && w > 0) { L.push([]); w = 0; }
    if (sp && w === 0) continue;
    L[L.length - 1].push({ ...k, kw }); w += kw;
  }
  return L;
}
function segsDraw(doc, x, y, line, fs) {
  for (const k of line) { if (k.pl) { doc.setFillColor(...k.bg); doc.roundedRect(x + .6, y - 3.1, k.kw - 1.2, 4, 2, 2, 'F'); doc.setFont('helvetica', 'bold'); doc.setFontSize(7); doc.setTextColor(...k.c); doc.text(pdfTxt(k.pl), x + 2.3, y - .2); } else if (k.ic) pdfIcon(doc, k.ic, x, y, k.c); else { doc.setFont('helvetica', k.b ? 'bold' : 'normal'); doc.setFontSize(k.fs || fs); doc.setTextColor(...(k.c || C_INK)); doc.text(pdfTxt(k.t), x, y); } x += k.kw; }
  doc.setTextColor(...C_INK); doc.setFont('helvetica', 'normal'); return x;
}
const lhOf = fs => fs * 0.3528 * 1.32;
/* linhas: [{ segs, ind, gap }]; y = topo; devolve o novo y */
function pdfLines(doc, y, linhas, o) {
  const fs = o.fs || 8.5, lh = lhOf(fs);
  for (const l of linhas) { const ls = segsLines(doc, l.segs, o.w - (l.ind || 0), fs); for (const ln of ls) { if (y + lh > 284) y = o.nova(); segsDraw(doc, o.x + (l.ind || 0), y + lh * 0.76, ln, fs); y += lh; } if (l.gap) y += l.gap; }
  return y;
}
function pdfH2(doc, y, t, o) {
  if (y > 250) y = o.nova();
  y += 4; const cor = o.cor || C_INK;
  doc.setFillColor(...cor); doc.rect(12, y, 1.5, 6.6, 'F'); doc.setFont('helvetica', 'bold'); doc.setFontSize(13.5); doc.setTextColor(...(o.cTexto ? cor : C_INK)); doc.text(pdfTxt(t), 15.5, y + 5); doc.setTextColor(...C_INK); doc.setFont('helvetica', 'normal');
  return y + 10;
}
function pdfH3(doc, y, t, n, o) {
  if (y > 266) y = o.nova();
  y += 3; doc.setFillColor(...(o.cor || C_INK)); doc.rect(12, y, 1.5, 5.4, 'F'); doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(...C_INK);
  const tt = pdfTxt(t); doc.text(tt, 15.5, y + 4.2); const w = doc.getTextWidth(tt);
  if (n !== '' && n != null) { doc.setFont('helvetica', 'normal'); doc.setTextColor(...C_MU); doc.text(pdfTxt(' · ' + n), 15.5 + w, y + 4.2); }
  doc.setTextColor(...C_INK); return y + 8.8;
}
function pdfNota(doc, y, t, o = {}) { const fs = o.fs || 8, ls = doc.splitTextToSize(pdfTxt(t), 186); doc.setFont('helvetica', 'normal'); doc.setFontSize(fs); doc.setTextColor(...(o.c || C_MU)); for (const l of ls) { if (y > 282) y = o.nova(); doc.text(l, 12, y + 3); y += 3.6; } doc.setTextColor(...C_INK); return y + (o.gap == null ? 2 : o.gap); }
/* Tabela no estilo do e-mail.
   cols: [{ h, w, a:'r' }], rows: [{ cells:[ texto | { lines:[segs], bar:{p,cor}, bold, c } ], after:(y)=>y, bg }] */
function pdfTable(doc, y, o) {
  const M = 12, tw = 186, fs = o.fs || 8.5, pad = 1.9, cols = o.cols;
  const fixed = cols.reduce((n, c) => n + (c.w || 0), 0), flex = cols.filter(c => !c.w).length, fw = flex ? (tw - fixed) / flex : 0, ws = cols.map(c => c.w || fw), xs = []; let ax = M; ws.forEach((w, i) => { xs[i] = ax; ax += w; });
  const head = () => {
    if (o.noHead) return; const hh = 6.6; doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(...(o.hbg ? [255, 255, 255] : C_MU));
    if (o.hbg) { doc.setFillColor(...o.hbg); doc.rect(M, y, tw, hh, 'F'); }
    cols.forEach((c, i) => { if (!c.h) return; const ln = segsLines(doc, rt(c.h, { b: 1, c: o.hbg ? [255, 255, 255] : C_MU, fs: 7.5 }), ws[i], 7.5)[0] || [], wl = ln.reduce((n, k) => n + k.kw, 0); segsDraw(doc, c.a === 'r' ? xs[i] + ws[i] - pad - wl : xs[i] + pad, y + 4.4, ln, 7.5); });
    doc.setTextColor(...C_INK); if (!o.hbg) { doc.setDrawColor(...C_INK); doc.setLineWidth(0.5); doc.line(M, y + hh, M + tw, y + hh); doc.setLineWidth(0.2); } y += hh;
  };
  const norm = (c, i) => { const k = typeof c === 'object' && c ? c : { lines: String(c == null ? '' : c).split('\n').map(t => [{ t }]) }; if (!k.lines) k.lines = [[{ t: '' }]]; return k; };
  const medir = (r) => { let h = 0; const cs = r.cells.map((c0, i) => { const c = norm(c0, i), a = cols[i].a === 'r'; const ls = []; for (const sgs of c.lines) { const base = sgs.map(g => ({ ...g, b: g.b == null ? (c.bold || false) : g.b, c: g.c || c.c })); for (const ln of segsLines(doc, base, ws[i] - 2 * pad, fs)) ls.push(ln); } const lh = lhOf(fs); const ch = Math.max(c.bar ? 3.4 : 0, ls.length * lh) + 2 * pad; if (ch > h) h = ch; return { c, ls, a }; }); return { h, cs }; };
  if (o.rows.length) { const h0 = medir(o.rows[0]).h; if (y + (o.noHead ? 0 : 6.6) + h0 > 282) y = o.nova(); }
  head();
  for (const r of o.rows) {
    const { h, cs } = medir(r);
    if (y + h > 282) { y = o.nova(); head(); }
    if (r.bg) { doc.setFillColor(...r.bg); doc.rect(M, y, tw, h, 'F'); }
    cs.forEach(({ c, ls, a }, i) => {
      if (c.bar && c.bar.parts) { const bw = ws[i] - 2 * pad, bh = c.bar.h || 3; doc.setFillColor(236, 236, 232); doc.rect(xs[i] + pad, y + h / 2 - bh / 2, bw, bh, 'F'); let bx = xs[i] + pad; for (const [pp, cc] of c.bar.parts) { if (pp <= 0) continue; const w1 = bw * Math.min(100, pp) / 100; doc.setFillColor(...cc); doc.rect(bx, y + h / 2 - bh / 2, w1, bh, 'F'); bx += w1; } return; }
      if (c.bar) { const bw = ws[i] - 2 * pad; doc.setFillColor(236, 236, 232); doc.rect(xs[i] + pad, y + h / 2 - 1.5, bw, 3, 'F'); if (c.bar.p > 0) { doc.setFillColor(...c.bar.cor); doc.rect(xs[i] + pad, y + h / 2 - 1.5, Math.max(0.6, bw * Math.min(100, c.bar.p) / 100), 3, 'F'); } return; }
      const lh = lhOf(fs), rb = cs.some(z => z.c.bar); let yy = y + pad + (c.mid || rb ? Math.max(0, (h - 2 * pad - ls.length * lh) / 2) : 0);
      for (const ln of ls) { const wl = ln.reduce((n, k) => n + k.kw, 0); segsDraw(doc, a ? xs[i] + ws[i] - pad - wl : xs[i] + pad, yy + lh * 0.76, ln, fs); yy += lh; }
    });
    doc.setDrawColor(...C_LIN); doc.setLineWidth(0.2); if (o.grid) { doc.setDrawColor(200, 200, 194); doc.rect(M, y, tw, h, 'S'); xs.slice(1).forEach(x1 => doc.line(x1, y, x1, y + h)); } else doc.line(M, y + h, M + tw, y + h); y += h;
    if (r.after) y = r.after(y);
  }
  return y + (o.gap == null ? 3 : o.gap);
}
function pdfBox(doc, y, o) { // caixa com texto: o = { bg, bd, lines:[{segs,ind,gap}], bar, pad }
  const pad = o.pad || 3, w = o.w || 186, x = o.x || 12, fs = o.fs || 8.5, lh = lhOf(fs); let n = 0;
  const pre = o.lines.map(l => ({ ...l, ls: segsLines(doc, l.segs, w - 2 * pad - (l.ind || 0) - (o.bar ? 2 : 0), fs) })); for (const l of pre) n += l.ls.length * lh + (l.gap || 0);
  const h = n + 2 * pad - 1; if (y + h > 284) y = o.nova();
  if (o.bg) { doc.setFillColor(...o.bg); doc.rect(x, y, w, h, 'F'); }
  if (o.bd) { doc.setDrawColor(...o.bd); doc.setLineWidth(o.lw || .3); doc.rect(x, y, w, h, 'S'); }
  if (o.bar) { doc.setFillColor(...o.bar); doc.rect(x, y, 1.4, h, 'F'); }
  let yy = y + pad - .3; for (const l of pre) { for (const ln of l.ls) { segsDraw(doc, x + pad + (o.bar ? 2 : 0) + (l.ind || 0), yy + lh * .76, ln, fs); yy += lh; } yy += l.gap || 0; }
  doc.setLineWidth(.2); doc.setDrawColor(20, 20, 20); return y + h;
}
function pdfFaixaD(doc, y, t, o) { if (y > 246) y = o.nova(); return pdfFaixa(doc, y + 2, t); }
function pdfKpi2(doc, y, a, nota, nova) {
  if (y > 255) y = nova();
  doc.setFillColor(243, 246, 251); doc.setDrawColor(223, 230, 242); doc.setLineWidth(0.2); doc.rect(12, y, 186, 15, 'FD');
  pdfSegs(doc, 15, y + 4.6, [{ t: `AVANÇO ${a.g.toUpperCase()} · PROGRAMAÇÃO`, b: 1, fs: 7, c: C_MU }]);
  pdfSegs(doc, 15, y + 11.6, [{ t: 'dia', fs: 9 }, { t: fmt(a.dia, 1) + '%', b: 1, fs: 14, c: [30, 90, 168], sp: 4 }, { t: 'acumulado', fs: 9 }, { t: fmt(a.acum, 1) + '%', b: 1, fs: 14, c: [30, 90, 168] }]);
  y += 17.5; if (nota) y = pdfNota(doc, y, nota, { nova, gap: 2 }); return y;
}
/* Ponto de atenção sob a atividade: igual ao quadro do e-mail */
function pdfAtenBox2(doc, y, r, p, nova, outras, x0 = 12, ind = 0) {
  const P = PRIO[r.ref.prio] || PRIO['Média'], c = atenCorpo(r, p, ''), inf = atenInfo(r), fim = fimP(p), pc = rgbH(P[1]), bg = rgbH(P[2]);
  const fs = 8.5, lh = lhOf(fs), X = x0 + ind, W = 198 - X, tw = W - 9;
  const pill = (t, cor) => ({ pill: t, cor }); // desenhado manualmente
  const L = [];
  const hdr = [{ ic: 'warn', c: pc }, { t: ' PONTO DE ATENÇÃO ', b: 1, c: pc }, { pl: P[0], cor: pc }, ...(c.resolv ? [{ pl: 'RESOLVIDO', cor: RGB_OK }] : []), { t: ' ' + (r.ref.titulo || ''), b: 1 }];
  L.push({ k: 'h', segs: hdr });
  if (r.ref.texto) L.push({ k: 't', segs: [{ t: r.ref.texto }] });
  for (const t of inf.trats.filter(t => (t.data || '') <= fim)) L.push({ k: 'b', cor: [37, 87, 214], bg: [236, 242, 255], ic: 'redo', rot: `Tratativa · ${brData(t.data).slice(0, 5)}`, tx: t.texto || '' });
  if (c.resolv) L.push({ k: 'b', cor: RGB_OK, bg: [230, 244, 234], ic: 'ok', rot: `Resolvido · ${brData(inf.res.data).slice(0, 5)}`, tx: inf.res.texto || '' });
  const rod = [c.resolv ? '' : c.dias ? `desde ${brData(c.data).slice(0, 5)} (${c.dias} dia${c.dias === 1 ? '' : 's'})` : brData(c.data).slice(0, 5), (outras || []).length ? `também afeta ${outras.join(', ')}` : ''].filter(Boolean).join(' · ');
  // altura
  let h = 5; const meds = L.map(l => {
    if (l.k === 'h') { const ls = segsLines(doc, l.segs.map(g => g.pl ? { t: g.pl + '   ', b: 1, fs: 7 } : g), tw, fs); return { l, ls, h: ls.length * lh }; }
    if (l.k === 't') { const ls = segsLines(doc, l.segs, tw, fs); return { l, ls, h: ls.length * lh + .6 }; }
    const ls = segsLines(doc, [{ t: l.tx }], tw - 6, fs); return { l, ls, h: lh + ls.length * lh + 3.2 };
  });
  for (const m of meds) h += m.h; if (rod) h += 4.2;
  if (y + h > 284) y = nova();
  doc.setFillColor(...bg); doc.setDrawColor(...pc); doc.setLineWidth(.4); doc.roundedRect(X, y, W, h, 1.2, 1.2, 'FD'); doc.setFillColor(...pc); doc.rect(X, y + .8, 1.6, h - 1.6, 'F');
  let yy = y + 3;
  for (const m of meds) {
    const l = m.l;
    if (l.k === 'h') { let xx = X + 4.2; const yb = yy + lh * .76; for (const g of l.segs) { if (g.ic) { pdfIcon(doc, g.ic, xx, yb, g.c); xx += 3.6; } else if (g.pl) { doc.setFont('helvetica', 'bold'); doc.setFontSize(7); const pw = doc.getTextWidth(pdfTxt(g.pl)) + 3.6; doc.setFillColor(...g.cor); doc.roundedRect(xx, yb - 3.3, pw, 4.2, 2.1, 2.1, 'F'); doc.setTextColor(255, 255, 255); doc.text(pdfTxt(g.pl), xx + 1.8, yb - .1); doc.setTextColor(...C_INK); xx += pw + 1.4; } else { doc.setFont('helvetica', g.b ? 'bold' : 'normal'); doc.setFontSize(fs); doc.setTextColor(...(g.c || C_INK)); doc.text(pdfTxt(g.t), xx, yb); xx += doc.getTextWidth(pdfTxt(g.t)); } } doc.setTextColor(...C_INK); yy += lh; }
    else if (l.k === 't') { for (const ln of m.ls) { segsDraw(doc, X + 4.2, yy + lh * .76, ln, fs); yy += lh; } yy += .6; }
    else { const bh = m.h - 1; doc.setFillColor(...l.bg); doc.rect(X + 4.2, yy, tw, bh, 'F'); doc.setFillColor(...l.cor); doc.rect(X + 4.2, yy, .9, bh, 'F'); pdfIcon(doc, l.ic, X + 6.5, yy + lh * .76 + 1.1, l.cor); doc.setFont('helvetica', 'bold'); doc.setFontSize(fs); doc.setTextColor(...l.cor); doc.text(pdfTxt(l.rot), X + 10.6, yy + lh * .76 + 1.1); doc.setTextColor(...C_INK); let y2 = yy + lh + 1.2; for (const ln of m.ls) { segsDraw(doc, X + 6.5, y2 + lh * .76, ln, fs); y2 += lh; } yy += m.h; }
  }
  if (rod) { doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...C_SUB); doc.text(pdfTxt(rod), X + 4.2, yy + 1.6); doc.setTextColor(...C_INK); }
  doc.setLineWidth(.2); doc.setDrawColor(20, 20, 20); return y + h + 3;
}
/* ---- itens: lista de atividades não programadas e cartão de item (como no e-mail) ---- */
const segsDe = (t, o = {}) => rt(t, o);
function npSegs(l) { // linha de npLinhas(it,'↳')
  { const m = /^(.*) §(ok|and)§(.*)$/.exec(l); if (m) return { ind: 3, segs: [{ ic: 'dot', c: C_INK, iw: 4.4 }, { t: m[1], c: C_INK }, { t: ' — ', c: C_MU }, { t: m[3], b: 1, c: m[2] === 'ok' ? RGB_OK : [154, 106, 0] }] }; }
  if (l.startsWith('↳')) return { ind: 8, segs: [{ ic: 'hook', c: C_SUB }, { t: ' ' + l.slice(1).trim(), c: C_SUB }] };
  const m = l.match(/^(Etapas? (?:concluídas?|em andamento)|Pendência|Cabo):(.*)$/);
  return { ind: 0, segs: m ? [{ t: m[1] + ':', c: C_SUB }, ...rt(m[2], { c: C_SUB })] : rt(l, { c: C_SUB }) };
}
function pdfNP2(doc, MX, y, AD, nova) {
  const o = { x: 12, w: 186, nova };
  for (const g of MX.np) {
    if (y > 258) y = nova();
    y += 3; doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(...C_INK); const nm = pdfTxt(g.nome); doc.text(nm, 12, y + 3.4);
    const w0 = doc.getTextWidth(nm); doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...C_MU); doc.text(pdfTxt(` · ${g.itens.length} ${g.itens.length === 1 ? 'item' : 'itens'}${g.ref ? ' · ref. ' + g.ref : ''}`), 12 + w0, y + 3.4);
    doc.setDrawColor(...C_LIN); doc.setLineWidth(.2); doc.line(12, y + 5.2, 198, y + 5.2); y += 6.5; doc.setTextColor(...C_INK);
    for (const it of g.itens) {
      if (y > 270) y = nova();
      y = pdfLines(doc, y + 1.2, [{ segs: [{ t: it.tag, b: 1, fs: 9.5 }, ...(it.desc ? rt(' · ' + it.desc, { c: C_MU, fs: 8 }) : []), ...(it.refI ? rt(' · ref. ' + it.refI, { c: C_MU, fs: 7.5 }) : [])] }], o);
      y = pdfLines(doc, y, npLinhas(it, '↳').map(npSegs), o);
      if (AD) y = pdfAtenTag(doc, y + .5, AD, it.tag, nova, 12, 210, 0);
    }
  }
  if (MX.man.length) {
    y += 3; doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(...C_INK); doc.text('Lançamentos manuais', 12, y + 3.4); doc.setDrawColor(...C_LIN); doc.line(12, y + 5.2, 198, y + 5.2); y += 6.5;
    for (const x of MX.man) y = pdfLines(doc, y + 1.2, [{ segs: [{ t: x.l, b: 1, fs: 9.5 }, { t: ` · ${x.q} ${x.un || ''}${x.sub ? ' · ' + x.sub : ''}`, c: C_MU, fs: 8 }] }], o);
  }
  return y + 2;
}
function pdfCardIt(doc, y, it, cor, ref, rest, AD, nova) {
  const fs = 8.5, X = 16, w = 178, lh = lhOf(fs), conc = it.conc.map(x => x.l).join(', ');
  const L = [{ segs: [{ t: it.tag, b: 1, fs: 9.5 }, ...rt((it.desc ? ' · ' + it.desc : '') + ((ref ? it.pref : it.refI) ? ' · ref. ' + (ref ? it.pref : it.refI) : ''), { c: C_MU, fs: 7.5 })], w: w - 26 }];
  for (const x of etLin(it, false)) { L.push({ ind: 3, segs: [{ ic: 'dot', c: C_INK, iw: 4.4 }, { t: x.lb }, { t: ' — ', c: C_MU }, { t: x.s, b: 1, c: x.st === 'ok' ? RGB_OK : [154, 106, 0] }] }); if (x.obs) L.push({ ind: 8, segs: [{ ic: 'hook', c: C_SUB }, { t: ' ' + x.obs, c: C_SUB }] }); }
  if (it.pend.length) L.push({ segs: [{ ic: 'warn', c: RGB_NAO }, { t: ' Pendência:', b: 1, c: RGB_NAO }, { t: ' ' + it.pend.join('; ') }] });
  if (it.cabo) L.push({ segs: [{ t: 'Cabo:', b: 1, c: C_SUB, fs: 8 }, { t: ' ' + it.cabo, c: C_SUB, fs: 8 }] });
  if (rest && it.rest.length) L.push({ segs: [{ t: 'Pendente (a definir com a contratada):', b: 1, c: C_MU, fs: 8 }, { t: ' ' + it.rest.join(', '), c: C_MU, fs: 8 }] });
  let h = 3.4; for (const l of L) h += segsLines(doc, l.segs, (l.w || w) - (l.ind || 0), fs).length * lh + (l.gap || 0);
  if (y + h > 282) y = nova();
  doc.setFillColor(...cor); doc.rect(X, y, 1.1, h, 'F'); doc.setDrawColor(...C_LIN); doc.setLineWidth(.2); doc.line(X + 1.1, y + h, 198, y + h);
  const ok = it.ok; doc.setFont('helvetica', ok ? 'bold' : 'normal'); doc.setFontSize(8); doc.setTextColor(...(ok ? RGB_OK : C_MU)); doc.text(pdfTxt(it.st), 197, y + 4.7, { align: 'right' }); doc.setTextColor(...C_INK);
  pdfLines(doc, y + 1.8, L.map(l => ({ ...l, segs: l.segs })), { x: X + 4, w: w - 4, nova: () => y, fs });
  y += h + 1; if (AD) y = pdfAtenTag(doc, y, AD, it.tag, nova, 12, 210, 8); return y + 2;
}
/* Pontos de atenção: referência curta, orfãos e quadro geral */
function pdfAtenTag(doc, y, AD, tag, nova, M = 12, W = 210, ind = 3, rotulo = false) {
  if (!AD) return y;
  const pk = AD.pick(tag); if (!pk.length) return y;
  if (rotulo) { if (y > 270) y = nova(); doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor(...C_INK); doc.text(pdfTxt(tag), M + ind, y + 3); y += 4.6; }
  for (const x of pk) {
    if (x.first) y = pdfAtenBox2(doc, y + 1, x.r, AD.p, nova, x.outras, M, ind);
    else { const cor = rgbH((PRIO[x.r.ref.prio] || PRIO['Média'])[1]); y = pdfLines(doc, y + 1, [{ segs: [{ ic: 'warn', c: cor }, { t: ' Ponto de atenção:', b: 1, c: cor }, { t: ` ${x.r.ref.titulo || ''} (detalhe em ${x.from})`, c: cor }] }], { x: M + ind, w: 186 - ind, nova, fs: 8.5 }) + 1; }
  }
  return y;
}
function pdfAtenOrf(doc, y, AD, nova) {
  if (!AD || !AD.orf.length) return y;
  y = pdfH3(doc, y, 'Atividades não programadas · com ponto de atenção', AD.orf.length, { nova });
  for (const [tag, rs] of AD.grupos()) {
    if (y > 262) y = nova();
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(...C_INK); const tt = pdfTxt(tag); doc.text(tt, 12, y + 3.4); const w0 = doc.getTextWidth(tt); doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...C_MU); doc.text('· sem avanço no período', 12 + w0 + 1.4, y + 3.4); doc.setTextColor(...C_INK);
    doc.setDrawColor(...C_LIN); doc.line(12, y + 5.2, 198, y + 5.2); y += 6.2;
    for (const r of rs) { AD.st.inline.add(r.id); y = pdfAtenBox2(doc, y + 1, r, AD.p, nova, (r.ref.tags || []).slice(1), 12, 0); }
  }
  return y;
}
function pdfAtenGeral(doc, y, L, p, nova, nInline) {
  const fim = fimP(p), x = 12, w = 186, RED = [192, 38, 27];
  const ab = L.filter(r => !(atenInfo(r).res && atenInfo(r).res.data <= fim)).length, rs = L.length - ab;
  const cab = () => { doc.setFillColor(...RED); doc.rect(x, y, w, 9.4, 'F'); pdfIcon(doc, 'warn', x + 3.5, y + 6.8, [255, 255, 255]); doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(255, 255, 255); const t = pdfTxt(`PONTOS DE ATENÇÃO${nInline ? ' GERAIS' : ''}`); doc.text(t, x + 8, y + 6.4); const w1 = doc.getTextWidth(t); doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(255, 217, 212); doc.text(pdfTxt(` · ${[ab ? `${ab} em aberto` : '', rs ? `${rs} resolvido(s) ${ehPer(p) ? 'no período' : 'hoje'}` : ''].filter(Boolean).join(' · ')}`), x + 8 + w1, y + 6.4); doc.setTextColor(...C_INK); y += 9.4; };
  const lados = (y0, h) => { doc.setDrawColor(...RED); doc.setLineWidth(.6); doc.line(x, y0, x, y0 + h); doc.line(x + w, y0, x + w, y0 + h); };
  const base = () => { doc.setDrawColor(...RED); doc.setLineWidth(.6); doc.line(x, y, x + w, y); };
  if (y > 244) y = nova();
  y += 3; cab();
  L.forEach((r, k) => {
    const P = PRIO[r.ref.prio] || PRIO['Média'], c = atenInfo(r), cc = atenCorpo(r, p, ''), pc = rgbH(P[1]), fs = 8.5, lh = lhOf(fs), tw = w - 10;
    const quando = cc.resolv ? `${brData(cc.data).slice(0, 5)} a ${brData(cc.res.data).slice(0, 5)} (${cc.dias} dia${cc.dias === 1 ? '' : 's'})` : cc.dias ? `desde ${brData(cc.data).slice(0, 5)} (${cc.dias} dia${cc.dias === 1 ? '' : 's'})` : brData(cc.data).slice(0, 5);
    const tx = segsLines(doc, [{ t: r.ref.texto || '' }], tw, fs), bl = [];
    for (const t of c.trats.filter(t => (t.data || '') <= fim)) bl.push({ cor: [37, 87, 214], bg: [236, 242, 255], ic: 'redo', rot: `Tratativa · ${brData(t.data).slice(0, 5)}`, ls: segsLines(doc, [{ t: t.texto || '' }], tw - 5, fs) });
    if (cc.resolv) bl.push({ cor: RGB_OK, bg: [230, 244, 234], ic: 'ok', rot: `Resolvido · ${brData(cc.res.data).slice(0, 5)}`, ls: segsLines(doc, [{ t: cc.res.texto || '' }], tw - 5, fs) });
    const h = 8.5 + tx.length * lh + (tx.length ? 1 : 0) + bl.reduce((n, b) => n + lh + b.ls.length * lh + 3, 0) + 2;
    let quebra = false; if (y + h > 282) { base(); y = nova(); quebra = true; }
    doc.setFillColor(255, 245, 243); doc.rect(x, y, w, h, 'F'); lados(y, h); if (quebra) base();
    if (k && !quebra) { doc.setDrawColor(240, 201, 196); doc.setLineWidth(.25); doc.line(x + 4, y, x + w - 4, y); }
    let yy = y + 5.6, xx = x + 5;
    const pill = (t, cor) => { doc.setFont('helvetica', 'bold'); doc.setFontSize(7); const pw = doc.getTextWidth(t) + 4; doc.setFillColor(...cor); doc.roundedRect(xx, yy - 3.4, pw, 4.6, 2.3, 2.3, 'F'); doc.setTextColor(255, 255, 255); doc.text(t, xx + 2, yy); xx += pw + 1.6; };
    pill(pdfTxt(P[0]), pc); if (cc.resolv) pill('RESOLVIDO', RGB_OK);
    doc.setTextColor(...C_INK); doc.setFont('helvetica', 'bold'); doc.setFontSize(10); const tt = pdfTxt(r.ref.titulo || ''); doc.text(tt, xx, yy); xx += doc.getTextWidth(tt) + 1.5;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...C_MU); doc.text(pdfTxt('· ' + quando), xx, yy); doc.setTextColor(...C_INK);
    yy += 2.6; for (const ln of tx) { segsDraw(doc, x + 5, yy + lh * .76, ln, fs); yy += lh; } if (tx.length) yy += 1;
    for (const b of bl) { const bh = lh + b.ls.length * lh + 2.4; doc.setFillColor(...b.bg); doc.rect(x + 5, yy, tw, bh, 'F'); doc.setFillColor(...b.cor); doc.rect(x + 5, yy, .9, bh, 'F'); pdfIcon(doc, b.ic, x + 7.4, yy + lh * .76 + .9, b.cor); doc.setFont('helvetica', 'bold'); doc.setFontSize(fs); doc.setTextColor(...b.cor); doc.text(pdfTxt(b.rot), x + 11.6, yy + lh * .76 + .9); doc.setTextColor(...C_INK); let y2 = yy + lh + 1; for (const ln of b.ls) { segsDraw(doc, x + 7.4, y2 + lh * .76, ln, fs); y2 += lh; } yy += bh + 2.2; }
    y += h;
  });
  base(); y += 3; doc.setLineWidth(.2); doc.setDrawColor(20, 20, 20);
  if (nInline) y = pdfNota(doc, y, `Os pontos ligados a TAGs com atividade neste RDO aparecem junto da atividade (${nInline}).`, { nova, fs: 7.5 });
  return y + 2;
}
/* Panorama / testes no estilo do e-mail */
function pdfRoscasE(doc, L, y, nova) {
  const cw = 93, fs = 8.5, lh = lhOf(fs);
  for (let i = 0; i < L.length; i += 2) {
    const par = L.slice(i, i + 2), full = par.length === 1;
    const ww = full ? 186 : cw - 1.5, fl = par.map(g => segsLines(doc, exSegs(g.ex), ww - 6, 8.5).length), hF = Math.max(...fl) * lh + 4.4, hC = 8.8 + 26 + hF;
    if (y + hC > 284) y = nova();
    par.forEach((g, k) => {
      const x = 12 + k * cw, cor = rgbH(g.cor), w = full ? 186 : cw - 1.5;
      doc.setDrawColor(...C_LIN); doc.setLineWidth(.25); doc.rect(x, y, w, hC, 'S'); doc.setFillColor(...cor); doc.rect(x, y, w, 1.1, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(...cor); doc.text(pdfTxt(g.nome), x + 4, y + 6.8); doc.setTextColor(...C_INK);
      try { doc.addImage(roscaPNG(g.sit, 180, g.rot || 'concluído'), 'PNG', x + 3, y + 9, 23, 23); } catch (e) {}
      let yl = y + 13.2; for (const [c, n, l] of linhasRosca(g)) { pdfIcon(doc, 'sq', x + 29, yl + .4, rgbH(c)); doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.text(String(n), x + 32.4, yl); const nw = doc.getTextWidth(String(n)); doc.setFont('helvetica', 'normal'); doc.text(pdfTxt(' ' + l), x + 32.4 + nw, yl); yl += 3.9; }
      doc.setFontSize(8.5); doc.setTextColor(...C_MU); doc.text(pdfTxt(`${g.tot} ${g.etp ? 'etapas' : 'no total'}`), x + 29, yl); doc.setTextColor(...C_INK);
      const yf = y + 8.8 + 26; doc.setDrawColor(...C_LIN); doc.line(x, yf, x + w, yf);
      const ls = segsLines(doc, exSegs(g.ex), w - 6, 8.5); ls.forEach((ln, j) => segsDraw(doc, x + 3, yf + 3.8 + j * lh, ln, 8.5));
    });
    y += hC + 2.5;
  }
  return y;
}
function pdfTabTestesE(doc, g, y, nova) {
  const co = c => rgbH(c);
  return pdfTable(doc, y, { nova, cols: [{ h: 'Teste' }, { h: 'Aprov.', a: 'r', w: 20 }, { h: 'Em análise', a: 'r', w: 24 }, { h: 'Reprov.', a: 'r', w: 20 }, { h: 'A executar', a: 'r', w: 24 }, { h: '%', a: 'r', w: 16 }], rows: g.T.map(t => ({ cells: [t.l, { lines: [[{ t: String(t.aprov), c: co(COR.ok) }]] }, { lines: [[{ t: String(t.anal), c: co(COR.and) }]] }, { lines: [[{ t: t.reprov ? String(t.reprov) : '–', c: co(COR.fail), b: !!t.reprov }]] }, String(t.pend), Math.round(pct(t.aprov, t.tot)) + '%'] })) });
}
function pdfCurvaE(doc, y, C, nova) {
  const ult = [...C.pts].reverse().find(x => x.pR != null), pr = ult ? ult.pR : 0;
  y = pdfH2(doc, y, 'Curva S · programado × executado', { nova });
  y = pdfLines(doc, y - 3, [{ segs: [{ t: C.porSem.map(x => x.rot).join(', ') + ': executado ' }, { t: Math.round(pr) + '%', b: 1, c: [37, 87, 214] }, { t: ` do programado (${C.tot} atividades-dia programadas)` }] }], { x: 12, w: 186, nova, fs: 9 }) + 1;
  const h = 186 * 0.4; if (y + h > 280) y = nova();
  try { doc.addImage(curvaPNG(C), 'PNG', 12, y, 186, h); doc.setDrawColor(...C_LIN); doc.rect(12, y, 186, h, 'S'); } catch (e) {} y += h + 2;
  doc.setDrawColor(37, 87, 214); doc.setLineWidth(.6); doc.line(12, y + 2, 15.5, y + 2); doc.setDrawColor(154, 154, 147); doc.setLineDash([1, .8], 0); doc.line(70, y + 2, 73.5, y + 2); doc.setLineDash([]); doc.setLineWidth(.2); doc.setDrawColor(20, 20, 20);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...C_MU); doc.text('Executado acumulado', 17, y + 3); doc.text('Programado acumulado (soma do programado por dia)', 75, y + 3); doc.setTextColor(...C_INK); y += 5.5;
  y = pdfTable(doc, y, { nova, cols: [{ h: 'Semana' }, { h: 'Programado (ativ.-dia)', a: 'r' }, { h: 'Executado (equiv.)', a: 'r' }, { h: 'Aderência', a: 'r' }], rows: C.porSem.map(x => ({ cells: [{ lines: [[{ t: x.rot, b: 1 }]] }, String(x.p), fmt(x.r, 1), { lines: [[{ t: x.p ? Math.round(x.r / x.p * 100) + '%' : '—', b: 1 }]] }] })), gap: 1 });
  return pdfNota(doc, y, 'Cada atividade programada em um dia vale 1 ponto; o executado vale a fração atendida (ex.: 3 de 4 m = 0,75).', { nova, fs: 7.5 });
}
function pdfPendE(doc, y, L, nova) {
  const PC = { 'Alta': RGB_NAO, 'Média': RGB_PARC, 'Baixa': C_MU };
  y = pdfH2(doc, y, `Pendências em aberto · ${L.length}`, { nova, cor: RGB_NAO });
  return pdfTable(doc, y - 3, { nova, cols: [{ h: 'TAG', w: 38 }, { h: 'Pendência' }, { h: 'Desde', w: 24 }], rows: L.map(x => ({ cells: [{ lines: [[{ t: x.tag || '—', b: 1 }]] }, { lines: [[{ ic: 'dot', c: PC[x.prio] || C_MU, iw: 3.4 }, { t: x.tit }], ...(x.cat ? [[{ t: x.cat, c: C_MU, fs: 7.5 }]] : [])] }, brData(x.desde)] })) });
}
const exSegs = t => String(t || '').split(/(✓|○)/).filter(x => x !== '').map(p => p === '✓' ? { ic: 'chk', c: RGB_OK, iw: 3.4 } : p === '○' ? { ic: 'circ', c: C_MU, iw: 3.4 } : { t: p });
const stCorP = st => st === 'ok' ? RGB_OK : st === 'parc' ? RGB_PARC : st === 'nao' ? RGB_NAO : C_MU;
/* Linhas das tabelas de programação (iguais às do e-mail) */
function pdfProgRows(L, sem, MX, AD, nova) {
  return L.map(x => {
    const mot = [155, 28, 18], act = [[{ t: x.l }, ...(x.per ? [x.prio === 'O' ? { pl: 'Oport.', bg: [255, 243, 196], c: [122, 92, 0] } : (x.prio === 'F' || x.prio === 'M' ? null : { pl: 'Princ.', bg: [253, 227, 214], c: [168, 70, 28] })].filter(Boolean) : [])]];
    if (x.mot) act.push([{ t: 'Motivo:', b: 1, c: [138, 28, 18], fs: 8 }, { t: ' ' + x.mot, c: [138, 28, 18], fs: 8 }]);
    for (const l of detLinhas(x)) act.push(detSegs(l));
    const prog = x.per ? (x.meta ? { lines: [[{ t: fm(x.meta) }], [{ t: 'meta do período', c: C_MU, fs: 6.5 }]] } : '—') : fm(x.prev);
    return { cells: [{ lines: act }, prog, { lines: [[{ t: fm(x.real), b: 1 }]] }, x.un || '', { lines: [[{ t: x.txt, b: 1, c: stCorP(x.st) }]] }],
      after: y => { if (x.tagApp) y = pdfAtenTag(doc_, y, AD, x.tagApp, nova, 12, 210, 3); if (MX && MX.by.has(x.i)) for (const o of MX.by.get(x.i)) y = pdfCardIt(doc_, y + 1, o.it, rgbH(o.g.cor), true, x.fonte === 'mont:instr', AD, nova); return y; } };
  });
}
let doc_ = null;
function pdfTabProg(doc, y, L0, sem, MX, AD, nova) {
  doc_ = doc; const cmp = x => x.per && x.prio === 'O' && x.st === 'nao', L = L0.filter(x => !cmp(x)), K = L0.filter(cmp);
  if (L.length) y = pdfTable(doc, y, { nova, cols: [{ h: 'Atividade' }, { h: sem ? 'Prog. sem.' : 'Prog.', a: 'r', w: 24 }, { h: sem ? 'Real sem.' : 'Real', a: 'r', w: 20 }, { h: 'Un', w: 14 }, { h: 'Situação', w: 30 }], rows: pdfProgRows(L, sem, MX, AD, nova), gap: 2 });
  if (K.length) y = pdfLines(doc, y + 1, [{ segs: [{ t: `Oportunidades sem avanço (${K.length}):`, b: 1, c: C_MU }, { t: ' ' + K.map(x => x.l + (x.mot ? ' — ' + x.mot : '')).join(' · '), c: C_MU }] }], { x: 12, w: 186, nova, fs: 8.5 }) + 2;
  return y;
}
function pdfTabFora(doc, y, L, nova) {
  return pdfTable(doc, y, { nova, cols: [{ h: 'Atividade' }, { h: 'Real', a: 'r', w: 22 }, { h: 'Un', w: 16 }, { h: 'Origem', w: 40 }], rows: L.map(x => ({ cells: [{ lines: [[{ t: x.l }], ...(x.sub ? [[{ t: x.sub, c: C_MU, fs: 7.5 }]] : [])] }, { lines: [[{ t: String(x.q), b: 1 }]] }, x.un || '', { lines: [[{ t: x.origem || '', c: C_MU }]] }] })) });
}
/* Programado × executado de um dia (idêntico ao blocoAtiv do e-mail enxuto) */
function pdfBlocoAtiv(doc, y, X, ctx, D, AD, nova, sem) {
  doc_ = doc; const pr = X.prog, rot = X.semRot || D.semRot, MX = mesclaAv(X), semAv = L => L.length && L.every(x => !(nn(x.real) > 0)) ? ' · sem avanço' : '';
  const vaz = t => pdfNota(doc, y, t, { nova, fs: 9, c: C_MU, gap: 3 });
  const nF = MX ? MX.n : X.fora.length, fora = () => MX ? pdfNP2(doc, MX, y, AD, nova) : pdfTabFora(doc, y, X.fora, nova);
  if ((X.outras || []).length) y = pdfH2(doc, y, 'ATIVIDADES – E&I', { nova, cor: [30, 90, 168], cTexto: 1 }) - 3;
  if (pr.cron.length || pr.nd.length) {
    if (!sem && pr.ader.n) { if (y > 258) y = nova(); y = pdfAder(doc, y + 1, pr.ader, pr.email ? 'da contratada' : rot, ctx); }
    if (pr.motG) y = pdfLines(doc, y, [{ segs: [{ t: 'Motivo das não atendidas:', b: 1, c: [138, 28, 18] }, { t: ' ' + pr.motG, c: [138, 28, 18] }] }], { x: 12, w: 186, nova, fs: 9 }) + 2;
    y = pdfH3(doc, y, pr.email ? 'Atividade principal' : `Programadas ${rot} · itens do cronograma`, pr.cron.length + semAv(pr.cron), { nova });
    y = pr.cron.length ? pdfTabProg(doc, y, pr.cron, sem, MX, AD, nova) : vaz(`Nenhuma atividade de E&I programada ${ctx}.`);
    y = pdfH3(doc, y, pr.email ? 'Se houver oportunidade' : `Programadas ${rot} · não detalhadas no cronograma`, pr.nd.length + semAv(pr.nd), { nova });
    y = pr.nd.length ? pdfTabProg(doc, y, pr.nd, sem, MX, AD, nova) : vaz(pr.email ? `Nenhuma atividade de E&I por oportunidade ${ctx}.` : `Nenhuma atividade não detalhada programada ${ctx}.`);
    y = pdfH3(doc, y, 'Atividades não programadas', nF, { nova });
    y = nF ? fora() : vaz('Sem avanço de atividades fora da programação.');
  } else {
    y = pdfBox(doc, y + 2, { nova, bg: [255, 248, 197], bd: [233, 217, 133], lines: [{ segs: [{ t: temProgE(sem, X, D) ? `Nenhuma atividade de E&I programada para ${sem ? 'esta semana' : ehPer(X.p || D.p) ? 'este período' : 'este dia'}.` : `Programação semanal não importada para ${sem ? 'esta semana' : ehPer(X.p || D.p) ? 'este período' : 'este dia'}.`, b: 1 }, { t: ' O avanço abaixo foi registrado sem comparação com o programado.' }] }] }) + 2;
    y = pdfH3(doc, y, 'E&I executado (sem programação)', nF, { nova });
    y = nF ? fora() : vaz(`Nenhum avanço registrado ${sem ? 'na semana' : nd(X.p || D.p)}.`);
  }
  return y;
}
function pdfNPOut(doc, y, G, nova) {
  if (!(G.NP || []).length) return y;
  y = pdfLines(doc, y + 2, [{ segs: [{ t: `Atividades não programadas (${G.g}) · ${G.NP.length}`, b: 1, fs: 10 }] }], { x: 12, w: 186, nova, fs: 10 });
  return pdfTable(doc, y, { nova, cols: [{ h: 'Atividade' }, { h: 'Qtd', a: 'r', w: 28 }, { h: 'Avanço', w: 34 }], rows: G.NP.map(x => { const ls = [[{ t: x.l }]]; if (x.obs) ls.push([{ t: x.obs, c: C_MU, fs: 7.5 }]); return { cells: [{ lines: ls }, x.qt, { lines: [[{ t: x.av, b: 1, c: stCorP(x.st) }]] }] }; }) });
}
function pdfOutras(doc, y, X, AD, nova) {
  for (const G of X.outras || []) {
    y = pdfH2(doc, y, `ATIVIDADES – ${G.g}`.toUpperCase(), { nova, cor: [122, 122, 114], cTexto: 1 }) - 3;
    if (G.ader.n) y = pdfLines(doc, y, [{ segs: [{ t: `${G.ader.ok} atendida(s) · ${G.ader.parc} parcial(is) · ${G.ader.nao} não atendida(s)`, c: C_MU }] }], { x: 12, w: 186, nova, fs: 9 }) + 1;
    if (G.L.length) y = pdfTabProg(doc, y, G.L, false, null, AD, nova);
    y = pdfNPOut(doc, y, G, nova);
  }
  return y;
}
/* Cabeçalho da 1ª página, igual ao do e-mail */
function pdfCab1(doc, D, titulo, sub, emit, linha3, linhaCor) {
  const lg = logoRDO(), M = 12; let y = 12;
  if (lg) { try { const h = 14, w = h * lg.w / lg.h; doc.addImage(lg.src, lg.src.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG', M, y - 2, w, h); } catch (e) {} }
  const x0 = lg ? M + 30 : M; let yy = y + 3.2;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(13.5); doc.setTextColor(...C_INK); doc.text(pdfTxt(titulo), x0, yy); yy += 5.4;
  doc.setFontSize(10.5); doc.text(pdfTxt(sub), x0, yy); yy += 4.4;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...C_MU);
  if (emit) { doc.text(pdfTxt(emit), x0, yy); yy += 4; }
  if (linha3 && linha3.length) { let xx = x0; doc.setFontSize(8.8); doc.setTextColor(87, 87, 79); linha3.forEach((s, i) => { if (i) { doc.setFont('helvetica', 'normal'); doc.text(' · ', xx, yy); xx += doc.getTextWidth(' · '); } for (const [t, b] of s) { doc.setFont('helvetica', b ? 'bold' : 'normal'); doc.text(pdfTxt(t), xx, yy); xx += doc.getTextWidth(pdfTxt(t)); } }); yy += 4; }
  doc.setTextColor(...C_INK); doc.setFont('helvetica', 'normal');
  const yl = Math.max(yy, 26) + .5; doc.setDrawColor(...(linhaCor || [30, 90, 168])); doc.setLineWidth(1.1); doc.line(M, yl, 198, yl); doc.setLineWidth(.2); doc.setDrawColor(20, 20, 20);
  return yl + 4;
}
function pdfRodapeApp(doc, y, D, nova) {
  if (y > 276) y = nova(); doc.setDrawColor(...C_LIN); doc.line(12, y + 3, 198, y + 3); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...C_MU);
  doc.text(pdfTxt(`Gerado pelo app Controle de Obra · ${D.obra} · ${S.cfg.user || ''}`), 12, y + 7); doc.setTextColor(...C_INK); return y + 9;
}
function pdfBase(D) { return [D.cliente ? [['Cliente: '], [D.cliente, 1]] : null, D.contratada ? [['Execução: '], [D.contratada, 1]] : null, (D.base || []).length ? [['Programação base: ' + D.base.join(' + ')]] : null].filter(Boolean).map(s => s.map(([t, b]) => [t, b])); }
/* Fim comum: pendências, pontos de atenção, curva S, panorama, testes */
function pdfFimComum(doc, y, D, AD, nova) {
  const Pp = D.semana ? D.semana.pw : D.p;
  if ((D.pendL || []).length) y = pdfPendE(doc, y, D.pendL, nova);
  y = pdfAtenOrf(doc, y, AD, nova);
  y = relPdf(doc, y, Pp, nova);
  { const LA = AD.geral; if (LA.length) y = pdfAtenGeral(doc, y, LA, AD.p, nova, AD.st.inline.size); else if (AD.st.inline.size) y = pdfNota(doc, y, `${AD.st.inline.size} ponto(s) de atenção aparecem junto das atividades acima.`, { nova, fs: 8 }); }
  if (D.curva && D.curva.tot) y = pdfCurvaE(doc, y, D.curva, nova);
  { const PG = panF(D.pan), PT = panF(D.tst);
    if (PG.length) { if (D.semana) { if (y > 240) y = nova(); y = pdfFaixa(doc, y + 9, `${D.o.diaDet ? 'Parte 3 · ' : ''}Panorama geral da obra · acumulado até ${brData(hoje())}`, [87, 87, 79]) - 6; } else y = pdfH2(doc, y, `Panorama geral da obra · acumulado até ${brData(fimP(D.p)).slice(0, 5)}`, { nova }) - 3; y = pdfRoscasE(doc, PG, y, nova); }
    if (PT.length) { y = pdfH2(doc, y, 'Testes e calibrações', { nova }); y = pdfRoscasE(doc, PT.map(g => ({ ...g, nome: 'Resultado geral' })), y - 3, nova); y = pdfTabTestesE(doc, PT[0], y, nova); } }
  return y;
}
async function pdfEnxuto(D, share) {
  await load('jspdf'); await load('autotable');
  const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }); await fundoPDF(doc); doc_ = doc;
  const AD = adPara(D); let y;
  const nova = () => { doc.addPage(); y = 14; return 14; };
  y = pdfCab1(doc, D, `${D.semana ? 'RDO semanal' : 'RDO'} · Elétrica e Instrumentação · ${D.obra}`, D.semana ? rotStatusSem(D.semana) : rotStatus(D.p), emitidoRDO(D.p), pdfBase(D));
  const kpi = (X, k) => { for (const a of X.av || []) { if (y > 258) nova(); y = pdfKpi(doc, y, a); } if ((X.av || []).length && !k) y = pdfNota(doc, y - 2, 'Executado ÷ programado no período (atividades com quantidade ou meta; oportunidades não entram).', { nova, fs: 7.5, gap: 2 }); };
  if (D.semana) {
    if (D.o.diaDet) { const Dd = D.o.diaDet; y = pdfFaixa(doc, y + 5, `Parte 1 · Atividades do dia · ${new Date(Dd.p + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}`); y = pdfBlocoAtiv(doc, y, Dd, 'no dia', D, AD, nova, false); }
    const W = D.semana, A = W.prog.ader;
    if (y > 236) nova(); y = pdfFaixa(doc, y + 9, `${D.o.diaDet ? 'Parte 2 · ' : ''}Avanço da semana ${W.rot} · ${brData(W.dias[0]).slice(0, 5)} a ${brData(W.dias[W.dias.length - 1])}`, [37, 87, 214]);
    if (W.porDia.length) {
      const h = Math.max(24, 9 + W.porDia.length * 5.2); if (y + h > 282) y = nova();
      doc.setFillColor(243, 243, 239); doc.rect(12, y, 186, h, 'F');
      const cA = A.pAtiv >= 80 ? RGB_OK : A.pAtiv >= 50 ? RGB_PARC : RGB_NAO;
      pdfSegs(doc, 15, y + 6, [{ t: `Aderência à programação ${W.rot}`, fs: 9.5 }]);
      pdfSegs(doc, 15, y + 15, [{ t: A.n ? Math.round(A.pAtiv) + '%' : '—', b: 1, fs: 22, c: cA }]);
      pdfSegs(doc, 15, y + 20.5, [{ t: `${A.n} atividade(s) na semana`, fs: 8 }]);
      pdfSegs(doc, 15, y + 24.5, [{ t: `${A.ok} atendida(s)`, b: 1, fs: 8, c: RGB_OK, sp: 1 }, { t: '·', fs: 8 }, { t: `${A.parc} parcial(is)`, b: 1, fs: 8, c: RGB_PARC, sp: 1 }, { t: '·', fs: 8 }, { t: `${A.nao} não atendida(s)`, b: 1, fs: 8, c: RGB_NAO }]);
      pdfSegs(doc, 84, y + 5.5, [{ t: 'Aderência por dia', b: 1, fs: 8 }]);
      W.porDia.forEach((x, i) => { const v = x.a.n ? Math.round(x.a.pAtiv) : 0, c = v >= 80 ? RGB_OK : v >= 50 ? RGB_PARC : RGB_NAO, yy = y + 10.5 + i * 5.2; pdfSegs(doc, 84, yy, [{ t: `${dSem(x.d)} ${brData(x.d).slice(0, 5)}`, fs: 8 }]); doc.setFillColor(227, 227, 222); doc.rect(108, yy - 3, 69, 3.4, 'F'); if (v) { doc.setFillColor(...c); doc.rect(108, yy - 3, 69 * v / 100, 3.4, 'F'); } pdfSegs(doc, 181, yy, [{ t: x.a.n ? v + '%' : '—', b: 1, fs: 8 }]); });
      y += h + 2;
    }
    y = pdfBlocoAtiv(doc, y, { prog: W.prog, fora: W.fora, p: W.pw }, 'na semana', D, AD, nova, true);
    y = pdfOutras(doc, y, { outras: W.outras }, AD, nova);
    if (W.grupos.length) {
      y = pdfH2(doc, y, 'Avanço por atividade na semana', { nova });
      y = pdfTable(doc, y - 3, { nova, cols: [{ h: 'Atividade', w: 52 }, { h: 'Itens com avanço', a: 'r', w: 30 }, { h: 'Concluídos', a: 'r', w: 24 }, { h: 'Produção da semana' }], rows: W.grupos.map(g => ({ cells: [{ lines: [[{ t: g.nome, b: 1, c: rgbH(g.cor) }]] }, String(g.itens.length), String(g.conc), { lines: [[{ t: [g.prodM ? `${fm(g.prodM)} m ${g.k === 'cabos' ? 'lançados' : 'montados'}` : '', g.prodU ? `${fm(g.prodU)} un` : '', g.itens.reduce((n, i) => n + i.conc.filter(c => c.hoje).length, 0) + ' etapa(s) concluída(s)'].filter(Boolean).join(' · '), fs: 8 }]] }] })) });
      y = pdfNota(doc, y, D.o.diaDet ? 'O detalhe Concluído / Pendente de cada TAG está na Parte 1 e no app.' : 'O detalhe de cada TAG está no app.', { nova, fs: 7.5 });
    }
  } else if (D.porDia) {
    y = pdfResumo(doc, y, D.porDia, nova);
    D.porDia.forEach((X, k) => { if (y > 240) nova(); y = pdfFaixa(doc, y + 9, rotDiaRDO(X.p).replace('Status das atividades do dia', 'Atividades do dia')); kpi(X, k); y = pdfBlocoAtiv(doc, y, X, 'no dia', D, AD, nova, false); y = pdfOutras(doc, y, X, AD, nova); });
  } else {
    y = pdfH2(doc, y, 'Programado × executado', { nova }); kpi(D, 0); y = pdfBlocoAtiv(doc, y, D, nd(D.p), D, AD, nova, false); y = pdfOutras(doc, y, D, AD, nova);
  }
  y = pdfFimComum(doc, y, D, AD, nova);
  y = pdfRodapeApp(doc, y, D, nova);
  { const PF = D.semana ? D.semana.pw : D.p; pdfFotos(doc, fotosRDO(PF, atenDoPeriodo(PF)), () => doc.addPage()); }
  rodapePDF(doc);
  await entregar(doc.output('blob'), `RDO_EI_${OBRA.replace(/\W+/g, '')}_${D.semana ? D.semana.rot : arqP(D.p)}.pdf`, share);
}

/* Texto simples */
function atenTexto(L, p) {
  if (!L.length) return [];
  const out = ['', 'PONTOS DE ATENÇÃO'];
  for (const r of L) {
    const c = atenInfo(r), fim = fimP(p), resolv = c.res && c.res.data <= fim;
    out.push(`[${(PRIO[r.ref.prio] || PRIO['Média'])[0]}]${resolv ? ' [RESOLVIDO]' : ''} ${r.ref.titulo} (desde ${brData(c.data)})`, `  ${r.ref.texto || ''}`);
    for (const t of c.trats.filter(t => (t.data || '') <= fim)) out.push(`  Tratativa ${brData(t.data)}: ${t.texto}`);
    if (resolv) out.push(`  Resolvido ${brData(c.res.data)}: ${c.res.texto}`);
    if ((r.ref.tags || []).length) out.push(`  TAGs: ${r.ref.tags.join(', ')}`);
  }
  return out;
}
/* ---------- Tela: lista, cadastro e histórico ---------- */
function vAten() {
  const sel = S.atenId && S.recs.get(S.atenId), ed = pode('editar');
  if (vivo(sel)) return vAtenDet(sel);
  const ab = atenAbertos().sort((a, b) => (ORD_P[a.ref.prio] ?? 3) - (ORD_P[b.ref.prio] ?? 3) || atenInfo(b).data.localeCompare(atenInfo(a).data));
  const lim = dataMenos(hoje(), 30), rs = atens().filter(r => { const x = atenInfo(r).res; return x && x.data >= lim; }).sort((a, b) => atenInfo(b).res.data.localeCompare(atenInfo(a).res.data));
  const card = r => { const P = PRIO[r.ref.prio] || PRIO['Média'], c = atenInfo(r), d = diasEntre(c.data, c.res ? c.res.data : hoje()); return `<button type="button" class="atc" data-at="${esc(r.id)}" style="--pc:${c.res ? '#1f7a3a' : P[1]};--pb:${c.res ? '#e6f4ea' : P[2]}"><span class="sel" style="background:${P[1]}">${P[0]}</span>${c.res ? ' <span class="sel" style="background:#1f7a3a">RESOLVIDO</span>' : ''} <b>${esc(r.ref.titulo)}</b><span class="note">${c.res ? `resolvido em ${brData(c.res.data)}` : `${d ? `desde ${brData(c.data).slice(0, 5)} (${d} dia${d === 1 ? '' : 's'})` : brData(c.data)}`} · ${r.ref.manter ? 'até ser resolvido' : 'só no RDO do dia'}${(r.ref.tags || []).length ? ' · ' + esc(r.ref.tags.join(', ')) : ''}${c.trats.length ? ` · ${c.trats.length} tratativa(s)` : ''}</span></button>`; };
  V.innerHTML = `<div class="h"><div><h1>Pontos de atenção</h1><p class="sub">Entram no RDO depois do avanço e antes dos gráficos. Ligados a uma TAG com atividade no RDO, aparecem junto dela.</p></div></div>
  ${ed ? `<details class="card" ${ab.length ? '' : 'open'} style="margin-bottom:16px"><summary style="font-weight:800;font-size:18px;cursor:pointer;min-height:32px">+ Novo ponto de atenção</summary><form id="fAt" style="margin-top:10px"><div class="fields">
   <label class="fld" style="grid-column:1/-1"><span>Título</span><input name="titulo" required maxlength="120" placeholder="Ex.: Falta de tubing para a linha de processo"></label>
   <label class="fld" style="grid-column:1/-1"><span>Descrição</span><textarea name="texto" rows="3" class="inp" placeholder="O que está acontecendo e o que impacta"></textarea></label>
   <div class="fld" style="grid-column:1/-1"><span>Prioridade</span><div class="seg" role="group" aria-label="Prioridade" style="display:grid;grid-template-columns:repeat(3,1fr)">${Object.keys(PRIO).map((k, i) => `<button type="button" data-pr="${k}" aria-pressed="${i === 0}">${k}</button>`).join('')}</div></div>
   <label class="fld"><span>TAGs relacionadas (opcional)</span><input name="tags" placeholder="Ex.: 08-0000-PIT-001, PIT-003"></label>
   <label class="fld"><span>Data</span><input type="date" name="data" value="${hoje()}"></label></div>
   <label class="chk" style="margin-top:10px"><input type="checkbox" name="manter" checked> <span><b>Manter nos próximos RDOs até ser resolvido</b><br><span class="note">Desmarcado: aparece só no RDO deste dia</span></span></label>
   <div class="row" style="margin-top:12px"><button class="btn pri" type="submit">Adicionar ponto de atenção</button></div></form></details>` : ''}
  <h2 style="font-size:20px">Em aberto · ${ab.length}</h2>${ab.length ? `<div>${ab.map(card).join('')}</div>` : '<p class="note">Nenhum ponto de atenção em aberto.</p>'}
  ${rs.length ? `<h2 style="font-size:20px;margin-top:20px">Resolvidos nos últimos 30 dias · ${rs.length}</h2><div>${rs.map(card).join('')}</div>` : ''}`;
  for (const b of V.querySelectorAll('[data-at]')) b.onclick = () => { S.atenId = b.dataset.at; vAten(); window.scrollTo(0, 0); };
  const f = $('#fAt'); if (!f) return;
  let prio = 'Alta';
  for (const b of f.querySelectorAll('[data-pr]')) b.onclick = () => { prio = b.dataset.pr; for (const x of f.querySelectorAll('[data-pr]')) x.setAttribute('aria-pressed', x === b); };
  f.onsubmit = ev => {
    ev.preventDefault(); const fd = new FormData(f), now = Date.now(), I = indiceTags();
    const amb = [];
    const tags = String(fd.get('tags') || '').split(/[,;\n]+/).map(t => t.trim()).filter(Boolean).map(t => { const T = acharTag(t.split(/\s+/), I, [...I.keys()]); if (T && T.amb) amb.push(t); return T && T.ids ? S.recs.get(T.ids[0]).ref.tag : normTag(t); });
    if (amb.length) toast(`${amb.join(', ')} serve para mais de uma TAG: o ponto vale para todas. Para uma só, escreva a TAG completa.`, 6000);
    tocar({ id: 'aten:' + now.toString(36) + Math.random().toString(36).slice(2, 6), mod: 'aten', ref: { titulo: String(fd.get('titulo')).trim(), texto: String(fd.get('texto') || '').trim(), prio, tags: [...new Set(tags)], data: fd.get('data') || hoje(), manter: !!fd.get('manter'), criadoPor: S.cfg.user }, refAt: now, et: {} });
    toast('Ponto de atenção adicionado'); vAten();
  };
}
function vAtenDet(r) {
  const P = PRIO[r.ref.prio] || PRIO['Média'], c = atenInfo(r), ed = pode('editar'), d = diasEntre(c.data, c.res ? c.res.data : hoje());
  const ev = [{ t: 'Aberto', c: '#c0261b', b: '#fff5f3', i: '⚠', data: c.data, by: r.ref.criadoPor }, ...c.trats.map(x => ({ t: 'Tratativa', c: '#2557d6', b: '#eef3ff', i: '↻', data: x.data, by: x.by, tx: x.texto })), ...(c.res ? [{ t: 'Resolvido', c: '#1f7a3a', b: '#e6f4ea', i: '✅', data: c.res.data, by: c.res.by, tx: c.res.texto }] : [])];
  V.innerHTML = `<p style="margin:0 0 8px"><button class="btn sm" id="atVolta" type="button">‹ Pontos de atenção</button></p>
  <h1 style="font-size:24px;line-height:1.25"><span class="sel" style="background:${P[1]};font-size:12px;vertical-align:middle">${P[0]}</span>${c.res ? ' <span class="sel" style="background:#1f7a3a;font-size:12px;vertical-align:middle">RESOLVIDO</span>' : ''} ${esc(r.ref.titulo)}</h1>
  <p class="note">Aberto em ${brData(c.data)}${r.ref.criadoPor ? ' por ' + esc(r.ref.criadoPor) : ''} · ${c.res ? `resolvido em ${brData(c.res.data)} (${d} dia${d === 1 ? '' : 's'})` : `em aberto há ${d} dia${d === 1 ? '' : 's'}`} · ${r.ref.manter ? 'aparece nos RDOs até ser resolvido' : 'só no RDO do dia'}${(r.ref.tags || []).length ? ' · ' + esc(r.ref.tags.join(', ')) : ''}</p>
  ${r.ref.texto ? `<div class="atd" style="border-color:${P[1]};background:${P[2]}">${esc(r.ref.texto)}</div>` : ''}
  <h2 style="font-size:18px;margin-top:14px">Histórico</h2><div class="atl">${ev.map(e => `<div class="atev" style="--c:${e.c};--bg:${e.b}"><b>${e.i} ${e.t} · ${esc(brData(e.data))}</b>${e.by ? `<span class="note"> · ${esc(e.by)}</span>` : ''}${e.tx ? `<div class="tx">${esc(e.tx)}</div>` : ''}</div>`).join('')}</div>
  ${fotosHTML('aten:' + r.id, 'Fotos do ponto de atenção', 'Vão para o RDO junto com o ponto. A legenda em branco usa o título do ponto.')}
  ${ed && !c.res ? `<div class="card" style="margin-top:6px"><b>Atualizar</b><textarea id="atTx" class="inp" rows="3" style="margin-top:8px;width:100%" placeholder="Descreva a tratativa ou o que resolveu…"></textarea><label class="fld" style="max-width:220px;margin-top:8px"><span>Data</span><input type="date" id="atDt" value="${hoje()}"></label>
   <div class="atbt"><button class="btn" id="atTr" type="button" style="border-color:#2557d6;color:#2557d6;background:#eef3ff">↻ Adicionar tratativa</button><button class="btn" id="atRes" type="button" style="background:#1f7a3a;border-color:#1f7a3a;color:#fff">✅ Marcar como resolvido</button></div></div>` : ''}
  ${ed && c.res ? '<p><button class="btn sm" id="atReab" type="button">Reabrir ponto de atenção</button></p>' : ''}
  ${pode('admin') ? '<p style="margin-top:18px"><button class="btn sm del" id="atDel" type="button">Excluir ponto de atenção</button></p>' : ''}`;
  $('#atVolta').onclick = () => { S.atenId = ''; vAten(); };
  ligaFotos(() => vAtenDet(S.recs.get(r.id)));
  const salvaEt = (k, x) => { const o = S.recs.get(r.id); o.et = { ...o.et, [k]: { ...x, at: Date.now(), by: S.cfg.user } }; tocar(o); vAtenDet(S.recs.get(r.id)); };
  const tx = () => String(($('#atTx') || {}).value || '').trim();
  if ($('#atTr')) $('#atTr').onclick = () => { if (!tx()) return toast('Escreva a tratativa'); salvaEt('t_' + Date.now().toString(36), { st: 'trat', data: $('#atDt').value || hoje(), texto: tx() }); toast('Tratativa adicionada'); };
  if ($('#atRes')) $('#atRes').onclick = () => { if (!tx()) return toast('Escreva o que resolveu'); salvaEt('res', { st: 'res', data: $('#atDt').value || hoje(), texto: tx() }); toast('Ponto de atenção resolvido'); };
  if ($('#atReab')) $('#atReab').onclick = () => salvaEt('res', { st: '' });
  if ($('#atDel')) $('#atDel').onclick = () => confirmar('Excluir este ponto de atenção? Ele sai do app de toda a equipe e dos próximos RDOs.', 'Excluir', () => { const o = S.recs.get(r.id); o.ref = { ...o.ref, _del: 1 }; o.refAt = Date.now(); tocar(o); S.atenId = ''; toast('Ponto de atenção excluído'); vAten(); });
}
/* ================= CONTROLE DE RELATÓRIOS (RIR, inspeções, testes, calibração) =================
   Cada relatório é um registro 'rel' (os dados sincronizam). Os arquivos (fotos e PDFs) ficam só neste aparelho,
   no mesmo armazenamento das fotos do RDO, com ref = id do relatório. O que for marcado entra no RDO. */
const REL_TIPOS = [['rir', 'RIR · Recebimento'], ['mont', 'Inspeção de montagem'], ['teste', 'Teste de cabos'], ['calib', 'Calibração'], ['tubing', 'Teste de tubing'], ['aterr', 'Aterramento / SPDA'], ['topo', 'Topografia'], ['outros', 'Outros']];
const REL_NOME = Object.fromEntries(REL_TIPOS);
const REL_GRP = [['', 'Todos'], ['rir', 'RIR'], ['mont', 'Inspeção'], ['teste,tubing,aterr', 'Testes'], ['calib', 'Calibração'], ['topo,outros', 'Outros']];
const REL_LIG = { teste: ['cabos', 'teste', 'Cabo testado'], calib: ['instr', 'calib', 'Calibração do instrumento'], tubing: ['instr', 'ttub', 'Teste da linha de processo (tubing)'] };
const REL_TITULO = 'Status dos relatórios analisados';
const RQ = { t: '', g: '', sel: false, marc: new Set(), dia: '' };
const relatos = () => [...S.recs.values()].filter(r => r.mod === 'rel' && vivo(r));
const relNum = v => String(v || '').toUpperCase().replace(/\s+/g, '').replace(/[–—]/g, '-');
const relLaudoTxt = r => r.ref.laudo === 'Aprovado' ? 'Aprovado' : r.ref.laudo === 'Reprovado' ? 'Reprovado' + (r.ref.rnc ? ' · RNC nº ' + r.ref.rnc : '') : 'A informar';
const relCorL = r => r.ref.laudo === 'Aprovado' ? '#1f7a3a' : r.ref.laudo === 'Reprovado' ? '#c0261b' : '#6b6b66';
const relDesc = r => r.ref.rdoTxt || [r.ref.desc, (r.ref.tags || []).join(', ')].filter(Boolean).join(' · ') || '—';
const relForn = r => [r.ref.forn, r.ref.nf ? 'NF ' + r.ref.nf : ''].filter(Boolean).join(' · ') || '—';
const relDiaRDO = r => r.ref.rdoDia || r.ref.dataLaudo || r.ref.data || '';
const relDtLaudo = r => (r.ref.laudo && r.ref.dataLaudo) ? brData(r.ref.dataLaudo) : '';
const relLaudoTxtD = r => relLaudoTxt(r) + (relDtLaudo(r) ? ' · em ' + relDtLaudo(r) : '');
const REL_AZUL = [15, 42, 74];
const relArqs = id => S.fotos.filter(f => f.ref === id).sort((a, b) => a.at - b.at);
/* Relatórios marcados para o RDO do período (dia, vários dias, período, semana ou geral) */
function relsRDO(p) {
  const ds = diasP(p), fim = fimP(p);
  return relatos().filter(r => r.ref.rdo && relDiaRDO(r) && (ds ? ds.includes(relDiaRDO(r)) : relDiaRDO(r) <= fim))
    .sort((a, b) => relDiaRDO(a).localeCompare(relDiaRDO(b)) || String(a.ref.num).localeCompare(String(b.ref.num)));
}
const relMulti = p => { const ds = diasP(p); return !ds || ds.length > 1; };
function relEmailHTML(p) {
  const L = relsRDO(p); if (!L.length) return '';
  const F = 'font-family:Segoe UI,Arial,Helvetica,sans-serif;', MU = '#6b6b66', LIN = '#e3e3de', mu = relMulti(p);
  const th = t => `<th style="${F}font-size:11px;color:#ffffff;background:#0f2a4a;text-align:left;font-weight:700;padding:7px 8px;border:1px solid #0f2a4a">${t}</th>`;
  const td = (t, x = '') => `<td style="${F}font-size:13px;color:#141414;padding:7px 8px;border:1px solid #d6d6d0;vertical-align:top;${x}">${t}</td>`;
  const lz = r => `<b style="color:${relCorL(r)}">${esc(relLaudoTxt(r))}</b>${relDtLaudo(r) ? `<br><span style="font-size:11px;color:${MU}">em ${esc(relDtLaudo(r))}</span>` : ''}`;
  return `<p style="${F}font-size:17px;font-weight:700;color:#141414;margin:22px 0 8px;border-left:5px solid #141414;padding-left:8px">${REL_TITULO} <span style="font-weight:400;color:${MU}">· ${L.length}</span></p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr>${mu ? th('Data') : ''}${th('Nº do relatório')}${th('Tipo')}${th('Descrição / TAG')}${th('Fornecedor · NF')}${th('Laudo')}</tr>${L.map(r => `<tr>${mu ? td(esc(dm(relDiaRDO(r))), 'white-space:nowrap') : ''}${td(`<b>${esc(r.ref.num)}</b>`)}${td(esc(REL_NOME[r.ref.tipo] || ''))}${td(esc(relDesc(r)))}${td(esc(relForn(r)), `color:${MU};`)}${td(lz(r))}</tr>`).join('')}</table>`;
}
function relTexto(p) {
  const L = relsRDO(p); if (!L.length) return [];
  const mu = relMulti(p);
  return ['', `${REL_TITULO.toUpperCase()} (${L.length})`, ...L.map(r => `- ${mu ? dm(relDiaRDO(r)) + ' · ' : ''}Nº ${r.ref.num} - ${REL_NOME[r.ref.tipo] || ''} - ${relDesc(r)}${relForn(r) !== '—' ? ' - ' + relForn(r) : ''} - ${relLaudoTxtD(r)}`)];
}
function relPdf(doc, y, p, nova) {
  const L = relsRDO(p); if (!L.length) return y;
  const mu = relMulti(p);
  y = pdfH2(doc, y, `${REL_TITULO} · ${L.length}`, { nova });
  return pdfTable(doc, y - 3, {
    nova, fs: 8, hbg: REL_AZUL, grid: 1, cols: [...(mu ? [{ h: 'Data', w: 13 }] : []), { h: 'Nº do relatório', w: 44 }, { h: 'Tipo', w: 28 }, { h: 'Descrição / TAG' }, { h: 'Fornecedor · NF', w: 32 }, { h: 'Laudo', w: 28 }],
    rows: L.map(r => ({ cells: [...(mu ? [dm(relDiaRDO(r))] : []), { lines: [[{ t: String(r.ref.num), b: 1 }]] }, REL_NOME[r.ref.tipo] || '', relDesc(r), { lines: [[{ t: relForn(r), c: C_MU }]] }, { lines: [[{ t: relLaudoTxt(r), b: 1, c: rgbH(relCorL(r)) }], ...(relDtLaudo(r) ? [[{ t: 'em ' + relDtLaudo(r), c: C_MU }]] : [])] }] }))
  });
}
/* ---- arquivos ---- */
function reduzDoc(file) { return new Promise(ok => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => { const k = Math.min(1, 2200 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok({ src: c.toDataURL('image/jpeg', 0.82), w: c.width, h: c.height }); }; im.onerror = () => { URL.revokeObjectURL(u); ok(null); }; im.src = u; }); }
async function relAddArqs(files, id, dia) {
  let n = 0;
  for (const f of files) {
    const pdf = /pdf/i.test(f.type) || /\.pdf$/i.test(f.name || '');
    let o;
    if (pdf) { const src = await new Promise(ok => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = () => ok(''); fr.readAsDataURL(f); }); if (!src) continue; o = { src, tipo: 'pdf', nome: f.name || 'relatorio.pdf' }; }
    else { const x = await reduzDoc(f); if (!x) continue; o = { ...x, tipo: 'img', nome: f.name || 'foto.jpg' }; }
    const rec = { id: 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), obra: OB.atual, ref: id, dia, leg: '', rdo: false, ...o, at: Date.now(), by: S.cfg.user };
    S.fotos.push(rec); await fdb.put(rec); n++;
  }
  return n;
}

/* ---- Escaneador próprio: câmera página a página, filtro "Documento" e PDF único ---- */
function escCss() {
  if (document.getElementById('escCss')) return;
  const st = document.createElement('style'); st.id = 'escCss';
  st.textContent = `#escOv{position:fixed;inset:0;z-index:200;background:#000;color:#fff;font:16px -apple-system,Helvetica,Arial,sans-serif;overflow:hidden}
#escOv video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
#escOv .esT{position:absolute;top:0;left:0;right:0;padding:calc(env(safe-area-inset-top,0px) + 14px) 14px 10px;display:flex;justify-content:space-between;align-items:center;z-index:3;background:linear-gradient(#000a,#0000)}
#escOv .esP{background:#0008;border:0;color:#fff;border-radius:20px;padding:8px 13px;font:600 14px inherit;font-family:inherit;min-height:36px}
#escOv .esG{position:absolute;left:26px;right:26px;top:calc(env(safe-area-inset-top,0px) + 100px);bottom:190px;border:2.5px solid #ffd84d;border-radius:10px;box-shadow:0 0 0 2000px #0005;pointer-events:none}
#escOv .esD{position:absolute;left:0;right:0;top:calc(env(safe-area-inset-top,0px) + 66px);text-align:center;font-size:13px;z-index:3}
#escOv .esB{position:absolute;left:0;right:0;bottom:0;height:170px;padding:0 26px env(safe-area-inset-bottom,0px);background:#000;display:flex;align-items:center;justify-content:space-between;z-index:3}
#escOv .esS{width:74px;height:74px;border-radius:50%;border:4px solid #fff;background:#fff;box-shadow:inset 0 0 0 4px #000;padding:0}
#escOv .esM{width:54px;height:70px;border-radius:6px;border:2px solid #fff;background:#222 center/cover;position:relative}
#escOv .esM b{position:absolute;top:-8px;right:-8px;background:#ffd84d;color:#000;border-radius:10px;font-size:12px;padding:1px 6px}
#escOv .esK{background:#fff;color:#000;border:0;border-radius:22px;padding:11px 16px;font:700 15px inherit;font-family:inherit}
#escOv .esI{position:absolute;left:14px;right:14px;top:calc(env(safe-area-inset-top,0px) + 62px);bottom:230px;border-radius:10px;background:#fff;display:flex;align-items:center;justify-content:center;overflow:hidden}
#escOv .esI canvas{max-width:100%;max-height:100%;object-fit:contain}
#escOv .esF{position:absolute;left:14px;right:14px;bottom:150px;display:grid;grid-template-columns:repeat(3,1fr);background:#2a2a2a;border-radius:10px;padding:3px}
#escOv .esF button{border:0;background:none;color:#fff;padding:9px 0;border-radius:8px;font:14px inherit;font-family:inherit}
#escOv .esF button[aria-pressed=true]{background:#fff;color:#000;font-weight:700}
#escOv .esR{position:absolute;left:14px;right:14px;bottom:calc(env(safe-area-inset-bottom,0px) + 24px);display:grid;grid-template-columns:1fr 1.4fr;gap:10px}
#escOv .esR button{border:0;border-radius:12px;padding:14px 6px;font:700 15px inherit;font-family:inherit;background:#2a2a2a;color:#fff}
#escOv .esR .pr{background:#ffd84d;color:#000}
#escOv .esQ{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2}
#escOv .esA{position:absolute;left:14px;right:14px;top:calc(env(safe-area-inset-top,0px) + 62px);bottom:150px;display:flex;align-items:center;justify-content:center;touch-action:none}
#escOv .esA>div{position:relative;line-height:0}
#escOv .esA canvas{max-width:calc(100vw - 28px);max-height:calc(100vh - 230px);border-radius:6px}
#escOv .esA svg{position:absolute;inset:0;width:100%;height:100%;touch-action:none}
#escOv .esN{position:absolute;left:14px;right:14px;bottom:100px;text-align:center;font-size:13px;color:#bbb}
#escOv .esMsg{position:absolute;left:0;right:0;top:calc(env(safe-area-inset-top,0px) + 62px);text-align:center;z-index:3;pointer-events:none}
#escOv .esMsg span{background:#ffd84df0;color:#000;border-radius:16px;padding:6px 14px;font-weight:700;font-size:14px}`;
  document.head.appendChild(st);
}
/* Filtros: 'orig' (sem mudança), 'doc' (fundo branco, texto escuro) e 'cinza' */
function escFiltra(raw, modo) {
  if (modo === 'orig') return raw;
  const w = raw.width, h = raw.height, o = document.createElement('canvas'); o.width = w; o.height = h;
  const c = o.getContext('2d'); c.drawImage(raw, 0, 0);
  const id = c.getImageData(0, 0, w, h), d = id.data, n = w * h, g = new Uint8ClampedArray(n);
  for (let i = 0, j = 0; i < n; i++, j += 4) g[i] = (d[j] * 0.299 + d[j + 1] * 0.587 + d[j + 2] * 0.114) | 0;
  let bg = null;
  if (modo === 'doc') {
    const sw = Math.max(8, Math.round(w / 24)), sh = Math.max(8, Math.round(h / 24)), t = document.createElement('canvas'); t.width = sw; t.height = sh;
    const tc = t.getContext('2d'); tc.drawImage(raw, 0, 0, sw, sh);
    const sd = tc.getImageData(0, 0, sw, sh).data, sg = new Uint8ClampedArray(sw * sh), mg = new Uint8ClampedArray(sw * sh);
    for (let i = 0; i < sw * sh; i++) sg[i] = (sd[i * 4] * 0.299 + sd[i * 4 + 1] * 0.587 + sd[i * 4 + 2] * 0.114) | 0;
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) { let m = 0; for (let yy = Math.max(0, y - 2); yy <= Math.min(sh - 1, y + 2); yy++) for (let xx = Math.max(0, x - 2); xx <= Math.min(sw - 1, x + 2); xx++) m = Math.max(m, sg[yy * sw + xx]); mg[y * sw + x] = m; }
    const im = tc.createImageData(sw, sh); for (let i = 0; i < sw * sh; i++) { im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = mg[i]; im.data[i * 4 + 3] = 255; } tc.putImageData(im, 0, 0);
    const b = document.createElement('canvas'); b.width = w; b.height = h; const bc = b.getContext('2d'); bc.imageSmoothingEnabled = true; bc.imageSmoothingQuality = 'high'; bc.drawImage(t, 0, 0, w, h);
    const bd = bc.getImageData(0, 0, w, h).data; bg = new Uint8ClampedArray(n); for (let i = 0; i < n; i++) bg[i] = bd[i * 4];
  }
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    let v = g[i];
    if (bg) v = Math.min(255, v / Math.max(40, bg[i]) * 255);
    const lo = bg ? 95 : 40, hi = bg ? 215 : 225;
    v = Math.max(0, Math.min(255, (v - lo) / (hi - lo) * 255));
    d[j] = d[j + 1] = d[j + 2] = v;
  }
  c.putImageData(id, 0, 0); return o;
}
/* Detecção da folha: limiar de Otsu na imagem reduzida, maior área clara e seus 4 cantos. Devolve null se não for confiável. */
function escAcha(d, w, h) {
  const n = w * h, g = new Uint8Array(n), hist = new Array(256).fill(0);
  for (let i = 0, j = 0; i < n; i++, j += 4) { const v = (d[j] * 0.299 + d[j + 1] * 0.587 + d[j + 2] * 0.114) | 0; g[i] = v; hist[v]++; }
  const bl = new Uint8Array(n);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { let t = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) t += g[(y + dy) * w + x + dx]; bl[y * w + x] = (t / 9) | 0; }
  const H2 = new Array(256).fill(0); for (let i = 0; i < n; i++) H2[bl[i]]++;
  let sum = 0; for (let t = 0; t < 256; t++) sum += t * H2[t];
  let sB = 0, wB = 0, mx = -1, th = 128;
  for (let t = 0; t < 256; t++) { wB += H2[t]; if (!wB) continue; const wF = n - wB; if (!wF) break; sB += t * H2[t]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) * (mB - mF); if (v > mx) { mx = v; th = t; } }
  const m = new Uint8Array(n); for (let i = 0; i < n; i++) m[i] = bl[i] > th ? 1 : 0;
  const lab = new Int32Array(n); let best = 0, bestN = 0, nl = 0; const st = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    if (!m[i] || lab[i]) continue; nl++; let sp = 0, c = 0; st[sp++] = i; lab[i] = nl;
    while (sp) { const q = st[--sp]; c++; const x = q % w, y = (q / w) | 0; if (x > 0 && m[q - 1] && !lab[q - 1]) { lab[q - 1] = nl; st[sp++] = q - 1; } if (x < w - 1 && m[q + 1] && !lab[q + 1]) { lab[q + 1] = nl; st[sp++] = q + 1; } if (y > 0 && m[q - w] && !lab[q - w]) { lab[q - w] = nl; st[sp++] = q - w; } if (y < h - 1 && m[q + w] && !lab[q + w]) { lab[q + w] = nl; st[sp++] = q + w; } }
    if (c > bestN) { bestN = c; best = nl; }
  }
  if (bestN < n * 0.2) return null;
  let tl = null, tr = null, br = null, bo = null, a1 = 1e9, a2 = -1e9, a3 = -1e9, a4 = 1e9;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (lab[y * w + x] === best) { const s1 = x + y, s2 = x - y; if (s1 < a1) { a1 = s1; tl = [x, y]; } if (s1 > a3) { a3 = s1; br = [x, y]; } if (s2 > a2) { a2 = s2; tr = [x, y]; } if (s2 < a4) { a4 = s2; bo = [x, y]; } }
  const Q = [tl, tr, br, bo]; let ar = 0; for (let i = 0; i < 4; i++) { const p1 = Q[i], p2 = Q[(i + 1) % 4]; ar += p1[0] * p2[1] - p2[0] * p1[1]; } ar = Math.abs(ar) / 2;
  if (ar < n * 0.2 || ar > n * 0.97 || bestN / ar < 0.72) return null;
  const e = (p1, p2) => Math.hypot(p1[0] - p2[0], p1[1] - p2[1]); if (Math.min(e(tl, tr), e(tr, br), e(br, bo), e(bo, tl)) < Math.min(w, h) * 0.25) return null;
  return Q.map(p => [p[0] / w, p[1] / h]);
}
/* Perspectiva: leva o quadrilátero q (px do canvas src) para um retângulo */
function escRecorta(src, q) {
  const e = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  let W = Math.round((e(q[0], q[1]) + e(q[3], q[2])) / 2), Hh = Math.round((e(q[0], q[3]) + e(q[1], q[2])) / 2);
  const k = Math.min(1, 2400 / Math.max(W, Hh)); W = Math.max(50, Math.round(W * k)); Hh = Math.max(50, Math.round(Hh * k));
  const dst = [[0, 0], [W, 0], [W, Hh], [0, Hh]], A = [], B = [];
  for (let i = 0; i < 4; i++) { const [x, y] = dst[i], [u, v] = q[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); B.push(v); }
  for (let i = 0; i < 8; i++) { let mx = i; for (let r = i + 1; r < 8; r++) if (Math.abs(A[r][i]) > Math.abs(A[mx][i])) mx = r; [A[i], A[mx]] = [A[mx], A[i]]; [B[i], B[mx]] = [B[mx], B[i]]; for (let r = i + 1; r < 8; r++) { const f = A[r][i] / A[i][i]; for (let c = i; c < 8; c++) A[r][c] -= f * A[i][c]; B[r] -= f * B[i]; } }
  const hh = new Array(8); for (let i = 7; i >= 0; i--) { let t = B[i]; for (let c = i + 1; c < 8; c++) t -= A[i][c] * hh[c]; hh[i] = t / A[i][i]; }
  const sc = src.getContext('2d').getImageData(0, 0, src.width, src.height), sd = sc.data, sw = src.width, sh = src.height;
  const o = document.createElement('canvas'); o.width = W; o.height = Hh; const oc = o.getContext('2d'), od = oc.createImageData(W, Hh), dd = od.data;
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
    const dn = hh[6] * x + hh[7] * y + 1, u = (hh[0] * x + hh[1] * y + hh[2]) / dn, v = (hh[3] * x + hh[4] * y + hh[5]) / dn, o4 = (y * W + x) * 4;
    if (u < 0 || v < 0 || u >= sw - 1 || v >= sh - 1) { dd[o4] = dd[o4 + 1] = dd[o4 + 2] = 255; dd[o4 + 3] = 255; continue; }
    const x0 = u | 0, y0 = v | 0, fx = u - x0, fy = v - y0, i0 = (y0 * sw + x0) * 4, i1 = i0 + 4, i2 = i0 + sw * 4, i3 = i2 + 4;
    for (let c = 0; c < 3; c++) dd[o4 + c] = (sd[i0 + c] * (1 - fx) + sd[i1 + c] * fx) * (1 - fy) + (sd[i2 + c] * (1 - fx) + sd[i3 + c] * fx) * fy;
    dd[o4 + 3] = 255;
  }
  oc.putImageData(od, 0, 0); return o;
}
async function escaneia(fim) {
  escCss();
  if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) { toast('A câmera não está disponível aqui. Use "Tirar foto".', 4500); const e = $('#rfCam'); if (e) e.click(); return; }
  let stream = null;
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 3840 }, height: { ideal: 2160 } }, audio: false }); }
  catch (e) { toast('Sem acesso à câmera. Permita a câmera para este app ou use "Tirar foto".', 5500); return; }
  const ov = document.createElement('div'); ov.id = 'escOv'; document.body.appendChild(ov);
  const pags = []; let atual = null, modo = 'doc', torch = false, auto = true, loop = null;
  const trk = stream.getVideoTracks()[0], caps = (trk && trk.getCapabilities) ? trk.getCapabilities() : {}, temFlash = !!caps.torch;
  const para = () => { if (loop) { clearInterval(loop); loop = null; } };
  const fecha = () => { para(); try { stream.getTracks().forEach(t => t.stop()); } catch (e) {} ov.remove(); };
  const miniUrl = p => p.out.toDataURL('image/jpeg', 0.4);
  const telaCam = () => {
    para(); atual = null;
    ov.innerHTML = `<video id="escV" playsinline muted autoplay></video><svg class="esQ" id="escQ"></svg><div class="esT"><button class="esP" type="button" id="escX">✕ Cancelar</button><span class="esP">Página ${pags.length + 1}</span><span style="display:flex;gap:6px">${temFlash ? '<button class="esP" type="button" id="escFl">⚡</button>' : ''}<button class="esP" type="button" id="escAu">Auto ${auto ? '✓' : '✕'}</button></span></div><div class="esMsg" id="escMsg"></div>
    <div class="esB">${pags.length ? `<div class="esM" style="background-image:url(${miniUrl(pags[pags.length - 1])})"><b>${pags.length}</b></div>` : '<span style="width:54px"></span>'}<button class="esS" type="button" id="escSh" aria-label="Tirar foto"></button>${pags.length ? '<button class="esK" type="button" id="escOk">Concluir</button>' : '<span style="width:80px"></span>'}</div>`;
    const v = ov.querySelector('#escV'), svg = ov.querySelector('#escQ'), msg = ov.querySelector('#escMsg'); v.srcObject = stream; const pl = v.play(); if (pl && pl.catch) pl.catch(() => {});
    ov.querySelector('#escX').onclick = () => { if (!pags.length || confirm('Descartar as páginas escaneadas?')) fecha(); };
    if (temFlash) ov.querySelector('#escFl').onclick = async () => { torch = !torch; try { await trk.applyConstraints({ advanced: [{ torch }] }); } catch (e) {} };
    ov.querySelector('#escAu').onclick = e => { auto = !auto; e.target.textContent = 'Auto ' + (auto ? '✓' : '✕'); };
    if (pags.length) ov.querySelector('#escOk').onclick = () => concluir();
    const tira = (q) => {
      const w = v.videoWidth, h = v.videoHeight; if (!w) return toast('Aguarde a câmera abrir');
      para(); const k = Math.min(1, 2400 / Math.max(w, h)), cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(h * k); cv.getContext('2d').drawImage(v, 0, 0, cv.width, cv.height);
      const f = 0.04, qq = q ? q.map(p => [p[0] * cv.width, p[1] * cv.height]) : [[cv.width * f, cv.height * f], [cv.width * (1 - f), cv.height * f], [cv.width * (1 - f), cv.height * (1 - f)], [cv.width * f, cv.height * (1 - f)]];
      atual = { raw: cv, q: qq, achou: !!q }; telaAjuste();
    };
    ov.querySelector('#escSh').onclick = () => tira(ult);
    let ult = null, est = 0, ant = null; const tc = document.createElement('canvas'), tx = tc.getContext('2d', { willReadFrequently: true });
    loop = setInterval(() => {
      if (!v.videoWidth) return; const cw = 200, ch = Math.max(60, Math.round(200 * v.videoHeight / v.videoWidth)); tc.width = cw; tc.height = ch; tx.drawImage(v, 0, 0, cw, ch);
      let q = null; try { q = escAcha(tx.getImageData(0, 0, cw, ch).data, cw, ch); } catch (e) {}
      if (q && ant && q.every((p, i) => Math.hypot(p[0] - ant[i][0], p[1] - ant[i][1]) < 0.03)) est++; else est = 0;
      ant = q; ult = q;
      const bw = ov.clientWidth, bh = ov.clientHeight, sc = Math.max(bw / v.videoWidth, bh / v.videoHeight), ox = (bw - v.videoWidth * sc) / 2, oy = (bh - v.videoHeight * sc) / 2;
      svg.setAttribute('viewBox', `0 0 ${bw} ${bh}`);
      svg.innerHTML = q ? `<polygon points="${q.map(p => `${(ox + p[0] * v.videoWidth * sc).toFixed(1)},${(oy + p[1] * v.videoHeight * sc).toFixed(1)}`).join(' ')}" fill="#ffd84d33" stroke="#ffd84d" stroke-width="4" stroke-linejoin="round"/>` : '';
      msg.innerHTML = q ? `<span>Folha detectada${auto ? ' · segure parado…' : ''}</span>` : '<span style="background:#0008;color:#fff">Enquadre a folha inteira, com a luz por cima</span>';
      if (q && auto && est >= 6) tira(q);
    }, 160);
  };
  const telaAjuste = () => {
    para(); const cv = atual.raw;
    ov.innerHTML = `<div class="esT" style="background:none"><button class="esP" type="button" id="escRf">‹ Refazer</button><span class="esP">Ajustar cantos</span><span style="width:70px"></span></div><div class="esA"><div id="escW"></div></div><div class="esN">${atual.achou ? 'Folha detectada. Confira os 4 pontos' : 'Arraste os 4 pontos até os cantos da folha'}</div>
    <div class="esR"><button type="button" id="escSem">Usar sem recortar</button><button type="button" class="pr" id="escCr">Recortar e endireitar</button></div>`;
    const w = ov.querySelector('#escW'); w.appendChild(cv);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); w.appendChild(svg);
    const desenha = () => {
      const r = cv.getBoundingClientRect(), kx = r.width / cv.width, ky = r.height / cv.height, P = atual.q.map(p => [p[0] * kx, p[1] * ky]);
      svg.setAttribute('viewBox', `0 0 ${r.width} ${r.height}`);
      svg.innerHTML = `<polygon points="${P.map(p => p.join(',')).join(' ')}" fill="#ffd84d22" stroke="#ffd84d" stroke-width="3"/>` + P.map((p, i) => `<circle data-i="${i}" cx="${p[0]}" cy="${p[1]}" r="15" fill="#fff" stroke="#ffd84d" stroke-width="4" style="touch-action:none;cursor:grab"/>`).join('');
      for (const c of svg.querySelectorAll('circle')) {
        c.onpointerdown = ev => { ev.preventDefault(); c.setPointerCapture(ev.pointerId); const i = +c.dataset.i;
          c.onpointermove = e2 => { const rr = cv.getBoundingClientRect(); atual.q[i] = [Math.max(0, Math.min(cv.width, (e2.clientX - rr.left) / rr.width * cv.width)), Math.max(0, Math.min(cv.height, (e2.clientY - rr.top) / rr.height * cv.height))]; desenha2(); };
          c.onpointerup = () => { c.onpointermove = null; }; };
      }
    };
    const desenha2 = () => { const r = cv.getBoundingClientRect(), kx = r.width / cv.width, ky = r.height / cv.height; const P = atual.q.map(p => [p[0] * kx, p[1] * ky]); svg.querySelector('polygon').setAttribute('points', P.map(p => p.join(',')).join(' ')); svg.querySelectorAll('circle').forEach((c, i) => { c.setAttribute('cx', P[i][0]); c.setAttribute('cy', P[i][1]); }); };
    requestAnimationFrame(desenha);
    ov.querySelector('#escRf').onclick = () => { telaCam(); };
    ov.querySelector('#escSem').onclick = () => { atual.base = atual.raw; telaRev(); };
    ov.querySelector('#escCr').onclick = () => { atual.base = escRecorta(cv, atual.q); telaRev(); };
  };
  const telaRev = () => {
    atual.out = escFiltra(atual.base, modo); const total = pags.length + 1;
    ov.innerHTML = `<div class="esT" style="background:none"><button class="esP" type="button" id="escRf">‹ Ajustar cantos</button><span class="esP">Página ${total}</span><span style="width:70px"></span></div><div class="esI" id="escI"></div>
    <div class="esF">${[['orig', 'Original'], ['doc', 'Documento'], ['cinza', 'Cinza']].map(([k, n]) => `<button type="button" data-fm="${k}" aria-pressed="${modo === k}">${n}</button>`).join('')}</div>
    <div class="esR"><button type="button" id="escMais"${total >= 12 ? ' disabled' : ''}>+ Outra página</button><button type="button" class="pr" id="escFim">Concluir (${total} página${total === 1 ? '' : 's'})</button></div>`;
    ov.querySelector('#escI').appendChild(atual.out);
    ov.querySelector('#escRf').onclick = () => telaAjuste();
    for (const b of ov.querySelectorAll('[data-fm]')) b.onclick = () => { modo = b.dataset.fm; telaRev(); };
    ov.querySelector('#escMais').onclick = () => { pags.push(atual); telaCam(); };
    ov.querySelector('#escFim').onclick = () => { pags.push(atual); atual = null; concluir(); };
  };
  const concluir = async () => {
    para(); ov.innerHTML = '<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-weight:600">Montando o PDF…</div>';
    const stamp = new Date().toISOString().slice(2, 16).replace(/[-:T]/g, ''), ocr = [];
    for (let i = 0; i < pags.length; i++) { const b = await new Promise(ok => pags[i].out.toBlob(ok, 'image/jpeg', 0.9)); ocr.push(new File([b], `pagina_${i + 1}.jpg`, { type: 'image/jpeg' })); }
    let arqs;
    try {
      await load('jspdf'); const { jsPDF } = window.jspdf; let doc = null;
      for (const p of pags) {
        const cv = p.out, land = cv.width > cv.height, o = land ? 'l' : 'p';
        if (!doc) doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: o }); else doc.addPage('a4', o);
        const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), k = Math.min(W / cv.width, H / cv.height), iw = cv.width * k, ih = cv.height * k;
        doc.addImage(cv.toDataURL('image/jpeg', 0.78), 'JPEG', (W - iw) / 2, (H - ih) / 2, iw, ih);
      }
      arqs = [new File([doc.output('blob')], `Relatorio_escaneado_${stamp}.pdf`, { type: 'application/pdf' })];
    } catch (e) { arqs = ocr.map((f, i) => new File([f], `Relatorio_escaneado_${stamp}_${i + 1}.jpg`, { type: 'image/jpeg' })); toast('Não consegui montar o PDF; guardei as páginas como imagens.', 4500); }
    fecha(); fim(arqs, ocr);
  };
  telaCam();
}
/* Leitura automática (sugestão): PDF com texto ou foto (OCR no aparelho). Nunca grava sozinha. */
const REL_SIGLAS = { RIR: 'rir', RIE: 'mont', RTO: 'topo', REE: 'teste', CER: 'calib', RTE: 'teste', RTT: 'tubing', RTA: 'aterr' };
function relAcha(txt) {
  const T = String(txt || '').toUpperCase().replace(/[–—_]/g, '-').replace(/\s*-\s*/g, '-'), out = [];
  const re = /(\d{2}-\d{2}-\d{2}-)?([A-Z]{3})-(Q[C0O]|0C|OC)-(\d{4})-(\d{3})(?!\d)/g; let m;
  while ((m = re.exec(T))) { if (!(m[2] in REL_SIGLAS)) continue; out.push((m[1] || '26-25-08-') + m[2] + '-QC-' + m[4] + '-' + m[5]); }
  return out;
}
function relAchaData(txt) {
  const T = String(txt || ''), re = /(\d{2})\s*[\/.\-]\s*(\d{2})\s*[\/.\-]\s*(20\d{2})/g; let m; const ach = [];
  while ((m = re.exec(T))) { const d = +m[1], mo = +m[2], a = +m[3]; if (d >= 1 && d <= 31 && mo >= 1 && mo <= 12 && a >= 2024 && a <= 2030) ach.push({ i: m.index, v: `${m[3]}-${m[2]}-${m[1]}` }); }
  if (!ach.length) return '';
  const k = /DATA/i.exec(T); const pos = k ? ach.find(x => x.i > k.index) : null;
  return (pos || ach[0]).v;
}
function relResumo(textos, pag) {
  const cont = {}; let ord = [];
  for (const t of textos) for (const n of relAcha(t)) { if (!(n in cont)) { cont[n] = 0; ord.push(n); } cont[n]++; }
  ord = ord.sort((a, b) => cont[b] - cont[a]);
  const num = ord[0] || '', sg = num ? /-([A-Z]{3})-QC-/.exec(num)[1] : '';
  let data = ''; for (const t of textos) { data = relAchaData(t); if (data) break; }
  let forn = ''; for (const t of textos) { const m = /FORNECEDOR\s*[:;]\s*([^\n]{3,60})/i.exec(t); if (m) { forn = m[1].replace(/\s{2,}.*$/, '').trim(); break; } }
  return { num, tipo: REL_SIGLAS[sg] || '', data: num || data ? data : '', forn: num ? forn : '', pag };
}
async function relLer(file) {
  try {
    const L = await pdfLinhas(await file.arrayBuffer()), txt = L.map(l => l.map(c => c.s).join(' ')).join('\n');
    const x = relResumo([txt], 0); return x.num || x.data ? x : null;
  } catch (e) { return null; }
}
function relImgCanvas(file, rot, topo, alvo) {
  return new Promise(ok => {
    const u = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      const w = im.width, h = im.height, k = Math.min(1, 2400 / Math.max(w, h)), sw = Math.round(w * k), sh = Math.round(h * k), qd = rot % 180 !== 0;
      const t = document.createElement('canvas'); t.width = qd ? sh : sw; t.height = qd ? sw : sh; const c = t.getContext('2d');
      c.translate(t.width / 2, t.height / 2); c.rotate(rot * Math.PI / 180); c.drawImage(im, -sw / 2, -sh / 2, sw, sh); URL.revokeObjectURL(u);
      if (!topo) return ok(t);
      const ch = Math.round(t.height * 0.32), e = document.createElement('canvas'), z = Math.min(2, (alvo || 2000) / t.width * 1.4);
      e.width = Math.round(t.width * Math.max(1, z)); e.height = Math.round(ch * Math.max(1, z)); const g = e.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, e.width, e.height); g.drawImage(t, 0, 0, t.width, ch, 0, 0, e.width, e.height); ok(e);
    };
    im.onerror = () => { URL.revokeObjectURL(u); ok(null); }; im.src = u;
  });
}
async function relLerFotos(files) {
  await load('tess');
  const W = await Tesseract.createWorker('por'); const textos = [];
  try {
    for (const f of files.slice(0, 6)) {
      let achou = false;
      for (const rot of [0, 90, 270, 180]) {
        const cv = await relImgCanvas(f, rot, true); if (!cv) break;
        await W.setParameters({ tessedit_pageseg_mode: '11' });
        const r = await W.recognize(cv), t = r.data.text || '';
        if (relAcha(t).length || /RELAT[OÓ]RIO|INSPE[CÇ][AÃ]O|FORNECEDOR/i.test(t) && rot === 0) { textos.push(t); achou = true; if (relAcha(t).length) break; }
        if (achou) break;
      }
    }
  } finally { try { await W.terminate(); } catch (e) {} }
  const x = relResumo(textos, files.length); return x.num || x.data ? x : null;
}
const dataUrlBlob = async src => (await fetch(src)).blob();
async function relAbreArq(f) {
  const nome = f.nome || (f.tipo === 'pdf' ? 'relatorio.pdf' : 'relatorio.jpg'), blob = await dataUrlBlob(f.src), url = URL.createObjectURL(blob), ed = pode('editar');
  modal(`<h3 style="word-break:break-all">${esc(nome)}</h3>${f.tipo === 'pdf' ? `<p class="note">PDF guardado neste aparelho.</p><a class="btn pri" style="display:block;text-align:center;text-decoration:none" href="${url}" target="_blank" rel="noopener">Abrir PDF</a>` : `<img src="${f.src}" alt="${esc(nome)}" style="width:100%;border-radius:8px">`}
   <div class="row" style="margin-top:10px"><button class="btn" type="button" id="aaSh">Compartilhar</button><button class="btn" type="button" id="aaDl">Baixar</button>${ed ? '<button class="btn del" type="button" id="aaDel">Apagar</button>' : ''}<button class="btn" type="button" data-x>Fechar</button></div>`);
  $('#aaSh').onclick = () => entregar(blob, nome, true);
  $('#aaDl').onclick = () => entregar(blob, nome, false);
  if ($('#aaDel')) $('#aaDel').onclick = () => confirmar('Apagar este arquivo deste aparelho?', 'Apagar', async () => { S.fotos = S.fotos.filter(x => x.id !== f.id); await fdb.del(f.id); toast('Arquivo apagado'); render(); });
}
/* ---- etapa do TAG: relatório aprovado registra o resultado na etapa correspondente ---- */
function relAplicaEtapa(rec) {
  const L = REL_LIG[rec.ref.tipo]; if (!L || rec.ref.laudo !== 'Aprovado' || rec.ref.ligar === false || !(rec.ref.tags || []).length) return;
  const [m, k] = L; const et = MODS[m].etapas.find(e => e.k === k); let n = 0, pul = 0;
  for (const t of rec.ref.tags) for (const r of doMod(m)) {
    if (!tagCasa(t, r.ref.tag) || !valeE(et, r)) continue;
    const ex = r.et[k];
    if (ex && ex.st === 'ok' && ex.res === 'Aprovado' && ex.cert && ex.cert !== rec.ref.num) { pul++; continue; }
    r.et[k] = { ...(ex || {}), st: 'ok', data: rec.ref.dataLaudo || rec.ref.data, cert: rec.ref.num, res: 'Aprovado', at: Date.now(), by: S.cfg.user }; tocar(r); n++;
  }
  if (n || pul) toast(`${n ? `Etapa "${L[2]}" registrada em ${n} item(ns)` : ''}${pul ? `${n ? ' · ' : ''}${pul} já tinha(m) outro relatório aprovado` : ''}`, 4500);
}
function relOpcoes(titulo, html, ops) {
  modal(`<h3>${esc(titulo)}</h3><p>${html}</p><div style="display:flex;flex-direction:column;gap:8px">${ops.map((o, i) => `<button class="btn ${o[1]}" type="button" data-op="${i}" style="width:100%">${esc(o[0])}</button>`).join('')}</div>`);
  ops.forEach((o, i) => { $(`#mbox [data-op="${i}"]`).onclick = () => { fechaModal(); o[2](); }; });
}
const relTagsTxt = r => (r.ref.tags || []).length ? (r.ref.tags || []).join(', ') : 'nenhum TAG';
/* ---- lista ---- */
function relCard(r, sel) {
  const rf = r.ref, n = relArqs(r.id).length, c = relCorL(r);
  return `<div class="rlc" data-rl="${esc(r.id)}" ${sel ? `style="${RQ.marc.has(r.id) ? 'border-color:#141414;' : ''}"` : ''}>
   ${sel ? `<span class="rlk${RQ.marc.has(r.id) ? ' on' : ''}" aria-hidden="true">${RQ.marc.has(r.id) ? '✓' : ''}</span>` : ''}
   <span class="rll" style="color:${c};background:${c}1a">${esc(relLaudoTxt(r))}</span><div class="rln">${esc(rf.num)}</div>
   <div class="note" style="margin-top:2px">${esc(REL_NOME[rf.tipo] || '')}${rf.desc ? ' · ' + esc(rf.desc) : ''} · emissão ${esc(brData(rf.data))} · ${rf.laudo && rf.dataLaudo ? 'laudo ' + esc(brData(rf.dataLaudo)) : (rf.laudo ? 'laudo sem data' : 'laudo ainda não dado')}</div>
   ${(rf.tags || []).length ? `<div>${rf.tags.slice(0, 6).map(t => `<span class="rlt">${esc(t)}</span>`).join('')}${rf.tags.length > 6 ? `<span class="note"> +${rf.tags.length - 6}</span>` : ''}</div>` : ''}
   <div class="note" style="margin-top:4px">${n ? `📎 ${n} arquivo${n === 1 ? '' : 's'}` : 'sem arquivo'}${rf.rdo ? ` · <b style="color:#0f2a4a">No RDO de ${esc(dm(relDiaRDO(r)))}</b>` : ''}</div></div>`;
}
function vRelats() {
  const sel0 = S.relId && S.recs.get(S.relId);
  if (S.relNovo || vivo(sel0)) return vRelatForm();
  const ed = pode('editar'), h = hoje(); if (!RQ.dia) RQ.dia = S.dia || h;
  const t = norm(RQ.t), gs = RQ.g ? RQ.g.split(',') : null;
  const L = relatos().filter(r => (!gs || gs.includes(r.ref.tipo)) && (!t || norm([r.ref.num, r.ref.desc, r.ref.forn, r.ref.nf, r.ref.emissor, (r.ref.tags || []).join(' ')].join(' ')).includes(t) || compacto(r.ref.num).includes(compacto(RQ.t)))).sort((a, b) => (b.ref.data || '').localeCompare(a.ref.data || '') || String(b.ref.num).localeCompare(String(a.ref.num)));
  const tot = relatos(), ap = tot.filter(r => r.ref.laudo === 'Aprovado').length, rp = tot.filter(r => r.ref.laudo === 'Reprovado').length;
  V.innerHTML = `<div class="h"><div><h1>Controle de Relatórios</h1><p class="sub">${tot.length ? `${tot.length} cadastrado${tot.length === 1 ? '' : 's'} · ${ap} aprovado${ap === 1 ? '' : 's'} · ${rp} reprovado${rp === 1 ? '' : 's'} · ${tot.length - ap - rp} sem laudo` : 'RIR, inspeções, testes e calibrações'}</p></div>${tot.length ? `<button class="btn sm" type="button" id="rlSel" aria-pressed="${RQ.sel}">${RQ.sel ? 'Sair da seleção' : 'Selecionar p/ RDO'}</button>` : ''}</div>
  ${ed ? '<button class="btn pri" type="button" id="rlNovo" style="width:100%;margin-bottom:10px">＋ Cadastrar relatório (foto ou PDF)</button>' : ''}
  <input class="inp" id="rlQ" type="search" placeholder="Buscar nº, TAG ou descrição" value="${esc(RQ.t)}" style="width:100%">
  <div class="chips" style="justify-content:flex-start;margin:10px 0">${REL_GRP.map(([k, n]) => `<button type="button" class="chip" data-rg="${k}" aria-pressed="${RQ.g === k}" style="${RQ.g === k ? 'background:#0f2a4a;color:#fff;border-color:#0f2a4a' : ''}">${n}</button>`).join('')}</div>
  ${RQ.sel ? '<p class="note" style="margin:0 0 8px">Marque os relatórios que devem aparecer no RDO.</p>' : ''}
  ${L.length ? L.map(r => relCard(r, RQ.sel)).join('') : `<p class="note">${tot.length ? 'Nenhum relatório com esse filtro.' : 'Nenhum relatório cadastrado ainda. Toque em "Cadastrar relatório" para tirar foto ou anexar o PDF.'}</p>`}
  ${RQ.sel ? `<div class="rlb"><div style="font-size:14px;margin-bottom:6px"><b>${RQ.marc.size} selecionado${RQ.marc.size === 1 ? '' : 's'}</b> · RDO do dia <input type="date" id="rlDia" value="${esc(RQ.dia)}" style="font:inherit;border:1.5px solid var(--con);border-radius:6px;padding:2px 6px"></div><button class="btn pri" type="button" id="rlInc" style="width:100%">Incluir no RDO</button></div>` : ''}
  ${tot.length ? `<div class="row" style="margin-top:16px"><button class="btn" type="button" id="rlXl">Excel do controle</button><button class="btn" type="button" id="rlZip">ZIP com os arquivos</button></div><p class="note" style="margin-top:6px">Os arquivos (fotos e PDFs) ficam só neste aparelho. O ZIP serve de cópia de segurança.</p>` : ''}`;
  if ($('#rlNovo')) $('#rlNovo').onclick = () => { S.relNovo = { id: 'rel:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) }; vRelats(); window.scrollTo(0, 0); };
  $('#rlQ').oninput = e => { RQ.t = e.target.value; clearTimeout(vRelats.t); vRelats.t = setTimeout(() => { const p = e.target.selectionStart; vRelats(); const q = $('#rlQ'); q.focus(); q.setSelectionRange(p, p); }, 250); };
  for (const b of V.querySelectorAll('[data-rg]')) b.onclick = () => { RQ.g = b.dataset.rg; vRelats(); };
  if ($('#rlSel')) $('#rlSel').onclick = () => { RQ.sel = !RQ.sel; if (RQ.sel) RQ.marc = new Set(relatos().filter(r => r.ref.rdo && relDiaRDO(r) === RQ.dia).map(r => r.id)); vRelats(); };
  for (const c of V.querySelectorAll('[data-rl]')) c.onclick = () => { const id = c.dataset.rl; if (RQ.sel) { RQ.marc.has(id) ? RQ.marc.delete(id) : RQ.marc.add(id); vRelats(); } else { S.relId = id; vRelats(); window.scrollTo(0, 0); } };
  if ($('#rlDia')) $('#rlDia').onchange = e => { RQ.dia = e.target.value || hoje(); RQ.marc = new Set(relatos().filter(r => r.ref.rdo && relDiaRDO(r) === RQ.dia).map(r => r.id)); vRelats(); };
  if ($('#rlInc')) $('#rlInc').onclick = () => {
    if (!ed) return toast('Seu perfil é de consulta');
    let n = 0;
    for (const r of relatos()) {
      const on = RQ.marc.has(r.id), ja = r.ref.rdo && relDiaRDO(r) === RQ.dia;
      if (on && !ja) { r.ref = { ...r.ref, rdo: 1, rdoDia: RQ.dia }; r.refAt = Date.now(); tocar(r); n++; }
      else if (!on && ja) { r.ref = { ...r.ref, rdo: 0 }; r.refAt = Date.now(); tocar(r); n++; }
    }
    toast(`RDO de ${brData(RQ.dia)}: ${RQ.marc.size} relatório${RQ.marc.size === 1 ? '' : 's'} marcado${RQ.marc.size === 1 ? '' : 's'}`, 3500); RQ.sel = false; vRelats();
  };
  if ($('#rlXl')) $('#rlXl').onclick = async e => { const b = e.target; b.disabled = true; try { await relXlsx(); } catch (x) { toast('Não foi possível gerar o Excel', 4000); } b.disabled = false; };
  if ($('#rlZip')) $('#rlZip').onclick = async e => { const b = e.target; b.disabled = true; b.textContent = 'Gerando…'; try { await relZip(); } catch (x) { toast('Não foi possível gerar o ZIP', 4000); } b.disabled = false; b.textContent = 'ZIP com os arquivos'; };
}
/* ---- cadastro e ficha do relatório ---- */
function vRelatForm() {
  const novo = !!S.relNovo, r = novo ? null : S.recs.get(S.relId), id = novo ? S.relNovo.id : r.id, ed = pode('editar');
  const rf = S.relTmp && S.relTmp.id === id ? S.relTmp.rf : (novo ? {} : r.ref), dis = ed ? '' : 'disabled';
  const arq = relArqs(id), h = hoje(), tipoSel = rf.tipo || 'rir', laudo = rf.laudo || '';
  const dia = rf.data || '', lido = k => rf._l && rf._l[k] ? ' <em class="rfl">lido · confira</em>' : '';
  V.innerHTML = `<p style="margin:0 0 8px"><button class="btn sm" id="rfVolta" type="button">‹ Controle de Relatórios</button></p>
  <h1 style="font-size:24px">${novo ? 'Novo relatório' : esc(rf.num)}</h1>
  ${!novo ? `<p class="note">Cadastrado${rf.criadoPor ? ' por ' + esc(rf.criadoPor) : ''}${rf.reem ? ` · reemitido ${rf.reem}×` : ''}</p>` : ''}
  <section class="card" style="margin-top:10px"><b>Arquivos</b>
   ${ed ? `<div class="row" style="margin-top:8px"><label class="btn pri" style="cursor:pointer;flex:1;text-align:center">📷 Tirar foto<input type="file" accept="image/*" capture="environment" hidden id="rfCam"></label><button class="btn pri" type="button" id="rfEsc" style="flex:1">📄 Escanear documento</button></div><div class="row" style="margin-top:8px"><label class="btn" style="cursor:pointer;flex:1;text-align:center">📎 Anexar PDF ou imagem<input type="file" accept="image/*,application/pdf" multiple hidden id="rfAnx"></label></div><p class="note" style="margin:6px 0 0">"Escanear documento" abre a câmera, uma página por vez, e junta tudo num PDF. O app lê o nº, o tipo e a data para você conferir.</p>` : ''}
   ${arq.length ? `<div class="chips" style="justify-content:flex-start;margin-top:8px">${arq.map((f, i) => `<button type="button" class="chip" data-af="${esc(f.id)}" style="min-height:40px;font-size:14px">${f.tipo === 'pdf' ? '📄' : '🖼'} ${esc(f.nome || ('Arquivo ' + (i + 1)))}</button>`).join('')}</div>` : '<p class="note" style="margin:8px 0 0">Nenhum arquivo. Tire uma foto de cada página ou anexe o PDF.</p>'}
   <div id="rfLeu" class="rfleu" style="display:none"></div></section>
  <section class="card" style="margin-top:12px"><div class="fields">
   <label class="fld" style="grid-column:1/-1"><span>Nº do relatório${lido('num')}</span><input id="rfNum" ${dis} value="${esc(rf.num || '')}" placeholder="26-25-08-RIR-QC-0000-022" autocapitalize="characters"></label>
   <label class="fld"><span>Tipo${lido('tipo')}</span><select id="rfTipo" ${dis}>${REL_TIPOS.map(([k, n]) => `<option value="${k}"${k === tipoSel ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
   <label class="fld"><span>Data de emissão (cabeçalho)${lido('data')}</span><input type="date" id="rfData" ${dis} value="${esc(dia || (novo ? h : ''))}"></label>
   <div class="fld" style="grid-column:1/-1"><span>Laudo</span><div class="seg" role="group" aria-label="Laudo" style="display:grid;grid-template-columns:repeat(3,1fr)">${[['Aprovado', 'Aprovado'], ['Reprovado', 'Reprovado'], ['', 'A informar']].map(([k, n]) => `<button type="button" data-lz="${k}" aria-pressed="${laudo === k}" ${dis}>${n}</button>`).join('')}</div></div>
   <label class="fld" id="rfDLW" style="grid-column:1/-1;${laudo ? '' : 'display:none'}"><span>Data do laudo <i style="font-style:normal;font-weight:400">· quando avaliei</i></span><input type="date" id="rfDL" ${dis} value="${esc(rf.dataLaudo || (laudo ? (novo ? h : (rf.data || h)) : ''))}"><span class="note" style="margin-top:4px">Vem com a data de hoje; mude se avaliou em outro dia. É a data usada no RDO, na etapa do TAG e no Excel.</span></label>
   <label class="fld" id="rfRncW" style="grid-column:1/-1;${laudo === 'Reprovado' ? '' : 'display:none'}"><span>RNC nº (se houver)</span><input id="rfRnc" ${dis} value="${esc(rf.rnc || '')}"></label>
   <label class="fld" style="grid-column:1/-1"><span>Descrição (material, serviço ou local)</span><input id="rfDesc" ${dis} value="${esc(rf.desc || '')}" placeholder="Ex.: Cabo de cobre nu 70 mm²"></label>
   <label class="fld" style="grid-column:1/-1"><span>TAGs (separe por vírgula; vários podem ser do mesmo relatório)</span><input id="rfTags" ${dis} value="${esc((rf.tags || []).join(', '))}" placeholder="Ex.: 08-0000-PIT-001, PIT-003"></label>
   <label class="fld"><span>Fornecedor${lido('forn')}</span><input id="rfForn" ${dis} value="${esc(rf.forn || '')}"></label>
   <label class="fld"><span>Nota fiscal</span><input id="rfNf" ${dis} value="${esc(rf.nf || '')}"></label>
   <label class="fld"><span>Emitido por</span><input id="rfEmi" ${dis} value="${esc(rf.emissor || '')}"></label>
   <label class="fld"><span>Revisão</span><input id="rfRev" ${dis} value="${esc(rf.rev || '')}"></label>
   <label class="fld" style="grid-column:1/-1"><span>Observações</span><textarea id="rfObs" class="inp" rows="2" ${dis}>${esc(rf.obs || '')}</textarea></label></div>
   <label class="chk" id="rfLigW" style="display:none"><input type="checkbox" id="rfLig" ${dis}${rf.ligar === false ? '' : ' checked'}> <span><b>Registrar na etapa do TAG</b><br><span class="note" id="rfLigT"></span></span></label></section>
  <section class="card" style="margin-top:12px"><b>No RDO</b>
   <label class="chk"><input type="checkbox" id="rfRdo" ${dis}${rf.rdo ? ' checked' : ''}> <span><b>Aparece no RDO</b><br><span class="note">Entra em "${REL_TITULO}" em todos os tipos de RDO. Dá para desligar quando quiser.</span></span></label>
   <div id="rfRdoW" style="${rf.rdo ? '' : 'display:none'}"><label class="fld" style="margin-top:8px"><span>Em qual dia</span><input type="date" id="rfRdoDia" ${dis} value="${esc(rf.rdoDia || rf.dataLaudo || dia || h)}"></label>
   <label class="fld" style="margin-top:8px"><span>Descrição no RDO (opcional; em branco usa a descrição e os TAGs)</span><input id="rfRdoTxt" ${dis} value="${esc(rf.rdoTxt || '')}"></label></div></section>
  ${ed ? `<div class="row" style="margin-top:14px"><button class="btn pri" type="button" id="rfSalva" style="flex:1">${novo ? 'Salvar relatório' : 'Salvar alterações'}</button><button class="btn" type="button" id="rfCanc">${novo ? 'Cancelar' : 'Voltar'}</button></div>` : ''}
  ${ed && !novo && pode('admin') ? '<p style="margin-top:16px"><button class="btn sm del" type="button" id="rfDel">Excluir relatório</button></p>' : ''}`;
  const q = s => $(s), val = s => (q(s).value || '').trim();
  let lz = laudo;
  const atualizaLig = () => {
    const tp = q('#rfTipo').value, L = REL_LIG[tp], tags = val('#rfTags'); const w = q('#rfLigW');
    if (L && lz === 'Aprovado' && tags) { w.style.display = ''; q('#rfLigT').textContent = `Marca a etapa "${L[2]}" do TAG como aprovada, com o nº e a data deste relatório.`; } else w.style.display = 'none';
  };
  atualizaLig();
  q('#rfTipo').onchange = atualizaLig; q('#rfTags').oninput = atualizaLig;
  for (const b of V.querySelectorAll('[data-lz]')) b.onclick = () => { lz = b.dataset.lz; for (const x of V.querySelectorAll('[data-lz]')) x.setAttribute('aria-pressed', x === b); q('#rfRncW').style.display = lz === 'Reprovado' ? '' : 'none'; q('#rfDLW').style.display = lz ? '' : 'none'; if (lz && !q('#rfDL').value) q('#rfDL').value = h; atualizaLig(); };
  q('#rfRdo').onchange = e => { q('#rfRdoW').style.display = e.target.checked ? '' : 'none'; if (e.target.checked && !q('#rfRdoDia').value) q('#rfRdoDia').value = (lz && q('#rfDL').value) || q('#rfData').value || h; };
  const lerRf = () => ({ num: relNum(val('#rfNum')), tipo: q('#rfTipo').value, data: q('#rfData').value, laudo: lz, dataLaudo: lz ? q('#rfDL').value : '', rnc: val('#rfRnc'), desc: val('#rfDesc'), tags: val('#rfTags').split(/[,;\n]+/).map(t => t.trim()).filter(Boolean), forn: val('#rfForn'), nf: val('#rfNf'), emissor: val('#rfEmi'), rev: val('#rfRev'), obs: val('#rfObs'), ligar: q('#rfLig') ? q('#rfLig').checked : true, rdo: q('#rfRdo').checked ? 1 : 0, rdoDia: q('#rfRdoDia').value, rdoTxt: val('#rfRdoTxt') });
  const volta = () => { S.relNovo = null; S.relId = ''; S.relTmp = null; vRelats(); window.scrollTo(0, 0); };
  q('#rfVolta').onclick = () => { if (novo) relDescarta(id); volta(); };
  if ($('#rfCanc')) $('#rfCanc').onclick = () => { if (novo) relDescarta(id); volta(); };
  for (const b of V.querySelectorAll('[data-af]')) b.onclick = () => { const f = S.fotos.find(x => x.id === b.dataset.af); if (f) relAbreArq(f); };
  const anexa = async (files, ocr) => {
    const fs = [...files]; if (!fs.length) return; toast('Guardando arquivo(s)…');
    const rf0 = lerRf(); S.relTmp = { id, rf: rf0 };
    await relAddArqs(fs, id, rf0.data || hoje());
    const pdfs = fs.filter(f => /pdf/i.test(f.type) || /\.pdf$/i.test(f.name || '')), imgs = fs.filter(f => !pdfs.includes(f));
    let msg = '';
    if (!rf0.num) {
      toast('Lendo o documento… pode levar alguns segundos', 60000);
      let x = null;
      try { x = (!ocr && pdfs.length) ? await relLer(pdfs[0]) : null; const im2 = ocr || imgs; if (!(x && x.num) && im2.length) x = await relLerFotos(im2) || x; } catch (e) { x = null; }
      toast('', 1);
      if (x && (x.num || x.data)) {
        const l = {}; if (x.num) l.num = 1; if (x.tipo) l.tipo = 1; if (x.data) l.data = 1; if (x.forn) l.forn = 1;
        const o = { ...rf0, num: x.num || rf0.num, tipo: x.tipo || rf0.tipo, data: x.data || rf0.data, forn: rf0.forn || x.forn || '', _l: l }; S.relTmp = { id, rf: o };
        const pg = x.pag ? ` (${x.pag} página${x.pag === 1 ? '' : 's'})` : '';
        msg = `<b>✔ Leitura automática${esc(pg)} · confira antes de salvar</b><br>${[x.num && 'nº ' + esc(x.num), x.tipo && 'tipo: ' + esc(REL_NOME[x.tipo] || ''), x.data && 'emissão ' + esc(brData(x.data)), x.forn && 'fornecedor ' + esc(x.forn)].filter(Boolean).join(' · ')}${x.num && !/^\d{2}-\d{2}-\d{2}-[A-Z]{3}-[A-Z0-9]{2}-\d{4}-\d{3}$/.test(x.num) ? '<br><b>Atenção:</b> o nº não bateu com o formato esperado.' : ''}<br><span class="note">O laudo e os TAGs não são lidos: marque você.</span>`;
      } else msg = x === null && !imgs.length && !pdfs.length ? '' : 'Arquivo guardado. Não consegui ler o nº; digite os dados.';
    }
    S.relLeu = msg; vRelatForm();
  };
  if ($('#rfCam')) $('#rfCam').onchange = e => anexa(e.target.files);
  if ($('#rfEsc')) $('#rfEsc').onclick = () => escaneia((fs, ocr) => anexa(fs, ocr));
  if ($('#rfAnx')) $('#rfAnx').onchange = e => anexa(e.target.files);
  if (S.relLeu) { const e = $('#rfLeu'); if (e) { e.innerHTML = S.relLeu; e.style.display = ''; } S.relLeu = ''; }
  if ($('#rfDel')) $('#rfDel').onclick = () => confirmar('Excluir este relatório do app? Os arquivos deste aparelho também são apagados.', 'Excluir', async () => { const o = S.recs.get(id); o.ref = { ...o.ref, _del: 1 }; o.refAt = Date.now(); tocar(o); const ids = relArqs(id).map(f => f.id); S.fotos = S.fotos.filter(f => f.ref !== id); await fdb.del(ids); toast('Relatório excluído'); volta(); });
  if (!$('#rfSalva')) return;
  $('#rfSalva').onclick = () => {
    const d = lerRf();
    if (!d.num) return toast('Digite o nº do relatório');
    if (!d.data) return toast('Informe a data de emissão do relatório');
    if (d.laudo && !d.dataLaudo) d.dataLaudo = h;
    if (d.rdo && !d.rdoDia) d.rdoDia = d.dataLaudo || d.data;
    /* nº dos TAGs: usa a grafia do cadastro quando o TAG existe no app */
    { const I = indiceTags(), amb = []; d.tags = [...new Set(d.tags.map(t => { const T = acharTag(t.split(/\s+/), I, [...I.keys()]); if (T && T.amb) amb.push(t); return T && T.ids && !T.parcial ? S.recs.get(T.ids[0]).ref.tag : (T && T.ids ? S.recs.get(T.ids[0]).ref.tag : normTag(t)); }))]; if (amb.length) toast(`${amb.join(', ')} serve para mais de um item: digite o TAG completo se quiser um só.`, 6000); }
    relSalvar(d, novo ? null : r, id, volta);
  };
}
function relDescarta(id) { const ids = relArqs(id).map(f => f.id); if (!ids.length) return; S.fotos = S.fotos.filter(f => f.ref !== id); fdb.del(ids); }
const relIgTags = (a, b) => a.length === b.length && a.every(t => b.some(u => tagCasa(t, u) || tagCasa(u, t)));
/* Confere duplicidade (nº já usado com outro TAG; TAG que já tem outro nº) antes de gravar */
function relSalvar(d, r, id, volta) {
  const outros = relatos().filter(x => x.id !== id), mudou = !r || relNum(r.ref.num) !== d.num || !relIgTags(r.ref.tags || [], d.tags);
  const grava = () => {
    let rec;
    if (r) { r.ref = { ...r.ref, ...d }; r.refAt = Date.now(); tocar(r); rec = r; }
    else { rec = { id, mod: 'rel', ref: { ...d, criadoPor: S.cfg.user || '' }, refAt: Date.now(), et: {} }; tocar(rec); }
    relAplicaEtapa(rec); toast('Relatório salvo', 1800); volta();
  };
  const passoTags = () => {
    if (!mudou) return grava();
    const ach = []; for (const t of d.tags) for (const x of outros) if (relNum(x.ref.num) !== d.num && (x.ref.tags || []).some(u => tagCasa(t, u) || tagCasa(u, t))) ach.push({ t, x });
    if (!ach.length) return grava();
    const f = ach[0], igual = f.x.ref.tipo === d.tipo, mais = ach.length > 1 ? ` (e mais ${ach.length - 1})` : '';
    relOpcoes('TAG já tem relatório', `<b>${esc(f.t)}</b> já está cadastrado com o relatório <b>${esc(f.x.ref.num)}</b> (${esc(REL_NOME[f.x.ref.tipo] || '')}, ${esc(relLaudoTxt(f.x).replace(/^./, c => c.toLowerCase()))}${f.x.ref.data ? ' em ' + esc(brData(f.x.ref.data)) : ''})${mais}.${igual && f.x.ref.laudo === 'Aprovado' ? ' <b>Já existe um relatório aprovado do mesmo tipo para este TAG.</b>' : ''}`, [['Cadastrar mesmo assim', 'pri', grava], ['Cancelar', '', () => {}]]);
  };
  if (!mudou) return grava();
  const ig = outros.find(x => relNum(x.ref.num) === d.num);
  if (!ig) return passoTags();
  const tg = ig.ref.tags || [], novos = d.tags.filter(t => !tg.some(u => tagCasa(t, u) || tagCasa(u, t)));
  const moveArq = async () => { for (const f of relArqs(id)) { f.ref = ig.id; await fdb.put(f); } };
  const atualiza = async () => { ig.ref = { ...ig.ref, ...d, tags: [...new Set([...tg, ...d.tags])], reem: (ig.ref.reem || 0) + 1 }; ig.refAt = Date.now(); tocar(ig); await moveArq(); relAplicaEtapa(ig); toast('Relatório reemitido atualizado', 2500); volta(); };
  const junta = async () => { ig.ref = { ...ig.ref, tags: [...new Set([...tg, ...d.tags])] }; ig.refAt = Date.now(); tocar(ig); await moveArq(); toast(`${novos.length} TAG(s) adicionado(s) ao relatório ${ig.ref.num}`, 3000); volta(); };
  if (ig.ref.laudo === 'Reprovado' && (!tg.length || !d.tags.length || relIgTags(tg, d.tags) || !novos.length))
    return relOpcoes('Relatório reprovado já cadastrado', `O nº <b>${esc(d.num)}</b> já está cadastrado como <b>${esc(relLaudoTxt(ig))}</b>${ig.ref.data ? ' em ' + esc(brData(ig.ref.data)) : ''}. É a reemissão do mesmo relatório?${ig.ref.rev && d.rev && ig.ref.rev !== d.rev ? ` <b>Atenção: a revisão mudou (${esc(ig.ref.rev)} → ${esc(d.rev)}).</b>` : ''}`, [['Atualizar o existente (reemissão)', 'pri', atualiza], ['Cadastrar mesmo assim', '', passoTags], ['Cancelar', '', () => {}]]);
  if (novos.length && tg.length)
    return relOpcoes('Número já cadastrado', `O relatório <b>${esc(d.num)}</b> já existe, com ${tg.length > 1 ? 'os TAGs' : 'o TAG'} <b>${esc(tg.join(', '))}</b>. Este está com <b>${esc(d.tags.join(', '))}</b>.`, [[`Adicionar ${novos.join(', ')} ao mesmo relatório`, 'pri', junta], ['Cadastrar mesmo assim', '', passoTags], ['Cancelar', '', () => {}]]);
  relOpcoes('Número já cadastrado', `O relatório <b>${esc(d.num)}</b> já está cadastrado (${esc(relLaudoTxt(ig).replace(/^./, c => c.toLowerCase()))}${ig.ref.data ? ', ' + esc(brData(ig.ref.data)) : ''}).`, [['Cadastrar mesmo assim', 'pri', passoTags], ['Cancelar', '', () => {}]]);
}
/* Bloco na ficha do TAG */
function relNaFicha(r) {
  const L = relatos().filter(x => (x.ref.tags || []).some(t => tagCasa(t, r.ref.tag))).sort((a, b) => (b.ref.data || '').localeCompare(a.ref.data || '')); if (!L.length) return '';
  return `<div style="margin:0 0 10px"><b style="font-size:14px">Relatórios deste TAG · ${L.length}</b>${L.map(x => `<a class="atf" href="#relats" data-relf="${esc(x.id)}" style="border-color:${relCorL(x)};background:#fff;margin:6px 0 0"><b>${esc(x.ref.num)}</b> <b style="color:${relCorL(x)}">· ${esc(relLaudoTxt(x))}</b><br><span class="note">${esc(REL_NOME[x.ref.tipo] || '')} · emissão ${esc(brData(x.ref.data))}${relDtLaudo(x) ? ' · laudo ' + esc(relDtLaudo(x)) : ''}</span></a>`).join('')}</div>`;
}
/* Excel do controle e ZIP dos arquivos */
const REL_COLS = [['Nº do relatório', 30], ['Tipo', 22], ['Emissão', 11], ['Descrição', 34], ['TAGs', 30], ['Fornecedor', 22], ['NF', 12], ['Laudo', 12], ['Data do laudo', 12], ['RNC', 10], ['Revisão', 9], ['Emitido por', 18], ['No RDO de', 11], ['Observações', 30], ['Arquivos', 9]];
const relLinhas = () => relatos().sort((a, b) => (a.ref.data || '').localeCompare(b.ref.data || '') || String(a.ref.num).localeCompare(String(b.ref.num))).map(r => [r.ref.num, REL_NOME[r.ref.tipo] || '', brData(r.ref.data), r.ref.desc || '', (r.ref.tags || []).join(', '), r.ref.forn || '', r.ref.nf || '', r.ref.laudo || 'A informar', relDtLaudo(r), r.ref.rnc || '', r.ref.rev || '', r.ref.emissor || '', r.ref.rdo ? brData(relDiaRDO(r)) : '', r.ref.obs || '', relArqs(r.id).length]);
async function relXlsxBlob() {
  const titulo = `CONTROLE DE RELATÓRIOS - ${OBRA.toUpperCase()} - ${brData(hoje())}`, linhas = relLinhas();
  try {
    await load('exceljs');
    const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet('Relatórios', { views: [{ state: 'frozen', ySplit: 2 }], pageSetup: { orientation: 'landscape', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
    const brd = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } }, fonte = { name: 'Aptos Narrow', size: 9 };
    ws.columns = REL_COLS.map(c => ({ width: c[1] })); ws.mergeCells(1, 1, 1, REL_COLS.length);
    const t = ws.getCell(1, 1); t.value = titulo; t.font = { ...fonte, size: 14, bold: true, color: { argb: 'FFFFFFFF' } }; t.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F2A4A' } }; t.alignment = { horizontal: 'center', vertical: 'middle' }; ws.getRow(1).height = 30;
    const hr = ws.getRow(2); hr.height = 28; REL_COLS.forEach((c, j) => { const x = hr.getCell(j + 1); x.value = c[0]; x.font = { ...fonte, bold: true, color: { argb: 'FF0F2A4A' } }; x.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDFE6EF' } }; x.border = brd; x.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; });
    linhas.forEach((l, i) => { const row = ws.getRow(i + 3); l.forEach((v, j) => { const x = row.getCell(j + 1); x.value = v === '' ? null : v; x.border = brd; x.alignment = { horizontal: [0, 3, 4, 13].includes(j) ? 'left' : 'center', vertical: 'middle', wrapText: true }; x.font = j === 7 ? { ...fonte, bold: true, color: { argb: v === 'Aprovado' ? 'FF1F7A3A' : v === 'Reprovado' ? 'FFC0261B' : 'FF6B6B66' } } : fonte; }); });
    ws.autoFilter = { from: { row: 2, column: 1 }, to: { row: 2, column: REL_COLS.length } };
    return new Blob([await wb.xlsx.writeBuffer()], { type: XMIME });
  } catch (e) {
    await load('xlsx'); const ws = XLSX.utils.aoa_to_sheet([[titulo], REL_COLS.map(c => c[0]), ...linhas]); ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: REL_COLS.length - 1 } }]; ws['!cols'] = REL_COLS.map(c => ({ wch: c[1] }));
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Relatórios'); return blobXlsx(wb);
  }
}
async function relXlsx() { await entregar(await relXlsxBlob(), `Controle_de_relatorios_${OBRA.replace(/\s+/g, '')}_${hoje()}.xlsx`, false); }
async function relZip() {
  await load('jszip'); const z = new JSZip(); let n = 0;
  z.file(`Controle_de_relatorios_${hoje()}.xlsx`, await relXlsxBlob());
  for (const r of relatos()) { const L = relArqs(r.id); for (let i = 0; i < L.length; i++) { const f = L[i], ext = f.tipo === 'pdf' ? 'pdf' : 'jpg', b64 = String(f.src).split(',')[1] || ''; if (!b64) continue; z.file(`${String(r.ref.num).replace(/[^\w.-]+/g, '_')}${L.length > 1 ? '_' + (i + 1) : ''}.${ext}`, b64, { base64: true }); n++; } }
  await entregar(await z.generateAsync({ type: 'blob' }), `Relatorios_${OBRA.replace(/\s+/g, '')}_${hoje()}.zip`, false);
  toast(`ZIP com ${n} arquivo${n === 1 ? '' : 's'} e o Excel do controle`, 3500);
}
/* Cartão "Controle de Relatórios" (tela Itens) e janela do botão + (Lançar) */
function relTile() {
  const tot = relatos(), ap = tot.filter(r => r.ref.laudo === 'Aprovado').length, rp = tot.filter(r => r.ref.laudo === 'Reprovado').length, nr = tot.filter(r => r.ref.rdo).length;
  const ult = tot.map(r => r.ref.data || '').sort().pop(), sem = tot.length - ap - rp;
  return `<button type="button" class="rtile" id="rtile"><span class="rth">Controle de Relatórios<s>Abrir ›</s></span>${tot.length ? `<span class="rts"><span><b>${tot.length}</b>cadastrado${tot.length === 1 ? '' : 's'}</span><span><b style="color:#1f7a3a">${ap}</b>aprovado${ap === 1 ? '' : 's'}</span><span><b style="color:#c0261b">${rp}</b>reprovado${rp === 1 ? '' : 's'}</span><span><b style="color:#6d28d9">${nr}</b>no RDO</span></span>
    <span class="rtb"><i style="width:${Math.round(ap / tot.length * 100)}%;background:#1f7a3a"></i><i style="width:${Math.round(sem / tot.length * 100)}%;background:#c9c9c2"></i><i style="width:${Math.round(rp / tot.length * 100)}%;background:#c0261b"></i></span>
    <span class="rtn">RIR, inspeções, testes e calibrações${ult ? ' · último: ' + brData(ult).slice(0, 5) : ''}</span>` : '<span class="rtn" style="margin-top:6px">RIR, inspeções, testes e calibrações. Toque para cadastrar o primeiro relatório por foto ou PDF.</span>'}</button>`;
}
function relNovoAbre() { S.relNovo = { id: 'rel:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) }; S.relId = ''; S.relTmp = null; if (location.hash === '#relats') vRelats(); else location.hash = 'relats'; window.scrollTo(0, 0); }
function fechaLancar() { const x = document.getElementById('lcJan'); if (!x) return; x.classList.remove('on'); setTimeout(() => x.remove(), 220); }
function abreLancar() {
  if (document.getElementById('lcJan')) return fechaLancar();
  const I = {
    mais: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    zap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>',
    doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>',
    at: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l9 16H3zM12 10v4M12 17v.5"/></svg>' };
  const el = document.createElement('div'); el.id = 'lcJan';
  el.innerHTML = `<div class="lcd"></div><div class="lcs" role="dialog" aria-label="O que você quer lançar?"><div class="lcg"></div><h4>O que você quer lançar?</h4><div class="lcb">
    <a href="#lancar">${I.mais}<b>Avanço de um item</b><small>Buscar o TAG e marcar a etapa</small></a>
    <a href="#msg">${I.zap}<b>Mensagem do WhatsApp</b><small>Colar e lançar vários itens</small></a>
    <a href="#relats" class="r" data-novo="1">${I.doc}<b>Relatório</b><small>Foto, PDF ou escaneamento</small></a>
    <a href="#aten">${I.at}<b>Ponto de atenção</b><small>Avisar o gestor</small></a></div></div>`;
  document.body.appendChild(el);
  el.querySelector('.lcd').onclick = fechaLancar;
  for (const a of el.querySelectorAll('a')) a.onclick = ev => { ev.preventDefault(); fechaLancar(); if (a.dataset.novo) relNovoAbre(); else if (location.hash === a.getAttribute('href')) render(); else location.hash = a.getAttribute('href').slice(1); };
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
}
document.addEventListener('click', ev => {
  const rt = ev.target.closest && ev.target.closest('#rtile'); if (rt) { location.hash = 'relats'; return; }
  const b = ev.target.closest && ev.target.closest('#nav a.lanc');
  if (b && pode('editar')) { ev.preventDefault(); abreLancar(); }
});
document.addEventListener('keydown', ev => { if (ev.key === 'Escape') fechaLancar(); });
window.addEventListener('hashchange', fechaLancar);
/* ===== Registro fotográfico: fotos ficam só neste aparelho e entram no PDF do RDO ===== */
S.fotos = S.fotos || [];
const fotosDe = ref => S.fotos.filter(f => f.ref === ref).sort((a, b) => a.at - b.at);
function reduzFoto(file) { return new Promise(ok => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => { const k = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok({ src: c.toDataURL('image/jpeg', 0.8), w: c.width, h: c.height }); }; im.onerror = () => { URL.revokeObjectURL(u); ok(null); }; im.src = u; }); }
async function addFotos(files, ref, dia) {
  let n = 0;
  for (const f of files) { const x = await reduzFoto(f); if (!x) continue; const o = { id: 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), obra: OB.atual, ref, dia, leg: '', rdo: true, ...x, at: Date.now(), by: S.cfg.user }; S.fotos.push(o); await fdb.put(o); n++; }
  return n;
}
function fotosHTML(ref, titulo, nota) {
  const L = fotosDe(ref);
  return `<div class="card fts" style="margin-top:12px"><b style="font-size:18px">${titulo}</b>${nota ? `<p class="note" style="margin:4px 0 8px">${nota}</p>` : ''}<label class="btn pri" style="cursor:pointer;width:100%">📷 Tirar foto ou escolher da galeria<input type="file" accept="image/*" multiple hidden data-fref="${esc(ref)}"></label>
  ${L.length ? `<div class="ftg">${L.map((f, i) => `<figure class="ftc"><img src="${f.src}" alt="Foto ${i + 1}"><figcaption><textarea class="inp" rows="3" data-fleg="${f.id}" placeholder="Legenda (opcional)">${esc(f.leg)}</textarea><div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-top:4px"><label class="chk" style="margin:0;font-size:13px"><input type="checkbox" data-frdo="${f.id}"${f.rdo ? ' checked' : ''}> No RDO</label>${f.ref.startsWith('aten:') ? `<label class="fld" style="margin:0;font-size:12px"><span>Dia no RDO</span><input type="date" data-fdia="${f.id}" value="${esc(f.dia)}"></label>` : ''}<button class="btn sm del" type="button" data-fdel="${f.id}" aria-label="Apagar foto">🗑</button></div></figcaption></figure>`).join('')}</div>` : '<p class="note" style="margin:8px 0 0">Nenhuma foto ainda. As fotos ficam só neste aparelho e entram no PDF do RDO.</p>'}</div>`;
}
function ligaFotos(redraw) {
  for (const inp of document.querySelectorAll('[data-fref]')) inp.onchange = async () => { const fs = [...inp.files]; if (!fs.length) return; toast('Preparando fotos…'); const ref = inp.dataset.fref, dia = ref.startsWith('rdo:') ? ref.slice(4) : hoje(); const n = await addFotos(fs, ref, dia); toast(n + ' foto(s) adicionada(s)'); redraw(); };
  const acha = id => S.fotos.find(f => f.id === id);
  for (const x of document.querySelectorAll('[data-fleg]')) x.onchange = () => { const f = acha(x.dataset.fleg); if (f) { f.leg = x.value.trim(); fdb.put(f); } };
  for (const x of document.querySelectorAll('[data-fdia]')) x.onchange = () => { const f = acha(x.dataset.fdia); if (f && x.value) { f.dia = x.value; fdb.put(f); } };
  for (const x of document.querySelectorAll('[data-frdo]')) x.onchange = () => { const f = acha(x.dataset.frdo); if (f) { f.rdo = x.checked; fdb.put(f); } };
  for (const x of document.querySelectorAll('[data-fdel]')) x.onclick = () => confirmar('Apagar esta foto deste aparelho?', 'Apagar', async () => { S.fotos = S.fotos.filter(f => f.id !== x.dataset.fdel); await fdb.del(x.dataset.fdel); redraw(); });
}
/* Fotos que entram no RDO do período: as gerais dos dias do período e as dos pontos de atenção que aparecem nele */
function fotosRDO(p, atens) {
  const dl = diasP(p), ger = [], at = [];
  if (!dl) return { ger, at }; /* RDO geral: sem fotos */
  const dias = new Set(dl);
  for (const f of S.fotos) if (f.rdo && f.ref.startsWith('rdo:') && dias.has(f.ref.slice(4))) ger.push(f);
  for (const r of atens || []) for (const f of fotosDe('aten:' + r.id)) if (f.rdo && dias.has(f.dia)) at.push({ ...f, aten: r });
  ger.sort((a, b) => (a.ref + a.at).localeCompare(b.ref + b.at));
  return { ger, at };
}
const legFoto = (f, i) => `Foto ${i + 1}` + (f.leg ? ' · ' + f.leg : f.aten ? ' · ' + f.aten.ref.titulo : '');
/* Aviso na ficha do item */
function atenNaFicha(r) {
  const L = atenAbertos().filter(a => (a.ref.tags || []).some(t => tagCasa(t, r.ref.tag))); if (!L.length) return '';
  return L.map(a => { const P = PRIO[a.ref.prio] || PRIO['Média']; return `<a class="atf" href="#aten" data-atf="${esc(a.id)}" style="border-color:${P[1]};background:${P[2]}"><b style="color:${P[1]}">⚠ Ponto de atenção</b> <span class="sel" style="background:${P[1]}">${P[0]}</span> ${esc(a.ref.titulo)}<span class="note"> · desde ${brData(atenInfo(a).data).slice(0, 5)}</span></a>`; }).join('');
}

/* ================= RDO ENXUTO, RDO DA SEMANA E CURVA S =================
   Monta os dados uma vez (dadosRDO) e gera e-mail, texto e PDF a partir deles. */
const GRUPOS = [
  { k: 'cabos', nome: 'Lançamento de cabos', curto: 'Cabos', cor: '#2557d6', mod: 'cabos', ums: 'cabos' },
  { k: 'instr', nome: 'Montagem de instrumentos', curto: 'Instrumentos', cor: '#1f7a6d', mod: 'instr', ums: 'instrumentos' },
  { k: 'infra', nome: 'Infraestrutura', curto: 'Infraestrutura', cor: '#a0521d', mod: 'infra', ums: 'itens' },
  { k: 'equip', nome: 'Montagem de equipamentos', curto: 'Equipamentos', cor: '#6b3fb5', mod: 'equip', ums: 'equipamentos' },
  { k: 'aterr', nome: 'Aterramento', curto: 'Aterramento', cor: '#2f6b3a', mod: 'equip', ums: 'itens' },
  { k: 'spda', nome: 'SPDA', curto: 'SPDA', cor: '#7a5c00', mod: 'equip', ums: 'itens' },
  { k: 'ilum', nome: 'Iluminação', curto: 'Iluminação', cor: '#b8860b', mod: 'equip', ums: 'itens' },
  { k: 'fo', nome: 'Fibra óptica', curto: 'Fibra óptica', cor: '#0e7490', mod: 'equip', ums: 'itens' },
  { k: 'cftv', nome: 'CFTV', curto: 'CFTV', cor: '#5b5f97', mod: 'equip', ums: 'itens' },
  { k: 'eletroc', nome: 'Eletrocentro', curto: 'Eletrocentro', cor: '#b03a6f', mod: 'equip', ums: 'itens' },
  { k: 'comp', nome: 'Compressor', curto: 'Compressor', cor: '#4a6572', mod: 'equip', ums: 'itens' },
  { k: 'biru', nome: 'Biruta', curto: 'Biruta', cor: '#c2571a', mod: 'equip', ums: 'itens' }
];
const ORDEM_AV = ['instr', 'cabos', 'infra', 'equip', 'eletroc', 'comp', 'biru', 'aterr', 'spda', 'ilum', 'fo', 'cftv'];
const grupo = k => GRUPOS.find(g => g.k === k);
const doGrupo = g => doMod(g.mod).filter(r => grupoDe(r) === g.k);
/* Eletrocentro é um item só: o avanço dele é contado pelas etapas */
function sitEtapas(rs) { const o = { ok: 0, and: 0, nini: 0, fail: 0 }; for (const r of rs) for (const e of ets(r)) { const z = estado(e, r.et[e.k]); if (z === 'na') continue; if (z === 'ok') o.ok++; else if (z === 'fail') o.fail++; else if (z) o.and++; else o.nini++; } return o; }
const porEtapa = g => g.k === 'eletroc';
function sitLista(rs) { const o = { ok: 0, and: 0, nini: 0, fail: 0 }; for (const r of rs) { const st = status(r); if (st.k === 'ok') o.ok++; else if (st.k === 'fail') o.fail++; else if (st.ini) o.and++; else o.nini++; } return o; }
/* Nomes curtos das etapas para o RDO */
const CURTO = {
  instr: { calib: 'calibração', plaq: 'plaqueta de TAG', local: 'instalação no local', infra: 'infra', aterr: 'aterramento', conex: 'conexão elétrica', proc: 'processo', anilha: 'anilhas', ttub: 'teste do tubing', tmalha: 'teste de malha' },
  cabos: { lanc: 'lançamento', amar: 'amarração', term1: 'terminação 1ª', term2: 'terminação 2ª', ident1: 'identificação 1ª', ident2: 'identificação 2ª', teste: 'teste do cabo', lig: 'cabo ligado' },
  infra: { mont: 'montagem', sup: 'instalação de suportes', aterr: 'aterramento' },
  equip: { base: 'base / fundação', mont: 'montagem', fix: 'fixação', aterr: 'aterramento', conex: 'conexão elétrica', ident: 'identificação', teste: 'teste / energização', spda: 'instalação do SPDA', acesso: 'estrutura de acesso', alim: 'alimentação elétrica' }
};
const curtoE = (e, r) => { const t = ((MODS[r.mod].rotTipo || {})[r.ref.tipo] || {})[e.k]; return t ? t.toLowerCase() : (CURTO[r.mod] || {})[e.k] || e.l.toLowerCase(); };
/* junta "terminação 1ª" + "terminação 2ª" em "terminação 1ª/2ª" (quando têm a mesma marcação) */
function juntaPontas(L) {
  const out = [];
  for (const x of L) {
    const m = /^(.*) (1ª)$/.exec(x.l);
    if (m) { const y = L.find(z => z.l === m[1] + ' 2ª' && !!z.hoje === !!x.hoje && !z.usado); if (y) { y.usado = 1; out.push({ ...x, l: m[1] + ' 1ª/2ª' }); continue; } }
    if (!x.usado) out.push(x);
  }
  return out;
}
/* Montagem completa de um item: todas as etapas feitas (no instrumento, exceto o teste de malha) */
function montagem(r) {
  const E = ets(r).filter(e => !(r.mod === 'instr' && e.k === 'tmalha'));
  let n = 0, na = 0, ult = ''; for (const e of E) { const x = r.et[e.k], s = estado(e, x); if (s === 'na') na++; else if (s === 'ok') { n++; if (x.data > ult) ult = x.data; } }
  return { n, tot: E.length - na, ok: n === E.length - na, ult };
}
/* Cabos de um instrumento: mesma TAG, ou o instrumento como DE/PARA */
function cabosDoInstr(r) {
  const t = compacto(r.ref.tag); if (!t) return [];
  return doMod('cabos').filter(c => compacto(c.ref.tag) === t || compacto(c.ref.destino) === t || compacto(c.ref.origem) === t);
}
/* ---------- Semanas da programação ---------- */
function rotSem(seg) {
  const ws = doMod('prog').filter(r => r.ref.tipo === 'semana' && r.ref.seg === seg);
  for (const w of ws) { const m = /(?:^|[^a-z0-9])s\s*-?\s*(\d{1,2})(?![0-9])/i.exec(`${w.ref.nome || ''} ${w.ref.arquivo || ''}`); if (m) return 'S' + pad2(+m[1]); }
  return seg ? 'semana de ' + brData(seg).slice(0, 5) : '';
}
const temProgE = (sem, X, D) => { try { if (sem) return !!(X.semRot || D.semRot); const p = X.p || D.p; return diasP(p) === null ? semanas().some(w => w <= fimP(p)) : semsDoPeriodo(p).length > 0; } catch (e) { return false; } };
const semsDoPeriodo = p => { const ds = diasP(p) || []; const sems = semanas(); return [...new Set(ds.map(segunda))].filter(s => sems.includes(s)).sort(); };
/* ---------- Programação × executado, com a montagem por TAG ---------- */
function fonteTag(txt) {
  try {
    const pal = String(txt || '').split(/[\s,;()]+/).filter(Boolean), I = indiceTags(), T = acharTag(pal, I, [...I.keys()]);
    if (!T || T.amb || !T.ids || !T.ids.length || !/\d/.test(T.c)) return '';
    const rs = T.ids.map(id => S.recs.get(id)).filter(vivo), r = rs.find(x => x.mod === 'instr') || rs.find(x => x.mod === 'equip') || rs[0];
    return r ? 'tag:' + r.id : '';
  } catch (e) { return ''; }
}
function infoTag(f, d) {
  const r = S.recs.get(String(f).slice(4)); if (!vivo(r)) return null;
  const mt = montagem(r), hojeN = ets(r).filter(e => estado(e, r.et[e.k]) === 'ok' && r.et[e.k].data === d).length;
  return { r, mt, real: mt.ok && mt.ult === d ? 1 : 0, mexeu: hojeN > 0 };
}
/* Itens com avanço no período (etapas com data no período ou produção lançada) */
const iniNo = (r, p) => ets(r).filter(e => estado(e, r.et[e.k]) === 'prog' && noDia((r.et[e.k] || {}).ini, p));
function movItem(r, p) {
  const feitas = ets(r).filter(e => estado(e, r.et[e.k]) === 'ok' && noDia(r.et[e.k].data, p));
  const md = r.mod === 'infra' || r.mod === 'equip' ? metrosItem(r, p) : null;
  const todos = meds(r).filter(x => noDia(x.data, p)), ms = todos.filter(x => !x.e), mse = todos.filter(x => x.e);
  const inic = iniNo(r, p);
  return feitas.length || todos.length || inic.length ? { feitas, ms, mse, md, inic } : null;
}
/* Um item conta como "programado" se alguma atividade programada no período o cobre (pela fonte do realizado) */
function cobertoPor(r, mv, fontes, p) {
  for (const f of fontes) {
    if (!f || f === 'manual') continue;
    if (f.startsWith('tag:')) { if (f.slice(4) === r.id) return true; continue; }
    const [t, a, b, c] = f.split(':');
    if (t === 'mont' && a === 'instr' && r.mod === 'instr') { const x = r.et.local || {}; if (mv.feitas.some(e => e.k === 'local') || (x.st === 'prog' && p && noDia(x.ini, p))) return true; continue; }
    if (t === 'cabos_m' && r.mod === 'cabos' && (!a || r.ref.disc === a) && mv.feitas.some(e => e.k === 'lanc')) return true;
    if (t === 'infra_m' && r.mod === 'infra' && (!a || r.ref.tipo === a)) return true;
    if (t === 'equip_u' && r.mod === 'equip' && (!a || r.ref.tipo === a) && mv.ms.length) return true;
    if (t === 'etapa' && r.mod === a && casaC(r, c) && (mv.feitas.some(e => e.k === b) || (mv.mse || []).some(e => e.e === b))) return true;
  }
  return false;
}
/* Junta o avanço dos itens à atividade programada correspondente; o resto vai para "Não programadas" */
function mesclaAv(X) {
  if (!X.grupos) return null;
  const ids = new Set([...X.prog.cron, ...X.prog.nd].map(x => x.i)), by = new Map(), np = [];
  for (const g of X.grupos) { const f = []; for (const it of g.itens) { if (it.pi >= 0 && ids.has(it.pi)) { if (!by.has(it.pi)) by.set(it.pi, []); by.get(it.pi).push({ it, g }); } else f.push(it); } if (f.length) np.push({ ...g, itens: f }); }
  const man = (X.fora || []).filter(x => x.origem !== 'Controle do app');
  return { by, np, man, n: np.reduce((a, g) => a + g.itens.length, 0) + man.length };
}
function linhaAtiv(x, sem) {
  if (x.per) {
    const p = x.r.ref, its = (x.itens || []).filter(i => i.q), un1 = [...new Set(its.map(i => i.un || ''))], somaIt = !x.meta && its.length && un1.length === 1 ? Math.round(its.reduce((a, i) => a + nn(i.q), 0) * 100) / 100 : 0, realF = x.real || somaIt, u = p.un || '', unF = u || (somaIt ? un1[0] : ''), st = x.st, pa = Math.round(pct(x.acum, x.meta)), l = p.atividade + (p.desc ? ` (${p.desc.charAt(0).toLowerCase() + p.desc.slice(1)})` : '');
    const txt = x.meta ? (st === 'ok' ? `Atendida · ${fm(x.acum)} de ${fm(x.meta)} ${u} (${pa}%)${x.acum > x.meta + 1e-9 ? ` (+${fm(Math.round((x.acum - x.meta) * 100) / 100)} além do programado)` : ''}` : st === 'parc' ? `Parcial · ${fm(x.real)} ${u} no dia (${Math.round(pct(x.real, x.meta))}% da meta) · acumulado ${fm(x.acum)} de ${fm(x.meta)} (${pa}%)` : `Não atendida no dia · acumulado ${fm(x.acum)} de ${fm(x.meta)} ${u} (${pa}%)`) : st === 'parc' ? 'Em andamento' + (realF ? ` · ${fm(realF)} ${unF}`.trimEnd() : '') : st === 'ok' ? 'Atendida' + (realF ? ` · ${fm(realF)} ${unF}`.trimEnd() : '') : 'Não atendida';
    return { l, sub: '', prev: x.meta || '', real: realF, un: unF, itens: x.itens || [], obs: x.obs || [], st, txt, tagApp: '', per: true, prio: x.prio, acum: x.acum, meta: x.meta, metaTxt: x.meta ? `meta ${fm(x.meta)} ${u} no período` : 'sem meta' };
  }
  const p = x.r.ref, tag = p.fonte && p.fonte.startsWith('tag:') ? S.recs.get(p.fonte.slice(4)) : null;
  let st = x.st, txt = TXT_A[st];
  if (st === 'ok' && x.real > x.prev + 1e-9) txt += ` (+${fm(Math.round((x.real - x.prev) * 100) / 100)} além do programado)`;
  if (st === 'parc') txt = x.det ? 'Parcial · ' + x.det : `Parcial (${Math.round(pct(x.real, x.prev))}%)`;
  if (st === 'rep') txt = 'Reprogramada · ' + x.det.replace('reprogramada ', '');
  const sub = [p.edt || (p.item ? 'Item ' + p.item : ''), p.pai || p.disc, vivo(tag) ? `vinculada ao ${tag.ref.tag} no app (montagem = todas as etapas${tag.mod === 'instr' ? ', exceto teste de malha' : ''})` : ''].filter(Boolean).join(' · ');
  return { l: p.atividade, sub, prev: x.prev, real: x.real, un: p.un || '', st, txt, tagApp: vivo(tag) ? tag.ref.tag : '' };
}
function progRDO(p) {
  const L = progP(p).filter(x => ehEI(x.r.ref.disc) && acompOn(x.r)).map(x => {
    const f = x.r.ref.fonte || '';
    if (f.startsWith('tag:') && x.real < x.prev - 1e-9) {
      const ds = diasP(p) || [fimP(p)]; let mexeu = false, it = null;
      for (const d of ds) { const i = infoTag(f, d); if (i) { it = i; if (i.mexeu) mexeu = true; } }
      if (it && (mexeu || x.real > 0)) return { ...x, st: 'parc', det: `${it.mt.n} de ${it.mt.tot} etapas` };
    }
    return x;
  }).filter(x => x.st !== 'prog');
  return L;
}
const progOut = p => progP(p).filter(x => !ehEI(x.r.ref.disc) && acompOn(x.r) && x.st !== 'prog');
/* Programações (semana do Excel ou período do e-mail) que cobrem o período do RDO */
const progsDoP = p => doMod('prog').filter(r => r.ref.tipo === 'semana' && (r.ref.dias || []).some(d => noDia(d, p))).sort((a, b) => (a.ref.ini || '').localeCompare(b.ref.ini || ''));
const rotBase = w => w.ref.via === 'email' || w.ref.via === 'manual' ? `${w.ref.origem || (w.ref.via === 'email' ? 'e-mail da contratada' : 'lançada à mão')} (${brData(w.ref.dias[0]).slice(0, 5)} a ${brData(w.ref.dias[w.ref.dias.length - 1]).slice(0, 5)})` : `planilha ${rotSem(w.ref.seg)}`;
/* Avanço da programação por disciplina: executado ÷ programado no período (semana do Excel ou período do e-mail) */
function avancoProg(d) {
  const G = new Map();
  for (const r of ativs()) {
    if (!acompOn(r)) continue; let meta = 0, acum = 0, dia = 0;
    if (r.ref.per) { if (!(d >= r.ref.ini && d <= r.ref.fim) || r.ref.prio === 'O' || !(nn(r.ref.meta) > 0)) continue; meta = nn(r.ref.meta); for (const dd of listaDias(r.ref.ini, d)) if (dd <= hoje()) acum += execDia(r, dd).q; dia = d <= hoje() ? execDia(r, d).q : 0; }
    else { const ks = Object.keys(r.ref.prev || {}).filter(k => r.ref.prev[k] > 0 && segunda(k) === segunda(d)); if (!ks.length) continue; for (const k of ks) { meta += r.ref.prev[k]; if (k <= d && k <= hoje()) acum += Math.min(realDe(r, k).q, r.ref.prev[k]); } if (ks.includes(d) && d <= hoje()) dia = Math.min(realDe(r, d).q, r.ref.prev[d]); }
    const g = discGrupo(r.ref.disc), o = G.get(g) || { g, meta: 0, acum: 0, dia: 0 }; o.meta += meta; o.acum += Math.min(acum, meta); o.dia += Math.min(dia, meta); G.set(g, o);
  }
  return ['E&I', 'Civil', 'Mecânica'].filter(g => G.has(g)).map(g => { const o = G.get(g); return { g, dia: pct(o.dia, o.meta), acum: pct(o.acum, o.meta) }; });
}
/* ---------- Monta todos os dados do RDO ---------- */

/* ===== Atividades não programadas: linhas de cada item (e-mail e PDF) ===== */
const capL = t => t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
function etLin(it, soHoje) { /* linhas de etapas: no RDO enxuto só o que foi feito no dia; no detalhado tudo, com as datas */
  const f = x => { const d = x.d ? brData(x.d).slice(0, 5) : '', ini = x.ini ? brData(x.ini).slice(0, 5) : '';
    return x.st === 'ok' ? (!soHoje || it.per ? (d ? `concluída em ${d}` : 'concluída') : 'concluída') : (!soHoje || it.per ? (ini ? `em andamento desde ${ini}` : d ? `em andamento (lançado em ${d})` : 'em andamento') : 'em andamento'); };
  return [...(it.conc || []).map(x => ({ ...x, st: 'ok' })), ...(it.andam || []).map(x => ({ ...x, st: 'and' }))].filter(x => !soHoje || x.hoje).map(x => ({ lb: capL(x.lb || x.l), s: f(x), st: x.st, obs: x.obs || '' }));
}
const npLinhas = (it, seta) => { const o = [];
  const det = !!(S.rdo && S.rdo.enx === false);
  for (const x of etLin(it, !det)) { o.push(`${x.lb} §${x.st}§${x.s}`); if (x.obs) o.push(seta + ' ' + x.obs); }
  if (it.pend.length) o.push('Pendência: ' + it.pend.join('; '));
  if (it.cabo) o.push('Cabo: ' + it.cabo);
  return o; };
const npPlano = t => t.replace(/ §(ok|and)§/, ' - ');
function npEmailHTML(MX, extra) {
  const F = 'font-family:Segoe UI,Arial,Helvetica,sans-serif;', P = `${F}font-size:13px;color:#141414;`, MU = '#6b6b66', LIN = '#e3e3de';
  const dv = (t, ind) => { const m = /^(.*) §(ok|and)§(.*)$/.exec(t); return m ? `<div style="${P}margin:2px 0 0 4px">• ${esc(m[1])} — <b style="color:${m[2] === 'ok' ? '#1c7a3e' : '#9a6a00'}">${esc(m[3])}</b></div>` : `<div style="${P}margin:1px 0 0 ${ind ? 22 : 0}px;color:#57574f">${esc(t)}</div>`; };
  const lin = it => npLinhas(it, '↳').map(t => dv(t, t.startsWith('↳'))).join('');
  const il = it => `<div style="${P}margin:7px 0 0"><b>${esc(it.tag)}</b>${it.desc || it.refI ? ` <span style="font-size:12px;color:${MU}">${it.desc ? '· ' + esc(it.desc) : ''}${it.refI ? ' · ref. ' + esc(it.refI) : ''}</span>` : ''}</div>${lin(it)}${extra ? extra(it) : ''}`;
  let h = MX.np.map(g => `<p style="${F}font-size:13px;font-weight:700;color:#141414;margin:14px 0 2px;padding-bottom:3px;border-bottom:1px solid ${LIN}">${esc(g.nome)} <span style="font-weight:400;font-size:12px;color:${MU}">· ${g.itens.length} ${g.itens.length === 1 ? 'item' : 'itens'}${g.ref ? ' · ref. ' + esc(g.ref) : ''}</span></p>${g.itens.map(il).join('')}`).join('');
  if (MX.man.length) h += `<p style="${F}font-size:13px;font-weight:700;color:#141414;margin:14px 0 2px;padding-bottom:3px;border-bottom:1px solid ${LIN}">Lançamentos manuais</p>` + MX.man.map(x => `<div style="${P}margin:7px 0 0"><b>${esc(x.l)}</b> <span style="font-size:12px;color:${MU}">· ${esc(String(x.q))} ${esc(x.un || '')}${x.sub ? ' · ' + esc(x.sub) : ''}</span></div>`).join('');
  return h;
}
function pdfNP(doc, MX, y, AT, M = 12, W = 210, extra, nova) {
  const np = () => { if (nova) return nova(); doc.addPage(); return 14; };
  const lin = it => npLinhas(it, '>');
  y += 5;
  for (const g of MX.np) {
    if (y > 262) { y = np(); }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(20); doc.text(pdfTxt(g.nome), M + 1, y);
    const wN = doc.getTextWidth(pdfTxt(g.nome)); doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(110); doc.text(pdfTxt(` · ${g.itens.length} ${g.itens.length === 1 ? 'item' : 'itens'}${g.ref ? ' · ref. ' + g.ref : ''}`), M + 1 + wN, y);
    doc.setDrawColor(200); doc.setLineWidth(0.2); doc.line(M, y + 1.6, W - M, y + 1.6); y += 6;
    for (const it of g.itens) {
      if (y > 272) { y = np(); }
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(20); doc.text(pdfTxt(it.tag), M + 3, y);
      const wT = doc.getTextWidth(pdfTxt(it.tag)); if (it.desc || it.refI) { doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(110); doc.text(pdfTxt((it.desc ? ' · ' + it.desc : '') + (it.refI ? ' · ref. ' + it.refI : '')), M + 3 + wT, y); } y += 4.2;
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(70);
      for (const s of lin(it).map(npPlano)) { const ls = doc.splitTextToSize(pdfTxt(s), W - 2 * M - 12); for (const l of ls) { if (y > 280) { y = np(); } doc.text(l, M + (s.startsWith('>') ? 9 : 6), y); y += 3.8; } }
      y += 1.8; if (extra) y = extra(it, y);
    }
    y += 2;
  }
  doc.setTextColor(0); y += 2;
  if (MX.man.length) { doc.autoTable({ ...AT, startY: y, head: T([['Lançamento manual', 'Real', 'Un', 'Origem']]), body: T(MX.man.map(x => [x.l + '\n' + (x.sub || ''), x.q, x.un, x.origem])) }); y = doc.lastAutoTable.finalY + 6; }
  return y;
}
function dadosRDO(p, o = {}) {
  const sems = semsDoPeriodo(p), semRot = sems.map(rotSem).join(', ');
  const ob = (S.recs.get('cfg:obra') || {}).ref || {};
  const D = { p, rot: rotP(p), obra: OBRA, cliente: ob.cliente || '', contratada: ob.contratada || '', semRot, sems, o };
  /* Programação */
  const LP = progRDO(p), fontes = LP.map(x => fonteEf(x.r));
  const la = x => { const o = linhaAtiv(x); o.i = LP.indexOf(x); o.fonte = x.r.ref.fonte || ''; o.mot = o.st === 'nao' || o.st === 'parc' ? motP(x.r, p) : ''; return o; };
  const prin = x => x.r.ref.per ? x.r.ref.prio !== 'O' : (x.r.ref.secao || 'Cronograma') === 'Cronograma';
  D.prog = { tem: LP.length > 0 || sems.length > 0, ader: aderencia(LP), cron: LP.filter(prin).map(la), nd: LP.filter(x => !prin(x)).map(la), email: LP.some(x => x.per) || progsDoP(p).some(w => w.ref.via === 'email' || w.ref.via === 'manual') };
  { const LO = progOut(p), FOr = g => foraManualP(p).filter(r => !ehEI(r.ref.disc) && !/outra/i.test(r.ref.disc || '') && discGrupo(r.ref.disc) === g).map(r => { const q = nn(r.ref.qtd), un = r.ref.un || ''; return { l: r.ref.atividade, obs: r.ref.obs || '', qt: q ? `${fm(q)} ${un}`.trimEnd() : '—', av: r.ref.sit || 'Registrado', st: r.ref.sit === 'Em andamento' ? 'parc' : 'ok' }; }); D.outras = ['Civil', 'Mecânica'].map(g => { const L = LO.filter(x => discGrupo(x.r.ref.disc) === g); return { g, ader: aderencia(L), L: L.map(x => { const o = linhaAtiv(x); o.mot = o.st === 'nao' || o.st === 'parc' ? motP(x.r, p) : ''; return o; }), NP: FOr(g) }; }).filter(G => G.L.length || G.NP.length); }
  { const W = progsDoP(p); D.base = W.map(rotBase); D.efetivo = W.filter(w => w.ref.efetivo && w.ref.efetivo.resumo).map(w => w.ref.efetivo); }
  D.av = ehPer(p) ? [] : avancoProg(p);
  if (o.porDia && ehPer(p) && diasP(p) && diasP(p).length <= 14) D.porDia = diasP(p).map(d => dadosRDO(d, {}));
  { const fal = [...D.prog.cron, ...D.prog.nd].filter(x => x.st === 'nao' || x.st === 'parc'), m0 = fal.length > 1 && fal[0].mot && fal.every(x => x.mot === fal[0].mot) ? fal[0].mot : ''; D.prog.motG = m0; if (m0) for (const x of fal) x.mot = ''; }
  /* Avanço por atividade e não programadas */
  const progTags = new Set(LP.filter(x => (x.r.ref.fonte || '').startsWith('tag:')).map(x => x.r.ref.fonte.slice(4)));
  D.grupos = []; const fora = [];
  for (const k of ORDEM_AV) {
    const g = grupo(k), itens = [], foraG = new Map(); let prodM = 0, prodU = 0, conc = 0;
    for (const r of doGrupo(g).sort(porTag)) {
      const mv = movItem(r, p); if (!mv) continue;
      const st = status(r), E = ets(r);
      let concl = E.filter(e => estado(e, r.et[e.k]) === 'ok').map(e => { const x = r.et[e.k]; let l = curtoE(e, r); if (e.k === 'lanc' && nn(x.comp || r.ref.comp)) l += ` (${fm(nn(x.comp || r.ref.comp))} m)`; if (e.teste && x.cert) l += ` (${r.mod === 'instr' && e.k === 'calib' ? 'cert.' : 'rel.'} ${x.cert})`; const lb = l; if (x.data && !noDia(x.data, p)) l += ` em ${brData(x.data).slice(0, 5)}`; return { l, lb, d: x.data || '', hoje: noDia(x.data, p), k0: e.k, obs: porUn(r).includes(e.k) ? '' : limpaObs(x.obs) }; });
      const dEt = new Set((mv.mse || []).map(x => x.e));
      concl = concl.filter(e => !dEt.has(e.k0));
      const andam = [];
      for (const k of dEt) { const e = E.find(x => x.k === k); if (!e) continue; const q = (mv.mse || []).filter(x => x.e === k).reduce((a, x) => a + nn(x.qtd), 0), t = somaEt(r, k), pv = pvE(e, r), l = `${curtoE(e, r)} +${fm(q)} ${unE(e, r)} (${totT(t, pv, unE(e, r))})`; const dd = (mv.mse || []).filter(x => x.e === k).map(x => x.data).sort().pop() || '', xo = [...new Set((mv.mse || []).filter(x => x.e === k && x.obs).map(x => limpaObs(x.obs)))].join('; ') || (porUn(r).includes(k) ? '' : limpaObs((r.et[k] || {}).obs)); if (estado(e, r.et[k]) === 'ok' || (porUn(r).includes(k) && estado(e, r.et[k]) !== 'prog' && (!pv || t >= pv - 1e-9))) concl.push({ l, lb: l, d: dd, k0: k, obs: xo, hoje: true }); else andam.push({ l, lb: l, ini: '', d: dd, obs: xo, hoje: true }); }
      const pend = [];
      for (const e of E.filter(e => !feita(estado(e, r.et[e.k])))) { const s2 = estado(e, r.et[e.k]), t = ehDia(e, r) ? somaEt(r, e.k) : 0, pv = pvE(e, r);
        if (dEt.has(e.k)) continue;
        if (s2 === 'prog' || t) { const hj = s2 === 'prog' && noDia((r.et[e.k] || {}).ini, p); const xe = r.et[e.k] || {}; andam.push({ lb: curtoE(e, r) + (t ? ` (${totT(t, pv, unE(e, r))})` : ''), l: curtoE(e, r) + (t ? ` (${totT(t, pv, unE(e, r))})` : hj ? ' (iniciada)' : ''), hoje: hj, obs: porUn(r).includes(e.k) ? '' : limpaObs(xe.obs), ini: s2 === 'prog' ? xe.ini || '' : '' }); continue; }
        const xp = r.et[e.k] || {}; if (s2 === 'fail') pend.push(curtoE(e, r) + ' (reprovado)'); else if (xp.pend) pend.push(curtoE(e, r) + ': ' + xp.pend); }
      let stTxt = st.k === 'ok' ? 'Concluído' : `${st.n} de ${st.tot} etapas`;
      if (mv.ms.length) {
        const q = mv.ms.reduce((s, x) => s + nn(x.qtd), 0), un = mv.ms[0].un === 'un' ? 'un' : 'm', tot = metrosItem(r), prev = r.mod === 'equip' ? nn(r.ref.qtd) : nn(r.ref.comp), feito = un === 'un' ? tot.u : tot.m;
        { const lp = `Produção +${fm(q)} ${un} (${totT(feito, prev, un)})`, ob = [...new Set(mv.ms.map(x => limpaObs(x.obs)).filter(Boolean))].join('; '), dd = mv.ms.map(x => x.data).sort().pop() || '';
          if (un === 'un' ? (!prev || feito >= prev - 0.05) : (prev && feito >= prev - 0.05)) concl.push({ l: lp, lb: lp, d: dd, obs: ob, hoje: true }); else andam.push({ l: lp, lb: lp, ini: '', d: dd, obs: ob, hoje: true }); }
        if (prev && st.k !== 'ok') stTxt = `${fm(feito)} de ${fm(prev)} ${un}`;
        if (un === 'un') prodU += q; else prodM += q;
      }
      const kP = r.mod === 'cabos' ? 'lanc' : r.ref.tipo === 'Banco de dutos' ? 'eletr' : r.ref.tipo === 'Malha de aterramento' ? 'cabo' : '';
      if (kP && medsEt(r, kP).length) prodM += (mv.mse || []).filter(x => x.e === kP).reduce((a, x) => a + nn(x.qtd), 0);
      else if (r.mod === 'cabos' && mv.feitas.some(e => e.k === 'lanc')) prodM += nn(r.et.lanc.comp || r.ref.comp);
      if (st.k === 'ok') conc++;
      concl = juntaPontas(concl); const pendJ = pend;
      let cabo = '';
      if (r.mod === 'instr') {
        const cs = cabosDoInstr(r);
        const lc = cs.filter(c => status(c).k !== 'ok').map(c => ({ t: c.ref.tag, nl: !feita(estado(MODS.cabos.etapas[0], c.et.lanc)), pc: juntaPontas(pendentes(c).map(e => ({ l: curtoE(e, c) }))).map(x => x.l) }));
        const nlc = lc.filter(x => x.nl), fz = lc.filter(x => !x.nl), uni = [...new Set(fz.flatMap(x => x.pc))];
        cabo = [nlc.length ? `${nlc.map(x => x.t).join(', ')}: não lançado` : '', fz.length ? `${fz.map(x => x.t).join(', ')}: lançado, ${uni.length > 3 ? `faltam ${uni.length} etapas (${uni.slice(0, 2).join(', ')}…)` : 'falta ' + uni.join(', ')}` : ''].filter(Boolean).join(' · ');
      }
      const desc = r.mod === 'cabos' ? [`${r.ref.origem || '?'} → ${r.ref.destino || '?'}`, nn(r.ref.comp) ? fm(nn(r.ref.comp)) + ' m' : ''].filter(Boolean).join(' · ') : r.mod === 'instr' ? (r.ref.tipo || '').toLowerCase() : r.mod === 'infra' ? [r.ref.tipo, r.ref.dimensao].filter(Boolean).join(' ').toLowerCase() : String(r.ref.descricao || r.ref.tipo || '').split(/\s*·\s*/).filter(x => x && norm(x) !== norm(r.ref.tag) && norm(x) !== norm(OBRA)).join(' · ');
      const programado = progTags.has(r.id) || cobertoPor(r, mv, fontes, p);
      itens.push({ per: ehPer(p), tag: r.ref.tag, desc, pref: refProj(r), conc: concl, andam, pend: st.k === 'ok' ? [] : pendJ, cabo, st: stTxt, ok: st.k === 'ok', prog: progTags.has(r.id), id: r.id, pi: LP.findIndex(x => cobertoPor(r, mv, [fonteEf(x.r)], p)), rest: r.mod === 'instr' ? E.filter(e => e.k !== 'local' && !feita(estado(e, r.et[e.k]))).map(e => curtoE(e, r)) : [] });
      if (!programado) {
        const cx = r.mod === 'infra' && r.ref.tipo === 'Caixa de passagem', chave = r.mod === 'equip' ? r.ref.tipo || g.nome : cx ? 'Caixas de passagem' : g.nome, f = foraG.get(chave) || { cx, l: r.mod === 'equip' ? (r.ref.tipo || g.nome) : cx ? 'Caixas de passagem' : g.nome, tags: [], m: 0, u: 0, n: 0, conc: 0 };
        f.tags.push(r.ref.tag); f.n++; if (st.k === 'ok') f.conc++;
        if (kP && medsEt(r, kP).length) f.m += (mv.mse || []).filter(x => x.e === kP).reduce((a, x) => a + nn(x.qtd), 0);
        else if (r.mod === 'cabos' && mv.feitas.some(e => e.k === 'lanc')) f.m += nn(r.et.lanc.comp || r.ref.comp);
        for (const x of mv.ms) { if (x.un === 'un') f.u += nn(x.qtd); else f.m += nn(x.qtd); }
        foraG.set(chave, f);
      }
    }
    const rf = [...new Set(itens.map(i => i.pref).filter(Boolean))], gref = rf.length === 1 && itens.every(i => i.pref === rf[0]) ? rf[0] : '';
    if (!gref) for (const i of itens) i.refI = i.pref;
    if (itens.length) D.grupos.push({ ...g, itens, conc, prodM, prodU, ref: gref });
    for (const f of foraG.values()) {
      const lista = f.tags.length > 3 ? f.tags.slice(0, 3).join(', ') + ` e mais ${f.tags.length - 3}` : f.tags.join(', ');
      const q = f.m ? fm(f.m) : f.u ? fm(f.u) : String(f.n), un = f.m ? 'm' : f.u ? 'un' : (f.cx ? (f.n > 1 ? 'caixas' : 'caixa') : k === 'infra' ? (f.n > 1 ? 'trechos' : 'trecho') : f.n > 1 ? 'itens' : 'item');
      fora.push({ l: f.l, sub: `${lista}${f.conc ? ` · ${f.conc} concluído(s)` : ''}`, q, un, origem: 'Controle do app' });
    }
  }
  for (const r of foraManualP(p).filter(r => ehEI(r.ref.disc) || /outra/i.test(r.ref.disc || ''))) fora.push({ l: r.ref.atividade, sub: [r.ref.sit, r.ref.obs, r.ref.criadoPor ? 'por ' + r.ref.criadoPor : ''].filter(Boolean).join(' · ') || 'Registrado em campo', q: r.ref.qtd ? fm(nn(r.ref.qtd)) : '', un: r.ref.un || '', origem: 'Lançado à mão' });
  D.fora = fora;
  /* Panorama geral (acumulado) */
  D.pan = panGrupos();
  D.tst = panTestes(p);
  /* Pendências */
  syncPendAuto(); const RP = resumoP(p); D.pend = { abertas: RP.ab.length, novas: RP.novas, concl: RP.fechadas };
  D.pendL = RP.ab.filter(r => (r.ref.abertura || '') <= fimP(p)).sort((a, b) => PEND.prior.indexOf(a.ref.prioridade || 'Média') - PEND.prior.indexOf(b.ref.prioridade || 'Média') || (a.ref.abertura || '').localeCompare(b.ref.abertura || '')).map(r => ({ tag: r.ref.tag || '—', tit: r.ref.titulo || '', desde: r.ref.abertura || '', prio: r.ref.prioridade || 'Média', cat: r.ref.categoria || '' }));
  /* Semana */
  if (o.seg) {
    const dias = diasDaSemana(o.seg).filter(d => d <= hoje()), pw = dias.length ? (dias.length > 1 ? dias[dias.length - 1] + '|' + dias.join(',') : dias[0]) : o.seg;
    const W = dadosRDO(pw, {}); D.semana = { seg: o.seg, rot: rotSem(o.seg), dias: diasDaSemana(o.seg), prog: W.prog, fora: W.fora, grupos: W.grupos, outras: W.outras, porDia: dias.map(d => ({ d, a: aderencia(progRDO(d)) })), pw };
  }
  if (o.curva) D.curva = curvaDados(o.curva, o.curvaAte);
  return D;
}
/* ---------- Curva S: programado × executado das programações semanais ---------- */
function curvaDados(segs, ate) {
  const pts = []; let P = 0, R = 0; const h = ate && ate < hoje() ? ate : hoje();
  for (const seg of [...segs].sort()) for (const d of diasDaSemana(seg)) {
    const L = progDia(d).filter(x => ehEI(x.r.ref.disc) && acompOn(x.r) && !(x.per && x.prio === 'O')); let pd = 0, rd = 0;
    for (const x of L) { pd++; if (d <= h) rd += x.per ? (x.meta ? Math.min(1, x.real / (x.meta / Math.max(1, listaDias(x.r.ref.ini, x.r.ref.fim).length))) : x.ex ? 1 : 0) : Math.min(1, x.prev ? x.real / x.prev : 0); }
    P += pd; R += rd; pts.push({ d, seg, P, R: d <= h ? R : null, pd, rd });
  }
  const tot = P || 1;
  return { pts: pts.map(x => ({ ...x, pP: x.P / tot * 100, pR: x.R == null ? null : x.R / tot * 100 })), tot: P, segs: [...segs].sort(), real: R, porSem: [...segs].sort().map(s => { const q = pts.filter(x => x.seg === s); return { seg: s, rot: rotSem(s), p: q.reduce((a, x) => a + x.pd, 0), r: q.reduce((a, x) => a + x.rd, 0) }; }) };
}
/* ---------- Imagens (rosca e curva) desenhadas em canvas: vão no e-mail e no PDF ---------- */
const _img = new Map();
function roscaPNG(sit, px = 180, rot = 'concluído') {
  const k = JSON.stringify([sit, px, rot]); if (_img.has(k)) return _img.get(k);
  const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'), cx = px / 2, r = px * 0.4, lw = px * 0.13, tot = sit.ok + sit.and + sit.nini + (sit.fail || 0);
  g.fillStyle = '#fff'; g.fillRect(0, 0, px, px);
  g.lineWidth = lw; g.strokeStyle = '#e3e3de'; g.beginPath(); g.arc(cx, cx, r, 0, Math.PI * 2); g.stroke();
  let a = -Math.PI / 2; for (const [v, cor] of [[sit.ok, COR.ok], [sit.and, COR.and], [sit.fail || 0, COR.fail]]) { if (!v || !tot) continue; const b = a + v / tot * Math.PI * 2; g.strokeStyle = cor; g.beginPath(); g.arc(cx, cx, r, a, b); g.stroke(); a = b; }
  const p = tot ? sit.ok / tot * 100 : 0; g.fillStyle = '#141414'; g.textAlign = 'center'; g.font = `700 ${Math.round(px * 0.2)}px Segoe UI, Arial, sans-serif`; g.fillText(fmt(p, p % 1 ? 1 : 0) + '%', cx, cx + px * 0.05);
  g.fillStyle = '#6b6b66'; g.font = `${Math.round(px * 0.085)}px Segoe UI, Arial, sans-serif`; g.fillText(rot, cx, cx + px * 0.17);
  const u = c.toDataURL('image/png'); _img.set(k, u); return u;
}
function curvaPNG(C, W = 1100, H = 440) {
  const k = JSON.stringify([C.pts.map(x => [x.d, x.pP, x.pR]), W, H]); if (_img.has(k)) return _img.get(k);
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), L = 60, Rm = 24, T = 24, B = 72, n = C.pts.length;
  const x = i => L + (n > 1 ? i * (W - L - Rm) / (n - 1) : (W - L - Rm) / 2), y = v => H - B - v * (H - B - T) / 100;
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.font = '18px Segoe UI, Arial, sans-serif';
  for (let v = 0; v <= 100; v += 20) { g.strokeStyle = '#e3e3de'; g.lineWidth = 1; g.beginPath(); g.moveTo(L, y(v)); g.lineTo(W - Rm, y(v)); g.stroke(); g.fillStyle = '#6b6b66'; g.textAlign = 'right'; g.fillText(v + '%', L - 8, y(v) + 6); }
  C.pts.forEach((p, i) => { const fds = [0, 6].includes(new Date(p.d + 'T12:00:00').getDay()); if (fds) { g.fillStyle = 'rgba(255,230,0,.22)'; const w = n > 1 ? (W - L - Rm) / (n - 1) : 40; g.fillRect(x(i) - w / 2, T, w, H - B - T); } });
  let seg0 = ''; C.pts.forEach((p, i) => { g.fillStyle = '#57574f'; g.textAlign = 'center'; g.font = '15px Segoe UI, Arial, sans-serif'; g.fillText(dSem(p.d), x(i), H - B + 22); if (p.seg !== seg0) { seg0 = p.seg; const q = C.pts.filter(z => z.seg === p.seg), mid = C.pts.indexOf(q[Math.floor(q.length / 2)]); g.font = '700 17px Segoe UI, Arial, sans-serif'; g.fillStyle = '#141414'; g.fillText(rotSem(p.seg), x(mid), H - B + 48); if (i) { g.strokeStyle = '#c9c9c3'; g.setLineDash([3, 4]); g.beginPath(); g.moveTo((x(i) + x(i - 1)) / 2, T); g.lineTo((x(i) + x(i - 1)) / 2, H - B + 30); g.stroke(); g.setLineDash([]); } } });
  g.lineWidth = 4; g.strokeStyle = '#9a9a93'; g.setLineDash([12, 8]); g.beginPath(); C.pts.forEach((p, i) => i ? g.lineTo(x(i), y(p.pP)) : g.moveTo(x(i), y(p.pP))); g.stroke(); g.setLineDash([]);
  const pr = C.pts.map((p, i) => [i, p.pR]).filter(z => z[1] != null);
  g.lineWidth = 5; g.strokeStyle = '#2557d6'; g.beginPath(); pr.forEach(([i, v], j) => j ? g.lineTo(x(i), y(v)) : g.moveTo(x(i), y(v))); g.stroke();
  g.fillStyle = '#2557d6'; for (const [i, v] of pr) { g.beginPath(); g.arc(x(i), y(v), 6, 0, Math.PI * 2); g.fill(); }
  const u = c.toDataURL('image/png'); _img.set(k, u); return u;
}
/* ---------- E-mail (HTML com estilos na linha, para colar no Outlook / Mail) ---------- */
function emailEnxuto(D) {
  const F = 'font-family:Segoe UI,Arial,Helvetica,sans-serif;', P = `${F}font-size:13px;color:#141414;`, MU = '#6b6b66', LIN = '#e3e3de', OKc = COR_A.ok, PA = COR_A.parc, NAc = COR_A.nao;
  const th = (t, r) => `<th style="${F}font-size:11px;color:${MU};text-align:${r ? 'right' : 'left'};font-weight:600;padding:6px 8px;border-bottom:2px solid #141414">${t}</th>`;
  const td = (t, x = '') => `<td style="${P}padding:7px 8px;border-bottom:1px solid ${LIN};vertical-align:top;${x}">${t}</td>`;
  const sub = t => t ? `<br><span style="${F}font-size:11px;color:${MU}">${esc(t)}</span>` : '';
  const h2 = (t, c = '#141414') => `<p style="${F}font-size:17px;font-weight:700;color:#141414;margin:22px 0 8px;border-left:5px solid ${c};padding-left:8px">${t}</p>`;
  const secT = (t, c) => `<p style="${F}font-size:15px;font-weight:700;color:${c};margin:18px 0 6px;text-transform:uppercase;letter-spacing:.03em;border-left:5px solid ${c};padding-left:8px">${t}</p>`;
  const h3 = (t, n) => `<p style="${F}font-size:14px;font-weight:700;color:#141414;margin:16px 0 6px;border-left:5px solid #141414;padding-left:8px">${t} <span style="font-weight:400;color:${MU}">· ${n}</span></p>`;
  const faixa = (t, s, c = '#0f2a4a') => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:26px 0 4px;background:${c}"><tr><td style="${F}padding:10px 14px;color:#fff;font-size:17px;font-weight:700">${t} <span style="font-weight:400;font-size:13px;color:#d8d8d2">· ${esc(s)}</span></td></tr></table>`;
  const stCor = st => st === 'ok' ? OKc : st === 'parc' ? PA : st === 'nao' ? NAc : MU;
  const Pp = D.semana ? D.semana.pw : D.p, AT = atenDoPeriodo(Pp), pres = new Set();
  const junta = X => { if (!X) return; for (const x of [...X.prog.cron, ...X.prog.nd]) if (x.tagApp) pres.add(compacto(x.tagApp)); for (const g of X.grupos || []) for (const i of g.itens) pres.add(compacto(i.tag)); };
  if (D.semana) { junta(D.o.diaDet); junta({ prog: D.semana.prog, grupos: [] }); } else junta(D);
  const AD = atenDistrib(AT, pres);
  const tabProg = (L0, sem, MX) => { const cmp = x => x.per && x.prio === 'O' && x.st === 'nao', L = L0.filter(x => !cmp(x)), K = L0.filter(cmp); return (L.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr>${th('Atividade')}${th(sem ? 'Prog. sem.' : 'Prog.', 1)}${th(sem ? 'Real sem.' : 'Real', 1)}${th('Un')}${th('Situação')}</tr>${L.map(x => `<tr>${td(esc(x.l) + (x.per && x.prio !== 'F' && x.prio !== 'M' ? ` <span style="font-size:11px;font-weight:700;border-radius:9px;padding:0 6px;${x.prio === 'O' ? 'background:#fff3c4;color:#7a5c00' : 'background:#fde3d6;color:#a8461c'}">${x.prio === 'O' ? 'Oport.' : 'Princ.'}</span>` : '') + (x.mot ? `<br><span style="font-size:12px;color:#8a1c12"><b>Motivo:</b> ${esc(x.mot)}</span>` : '') + detH(x))}${td(x.per ? (x.meta ? fm(x.meta) + `<br><span style="font-size:11px;color:${MU}">meta do período</span>` : '—') : fm(x.prev), 'text-align:right')}${td('<b>' + fm(x.real) + '</b>', 'text-align:right')}${td(esc(x.un))}${td(`<b style="color:${stCor(x.st)}">${esc(x.txt)}</b>`)}</tr>${x.tagApp ? (h => h ? `<tr><td colspan="5" style="padding:0 8px 9px;border-bottom:1px solid ${LIN}">${h}</td></tr>` : '')(AD.naTag(x.tagApp, Pp, F)) : ''}${MX && MX.by.has(x.i) ? `<tr><td colspan="5" style="padding:0 0 8px 16px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">${MX.by.get(x.i).map(o => cardIt(o.it, o.g.cor, true, x.fonte === 'mont:instr')).join('')}</table></td></tr>` : ''}`).join('')}</table>` : '') + (K.length ? `<p style="${P}margin:6px 0 10px;color:${MU}"><b>Oportunidades sem avanço (${K.length}):</b> ${K.map(x => esc(x.l) + (x.mot ? ' — ' + esc(x.mot) : '')).join(' · ')}</p>` : ''); };
  const tabFora = L => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr>${th('Atividade')}${th('Real', 1)}${th('Un')}${th('Origem')}</tr>${L.map(x => `<tr>${td(esc(x.l) + sub(x.sub))}${td('<b>' + esc(x.q) + '</b>', 'text-align:right')}${td(esc(x.un))}${td(esc(x.origem), `color:${MU}`)}</tr>`).join('')}</table>`;
  const ader = (A, rot, ctx) => { const c = A.pAtiv >= 80 ? OKc : A.pAtiv >= 50 ? PA : NAc; return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;background:#f3f3ef"><tr><td style="${P}padding:10px 12px">Aderência à programação ${rot === "da contratada" ? "da contratada" : "semanal " + esc(rot)} ${ctx}: <b style="color:${c};font-size:18px">${Math.round(A.pAtiv)}%</b><br><span style="font-size:12px">${A.n} atividade(s) programada(s): <b style="color:${OKc}">${A.ok} atendida(s)</b> · <b style="color:${PA}">${A.parc} parcial(is)</b> · <b style="color:${NAc}">${A.nao} não atendida(s)</b></span></td></tr></table>`; };
  const cardIt = (it, cor, ref, rest) => {
        const conc = it.conc.map(x => esc(x.l)).join(', ');
        return `<tr><td style="${P}border-left:4px solid ${cor};padding:8px 10px;border-bottom:1px solid ${LIN};line-height:1.45"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="${P}"><b>${esc(it.tag)}</b> <span style="font-size:11px;color:${MU}">${it.desc ? '· ' + esc(it.desc) : ''}${(ref ? it.pref : it.refI) ? ' · ref. ' + esc(ref ? it.pref : it.refI) : ''}</span></td><td style="${F}text-align:right;white-space:nowrap;font-size:12px;${it.ok ? `color:${OKc};font-weight:700` : `color:${MU}`}">${esc(it.st)}</td></tr></table>
        ${etLin(it, false).map(x => `<div style="${P}margin:2px 0 0 6px">• ${esc(x.lb)} — <b style="color:${x.st === 'ok' ? OKc : '#9a6a00'}">${esc(x.s)}</b>${x.obs ? `<div style="margin:0 0 0 14px;font-size:13px;color:#57574f">↳ ${esc(x.obs)}</div>` : ''}</div>`).join('')}${it.pend.length ? `<div style="${P}margin-top:2px"><b style="color:${NAc}">⚠ Pendência:</b> ${esc(it.pend.join('; '))}</div>` : ''}${it.cabo ? `<div style="${F}font-size:12px;color:#57574f;margin-top:2px"><b>Cabo:</b> ${esc(it.cabo)}</div>` : ''}${rest && it.rest.length ? `<div style="${F}font-size:12px;color:${MU};margin-top:2px"><b>Pendente (a definir com a contratada):</b> ${esc(it.rest.join(', '))}</div>` : ''}${AD.naTag(it.tag, Pp, F)}</td></tr>`;
  };

  const blocoAtiv = (X, ctx, sem) => {
    const pr = X.prog, rot = (X.semRot || D.semRot), MX = mesclaAv(X);
    let h = '';
    const vaz = t => `<p style="${P}color:${MU};margin:2px 0 8px">${t}</p>`;
    const semAv = L => L.length && L.every(x => !(nn(x.real) > 0)) ? ' · sem avanço' : '';
    const npHTML = () => npEmailHTML(MX, it => AD.naTag(it.tag, Pp, F)) || MX.np.map(g => `<p style="${F}font-size:14px;font-weight:700;color:${g.cor};margin:12px 0 4px">${g.nome} <span style="font-size:12px;font-weight:400;color:${MU}">· ${g.itens.length} ${g.itens.length === 1 ? 'item' : 'itens'}</span></p>${g.ref ? `<p style="${F}font-size:12px;color:${MU};margin:0 0 4px">Projeto de referência: <b>${esc(g.ref)}</b></p>` : ''}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">${g.itens.map(it => cardIt(it, g.cor)).join('')}</table>`).join('') + (MX.man.length ? tabFora(MX.man) : '');
    const nF = MX ? MX.n : X.fora.length, foraH = () => MX ? npHTML() : tabFora(X.fora);
    if (!sem && ((X.outras || []) || []).length) h += secT('Atividades – E&amp;I', '#1e5aa8');
    if (pr.cron.length || pr.nd.length) {
      if (!sem && pr.ader.n) h += ader(pr.ader, pr.email ? 'da contratada' : rot, ctx);
      if (pr.motG) h += `<p style="${P}margin:8px 0 0;color:#8a1c12"><b>Motivo das não atendidas:</b> ${esc(pr.motG)}</p>`;
      h += h3(pr.email ? 'Atividade principal' : `Programadas ${esc(rot)} · itens do cronograma`, pr.cron.length + semAv(pr.cron)) + (pr.cron.length ? tabProg(pr.cron, sem, MX) : vaz(`Nenhuma atividade de E&amp;I programada ${ctx}.`));
      h += h3(pr.email ? 'Se houver oportunidade' : `Programadas ${esc(rot)} · não detalhadas no cronograma`, pr.nd.length + semAv(pr.nd)) + (pr.nd.length ? tabProg(pr.nd, sem, MX) : vaz(pr.email ? `Nenhuma atividade de E&amp;I por oportunidade ${ctx}.` : `Nenhuma atividade não detalhada programada ${ctx}.`));
      h += h3('Atividades não programadas', nF) + (nF ? foraH() : vaz('Sem avanço de atividades fora da programação.'));
    } else {
      h += `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;background:#fff8c5;border:1px solid #e9d985"><tr><td style="${P}padding:10px 12px"><b>${temProgE(sem, X, D) ? 'Nenhuma atividade de E&amp;I programada' : 'Programação semanal não importada'} para ${sem ? 'esta semana' : ehPer((X.p || D.p)) ? 'este período' : 'este dia'}.</b> O avanço abaixo foi registrado sem comparação com o programado.</td></tr></table>`;
      h += h3('E&amp;I executado (sem programação)', nF) + (nF ? foraH() : vaz(`Nenhum avanço registrado ${sem ? 'na semana' : nd((X.p || D.p))}.`));
    }
    return h;
  };
  const outrasHTML = (X = D) => (X.outras || []).map(G => secT(`Atividades – ${esc(G.g)}`, '#7a7a72') + (G.ader.n ? `<p style="${P}margin:0 0 4px;color:${MU}">${G.ader.ok} atendida(s) · ${G.ader.parc} parcial(is) · ${G.ader.nao} não atendida(s)</p>` : '') + (G.L.length ? tabProg(G.L, false, null) : '') + (G.NP.length ? h3(`Atividades não programadas (${esc(G.g)})`, G.NP.length) + `<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr>${th('Atividade')}${th('Qtd', 1)}${th('Avanço')}</tr>${G.NP.map(x => `<tr>${td(`${esc(x.l)}${x.obs ? `<br><span style="font-size:11px;color:${MU}">${esc(x.obs)}</span>` : ''}`)}${td(esc(x.qt), 'text-align:right;white-space:nowrap')}${td(`<b style="color:${COR_A[x.st]}">${esc(x.av)}</b>`)}</tr>`).join('')}</table>` : '')).join('');
  const efetivoHTML = () => (D.efetivo || []).length ? h3('Efetivo informado pela contratada', esc(D.efetivo.map(e => e.resumo).join(' + '))) + D.efetivo.map(e => `<p style="${P}margin:0 0 4px;color:#57574f">${e.linhas.map(esc).join('<br>')}</p>`).join('') : '';
  const kpiAv = (X = D) => (X.av || []).length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 10px"><tr>${X.av.map(a => `<td style="${F}padding:10px 12px;background:#f3f6fb;border:1px solid #dfe6f2;vertical-align:top"><div style="font-size:11px;font-weight:700;color:${MU};letter-spacing:.04em">AVANÇO ${esc(a.g.toUpperCase())} · PROGRAMAÇÃO</div><div style="font-size:13px;margin-top:2px">dia <b style="font-size:20px;color:#1e5aa8">${fmt(a.dia, 1)}%</b> &nbsp; acumulado <b style="font-size:20px;color:#1e5aa8">${fmt(a.acum, 1)}%</b></div></td>`).join('<td style="width:8px"></td>')}</tr></table><p style="${F}font-size:11px;color:${MU};margin:-4px 0 8px">Executado ÷ programado no período (atividades com quantidade ou meta; oportunidades não entram).</p>` : '';
  const pendBox = () => { const L = D.pendL || []; if (!L.length) return ''; const PC = { 'Alta': NAc, 'Média': PA, 'Baixa': MU };
    return h2(`Pendências em aberto · ${L.length}`, NAc) + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr>${th('TAG')}${th('Pendência')}${th('Desde')}</tr>${L.map(x => `<tr>${td('<b>' + esc(x.tag) + '</b>', 'white-space:nowrap')}${td(`<span style="color:${PC[x.prio] || MU};font-weight:700">●</span> ${esc(x.tit)}${x.cat ? sub(x.cat) : ''}`)}${td(esc(brData(x.desde)), 'white-space:nowrap')}</tr>`).join('')}</table>`; };
  const av = X => {
    if (!X.grupos.length) return '';
    let h = h2('Avanço por atividade') + (X.grupos.some(g => g.itens.some(i => i.prog)) ? `<p style="${F}font-size:12px;color:${MU};margin:0 0 4px"><span style="font-size:11px;font-weight:700;color:#2557d6;border:1px solid #2557d6;border-radius:9px;padding:0 6px">Programado ${esc(D.semRot)}</span> = item que estava na programação</p>` : '');
    for (const g of X.grupos) {
      const res = [`${g.itens.length} ${g.itens.length === 1 ? (g.ums === 'itens' ? 'item' : g.ums.replace(/s$/, '')) : g.ums} com avanço`, g.conc ? `${g.conc} concluído(s)` : '', g.prodM ? `${fm(g.prodM)} m ${g.k === 'cabos' ? 'lançados' : 'montados'}` : '', g.prodU ? `${fm(g.prodU)} un` : ''].filter(Boolean).join(' · ');
      h += `<p style="${F}font-size:15px;font-weight:700;color:${g.cor};margin:16px 0 4px">${g.nome} <span style="font-size:12px;font-weight:400;color:${MU}">· ${res}</span></p>${g.ref ? `<p style="${F}font-size:12px;color:${MU};margin:0 0 4px">Projeto de referência: <b>${esc(g.ref)}</b></p>` : ''}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border-top:2px solid ${g.cor}">`;
      for (const it of g.itens) h += cardIt(it, g.cor);
      h += '</table>';
    }
    return h;
  };
  const lg = logoRDO();
  let html = `<div style="${P}max-width:720px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border-bottom:4px solid #1e5aa8"><tr>${lg ? `<td style="width:1%;padding:6px 14px 10px 0;vertical-align:middle"><img src="${lg.src}" alt="" height="46" style="height:46px;width:auto;display:block"></td>` : ''}<td style="${F}padding:6px 0 10px;vertical-align:middle"><div style="font-size:18px;font-weight:700">${D.semana ? 'RDO semanal' : 'RDO'} · Elétrica e Instrumentação · ${esc(D.obra)}</div><div style="font-size:13px;color:${MU}"><b style="font-size:14px;color:#141414">${esc(D.semana ? rotStatusSem(D.semana) : rotStatus(D.p))}</b>${emitidoRDO(D.p) ? '<br>' + esc(emitidoRDO(D.p)) : ''}</div>
  ${D.cliente || D.contratada || (D.base || []).length ? `<div style="font-size:12.5px;color:#57574f;margin-top:2px">${[D.cliente ? `Cliente: <b>${esc(D.cliente)}</b>` : '', D.contratada ? `Execução: <b>${esc(D.contratada)}</b>` : '', (D.base || []).length ? `Programação base: ${esc(D.base.join(' + '))}` : ''].filter(Boolean).join(' · ')}</div>` : ''}</td></tr></table>`;
  if (D.semana) {
    if (D.o.diaDet) { const Dd = D.o.diaDet; html += faixa('Parte 1 · Atividades do dia', new Date(Dd.p + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })) + blocoAtiv(Dd, 'no dia', false); }
    const W = D.semana, A = W.prog.ader;
    html += faixa(`${D.o.diaDet ? 'Parte 2 · ' : ''}Avanço da semana ${W.rot}`, `${brData(W.dias[0]).slice(0, 5)} a ${brData(W.dias[W.dias.length - 1])}`, '#2557d6');
    if (W.porDia.length) html += `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;background:#f3f3ef;margin-top:10px"><tr><td style="${P}padding:12px;vertical-align:top;width:40%">Aderência à programação ${esc(W.rot)}<br><b style="font-size:30px;color:${A.pAtiv >= 80 ? OKc : A.pAtiv >= 50 ? PA : NAc}">${A.n ? Math.round(A.pAtiv) + '%' : '—'}</b><br><span style="font-size:12px">${A.n} atividade(s) na semana<br><b style="color:${OKc}">${A.ok} atendida(s)</b> · <b style="color:${PA}">${A.parc} parcial(is)</b> · <b style="color:${NAc}">${A.nao} não atendida(s)</b></span></td><td style="${P}padding:12px;vertical-align:top"><div style="font-size:12px;font-weight:700;margin-bottom:4px">Aderência por dia</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${W.porDia.map(x => { const v = x.a.n ? Math.round(x.a.pAtiv) : 0, c = v >= 80 ? OKc : v >= 50 ? PA : NAc; return `<tr><td style="${F}font-size:12px;padding:3px 8px 3px 0;white-space:nowrap;width:64px">${dSem(x.d)} ${brData(x.d).slice(0, 5)}</td><td style="padding:3px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;background:#e3e3de"><tr>${v ? `<td width="${v}%" style="height:12px;font-size:1px;background:${c}">&nbsp;</td>` : ''}<td style="height:12px;font-size:1px">&nbsp;</td></tr></table></td><td style="${F}font-size:12px;font-weight:700;padding-left:8px;width:40px;text-align:right">${x.a.n ? v + '%' : '—'}</td></tr>`; }).join('')}</table></td></tr></table>`;
    html += blocoAtiv({ prog: W.prog, fora: W.fora, p: W.pw }, 'na semana', true) + outrasHTML({ outras: W.outras });
    if (W.grupos.length) html += h2('Avanço por atividade na semana') + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr>${th('Atividade')}${th('Itens com avanço', 1)}${th('Concluídos', 1)}${th('Produção da semana')}</tr>${W.grupos.map(g => `<tr>${td(`<b style="color:${g.cor}">${g.nome}</b>`, `border-left:4px solid ${g.cor}`)}${td(g.itens.length, 'text-align:right')}${td(g.conc, 'text-align:right')}${td([g.prodM ? `${fm(g.prodM)} m ${g.k === 'cabos' ? 'lançados' : 'montados'}` : '', g.prodU ? `${fm(g.prodU)} un` : '', g.itens.reduce((s, i) => s + i.conc.filter(c => c.hoje).length, 0) + ' etapa(s) concluída(s)'].filter(Boolean).join(' · '), 'font-size:12px')}</tr>`).join('')}</table><p style="${F}font-size:11px;color:${MU};margin:6px 0 0">${D.o.diaDet ? 'O detalhe Concluído / Pendente de cada TAG está na Parte 1 e no app.' : 'O detalhe de cada TAG está no app.'}</p>`;
  } else if (D.porDia) {
    const A = aderencia([]), tot = D.porDia.reduce((o, X) => { const a = X.prog.ader; o.n += a.n; o.ok += a.ok; o.parc += a.parc; o.nao += a.nao; return o; }, { n: 0, ok: 0, parc: 0, nao: 0 });
    html += h2('Resumo do período') + `<p style="${P}margin:0 0 6px">${D.porDia.length} dia(s) · ${tot.n ? `${tot.n} atividade(s) programada(s): <b style="color:${OKc}">${tot.ok} atendida(s)</b> · <b style="color:${PA}">${tot.parc} parcial(is)</b> · <b style="color:${NAc}">${tot.nao} não atendida(s)</b>` : 'sem atividades programadas'} · ${D.porDia.reduce((n, X) => n + X.grupos.reduce((m, g) => m + g.itens.length, 0), 0)} lançamento(s) de itens</p>`;
    D.porDia.forEach((X, k) => { let h = kpiAv(X) + blocoAtiv(X, 'no dia', false) + outrasHTML(X); if (k) h = h.replace(/<p[^>]*>Executado ÷ programado[^<]*<\/p>/, ''); html += `<p style="${F}font-size:17px;font-weight:700;color:#fff;background:#1e5aa8;padding:7px 12px;margin:22px 0 8px;border-radius:4px">${esc(rotDiaRDO(X.p).replace('Status das atividades do dia', 'Atividades do dia'))}</p>` + h; });
  } else html += h2('Programado × executado') + kpiAv() + blocoAtiv(D, nd(D.p), false) + outrasHTML();
  html += pendBox();
  html += AD.orfHTML(Pp, F, n => h3('Atividades não programadas · com ponto de atenção', n));
  html += relEmailHTML(Pp);
  html += atenBoxGeral(AD.geral, Pp, F, D.semana ? 'na semana' : ehPer(D.p) ? 'no período' : 'hoje', AD.st.inline.size);
  html += (n => n ? `<p style="margin:10px 0;font:13px Arial;color:#0f2a4a">📷 ${fotosLinha(n)}</p>` : '')((F2 => F2.ger.length + F2.at.length)(fotosRDO(Pp, atenDoPeriodo(Pp))))
  if (D.curva && D.curva.tot) {
    const C = D.curva, ult = [...C.pts].reverse().find(x => x.pR != null), pr = ult ? ult.pR : 0;
    html += h2('Curva S · programado × executado') + `<p style="${P}margin:0 0 6px">${C.porSem.map(x => x.rot).join(', ')}: executado <b style="color:#2557d6">${Math.round(pr)}%</b> do programado (${C.tot} atividades-dia programadas)</p><img src="${curvaPNG(C)}" alt="Curva S" width="680" style="width:100%;max-width:680px;height:auto;display:block;border:1px solid ${LIN}"><p style="${F}font-size:11px;color:${MU};margin:4px 0 8px"><span style="color:#2557d6">━</span> Executado acumulado &nbsp; <span style="color:#9a9a93">╍</span> Programado acumulado (soma do programado por dia)${C.pts.some(x => [0, 6].includes(new Date(x.d + 'T12:00:00').getDay())) ? ' &nbsp; faixa amarela = fim de semana' : ''}</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr>${th('Semana')}${th('Programado (ativ.-dia)', 1)}${th('Executado (equiv.)', 1)}${th('Aderência', 1)}</tr>${C.porSem.map(x => `<tr>${td('<b>' + esc(x.rot) + '</b>')}${td(x.p, 'text-align:right')}${td(fmt(x.r, 1), 'text-align:right')}${td('<b>' + (x.p ? Math.round(x.r / x.p * 100) + '%' : '—') + '</b>', 'text-align:right')}</tr>`).join('')}</table><p style="${F}font-size:11px;color:${MU};margin:6px 0 0">Cada atividade programada em um dia vale 1 ponto; o executado vale a fração atendida (ex.: 3 de 4 m = 0,75).</p>`;
  }
  { const PG = panF(D.pan), PT = panF(D.tst);
    if (PG.length) { html += D.semana ? faixa(`${D.o.diaDet ? 'Parte 3 · ' : ''}Panorama geral da obra`, 'acumulado até ' + brData(hoje()), '#57574f') : h2(`Panorama geral da obra · acumulado até ${brData(fimP(D.p)).slice(0, 5)}`); html += cardsRoscaEmail(PG); }
    if (PT.length) { html += h2('Testes e calibrações'); html += cardsRoscaEmail(PT.map(g => ({ ...g, nome: 'Resultado geral' }))) + tabTestesEmail(PT[0]); } }
  html += `<p style="${F}font-size:11px;color:${MU};margin:18px 0 0;border-top:1px solid ${LIN};padding-top:8px">Gerado pelo app Controle de Obra · ${esc(D.obra)} · ${esc(S.cfg.user || '')}</p></div>`;
  return html;
}
/* ---------- Texto simples (WhatsApp) ---------- */
function textoEnxuto(D) {
  const L = [], nd2 = nd(D.p);
  L.push(`${D.semana ? 'RDO SEMANAL' : 'RDO'} - Elétrica e Instrumentação - ${D.obra}`); L.push(D.semana ? rotStatusSem(D.semana) : rotStatus(D.p)); if (emitidoRDO(D.p)) L.push(emitidoRDO(D.p));
  if (D.cliente || D.contratada) L.push([D.cliente ? 'Cliente: ' + D.cliente : '', D.contratada ? 'Execução: ' + D.contratada : ''].filter(Boolean).join(' | '));
  if ((D.base || []).length) L.push('Programação base: ' + D.base.join(' + '));
  const itL = (it, ind, ref) => { L.push(`${ind}* ${it.tag} (${it.st})${(ref ? it.pref : it.refI) ? ' · ref. ' + (ref ? it.pref : it.refI) : ''}`); for (const c of etLin(it, !(S.rdo && S.rdo.enx === false))) { L.push(`${ind}  - ${c.lb} — ${c.s}`); if (c.obs) L.push(`${ind}      > ${c.obs}`); } if (it.pend.length) L.push(`${ind}  ⚠ Pendência: ${it.pend.join('; ')}`); if (it.cabo) L.push(`${ind}  Cabo: ${it.cabo}`); };
  const ativ = (X, ctx, sem) => {
    const pr = X.prog, MX = mesclaAv(X), semAv = A => A.length && A.every(x => !(nn(x.real) > 0)) ? ' - SEM AVANÇO' : '';
    const lin = x => { if (x.per && x.prio === 'O' && x.st === 'nao') return; L.push(x.per ? `- ${x.l}${rotPrioT(x)}: ${x.txt}${x.mot ? ' · Motivo: ' + x.mot : ''}` : `- ${x.l}: ${fm(x.real)} de ${fm(x.prev)} ${x.un} - ${x.txt}${x.mot ? ' · Motivo: ' + x.mot : ''}`); for (const l of detLinhas(x)) L.push(detTxt(l)); if (MX && MX.by.has(x.i)) for (const o of MX.by.get(x.i)) { itL(o.it, '   ', true); if (x.fonte === 'mont:instr' && o.it.rest.length) L.push(`     Pendente (a definir com a contratada): ${o.it.rest.join(', ')}`); } };
    const foraL = vz => { if (MX) { if (!MX.n) return L.push(vz); for (const g of MX.np) { L.push(`${g.nome}${g.ref ? ' (ref. ' + g.ref + ')' : ''}`); for (const it of g.itens) itL(it, ''); } for (const x of MX.man) L.push(`- ${x.l}: ${x.q} ${x.un} (${x.sub})`); } else if (X.fora.length) for (const x of X.fora) L.push(`- ${x.l}: ${x.q} ${x.un} (${x.sub})`); else L.push(vz); };
    const opK = A => { const K = A.filter(x => x.per && x.prio === 'O' && x.st === 'nao'); if (K.length) L.push(`- Oportunidades sem avanço (${K.length}): ${K.map(x => x.l + (x.mot ? ' — ' + x.mot : '')).join(' · ')}`); };
    L.push('', 'PROGRAMADO X EXECUTADO');
    if (!sem) for (const a of (X.av || []) || []) L.push(`Avanço ${a.g} (programação): dia ${fmt(a.dia, 1)}% · acumulado ${fmt(a.acum, 1)}%`);
    if (!sem && ((X.outras || []) || []).length) L.push('', 'ATIVIDADES - E&I');
    if (pr.cron.length || pr.nd.length) {
      if (!sem && pr.ader.n) L.push(`Aderência à programação ${pr.email ? 'da contratada' : (X.semRot || D.semRot)} ${ctx}: ${Math.round(pr.ader.pAtiv)}% (${pr.ader.ok} atendidas, ${pr.ader.parc} parciais, ${pr.ader.nao} não atendidas)`);
      if (pr.motG) L.push(`Motivo das não atendidas: ${pr.motG}`);
      L.push('', pr.email ? `Atividade principal${semAv(pr.cron)}` : `Programadas ${(X.semRot || D.semRot)} - itens do cronograma${semAv(pr.cron)}`); if (pr.cron.length) { for (const x of pr.cron) lin(x); opK(pr.cron); } else L.push(`- nenhuma atividade de E&I programada ${ctx}`);
      L.push('', pr.email ? `Se houver oportunidade${semAv(pr.nd)}` : `Programadas ${(X.semRot || D.semRot)} - não detalhadas no cronograma${semAv(pr.nd)}`); if (pr.nd.length) { for (const x of pr.nd) lin(x); opK(pr.nd); } else L.push(`- nenhuma ${ctx}`);
      L.push('', 'Atividades não programadas'); foraL('- sem avanço de atividades fora da programação');
    } else {
      L.push(`${temProgE(sem, X, D) ? 'Nenhuma atividade de E&I programada' : 'Sem programação semanal importada'} ${sem ? 'para esta semana' : ctx}: avanço registrado sem comparação com o programado.`);
      foraL(`- nenhum avanço registrado ${sem ? 'na semana' : ctx}`);
    }
  };
  const av = X => { for (const g of X.grupos) { L.push('', g.nome.toUpperCase()); if (g.ref) L.push(`Projeto de referência: ${g.ref}`); for (const it of g.itens) { L.push(`* ${it.tag} (${it.st})${it.refI ? ' · ref. ' + it.refI : ''}`, `  Concluído: ${it.conc.map(c => c.l).join(', ') || '—'}`); if ((it.andam || []).length) L.push(`  Em andamento: ${it.andam.map(c => c.l).join(', ')}`); if (it.pend.length) L.push(`  ⚠ Pendência: ${it.pend.join('; ')}`); if (it.cabo) L.push(`  Cabo: ${it.cabo}`); } } };
  const outT = X => { for (const G of X.outras || []) { L.push('', `ATIVIDADES - ${G.g.toUpperCase()}`); for (const x of G.L) if (!(x.per && x.prio === 'O' && x.st === 'nao')) { L.push(x.per ? `- ${x.l}${rotPrioT(x)}: ${x.txt}${x.mot ? ' · Motivo: ' + x.mot : ''}` : `- ${x.l}: ${fm(x.real)} de ${fm(x.prev)} ${x.un} - ${x.txt}${x.mot ? ' · Motivo: ' + x.mot : ''}`); for (const l of detLinhas(x)) L.push(detTxt(l)); } const K = G.L.filter(x => x.per && x.prio === 'O' && x.st === 'nao'); if (K.length) L.push(`- Oportunidades sem avanço (${K.length}): ${K.map(x => x.l + (x.mot ? ' — ' + x.mot : '')).join(' · ')}`); if ((G.NP || []).length) L.push('', `ATIVIDADES NÃO PROGRAMADAS - ${G.g.toUpperCase()}`, ...npOutTxt(G)); } };
  if (D.semana) {
    if (D.o.diaDet) { L.push('', '=== ATIVIDADES DO DIA ' + brData(D.o.diaDet.p) + ' ==='); ativ(D.o.diaDet, 'no dia', false); }
    const W = D.semana; L.push('', `=== AVANÇO DA SEMANA ${W.rot} ===`, `Aderência da semana: ${W.prog.ader.n ? Math.round(W.prog.ader.pAtiv) + '%' : '—'}`);
    ativ({ prog: W.prog, fora: W.fora }, 'na semana', true); outT({ outras: W.outras });
    if (W.grupos.length) L.push('', 'AVANÇO POR ATIVIDADE NA SEMANA');
    for (const g of W.grupos) L.push(`- ${g.nome}: ${g.itens.length} com avanço, ${g.conc} concluído(s)${g.prodM ? ', ' + fm(g.prodM) + ' m' : ''}`);
  } else {
    if (D.porDia) { const t = D.porDia.reduce((o, X) => { const a = X.prog.ader; o.n += a.n; o.ok += a.ok; o.parc += a.parc; o.nao += a.nao; return o; }, { n: 0, ok: 0, parc: 0, nao: 0 }); L.push('', `RESUMO DO PERÍODO: ${D.porDia.length} dia(s) · ${t.n ? `${t.n} atividades programadas: ${t.ok} atendidas, ${t.parc} parciais, ${t.nao} não atendidas` : 'sem atividades programadas'}`); }
    if (D.porDia) for (const X of D.porDia) { L.push('', '=== ' + rotDiaRDO(X.p).replace('Status das atividades do dia', 'ATIVIDADES DO DIA') + ' ==='); ativ(X, 'no dia', false); outT(X); }
    else { ativ(D, nd2, false); outT(D); }
  }
  { const PL = D.pendL || []; if (PL.length) L.push('', `PENDÊNCIAS EM ABERTO (${PL.length})`); for (const x of PL) L.push(`- ${x.tag}: ${x.tit} (desde ${brData(x.desde)})`); }
  if (D.curva && D.curva.tot) { const u = [...D.curva.pts].reverse().find(x => x.pR != null); L.push('', `CURVA S (${D.curva.porSem.map(x => x.rot).join(', ')}): executado ${Math.round(u ? u.pR : 0)}% do programado`); }
  L.push(...relTexto(D.semana ? D.semana.pw : D.p));
  L.push(...atenTexto(atenDoPeriodo(D.semana ? D.semana.pw : D.p), D.semana ? D.semana.pw : D.p));
  { const P2 = D.semana ? D.semana.pw : D.p, F2 = fotosRDO(P2, atenDoPeriodo(P2)), n = F2.ger.length + F2.at.length; if (n) L.push('', fotosLinha(n)); }
  { const PG = panF(D.pan), PT = panF(D.tst); if (PG.length) { L.push('', `PANORAMA GERAL (acumulado até ${brData(fimP(D.p)).slice(0, 5)})`); for (const g of PG) L.push(`- ${g.nome}: ${Math.round(pct(g.sit.ok, g.tot))}% concluído (${g.sit.ok} de ${g.tot}${g.etp ? ' etapas' : ''}) · ${g.ex}`); }
    if (PT.length) { const g = PT[0]; L.push('', `TESTES E CALIBRAÇÕES: ${Math.round(pct(g.sit.ok, g.tot))}% aprovado (${g.sit.ok} de ${g.tot})`); for (const t of g.T) L.push(`- ${t.l}: ${t.aprov} aprovados, ${t.anal} em análise, ${t.reprov} reprovados, ${t.pend} a executar`); } }
  return L.join('\n');
}
/* ---------- PDF do RDO enxuto ---------- */
async function pdfEnxutoSem(D, share) {
  await load('jspdf'); await load('autotable');
  const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }), W = 210, M = 12;
  await fundoPDF(doc);
  const lg = logoRDO(), AD = adPara(D); let y = 12;
  if (lg) { try { const h = 14, w = h * lg.w / lg.h; doc.addImage(lg.src, lg.src.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG', M, y - 2, w, h); } catch (e) {} }
  const x0 = lg ? M + 30 : M;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text(pdfTxt(`${D.semana ? 'RDO semanal' : 'RDO'} · Elétrica e Instrumentação · ${D.obra}`), x0, y + 3);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(90); doc.text(pdfTxt((D.semana ? rotStatusSem(D.semana) : rotStatus(D.p)) + (emitidoRDO(D.p) ? ' · ' + emitidoRDO(D.p) : '')), x0, y + 8);
  if (D.cliente || D.contratada) doc.text(pdfTxt([D.cliente ? 'Cliente: ' + D.cliente : '', D.contratada ? 'Execução: ' + D.contratada : '', (D.base || []).length ? 'Programação base: ' + D.base.join(' + ') : ''].filter(Boolean).join(' · ')), x0, y + 12.5);
  doc.setTextColor(0); doc.setDrawColor(30, 90, 168); doc.setLineWidth(1.2); doc.line(M, y + 16, W - M, y + 16); y += 22;
  const AT = { ...AT_L, margin: { left: M, right: M } };
  const novaE = () => { doc.addPage(); y = 14; return 14; };
  const tit = (t, cor = [20, 20, 20]) => { if (y > 270) { doc.addPage(); y = 14; } doc.setFillColor(...cor); doc.rect(M, y - 4, 1.6, 5.5, 'F'); doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.text(pdfTxt(t), M + 3, y); doc.setFont('helvetica', 'normal'); y += 3; };
  const tab = (head, body, extra = {}) => { doc.autoTable({ ...AT, ...extra, startY: y, head: T([head]), body: T(body) }); y = doc.lastAutoTable.finalY + 6; };
  const vazP = t => { if (y > 280) { doc.addPage(); y = 14; } doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(110); doc.text(pdfTxt(t), M + 3, y + 1); doc.setTextColor(0); y += 7; };
  const itP = it => `${it.tag}: ` + [etLin(it, !(S.rdo && S.rdo.enx === false)).map(c => '\n   - ' + c.lb + ' — ' + c.s + (c.obs ? ' (' + c.obs + ')' : '')).join(''), it.pend.length ? 'PENDÊNCIA: ' + it.pend.join('; ') : ''].filter(Boolean).join(' · ');
  const ativ = (X, ctx) => {
    const pr = X.prog, MX = mesclaAv(X), semAv = A => A.length && A.every(x => !(nn(x.real) > 0)) ? ' · sem avanço' : '';
    const cel = x => x.l + (x.mot ? '\nMotivo: ' + x.mot : '') + detLinhas(x).map(detPdfT).join('') + (MX && MX.by.has(x.i) ? MX.by.get(x.i).map(o => '\n> ' + itP(o.it) + (x.fonte === 'mont:instr' && o.it.rest.length ? '\n   pendente (a definir com a contratada): ' + o.it.rest.join(', ') : '')).join('') : '');
    const npPdf = MX => { y = pdfNP(doc, MX, y, AT, M, W, (it, yy) => pdfAtenTag(doc, yy, AD, it.tag, novaE, M, W), novaE); };
    const progAten = L => { for (const x of L) if (MX && MX.by.has(x.i)) for (const o of MX.by.get(x.i)) y = pdfAtenTag(doc, y, AD, o.it.tag, novaE, M, W, 3, true); };
    const foraP = vz => { if (!MX) { if (X.fora.length) tab(['Atividade', 'Real', 'Un', 'Origem'], X.fora.map(x => [x.l + '\n' + x.sub, x.q, x.un, x.origem])); else vazP(vz); return; } if (!MX.n) return vazP(vz); return npPdf(MX); for (const g of MX.np) { const c = g.cor.match(/\w\w/g).map(h => parseInt(h, 16)); tab([g.nome + (g.ref ? '  ·  ref. ' + g.ref : ''), 'Etapas concluídas', 'Em andamento / Pendência', 'Situação'], g.itens.map(it => [it.tag + (it.desc ? '\n' + it.desc : '') + (it.refI ? '\nref. ' + it.refI : ''), it.conc.map(x => x.l + (x.obs ? ` (obs.: ${x.obs})` : '')).join(', '), ((it.andam || []).length ? (it.andam.length > 1 ? 'Etapas em andamento:' : 'Etapa em andamento:') + it.andam.map(x => '\n- ' + x.l + (x.ini ? ` (desde ${brData(x.ini).slice(0, 5)})` : '') + (x.obs ? '\n   > ' + x.obs : '')).join('') + (it.pend.length ? '\n' : '') : '') + (it.pend.length ? 'Pendência: ' + it.pend.join('; ') : '') + (it.cabo ? '\nCabo: ' + it.cabo : ''), it.st]), { columnStyles: { 0: { cellWidth: 38 }, 3: { cellWidth: 24 } } }); } if (MX.man.length) tab(['Atividade', 'Real', 'Un', 'Origem'], MX.man.map(x => [x.l + '\n' + x.sub, x.q, x.un, x.origem])); };
    tit('Programado × executado'); y += 3;
    for (const a of X.av || []) { if (y > 258) novaE(); y = pdfKpi(doc, y, a); }
    if (pr.cron.length || pr.nd.length) {
      if (pr.ader.n) { if (y > 258) novaE(); y = pdfAder(doc, y, pr.ader, X.semRot || D.semRot, ctx); }
      if (pr.motG) { doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(138, 28, 18); const ls = doc.splitTextToSize(pdfTxt('Motivo das não atendidas: ' + pr.motG), 184); doc.text(ls, M + 3, y); doc.setTextColor(0); y += ls.length * 4.5 + 3; }
      if (((X.outras || []) || []).length) tit('Atividades – E&I', [30, 90, 168]);
      tit(pr.email ? `Atividade principal${semAv(pr.cron)}` : `Programadas ${(X.semRot || D.semRot)} · itens do cronograma${semAv(pr.cron)}`); if (pr.cron.length) tab(['Atividade', 'Prog.', 'Real', 'Un', 'Situação'], pr.cron.map(x => [cel(x), x.per ? (x.meta ? fm(x.meta) : '—') : fm(x.prev), fm(x.real), x.un, x.txt])); else vazP(`Nenhuma atividade de E&I programada ${ctx}.`);
      progAten(pr.cron);
      tit(pr.email ? `Se houver oportunidade${semAv(pr.nd)}` : `Programadas ${(X.semRot || D.semRot)} · não detalhadas no cronograma${semAv(pr.nd)}`); if (pr.nd.length) tab(['Atividade', 'Prog.', 'Real', 'Un', 'Situação'], pr.nd.map(x => [cel(x), x.per ? (x.meta ? fm(x.meta) : '—') : fm(x.prev), fm(x.real), x.un, x.txt])); else vazP(`Nenhuma atividade não detalhada programada ${ctx}.`);
      progAten(pr.nd);
      tit('Atividades não programadas'); foraP('Sem avanço de atividades fora da programação.');
    } else { vazP(`${temProgE(sem, X, D) ? 'Nenhuma atividade de E&I programada' : 'Sem programação semanal importada'} ${ctx}: avanço registrado sem comparação com o programado.`); tit('Executado (sem programação)'); foraP(`Nenhum avanço registrado ${ctx}.`); }
  };
  const av = X => { if (!X.grupos.length) return; tit('Avanço por atividade'); y += 1; for (const g of X.grupos) { const c = g.cor.match(/\w\w/g).map(h => parseInt(h, 16)); tit(g.nome + (g.ref ? '  ·  ref. ' + g.ref : ''), c); tab(['TAG', 'Concluído', 'Em andamento / Pendência', 'Situação'], g.itens.map(it => [it.tag + (it.desc ? '\n' + it.desc : '') + (it.refI ? '\nref. ' + it.refI : ''), it.conc.map(x => x.l + (x.obs ? ` (obs.: ${x.obs})` : '')).join(', '), ((it.andam || []).length ? (it.andam.length > 1 ? 'Etapas em andamento:' : 'Etapa em andamento:') + it.andam.map(x => '\n- ' + x.l + (x.ini ? ` (desde ${brData(x.ini).slice(0, 5)})` : '') + (x.obs ? '\n   > ' + x.obs : '')).join('') + (it.pend.length ? '\n' : '') : '') + (it.pend.length ? 'Pendência: ' + it.pend.join('; ') : '') + (it.cabo ? (it.pend.length ? '\n' : '') + 'Cabo: ' + it.cabo : ''), it.st]), { columnStyles: { 0: { cellWidth: 38 }, 3: { cellWidth: 24 } } }); } };
  const outP = X => { for (const G of X.outras || []) { tit(`Atividades – ${G.g}`, [90, 90, 84]); tab(['Atividade', 'Meta / Prog.', 'Real', 'Un', 'Situação'], G.L.map(x => [x.l + (x.per ? rotPrioT(x) : '') + (x.mot ? '\nMotivo: ' + x.mot : '') + detLinhas(x).map(detPdfT).join(''), x.per ? (x.meta ? fm(x.meta) : '—') : fm(x.prev), fm(x.real), x.un, x.txt])); if ((G.NP || []).length) { tit(`Atividades não programadas – ${G.g}`, [90, 90, 84]); tab(['Atividade', 'Qtd', 'Avanço'], G.NP.map(x => [x.l + (x.obs ? '\n' + x.obs : ''), x.qt, x.av])); } } };
  if (D.semana) {
    if (D.o.diaDet) { tit('Parte 1 · Atividades do dia ' + brData(D.o.diaDet.p)); y += 2; ativ(D.o.diaDet, 'no dia'); }
    const Wk = D.semana; tit(`${D.o.diaDet ? 'Parte 2 · ' : ''}Avanço da semana ${Wk.rot}: aderência ${Wk.prog.ader.n ? Math.round(Wk.prog.ader.pAtiv) + '%' : '—'}`, [37, 87, 214]); y += 2;
    if (Wk.porDia.length) tab(['Dia', 'Atividades', 'Atendidas', 'Parciais', 'Não atendidas', 'Aderência'], Wk.porDia.map(x => [dSem(x.d) + ' ' + brData(x.d), x.a.n, x.a.ok, x.a.parc, x.a.nao, x.a.n ? Math.round(x.a.pAtiv) + '%' : '—']));
    ativ({ prog: { ...Wk.prog, ader: { n: 0 } }, fora: Wk.fora }, 'na semana'); outP({ outras: Wk.outras });
    if (Wk.grupos.length) { tit('Avanço por atividade na semana'); tab(['Atividade', 'Itens com avanço', 'Concluídos', 'Produção'], Wk.grupos.map(g => [g.nome, g.itens.length, g.conc, [g.prodM ? fm(g.prodM) + ' m' : '', g.prodU ? fm(g.prodU) + ' un' : ''].filter(Boolean).join(' · ')])); }
  } else {
    if (D.porDia) { y = pdfResumo(doc, y, D.porDia, novaE); for (const X of D.porDia) { if (y > 240) novaE(); y = pdfFaixa(doc, y + 2, rotDiaRDO(X.p).replace('Status das atividades do dia', 'Atividades do dia')); ativ(X, 'no dia'); outP(X); } }
    else { ativ(D, nd(D.p)); outP(D); }
  }
  { const PL = D.pendL || []; if (PL.length) { tit(`Pendências em aberto · ${PL.length}`, [192, 38, 27]); tab(['TAG', 'Pendência', 'Desde'], PL.map(x => [x.tag, x.tit + (x.cat ? '\n' + x.cat : ''), brData(x.desde)])); } }
  { const PA2 = D.semana ? D.semana.pw : D.p, LA = AD.geral; y = pdfAtenOrf(doc, y, AD, novaE, M, W); if (!LA.length && AD.st.inline.size) vazP(`${AD.st.inline.size} ponto(s) de atenção aparecem junto das atividades acima.`); if (LA.length) { y = pdfAtenGeral(doc, y, LA, AD.p, novaE, AD.st.inline.size, M, W); } if (0) { tab(['Prioridade', 'Ponto de atenção', 'Tratativas e resolução'], LA.map(r => { const c = atenInfo(r), fim = fimP(PA2), rs = c.res && c.res.data <= fim; return [(PRIO[r.ref.prio] || PRIO['Média'])[0] + (rs ? '\nRESOLVIDO' : ''), `${r.ref.titulo} (desde ${brData(c.data)})\n${r.ref.texto || ''}${(r.ref.tags || []).length ? '\nTAGs: ' + r.ref.tags.join(', ') : ''}`, [...c.trats.filter(t => (t.data || '') <= fim).map(t => `Tratativa ${brData(t.data)}: ${t.texto}`), rs ? `Resolvido ${brData(c.res.data)}: ${c.res.texto}` : ''].filter(Boolean).join('\n')]; }), { columnStyles: { 0: { cellWidth: 24 } } }); } }
  if (D.curva && D.curva.tot) { if (y > 190) { doc.addPage(); y = 14; } tit('Curva S · programado × executado'); try { doc.addImage(curvaPNG(D.curva), 'PNG', M, y, W - 2 * M, (W - 2 * M) * 0.4); y += (W - 2 * M) * 0.4 + 4; } catch (e) {} tab(['Semana', 'Programado (ativ.-dia)', 'Executado (equiv.)', 'Aderência'], D.curva.porSem.map(x => [x.rot, x.p, fmt(x.r, 1), x.p ? Math.round(x.r / x.p * 100) + '%' : '—'])); }
  { const PG = panF(D.pan), PT = panF(D.tst), np = () => { doc.addPage(); return 14; };
    if (PG.length) { if (y > 200) { doc.addPage(); y = 14; } tit(`Panorama geral da obra · acumulado até ${brData(fimP(D.p)).slice(0, 5)}`); y += 2; y = pdfRoscas(doc, PG, y, M, W, np); }
    if (PT.length) { if (y > 200) { doc.addPage(); y = 14; } tit('Testes e calibrações'); y += 2; y = pdfRoscas(doc, PT, y, M, W, np) - 6; y = pdfTabTestes(doc, PT[0], y, M); } }
  if (y > 280) { doc.addPage(); y = 14; } doc.setFontSize(9);
  { const PF = D.semana ? D.semana.pw : D.p; pdfFotos(doc, fotosRDO(PF, atenDoPeriodo(PF)), () => doc.addPage()); }
  rodapePDF(doc);
  await entregar(doc.output('blob'), `RDO_EI_${OBRA.replace(/\W+/g, '')}_${D.semana ? D.semana.rot : arqP(D.p)}.pdf`, share);
}
/* ================= INÍCIO, ITENS, LANÇAR E MINHAS OBRAS ================= */
/* Avanço por etapas de uma lista de itens */
function fisLista(rs) { let ok = 0, ap = 0; for (const r of rs) for (const e of ets(r)) { const s = estado(e, r.et[e.k]); if (s === 'na') continue; ap++; if (s === 'ok') ok++; } return pct(ok, ap); }
const dadosObra = () => (S.recs.get('cfg:obra') || {}).ref || {};
/* Resumo da obra aberta, guardado no aparelho para a tela Minhas obras */
function resumoObra() {
  const todos = Object.keys(MODS).flatMap(doMod), RP = resumoP(hoje());
  let ult = '', any = false;
  for (const r of todos) for (const x of Object.values(r.et || {})) if (x && (x.st === 'ok' || x.st === 'med') && x.data) { any = true; if (x.data > ult) ult = x.data; }
  const conc = todos.length && todos.every(r => status(r).k === 'ok') && !RP.ab.length;
  const ob = dadosObra();
  return { pct: fisLista(todos), st: !todos.length || !any ? 'nini' : conc ? 'ok' : 'and', ult, itens: todos.length, pend: RP.ab.length, cliente: ob.cliente || '', contratada: ob.contratada || '', mods: GRUPOS.map(g => { const rs = doGrupo(g); return rs.length ? { k: g.k, l: g.curto, p: Math.round(fisLista(rs)) } : null; }).filter(Boolean), at: Date.now() };
}
function guardaResumo() { const o = OB.lista.find(x => x.id === OB.atual); if (!o) return; o.res = resumoObra(); gdb.put('obras', OB); }
/* Busca de TAG com cadastro (usada no Início e em Lançar) */
function ligaBusca(inp, out) {
  inp.oninput = () => {
    const t = norm(inp.value);
    if (!t) { out.innerHTML = ''; return; }
    const rs = [...S.recs.values()].filter(r => vivo(r) && Object.hasOwn(MODS, r.mod) && casa(r.ref.tag, inp.value)).sort(porTag).slice(0, 8);
    out.innerHTML = `<div class="list">${rs.map(r => linha(r, 1)).join('')}</div>${rs.length ? '' : `<div class="nf"><p><b>${esc(normTag(inp.value))}</b> não está cadastrado.</p>${pode('editar') ? `<div class="row">${Object.keys(MODS).map(m => `<button class="btn pri" type="button" data-cad="${m}">Cadastrar como ${MODS[m].um}</button>`).join('')}</div>` : '<p class="note">Seu perfil é de consulta: peça o cadastro a um técnico ou ao administrador.</p>'}</div>`}`;
    for (const b of out.querySelectorAll('[data-cad]')) b.onclick = () => cadastro(b.dataset.cad, inp.value);
  };
}
const saudacao = () => { const h = new Date().getHours(); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; };
function tiles(GG) {
  return `<div class="tiles">${GG.map(g => { const rs = doGrupo(g); if (!rs.length) return ''; const sit = porEtapa(g) ? sitEtapas(rs) : sitLista(rs); let ex = '';
    if (g.k === 'cabos') { const mt = metros('cabos'); ex = `${fm(mt.feito)} de ${fm(mt.prev)} m`; }
    else if (g.k === 'instr') { let ok = 0; for (const r of rs) if (estado(MODS.instr.etapas[0], r.et.calib) === 'ok') ok++; ex = `${ok} calibrados`; }
    else if (g.k === 'ilum') { const ps = rs.filter(r => r.ref.tipo === 'Poste de iluminação'), ls = rs.filter(r => r.ref.tipo === 'Luminárias'); let lu = 0, lp = 0; for (const r of ls) { const q = nn(r.ref.qtd), x = r.et.lum || {}; lp += q; lu += estado({}, x) === 'ok' ? q : Math.min(q, nn(x.un)); }
      ex = [ps.length ? `Postes ${ps.filter(r => status(r).k === 'ok').length} de ${ps.length}` : '', ls.length ? `Luminárias ${fm(lu)} de ${fm(lp)}` : ''].filter(Boolean).join(' · '); }
    else if (g.k === 'infra') { const mt = metros('infra'); ex = `${fm(mt.feito)} m montados`; }
    else if (g.k === 'eletroc') { const z = rs[0], f = ets(z).find(e => !feita(estado(e, z.et[e.k]))); ex = f ? 'falta: ' + cE(f, z).replace(/ \(.*\)$/, '') : 'concluído'; }
    else ex = sit.ok ? `${sit.ok} concluído(s)` : `${sit.nini} não iniciado(s)`;
    return `<button type="button" class="tile" data-grp="${g.k}" style="--mc:${g.cor}"><b class="tn">${g.curto}</b><span class="tr">${rosca(sit, 58)}<span class="tx">${porEtapa(g) ? `<b>${sit.ok}</b> de ${sit.ok + sit.and + sit.nini + sit.fail} etapas` : `<b>${rs.length}</b> ${rs.length === 1 ? 'item' : 'itens'}`}<br><span style="color:${COR.and}">${sit.and} em and.</span><br><span class="note">${esc(ex)}</span></span></span></button>`; }).join('')}${tileTestes()}</div>`;
}
function abreGrupo(k) { const g = grupo(k); if (!g) return; if (g.mod === 'equip') { S.q.equip.g = k; S.q.equip.f = ''; } location.hash = g.mod; if (location.hash === '#' + g.mod) render(); }
/* Painel: tudo o que está programado para o dia (todas as disciplinas acompanhadas), com campo para lançar o realizado */
function moverProg(id, de) {
  const r = S.recs.get(id); if (!r) return; const p = r.ref, prev = nn((p.prev || {})[de]), rl = realDe(r, de), falta = Math.max(0, Math.round((prev - Math.min(rl.q, prev)) * 100) / 100) || prev;
  const t = new Date(de + 'T12:00:00'); t.setDate(t.getDate() + 1); const sug = t.toISOString().slice(0, 10);
  modal(`<h3>Mover programação</h3><p class="note">${esc(p.atividade)} · programado ${fm(prev)} ${esc(p.un || '')} em ${esc(brData(de).slice(0, 5))}. O que for movido sai deste dia (marcado como "reprogramada") e passa a contar no dia escolhido.</p>
  <form id="fMov"><div class="fields"><label>Para o dia<input class="inp" type="date" name="para" value="${sug}" required></label><label>Quantidade (${esc(p.un || '')})<input class="inp" name="q" inputmode="decimal" value="${esc(fm(falta))}" required></label></div>
  <div class="row"><button class="btn" type="button" data-x>Cancelar</button><button class="btn pri" type="submit">Mover</button></div></form>`);
  $('#fMov').onsubmit = e => { e.preventDefault(); const f = e.target.elements, para = f.para.value, q = num(f.q.value);
    if (!para || para === de || !(q > 0) || q > prev + 1e-9) { toast('Confira o dia e a quantidade (no máximo ' + fm(prev) + ')', 4000); return; }
    p.prev = { ...(p.prev || {}), [de]: Math.round((prev - q) * 100) / 100, [para]: Math.round((nn((p.prev || {})[para]) + q) * 100) / 100 };
    if (p.prev[de] <= 0) delete p.prev[de];
    p.mov = [...(p.mov || []).filter(m => !(m.de === de && m.para === para)), { de, para, q: Math.round((q + nn(((p.mov || []).find(m => m.de === de && m.para === para) || {}).q)) * 100) / 100 }];
    r.refAt = Date.now(); tocar(r); fechaModal(); toast('Programação movida para ' + brData(para).slice(0, 5)); vInicio(); };
}
function progPainelHTML(d) {
  const T = progDia(d), L = T.filter(x => acompOn(x.r)), N = T.filter(x => !acompOn(x.r)).length;
  const ed = pode('editar') && d <= hoje();
  const row = x => { const r = x.r, p = r.ref, t = linhaAtiv(x), man = r.et['r_' + d] && r.et['r_' + d].st === 'real', auto = p.fonte && p.fonte !== 'manual' ? realAuto(fonteEf(r), d, p.un) : null, un = esc(p.un || '');
    const meta = x.per ? (p.meta ? `meta ${fm(p.meta)} ${un} no período` : 'sem meta') : `programado ${fm(x.prev)} ${un}`;
    return `<div class="pp"><div class="pt"><b>${esc(p.atividade)}</b><span class="note">${meta}${auto != null && !man ? ' · real vem do app' : (!p.fonte || p.fonte === 'manual') && ehEI(p.disc) ? ' · sem vínculo com itens do app: lance à mão' : ''}</span>${x.st !== 'prog' && (x.real > 0 || x.ex || x.st === 'rep') ? `<span class="st" style="color:${COR_A[x.st]}">${esc(t.txt)}</span>` : ''}${!x.per && x.st !== 'rep' && pode('editar') ? `<button class="btn sm" type="button" data-pmov="${esc(r.id)}" style="margin:6px 0 0">Mover para outro dia</button>` : ''}</div>
      ${x.st === 'rep' ? '' : `<label class="pr">Real <input class="inp" inputmode="decimal" data-preal="${esc(r.id)}" value="${man ? esc(fm(nn(r.et['r_' + d].qtd))) : ''}" placeholder="${auto != null ? fm(auto) : '0'}" ${ed ? '' : 'disabled'} aria-label="Realizado de ${esc(p.atividade)}"> ${un}</label>`}</div>`; };
  const email = L.some(x => x.per), prin = x => x.r.ref.per ? x.r.ref.prio !== 'O' : (x.r.ref.secao || 'Cronograma') === 'Cronograma';
  const sec = [[email ? 'Atividade principal' : 'Atividades programadas', L.filter(prin)], [email ? 'Se houver oportunidade' : 'Programadas · não detalhadas', L.filter(x => !prin(x))]].filter(([, l]) => l.length);
  const bloco = ([t, l]) => `<details class="pgd"><summary><b>${esc(t)}</b> · ${l.length}${(n => n ? ` <span class="ok">${n} atendida(s)</span>` : '')(l.filter(x => x.st === 'ok').length)}</summary>${['E&I', 'Civil', 'Mecânica'].map(g => [g, l.filter(x => discGrupo(x.r.ref.disc) === g)]).filter(([, q]) => q.length).map(([g, q]) => `<h3 class="pg3">${esc(g)} · ${q.length}</h3>${q.map(row).join('')}`).join('')}</details>`;
  return `<section class="card prh"><div class="row" style="justify-content:space-between"><h2 style="font-size:19px;margin:0">Programado ${d === hoje() ? 'hoje' : 'em ' + esc(brData(d).slice(0, 5))}</h2><a class="lnk" href="#prog">Ver semana ›</a></div>
  <div class="pdn"><button class="btn sm" type="button" data-pdia="-1" aria-label="Dia anterior">‹</button><input class="inp" type="date" id="pdData" value="${d}" aria-label="Dia da programação"><button class="btn sm" type="button" data-pdia="1" aria-label="Próximo dia">›</button>${d === hoje() ? '' : '<button class="btn sm" type="button" data-pdia="0">Hoje</button>'}</div>
  ${!L.length && !N ? `<p class="note" style="margin:10px 0 0">Sem atividades programadas para ${d === hoje() ? 'hoje' : esc(brData(d).slice(0, 5))}.</p>` : ''}
  ${sec.map(bloco).join('')}
  ${N ? `<p class="note" style="margin:10px 0 0">${N} atividade(s) de outras disciplinas programada(s) não estão sendo acompanhadas no RDO. <a class="lnk" href="#prog">Ligar em Programação</a></p>` : ''}</section>`;
}
function vInicio() {
  syncPendAuto();
  const d = hoje(), nada = !Object.keys(MODS).some(m => doMod(m).length);
  const Dd = nada ? null : dadosRDO(d), seg = segunda(d), temSem = semanas().includes(seg);
  let lanc = 0; for (const m of Object.keys(MODS)) for (const r of doMod(m)) for (const x of Object.values(r.et || {})) if (x && (x.st === 'ok' || x.st === 'med') && x.data === d) lanc++;
  const A = Dd ? Dd.prog.ader : { n: 0 }, AS = temSem ? aderencia(progRDO(diasDaSemana(seg).filter(x => x <= d).length > 1 ? (diasDaSemana(seg).filter(x => x <= d).pop() + '|' + diasDaSemana(seg).filter(x => x <= d).join(',')) : d)) : { n: 0 };
  const RP = resumoP(d), eu = (S.cfg.user || '').split(' ')[0];
  V.innerHTML = `${temSem ? `<div class="hi">${esc(rotSem(seg))}</div>` : ''}
  <div class="busca-geral"><input class="inp" id="bg" type="search" placeholder="Buscar TAG (ex.: PIT001)" aria-label="Buscar TAG"><div id="bgRes"></div></div>
  <div class="atalhos">${pode('editar') ? '<a class="btn pri" href="#msg">Lançar por mensagem</a>' : ''}<a class="btn" href="#relatorios">Gerar RDO</a></div>
  ${nada ? `<div class="empty" style="margin-top:16px"><h3>Nenhum item cadastrado</h3><p>Importe a lista de cabos e a de instrumentos, cadastre pela busca, ou carregue um exemplo para conhecer o app.</p>${pode('admin') ? '<div class="row" style="justify-content:center"><a class="btn pri" href="#importar">Importar listas</a><button class="btn" id="exBtn" type="button">Carregar exemplo</button></div>' : '<p class="note">Assim que a equipe sincronizar, os itens aparecem aqui.</p>'}</div>` : `
  <a class="hoje" href="#relatorios"><div><b>Hoje</b>${temSem ? ` <span>· programação ${esc(rotSem(seg))}</span>` : ''}</div>
   <div class="hg"><div><strong>${lanc}</strong>lançamentos</div><div><strong>${A.n ? `${A.ok}/${A.n}` : '—'}</strong>programadas atendidas</div><div><strong>${Dd.fora.length}</strong>fora da programação</div></div>
   ${A.n || AS.n ? `<div class="hb"><i style="width:${Math.round(A.n ? A.pAtiv : 0)}%"></i></div><div class="hs">${A.n ? `Aderência do dia ${Math.round(A.pAtiv)}%` : 'Sem programação hoje'}${AS.n ? ` · semana ${Math.round(AS.pAtiv)}%` : ''}</div>` : `<div class="hs">${temSem ? 'Sem programação para hoje' : 'Importe a programação semanal para comparar com o executado'}</div>`}</a>
  ${nada ? '' : progPainelHTML(S.painelDia || d)}
  ${(n => n ? `<a class="pendl" href="#docs" style="border-color:#d97706;background:#fff6ea"><strong style="color:#b45309">⚠ ${n}</strong><span>documento(s) com revisão nova · conferir o levantamento</span><i>›</i></a>` : '')(docsPend().length)}
  ${(n => n ? `<a class="pendl" href="#aten" style="border-color:#c98a00;background:#fff8e6"><strong style="color:#c0261b">⚠ ${n}</strong><span>ponto(s) de atenção em aberto</span><i>›</i></a>` : '')(atenAbertos().length)}
  ${RP.ab.length ? `<a class="pendl" href="#pend"><strong>${RP.ab.length}</strong><span>pendência(s) aberta(s)${RP.novas ? ` · ${RP.novas} nova(s) hoje` : ''}</span><i>›</i></a>` : ''}
`}`;
  const ex = $('#exBtn'); if (ex) ex.onclick = exemplo;
  for (const i of V.querySelectorAll('[data-preal]')) i.onchange = () => { const v = String(i.value).trim(); setEtapa(i.dataset.preal, 'r_' + (S.painelDia || d), v === '' ? { st: 'del' } : { st: 'real', qtd: String(num(v)) }); vInicio(); };
  { const somaDia = (x, n) => { const t = new Date(x + 'T12:00:00'); t.setDate(t.getDate() + n); return t.toISOString().slice(0, 10); };
    for (const b of V.querySelectorAll('[data-pdia]')) b.onclick = () => { const n = +b.dataset.pdia; S.painelDia = n ? somaDia(S.painelDia || d, n) : null; vInicio(); };
    for (const b of V.querySelectorAll('[data-pmov]')) b.onclick = () => moverProg(b.dataset.pmov, S.painelDia || d);
    const pd = $('#pdData'); if (pd) pd.onchange = () => { S.painelDia = pd.value && pd.value !== d ? pd.value : null; vInicio(); }; }
  ligaBusca($('#bg'), $('#bgRes'));
  for (const b of V.querySelectorAll('[data-grp]')) b.onclick = () => abreGrupo(b.dataset.grp);
  for (const b of V.querySelectorAll('[data-tsts]')) b.onclick = abrirTestes;
  if (!nada) guardaResumo();
}
function vItens() {
  V.innerHTML = `<div class="h"><div><h1>Itens</h1><p class="sub">${esc(OBRA)} · toque na atividade para ver a lista</p></div></div>${tiles(GRUPOS)}${relTile()}
  <div class="list" style="margin-top:16px">${GRUPOS.filter(g => !doGrupo(g).length).map(g => `<button type="button" class="it" data-grp="${g.k}"><span><b>${g.nome}</b><span class="d">Nenhum item cadastrado</span></span><span class="seta">›</span></button>`).join('')}</div>`;
  for (const b of V.querySelectorAll('[data-grp]')) b.onclick = () => abreGrupo(b.dataset.grp);
  for (const b of V.querySelectorAll('[data-tsts]')) b.onclick = abrirTestes;
}
function vLancar() {
  V.innerHTML = `<div class="h"><div><h1>Lançar</h1><p class="sub">Marque o avanço de um item, lance várias mensagens de uma vez ou registre o que foi feito fora da programação.</p></div></div>
  <div class="busca-geral"><input class="inp" id="lb" type="search" placeholder="Buscar TAG para marcar avanço (ex.: PIT001)" aria-label="Buscar TAG"><div id="lbRes"></div></div>
  <div class="list" style="margin-top:14px">${[...(pode('editar') ? [['#msg', 'Lançar por mensagem do WhatsApp', 'Cole o avanço mandado no grupo e lance vários itens de uma vez'], ['#aten', 'Ponto de atenção', 'Avise o gestor sobre algo que requer atenção especial (sai no RDO)'], ['#prog', 'Atividade não programada', 'Registre o que foi executado fora da programação semanal'], ['#pend', 'Nova pendência', 'Registre uma pendência de campo']] : []), ['#relatorios', 'Gerar RDO', 'Dia, vários dias, período, semana ou geral']].map(([h, t, dd]) => `<a class="it" href="${h}" style="text-decoration:none;color:inherit"><span><b>${t}</b><span class="d">${dd}</span></span><span class="seta">›</span></a>`).join('')}</div>`;
  ligaBusca($('#lb'), $('#lbRes')); $('#lb').focus();
}
const ST_OBRA = { nini: ['Não iniciado', '#6b6b66', '#ececea'], and: ['Em andamento', '#a36f00', '#fff3d1'], ok: ['Concluído', '#1f7a3a', '#dff3e4'] };
function vObras() {
  guardaResumo();
  const n = { nini: 0, and: 0, ok: 0 }; for (const o of OB.lista) if (o.res) n[o.res.st]++;
  V.innerHTML = `<div class="hi">${esc(new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' }))}</div><h1 class="ola">${saudacao()}${S.cfg.user ? ', ' + esc(S.cfg.user.split(' ')[0]) : ''}</h1>
  <p class="note" style="margin:0 0 4px">Toque na obra para abrir. ${[n.and ? `${n.and} em andamento` : '', n.nini ? `${n.nini} não iniciada(s)` : '', n.ok ? `${n.ok} concluída(s)` : ''].filter(Boolean).join(' · ')}</p>
  ${OB.lista.map(o => { const r = o.res, st = ST_OBRA[r ? r.st : 'nini']; return `<button type="button" class="obc" data-obra="${esc(o.id)}"><span class="oh"><span><b class="on">${esc(o.nome)}</b><span class="oc">Cliente: <b>${esc(r && r.cliente || '—')}</b><br>Contratada: ${r && r.contratada ? `<b>${esc(r.contratada)}</b>` : '<i>a definir</i>'}</span></span><span class="ost" style="color:${st[1]};background:${st[2]}">${r ? st[0] : 'Abrir para atualizar'}</span></span>
   ${r ? `<span class="op"><strong>${Math.round(r.pct)}%</strong> avanço geral por etapas</span><span class="obar"><i style="width:${r.pct}%;background:${r.st === 'ok' ? '#1f7a3a' : '#c98a00'}"></i></span>
   ${r.st === 'and' ? `<span class="omods">${r.mods.map(m => `<span><span>${esc(m.l)}</span><span class="mb"><i style="width:${m.p}%"></i></span><b>${m.p}%</b></span>`).join('')}</span>` : ''}
   <span class="oft"><span class="note">${r.st === 'nini' ? (r.itens ? 'Listas importadas · nenhum avanço lançado' : 'Nenhum item cadastrado') : r.ult ? 'Último lançamento: ' + brData(r.ult) : ''}</span><br><span style="font-weight:600;color:${r.pend ? '#c0261b' : 'var(--mut)'}">${r.pend ? r.pend + ' pendência(s) aberta(s)' : 'Sem pendências'}</span><span class="go">Abrir ›</span></span>` : '<span class="oft"><span class="note">A situação aparece depois que a obra for aberta neste aparelho.</span><span class="go">Abrir ›</span></span>'}</button>`; }).join('')}
  ${pode('admin') ? `<form id="fObra" class="card" style="margin-top:14px"><h2 style="font-size:20px;margin-bottom:8px">+ Nova obra</h2><div class="fields"><label class="fld"><span>Nome da obra / contrato</span><input name="nome" required placeholder="Ex.: Cluster 9"></label><div class="fld"><span>&nbsp;</span><button class="btn pri" type="submit">Criar obra</button></div></div><p class="note">Depois de criar, informe o cliente e a contratada em Mais → Dados da obra. Os integrantes são os mesmos para todas as obras.</p></form>` : ''}`;
  for (const b of V.querySelectorAll('[data-obra]')) b.onclick = async () => { if (b.dataset.obra !== OB.atual) await abrirObra(b.dataset.obra); location.hash = 'inicio'; render(); setSyncUI(); sync(); };
  const f = $('#fObra'); if (f) f.onsubmit = async ev => { ev.preventDefault(); try { const id = await novaObra(new FormData(f).get('nome')); toast('Obra criada'); await abrirObra(id); location.hash = 'obra'; render(); setSyncUI(); } catch (e) { toast(e.message, 5000); } };
}
function vDadosObra() {
  const o = dadosObra(), ed = pode('admin');
  V.innerHTML = `<div class="h"><div><h1>Dados da obra</h1><p class="sub">Aparecem em Minhas obras e no cabeçalho do RDO.</p></div></div>
  <form id="fDO" class="card"><div class="fields"><label class="fld"><span>Nome da obra</span><input value="${esc(OBRA)}" disabled></label>
  <label class="fld"><span>Cliente</span><input name="cliente" value="${esc(o.cliente || '')}" placeholder="Ex.: Eneva"${ed ? '' : ' disabled'}></label>
  <label class="fld"><span>Contratada (executante)</span><input name="contratada" value="${esc(o.contratada || '')}" placeholder="Nome da contratada"${ed ? '' : ' disabled'}></label>
  <label class="fld"><span>Disciplina</span><input name="disciplina" value="${esc(o.disciplina || 'Elétrica e Instrumentação')}"${ed ? '' : ' disabled'}></label></div>
  ${ed ? '<div class="row" style="margin-top:12px"><button class="btn pri" type="submit">Salvar</button></div>' : '<p class="note">Só o administrador altera os dados da obra.</p>'}</form>`;
  const f = $('#fDO'); if (ed) f.onsubmit = ev => { ev.preventDefault(); const fd = Object.fromEntries(new FormData(f)), now = Date.now(), old = S.recs.get('cfg:obra'); tocar({ id: 'cfg:obra', mod: 'cfg', ref: { cliente: String(fd.cliente || '').trim(), contratada: String(fd.contratada || '').trim(), disciplina: String(fd.disciplina || '').trim() }, refAt: now, et: (old && old.et) || {} }); guardaResumo(); toast('Dados da obra salvos'); location.hash = 'inicio'; };
}

/* ================= NAVEGAÇÃO E INÍCIO ================= */
function render() {
  { const sp = document.getElementById('abre'); if (sp && !sp.dataset.f) { sp.dataset.f = 1; setTimeout(() => { sp.style.opacity = 0; setTimeout(() => sp.remove(), 320); }, 800); } }
  navPerfil();
  const h = (location.hash || '#inicio').slice(1);
  if (h !== 'relats') { S.relNovo = null; S.relId = ''; S.relTmp = null; RQ.sel = false; }
  document.body.classList.toggle('em-obras', h === 'obras');
  { const bt = document.getElementById('brandTxt'); if (bt) bt.textContent = h === 'obras' ? 'Obras' : OBRA; }
  for (const a of document.querySelectorAll('#nav a')) a.toggleAttribute('aria-current', a.getAttribute('href') === '#' + h || (h === '' && a.getAttribute('href') === '#inicio') || (a.getAttribute('href') === '#itens' && Object.hasOwn(MODS, h)));
  if (h === 'obras') vObras();
  else if (h === 'pend') vPend();
  else if (h === 'prog') vProg();
  else if (h === 'mais') vMais();
  else if (h === 'itens') vItens();
  else if (h === 'lancar') vLancar();
  else if (h === 'obra') vDadosObra();
  else if (h === 'aten') vAten();
  else if (h === 'docs') vDocs();
  else if (h === 'msg') vMsg();
  else if (Object.hasOwn(MODS, h)) vLista(h);
  else if (h === 'importar') vImportar();
  else if (h === 'relatorios') vRel();
  else if (h === 'relats') vRelats();
  else if (h === 'ajustes') vAjustes();
  else vInicio();
}
document.addEventListener('click', e => { const o = e.target.closest('[data-open]'); if (o) abrir(o.dataset.open); });
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') fechar(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if ($('#modal').classList.contains('open')) fechaModal(); else if ($('#sheet').classList.contains('open')) fechar(); } });
$('#syncBtn').onclick = () => { if (!S.cfg.url) location.hash = 'ajustes'; else sync(); };
window.addEventListener('hashchange', () => { S.lim = 150; S.atenId = S.atenAbrir || ''; S.atenAbrir = ''; if ($('#sheet').classList.contains('open')) { $('#sheet').classList.remove('open'); document.body.style.overflow = ''; } render(); window.scrollTo(0, 0); });
window.addEventListener('online', () => { setSyncUI(); sync(); });
window.addEventListener('offline', setSyncUI);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sync(); });
setInterval(() => { if (document.visibilityState === 'visible') sync(); }, 120000);

(async () => {
  try {
    await gdb.open();
    const o = await gdb.get('obras'); if (o && o.lista && o.lista.length) { OB.lista = o.lista; OB.atual = o.atual || o.lista[0].id; }
    const ident = await gdb.get('ident');
    if (ident) Object.assign(S.cfg, ident);
    else { await idb.open(dbObra('cluster-8')); const c = (await idb.all('kv')).find(x => x.k === 'cfg'); if (c) for (const k of IDENT) if (k in c.v) S.cfg[k] = c.v[k]; await gdb.put('ident', Object.fromEntries(IDENT.map(k => [k, S.cfg[k]]))); }
    await abrirObra(OB.atual);
    if (!location.hash || location.hash === '#inicio') history.replaceState(null, '', location.pathname + location.search + '#obras');
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  } catch (e) { toast('Armazenamento do aparelho indisponível: os dados não serão guardados.', 6000); idb.put = async () => {}; idb.del = async () => {}; }
  await carregarLogoPadrao();
  render(); setSyncUI();
  const qs = new URLSearchParams(location.search);
  if (qs.get('s') && qs.get('c')) {
    history.replaceState(null, '', location.pathname + location.hash);
    try { const eu = await entrar(qs.get('s'), qs.get('c'), ''); toast(`Bem-vindo, ${eu.nome} · perfil ${eu.perfil}`, 4000); render(); }
    catch (e) { toast('Convite: ' + e.message, 6000); }
  } else if (!S.cfg.user && !S.cfg.url) boasVindas();
  sync();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
}

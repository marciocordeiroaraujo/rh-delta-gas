/**
 * Schema do banco (SQLite) — espelha exatamente as colunas lidas da planilha.
 * Horários são gravados como texto "HH:MM"; cargas horárias como número (horas).
 */

export const VERSAO_SCHEMA = 2

export const DDL: string[] = [
  // Controle de importação e metadados
  `CREATE TABLE IF NOT EXISTS meta (
     chave TEXT PRIMARY KEY,
     valor TEXT
   )`,

  // Aba "Funcionamento das Lojas" (uma linha por loja)
  `CREATE TABLE IF NOT EXISTS lojas (
     id INTEGER PRIMARY KEY,
     nome TEXT NOT NULL UNIQUE,
     regional TEXT,
     seg_abre_atual TEXT, seg_fecha_atual TEXT,
     seg_abre_prop  TEXT, seg_fecha_prop  TEXT,
     sab_abre_atual TEXT, sab_fecha_atual TEXT,
     sab_abre_prop  TEXT, sab_fecha_prop  TEXT,
     dom_abre TEXT, dom_fecha TEXT,
     almoco_loja TEXT,
     sab_tarde_proposto TEXT,
     alternativa_sem_sabado TEXT,
     min_colaboradores INTEGER DEFAULT 1,
     observacao_regra TEXT
   )`,

  // Abas de loja, seção 2 — colaboradores e horário ATUAL
  `CREATE TABLE IF NOT EXISTS colaboradores (
     id INTEGER PRIMARY KEY,
     loja_id INTEGER NOT NULL REFERENCES lojas(id),
     num_planilha INTEGER,
     nome TEXT NOT NULL,
     cargo TEXT,
     categoria TEXT,
     situacao TEXT,
     admissao TEXT,
     sexo TEXT,
     horas_mes REAL,
     salario_base REAL,
     periculosidade TEXT,
     origem_aba TEXT,
     limite_semanal REAL,
     dias_bloqueados TEXT,
     observacao_regras TEXT,
     grupo_plantao TEXT            -- Par | Ímpar (12x36)
   )`,

  // Seção 2 (colunas K..Y) — jornada vigente e custo do excesso
  `CREATE TABLE IF NOT EXISTS horarios_atuais (
     id INTEGER PRIMARY KEY,
     colaborador_id INTEGER NOT NULL REFERENCES colaboradores(id),
     seg_ent1 TEXT, seg_sai1 TEXT, seg_ent2 TEXT, seg_sai2 TEXT,
     sab_ent1 TEXT, sab_sai1 TEXT, sab_ent2 TEXT, sab_sai2 TEXT,
     dom_ent TEXT, dom_sai TEXT,
     horas_semana REAL,
     excesso_44h REAL,
     excesso_42h REAL,
     custo_he_mes REAL,
     alertas TEXT
   )`,

  // Seção 3 — regra de horário IDEAL (5x2 / 42h)
  `CREATE TABLE IF NOT EXISTS regras_horario (
     id INTEGER PRIMARY KEY,
     colaborador_id INTEGER NOT NULL REFERENCES colaboradores(id),
     regime TEXT,
     codigo_blocos TEXT,
     seg_ent1 TEXT, seg_sai1 TEXT, seg_ent2 TEXT, seg_sai2 TEXT,
     sab_ent1 TEXT, sab_sai1 TEXT, sab_ent2 TEXT, sab_sai2 TEXT,
     dom_ent TEXT, dom_sai TEXT,
     horas_dia REAL,
     semana_sem_sabado REAL,
     semana_com_sabado REAL,
     excesso_42h REAL,
     folgas TEXT,
     observacao TEXT
   )`,

  // Aba "Quadro de Horários" — A. blocos-padrão
  `CREATE TABLE IF NOT EXISTS blocos_horario (
     codigo TEXT PRIMARY KEY,
     descricao TEXT,
     ent1 TEXT, sai1 TEXT, ent2 TEXT, sai2 TEXT,
     horas_dia REAL,
     semana_5dias REAL,
     qtd_pessoas INTEGER,
     onde_aplica TEXT
   )`,

  // Aba "Quadro de Horários" — B. combinações em uso
  `CREATE TABLE IF NOT EXISTS combinacoes_horario (
     id INTEGER PRIMARY KEY,
     combinacao TEXT NOT NULL,
     regime TEXT,
     semana_sem_sabado REAL,
     semana_com_sabado REAL,
     semana_com_domingo REAL,
     trabalha_sabado_tarde TEXT,
     qtd_pessoas INTEGER,
     lojas TEXT
   )`,

  // Almoço / intervalo intrajornada (derivado do horário ideal, seção 3)
  `CREATE TABLE IF NOT EXISTS almocos (
     id INTEGER PRIMARY KEY,
     loja_id INTEGER NOT NULL REFERENCES lojas(id),
     colaborador_id INTEGER REFERENCES colaboradores(id),
     dia_tipo TEXT NOT NULL,        -- util | sabado | domingo
     inicio TEXT,
     fim TEXT,
     duracao_min INTEGER,
     tipo TEXT,                     -- escalonado | loja_fecha | sem_intervalo
     observacao TEXT
   )`,

  // Aba "Quadro de Folgas" — ciclo de 6 semanas
  `CREATE TABLE IF NOT EXISTS folgas_ciclo (
     id INTEGER PRIMARY KEY,
     colaborador_id INTEGER NOT NULL REFERENCES colaboradores(id),
     semana INTEGER NOT NULL,
     folga_1 TEXT,
     folga_2 TEXT,
     texto_original TEXT,
     regra TEXT
   )`,

  // Ajustes pontuais feitos na tela de escala (ex.: atestado em um dia da semana).
  // As trocas de folga em si são gravadas em folgas_ciclo; esta tabela guarda
  // apenas ausências pontuais (que não valem para o ciclo inteiro).
  `CREATE TABLE IF NOT EXISTS escala_ajustes (
     id INTEGER PRIMARY KEY,
     colaborador_id INTEGER NOT NULL REFERENCES colaboradores(id),
     semana INTEGER NOT NULL,
     dia TEXT NOT NULL,             -- Seg | Ter | Qua | Qui | Sex | Sáb | Dom
     tipo TEXT NOT NULL,            -- ausencia
     motivo TEXT,
     criado_em TEXT
   )`,

  // Agenda real dos volantes regionais (Fase 7). O UNIQUE garante que o mesmo
  // grupo nunca fique em duas lojas no mesmo dia/semana.
  `CREATE TABLE IF NOT EXISTS volantes_alocacoes (
     id INTEGER PRIMARY KEY,
     volante_grupo TEXT NOT NULL,
     semana INTEGER NOT NULL,
     dia TEXT NOT NULL,             -- Seg | Ter | Qua | Qui | Sex | Sáb | Dom
     loja_id INTEGER NOT NULL REFERENCES lojas(id),
     observacao TEXT,
     UNIQUE(volante_grupo, semana, dia)
   )`,

  // Aba "Resumo" — indicadores por loja (uma linha por loja)
  `CREATE TABLE IF NOT EXISTS resumo_lojas (
     loja TEXT PRIMARY KEY,
     regional TEXT,
     ativos INTEGER,
     equipe_balcao INTEGER,
     em_rodizio INTEGER,
     fecha_almoco TEXT,
     abre_domingo TEXT,
     pessoas_acima_42h INTEGER,
     excesso_horas TEXT,
     custo_he_mes REAL,
     contratacoes_cobertura REAL,
     minimo_recomendado REAL,
     custo_minimo REAL,
     volante TEXT,
     afastados INTEGER,
     ferias_urgentes INTEGER
   )`,

  // Seção 5 — férias (planejamento sugerido)
  `CREATE TABLE IF NOT EXISTS ferias (
     id INTEGER PRIMARY KEY,
     colaborador_id INTEGER NOT NULL REFERENCES colaboradores(id),
     admissao TEXT,
     fim_periodo_aquisitivo TEXT,
     prazo_limite TEXT,
     inicio_sugerido TEXT,
     fim_30dias TEXT,
     cobertura TEXT,
     observacao TEXT,
     urgencia TEXT
   )`,

  // Férias em curso, afastamentos e desligamentos (situação da folha)
  `CREATE TABLE IF NOT EXISTS ausencias (
     id INTEGER PRIMARY KEY,
     colaborador_id INTEGER NOT NULL REFERENCES colaboradores(id),
     tipo TEXT NOT NULL,           -- Ferias | Afastado | Desligado
     descricao TEXT,
     inicio TEXT,
     fim TEXT,
     origem TEXT
   )`,

  // Aba "Premissas" — regras de negócio com base legal
  `CREATE TABLE IF NOT EXISTS premissas (
     id INTEGER PRIMARY KEY,
     ordem INTEGER,
     codigo TEXT,
     parametro TEXT NOT NULL,
     valor_texto TEXT,
     valor_num REAL,
     unidade TEXT,
     fonte TEXT
   )`,

  // Seção 6 — recomendações de ajuste por loja
  `CREATE TABLE IF NOT EXISTS recomendacoes (
     id INTEGER PRIMARY KEY,
     loja_id INTEGER NOT NULL REFERENCES lojas(id),
     topico TEXT,
     texto TEXT
   )`,

  // Histórico de importações
  `CREATE TABLE IF NOT EXISTS importacoes (
     id INTEGER PRIMARY KEY,
     arquivo TEXT,
     importado_em TEXT,
     versao_schema INTEGER,
     total_lojas INTEGER,
     total_colaboradores INTEGER,
     total_regras INTEGER,
     total_ferias INTEGER,
     total_ausencias INTEGER,
     mensagem TEXT
   )`,

  `CREATE INDEX IF NOT EXISTS ix_colab_loja ON colaboradores(loja_id)`,
  `CREATE INDEX IF NOT EXISTS ix_regras_colab ON regras_horario(colaborador_id)`,
  `CREATE INDEX IF NOT EXISTS ix_atuais_colab ON horarios_atuais(colaborador_id)`,
  `CREATE INDEX IF NOT EXISTS ix_folgas_colab ON folgas_ciclo(colaborador_id)`,
  `CREATE INDEX IF NOT EXISTS ix_ferias_colab ON ferias(colaborador_id)`,
  `CREATE INDEX IF NOT EXISTS ix_ausencias_colab ON ausencias(colaborador_id)`,
  `CREATE INDEX IF NOT EXISTS ix_almocos_colab ON almocos(colaborador_id)`,
  `CREATE INDEX IF NOT EXISTS ix_ajustes_colab ON escala_ajustes(colaborador_id, semana)`,
  `CREATE INDEX IF NOT EXISTS ix_volantes_semana ON volantes_alocacoes(semana, loja_id)`
]

/**
 * Migrações seguras: adicionam colunas novas em bancos já existentes.
 * São aplicadas em `abrirBanco` (checando PRAGMA table_info) e não apagam dados.
 */
export interface Migracao {
  tabela: string
  coluna: string
  sql: string
}

export const MIGRACOES: Migracao[] = [
  {
    tabela: 'lojas',
    coluna: 'min_colaboradores',
    sql: 'ALTER TABLE lojas ADD COLUMN min_colaboradores INTEGER DEFAULT 1'
  },
  {
    tabela: 'lojas',
    coluna: 'observacao_regra',
    sql: 'ALTER TABLE lojas ADD COLUMN observacao_regra TEXT'
  },
  {
    tabela: 'colaboradores',
    coluna: 'limite_semanal',
    sql: 'ALTER TABLE colaboradores ADD COLUMN limite_semanal REAL'
  },
  {
    tabela: 'colaboradores',
    coluna: 'dias_bloqueados',
    sql: 'ALTER TABLE colaboradores ADD COLUMN dias_bloqueados TEXT'
  },
  {
    tabela: 'colaboradores',
    coluna: 'observacao_regras',
    sql: 'ALTER TABLE colaboradores ADD COLUMN observacao_regras TEXT'
  },
  {
    tabela: 'colaboradores',
    coluna: 'grupo_plantao',
    sql: 'ALTER TABLE colaboradores ADD COLUMN grupo_plantao TEXT'
  }
]

/**
 * Migrações de dados idempotentes: rodam em toda abertura (para bancos antigos) e
 * também depois de cada importação (a base nova ainda está vazia na abertura).
 * Aqui pareamos os vigias/porteiros 12x36 existentes (Par/Ímpar) alternando dentro
 * de cada loja, para que as noites fiquem cobertas desde o primeiro uso.
 */
export const MIGRACOES_DADOS: string[] = [
  `UPDATE colaboradores
      SET grupo_plantao = (
        SELECT CASE WHEN (numerados.linha - 1) % 2 = 0 THEN 'Par' ELSE 'Ímpar' END
          FROM (
            SELECT c2.id AS cid,
                   ROW_NUMBER() OVER (PARTITION BY c2.loja_id ORDER BY c2.id) AS linha
              FROM colaboradores c2
             WHERE EXISTS (
               SELECT 1 FROM regras_horario r2
                WHERE r2.colaborador_id = c2.id
                  AND (',' || REPLACE(IFNULL(r2.codigo_blocos, ''), ' ', '') || ',') LIKE '%,N1,%'
             )
          ) AS numerados
         WHERE numerados.cid = colaboradores.id
      )
    WHERE (grupo_plantao IS NULL OR TRIM(grupo_plantao) = '')
      AND EXISTS (
        SELECT 1 FROM regras_horario r
         WHERE r.colaborador_id = colaboradores.id
           AND (',' || REPLACE(IFNULL(r.codigo_blocos, ''), ' ', '') || ',') LIKE '%,N1,%'
      )`
]

/** Ordem usada na limpeza antes de reimportar (filhas primeiro). */
export const TABELAS_IMPORTADAS = [
  'volantes_alocacoes',
  'escala_ajustes',
  'ausencias',
  'ferias',
  'folgas_ciclo',
  'almocos',
  'regras_horario',
  'horarios_atuais',
  'colaboradores',
  'recomendacoes',
  'resumo_lojas',
  'lojas',
  'combinacoes_horario',
  'blocos_horario',
  'premissas'
]

/** Tabelas exibidas no painel de status. */
export const TABELAS_STATUS: { tabela: string; rotulo: string }[] = [
  { tabela: 'lojas', rotulo: 'Lojas' },
  { tabela: 'resumo_lojas', rotulo: 'Indicadores por loja' },
  { tabela: 'colaboradores', rotulo: 'Colaboradores' },
  { tabela: 'horarios_atuais', rotulo: 'Horários atuais' },
  { tabela: 'regras_horario', rotulo: 'Regras de horário (5x2)' },
  { tabela: 'blocos_horario', rotulo: 'Blocos de horário' },
  { tabela: 'combinacoes_horario', rotulo: 'Combinações' },
  { tabela: 'almocos', rotulo: 'Almoços / intervalos' },
  { tabela: 'folgas_ciclo', rotulo: 'Folgas (6 semanas)' },
  { tabela: 'ferias', rotulo: 'Férias' },
  { tabela: 'ausencias', rotulo: 'Ausências' },
  { tabela: 'premissas', rotulo: 'Premissas' },
  { tabela: 'recomendacoes', rotulo: 'Recomendações' }
]

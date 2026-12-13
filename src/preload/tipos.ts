/**
 * Tipos compartilhados entre o processo principal, o preload e a interface.
 */

export interface TabelaStatus {
  tabela: string
  rotulo: string
  registros: number
}

export interface RegistroImportacao {
  arquivo: string
  importado_em: string
  total_lojas: number
  total_colaboradores: number
  total_regras: number
  total_ferias: number
  total_ausencias: number
  mensagem: string
}

export interface StatusBanco {
  caminho: string
  existe: boolean
  importado: boolean
  arquivoOrigem: string
  importadoEm: string | null
  versaoSchema: number
  tabelas: TabelaStatus[]
  ultimaImportacao: RegistroImportacao | null
}

export interface ResultadoImportacao {
  arquivo: string
  importadoEm: string
  lojas: number
  colaboradores: number
  horariosAtuais: number
  regras: number
  blocos: number
  combinacoes: number
  almocos: number
  folgas: number
  ferias: number
  ausencias: number
  premissas: number
  recomendacoes: number
  avisos: string[]
}

export interface RespostaStatus {
  status: StatusBanco
  resultadoInicial: ResultadoImportacao | null
  erroInicial: string | null
}

/* ----------------- Fase 7: agenda dos volantes regionais ----------------- */

export interface VolanteLoja {
  id: number
  nome: string
  regional: string
}

export interface VolanteAlocacao {
  id: number
  grupo: string
  semana: number
  dia: string
  lojaId: number
  loja: string
  observacao: string | null
}

export interface VolanteGrupo {
  grupo: string
  lojas: VolanteLoja[]
  alocacoes: VolanteAlocacao[]
  /** Dias distintos já usados na semana (limite de 5). */
  diasUsados: number
}

export interface AlocarVolante {
  grupo: string
  semana: number
  dia: string
  lojaId: number
  observacao?: string | null
}

/** Alocação do grupo do volante em qualquer loja na semana (usada nas sugestões). */
export interface VolanteOcupacao {
  dia: number
  lojaId: number
  loja: string
}

/** API exposta pelo preload em window.api */
export interface ApiRh {
  status: () => Promise<RespostaStatus>
  reimportar: () => Promise<RespostaStatus>
  amostra: (tabela: string, limite?: number) => Promise<Record<string, unknown>[]>
  regionais: () => Promise<string[]>
  lojas: (filtro?: FiltroLojas) => Promise<LojaLista[]>
  colaboradores: (filtro?: FiltroColaboradores) => Promise<ColaboradorLista[]>
  blocos: () => Promise<BlocoPadrao[]>
  escala: (lojaId: number, semana: number) => Promise<EscalaSemana>
  ferias: (filtro?: FiltroFerias) => Promise<FeriasLista[]>
  ausencias: (filtro?: FiltroAusencias) => Promise<AusenciaLista[]>
  parametros: () => Promise<ParametrosRh>
  aplicarAlteracoes: (alteracoes: AplicacaoAlteracoes) => Promise<ResultadoAplicacao>
  atualizarLoja: (dados: AtualizacaoLoja) => Promise<void>
  regrasColaborador: (id: number) => Promise<RegrasColaborador>
  atualizarColaborador: (dados: AtualizacaoColaborador) => Promise<void>
  volantes: (semana: number) => Promise<VolanteGrupo[]>
  alocarVolante: (dados: AlocarVolante) => Promise<void>
  removerVolante: (grupo: string, semana: number, dia: string) => Promise<void>
  criarColaborador: (dados: NovoColaborador) => Promise<ResultadoCadastro>
  removerColaborador: (dados: RemoverColaborador) => Promise<ResultadoRemocao>
  salvarCicloLoja: (dados: SalvarCicloLoja) => Promise<ResultadoCicloLoja>
  exportarEscalaPdf: (dados: ExportarEscalaPdf) => Promise<ResultadoExportacaoPdf>
  authEstado: () => Promise<EstadoAuth>
  authRevalidar: () => Promise<EstadoAuth>
  authEntrar: (credenciais: CredenciaisLogin) => Promise<ResultadoAuth>
  authCadastrar: (dados: DadosCadastro) => Promise<ResultadoAuth>
  authSair: () => Promise<EstadoAuth>
  authConfigurar: (config: ConfiguracaoSupabase) => Promise<EstadoAuth>
  authConfigAtual: () => Promise<ConfiguracaoSupabase | null>
  adminListar: () => Promise<RespostaAdmin<UsuarioAdmin[]>>
  adminConcederDias: (dados: ConcederDiasAdmin) => Promise<RespostaAdmin<null>>
  adminResetarSenha: (dados: ResetarSenhaAdmin) => Promise<RespostaAdmin<null>>
  adminDefinirStatus: (dados: DefinirStatusAdmin) => Promise<RespostaAdmin<null>>
  assinarAssinatura: (dados: AssinarAssinatura) => Promise<RespostaAssinar>
  atualizacaoEstado: () => Promise<EstadoAtualizacao>
  atualizacaoVerificar: () => Promise<EstadoAtualizacao>
  atualizacaoBaixar: () => Promise<EstadoAtualizacao>
  atualizacaoInstalar: () => Promise<EstadoAtualizacao>
  /** Fase 12: segunda-feira da Semana 1 do ciclo (ISO) ou null se não definida. */
  inicioCiclo: () => Promise<string | null>
  definirInicioCiclo: (data: string | null) => Promise<string | null>
}

/* ---------------------------- Fase 2: consultas ---------------------------- */

export type StatusDia = 'trabalho' | 'folga' | 'plantao' | 'atencao'

/** Grupo do revezamento 12x36 (Par/Ímpar) — define as noites de plantão. */
export type GrupoPlantao = 'Par' | 'Ímpar'

/** Regime de jornada reconhecido pela auditoria. */
export type Regime = '12x36' | '6h' | '8h24'

/** Um período trabalhado no dia (entrada/saída em "HH:MM"). */
export interface PeriodoDia {
  entrada: string
  saida: string
}

export interface CelulaDia {
  status: StatusDia
  codigo: string | null
  horario: string | null
  detalhe: string | null
  /** Períodos reais do dia (vazio em folga/férias/afastado). */
  periodos: PeriodoDia[]
}

export interface LinhaEscala {
  colaboradorId: number
  nome: string
  cargo: string | null
  codigoTurno: string | null
  situacao: string | null
  sexo: string | null
  ausencia: string | null
  /** Dias de folga desta semana (Dom, Seg, …). */
  folgas: string[]
  /** Domingo de folga nas 6 semanas do ciclo (índice 0 = semana 1). */
  domingosFolga: boolean[]
  /** Verdadeiro quando existe ciclo de folgas importado para a pessoa. */
  temCiclo: boolean
  /** Limite semanal individual (null = usa a jornada padrão das premissas). */
  limiteSemanal: number | null
  /** Horas/dia declaradas pelo bloco de horário (inclui intervalos não modelados). */
  horasDia?: number | null
  /** Dias em que a pessoa NÃO pode trabalhar (restrição individual). */
  diasBloqueados: string[]
  /** Observação livre das regras individuais. */
  observacaoRegras: string | null
  /** Preenchido apenas na linha sintética do volante regional (Fase 7). */
  volanteGrupo?: string | null
  /**
   * Fase 13: em quais dias o turno da pessoa funciona (0=Seg … 6=Dom). Usado pelo
   * gerador automático para saber quem consegue cobrir cada dia da semana.
   */
  podeTrabalhar?: boolean[]
  /** Fase 13: períodos reais do turno por tipo de dia (para checar a cobertura). */
  periodosTurno?: { semana: PeriodoDia[]; sabado: PeriodoDia[]; domingo: PeriodoDia[] }
  dias: CelulaDia[]
}

export interface LojaEscala {
  id: number
  nome: string
  regional: string
  segAbre: string | null
  segFecha: string | null
  sabAbre: string | null
  sabFecha: string | null
  domAbre: string | null
  domFecha: string | null
  fechaAlmoco: boolean
  almocoTexto: string
  volante: string | null
  abreDomingo: boolean
  ativos: number | null
  afastados: number | null
  feriasUrgentes: number | null
  /** Mínimo de colaboradores simultâneos exigido pela loja (padrão 1). */
  minColaboradores: number
  /** Regra/observação específica da unidade. */
  observacaoRegra: string | null
  colaboradores: number
  /** Quantas lojas compartilham este volante (para rateio do custo). */
  volanteLojas?: number
}

export interface EscalaSemana {
  loja: LojaEscala
  semana: number
  linhas: LinhaEscala[]
  totais: number[]
  abertos: boolean[]
  /** Grupo do volante alocado nesta loja/semana (null quando não há). */
  volanteGrupo?: string | null
  /** Agenda do grupo do volante na semana (todas as lojas). */
  volantesGrupo?: VolanteOcupacao[]
  conflitos: boolean[]
}

export interface LojaLista extends LojaEscala {
  emRodizio: number | null
  contratacoes: number | null
  minimo: number | null
  afastados: number | null
}

export interface ColaboradorLista {
  id: number
  nome: string
  cargo: string | null
  sexo: string | null
  situacao: string | null
  situacaoGrupo: string
  loja: string
  lojaId: number
  regional: string
  codigoTurno: string | null
  regime: string | null
  feriasUrgencia: string | null
  /** Grupo de plantão (Par/Ímpar) para 12x36; null nos demais regimes. */
  grupoPlantao: GrupoPlantao | null
}

/** Grupos de situação exibidos no filtro da aba Colaboradores. */
export const GRUPOS_SITUACAO = [
  'Ativo',
  'Férias',
  'Afastado',
  'Desligado',
  'Retornou de licença',
  'Não consta na folha',
  'Outro'
] as const

export interface FeriasLista {
  id: number
  colaborador: string
  loja: string
  regional: string
  admissao: string | null
  fimPeriodoAquisitivo: string | null
  prazoLimite: string | null
  inicioSugerido: string | null
  cobertura: string | null
  urgencia: string | null
  observacao: string | null
}

export interface AusenciaLista {
  id: number
  colaborador: string
  loja: string
  regional: string
  tipo: string
  descricao: string | null
  inicio: string | null
  fim: string | null
}

export interface BlocoPadrao {
  codigo: string
  descricao: string | null
  ent1: string | null
  sai1: string | null
  ent2: string | null
  sai2: string | null
  horasDia: number | null
  qtdPessoas: number | null
  ondeAplica: string | null
}

export interface FiltroLojas {
  regional?: string
  busca?: string
}

export interface FiltroColaboradores {
  busca?: string
  sexo?: string
  situacao?: string
}

export interface FiltroFerias {
  busca?: string
  urgencia?: string
}

export interface FiltroAusencias {
  busca?: string
  tipo?: string
}

/* ------------------------- Fase 3A: auditoria / CLT ------------------------- */

/** Parâmetros extraídos da tabela `premissas` (com valores de segurança). */
export interface ParametrosRh {
  jornadaSemanal: number
  cargaDiariaPadrao: number
  custoContratacao: number
  interjornadaHoras: number
  adicionalHoraExtra: number
  divisorSalarioHora: number
}

/* --------------------- Fase 3B: alterações persistidas --------------------- */

/** Nova composição de folgas de um colaborador em uma semana. */
export interface FolgaAjuste {
  colaboradorId: number
  semana: number
  folgas: string[]
}

/** Ausência pontual em um dia da semana (atestado/falta). */
export interface AusenciaAjuste {
  colaboradorId: number
  semana: number
  dia: string
  motivo: string | null
}

export interface AplicacaoAlteracoes {
  lojaId: number
  semana: number
  folgas: FolgaAjuste[]
  ausencias: AusenciaAjuste[]
}

export interface ResultadoAplicacao {
  ok: boolean
  folgasAtualizadas: number
  ausenciasCriadas: number
  aplicadoEm: string
}

/* ------------------ Fase 5B: edição de lojas e colaboradores ------------------ */

export interface AtualizacaoLoja {
  id: number
  segAbre: string | null
  segFecha: string | null
  sabAbre: string | null
  sabFecha: string | null
  domAbre: string | null
  domFecha: string | null
  fechaAlmoco: boolean
  minColaboradores: number
  observacao: string | null
}

export interface TurnoColaborador {
  /** Código do bloco principal (P00–P07, J6M/J6T, N1, E4/E6) ou null. */
  principal: string | null
  /** Bloco de sábado (SAB1–SAB4) ou null quando não trabalha sábado. */
  sabado: string | null
  /** Bloco de domingo (DOM1–DOM2) ou null quando não trabalha domingo. */
  domingo: string | null
  /** Horário digitado manualmente (vale para Seg–Sex). */
  personalizado: { ent1: string; sai1: string; ent2: string | null; sai2: string | null } | null
}

export interface AtualizacaoColaborador {
  id: number
  situacao: string
  sexo: 'M' | 'F' | null
  limiteSemanal: number | null
  diasBloqueados: string[]
  observacao: string | null
  /** Grupo do revezamento 12x36 (só vale para N1). */
  grupoPlantao: GrupoPlantao | null
  turno: TurnoColaborador
}

export interface RegrasColaborador {
  colaboradorId: number
  nome: string
  loja: string
  regional: string
  sexo: string | null
  situacao: string | null
  codigoBlocos: string | null
  segEnt1: string | null
  segSai1: string | null
  segEnt2: string | null
  segSai2: string | null
  limiteSemanal: number | null
  diasBloqueados: string[]
  observacao: string | null
  /** Grupo do revezamento 12x36 (Par/Ímpar) — null fora do 12x36. */
  grupoPlantao: GrupoPlantao | null
}

/* ------------------ Fase 8A: cadastro e remoção de colaboradores ------------------ */

export interface NovoColaborador {
  nome: string
  lojaId: number
  cargo: string | null
  sexo: 'M' | 'F' | null
  situacao: string
  /** Limite semanal individual em horas (null = usa a jornada padrão). */
  limiteSemanal: number | null
  diasBloqueados: string[]
  observacao: string | null
  grupoPlantao: GrupoPlantao | null
  /** Turno inicial: bloco principal + SAB + DOM ou horário personalizado. */
  turno: TurnoColaborador
}

export interface ResultadoCadastro {
  colaboradorId: number
  nome: string
  /** Falso quando nenhum turno foi escolhido (a pessoa entra sem grade). */
  regraCriada: boolean
  folgasCriadas: number
}

/** `desligar` mantém o histórico; `excluir` apaga o cadastro e as tabelas filhas. */
export type ModoRemocao = 'desligar' | 'excluir'

export interface RemoverColaborador {
  id: number
  modo: ModoRemocao
}

export interface ResultadoRemocao {
  colaboradorId: number
  nome: string
  modo: ModoRemocao
}

/* --------------- Fase 8B: rodízio automático de folgas (6 semanas) --------------- */

export interface CicloColaborador {
  colaboradorId: number
  /** 6 posições (semana 1..6). `null` mantém a semana como está hoje. */
  semanas: (string[] | null)[]
}

export interface SalvarCicloLoja {
  lojaId: number
  colaboradores: CicloColaborador[]
}

export interface ResultadoCicloLoja {
  colaboradoresAtualizados: number
  semanasGravadas: number
}

/* ------------------ Fase 8C: exportação da escala em PDF ------------------ */

/** `semana` = só a semana escolhida; `ciclo` = as 6 semanas (uma por página). */
export type ModoExportacaoPdf = 'semana' | 'ciclo'

export interface ExportarEscalaPdf {
  lojaId: number
  semana: number
  modo: ModoExportacaoPdf
}

export interface ResultadoExportacaoPdf {
  cancelado: boolean
  arquivo: string | null
  paginas: number
}

/* --------------------- Fase 9A: login e sessão (Supabase) --------------------- */

export type PapelUsuario = 'admin' | 'usuario'

export interface UsuarioSessao {
  id: string
  email: string
  nome: string | null
  papel: PapelUsuario
  empresaId: string | null
}

export interface EstadoAuth {
  /** Falso quando o app ainda não foi apontado para um servidor (modo interno). */
  configurado: boolean
  autenticado: boolean
  usuario: UsuarioSessao | null
  /** ISO da expiração do token de acesso (quando conhecida). */
  expiraEm: string | null
  erro: string | null
  semInternet: boolean
  /** Licença da conta (Fase 9B). */
  assinatura: AssinaturaResumo | null
  /** Falso quando a licença está pendente/vencida — o app não abre. */
  acessoLiberado: boolean
}

/* ------------------------ Fase 9B: licença da conta ------------------------ */

export type ModoAssinatura = 'teste' | 'mensal'
export type StatusAssinatura = 'pendente' | 'teste' | 'ativa' | 'vencida' | 'cancelada'

export interface AssinaturaResumo {
  modo: ModoAssinatura
  status: StatusAssinatura
  /** Data de vencimento no formato AAAA-MM-DD. */
  venceEm: string | null
  /** Dias que faltam (0 quando vencida ou sem data). */
  diasRestantes: number
  /** Valor mensal em centavos (ex.: 10000 = R$ 100,00). */
  valorCentavos: number
  inicioEm: string | null
}

/* --------------------- Fase 9D: painel do administrador --------------------- */

/** Linha do painel: uma conta de usuário com a situação da assinatura. */
export interface UsuarioAdmin {
  usuarioId: string
  nome: string | null
  email: string | null
  papel: string
  empresa: string | null
  empresaId: string | null
  modo: string | null
  status: string | null
  venceEm: string | null
  diasRestantes: number
}

/** Resposta padrão das ações de administrador. */
export interface RespostaAdmin<T> {
  ok: boolean
  erro?: string | null
  dados?: T | null
}

export interface ConcederDiasAdmin {
  email: string
  dias: number
  modo: ModoAssinatura
  observacao?: string | null
}

export interface ResetarSenhaAdmin {
  email: string
  novaSenha: string
}

export interface DefinirStatusAdmin {
  email: string
  status: StatusAssinatura
}

/* --------------------- Fase 9C: assinatura pelo Asaas --------------------- */

export type FormaPagamentoAsaas = 'PIX' | 'BOLETO' | 'CREDIT_CARD'

export interface AssinarAssinatura {
  cpfCnpj: string
  formaPagamento: FormaPagamentoAsaas
  nome?: string | null
}

export interface RespostaAssinar {
  ok: boolean
  erro?: string | null
  /** Link de pagamento que será aberto no navegador. */
  url?: string | null
  aviso?: string | null
}

/* ----------------------- Fase 10: atualização do app ----------------------- */

export type FaseAtualizacao =
  | 'ocioso'
  | 'verificando'
  | 'disponivel'
  | 'baixando'
  | 'baixado'
  | 'erro'

export interface EstadoAtualizacao {
  fase: FaseAtualizacao
  versaoAtual: string
  versaoNova: string | null
  notas: string | null
  /** 0 a 100 durante o download. */
  progresso: number
  /** Verdadeiro no executável portátil (o arquivo é trocado no lugar). */
  portatil: boolean
  /** Verdadeiro quando o arquivo novo só pôde ser salvo na pasta Downloads. */
  manual: boolean
  arquivoBaixado: string | null
  erro: string | null
}

export interface CredenciaisLogin {
  email: string
  senha: string
}

export interface DadosCadastro {
  nome: string
  email: string
  senha: string
}

export interface ConfiguracaoSupabase {
  url: string
  anonKey: string
  /** E-mail do dono do sistema (entra como administrador mesmo sem perfil). */
  adminEmail?: string | null
}

export interface ResultadoAuth {
  estado: EstadoAuth
  /** Mensagem informativa (ex.: “confirme o e-mail”). */
  aviso?: string | null
}

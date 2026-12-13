/** Tipos e utilitários compartilhados pela auditoria CLT (sem React). */
import type { LinhaEscala, ParametrosRh, PeriodoDia } from '../../../preload/tipos'

export type Severidade = 'critico' | 'alerta'

export type TipoSinal =
  | 'cobertura'
  | 'almoco'
  | 'carga'
  | 'folgas'
  | 'interjornada'
  | 'domingo'
  | 'ferias'
  | 'aprendiz'
  | 'sem_horario'
  | 'dia_bloqueado'
  | 'noite_descoberta'

export interface SinalEmergencia {
  id: string
  tipo: TipoSinal
  severidade: Severidade
  titulo: string
  motivo: string
  /** Índice do dia na semana (0 = segunda … 6 = domingo). */
  dia?: number
  colaboradorId?: number
  colaboradorNome?: string
}

export interface ConflitoCelula {
  severidade: Severidade
  motivos: string[]
}

export interface ResultadoAuditoria {
  sinais: SinalEmergencia[]
  /** Chave `${colaboradorId}-${dia}`. */
  celulas: Record<string, ConflitoCelula>
  /** Chave do índice do dia (problemas da loja, não de uma pessoa). */
  dias: Record<number, ConflitoCelula>
  criticos: number
  alertas: number
}

export const DIAS_SEMANA = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']

export const ROTULOS_TIPO: Record<TipoSinal, string> = {
  cobertura: 'Cobertura da loja',
  almoco: 'Cobertura do almoço',
  carga: 'Carga horária',
  folgas: 'Folgas (DSR)',
  interjornada: 'Interjornada de 11h',
  domingo: 'Revezamento de domingos',
  ferias: 'Férias e afastamentos',
  aprendiz: 'Aprendiz / estágiario',
  sem_horario: 'Sem horário definido',
  dia_bloqueado: 'Dia bloqueado (restrição)',
  noite_descoberta: 'Noite sem vigia/porteiro'
}

export function minutos(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0
  return h * 60 + m
}

export function formatarMinutos(total: number): string {
  const normalizado = ((total % 1440) + 1440) % 1440
  const h = Math.floor(normalizado / 60)
  const m = normalizado % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/** Duração do período em horas, considerando turnos que viram o dia (ex.: 19h–07h). */
export function horasPeriodo(periodo: PeriodoDia): number {
  const entrada = minutos(periodo.entrada)
  let saida = minutos(periodo.saida)
  if (saida <= entrada) saida += 1440
  return (saida - entrada) / 60
}

export function horasDosPeriodos(periodos: PeriodoDia[]): number {
  return periodos.reduce((soma, p) => soma + horasPeriodo(p), 0)
}

/** Formata horas decimais em "8h24". */
export function horasTexto(horas: number): string {
  const total = Math.round(horas * 60)
  const h = Math.floor(total / 60)
  const m = total % 60
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`
}

/** Verdadeiro quando a situação/ausência indica que a pessoa não está à disposição. */
export function estaAusente(situacao: string | null, ausencia: string | null): boolean {
  if (ausencia === 'Ferias' || ausencia === 'Afastado') return true
  // "Não consta na folha" e "retornou de licença" continuam contando como equipe.
  return /^(f[ée]rias|afastado|licen[çc]a)/i.test((situacao ?? '').trim())
}

/** Verdadeiro para aprendizes e estagiários (jornada reduzida, sem hora extra). */
export function ehAprendizOuEstagiario(cargo: string | null, codigoTurno: string | null): boolean {
  if (/aprendiz|estagi/i.test(cargo ?? '')) return true
  return /^E4|^E6/.test(codigoTurno ?? '')
}

/* ------------------- Fase 6: regimes (12x36 e 6h corridas) ------------------ */

export type GrupoPlantao = 'Par' | 'Ímpar'
export type Regime = '12x36' | '6h' | '8h24'

/** Aceita "Par"/"Ímpar" em qualquer caixa e com ou sem acento. */
export function normalizarGrupoPlantao(valor: string | null | undefined): GrupoPlantao | null {
  const texto = (valor ?? '').trim().toLowerCase()
  if (texto.startsWith('par')) return 'Par'
  if (texto.startsWith('ímpar') || texto.startsWith('impar')) return 'Ímpar'
  return null
}

/** Jornada de 6h corridas (telefonista/call center): bloco único de até 6h. */
export function ehJornada6h(codigoTurno: string | null, periodosDoDia: PeriodoDia[]): boolean {
  const codigos = (codigoTurno ?? '').split(',').map((codigo) => codigo.trim())
  if (codigos.includes('J6M') || codigos.includes('J6T')) return true
  if (periodosDoDia.length >= 2) return false
  const carga = horasDosPeriodos(periodosDoDia)
  return carga > 0 && carga <= 6.01
}

export function regimeDoColaborador(linha: LinhaEscala): Regime {
  const codigos = (linha.codigoTurno ?? '').split(',').map((codigo) => codigo.trim())
  if (codigos.includes('N1') || linha.dias.some((dia) => dia.status === 'plantao')) return '12x36'
  const diaComPeriodos = linha.dias.find((dia) => dia.periodos.length > 0)
  if (ehJornada6h(linha.codigoTurno, diaComPeriodos?.periodos ?? [])) return '6h'
  return '8h24'
}

/**
 * Limite semanal individual: exceção > 30h (6h em 5x2) > 36h (6h em 6x1) > jornada padrão.
 * O 12x36 não usa limite fixo (média 42h/semana), então devolve a jornada padrão.
 */
export function limiteDoColaborador(linha: LinhaEscala, parametros: ParametrosRh): number {
  if (linha.limiteSemanal && linha.limiteSemanal > 0) return linha.limiteSemanal
  if (regimeDoColaborador(linha) === '6h') {
    const diasTrabalhados = linha.dias.filter(
      (dia) => dia.status === 'trabalho' || dia.status === 'plantao'
    ).length
    return diasTrabalhados > 5 ? 36 : 30
  }
  return parametros.jornadaSemanal
}

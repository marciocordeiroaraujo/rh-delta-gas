/** Tipos da Fase 8B (arrastar e soltar + rodízio automático de folgas). */
import type { SinalEmergencia } from './tiposAuditoria'
import type { AlteracaoProposta, StatusPrevia } from './tiposRebalanceamento'

export type RegimeRodizio = '8h24' | '6h' | '12x36'

/** Um turno/caixa visual onde o RH pode soltar colaboradores. */
export interface TurnoGrade {
  chave: string
  rotulo: string
  descricao: string
  /** Código do bloco principal gravado em `regras_horario` (null = sem horário). */
  codigo: string | null
  horasDia: number
}

export interface ColaboradorRodizio {
  colaboradorId: number
  sexo: string | null
  diasBloqueados: string[]
  regime: RegimeRodizio
  horasDia: number
  /** Limite semanal individual em horas (usado para achar nº de dias/férias). */
  limiteSemanal: number
}

export interface FolgaColega {
  colaboradorId: number
  nome: string
  /** Folgas da semana que está sendo montada, já com o ajuste do rodízio. */
  folgas: string[]
}

export interface PreviaRodizio {
  colaboradorId: number
  nome: string
  /** As 6 semanas geradas (cada item = dias de folga da semana). */
  semanas: string[][]
  folgasColegas: FolgaColega[]
  alteracoes: AlteracaoProposta[]
  antes: { criticos: number; alertas: number }
  depois: { criticos: number; alertas: number }
  novosSinais: SinalEmergencia[]
  status: StatusPrevia
  mensagem: string
}

/** Resultado da simulação antes de anexar as 6 semanas geradas. */
export type ImpactoRodizio = Omit<PreviaRodizio, 'semanas'>

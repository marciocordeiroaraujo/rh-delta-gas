/** Tipos da Fase 3B (alteração em cascata) — sem dependência de React. */
import type { AplicacaoAlteracoes } from '../../../preload/tipos'
import type { SinalEmergencia } from './tiposAuditoria'

export type SolicitacaoRebalanceamento =
  | {
      tipo: 'mover_folga'
      colaboradorId: number
      diaOrigem: number
      diaDestino: number
      motivo: string
    }
  | {
      tipo: 'trocar_folga'
      colaboradorId: number
      diaFolga: number
      comColaboradorId: number
      diaFolgaColega: number
      motivo: string
    }
  | { tipo: 'ausencia'; colaboradorId: number; dia: number; motivo: string }

export type TipoAlteracao = 'folga_movida' | 'folga_trocada' | 'ausencia'

export interface AlteracaoProposta {
  colaboradorId: number
  nome: string
  tipo: TipoAlteracao
  antes: string
  depois: string
  motivo: string
}

export type StatusPrevia = 'ok' | 'atencao' | 'critico'

export interface PreviaImpacto {
  solicitacao: SolicitacaoRebalanceamento
  alteracoes: AlteracaoProposta[]
  antes: { criticos: number; alertas: number }
  depois: { criticos: number; alertas: number }
  novosSinais: SinalEmergencia[]
  resolvidoAutomaticamente: boolean
  status: StatusPrevia
  mensagem: string
  aplicacao: AplicacaoAlteracoes
}

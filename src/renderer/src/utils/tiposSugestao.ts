/** Tipos do plano de solução (usados pelos módulos de sugestão e pela UI). */
import type { EscalaSemana, ParametrosRh } from '../../../preload/tipos'

export type CanalSugestao =
  'Troca interna' | 'Volante regional' | 'Ajustar horário da loja' | 'Contratação'

export interface Sugestao {
  prioridade: 1 | 2 | 3 | 4
  canal: CanalSugestao
  descricao: string
  detalhe?: string
  /** Ação prática oferecida na tela (ex.: alocar volante em 1 clique). */
  acao?: AcaoSugestao
}

export type AcaoSugestao = {
  tipo: 'alocar_volante'
  grupo: string
  semana: number
  dia: number
  lojaId: number
}

export interface ContextoSugestao {
  escala: EscalaSemana
  parametros: ParametrosRh
}

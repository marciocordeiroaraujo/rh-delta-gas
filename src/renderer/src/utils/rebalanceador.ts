/**
 * Motor de rebalanceamento automático (função pura).
 * Simula o pedido do RH, rebalanceia em cascata e devolve a Prévia de Impacto.
 */
import type { EscalaSemana, ParametrosRh } from '../../../preload/tipos'
import { DIAS_SEMANA, regimeDoColaborador, type ResultadoAuditoria } from './tiposAuditoria'
import { auditarEscala } from './validadorCLT'
import {
  buscarCobertura,
  clonarEscala,
  melhorou,
  novosSinais,
  piorou,
  recalcular
} from './rebalanceadorBase'
import { aplicarSolicitacao, montarAplicacao } from './rebalanceadorAplicacao'
import type {
  PreviaImpacto,
  SolicitacaoRebalanceamento,
  StatusPrevia
} from './tiposRebalanceamento'

export type {
  AlteracaoProposta,
  PreviaImpacto,
  SolicitacaoRebalanceamento,
  StatusPrevia,
  TipoAlteracao
} from './tiposRebalanceamento'

const dia = (indice: number): string => DIAS_SEMANA[indice] ?? '?'

export function simularAlteracao(
  escala: EscalaSemana,
  parametros: ParametrosRh,
  solicitacao: SolicitacaoRebalanceamento,
  auditoriaOriginal: ResultadoAuditoria
): PreviaImpacto {
  const simulada = clonarEscala(escala)
  const aplicada = aplicarSolicitacao(simulada, solicitacao)

  if (!aplicada) {
    return {
      solicitacao,
      alteracoes: [],
      antes: { criticos: auditoriaOriginal.criticos, alertas: auditoriaOriginal.alertas },
      depois: { criticos: auditoriaOriginal.criticos, alertas: auditoriaOriginal.alertas },
      novosSinais: [],
      resolvidoAutomaticamente: false,
      status: 'critico',
      mensagem:
        'Não foi possível aplicar esta alteração: o dia escolhido não permite a troca (a pessoa já folga ou o turno não existe).',
      aplicacao: { lojaId: escala.loja.id, semana: escala.semana, folgas: [], ausencias: [] }
    }
  }

  recalcular(simulada)
  let atual = simulada
  let auditoria = auditarEscala(atual, parametros)
  const propostas = [...aplicada.propostas]
  let resolvidoAutomaticamente = false
  const linhaSolicitada = atual.linhas.find((l) => l.colaboradorId === solicitacao.colaboradorId)
  const regimeSolicitado = linhaSolicitada ? regimeDoColaborador(linhaSolicitada) : null

  // Rebalanceamento em cascata: cobre os dias que ficaram descobertos.
  for (let tentativa = 0; tentativa < 2; tentativa++) {
    const pendente = novosSinais(auditoria, auditoriaOriginal).find(
      (sinal) => (sinal.tipo === 'cobertura' || sinal.tipo === 'almoco') && sinal.dia !== undefined
    )
    if (!pendente || pendente.dia === undefined) break

    const cobertura = buscarCobertura(
      atual,
      parametros,
      pendente.dia,
      auditoria,
      [solicitacao.colaboradorId],
      regimeSolicitado
    )
    if (!cobertura) break

    atual = cobertura.escala
    auditoria = cobertura.auditoria
    resolvidoAutomaticamente = true
    propostas.push({
      colaboradorId: cobertura.colaboradorId,
      nome: cobertura.nome,
      tipo: 'folga_trocada',
      antes: `Folga na ${dia(pendente.dia)}`,
      depois: `Trabalha na ${dia(pendente.dia)} e folga na ${dia(cobertura.diaDestino)}`,
      motivo: `Cobertura automática de ${dia(pendente.dia)} (troca em cascata)`
    })
  }

  const novos = novosSinais(auditoria, auditoriaOriginal)
  const piora = piorou(auditoria, auditoriaOriginal)
  const melhora = melhorou(auditoria, auditoriaOriginal)
  const status: StatusPrevia = piora
    ? piora === 'critico'
      ? 'critico'
      : 'atencao'
    : novos.length === 0 || melhora
      ? 'ok'
      : 'atencao'

  const mensagem =
    status === 'ok'
      ? novos.length === 0
        ? '0 novos conflitos — alteração 100% dentro das regras CLT (42h, 2 folgas e 11h).'
        : `Alteração validada: nenhum conflito novo e a loja passou de ${auditoriaOriginal.criticos} para ${auditoria.criticos} crítico(s).`
      : status === 'atencao'
        ? `Atenção: ${novos.length} ponto(s) de atenção depois do ajuste — ${novos[0]?.titulo ?? 'revise a grade'}.`
        : 'Atenção: a alteração criou um conflito que não foi resolvido automaticamente. Não há colega disponível sem quebrar regra (42h, 2 folgas ou 11h) — sugerir Volante Regional ou ajuste de horário da loja.'

  return {
    solicitacao,
    alteracoes: propostas,
    antes: { criticos: auditoriaOriginal.criticos, alertas: auditoriaOriginal.alertas },
    depois: { criticos: auditoria.criticos, alertas: auditoria.alertas },
    novosSinais: novos,
    resolvidoAutomaticamente,
    status,
    mensagem,
    aplicacao: montarAplicacao(escala, atual, solicitacao, aplicada.diaAusencia)
  }
}

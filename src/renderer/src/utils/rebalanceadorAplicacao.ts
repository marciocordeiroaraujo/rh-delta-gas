/** Aplicação do pedido do RH na cópia da escala e montagem do que será gravado. */
import type { AplicacaoAlteracoes, EscalaSemana } from '../../../preload/tipos'
import { DIAS_SEMANA } from './tiposAuditoria'
import { marcarAusenciaNaEscala, moverFolga } from './rebalanceadorBase'
import type { AlteracaoProposta, SolicitacaoRebalanceamento } from './tiposRebalanceamento'

export interface Simulacao {
  propostas: AlteracaoProposta[]
  diaAusencia?: number
}

const dia = (indice: number): string => DIAS_SEMANA[indice] ?? '?'

export function aplicarSolicitacao(
  escala: EscalaSemana,
  solicitacao: SolicitacaoRebalanceamento
): Simulacao | null {
  const linha = escala.linhas.find((l) => l.colaboradorId === solicitacao.colaboradorId)
  if (!linha) return null

  if (solicitacao.tipo === 'mover_folga') {
    const { diaOrigem, diaDestino } = solicitacao
    if (!moverFolga(escala, solicitacao.colaboradorId, diaOrigem, diaDestino)) return null
    return {
      propostas: [
        {
          colaboradorId: linha.colaboradorId,
          nome: linha.nome,
          tipo: 'folga_movida',
          antes: `Folga na ${dia(diaOrigem)}`,
          depois: `Folga na ${dia(diaDestino)}`,
          motivo: solicitacao.motivo || 'Pedido do RH'
        }
      ]
    }
  }

  if (solicitacao.tipo === 'trocar_folga') {
    const colega = escala.linhas.find((l) => l.colaboradorId === solicitacao.comColaboradorId)
    if (!colega) return null
    if (solicitacao.diaFolga === solicitacao.diaFolgaColega) return null

    if (
      !moverFolga(
        escala,
        solicitacao.colaboradorId,
        solicitacao.diaFolga,
        solicitacao.diaFolgaColega
      )
    ) {
      return null
    }
    if (
      !moverFolga(
        escala,
        solicitacao.comColaboradorId,
        solicitacao.diaFolgaColega,
        solicitacao.diaFolga
      )
    ) {
      return null
    }

    return {
      propostas: [
        {
          colaboradorId: linha.colaboradorId,
          nome: linha.nome,
          tipo: 'folga_trocada',
          antes: `Folga na ${dia(solicitacao.diaFolga)}`,
          depois: `Folga na ${dia(solicitacao.diaFolgaColega)}`,
          motivo: solicitacao.motivo || 'Troca entre colegas'
        },
        {
          colaboradorId: colega.colaboradorId,
          nome: colega.nome,
          tipo: 'folga_trocada',
          antes: `Folga na ${dia(solicitacao.diaFolgaColega)}`,
          depois: `Folga na ${dia(solicitacao.diaFolga)}`,
          motivo: solicitacao.motivo || 'Troca entre colegas'
        }
      ]
    }
  }

  if (!marcarAusenciaNaEscala(escala, solicitacao.colaboradorId, solicitacao.dia)) return null
  return {
    propostas: [
      {
        colaboradorId: linha.colaboradorId,
        nome: linha.nome,
        tipo: 'ausencia',
        antes: `Trabalhando na ${dia(solicitacao.dia)}`,
        depois: `Ausente na ${dia(solicitacao.dia)}`,
        motivo: solicitacao.motivo || 'Atestado/falta'
      }
    ],
    diaAusencia: solicitacao.dia
  }
}

/** Monta a aplicação (o que será gravado) comparando a escala final com a original. */
export function montarAplicacao(
  original: EscalaSemana,
  simulada: EscalaSemana,
  solicitacao: SolicitacaoRebalanceamento,
  diaAusencia?: number
): AplicacaoAlteracoes {
  const folgas = simulada.linhas
    .filter((linha) => {
      const antes = original.linhas.find((l) => l.colaboradorId === linha.colaboradorId)
      return antes && antes.folgas.join('|') !== linha.folgas.join('|')
    })
    .map((linha) => ({
      colaboradorId: linha.colaboradorId,
      semana: simulada.semana,
      folgas: [...linha.folgas]
    }))

  const ausencias =
    diaAusencia === undefined
      ? []
      : [
          {
            colaboradorId: solicitacao.colaboradorId,
            semana: simulada.semana,
            dia: dia(diaAusencia),
            motivo: solicitacao.motivo || null
          }
        ]

  return { lojaId: simulada.loja.id, semana: simulada.semana, folgas, ausencias }
}

/**
 * Fase 12 — início do ciclo de 6 semanas.
 *
 * O "Quadro de Folgas" da planilha não traz datas: as semanas 1 a 6 são um ciclo
 * que se repete. Para o RH conseguir ver a escala de um dia ou de um mês, o app
 * guarda no banco a segunda-feira da Semana 1 (chave `ciclo_inicio` na `meta`).
 */
import { gravarMeta, lerMeta } from '../database'

const CHAVE = 'ciclo_inicio'
const ISO = /^\d{4}-\d{2}-\d{2}$/

/** Data (ISO) da segunda-feira da Semana 1, ou `null` se ainda não foi definida. */
export function obterInicioCiclo(): string | null {
  const valor = (lerMeta(CHAVE) ?? '').trim()
  return ISO.test(valor) ? valor : null
}

export function definirInicioCiclo(data: string | null): string | null {
  const valor = (data ?? '').trim()
  if (!valor) {
    gravarMeta(CHAVE, '')
    return null
  }
  if (!ISO.test(valor)) throw new Error('Informe a data no formato AAAA-MM-DD.')
  if (Number.isNaN(new Date(`${valor}T12:00:00`).getTime())) throw new Error('Data inválida.')
  gravarMeta(CHAVE, valor)
  return valor
}

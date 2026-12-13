/**
 * Conta críticos e alertas de cada loja (semana escolhida) para o selo do seletor.
 * Reaproveita o motor puro `auditarEscala` e guarda em cache por semana.
 */
import type { ParametrosRh } from '../../../preload/tipos'
import type { SinalEmergencia } from './tiposAuditoria'
import { auditarEscala } from './validadorCLT'

export interface ContagemEmergencia {
  criticos: number
  alertas: number
  /** Título do problema mais grave da loja (usado na Visão Geral). */
  principal: string | null
  /** Todos os sinais da semana (usados na página de Alertas). */
  sinais: SinalEmergencia[]
}

const cache = new Map<string, Record<number, ContagemEmergencia>>()

export function limparCacheContagens(): void {
  cache.clear()
}

export async function contarEmergencias(
  ids: number[],
  semana: number
): Promise<Record<number, ContagemEmergencia>> {
  const chave = `semana-${semana}`
  const guardado = cache.get(chave) ?? {}
  if (ids.every((id) => guardado[id])) return guardado

  const parametros: ParametrosRh = await window.api.parametros()
  const resultado: Record<number, ContagemEmergencia> = { ...guardado }
  const fila = ids.filter((id) => !resultado[id])

  const trabalhador = async (): Promise<void> => {
    for (;;) {
      const id = fila.shift()
      if (id === undefined) return
      const escala = await window.api.escala(id, semana)
      const auditoria = auditarEscala(escala, parametros)
      resultado[id] = {
        criticos: auditoria.criticos,
        alertas: auditoria.alertas,
        principal: auditoria.sinais[0]?.titulo ?? null,
        sinais: auditoria.sinais
      }
    }
  }

  await Promise.all(Array.from({ length: 6 }, trabalhador))
  cache.set(chave, resultado)
  return resultado
}

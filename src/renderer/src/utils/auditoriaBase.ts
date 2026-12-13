/** Estruturas e helpers compartilhados pelas regras de auditoria (sem React). */
import type { CelulaDia, LinhaEscala, LojaEscala } from '../../../preload/tipos'
import {
  horasDosPeriodos,
  minutos,
  type ConflitoCelula,
  type Severidade,
  type SinalEmergencia
} from './tiposAuditoria'

export interface Acumulador {
  sinais: SinalEmergencia[]
  celulas: Record<string, ConflitoCelula>
  dias: Record<number, ConflitoCelula>
}

export function registrar(acc: Acumulador, sinal: SinalEmergencia): void {
  acc.sinais.push(sinal)
}

export function marcarCelula(
  acc: Acumulador,
  colaboradorId: number,
  dia: number,
  severidade: Severidade,
  motivo: string
): void {
  const chave = `${colaboradorId}-${dia}`
  const atual = acc.celulas[chave]
  if (!atual) {
    acc.celulas[chave] = { severidade, motivos: [motivo] }
    return
  }
  if (severidade === 'critico') atual.severidade = 'critico'
  if (!atual.motivos.includes(motivo)) atual.motivos.push(motivo)
}

export function marcarDia(
  acc: Acumulador,
  dia: number,
  severidade: Severidade,
  motivo: string
): void {
  const atual = acc.dias[dia]
  if (!atual) {
    acc.dias[dia] = { severidade, motivos: [motivo] }
    return
  }
  if (severidade === 'critico') atual.severidade = 'critico'
  if (!atual.motivos.includes(motivo)) atual.motivos.push(motivo)
}

/** Horário de funcionamento do dia (null quando a loja está fechada). */
export function horarioDaLoja(
  loja: LojaEscala,
  dia: number
): { abre: number; fecha: number } | null {
  const [abre, fecha] =
    dia === 6
      ? [loja.domAbre, loja.domFecha]
      : dia === 5
        ? [loja.sabAbre, loja.sabFecha]
        : [loja.segAbre, loja.segFecha]
  if (!abre || !fecha || !/^\d{2}:\d{2}$/.test(abre) || !/^\d{2}:\d{2}$/.test(fecha)) return null
  return { abre: minutos(abre), fecha: minutos(fecha) }
}

/** Intervalos do dia em minutos; turno noturno cobre até o fim do dia. */
export function intervalosDoDia(linha: LinhaEscala, dia: number): Array<[number, number]> {
  return linha.dias[dia].periodos.map((p) => {
    const inicio = minutos(p.entrada)
    let fim = minutos(p.saida)
    if (fim <= inicio) fim = 1440
    return [inicio, fim] as [number, number]
  })
}

/** Trechos sem ninguém dentro de [inicio, fim]. */
export function lacunas(
  inicio: number,
  fim: number,
  intervalos: Array<[number, number]>
): Array<[number, number]> {
  const ordenados = [...intervalos].sort((a, b) => a[0] - b[0])
  const buracos: Array<[number, number]> = []
  let cursor = inicio
  for (const [ini, alt] of ordenados) {
    if (alt <= cursor) continue
    if (ini > cursor) buracos.push([cursor, Math.min(ini, fim)])
    cursor = Math.max(cursor, alt)
  }
  if (cursor < fim) buracos.push([cursor, fim])
  return buracos.filter(([ini, alt]) => alt > ini)
}

/** Minutos absolutos do início do primeiro período do dia. */
export function inicioAbsoluto(linha: LinhaEscala, dia: number): number | null {
  const periodos = linha.dias[dia].periodos
  if (!periodos.length) return null
  return dia * 1440 + minutos(periodos[0].entrada)
}

/** Minutos absolutos do fim do último período (considera virada de dia). */
export function fimAbsoluto(linha: LinhaEscala, dia: number): number | null {
  const periodos = linha.dias[dia].periodos
  if (!periodos.length) return null
  const ultimo = periodos[periodos.length - 1]
  const entrada = minutos(ultimo.entrada)
  let saida = minutos(ultimo.saida)
  if (saida <= entrada) saida += 1440
  return dia * 1440 + saida
}

/** Horas efetivas de um dia: usa as horas declaradas do bloco quando o dia tem um único
 * período e o intervalo intrajornada não está modelado (ex.: DOM2 07:00–14:00 = 6h + 1h almoço). */
export function horasDoDia(linha: LinhaEscala, dia: CelulaDia): number {
  const bruto = horasDosPeriodos(dia.periodos)
  const declaradas = linha.horasDia
  if (dia.periodos.length === 1 && declaradas && declaradas > 0 && bruto > declaradas + 0.01) {
    return declaradas
  }
  return bruto
}

export function horasDaSemana(linha: LinhaEscala): number {
  return linha.dias.reduce((soma, dia) => soma + horasDoDia(linha, dia), 0)
}

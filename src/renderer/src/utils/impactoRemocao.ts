/**
 * Fase 8A — impacto de tirar um colaborador da escala da loja.
 * Motor puro: roda `auditarEscala` com e sem a pessoa nas 6 semanas do ciclo.
 */
import type { EscalaSemana, ParametrosRh } from '../../../preload/tipos'
import { horasDosPeriodos, ROTULOS_TIPO, type TipoSinal } from './tiposAuditoria'
import { auditarEscala } from './validadorCLT'

const SEMANAS = 6

const DIAS_LONGOS = [
  'segunda-feira',
  'terça-feira',
  'quarta-feira',
  'quinta-feira',
  'sexta-feira',
  'sábado',
  'domingo'
]

export interface AnaliseImpacto {
  /** Frases prontas para o usuário entender o que piora na loja. */
  conflitos: string[]
  /** Média de horas/semana que a pessoa cobre (sai da loja com a remoção). */
  horasSemanais: number
}

function listaNatural(itens: string[]): string {
  if (itens.length <= 1) return itens[0] ?? ''
  return `${itens.slice(0, -1).join(', ')} e ${itens[itens.length - 1]}`
}

export function analisarImpactoRemocao(
  escalas: EscalaSemana[],
  parametros: ParametrosRh,
  colaboradorId: number
): AnaliseImpacto {
  // tipo do sinal -> dia -> semanas em que o problema apareceu
  const afetados = new Map<TipoSinal, Map<number, number[]>>()
  let horas = 0

  escalas.forEach((escala, indice) => {
    const semana = indice + 1
    const linha = escala.linhas.find((item) => item.colaboradorId === colaboradorId)
    if (linha) {
      horas += linha.dias.reduce((soma, dia) => soma + horasDosPeriodos(dia.periodos), 0)
    }

    const antes = auditarEscala(escala, parametros)
    const semEle: EscalaSemana = {
      ...escala,
      linhas: escala.linhas.filter((item) => item.colaboradorId !== colaboradorId)
    }
    const depois = auditarEscala(semEle, parametros)
    const chavesAntes = new Set(antes.sinais.map((sinal) => sinal.id))

    depois.sinais
      .filter((sinal) => !chavesAntes.has(sinal.id))
      .forEach((sinal) => {
        const dias = afetados.get(sinal.tipo) ?? new Map<number, number[]>()
        const dia = sinal.dia ?? -1
        const listaSemanas = dias.get(dia) ?? []
        if (!listaSemanas.includes(semana)) listaSemanas.push(semana)
        dias.set(dia, listaSemanas)
        afetados.set(sinal.tipo, dias)
      })
  })

  const fraseDias = (dias: Map<number, number[]>): string => {
    const nomes = [...dias.keys()]
      .filter((dia) => dia >= 0)
      .sort((a, b) => a - b)
      .map((dia) => DIAS_LONGOS[dia])
    return nomes.length ? `em ${listaNatural(nomes)}` : 'em toda a semana'
  }

  const fraseSemanas = (dias: Map<number, number[]>): string => {
    const total = new Set([...dias.values()].flat()).size
    return total > 0 && total < SEMANAS ? ` (${total} de 6 semanas do ciclo)` : ''
  }

  const conflitos: string[] = []

  const cobertura = afetados.get('cobertura')
  if (cobertura) {
    conflitos.push(`A loja ficará sem cobertura ${fraseDias(cobertura)}${fraseSemanas(cobertura)}.`)
  }
  const almoco = afetados.get('almoco')
  if (almoco) {
    conflitos.push(`O almoço ficará descoberto ${fraseDias(almoco)}${fraseSemanas(almoco)}.`)
  }
  const noite = afetados.get('noite_descoberta')
  if (noite) {
    conflitos.push(
      `A loja ficará sem vigia/porteiro à noite ${fraseDias(noite)}${fraseSemanas(noite)}.`
    )
  }

  const outros = new Set<string>()
  afetados.forEach((_dias, tipo) => {
    if (tipo === 'cobertura' || tipo === 'almoco' || tipo === 'noite_descoberta') return
    outros.add(`Novo alerta na loja: ${ROTULOS_TIPO[tipo]}.`)
  })
  outros.forEach((texto) => conflitos.push(texto))

  return { conflitos, horasSemanais: horas / SEMANAS }
}

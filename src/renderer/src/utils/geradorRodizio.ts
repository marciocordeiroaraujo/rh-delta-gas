/**
 * Fase 8B — rodízio automático de folgas (motor puro, sem React).
 *
 * 1) `gerarRodizio` monta as 6 semanas de folgas de uma pessoa respeitando a
 *    carga horária (5x2 / limite individual), a rotação semanal, o DSR por
 *    sexo, os dias bloqueados e o regime (12x36 não usa ciclo de 2 folgas).
 * 2) `preverRodizio` aplica a semana escolhida na escala da loja, roda a
 *    auditoria e devolve a Prévia de Impacto — inclusive os colegas que
 *    precisam mudar de folga para não abrir buraco na loja.
 */
import type { CelulaDia, EscalaSemana, LinhaEscala, ParametrosRh } from '../../../preload/tipos'
import { DIAS_SEMANA, regimeDoColaborador } from './tiposAuditoria'
import { auditarEscala } from './validadorCLT'
import {
  buscarCobertura,
  clonarEscala,
  melhorou,
  novosSinais,
  piorou,
  recalcular
} from './rebalanceadorBase'
import type { StatusPrevia } from './tiposRebalanceamento'
import type { ColaboradorRodizio, ImpactoRodizio } from './tiposRodizio'

const SEMANAS = 6

/** Pares consecutivos usados quando a semana não cai no domingo. */
const PARES: string[][] = [
  ['Ter', 'Qua'],
  ['Qua', 'Qui'],
  ['Qui', 'Sex'],
  ['Sex', 'Sáb'],
  ['Seg', 'Ter']
]

/** Semanas do ciclo em que a folga cai no domingo (regra de DSR por sexo). */
function semanasComDomingo(sexo: string | null): number[] {
  if (sexo === 'F') return [1, 3, 5]
  if (sexo === 'M') return [2, 5]
  return [1, 4]
}

/**
 * Quantas folgas a semana precisa para fechar a carga: 7 - dias de trabalho,
 * onde os dias de trabalho vêm de `limite semanal / horas/dia` (5x2 = 2 folgas).
 */
export function folgasDaSemana(limiteSemanal: number, horasDia: number): number {
  const horas = horasDia > 0 ? horasDia : 8.4
  const limite = limiteSemanal > 0 ? limiteSemanal : 42
  const dias = Math.min(6, Math.max(4, Math.round(limite / horas)))
  return 7 - dias
}

/** Gera as 6 semanas de folgas (nomes Seg…Dom) de um colaborador. */
export function gerarRodizio(pessoa: ColaboradorRodizio): string[][] {
  // 12x36 não tem 2 folgas semanais: o plantão Par/Ímpar define os dias.
  if (pessoa.regime === '12x36') return Array.from({ length: SEMANAS }, () => [])

  const bloqueados = pessoa.diasBloqueados.filter((dia) => DIAS_SEMANA.includes(dia))
  const domingos = semanasComDomingo(pessoa.sexo)
  const semente = Math.abs(pessoa.colaboradorId) % PARES.length
  const minimo = folgasDaSemana(pessoa.limiteSemanal, pessoa.horasDia)
  const totalFolgas = Math.min(4, Math.max(minimo, bloqueados.length))

  return Array.from({ length: SEMANAS }, (_, indice) => {
    const semana = indice + 1
    const folgas = new Set(bloqueados)

    if (domingos.includes(semana) && !bloqueados.includes('Dom') && folgas.size < totalFolgas) {
      folgas.add('Dom')
      if (folgas.size < totalFolgas) folgas.add('Seg')
    }

    // Completa o que falta girando os pares (a folga "anda" a cada semana).
    let passo = 0
    while (folgas.size < totalFolgas && passo < 10) {
      const par = PARES[(semente + indice + passo) % PARES.length]
      for (const dia of par) {
        if (folgas.size < totalFolgas) folgas.add(dia)
      }
      passo += 1
    }

    return DIAS_SEMANA.filter((dia) => folgas.has(dia))
  })
}

/* --------------------------- prévia de impacto --------------------------- */

function celulaFolga(): CelulaDia {
  return { status: 'folga', codigo: null, horario: null, detalhe: 'FOLGA', periodos: [] }
}

function categoriaDia(indice: number): string {
  return indice === 6 ? 'dom' : indice === 5 ? 'sab' : 'util'
}

function trabalha(celula: CelulaDia): boolean {
  return celula.status === 'trabalho' || celula.status === 'plantao'
}

/** Modelo de trabalho do mesmo tipo de dia (para reconstruir um dia que era folga). */
function modeloDeTrabalho(linha: LinhaEscala, dia: number): CelulaDia | null {
  const mesmaCategoria = linha.dias.findIndex(
    (celula, indice) =>
      indice !== dia && trabalha(celula) && categoriaDia(indice) === categoriaDia(dia)
  )
  const alternativa = linha.dias.findIndex((celula, indice) => indice !== dia && trabalha(celula))
  const indice = mesmaCategoria >= 0 ? mesmaCategoria : alternativa
  if (indice < 0) return null
  return { ...linha.dias[indice], periodos: linha.dias[indice].periodos.map((p) => ({ ...p })) }
}

/** Coloca exatamente as folgas pedidas na semana visualizada. */
function aplicarFolgas(escala: EscalaSemana, colaboradorId: number, folgas: string[]): boolean {
  const linha = escala.linhas.find((item) => item.colaboradorId === colaboradorId)
  if (!linha) return false

  const alvo = new Set(folgas)
  for (let indice = 0; indice < DIAS_SEMANA.length; indice++) {
    const deveFolgar = alvo.has(DIAS_SEMANA[indice])
    const folgaAgora = linha.dias[indice].status === 'folga'
    if (deveFolgar === folgaAgora) continue

    if (deveFolgar) {
      linha.dias[indice] = celulaFolga()
    } else {
      const modelo = modeloDeTrabalho(linha, indice)
      if (!modelo) return false
      linha.dias[indice] = modelo
    }
  }

  linha.folgas = [...alvo]
  return true
}

/**
 * Simula a nova semana da pessoa na escala da loja, tenta ajustar colegas em
 * cascata e devolve a Prévia de Impacto (sem as 6 semanas, que vêm do rodízio).
 */
export function preverRodizio(
  escala: EscalaSemana,
  parametros: ParametrosRh,
  colaboradorId: number,
  folgasSemana: string[]
): ImpactoRodizio | null {
  const original = escala.linhas.find((item) => item.colaboradorId === colaboradorId)
  if (!original) return null

  const simulada = clonarEscala(escala)
  if (!aplicarFolgas(simulada, colaboradorId, folgasSemana)) return null
  recalcular(simulada)

  const antes = auditarEscala(escala, parametros)
  let atual = simulada
  let auditoria = auditarEscala(atual, parametros)
  const regime = regimeDoColaborador(original)

  const alteracoes: ImpactoRodizio['alteracoes'] = [
    {
      colaboradorId,
      nome: original.nome,
      tipo: 'folga_movida',
      antes: `Folga na ${original.folgas.join(' e ') || '—'}`,
      depois: `Folga na ${folgasSemana.join(' e ') || '—'}`,
      motivo: 'Rodízio automático do ciclo de 6 semanas'
    }
  ]
  const folgasColegas: ImpactoRodizio['folgasColegas'] = []

  for (let tentativa = 0; tentativa < 2; tentativa++) {
    const pendente = novosSinais(auditoria, antes).find(
      (sinal) => (sinal.tipo === 'cobertura' || sinal.tipo === 'almoco') && sinal.dia !== undefined
    )
    if (!pendente || pendente.dia === undefined) break

    const cobertura = buscarCobertura(
      atual,
      parametros,
      pendente.dia,
      antes,
      [colaboradorId],
      regime
    )
    if (!cobertura) break

    atual = cobertura.escala
    auditoria = cobertura.auditoria
    const colega = atual.linhas.find((item) => item.colaboradorId === cobertura.colaboradorId)
    folgasColegas.push({
      colaboradorId: cobertura.colaboradorId,
      nome: cobertura.nome,
      folgas: colega?.folgas ?? []
    })
    alteracoes.push({
      colaboradorId: cobertura.colaboradorId,
      nome: cobertura.nome,
      tipo: 'folga_trocada',
      antes: `Folga na ${DIAS_SEMANA[pendente.dia]}`,
      depois: `Trabalha na ${DIAS_SEMANA[pendente.dia]} e folga na ${DIAS_SEMANA[cobertura.diaDestino]}`,
      motivo: 'Ajuste automático para não deixar buraco na loja'
    })
  }

  const novos = novosSinais(auditoria, antes)
  const piora = piorou(auditoria, antes)
  const status: StatusPrevia = piora
    ? piora === 'critico'
      ? 'critico'
      : 'atencao'
    : novos.length === 0 || melhorou(auditoria, antes)
      ? 'ok'
      : 'atencao'

  const mensagem =
    status === 'ok'
      ? novos.length === 0
        ? 'Rodízio pronto: nenhum conflito novo na loja.'
        : `Rodízio validado: a loja passou de ${antes.criticos} para ${auditoria.criticos} crítico(s).`
      : status === 'atencao'
        ? `Atenção: ${novos.length} ponto(s) para revisar — ${novos[0]?.titulo ?? 'confira a grade'}.`
        : 'Atenção: este rodízio abre um buraco que não foi resolvido automaticamente. Ajuste manualmente ou mantenha o controle atual.'

  return {
    colaboradorId,
    nome: original.nome,
    folgasColegas,
    alteracoes,
    antes: { criticos: antes.criticos, alertas: antes.alertas },
    depois: { criticos: auditoria.criticos, alertas: auditoria.alertas },
    novosSinais: novos,
    status,
    mensagem
  }
}

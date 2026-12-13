/** Operações de baixo nível do rebalanceamento (clonagem, folgas e busca de cobertura). */
import type { CelulaDia, EscalaSemana, LinhaEscala, ParametrosRh } from '../../../preload/tipos'
import {
  DIAS_SEMANA,
  estaAusente,
  regimeDoColaborador,
  type Regime,
  type ResultadoAuditoria,
  type SinalEmergencia
} from './tiposAuditoria'
import { auditarEscala } from './validadorCLT'

function clonarCelula(celula: CelulaDia): CelulaDia {
  return { ...celula, periodos: celula.periodos.map((p) => ({ ...p })) }
}

export function clonarEscala(escala: EscalaSemana): EscalaSemana {
  return {
    loja: escala.loja,
    semana: escala.semana,
    linhas: escala.linhas.map((linha) => ({
      ...linha,
      folgas: [...linha.folgas],
      domingosFolga: [...linha.domingosFolga],
      dias: linha.dias.map(clonarCelula)
    })),
    totais: [...escala.totais],
    abertos: [...escala.abertos],
    conflitos: [...escala.conflitos]
  }
}

/** Recalcula a linha de totais e os dias sem equipe. */
export function recalcular(escala: EscalaSemana): void {
  escala.totais = DIAS_SEMANA.map(
    (_, dia) =>
      escala.linhas.filter((linha) => {
        const status = linha.dias[dia].status
        return status === 'trabalho' || status === 'plantao'
      }).length
  )
  escala.conflitos = escala.abertos.map((aberto, dia) => aberto && escala.totais[dia] === 0)
}

/** Célula de trabalho de referência para reconstruir um dia que era folga. */
function modeloDeTrabalho(linha: LinhaEscala, dia: number): CelulaDia | null {
  const categoria = (d: number): string => (d === 6 ? 'dom' : d === 5 ? 'sab' : 'util')
  const trabalha = (c: CelulaDia): boolean => c.status === 'trabalho' || c.status === 'plantao'

  const mesmaCategoria = linha.dias.findIndex(
    (celula, indice) => indice !== dia && trabalha(celula) && categoria(indice) === categoria(dia)
  )
  const alternativa = linha.dias.findIndex((celula, indice) => indice !== dia && trabalha(celula))
  const indice = mesmaCategoria >= 0 ? mesmaCategoria : alternativa
  return indice >= 0 ? clonarCelula(linha.dias[indice]) : null
}

/** Move a folga do colaborador de `origem` para `destino` (os dois dias precisam permitir). */
export function moverFolga(
  escala: EscalaSemana,
  colaboradorId: number,
  origem: number,
  destino: number
): boolean {
  const linha = escala.linhas.find((l) => l.colaboradorId === colaboradorId)
  if (!linha) return false
  if (origem === destino) return false
  if (linha.dias[origem].status !== 'folga') return false
  if (linha.dias[destino].status === 'folga') return false

  const modelo = modeloDeTrabalho(linha, origem)
  if (!modelo) return false

  const diaOrigem = DIAS_SEMANA[origem]
  const diaDestino = DIAS_SEMANA[destino]
  linha.dias[origem] = modelo
  linha.dias[destino] = {
    status: 'folga',
    codigo: null,
    horario: null,
    detalhe: 'FOLGA',
    periodos: []
  }
  linha.folgas = linha.folgas.map((dia) => (dia === diaOrigem ? diaDestino : dia))
  return true
}

/** Marca ausência pontual (atestado/falta) em um dia da semana. */
export function marcarAusenciaNaEscala(
  escala: EscalaSemana,
  colaboradorId: number,
  dia: number
): boolean {
  const linha = escala.linhas.find((l) => l.colaboradorId === colaboradorId)
  if (!linha) return false
  if (linha.dias[dia].status === 'folga') return false
  linha.dias[dia] = {
    status: 'atencao',
    codigo: null,
    horario: null,
    detalhe: 'AUSENTE',
    periodos: []
  }
  return true
}

/** Sinais que existem na auditoria nova e mudaram em relação à de referência. */
export function novosSinais(
  depois: ResultadoAuditoria,
  antes: ResultadoAuditoria
): SinalEmergencia[] {
  const assinatura = (sinal: SinalEmergencia): string =>
    `${sinal.id}|${sinal.severidade}|${sinal.motivo}`
  const anteriores = new Set(antes.sinais.map(assinatura))
  return depois.sinais.filter((sinal) => !anteriores.has(assinatura(sinal)))
}

/** Indica se a auditoria piorou (mais críticos ou mais alertas) em relação à referência. */
export function piorou(
  depois: ResultadoAuditoria,
  antes: ResultadoAuditoria
): 'critico' | 'atencao' | null {
  if (depois.criticos > antes.criticos) return 'critico'
  if (depois.alertas > antes.alertas) return 'atencao'
  return null
}

/** Verdadeiro quando a auditoria ficou melhor que a referência. */
export function melhorou(depois: ResultadoAuditoria, antes: ResultadoAuditoria): boolean {
  if (depois.criticos < antes.criticos) return true
  return depois.criticos === antes.criticos && depois.alertas < antes.alertas
}

export interface CoberturaEncontrada {
  escala: EscalaSemana
  auditoria: ResultadoAuditoria
  colaboradorId: number
  nome: string
  diaDestino: number
}

/**
 * Procura o colega de folga no dia descoberto que consegue cobrir a loja
 * trocando a folga para outro dia, sem gerar nenhum conflito novo.
 */
export function buscarCobertura(
  escala: EscalaSemana,
  parametros: ParametrosRh,
  dia: number,
  referencia: ResultadoAuditoria,
  excluir: number[] = [],
  regimeEsperado: Regime | null = null
): CoberturaEncontrada | null {
  for (const candidato of escala.linhas) {
    if (excluir.includes(candidato.colaboradorId)) continue
    if (estaAusente(candidato.situacao, candidato.ausencia)) continue
    if (candidato.dias[dia].status !== 'folga') continue

    // Isolamento de regimes: 12x36 troca com 12x36, 6h com 6h, 8h24 com 8h24.
    // Sem referência (furo de cobertura da loja) o plantão noturno não cobre o dia.
    const regimeCandidato = regimeDoColaborador(candidato)
    if (regimeEsperado) {
      if (regimeCandidato !== regimeEsperado) continue
    } else if (regimeCandidato === '12x36') {
      continue
    }
    if (regimeCandidato !== '12x36' && candidato.dias.some((d) => d.status === 'plantao')) continue

    for (let destino = 0; destino < 7; destino++) {
      if (destino === dia) continue
      const status = candidato.dias[destino].status
      if (status !== 'trabalho' && status !== 'plantao') continue

      const teste = clonarEscala(escala)
      if (!moverFolga(teste, candidato.colaboradorId, dia, destino)) continue

      recalcular(teste)
      const auditoria = auditarEscala(teste, parametros)

      // A troca só é aceita se resolver o dia descoberto sem criar outro furo.
      const furosNovos = novosSinais(auditoria, referencia).some(
        (sinal) => sinal.tipo === 'cobertura' || sinal.tipo === 'almoco'
      )
      if (furosNovos) continue
      if (piorou(auditoria, referencia)) continue

      return {
        escala: teste,
        auditoria,
        colaboradorId: candidato.colaboradorId,
        nome: candidato.nome,
        diaDestino: destino
      }
    }
  }

  return null
}

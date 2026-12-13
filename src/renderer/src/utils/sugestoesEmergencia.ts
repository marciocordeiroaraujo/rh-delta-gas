/**
 * Gera o plano de solução para cada sinal de emergência, na ordem de prioridade:
 * 1) troca interna · 2) volante regional · 3) ajuste do horário · 4) contratação.
 * Função pura (sem React).
 */
import type { EscalaSemana, LinhaEscala, ParametrosRh } from '../../../preload/tipos'
import {
  DIAS_SEMANA,
  estaAusente,
  horasTexto,
  limiteDoColaborador,
  minutos,
  regimeDoColaborador,
  type SinalEmergencia
} from './tiposAuditoria'
import {
  fimAbsoluto,
  horarioDaLoja,
  horasDaSemana,
  horasDoDia,
  inicioAbsoluto
} from './auditoriaBase'
import { sugestaoAjuste } from './ajustesHorario'
import type { ContextoSugestao, Sugestao } from './tiposSugestao'

export type { CanalSugestao, ContextoSugestao, Sugestao } from './tiposSugestao'

const MOEDA = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export function sugerirSolucoes(sinal: SinalEmergencia, contexto: ContextoSugestao): Sugestao[] {
  const lista: Sugestao[] = []
  const troca = sugestaoTroca(sinal, contexto)
  if (troca) lista.push(troca)
  const volante = sugestaoVolante(sinal, contexto, Boolean(troca))
  if (volante) lista.push(volante)
  const ajustes = sugestaoAjuste(sinal, contexto)
  lista.push(...ajustes)
  const contratacao = sugestaoContratacao(sinal, contexto)
  if (contratacao) lista.push(contratacao)
  return lista
}

/* 1) Troca interna ------------------------------------------------------- */

function sugestaoTroca(sinal: SinalEmergencia, contexto: ContextoSugestao): Sugestao | null {
  if (sinal.dia === undefined) return null
  const { escala, parametros } = contexto
  const dia = sinal.dia

  const referencia = sinal.colaboradorId
    ? escala.linhas.find((l) => l.colaboradorId === sinal.colaboradorId)
    : null
  const periodosNovos = referencia?.dias[dia].periodos ?? []
  // Sem pessoa de referência (cobertura da loja), assume a carga diária padrão.
  const horasNovas = referencia
    ? horasDoDia(referencia, referencia.dias[dia])
    : parametros.cargaDiariaPadrao

  const candidatos = escala.linhas.filter((linha) => {
    if (linha.colaboradorId === sinal.colaboradorId) return false
    if (linha.volanteGrupo) return false
    if (estaAusente(linha.situacao, linha.ausencia)) return false
    if (linha.dias[dia].status !== 'folga') return false
    if (linha.diasBloqueados?.includes(DIAS_SEMANA[dia])) return false

    // Isolamento de regimes: vigia 12x36 só troca com 12x36; telefonista 6h só com 6h;
    // equipe 8h24 não cobre plantão noturno (e plantão não cobre o dia).
    const regimeCandidato = regimeDoColaborador(linha)
    const regimeReferencia = referencia ? regimeDoColaborador(referencia) : null
    if (regimeReferencia) {
      if (regimeCandidato !== regimeReferencia) return false
    } else if (regimeCandidato === '12x36') {
      return false
    }
    if (regimeCandidato !== '12x36' && linha.dias.some((d) => d.status === 'plantao')) return false

    const limite =
      regimeCandidato === '12x36'
        ? Number.POSITIVE_INFINITY
        : limiteDoColaborador(linha, parametros)
    if (horasDaSemana(linha) + horasNovas > limite + 0.01) return false
    return respeitaInterjornada(linha, dia, periodosNovos, parametros)
  })

  if (!candidatos.length) return null

  const nomes = candidatos.slice(0, 3).map((c) => c.nome)
  const alvo = sinal.colaboradorNome
    ? `no lugar de ${sinal.colaboradorNome}`
    : `em ${DIAS_SEMANA[dia]}`
  return {
    prioridade: 1,
    canal: 'Troca interna',
    descricao: `Escalar ${nomes.join(', ')} ${alvo}.`,
    detalhe: `${candidatos.length} colega(s) de folga ${DIAS_SEMANA[dia]} sem estourar a carga semanal nem as 11h de descanso.`
  }
}

/** Simula a entrada do colega no dia e confere as 11h antes/depois. */
function respeitaInterjornada(
  linha: LinhaEscala,
  dia: number,
  periodos: Array<{ entrada: string; saida: string }>,
  parametros: ParametrosRh
): boolean {
  if (!periodos.length) return true
  const minimo = parametros.interjornadaHoras * 60
  const ultimo = periodos[periodos.length - 1]
  const entrada = minutos(periodos[0].entrada)
  const saida = minutos(ultimo.saida)
  const novoInicio = dia * 1440 + entrada
  const novoFim = dia * 1440 + (saida <= minutos(ultimo.entrada) ? saida + 1440 : saida)

  const anterior = fimAbsoluto(linha, dia - 1)
  if (anterior !== null && novoInicio - anterior < minimo) return false
  const seguinte = inicioAbsoluto(linha, dia + 1)
  if (seguinte !== null && seguinte - novoFim < minimo) return false
  return true
}

/* 2) Volante regional ---------------------------------------------------- */

function sugestaoVolante(
  sinal: SinalEmergencia,
  contexto: ContextoSugestao,
  houveTroca: boolean
): Sugestao | null {
  const { escala } = contexto
  const ativosNaLoja = escala.linhas.filter(
    (l) => !l.volanteGrupo && !estaAusente(l.situacao, l.ausencia)
  ).length

  if (houveTroca && ativosNaLoja > 1) return null

  const grupo = escala.loja.volante ?? null
  if (!grupo) {
    if (ativosNaLoja <= 1) {
      return {
        prioridade: 2,
        canal: 'Volante regional',
        descricao: 'Solicitar apoio de outra loja da mesma regional.',
        detalhe: `Esta loja não tem volante regional cadastrado e conta com ${ativosNaLoja} colaborador(es).`
      }
    }
    return null
  }

  const dia = sinal.dia
  if (dia === undefined) {
    return {
      prioridade: 2,
      canal: 'Volante regional',
      descricao: `Acionar o ${grupo} para cobrir a loja.`,
      detalhe:
        'O volante atende outras lojas da regional; confirme a disponibilidade antes de fechar a escala.'
    }
  }

  const agenda = escala.volantesGrupo ?? []
  const ocupacao = agenda.find((item) => item.dia === dia)
  const diasUsados = new Set(agenda.map((item) => item.dia)).size
  const nomeDia = DIAS_SEMANA[dia] ?? '?'

  if (ocupacao?.lojaId === escala.loja.id) {
    return {
      prioridade: 2,
      canal: 'Volante regional',
      descricao: `O ${grupo} já está alocado nesta loja na ${nomeDia}.`,
      detalhe: 'A alocação do volante já está na agenda real desta semana.'
    }
  }

  if (ocupacao) {
    const diasLivres = DIAS_SEMANA.filter(
      (_, indice) => !agenda.some((item) => item.dia === indice)
    )
    return {
      prioridade: 2,
      canal: 'Volante regional',
      descricao: `Volante ocupado em ${ocupacao.loja} na ${nomeDia}.`,
      detalhe:
        `Não é possível alocar o mesmo volante em duas lojas no mesmo dia. ` +
        `Dias livres na semana: ${diasLivres.join(', ') || 'nenhum'} — considere mover a folga para um dia livre.`
    }
  }

  if (diasUsados >= 5) {
    return {
      prioridade: 2,
      canal: 'Volante regional',
      descricao: `O ${grupo} já atingiu 5 dias nesta semana.`,
      detalhe:
        'Não é possível passar de 5 dias trabalhados por semana. Remova uma alocação antes de incluir esta loja.'
    }
  }

  return {
    prioridade: 2,
    canal: 'Volante regional',
    descricao: `Alocar o ${grupo} nesta loja na ${nomeDia}.`,
    detalhe: `O volante está livre na ${nomeDia} e a semana está com ${diasUsados} de 5 dias usados.`,
    acao: {
      tipo: 'alocar_volante',
      grupo,
      semana: escala.semana,
      dia,
      lojaId: escala.loja.id
    }
  }
}

/* 4) Contratação --------------------------------------------------------- */

function necessidadeSemanal(escala: EscalaSemana): number {
  let total = 0
  for (let dia = 0; dia < 7; dia++) {
    if (!escala.abertos[dia]) continue
    const horario = horarioDaLoja(escala.loja, dia)
    if (!horario) continue
    let horas = (horario.fecha - horario.abre) / 60
    if (escala.loja.fechaAlmoco) horas -= 2
    total += Math.max(0, horas)
  }
  return total
}

function sugestaoContratacao(sinal: SinalEmergencia, contexto: ContextoSugestao): Sugestao | null {
  const { escala, parametros } = contexto
  const equipe = Math.max(
    1,
    escala.loja.ativos ?? escala.linhas.filter((l) => !estaAusente(l.situacao, l.ausencia)).length
  )
  const capacidade = equipe * parametros.jornadaSemanal
  const necessidade = necessidadeSemanal(escala)
  let deficit = necessidade - capacidade

  if (deficit <= 0.5 && sinal.tipo === 'carga' && sinal.colaboradorId) {
    const linha = escala.linhas.find((l) => l.colaboradorId === sinal.colaboradorId)
    deficit = linha ? Math.max(0, horasDaSemana(linha) - parametros.jornadaSemanal) : 0
  }

  if (deficit <= 0.5) return null

  const fte = deficit / parametros.jornadaSemanal
  const fteTexto = fte.toFixed(2).replace('.', ',')

  // Furo de poucas horas/semana: não justifica 1 contratação integral. Propõe
  // folguista intermitente/tempo parcial e o rateio do volante entre as lojas do grupo.
  if (deficit <= parametros.cargaDiariaPadrao * 1.1 || fte < 0.6) {
    const custoProporcional = fte * parametros.custoContratacao
    const lojasGrupo = Math.max(1, escala.loja.volanteLojas ?? 1)
    const custoRateado = custoProporcional / lojasGrupo
    const rateio =
      lojasGrupo > 1
        ? ` Dividido entre as ${lojasGrupo} lojas do ${escala.loja.volante ?? 'grupo'}, fica ≈ ${MOEDA.format(
            custoRateado
          )}/loja/mês.`
        : ''
    return {
      prioridade: 4,
      canal: 'Contratação',
      descricao: `Contratação proporcional (${fteTexto} FTE) — folguista intermitente/tempo parcial.`,
      detalhe:
        `O furo é de ${horasTexto(deficit)}/semana, então não justifica 1 contratação integral. ` +
        `Custo estimado: ${MOEDA.format(custoProporcional)}/mês (${fteTexto} FTE) ou rateio de Volante Regional.` +
        rateio
    }
  }

  const contratacoes = Math.max(1, Math.ceil(deficit / parametros.jornadaSemanal))
  const custo = contratacoes * parametros.custoContratacao

  return {
    prioridade: 4,
    canal: 'Contratação',
    descricao: `Avaliar ${contratacoes} contratação(ões) para a loja.`,
    detalhe: `Funcionamento precisa de ${horasTexto(necessidade)}/semana e a equipe atual cobre ${horasTexto(capacidade)} (déficit de ${horasTexto(deficit)}). Custo estimado: ${MOEDA.format(custo)}/mês por ${contratacoes} pessoa(s).`
  }
}

/**
 * Importação da seção de detalhe de uma loja:
 * colaboradores, horário atual, regra ideal, almoços, férias e recomendações.
 */
import { inserir, normalizarNome, calcularIntervalo } from './persistencia'
import { lerAusencia } from './ausencias'
import type { LojaLida, RegraBruta } from './abasLoja'

export interface ContadoresLoja {
  colaboradores: number
  horariosAtuais: number
  regras: number
  almocos: number
  ferias: number
  ausencias: number
  recomendacoes: number
  avisos: string[]
}

const zero = (): ContadoresLoja => ({
  colaboradores: 0,
  horariosAtuais: 0,
  regras: 0,
  almocos: 0,
  ferias: 0,
  ausencias: 0,
  recomendacoes: 0,
  avisos: []
})

/**
 * Grava os dados de uma aba de loja e devolve o mapa nome→id dos colaboradores.
 */
export function importarDetalheDaLoja(
  aba: string,
  lojaId: number,
  dados: LojaLida,
  mapaColaboradores: Map<string, number>
): ContadoresLoja {
  const c = zero()

  dados.colaboradores.forEach((colab) => {
    const colaboradorId = inserir('colaboradores', {
      loja_id: lojaId,
      num_planilha: colab.num,
      nome: colab.nome,
      cargo: colab.cargo,
      categoria: colab.categoria,
      situacao: colab.situacao,
      admissao: colab.admissao,
      sexo: colab.sexo,
      horas_mes: colab.horasMes,
      salario_base: colab.salario,
      periculosidade: colab.periculosidade,
      origem_aba: aba
    })
    c.colaboradores++
    mapaColaboradores.set(`${normalizarNome(aba)}|${normalizarNome(colab.nome)}`, colaboradorId)

    inserir('horarios_atuais', {
      colaborador_id: colaboradorId,
      seg_ent1: colab.atualSeg.ent1,
      seg_sai1: colab.atualSeg.sai1,
      seg_ent2: colab.atualSeg.ent2,
      seg_sai2: colab.atualSeg.sai2,
      sab_ent1: colab.atualSab.ent1,
      sab_sai1: colab.atualSab.sai1,
      sab_ent2: colab.atualSab.ent2,
      sab_sai2: colab.atualSab.sai2,
      dom_ent: colab.atualDom.ent,
      dom_sai: colab.atualDom.sai,
      horas_semana: colab.horasSemana,
      excesso_44h: colab.excesso44,
      excesso_42h: colab.excesso42,
      custo_he_mes: colab.custoHeMes,
      alertas: colab.alertas
    })
    c.horariosAtuais++

    const ausencia = lerAusencia(colab.situacao)
    if (ausencia) {
      inserir('ausencias', {
        colaborador_id: colaboradorId,
        tipo: ausencia.tipo,
        descricao: ausencia.descricao,
        inicio: ausencia.inicio,
        fim: ausencia.fim,
        origem: 'situação da folha'
      })
      c.ausencias++
    }
  })

  dados.regras.forEach((regra) => {
    const chave = `${normalizarNome(aba)}|${normalizarNome(regra.nome)}`
    const colaboradorId = mapaColaboradores.get(chave)
    if (!colaboradorId) {
      c.avisos.push(`Regra de horário sem colaborador correspondente: ${regra.nome} (${aba}).`)
      return
    }
    inserir('regras_horario', {
      colaborador_id: colaboradorId,
      regime: regra.regime,
      codigo_blocos: regra.blocos,
      seg_ent1: regra.seg.ent1,
      seg_sai1: regra.seg.sai1,
      seg_ent2: regra.seg.ent2,
      seg_sai2: regra.seg.sai2,
      sab_ent1: regra.sab.ent1,
      sab_sai1: regra.sab.sai1,
      sab_ent2: regra.sab.ent2,
      sab_sai2: regra.sab.sai2,
      dom_ent: regra.dom.ent,
      dom_sai: regra.dom.sai,
      horas_dia: regra.horasDia,
      semana_sem_sabado: regra.semanaSemSabado,
      semana_com_sabado: regra.semanaComSabado,
      excesso_42h: regra.excesso42,
      folgas: regra.folgas,
      observacao: regra.observacao
    })
    c.regras++
    c.almocos += gravarAlmocos(lojaId, colaboradorId, regra)
  })

  dados.ferias.forEach((f) => {
    const chave = `${normalizarNome(aba)}|${normalizarNome(f.nome)}`
    const colaboradorId = mapaColaboradores.get(chave)
    if (!colaboradorId) return
    inserir('ferias', {
      colaborador_id: colaboradorId,
      admissao: f.admissao,
      fim_periodo_aquisitivo: f.fimPeriodo,
      prazo_limite: f.prazoLimite,
      inicio_sugerido: f.inicioSugerido,
      fim_30dias: f.fim30dias,
      cobertura: f.cobertura,
      observacao: f.observacao,
      urgencia: f.observacao && /urgente/i.test(f.observacao) ? 'URGENTE' : null
    })
    c.ferias++
  })

  dados.recomendacoes.forEach((rec) => {
    inserir('recomendacoes', { loja_id: lojaId, topico: rec.topico, texto: rec.texto })
    c.recomendacoes++
  })

  return c
}

function gravarAlmocos(lojaId: number, colaboradorId: number, regra: RegraBruta): number {
  let total = 0
  const dias: { tipo: string; inicio: string | null; fim: string | null }[] = [
    { tipo: 'util', inicio: regra.seg.sai1, fim: regra.seg.ent2 },
    { tipo: 'sabado', inicio: regra.sab.sai1, fim: regra.sab.ent2 }
  ]
  dias.forEach((dia) => {
    const intervalo = calcularIntervalo(dia.inicio, dia.fim)
    if (!intervalo) return
    inserir('almocos', {
      loja_id: lojaId,
      colaborador_id: colaboradorId,
      dia_tipo: dia.tipo,
      inicio: intervalo.inicio,
      fim: intervalo.fim,
      duracao_min: intervalo.minutos,
      tipo: classificarIntervalo(intervalo.minutos),
      observacao: null
    })
    total++
  })
  return total
}

function classificarIntervalo(minutos: number): string {
  if (minutos >= 60) return 'escalonado'
  if (minutos >= 15) return 'curto'
  return 'sem_intervalo'
}

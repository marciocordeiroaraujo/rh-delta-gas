/**
 * Importação completa da planilha (dados_rh.xlsx) para o SQLite.
 */
import type { ResultadoImportacao } from '../../preload/tipos'
import { executar, gravarMeta, salvar } from '../database'
import { VERSAO_SCHEMA } from '../schema'
import { lerAbaLoja } from './abasLoja'
import { diasDeFolga } from './ausencias'
import { importarDetalheDaLoja } from './detalheLoja'
import {
  lerBlocos,
  lerCombinacoes,
  lerFolgas,
  lerFuncionamento,
  lerPremissas
} from './estruturais'
import { inserir, limparDados, normalizarNome } from './persistencia'
import { lerResumo } from './resumo'
import { abrirWorkbook, gradeDaAba, texto } from './xlsxHelpers'

export type { ResultadoImportacao }

const ABAS_ESTRUTURAIS = [
  'Resumo',
  'Premissas',
  'Quadro de Horários',
  'Funcionamento das Lojas',
  'Quadro de Folgas'
]

export function importarPlanilha(caminho: string): ResultadoImportacao {
  const wb = abrirWorkbook(caminho)
  const avisos: string[] = []
  limparDados()
  executar('BEGIN')
  try {
    const resultado = importarDoWorkbook(wb, caminho, avisos)
    executar('COMMIT')
    salvar()
    return resultado
  } catch (erro) {
    executar('ROLLBACK')
    throw erro
  }
}

function importarDoWorkbook(
  wb: ReturnType<typeof abrirWorkbook>,
  caminho: string,
  avisos: string[]
): ResultadoImportacao {
  // 1) Lojas
  const lojas = lerFuncionamento(gradeDaAba(wb, 'Funcionamento das Lojas'))
  const mapaLojas = new Map<string, number>()
  lojas.forEach((l) => {
    const id = inserir('lojas', {
      nome: l.nome,
      regional: l.regional,
      seg_abre_atual: l.segAbreAtual,
      seg_fecha_atual: l.segFechaAtual,
      seg_abre_prop: l.segAbreProp,
      seg_fecha_prop: l.segFechaProp,
      sab_abre_atual: l.sabAbreAtual,
      sab_fecha_atual: l.sabFechaAtual,
      sab_abre_prop: l.sabAbreProp,
      sab_fecha_prop: l.sabFechaProp,
      dom_abre: l.domAbre,
      dom_fecha: l.domFecha,
      almoco_loja: l.almocoLoja,
      sab_tarde_proposto: l.sabTardeProposto,
      alternativa_sem_sabado: l.alternativaSemSabado
    })
    mapaLojas.set(normalizarNome(l.nome), id)
  })

  // 2) Estruturais
  const blocos = lerBlocos(gradeDaAba(wb, 'Quadro de Horários'))
  blocos.forEach((b) =>
    inserir('blocos_horario', {
      codigo: b.codigo,
      descricao: b.descricao,
      ent1: b.ent1,
      sai1: b.sai1,
      ent2: b.ent2,
      sai2: b.sai2,
      horas_dia: b.horasDia,
      semana_5dias: b.semana5dias,
      qtd_pessoas: b.qtdPessoas,
      onde_aplica: b.ondeAplica
    })
  )

  const combinacoes = lerCombinacoes(gradeDaAba(wb, 'Quadro de Horários'))
  combinacoes.forEach((c) =>
    inserir('combinacoes_horario', {
      combinacao: c.combinacao,
      regime: c.regime,
      semana_sem_sabado: c.semanaSemSabado,
      semana_com_sabado: c.semanaComSabado,
      semana_com_domingo: c.semanaComDomingo,
      trabalha_sabado_tarde: c.trabalhaSabadoTarde,
      qtd_pessoas: c.qtdPessoas,
      lojas: c.lojas
    })
  )

  const premissas = lerPremissas(gradeDaAba(wb, 'Premissas'))
  premissas.forEach((p, indice) =>
    inserir('premissas', {
      ordem: indice + 1,
      parametro: p.parametro,
      valor_texto: p.valorTexto,
      valor_num: p.valorNum,
      fonte: p.fonte
    })
  )

  const resumo = lerResumo(gradeDaAba(wb, 'Resumo'))
  resumo.forEach((r) =>
    inserir('resumo_lojas', {
      loja: r.loja,
      regional: r.regional,
      ativos: r.ativos,
      equipe_balcao: r.equipeBalcao,
      em_rodizio: r.emRodizio,
      fecha_almoco: r.fechaAlmoco,
      abre_domingo: r.abreDomingo,
      pessoas_acima_42h: r.pessoasAcima42h,
      excesso_horas: r.excessoHoras,
      custo_he_mes: r.custoHeMes,
      contratacoes_cobertura: r.contratacoesCobertura,
      minimo_recomendado: r.minimoRecomendado,
      custo_minimo: r.custoMinimo,
      volante: r.volante,
      afastados: r.afastados,
      ferias_urgentes: r.feriasUrgentes
    })
  )

  // 3) Abas de loja
  const mapaColaboradores = new Map<string, number>()
  const totais = {
    colaboradores: 0,
    horariosAtuais: 0,
    regras: 0,
    almocos: 0,
    ferias: 0,
    ausencias: 0,
    recomendacoes: 0
  }

  wb.SheetNames.filter((n) => !ABAS_ESTRUTURAIS.includes(n)).forEach((aba) => {
    const lojaId = mapaLojas.get(normalizarNome(aba))
    if (!lojaId) {
      avisos.push(`Aba "${aba}" sem correspondência em "Funcionamento das Lojas".`)
      return
    }
    const dados = lerAbaLoja(gradeDaAba(wb, aba))
    const r = importarDetalheDaLoja(aba, lojaId, dados, mapaColaboradores)
    totais.colaboradores += r.colaboradores
    totais.horariosAtuais += r.horariosAtuais
    totais.regras += r.regras
    totais.almocos += r.almocos
    totais.ferias += r.ferias
    totais.ausencias += r.ausencias
    totais.recomendacoes += r.recomendacoes
    avisos.push(...r.avisos)
  })

  // 4) Grade consolidada de folgas (ciclo de 6 semanas)
  let totalFolgas = 0
  lerFolgas(gradeDaAba(wb, 'Quadro de Folgas')).forEach((f) => {
    const colaboradorId = mapaColaboradores.get(
      `${normalizarNome(f.loja)}|${normalizarNome(f.nome)}`
    )
    if (!colaboradorId) {
      avisos.push(`Folga sem colaborador correspondente: ${f.nome} (${f.loja}).`)
      return
    }
    f.semanas.forEach((textoFolga, indice) => {
      if (!texto(textoFolga)) return
      const dias = diasDeFolga(textoFolga)
      inserir('folgas_ciclo', {
        colaborador_id: colaboradorId,
        semana: indice + 1,
        folga_1: dias.primeiro,
        folga_2: dias.segundo,
        texto_original: textoFolga,
        regra: f.regra
      })
      totalFolgas++
    })
  })

  // 5) Fechamento
  const importadoEm = new Date().toISOString()
  gravarMeta('arquivo_origem', caminho)
  gravarMeta('importado_em', importadoEm)
  inserir('importacoes', {
    arquivo: caminho,
    importado_em: importadoEm,
    versao_schema: VERSAO_SCHEMA,
    total_lojas: lojas.length,
    total_colaboradores: totais.colaboradores,
    total_regras: totais.regras,
    total_ferias: totais.ferias,
    total_ausencias: totais.ausencias,
    mensagem: avisos.length ? `${avisos.length} aviso(s) na importação` : 'Importação sem avisos'
  })

  return {
    arquivo: caminho,
    importadoEm,
    lojas: lojas.length,
    colaboradores: totais.colaboradores,
    horariosAtuais: totais.horariosAtuais,
    regras: totais.regras,
    blocos: blocos.length,
    combinacoes: combinacoes.length,
    almocos: totais.almocos,
    folgas: totalFolgas,
    ferias: totais.ferias,
    ausencias: totais.ausencias,
    premissas: premissas.length,
    recomendacoes: totais.recomendacoes,
    avisos
  }
}

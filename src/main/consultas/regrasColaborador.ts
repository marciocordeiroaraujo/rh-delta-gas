/** Regras atuais de um colaborador (para o modal de edi��o). */
import { consultar } from '../database'
import type { RegrasColaborador } from '../../preload/tipos'
import { normalizarGrupoPlantao } from './grupoPlantao'

export function obterRegrasColaborador(id: number): RegrasColaborador {
  const linhas = consultar<{
    colaboradorId: number
    nome: string
    loja: string
    regional: string | null
    sexo: string | null
    situacao: string | null
    codigoBlocos: string | null
    segEnt1: string | null
    segSai1: string | null
    segEnt2: string | null
    segSai2: string | null
    limiteSemanal: number | null
    diasBloqueados: string | null
    observacao: string | null
    grupoPlantao: string | null
  }>(
    `SELECT c.id AS colaboradorId, c.nome, l.nome AS loja, l.regional, c.sexo, c.situacao,
            r.codigo_blocos AS codigoBlocos,
            r.seg_ent1 AS segEnt1, r.seg_sai1 AS segSai1,
            r.seg_ent2 AS segEnt2, r.seg_sai2 AS segSai2,
            c.limite_semanal AS limiteSemanal,
            c.dias_bloqueados AS diasBloqueados,
            c.observacao_regras AS observacao,
            c.grupo_plantao AS grupoPlantao
       FROM colaboradores c
       JOIN lojas l ON l.id = c.loja_id
       LEFT JOIN regras_horario r ON r.colaborador_id = c.id
      WHERE c.id = ?`,
    [id]
  )

  const linha = linhas[0]
  if (!linha) throw new Error('Colaborador não encontrado.')

  return {
    colaboradorId: linha.colaboradorId,
    nome: linha.nome,
    loja: linha.loja,
    regional: linha.regional ?? '—',
    sexo: linha.sexo,
    situacao: linha.situacao,
    codigoBlocos: linha.codigoBlocos,
    segEnt1: linha.segEnt1,
    segSai1: linha.segSai1,
    segEnt2: linha.segEnt2,
    segSai2: linha.segSai2,
    limiteSemanal: linha.limiteSemanal,
    diasBloqueados: (linha.diasBloqueados ?? '')
      .split(',')
      .map((dia) => dia.trim())
      .filter(Boolean),
    observacao: linha.observacao,
    grupoPlantao: normalizarGrupoPlantao(linha.grupoPlantao)
  }
}

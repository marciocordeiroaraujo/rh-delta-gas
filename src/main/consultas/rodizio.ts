/** Fase 8B — grava o ciclo de 6 semanas gerado pelo rodízio automático. */
import { consultar, executar, salvar } from '../database'
import type { ResultadoCicloLoja, SalvarCicloLoja } from '../../preload/tipos'

const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
const SEMANAS = 6

export function salvarCicloLoja(dados: SalvarCicloLoja): ResultadoCicloLoja {
  const lojaId = Math.round(Number(dados.lojaId))
  if (!Number.isFinite(lojaId) || lojaId <= 0) throw new Error('Loja inválida.')
  if (!dados.colaboradores?.length) throw new Error('Nenhum colaborador para salvar.')

  const atualizados = new Set<number>()
  let semanasGravadas = 0

  executar('BEGIN')
  try {
    dados.colaboradores.forEach((item) => {
      const colaboradorId = Math.round(Number(item.colaboradorId))
      const vinculo = consultar<{ id: number }>(
        'SELECT id FROM colaboradores WHERE id = ? AND loja_id = ?',
        [colaboradorId, lojaId]
      )[0]
      if (!vinculo) throw new Error('Colaborador não pertence a esta loja.')
      if (!Array.isArray(item.semanas) || item.semanas.length !== SEMANAS) {
        throw new Error('O ciclo precisa ter as 6 semanas.')
      }

      item.semanas.forEach((folgas, indice) => {
        if (folgas === null || folgas === undefined) return
        const dias = folgas.map((dia) => String(dia).trim()).filter(Boolean)
        dias.forEach((dia) => {
          if (!DIAS.includes(dia)) throw new Error(`Dia inválido no ciclo: ${dia}`)
        })
        if (dias.length > 2) throw new Error('Cada semana tem no máximo 2 folgas.')

        const semana = indice + 1
        const texto = dias.join(' + ') || null
        const existe = consultar<{ total: number }>(
          'SELECT COUNT(*) AS total FROM folgas_ciclo WHERE colaborador_id = ? AND semana = ?',
          [colaboradorId, semana]
        )[0]

        if (Number(existe?.total ?? 0) > 0) {
          executar(
            `UPDATE folgas_ciclo
                SET folga_1 = ?, folga_2 = ?, texto_original = ?,
                    regra = 'rodízio automático (app)'
              WHERE colaborador_id = ? AND semana = ?`,
            [dias[0] ?? null, dias[1] ?? null, texto, colaboradorId, semana]
          )
        } else {
          executar(
            `INSERT INTO folgas_ciclo
               (colaborador_id, semana, folga_1, folga_2, texto_original, regra)
             VALUES (?, ?, ?, ?, ?, 'rodízio automático (app)')`,
            [colaboradorId, semana, dias[0] ?? null, dias[1] ?? null, texto]
          )
        }

        semanasGravadas += 1
      })

      atualizados.add(colaboradorId)
    })

    executar('COMMIT')
  } catch (erro) {
    executar('ROLLBACK')
    throw erro
  }

  salvar()
  return { colaboradoresAtualizados: atualizados.size, semanasGravadas }
}

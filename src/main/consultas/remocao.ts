/** Fase 8A — desliga ou exclui um colaborador, limpando ajustes e folgas futuras. */
import { consultar, executar, salvar } from '../database'
import type { RemoverColaborador, ResultadoRemocao } from '../../preload/tipos'

/**
 * Filhas primeiro: o sql.js não aplica as chaves estrangeiras por padrão,
 * então a exclusão definitiva precisa apagar as tabelas dependentes.
 */
const TABELAS_DO_COLABORADOR = [
  'escala_ajustes',
  'ausencias',
  'folgas_ciclo',
  'regras_horario',
  'horarios_atuais',
  'almocos',
  'ferias'
]

export function removerColaborador(dados: RemoverColaborador): ResultadoRemocao {
  const id = Math.round(Number(dados.id))
  const alvo = consultar<{ id: number; nome: string }>(
    'SELECT id, nome FROM colaboradores WHERE id = ?',
    [id]
  )[0]
  if (!alvo) throw new Error('Colaborador não encontrado.')

  const modo = dados.modo === 'excluir' ? 'excluir' : 'desligar'

  executar('BEGIN')
  try {
    if (modo === 'excluir') {
      TABELAS_DO_COLABORADOR.forEach((tabela) =>
        executar(`DELETE FROM ${tabela} WHERE colaborador_id = ?`, [id])
      )
      executar('DELETE FROM colaboradores WHERE id = ?', [id])
    } else {
      executar(
        `UPDATE colaboradores
            SET situacao = 'Desligado', dias_bloqueados = NULL
          WHERE id = ?`,
        [id]
      )
      executar('DELETE FROM ausencias WHERE colaborador_id = ?', [id])
      executar(
        `INSERT INTO ausencias (colaborador_id, tipo, descricao, origem)
         VALUES (?, 'Desligado', 'Desligado na tela de colaboradores', 'ajuste manual (app)')`,
        [id]
      )
      executar('DELETE FROM escala_ajustes WHERE colaborador_id = ?', [id])
      executar('DELETE FROM folgas_ciclo WHERE colaborador_id = ?', [id])
    }

    executar('COMMIT')
  } catch (erro) {
    executar('ROLLBACK')
    throw erro
  }

  salvar()
  return { colaboradorId: id, nome: alvo.nome, modo }
}

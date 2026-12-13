/** Consulta dos blocos de horário padrão (aba Quadro de Horários). */
import { consultar } from '../database'
import type { BlocoPadrao } from '../../preload/tipos'

const ORDEM = [
  'P00',
  'P01',
  'P02',
  'P03',
  'P04',
  'P05',
  'P06',
  'P07',
  'J6M',
  'J6T',
  'N1',
  'E4M',
  'E4T',
  'E6M',
  'E6T',
  'SAB1',
  'SAB2',
  'SAB3',
  'SAB4',
  'DOM1',
  'DOM2'
]

export function listarBlocos(): BlocoPadrao[] {
  const linhas = consultar<BlocoPadrao & { codigo: string }>(
    `SELECT codigo, descricao, ent1, sai1, ent2, sai2, horas_dia AS horasDia,
            qtd_pessoas AS qtdPessoas, onde_aplica AS ondeAplica
       FROM blocos_horario`
  )
  return linhas.sort((a, b) => {
    const ia = ORDEM.indexOf(a.codigo)
    const ib = ORDEM.indexOf(b.codigo)
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib)
  })
}

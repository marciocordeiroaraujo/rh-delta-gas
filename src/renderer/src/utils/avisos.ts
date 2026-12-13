/** Gera o texto pronto (pt-BR) para avisar cada colaborador afetado. */
import type { EscalaSemana } from '../../../preload/tipos'
import type { AlteracaoProposta } from './rebalanceador'

export interface AvisoWhatsapp {
  colaboradorId: number
  nome: string
  texto: string
}

function primeiroNome(nome: string): string {
  return nome.trim().split(/\s+/)[0] ?? nome
}

function textoDoAviso(escala: EscalaSemana, alteracao: AlteracaoProposta): string {
  const nome = primeiroNome(alteracao.nome)
  const introducao =
    alteracao.tipo === 'ausencia'
      ? 'registramos uma atualização na sua escala'
      : 'a sua escala teve um ajuste'

  return (
    `Oi, ${nome}! Aqui é do RH da Delta Gás. 👋\n\n` +
    `Sobre a semana ${escala.semana} na loja ${escala.loja.nome}, ${introducao}:\n` +
    `• Antes: ${alteracao.antes}\n` +
    `• Agora: ${alteracao.depois}\n\n` +
    `Motivo: ${alteracao.motivo}.\n` +
    'Qualquer dúvida é só chamar por aqui. Obrigado(a)!'
  )
}

export function gerarAvisosWhatsapp(
  escala: EscalaSemana,
  alteracoes: AlteracaoProposta[]
): AvisoWhatsapp[] {
  const vistos = new Set<number>()

  return alteracoes
    .filter((alteracao) => {
      if (vistos.has(alteracao.colaboradorId)) return false
      vistos.add(alteracao.colaboradorId)
      return true
    })
    .map((alteracao) => ({
      colaboradorId: alteracao.colaboradorId,
      nome: alteracao.nome,
      texto: textoDoAviso(escala, alteracao)
    }))
}

export function juntarAvisos(avisos: AvisoWhatsapp[]): string {
  return avisos.map((aviso) => aviso.texto).join('\n\n———\n\n')
}

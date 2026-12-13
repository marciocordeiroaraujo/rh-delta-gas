/** Modais de loja: editar regras e cadastrar novo colaborador. */
import type { EscalaSemana } from '../../../../preload/tipos'
import ModalNovoColaborador from '../colaboradores/ModalNovoColaborador'
import ModalEditarLoja from '../lojas/ModalEditarLoja'

interface Props {
  escala: EscalaSemana | null
  lojaId: number | null
  editandoLoja: boolean
  criando: boolean
  onFecharLoja: () => void
  onSalvoLoja: () => void
  onFecharCriacao: () => void
  onCriado: (mensagem: string) => void
}

export default function ModaisLoja({
  escala,
  lojaId,
  editandoLoja,
  criando,
  onFecharLoja,
  onSalvoLoja,
  onFecharCriacao,
  onCriado
}: Props): React.JSX.Element {
  return (
    <>
      {editandoLoja && escala ? (
        <ModalEditarLoja loja={escala.loja} onFechar={onFecharLoja} onSalvo={onSalvoLoja} />
      ) : null}

      {criando ? (
        <ModalNovoColaborador lojaInicial={lojaId} onFechar={onFecharCriacao} onCriado={onCriado} />
      ) : null}
    </>
  )
}

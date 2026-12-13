/** Modais de alteração da escala (célula clicada) e avisos de WhatsApp. */
import type { EscalaSemana, ParametrosRh } from '../../../../preload/tipos'
import type { ResultadoAuditoria } from '../../utils/tiposAuditoria'
import type { AvisoWhatsapp } from '../../utils/avisos'
import CartaoAvisos from '../escala/CartaoAvisos'
import ModalAlteracao from '../escala/ModalAlteracao'

export interface SelecaoEscala {
  colaboradorId: number
  dia: number
}

interface Props {
  escala: EscalaSemana | null
  parametros: ParametrosRh | null
  auditoria: ResultadoAuditoria | null
  selecao: SelecaoEscala | null
  avisos: AvisoWhatsapp[] | null
  onFecharSelecao: () => void
  onFecharAvisos: () => void
  onSalvo: (avisos: AvisoWhatsapp[]) => void
}

export default function ModaisEscala({
  escala,
  parametros,
  auditoria,
  selecao,
  avisos,
  onFecharSelecao,
  onFecharAvisos,
  onSalvo
}: Props): React.JSX.Element {
  const linha = escala?.linhas.find((item) => item.colaboradorId === selecao?.colaboradorId)

  return (
    <>
      {selecao && escala && linha && parametros && auditoria ? (
        <ModalAlteracao
          escala={escala}
          parametros={parametros}
          auditoria={auditoria}
          linha={linha}
          dia={selecao.dia}
          onFechar={onFecharSelecao}
          onSalvo={onSalvo}
        />
      ) : null}

      {avisos ? <CartaoAvisos avisos={avisos} onFechar={onFecharAvisos} /> : null}
    </>
  )
}

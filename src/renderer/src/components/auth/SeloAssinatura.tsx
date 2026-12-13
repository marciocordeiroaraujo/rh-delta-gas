/** Fase 9B — selo de licença no cabeçalho (modo teste/mensal, dias e vencimento). */
import { CalendarClock } from 'lucide-react'
import type { AssinaturaResumo } from '../../../../preload/tipos'
import { corDoPrazo, dicaDoPrazo, formatarVencimento, textoDoPrazo } from './licencaTexto'

interface Props {
  assinatura: AssinaturaResumo | null
}

export default function SeloAssinatura({ assinatura }: Props): React.JSX.Element {
  return (
    <span
      title={dicaDoPrazo(assinatura)}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold ${corDoPrazo(assinatura)}`}
    >
      <CalendarClock size={12} />
      {textoDoPrazo(assinatura)}
      {assinatura?.venceEm && assinatura.status !== 'vencida' ? (
        <span className="font-normal opacity-80">({formatarVencimento(assinatura.venceEm)})</span>
      ) : null}
    </span>
  )
}

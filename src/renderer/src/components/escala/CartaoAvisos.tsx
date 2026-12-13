import { useState } from 'react'
import { Check, CheckCircle2, Copy, MessageCircle, X } from 'lucide-react'
import { juntarAvisos, type AvisoWhatsapp } from '../../utils/avisos'

interface Props {
  avisos: AvisoWhatsapp[]
  onFechar: () => void
}

export default function CartaoAvisos({ avisos, onFechar }: Props): React.JSX.Element {
  const [copiados, setCopiados] = useState<Record<string, boolean>>({})
  const [erro, setErro] = useState<string | null>(null)

  const copiar = async (chave: string, texto: string): Promise<void> => {
    try {
      await navigator.clipboard.writeText(texto)
      setCopiados((atual) => ({ ...atual, [chave]: true }))
      setErro(null)
    } catch {
      setErro('Não foi possível copiar automaticamente. Selecione o texto e copie manualmente.')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Avisos para os colaboradores"
        className="my-6 w-full max-w-2xl rounded-xl bg-white shadow-xl"
      >
        <header className="flex items-start gap-2 border-b border-emerald-200 bg-emerald-50 px-4 py-3">
          <CheckCircle2 size={18} className="mt-0.5 text-emerald-600" />
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-bold text-emerald-900">Alteração salva com sucesso</h2>
            <p className="text-xs text-emerald-700">
              A escala já foi atualizada no banco. Aviso pronto para enviar a cada pessoa afetada.
            </p>
          </div>
          <button
            type="button"
            onClick={onFechar}
            className="rounded-md p-1 text-emerald-700 transition hover:bg-emerald-100"
            aria-label="Fechar"
          >
            <X size={16} />
          </button>
        </header>

        <div className="space-y-3 p-4">
          {erro ? (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              {erro}
            </p>
          ) : null}

          {avisos.map((aviso) => {
            const copiado = copiados[aviso.colaboradorId]
            return (
              <article
                key={aviso.colaboradorId}
                className="rounded-lg border border-slate-200 bg-slate-50 p-3"
              >
                <div className="flex items-center gap-2">
                  <MessageCircle size={14} className="text-emerald-600" />
                  <p className="text-sm font-semibold text-slate-800">{aviso.nome}</p>
                  <button
                    type="button"
                    onClick={() => void copiar(String(aviso.colaboradorId), aviso.texto)}
                    className={`ml-auto inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold transition ${
                      copiado
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-white text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {copiado ? <Check size={11} /> : <Copy size={11} />}
                    {copiado ? 'Copiado!' : 'Copiar'}
                  </button>
                </div>
                <pre className="mt-2 whitespace-pre-wrap rounded-md bg-white p-2 text-[11px] leading-relaxed text-slate-700">
                  {aviso.texto}
                </pre>
              </article>
            )
          })}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void copiar('todos', juntarAvisos(avisos))}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-700"
            >
              {copiados.todos ? <Check size={13} /> : <Copy size={13} />}
              {copiados.todos ? 'Avisos copiados!' : 'Copiar aviso para WhatsApp'}
            </button>
            <button
              type="button"
              onClick={onFechar}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

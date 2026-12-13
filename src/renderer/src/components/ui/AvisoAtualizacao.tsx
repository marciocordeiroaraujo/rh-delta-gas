/** Fase 10 — botão de atualização: aparece só quando existe versão nova. */
import { useEffect, useState } from 'react'
import { CheckCircle2, Download, Loader2, RefreshCw, X } from 'lucide-react'
import type { EstadoAtualizacao } from '../../../../preload/tipos'

export default function AvisoAtualizacao(): React.JSX.Element | null {
  const [estado, setEstado] = useState<EstadoAtualizacao | null>(null)
  const [fechado, setFechado] = useState(false)
  const [ocupado, setOcupado] = useState(false)

  // O estado vive no processo principal; aqui só consultamos de tempos em tempos.
  useEffect(() => {
    let ativo = true
    const consultar = (): void => {
      window.api
        .atualizacaoEstado()
        .then((atual) => {
          if (ativo) setEstado(atual)
        })
        .catch(() => undefined)
    }
    consultar()
    const temporizador = setInterval(consultar, 3000)
    return () => {
      ativo = false
      clearInterval(temporizador)
    }
  }, [])

  if (!estado || estado.fase === 'ocioso' || estado.fase === 'verificando' || fechado) {
    return null
  }

  const agir = async (acao: () => Promise<EstadoAtualizacao>): Promise<void> => {
    setOcupado(true)
    try {
      setEstado(await acao())
    } finally {
      setOcupado(false)
    }
  }

  const versao = estado.versaoNova ?? ''
  const erro = estado.fase === 'erro'
  const titulo = erro
    ? 'Não foi possível atualizar'
    : estado.fase === 'baixado'
      ? 'Atualização pronta!'
      : `Nova versão ${versao} disponível`

  const explicacao = erro
    ? (estado.erro ?? 'Tente novamente em instantes.')
    : estado.fase === 'baixando'
      ? `Baixando… ${estado.progresso}%`
      : estado.fase === 'baixado'
        ? estado.manual
          ? 'O arquivo novo foi salvo na sua pasta Downloads (a pasta foi aberta). Feche o programa, coloque o arquivo novo no lugar do antigo e abra de novo — seus dados continuam iguais.'
          : 'Clique em “Fechar e instalar”: o programa fecha, aplica a atualização e abre sozinho de novo. Nada do que você já cadastrou é apagado (e uma cópia de segurança é feita antes).'
        : `Você está na ${estado.versaoAtual}. A atualização é rápida e não apaga nada do que já foi cadastrado.`

  return (
    <div className="fixed bottom-4 right-4 z-40 w-[380px] max-w-[92vw] rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
      <div className="flex items-start gap-2">
        <span
          className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
            erro ? 'bg-rose-50 text-rose-600' : 'bg-blue-50 text-blue-600'
          }`}
        >
          {estado.fase === 'baixando' ? (
            <Loader2 size={15} className="animate-spin" />
          ) : erro ? (
            <RefreshCw size={15} />
          ) : estado.fase === 'baixado' ? (
            <CheckCircle2 size={15} />
          ) : (
            <Download size={15} />
          )}
        </span>

        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-slate-800">{titulo}</p>
          <p className="mt-0.5 text-[11px] leading-snug text-slate-500">{explicacao}</p>

          {estado.notas && estado.fase === 'disponivel' ? (
            <p className="mt-1 line-clamp-3 text-[11px] text-slate-500">{estado.notas}</p>
          ) : null}

          {estado.fase === 'baixando' ? (
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-blue-600 transition-all"
                style={{ width: `${estado.progresso}%` }}
              />
            </div>
          ) : null}

          <div className="mt-2 flex flex-wrap gap-2">
            {erro ? (
              <button
                type="button"
                onClick={() => void agir(() => window.api.atualizacaoBaixar())}
                disabled={ocupado}
                className="rounded-lg bg-blue-600 px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-blue-700 disabled:opacity-60"
              >
                Tentar de novo
              </button>
            ) : null}

            {estado.fase === 'disponivel' ? (
              <button
                type="button"
                onClick={() => void agir(() => window.api.atualizacaoBaixar())}
                disabled={ocupado}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-blue-700 disabled:opacity-60"
              >
                <Download size={12} />
                Atualizar agora
              </button>
            ) : null}

            {estado.fase === 'baixado' && !estado.manual ? (
              <button
                type="button"
                onClick={() => void agir(() => window.api.atualizacaoInstalar())}
                disabled={ocupado}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-emerald-700 disabled:opacity-60"
              >
                <CheckCircle2 size={12} />
                Fechar e instalar
              </button>
            ) : null}

            {estado.fase === 'disponivel' || erro ? (
              <button
                type="button"
                onClick={() => setFechado(true)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50"
              >
                Depois
              </button>
            ) : null}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setFechado(true)}
          className="rounded-md p-0.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          aria-label="Fechar aviso de atualização"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  )
}

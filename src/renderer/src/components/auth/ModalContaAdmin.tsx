/** Fase 9D — ações do administrador sobre uma conta (dias, senha e status). */
import { useState } from 'react'
import { Ban, CalendarPlus, CheckCircle2, KeyRound, Loader2, X } from 'lucide-react'
import type { ModoAssinatura, StatusAssinatura, UsuarioAdmin } from '../../../../preload/tipos'
import { formatarVencimento } from './licencaTexto'

interface Props {
  conta: UsuarioAdmin
  onFechar: () => void
  onAtualizado: (mensagem: string) => void
}

const campo =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-400'
const rotulo = 'mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500'

export default function ModalContaAdmin({
  conta,
  onFechar,
  onAtualizado
}: Props): React.JSX.Element {
  const [dias, setDias] = useState('30')
  const [modo, setModo] = useState<ModoAssinatura>('teste')
  const [observacao, setObservacao] = useState('')
  const [novaSenha, setNovaSenha] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const email = conta.email ?? ''

  const executar = async (
    acao: () => Promise<{ ok: boolean; erro?: string | null }>,
    mensagem: string
  ): Promise<void> => {
    setOcupado(true)
    setErro(null)
    try {
      const resultado = await acao()
      if (!resultado.ok) {
        setErro(resultado.erro ?? 'Não foi possível concluir a ação.')
        return
      }
      onAtualizado(mensagem)
    } finally {
      setOcupado(false)
    }
  }

  const liberar = (): void => {
    void executar(
      () =>
        window.api.adminConcederDias({
          email,
          dias: Number(dias.replace(',', '.')),
          modo,
          observacao: observacao.trim() || null
        }),
      `Acesso de ${email} liberado por ${dias} dia(s) no modo ${modo}.`
    )
  }

  const resetar = (): void => {
    void executar(
      () => window.api.adminResetarSenha({ email, novaSenha }),
      `Senha de ${email} redefinida. Avise a pessoa para trocar no próximo acesso.`
    )
  }

  const mudarStatus = (status: StatusAssinatura, texto: string): void => {
    void executar(() => window.api.adminDefinirStatus({ email, status }), texto)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Gerenciar conta"
        className="my-6 w-full max-w-lg rounded-xl bg-white shadow-xl"
      >
        <header className="flex items-start gap-2 border-b border-slate-200 px-4 py-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-bold text-slate-800">Gerenciar conta</h2>
            <p className="truncate text-xs text-slate-500">
              {conta.nome ?? email} · {email}
            </p>
            <p className="text-[11px] text-slate-500">
              Situação atual: {conta.modo ?? '—'} / {conta.status ?? 'pendente'} · vence em{' '}
              {formatarVencimento(conta.venceEm)} ({conta.diasRestantes} dia(s))
            </p>
          </div>
          <button
            type="button"
            onClick={onFechar}
            className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            aria-label="Fechar"
          >
            <X size={16} />
          </button>
        </header>

        <div className="space-y-4 p-4">
          <section className="rounded-lg border border-slate-200 p-3">
            <p className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <CalendarPlus size={14} /> Liberar / renovar dias
            </p>
            <div className="mt-2 grid gap-2 sm:grid-cols-[90px_1fr]">
              <label className="block">
                <span className={rotulo}>Dias</span>
                <input
                  className={campo}
                  value={dias}
                  onChange={(e) => setDias(e.target.value)}
                  placeholder="30"
                />
              </label>
              <label className="block">
                <span className={rotulo}>Modo</span>
                <select
                  className={campo}
                  value={modo}
                  onChange={(e) => setModo(e.target.value as ModoAssinatura)}
                >
                  <option value="teste">Teste (liberação manual)</option>
                  <option value="mensal">Mensal (R$ 100,00)</option>
                </select>
              </label>
            </div>
            <label className="mt-2 block">
              <span className={rotulo}>Observação (opcional)</span>
              <input
                className={campo}
                value={observacao}
                onChange={(e) => setObservacao(e.target.value)}
                placeholder="Ex.: combinado no WhatsApp em 13/12"
              />
            </label>
            <button
              type="button"
              onClick={liberar}
              disabled={ocupado}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-blue-700 disabled:opacity-60"
            >
              {ocupado ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <CheckCircle2 size={13} />
              )}
              Liberar acesso
            </button>
          </section>

          <section className="rounded-lg border border-slate-200 p-3">
            <p className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <KeyRound size={14} /> Redefinir senha
            </p>
            <div className="mt-2 flex flex-wrap items-end gap-2">
              <label className="block min-w-[180px] flex-1">
                <span className={rotulo}>Nova senha</span>
                <input
                  className={campo}
                  type="text"
                  value={novaSenha}
                  onChange={(e) => setNovaSenha(e.target.value)}
                  placeholder="mínimo 6 caracteres"
                />
              </label>
              <button
                type="button"
                onClick={resetar}
                disabled={ocupado || novaSenha.length < 6}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-60"
              >
                Redefinir senha
              </button>
            </div>
            <p className="mt-1.5 text-[10px] text-slate-500">
              A senha fica visível para você repassar à pessoa (evite copiar em grupos).
            </p>
          </section>

          <section className="rounded-lg border border-slate-200 p-3">
            <p className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <Ban size={14} /> Bloquear ou reativar
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => mudarStatus('cancelada', `Conta ${email} bloqueada.`)}
                disabled={ocupado}
                className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-bold text-rose-600 transition hover:bg-rose-50 disabled:opacity-60"
              >
                Bloquear acesso
              </button>
              <button
                type="button"
                onClick={() =>
                  mudarStatus('pendente', `Conta ${email} voltou para “aguardando liberação”.`)
                }
                disabled={ocupado}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-60"
              >
                Deixar pendente
              </button>
            </div>
          </section>

          {erro ? <p className="text-xs font-medium text-rose-600">{erro}</p> : null}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={onFechar}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

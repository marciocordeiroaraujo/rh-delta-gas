/** Fase 9D — painel “Contas e assinaturas” (somente administrador). */
import { useEffect, useState } from 'react'
import { AlertTriangle, Loader2, RefreshCw, ShieldCheck, Wallet } from 'lucide-react'
import type { UsuarioAdmin } from '../../../../preload/tipos'
import Aviso from '../ui/Aviso'
import ModalContaAdmin from './ModalContaAdmin'
import { formatarVencimento } from './licencaTexto'

const CORES_STATUS: Record<string, string> = {
  teste: 'bg-amber-50 text-amber-800',
  ativa: 'bg-emerald-50 text-emerald-700',
  vencida: 'bg-rose-50 text-rose-700',
  cancelada: 'bg-rose-50 text-rose-700',
  pendente: 'bg-slate-100 text-slate-600'
}

export default function PaginaAssinaturas(): React.JSX.Element {
  const [lista, setLista] = useState<UsuarioAdmin[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [conta, setConta] = useState<UsuarioAdmin | null>(null)
  const [versao, setVersao] = useState(0)

  useEffect(() => {
    let ativo = true
    window.api
      .adminListar()
      .then((resposta) => {
        if (!ativo) return
        if (resposta.ok) {
          setLista(resposta.dados ?? [])
          setErro(null)
        } else {
          setErro(resposta.erro ?? 'Não foi possível carregar as contas.')
        }
      })
      .catch((e) => {
        if (ativo) setErro(e instanceof Error ? e.message : String(e))
      })
      .finally(() => {
        if (ativo) setCarregando(false)
      })
    return () => {
      ativo = false
    }
  }, [versao])

  const recarregar = (): void => {
    setCarregando(true)
    setVersao((valor) => valor + 1)
  }

  const ativos = lista.filter((item) => item.status === 'ativa' || item.status === 'teste').length

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <Wallet size={16} className="text-blue-600" />
          <h2 className="text-sm font-bold text-slate-800">Contas e assinaturas</h2>
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700">
            {ativos} com acesso liberado
          </span>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600">
            {lista.length} conta(s)
          </span>
          <button
            type="button"
            onClick={recarregar}
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
          >
            {carregando ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
            Atualizar
          </button>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
          Aqui você libera dias, redefine senha e bloqueia contas. O modo <strong>teste</strong> é
          para liberações manuais; <strong>mensal</strong> é a assinatura de R$ 100,00 (a cobrança
          automática entra com o Asaas).
        </p>
      </section>

      {aviso ? <Aviso texto={aviso} onFechar={() => setAviso(null)} /> : null}

      {erro ? (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-rose-600" />
          <p className="text-xs font-medium text-rose-700">{erro}</p>
        </div>
      ) : null}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 text-slate-600">
                <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide">
                  Conta
                </th>
                <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide">
                  Modo / status
                </th>
                <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide">
                  Vencimento
                </th>
                <th className="px-3 py-2 text-center text-xs font-semibold uppercase tracking-wide">
                  Dias
                </th>
                <th className="px-3 py-2 text-center text-xs font-semibold uppercase tracking-wide">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody>
              {carregando && lista.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                    Carregando as contas…
                  </td>
                </tr>
              ) : lista.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                    Nenhuma conta cadastrada ainda.
                  </td>
                </tr>
              ) : (
                lista.map((item) => (
                  <tr key={item.usuarioId} className="border-t border-slate-100">
                    <td className="px-3 py-2">
                      <p className="flex items-center gap-1.5 font-medium text-slate-800">
                        {item.nome ?? item.email}
                        {item.papel === 'admin' ? (
                          <ShieldCheck size={13} className="text-indigo-500" />
                        ) : null}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {item.email} · {item.empresa ?? 'sem empresa'}
                      </p>
                    </td>
                    <td className="px-3 py-2">
                      <span className="text-[11px] font-semibold uppercase text-slate-500">
                        {item.modo ?? '—'}
                      </span>
                      <span
                        className={`ml-2 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          CORES_STATUS[item.status ?? 'pendente'] ?? CORES_STATUS.pendente
                        }`}
                      >
                        {item.status ?? 'pendente'}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-slate-600">{formatarVencimento(item.venceEm)}</td>
                    <td className="px-3 py-2 text-center font-semibold text-slate-700">
                      {item.diasRestantes}
                    </td>
                    <td className="px-3 py-2 text-center">
                      <button
                        type="button"
                        onClick={() => setConta(item)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2 py-1 text-[11px] font-bold text-slate-600 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                      >
                        Gerenciar
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {conta ? (
        <ModalContaAdmin
          conta={conta}
          onFechar={() => setConta(null)}
          onAtualizado={(mensagem) => {
            setConta(null)
            setAviso(mensagem)
            recarregar()
          }}
        />
      ) : null}
    </div>
  )
}

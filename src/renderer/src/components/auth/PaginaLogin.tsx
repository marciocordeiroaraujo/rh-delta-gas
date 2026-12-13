/** Fase 9A — tela de login e criação de conta (Supabase, sempre online). */
import { useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  LockKeyhole,
  LogIn,
  Settings,
  UserPlus,
  WifiOff
} from 'lucide-react'
import type { ConfiguracaoSupabase } from '../../../../preload/tipos'
import type { SessaoApi } from './useSessao'

type Modo = 'entrar' | 'criar'

const campo =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-blue-400'
const rotulo = 'mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500'

export default function PaginaLogin({ sessao }: { sessao: SessaoApi }): React.JSX.Element {
  const { estado, carregando, aviso, entrar, cadastrar, recarregar, configurar } = sessao
  const [modo, setModo] = useState<Modo>('entrar')
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [confirmar, setConfirmar] = useState('')
  const [localErro, setLocalErro] = useState<string | null>(null)
  const [configurando, setConfigurando] = useState(false)
  const [url, setUrl] = useState('')
  const [anonKey, setAnonKey] = useState('')

  const enviar = async (evento: React.FormEvent): Promise<void> => {
    evento.preventDefault()
    setLocalErro(null)
    if (modo === 'criar' && senha !== confirmar) {
      setLocalErro('As senhas não são iguais.')
      return
    }
    if (modo === 'entrar') await entrar(email, senha)
    else await cadastrar(nome, email, senha)
  }

  const salvarServidor = async (evento: React.FormEvent): Promise<void> => {
    evento.preventDefault()
    setLocalErro(null)
    const config: ConfiguracaoSupabase = { url, anonKey, adminEmail: null }
    await configurar(config)
    setConfigurando(false)
  }

  const erro = localErro ?? estado?.erro ?? null
  const semInternet = Boolean(estado?.semInternet)

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-md space-y-3">
        <header className="text-center">
          <p className="text-sm font-bold tracking-wide text-slate-500">Δ DELTA GÁS</p>
          <h1 className="mt-1 text-xl font-bold text-slate-800">Escalas 5x2 · 42h</h1>
          <p className="mt-1 text-xs text-slate-500">
            Acesso restrito — {modo === 'entrar' ? 'entre com sua conta' : 'crie sua conta'} para
            usar o sistema
          </p>
        </header>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex rounded-lg bg-slate-100 p-1">
            {(['entrar', 'criar'] as Modo[]).map((valor) => (
              <button
                key={valor}
                type="button"
                onClick={() => {
                  setModo(valor)
                  setLocalErro(null)
                }}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition ${
                  modo === valor
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {valor === 'entrar' ? <LogIn size={13} /> : <UserPlus size={13} />}
                {valor === 'entrar' ? 'Já tenho conta' : 'Criar conta'}
              </button>
            ))}
          </div>

          <form className="space-y-3" onSubmit={(e) => void enviar(e)}>
            {modo === 'criar' ? (
              <label className="block">
                <span className={rotulo}>Seu nome</span>
                <input
                  className={campo}
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex.: Maria da Silva"
                  autoComplete="name"
                />
              </label>
            ) : null}

            <label className="block">
              <span className={rotulo}>E-mail</span>
              <input
                className={campo}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="voce@empresa.com.br"
                autoComplete="email"
              />
            </label>

            <label className="block">
              <span className={rotulo}>Senha</span>
              <input
                className={campo}
                type="password"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                placeholder="mínimo 6 caracteres"
                autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'}
              />
            </label>

            {modo === 'criar' ? (
              <label className="block">
                <span className={rotulo}>Repita a senha</span>
                <input
                  className={campo}
                  type="password"
                  value={confirmar}
                  onChange={(e) => setConfirmar(e.target.value)}
                  autoComplete="new-password"
                />
              </label>
            ) : null}

            {erro ? (
              <p className="flex items-start gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                {erro}
              </p>
            ) : null}

            {semInternet ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
                <p className="flex items-center gap-1.5 text-xs font-bold text-amber-800">
                  <WifiOff size={14} /> Sem internet
                </p>
                <p className="mt-1 text-[11px] text-amber-800">
                  Este sistema precisa de conexão para validar o acesso a cada abertura.
                </p>
                <button
                  type="button"
                  onClick={() => void recarregar()}
                  className="mt-2 rounded-lg border border-amber-300 bg-white px-3 py-1 text-[11px] font-bold text-amber-800 transition hover:bg-amber-100"
                >
                  Tentar novamente
                </button>
              </div>
            ) : null}

            {aviso ? (
              <p className="flex items-start gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                <CheckCircle2 size={14} className="mt-0.5 shrink-0" />
                {aviso}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={carregando}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-blue-700 disabled:opacity-60"
            >
              {carregando ? (
                <Loader2 size={15} className="animate-spin" />
              ) : modo === 'entrar' ? (
                <LogIn size={15} />
              ) : (
                <UserPlus size={15} />
              )}
              {carregando
                ? 'Validando…'
                : modo === 'entrar'
                  ? 'Entrar no sistema'
                  : 'Criar minha conta'}
            </button>
          </form>

          <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-snug text-slate-500">
            <LockKeyhole size={12} className="mt-0.5 shrink-0" />A assinatura mensal é cobrada por
            e-mail/CPF cadastrados. Depois de entrar, a tela “Assinatura” mostra o vencimento e
            permite pagar.
          </p>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-3">
          <button
            type="button"
            onClick={() => setConfigurando((valor) => !valor)}
            className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 transition hover:text-slate-700"
          >
            <Settings size={12} />
            {configurando ? 'Fechar configuração do servidor' : 'Configurar servidor (suporte)'}
          </button>

          {configurando ? (
            <form className="mt-2 space-y-2" onSubmit={(e) => void salvarServidor(e)}>
              <label className="block">
                <span className={rotulo}>URL do projeto</span>
                <input
                  className={campo}
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://xxxx.supabase.co"
                />
              </label>
              <label className="block">
                <span className={rotulo}>Chave pública (anon)</span>
                <input
                  className={campo}
                  value={anonKey}
                  onChange={(e) => setAnonKey(e.target.value)}
                  placeholder="eyJhbGciOi..."
                />
              </label>
              <p className="text-[10px] leading-snug text-slate-500">
                Só a chave pública fica no app. A chave secreta (service_role) e a do Asaas ficam
                nas funções do servidor — nunca aqui.
              </p>
              <button
                type="submit"
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-600 transition hover:bg-slate-50"
              >
                Salvar servidor
              </button>
            </form>
          ) : null}
        </section>
      </div>
    </div>
  )
}

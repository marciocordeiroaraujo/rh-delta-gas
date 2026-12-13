import { useEffect, useState } from 'react'
import { AlertTriangle, Loader2, LogOut, ShieldCheck } from 'lucide-react'
import MenuLateral, { type Aba } from './components/MenuLateral'
import PaginaLogin from './components/auth/PaginaLogin'
import PaginaAssinatura from './components/auth/PaginaAssinatura'
import PaginaAssinaturas from './components/auth/PaginaAssinaturas'
import SeloAssinatura from './components/auth/SeloAssinatura'
import AvisoAtualizacao from './components/ui/AvisoAtualizacao'
import { useSessao } from './components/auth/useSessao'
import PaginaAlertas from './components/paginas/PaginaAlertas'
import PaginaColaboradores from './components/paginas/PaginaColaboradores'
import PaginaEscala from './components/paginas/PaginaEscala'
import PaginaHorarios from './components/paginas/PaginaHorarios'
import PaginaLojas from './components/paginas/PaginaLojas'
import PaginaVisaoGeral from './components/paginas/PaginaVisaoGeral'
import type { DestinoResumo } from './components/visao/CardsResumo'

const TITULOS: Record<Aba, { titulo: string; subtitulo: string }> = {
  visao: {
    titulo: 'Visão Geral',
    subtitulo: 'Resumo das lojas, emergências e comandos rápidos do RH'
  },
  alertas: {
    titulo: 'Alertas e emergências',
    subtitulo: 'Pontos de atenção e conflitos críticos da semana em todas as lojas'
  },
  criticos: {
    titulo: 'Emergências críticas',
    subtitulo: 'Conflitos graves que precisam de ação imediata'
  },
  escala: {
    titulo: 'Escala Visual',
    subtitulo: 'Semana a semana, quem trabalha e quem folga em cada loja'
  },
  volantes: {
    titulo: 'Volantes regionais',
    subtitulo: 'Agenda real dos volantes regionais por grupo e semana'
  },
  lojas: {
    titulo: 'Lojas',
    subtitulo: 'Horário de funcionamento, almoço e volante regional'
  },
  colaboradores: {
    titulo: 'Colaboradores',
    subtitulo: 'Equipe, situação na folha, férias, afastamentos e volantes'
  },
  horarios: {
    titulo: 'Horários-Padrão',
    subtitulo: 'Códigos P00–P07, J6M/J6T, N1, E4/E6, SAB e DOM'
  },
  assinaturas: {
    titulo: 'Contas e assinaturas',
    subtitulo: 'Área do administrador: liberar dias, redefinir senha e bloquear contas'
  }
}

const NOME_ABA: Record<Aba, string> = {
  visao: 'Visão Geral',
  alertas: 'Alertas',
  criticos: 'Emergências críticas',
  escala: 'Escala Visual',
  volantes: 'Volantes',
  lojas: 'Lojas',
  colaboradores: 'Colaboradores',
  horarios: 'Horários-Padrão',
  assinaturas: 'Contas e assinaturas'
}

export default function App(): React.JSX.Element {
  const sessao = useSessao()
  const [aba, setAba] = useState<Aba>('visao')
  /** Aba para onde o botão "Voltar" da escala retorna. */
  const [abaAnterior, setAbaAnterior] = useState<Aba>('lojas')
  const [destino, setDestino] = useState<{ lojaId: number; semana: number | null } | null>(null)
  const [filtroColaborador, setFiltroColaborador] = useState<string | undefined>(undefined)
  const [totalLojas, setTotalLojas] = useState<number | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    let ativo = true
    window.api
      .status()
      .then((resposta) => {
        if (!ativo) return
        setTotalLojas(resposta.status.tabelas.find((t) => t.tabela === 'lojas')?.registros ?? null)
        setErro(resposta.erroInicial)
      })
      .catch((e) => {
        if (ativo) setErro(e instanceof Error ? e.message : String(e))
      })
    return () => {
      ativo = false
    }
  }, [])

  const { titulo, subtitulo } = TITULOS[aba]

  // Modelo escolhido: sempre online. Com servidor configurado, o app só abre autenticado.
  if (sessao.carregando && !sessao.estado) {
    return (
      <div className="flex min-h-screen items-center justify-center gap-2 bg-slate-100 text-sm text-slate-500">
        <Loader2 size={16} className="animate-spin" />
        Validando acesso…
      </div>
    )
  }

  if (sessao.estado?.configurado && !sessao.estado.autenticado) {
    return (
      <>
        <PaginaLogin sessao={sessao} />
        {/* Fase 10: quem está bloqueado também precisa poder atualizar o programa. */}
        <AvisoAtualizacao />
      </>
    )
  }

  // Licença (Fase 9B): conta autenticada sem acesso liberado não entra.
  if (sessao.estado?.configurado && sessao.estado.autenticado && !sessao.estado.acessoLiberado) {
    return (
      <>
        <PaginaAssinatura sessao={sessao} assinatura={sessao.estado.assinatura} />
        <AvisoAtualizacao />
      </>
    )
  }

  /** Abre a escala de uma loja. `semana: null` abre a semana de hoje. */
  const abrirEscala = (lojaId: number, semana: number | null): void => {
    setAbaAnterior(aba === 'escala' ? abaAnterior : aba)
    setDestino({ lojaId, semana })
    setAba('escala')
  }

  const selecionarAba = (nova: Aba): void => {
    setFiltroColaborador(undefined)
    setAba(nova)
  }

  const abrirResumo = (destinoResumo: DestinoResumo): void => {
    if (destinoResumo === 'colaboradores') {
      setFiltroColaborador('Ativo')
      setAba('colaboradores')
      return
    }
    setFiltroColaborador(undefined)
    setAba(
      destinoResumo === 'lojas' ? 'lojas' : destinoResumo === 'criticos' ? 'criticos' : 'alertas'
    )
  }

  return (
    <div className="flex h-full bg-slate-100">
      <MenuLateral
        aba={aba}
        onSelecionar={selecionarAba}
        totalLojas={totalLojas}
        papel={sessao.estado?.usuario?.papel ?? null}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-4 border-b border-slate-200 bg-white px-6 py-3.5">
          <div className="min-w-0">
            <h1 className="truncate text-base font-bold text-slate-800">{titulo}</h1>
            <p className="truncate text-xs text-slate-500">{subtitulo}</p>
          </div>

          <div className="ml-auto flex items-center gap-3">
            {!sessao.estado?.configurado ? (
              <span className="rounded-full bg-amber-50 px-3 py-1 text-[11px] font-semibold text-amber-700">
                Modo interno — login ainda não configurado
              </span>
            ) : sessao.estado.usuario ? (
              <>
                <SeloAssinatura assinatura={sessao.estado.assinatura} />
                <span className="text-right">
                  <span className="block text-xs font-semibold text-slate-700">
                    {sessao.estado.usuario.nome ?? sessao.estado.usuario.email}
                  </span>
                  <span className="flex items-center justify-end gap-1 text-[10px] text-slate-500">
                    <ShieldCheck size={11} />
                    {sessao.estado.usuario.papel === 'admin' ? 'Administrador' : 'Usuário'}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => void sessao.sair()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
                >
                  <LogOut size={12} />
                  Sair
                </button>
              </>
            ) : null}
          </div>
        </header>

        <main className="min-h-0 flex-1 overflow-y-auto p-5">
          {erro ? (
            <div className="mb-4 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4">
              <AlertTriangle className="mt-0.5 shrink-0 text-rose-600" size={18} />
              <div>
                <p className="text-sm font-semibold text-rose-800">
                  Não foi possível carregar as escalas
                </p>
                <p className="mt-1 text-sm text-rose-700">{erro}</p>
              </div>
            </div>
          ) : null}

          {aba === 'visao' ? (
            <PaginaVisaoGeral onAbrirEscala={abrirEscala} onAbrirAba={abrirResumo} />
          ) : null}
          {aba === 'alertas' || aba === 'criticos' ? (
            <PaginaAlertas
              key={aba}
              tipoInicial={aba === 'criticos' ? 'critico' : 'todos'}
              onAbrirEscala={abrirEscala}
              onMudarTipo={(novoTipo) => setAba(novoTipo === 'critico' ? 'criticos' : 'alertas')}
            />
          ) : null}
          {aba === 'escala' ? (
            <PaginaEscala
              lojaInicial={destino?.lojaId ?? null}
              semanaInicial={destino?.semana ?? null}
              onVoltar={() => setAba(abaAnterior)}
              rotuloVoltar={`Voltar para ${NOME_ABA[abaAnterior] ?? 'Lojas'}`}
            />
          ) : null}
          {aba === 'lojas' ? (
            <PaginaLojas onAbrirEscala={(lojaId) => abrirEscala(lojaId, null)} />
          ) : null}
          {aba === 'colaboradores' || aba === 'volantes' ? (
            <PaginaColaboradores
              key={`${aba}-${filtroColaborador ?? 'todos'}`}
              situacaoInicial={filtroColaborador}
              vistaInicial={aba === 'volantes' ? 'volantes' : 'equipe'}
            />
          ) : null}
          {aba === 'horarios' ? <PaginaHorarios /> : null}
          {aba === 'assinaturas' ? <PaginaAssinaturas /> : null}
        </main>
      </div>

      <AvisoAtualizacao />
    </div>
  )
}

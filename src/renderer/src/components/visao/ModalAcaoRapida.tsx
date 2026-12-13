import { useEffect, useState } from 'react'
import { Search, X } from 'lucide-react'
import type {
  ColaboradorLista,
  EscalaSemana,
  LinhaEscala,
  ParametrosRh
} from '../../../../preload/tipos'
import type { ResultadoAuditoria } from '../../utils/tiposAuditoria'
import { auditarEscala } from '../../utils/validadorCLT'
import type { AvisoWhatsapp } from '../../utils/avisos'
import CartaoAvisos from '../escala/CartaoAvisos'
import ModalAlteracao from '../escala/ModalAlteracao'
import BuscaColaborador from './BuscaColaborador'
import SelecaoDiaAcao, { type TipoAcao } from './SelecaoDiaAcao'

interface Props {
  tipo: TipoAcao
  semana: number
  parametros: ParametrosRh
  onFechar: () => void
  onConcluido: () => void
}

const TITULO: Record<TipoAcao, string> = {
  ausencia: 'Lançar falta / atestado rápido',
  folga: 'Trocar folga rápido'
}

/** Comando rápido: busca a pessoa em qualquer loja, escolhe o dia e abre a Prévia de Impacto. */
export default function ModalAcaoRapida({
  tipo,
  semana,
  parametros,
  onFechar,
  onConcluido
}: Props): React.JSX.Element {
  const [termo, setTermo] = useState('')
  const [resultados, setResultados] = useState<ColaboradorLista[]>([])
  const [buscando, setBuscando] = useState(false)
  const [escolhido, setEscolhido] = useState<ColaboradorLista | null>(null)
  const [escala, setEscala] = useState<EscalaSemana | null>(null)
  const [auditoria, setAuditoria] = useState<ResultadoAuditoria | null>(null)
  const [linha, setLinha] = useState<LinhaEscala | null>(null)
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [motivo, setMotivo] = useState('')
  const [dia, setDia] = useState<number | null>(null)
  const [avisos, setAvisos] = useState<AvisoWhatsapp[] | null>(null)

  useEffect(() => {
    const busca = termo.trim()
    let ativo = true
    const temporizador = setTimeout(() => {
      if (busca.length < 2) {
        if (ativo) setResultados([])
        return
      }
      setBuscando(true)
      window.api
        .colaboradores({ busca })
        .then((lista) => {
          if (ativo) setResultados(lista.slice(0, 8))
        })
        .catch(() => {
          if (ativo) setResultados([])
        })
        .finally(() => {
          if (ativo) setBuscando(false)
        })
    }, 250)

    return () => {
      ativo = false
      clearTimeout(temporizador)
    }
  }, [termo])

  const selecionar = (colaborador: ColaboradorLista): void => {
    setEscolhido(colaborador)
    setResultados([])
    setTermo('')
    setErro(null)
    setCarregando(true)
    window.api
      .escala(colaborador.lojaId, semana)
      .then((dados) => {
        const resultado = auditarEscala(dados, parametros)
        const alvo = dados.linhas.find((l) => l.colaboradorId === colaborador.id) ?? null
        if (!alvo) throw new Error('Este colaborador não tem regra de horário nesta loja.')
        setEscala(dados)
        setAuditoria(resultado)
        setLinha(alvo)
      })
      .catch((e) => setErro(e instanceof Error ? e.message : String(e)))
      .finally(() => setCarregando(false))
  }

  const voltar = (): void => {
    setEscolhido(null)
    setEscala(null)
    setAuditoria(null)
    setLinha(null)
    setDia(null)
    setErro(null)
  }

  return (
    <>
      <div className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4">
        <div
          role="dialog"
          aria-modal="true"
          aria-label={TITULO[tipo]}
          className="my-6 w-full max-w-xl rounded-xl bg-white shadow-xl"
        >
          <header className="flex items-start gap-2 border-b border-slate-200 px-4 py-3">
            <Search size={16} className="mt-0.5 text-blue-600" />
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-bold text-slate-800">{TITULO[tipo]}</h2>
              <p className="text-xs text-slate-500">Semana {semana}</p>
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

          <div className="space-y-3 p-4">
            {escolhido ? (
              <SelecaoDiaAcao
                tipo={tipo}
                escolhido={escolhido}
                linha={linha}
                carregando={carregando}
                erro={erro}
                motivo={motivo}
                onMotivo={setMotivo}
                onVoltar={voltar}
                onDia={setDia}
              />
            ) : (
              <>
                <BuscaColaborador
                  termo={termo}
                  onTermo={setTermo}
                  resultados={resultados}
                  buscando={buscando}
                  onSelecionar={selecionar}
                />
                {erro ? <p className="text-xs font-medium text-rose-600">{erro}</p> : null}
              </>
            )}
          </div>
        </div>
      </div>

      {dia !== null && escala && auditoria && linha ? (
        <ModalAlteracao
          escala={escala}
          parametros={parametros}
          auditoria={auditoria}
          linha={linha}
          dia={dia}
          modoInicial={tipo === 'ausencia' ? 'ausencia' : 'mover'}
          motivoInicial={motivo}
          onFechar={() => setDia(null)}
          onSalvo={(novos) => {
            setDia(null)
            setAvisos(novos)
            onConcluido()
          }}
        />
      ) : null}

      {avisos ? (
        <CartaoAvisos
          avisos={avisos}
          onFechar={() => {
            setAvisos(null)
            onFechar()
          }}
        />
      ) : null}
    </>
  )
}

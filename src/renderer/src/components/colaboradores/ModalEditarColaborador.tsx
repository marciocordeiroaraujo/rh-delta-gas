import { useEffect, useState } from 'react'
import { Loader2, Save, UserMinus, X } from 'lucide-react'
import type { BlocoPadrao, ColaboradorLista } from '../../../../preload/tipos'
import { limparCacheContagens } from '../../utils/contagemEmergencias'
import FormularioColaborador, { type FormColaborador } from './FormularioColaborador'

interface Props {
  colaborador: ColaboradorLista
  onFechar: () => void
  onSalvo: () => void
  /** Abre a prévia de impacto de desligamento/exclusão. */
  onRemover?: () => void
}

const SITUACOES = ['Ativo', 'Férias', 'Afastado', 'Desligado']

const FORM_INICIAL: FormColaborador = {
  situacao: 'Ativo',
  sexo: '',
  principal: '',
  sabado: '',
  domingo: '',
  personalizado: false,
  ent1: '07:00',
  sai1: '12:00',
  ent2: '14:00',
  sai2: '17:24',
  limite: '',
  bloqueados: [],
  observacao: '',
  grupoPlantao: ''
}

export default function ModalEditarColaborador({
  colaborador,
  onFechar,
  onSalvo,
  onRemover
}: Props): React.JSX.Element {
  const [blocos, setBlocos] = useState<BlocoPadrao[]>([])
  const [form, setForm] = useState<FormColaborador>(FORM_INICIAL)
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    let ativo = true
    Promise.all([window.api.regrasColaborador(colaborador.id), window.api.blocos()])
      .then(([dados, lista]) => {
        if (!ativo) return
        setBlocos(lista)
        const partes = (dados.codigoBlocos ?? '')
          .split(',')
          .map((parte) => parte.trim())
          .filter(Boolean)
        const inicial = SITUACOES.includes(colaborador.situacaoGrupo)
          ? colaborador.situacaoGrupo
          : (colaborador.situacao ?? 'Ativo')

        setForm({
          situacao: inicial,
          sexo: dados.sexo ?? '',
          principal:
            partes.find(
              (parte) =>
                !parte.startsWith('SAB') && !parte.startsWith('DOM') && parte !== 'PERSONALIZADO'
            ) ?? '',
          sabado: partes.find((parte) => parte.startsWith('SAB')) ?? '',
          domingo: partes.find((parte) => parte.startsWith('DOM')) ?? '',
          personalizado: partes.includes('PERSONALIZADO') || partes.length === 0,
          ent1: dados.segEnt1 ?? '07:00',
          sai1: dados.segSai1 ?? '12:00',
          ent2: dados.segEnt2 ?? '',
          sai2: dados.segSai2 ?? '',
          limite: dados.limiteSemanal !== null ? String(dados.limiteSemanal) : '',
          bloqueados: dados.diasBloqueados,
          observacao: dados.observacao ?? '',
          grupoPlantao: dados.grupoPlantao ?? ''
        })
        setCarregando(false)
      })
      .catch((e) => {
        if (!ativo) return
        setErro(e instanceof Error ? e.message : String(e))
        setCarregando(false)
      })
    return () => {
      ativo = false
    }
  }, [colaborador.id, colaborador.situacao, colaborador.situacaoGrupo])

  const alterar = <K extends keyof FormColaborador>(campo: K, valor: FormColaborador[K]): void =>
    setForm((atual) => ({ ...atual, [campo]: valor }))

  const salvar = async (): Promise<void> => {
    setSalvando(true)
    setErro(null)
    try {
      const valorLimite = form.limite.trim() ? Number(form.limite.replace(',', '.')) : null
      await window.api.atualizarColaborador({
        id: colaborador.id,
        situacao: form.situacao,
        sexo: form.sexo === 'M' || form.sexo === 'F' ? form.sexo : null,
        limiteSemanal: valorLimite !== null && Number.isFinite(valorLimite) ? valorLimite : null,
        diasBloqueados: form.bloqueados,
        observacao: form.observacao.trim() || null,
        grupoPlantao:
          form.principal === 'N1'
            ? form.grupoPlantao === 'Par' || form.grupoPlantao === 'Ímpar'
              ? form.grupoPlantao
              : null
            : null,
        turno: {
          principal: form.principal || null,
          sabado: form.sabado || null,
          domingo: form.domingo || null,
          personalizado: form.personalizado
            ? {
                ent1: form.ent1,
                sai1: form.sai1,
                ent2: form.ent2.trim() || null,
                sai2: form.sai2.trim() || null
              }
            : null
        }
      })
      limparCacheContagens()
      onSalvo()
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e))
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Editar regras do colaborador"
        className="my-6 w-full max-w-2xl rounded-xl bg-white shadow-xl"
      >
        <header className="flex items-start gap-2 border-b border-slate-200 px-4 py-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-bold text-slate-800">Editar regras do colaborador</h2>
            <p className="truncate text-xs text-slate-500">
              {colaborador.nome} · {colaborador.loja} · {colaborador.regional}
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
          {carregando ? (
            <p className="flex items-center gap-2 text-xs text-slate-500">
              <Loader2 size={14} className="animate-spin" /> Carregando as regras…
            </p>
          ) : (
            <FormularioColaborador
              form={form}
              blocos={blocos}
              situacoes={SITUACOES}
              onChange={alterar}
            />
          )}

          {erro ? <p className="text-xs font-medium text-rose-600">{erro}</p> : null}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void salvar()}
              disabled={salvando || carregando}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-blue-700 disabled:opacity-60"
            >
              {salvando ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
              {salvando ? 'Salvando…' : 'Salvar alterações'}
            </button>
            <button
              type="button"
              onClick={onFechar}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              Cancelar
            </button>
            {onRemover ? (
              <button
                type="button"
                onClick={onRemover}
                disabled={salvando}
                className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-bold text-rose-600 transition hover:border-rose-300 hover:bg-rose-50 disabled:opacity-60"
              >
                <UserMinus size={13} />
                Remover / Desligar
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  )
}

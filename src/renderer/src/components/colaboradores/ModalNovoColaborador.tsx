/** Fase 8A — cadastro de novo colaborador direto na tela. */
import { useEffect, useState } from 'react'
import { Loader2, UserPlus, X } from 'lucide-react'
import type { BlocoPadrao, LojaLista } from '../../../../preload/tipos'
import { limparCacheContagens } from '../../utils/contagemEmergencias'
import FormularioColaborador, { type FormColaborador } from './FormularioColaborador'

interface Props {
  /** Loja já escolhida na tela de origem (Escala Visual). */
  lojaInicial?: number | null
  onFechar: () => void
  onCriado: (mensagem: string) => void
}

const SITUACOES_NOVO = ['Ativo', 'Férias', 'Afastado']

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
  limite: '42',
  bloqueados: [],
  observacao: '',
  grupoPlantao: ''
}

const rotulo = 'mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500'
const campo =
  'w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-700'

export default function ModalNovoColaborador({
  lojaInicial = null,
  onFechar,
  onCriado
}: Props): React.JSX.Element {
  const [lojas, setLojas] = useState<LojaLista[]>([])
  const [blocos, setBlocos] = useState<BlocoPadrao[]>([])
  const [nome, setNome] = useState('')
  const [lojaId, setLojaId] = useState<number | null>(lojaInicial)
  const [cargo, setCargo] = useState('')
  const [form, setForm] = useState<FormColaborador>(FORM_INICIAL)
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    let ativo = true
    Promise.all([window.api.lojas({}), window.api.blocos()])
      .then(([lista, catalogo]) => {
        if (!ativo) return
        setLojas(lista)
        setBlocos(catalogo)
        setLojaId((atual) => atual ?? lista[0]?.id ?? null)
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
  }, [])

  const alterar = <K extends keyof FormColaborador>(
    campoForm: K,
    valor: FormColaborador[K]
  ): void => setForm((atual) => ({ ...atual, [campoForm]: valor }))

  const salvar = async (): Promise<void> => {
    setErro(null)
    if (nome.trim().length < 2) {
      setErro('Informe o nome do colaborador.')
      return
    }
    if (lojaId === null) {
      setErro('Escolha a loja do colaborador.')
      return
    }

    setSalvando(true)
    try {
      const valorLimite = form.limite.trim() ? Number(form.limite.replace(',', '.')) : null
      const resultado = await window.api.criarColaborador({
        nome: nome.trim(),
        lojaId,
        cargo: cargo.trim() || null,
        sexo: form.sexo === 'M' || form.sexo === 'F' ? form.sexo : null,
        situacao: form.situacao || 'Ativo',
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
          principal: form.personalizado ? null : form.principal || null,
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
      const detalhe = resultado.regraCriada
        ? 'com turno definido'
        : 'sem turno definido (entra como SEM HORÁRIO)'
      onCriado(
        `${resultado.nome} cadastrado(a) ${detalhe} e ${resultado.folgasCriadas} semanas de folgas geradas.`
      )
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
        aria-label="Cadastrar novo colaborador"
        className="my-6 w-full max-w-2xl rounded-xl bg-white shadow-xl"
      >
        <header className="flex items-start gap-2 border-b border-slate-200 px-4 py-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-bold text-slate-800">Novo colaborador</h2>
            <p className="text-xs text-slate-500">
              A pessoa entra na equipe com turno inicial e 6 semanas de folgas prontas para ajustar.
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
              <Loader2 size={14} className="animate-spin" /> Carregando lojas e turnos…
            </p>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block">
                  <span className={rotulo}>Nome completo</span>
                  <input
                    type="text"
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    placeholder="Ex.: Maria da Silva"
                    className={campo}
                    autoFocus
                  />
                </label>
                <label className="block">
                  <span className={rotulo}>Loja</span>
                  <select
                    value={lojaId ?? ''}
                    onChange={(e) => setLojaId(e.target.value ? Number(e.target.value) : null)}
                    className={campo}
                  >
                    {lojas.map((loja) => (
                      <option key={loja.id} value={loja.id}>
                        {loja.nome} · {loja.regional}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className={rotulo}>Cargo</span>
                  <input
                    type="text"
                    value={cargo}
                    onChange={(e) => setCargo(e.target.value)}
                    placeholder="Ex.: Atendente"
                    className={campo}
                  />
                </label>
              </div>

              <FormularioColaborador
                form={form}
                blocos={blocos}
                situacoes={SITUACOES_NOVO}
                onChange={alterar}
              />

              <p className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-[11px] leading-snug text-sky-800">
                Sem turno escolhido a pessoa é cadastrada mesmo assim, mas aparece como “SEM
                HORÁRIO” na escala até receber um turno. As folgas geradas seguem o 5x2 (2 folgas
                por semana) e podem ser trocadas depois na própria escala.
              </p>
            </>
          )}

          {erro ? <p className="text-xs font-medium text-rose-600">{erro}</p> : null}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void salvar()}
              disabled={salvando || carregando}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-blue-700 disabled:opacity-60"
            >
              {salvando ? <Loader2 size={13} className="animate-spin" /> : <UserPlus size={13} />}
              {salvando ? 'Cadastrando…' : 'Cadastrar colaborador'}
            </button>
            <button
              type="button"
              onClick={onFechar}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              Cancelar
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

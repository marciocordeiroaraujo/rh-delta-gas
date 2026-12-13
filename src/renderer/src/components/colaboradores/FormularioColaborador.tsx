import type { BlocoPadrao } from '../../../../preload/tipos'
import { DIAS_SEMANA } from '../../utils/tiposAuditoria'

export interface FormColaborador {
  situacao: string
  sexo: string
  principal: string
  sabado: string
  domingo: string
  personalizado: boolean
  ent1: string
  sai1: string
  ent2: string
  sai2: string
  limite: string
  bloqueados: string[]
  observacao: string
  /** Grupo do revezamento 12x36 (Par/Ímpar) — só para turno N1. */
  grupoPlantao: string
}

interface Props {
  form: FormColaborador
  blocos: BlocoPadrao[]
  situacoes: string[]
  onChange: <K extends keyof FormColaborador>(campo: K, valor: FormColaborador[K]) => void
}

const rotulo = 'mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500'
const campo =
  'w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-700'

export default function FormularioColaborador({
  form,
  blocos,
  situacoes,
  onChange
}: Props): React.JSX.Element {
  const opcoes = (filtro: (codigo: string) => boolean): React.JSX.Element[] =>
    blocos
      .filter((bloco) => filtro(bloco.codigo))
      .map((bloco) => (
        <option key={bloco.codigo} value={bloco.codigo}>
          {bloco.codigo} — {bloco.descricao ?? ''}
        </option>
      ))

  const alternarBloqueado = (dia: string): void =>
    onChange(
      'bloqueados',
      form.bloqueados.includes(dia)
        ? form.bloqueados.filter((item) => item !== dia)
        : [...form.bloqueados, dia]
    )

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block">
          <span className={rotulo}>Situação</span>
          <select
            value={form.situacao}
            onChange={(e) => onChange('situacao', e.target.value)}
            className={campo}
          >
            {situacoes.map((valor) => (
              <option key={valor} value={valor}>
                {valor}
              </option>
            ))}
            {!situacoes.includes(form.situacao) ? (
              <option value={form.situacao}>{form.situacao}</option>
            ) : null}
          </select>
        </label>
        <label className="block">
          <span className={rotulo}>Sexo (regra de domingo)</span>
          <select
            value={form.sexo}
            onChange={(e) => onChange('sexo', e.target.value)}
            className={campo}
          >
            <option value="">Não informado</option>
            <option value="M">Masculino</option>
            <option value="F">Feminino</option>
          </select>
        </label>
        <label className="block">
          <span className={rotulo}>Limite semanal (h)</span>
          <input
            type="text"
            value={form.limite}
            onChange={(e) => onChange('limite', e.target.value)}
            placeholder="Padrão 42"
            className={campo}
          />
        </label>
      </div>

      <div className="rounded-lg border border-slate-200 p-3">
        <label className="mb-2 flex items-center gap-2 text-xs font-semibold text-slate-600">
          <input
            type="checkbox"
            checked={form.personalizado}
            onChange={(e) => onChange('personalizado', e.target.checked)}
          />
          Usar horário personalizado (Seg–Sex)
        </label>

        {form.personalizado ? (
          <div className="grid gap-2 sm:grid-cols-4">
            <label className="block">
              <span className={rotulo}>Entrada 1</span>
              <input
                type="time"
                value={form.ent1}
                onChange={(e) => onChange('ent1', e.target.value)}
                className={campo}
              />
            </label>
            <label className="block">
              <span className={rotulo}>Saída 1</span>
              <input
                type="time"
                value={form.sai1}
                onChange={(e) => onChange('sai1', e.target.value)}
                className={campo}
              />
            </label>
            <label className="block">
              <span className={rotulo}>Entrada 2</span>
              <input
                type="time"
                value={form.ent2}
                onChange={(e) => onChange('ent2', e.target.value)}
                className={campo}
              />
            </label>
            <label className="block">
              <span className={rotulo}>Saída 2</span>
              <input
                type="time"
                value={form.sai2}
                onChange={(e) => onChange('sai2', e.target.value)}
                className={campo}
              />
            </label>
          </div>
        ) : (
          <div className="grid gap-2 sm:grid-cols-3">
            <label className="block">
              <span className={rotulo}>Turno principal</span>
              <select
                value={form.principal}
                onChange={(e) => onChange('principal', e.target.value)}
                className={campo}
              >
                <option value="">Escolha…</option>
                {opcoes((codigo) => !codigo.startsWith('SAB') && !codigo.startsWith('DOM'))}
              </select>
            </label>
            <label className="block">
              <span className={rotulo}>Sábado</span>
              <select
                value={form.sabado}
                onChange={(e) => onChange('sabado', e.target.value)}
                className={campo}
              >
                <option value="">Não trabalha</option>
                {opcoes((codigo) => codigo.startsWith('SAB'))}
              </select>
            </label>
            <label className="block">
              <span className={rotulo}>Domingo</span>
              <select
                value={form.domingo}
                onChange={(e) => onChange('domingo', e.target.value)}
                className={campo}
              >
                <option value="">Não trabalha</option>
                {opcoes((codigo) => codigo.startsWith('DOM'))}
              </select>
            </label>
          </div>
        )}

        {form.principal === 'N1' ? (
          <div className="rounded-lg border border-indigo-200 bg-indigo-50/60 p-3">
            <label className="block sm:max-w-xs">
              <span className={rotulo}>Grupo de plantão (12x36)</span>
              <select
                value={form.grupoPlantao}
                onChange={(e) => onChange('grupoPlantao', e.target.value)}
                className={campo}
              >
                <option value="">Não definido</option>
                <option value="Par">Par — trabalha Seg/Qua/Sex/Dom na semana 1</option>
                <option value="Ímpar">Ímpar — trabalha Ter/Qui/Sáb na semana 1</option>
              </select>
            </label>
            <p className="mt-1.5 text-[11px] leading-snug text-indigo-700">
              No 12x36 cada plantão de 12h é seguido de 36h de descanso. Pareie um vigia do grupo
              Par com um do grupo Ímpar: enquanto um trabalha, o outro folga, e as noites ficam
              cobertas todas as semanas.
            </p>
          </div>
        ) : null}
      </div>

      <div>
        <span className={rotulo}>Dias em que NÃO pode trabalhar (restrição individual)</span>
        <div className="flex flex-wrap gap-1.5">
          {DIAS_SEMANA.map((dia) => {
            const marcado = form.bloqueados.includes(dia)
            return (
              <button
                key={dia}
                type="button"
                onClick={() => alternarBloqueado(dia)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                  marcado
                    ? 'border-rose-400 bg-rose-50 text-rose-700'
                    : 'border-slate-300 bg-white text-slate-500 hover:border-slate-400'
                }`}
              >
                {dia}
              </button>
            )
          })}
        </div>
      </div>

      <label className="block">
        <span className={rotulo}>Observação (regras individuais)</span>
        <textarea
          value={form.observacao}
          onChange={(e) => onChange('observacao', e.target.value)}
          rows={2}
          placeholder="Ex.: faculdade nas terças à noite; não pode domingo…"
          className={`${campo} resize-none`}
        />
      </label>
    </>
  )
}

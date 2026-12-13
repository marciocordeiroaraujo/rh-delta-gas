/** Fase 8B — painel "Montar Horários" com arrastar e soltar (HTML5 nativo). */
import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Loader2, MousePointerClick, UserRound } from 'lucide-react'
import type { BlocoPadrao, EscalaSemana, ParametrosRh } from '../../../../preload/tipos'
import { limparCacheContagens } from '../../utils/contagemEmergencias'
import { gerarRodizio, preverRodizio } from '../../utils/geradorRodizio'
import { agruparPorTurno, montarTurnos } from '../../utils/turnosLoja'
import type { PreviaRodizio, TurnoGrade } from '../../utils/tiposRodizio'
import CartaoArrastavel from './CartaoArrastavel'
import ColunaTurno from './ColunaTurno'
import ModalPreviaRodizio from './ModalPreviaRodizio'

interface Props {
  escala: EscalaSemana
  parametros: ParametrosRh
  /** Recarrega a escala no processo principal e devolve a versão nova. */
  onAtualizar: () => Promise<EscalaSemana | null>
  /** Chamado depois de gravar o ciclo (limpa cache e recarrega tudo). */
  onSalvo: () => void
}

const regimeDoTurno = (codigo: string): '8h24' | '6h' | '12x36' =>
  codigo === 'N1' ? '12x36' : codigo.startsWith('J6') ? '6h' : '8h24'

export default function MontarHorarios({
  escala,
  parametros,
  onAtualizar,
  onSalvo
}: Props): React.JSX.Element {
  const [blocos, setBlocos] = useState<BlocoPadrao[]>([])
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [arrastando, setArrastando] = useState<number | null>(null)
  const [previa, setPrevia] = useState<PreviaRodizio | null>(null)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    let ativo = true
    window.api
      .blocos()
      .then((lista) => {
        if (ativo) setBlocos(lista)
      })
      .catch((e) => {
        if (ativo) setErro(e instanceof Error ? e.message : String(e))
      })
    return () => {
      ativo = false
    }
  }, [])

  const turnos = useMemo(() => montarTurnos(blocos), [blocos])
  const grupos = useMemo(() => agruparPorTurno(escala.linhas, turnos), [escala.linhas, turnos])
  const colaboradores = useMemo(
    () => escala.linhas.filter((linha) => !linha.volanteGrupo),
    [escala.linhas]
  )

  const soltar = async (
    turno: TurnoGrade,
    evento: React.DragEvent<HTMLDivElement>
  ): Promise<void> => {
    evento.preventDefault()
    setArrastando(null)
    const colaboradorId = Number(evento.dataTransfer.getData('text/plain'))
    const linha = escala.linhas.find((item) => item.colaboradorId === colaboradorId)
    if (!linha) return
    if (!turno.codigo) {
      setErro('“Sem horário” é só informativo: escolha um turno para montar o rodízio.')
      return
    }
    if (linha.codigoTurno === turno.codigo) {
      setAviso(`${linha.nome} já está em ${turno.rotulo}.`)
      return
    }

    setOcupado(true)
    setErro(null)
    setAviso(null)
    try {
      const regras = await window.api.regrasColaborador(colaboradorId)
      const partes = (regras.codigoBlocos ?? '')
        .split(',')
        .map((parte) => parte.trim())
        .filter(Boolean)
      const sabado = partes.find((parte) => parte.startsWith('SAB')) ?? null
      const domingo = partes.find((parte) => parte.startsWith('DOM')) ?? null

      await window.api.atualizarColaborador({
        id: colaboradorId,
        situacao: regras.situacao ?? 'Ativo',
        sexo: regras.sexo === 'M' || regras.sexo === 'F' ? regras.sexo : null,
        limiteSemanal: regras.limiteSemanal,
        diasBloqueados: regras.diasBloqueados,
        observacao: regras.observacao,
        grupoPlantao: regras.grupoPlantao,
        turno: { principal: turno.codigo, sabado, domingo, personalizado: null }
      })

      limparCacheContagens()
      const nova = await onAtualizar()
      if (!nova) return

      const regime = regimeDoTurno(turno.codigo)
      if (regime === '12x36') {
        setAviso(
          `${linha.nome} entrou no 12x36. As folgas seguem o plantão Par/Ímpar automaticamente — não há ciclo de 2 folgas.`
        )
        return
      }

      const limite =
        regras.limiteSemanal && regras.limiteSemanal > 0
          ? regras.limiteSemanal
          : parametros.jornadaSemanal
      const horasDia = turno.horasDia > 0 ? turno.horasDia : parametros.cargaDiariaPadrao
      const semanas = gerarRodizio({
        colaboradorId,
        sexo: regras.sexo,
        diasBloqueados: regras.diasBloqueados,
        regime,
        horasDia,
        limiteSemanal: limite
      })

      const folgasSemana = semanas[nova.semana - 1]
      const impacto = preverRodizio(nova, parametros, colaboradorId, folgasSemana ?? [])
      if (!impacto) {
        setErro('Não foi possível simular a escala desta loja para este turno.')
        return
      }
      setPrevia({ ...impacto, semanas })
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e))
    } finally {
      setOcupado(false)
    }
  }

  const confirmar = async (): Promise<void> => {
    if (!previa) return
    setSalvando(true)
    setErro(null)
    try {
      await window.api.salvarCicloLoja({
        lojaId: escala.loja.id,
        colaboradores: [
          { colaboradorId: previa.colaboradorId, semanas: previa.semanas },
          ...previa.folgasColegas.map((colega) => ({
            colaboradorId: colega.colaboradorId,
            semanas: Array.from({ length: 6 }, (_, indice) =>
              indice === escala.semana - 1 ? colega.folgas : null
            )
          }))
        ]
      })
      limparCacheContagens()
      setPrevia(null)
      setAviso(
        `Rodízio salvo para ${previa.nome}${previa.folgasColegas.length ? ` e ${previa.folgasColegas.length} colega(s)` : ''}.`
      )
      onSalvo()
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e))
    } finally {
      setSalvando(false)
    }
  }

  return (
    <section className="rounded-xl border border-blue-200 bg-blue-50/40 shadow-sm">
      <header className="flex flex-wrap items-center gap-2 border-b border-blue-200 px-4 py-2.5">
        <MousePointerClick size={15} className="text-blue-600" />
        <h3 className="text-sm font-semibold text-slate-800">
          Montar horários (arrastar e soltar)
        </h3>
        <p className="ml-auto flex items-center gap-1.5 text-[11px] text-slate-500">
          {ocupado ? <Loader2 size={12} className="animate-spin" /> : null}
          Arraste um cartão para o turno desejado · a edição célula por célula continua funcionando
        </p>
      </header>

      {erro ? (
        <p className="mx-3 mt-2 flex items-start gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-medium text-rose-700">
          <AlertTriangle size={13} className="mt-0.5 shrink-0" />
          {erro}
        </p>
      ) : null}
      {aviso ? (
        <p className="mx-3 mt-2 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-medium text-emerald-800">
          {aviso}
        </p>
      ) : null}

      <div className="grid gap-3 p-3 lg:grid-cols-[250px_1fr]">
        <aside className="rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center gap-1.5 border-b border-slate-200 px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
            <UserRound size={12} /> Colaboradores da loja
          </div>
          <div className="max-h-[330px] space-y-1 overflow-y-auto p-1.5">
            {colaboradores.length === 0 ? (
              <p className="px-1 py-2 text-[11px] text-slate-400">Nenhum colaborador nesta loja.</p>
            ) : (
              colaboradores.map((linha) => (
                <CartaoArrastavel
                  key={linha.colaboradorId}
                  linha={linha}
                  ativo={arrastando === linha.colaboradorId}
                  onInicio={setArrastando}
                />
              ))
            )}
          </div>
        </aside>

        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {grupos.map(({ turno, linhas }) => (
            <ColunaTurno
              key={turno.chave}
              turno={turno}
              linhas={linhas}
              arrastando={arrastando}
              onInicio={setArrastando}
              onSoltar={(alvo, evento) => void soltar(alvo, evento)}
            />
          ))}
        </div>
      </div>

      {previa ? (
        <ModalPreviaRodizio
          previa={previa}
          semanaAtual={escala.semana}
          salvando={salvando}
          erro={erro}
          onConfirmar={() => void confirmar()}
          onFechar={() => setPrevia(null)}
        />
      ) : null}
    </section>
  )
}

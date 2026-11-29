import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'

import { useAuth } from '@/auth/AuthContext'
import { api } from '@/lib/api'
import { AlertasVencimientoPanel } from './AlertasVencimientoPanel'
import { IndicadoresGeneralesPanel } from './IndicadoresGeneralesPanel'
import {
  useKpis,
  type Kpis,
  usePreferenciasDashboard,
  useGuardarPreferenciasDashboard,
  useRestablecerPreferenciasDashboard,
} from './api'
import PrediccionesDashboard from './PrediccionesDashboard'
import StockDashboard from './StockDashboard'

const API_URL = (
  import.meta.env.VITE_API_URL ??
  'http://localhost:3100/api'
).replace(/\/$/, '')

const ETIQUETAS_KPI: Record<string, string> = {
  productos_activos: 'Productos activos',
  ventas_mes_actual: 'Ventas del mes',
  alertas_activas: 'Alertas activas',
  alertas_criticas: 'Alertas críticas',
  stock_bajo: 'Stock bajo',
  ordenes_pendientes: 'Órdenes pendientes',
}

const INDICADORES: { clave: keyof Kpis; etiqueta: string }[] = [
  { clave: 'productos_activos', etiqueta: 'Productos activos' },
  { clave: 'ventas_mes_actual', etiqueta: 'Ventas del mes' },
  { clave: 'alertas_activas', etiqueta: 'Alertas activas' },
  { clave: 'alertas_criticas', etiqueta: 'Alertas críticas' },
  { clave: 'stock_bajo', etiqueta: 'Stock bajo' },
  { clave: 'ordenes_pendientes', etiqueta: 'Órdenes pendientes' },
]

const INDICADORES_PREDETERMINADOS = INDICADORES.map(
  (indicador) => indicador.clave
)

const PRIORIDADES = ['todas', 'critica', 'alta', 'media', 'baja'] as const
const CATEGORIAS = [
  'todas',
  'riesgo_vencimiento',
  'bajo_stock',
  'anomalia',
] as const

type Prioridad = (typeof PRIORIDADES)[number]
type Categoria = (typeof CATEGORIAS)[number]
type Filtros = { prioridad: Prioridad; categoria: Categoria }

type Alerta = {
  id: number | string
  tipo: string
  severidad: string
  mensaje: string
  estado: string
  fecha_creacion: string
  producto_id?: number | null
  datos_origen?: {
    codigo?: string
    nombre?: string
    stock_disponible?: number
    stock_minimo?: number
    faltante?: number
  } | null
}

const FILTROS_INICIALES: Filtros = {
  prioridad: 'todas',
  categoria: 'todas',
}

const ETIQUETAS_CATEGORIA: Record<string, string> = {
  riesgo_vencimiento: 'Riesgo de vencimiento',
  bajo_stock: 'Bajo stock',
  anomalia: 'Anomalía',
}

const ETIQUETAS_PRIORIDAD: Record<string, string> = {
  critica: 'Crítica',
  alta: 'Alta',
  media: 'Media',
  baja: 'Baja',
}

const ORDEN_PRIORIDAD: Record<string, number> = {
  critica: 0,
  alta: 1,
  media: 2,
  baja: 3,
}

function esPrioridad(valor: string): valor is Prioridad {
  return PRIORIDADES.some((prioridad) => prioridad === valor)
}

function esCategoria(valor: string): valor is Categoria {
  return CATEGORIAS.some((categoria) => categoria === valor)
}

function leerFiltrosGuardados(usuarioId: string): Filtros {
  try {
    const guardado = window.localStorage.getItem(
      `stockia:us30:filtros:${usuarioId}`,
    )
    if (!guardado) return FILTROS_INICIALES

    const valores = JSON.parse(guardado) as Partial<Filtros>
    const prioridad = valores.prioridad
    const categoria = valores.categoria
    return {
      prioridad: prioridad && esPrioridad(prioridad)
        ? prioridad
        : 'todas',
      categoria: categoria && esCategoria(categoria)
        ? categoria
        : 'todas',
    }
  } catch {
    return FILTROS_INICIALES
  }
}

function fechaLegible(fecha: string) {
  const instante = new Date(fecha)
  return Number.isNaN(instante.getTime())
    ? 'Fecha no disponible'
    : instante.toLocaleString('es-PE')
}

function clasePrioridad(prioridad: string) {
  switch (prioridad) {
    case 'critica':
      return 'border-red-200 bg-red-50 text-red-700'
    case 'alta':
      return 'border-orange-200 bg-orange-50 text-orange-700'
    case 'media':
      return 'border-amber-200 bg-amber-50 text-amber-800'
    default:
      return 'border-slate-200 bg-slate-50 text-slate-700'
  }
}

type FormatoReporte = 'pdf' | 'excel'

type Mensaje = {
  tipo: 'exito' | 'error'
  texto: string
}

export default function DashboardPage() {
  const { usuario, cargando: cargandoUsuario, tienePermiso } = useAuth()
  const puedeVerKpis = tienePermiso('ver_kpis')
  const puedeVerAlertas = tienePermiso('ver_alertas')
  const usuarioId = usuario ? String(usuario.id) : null
  const { data: kpis, isLoading: cargandoKpis, isError: errorKpis } =
    useKpis(puedeVerKpis)

  const [filtros, setFiltros] = useState<Filtros>(FILTROS_INICIALES)
  const [filtrosCargadosPara, setFiltrosCargadosPara] = useState<
    string | null
  >(null)

  useEffect(() => {
    if (!usuarioId) {
      setFiltros(FILTROS_INICIALES)
      setFiltrosCargadosPara(null)
      return
    }

    setFiltros(leerFiltrosGuardados(usuarioId))
    setFiltrosCargadosPara(usuarioId)
  }, [usuarioId])

  useEffect(() => {
    if (!usuarioId || filtrosCargadosPara !== usuarioId) return
    try {
      window.localStorage.setItem(
        `stockia:us30:filtros:${usuarioId}`,
        JSON.stringify(filtros),
      )
    } catch {
      // Filtrar sigue funcionando aunque el navegador bloquee el almacenamiento.
    }
  }, [filtros, filtrosCargadosPara, usuarioId])

  const {
    data: alertas,
    isLoading: cargandoAlertas,
    isError: errorAlertas,
    refetch: actualizarAlertas,
    isFetching: actualizandoAlertas,
  } = useQuery({
    queryKey: ['alertas', 'dashboard', 'us30', usuarioId],
    enabled: Boolean(usuarioId && puedeVerAlertas),
    queryFn: async () => {
      const respuesta = await api.get<{ data: Alerta[] }>('/alertas')
      return respuesta.data
    },
    staleTime: 15_000,
    refetchInterval: 30_000,
    refetchOnMount: 'always',
    retry: false,
  })

  const alertasActivas = useMemo(
    () =>
      (Array.isArray(alertas) ? alertas : []).filter(
        (alerta) => alerta.estado === 'nueva' || alerta.estado === 'vista',
      ),
    [alertas],
  )

  const alertasFiltradas = useMemo(
    () =>
      alertasActivas
        .filter(
          (alerta) =>
            (filtros.prioridad === 'todas' ||
              alerta.severidad === filtros.prioridad) &&
            (filtros.categoria === 'todas' ||
              alerta.tipo === filtros.categoria),
        )
        .sort((primera, segunda) => {
          const diferenciaPrioridad =
            (ORDEN_PRIORIDAD[primera.severidad] ?? 99) -
            (ORDEN_PRIORIDAD[segunda.severidad] ?? 99)

          if (diferenciaPrioridad !== 0) return diferenciaPrioridad
          const primeraFecha = Date.parse(primera.fecha_creacion) || 0
          const segundaFecha = Date.parse(segunda.fecha_creacion) || 0
          return segundaFecha - primeraFecha
        }),
    [alertasActivas, filtros],
  )

  const filtrosAplicados =
    filtros.prioridad !== 'todas' || filtros.categoria !== 'todas'

  const alertasBajoStock = useMemo(
    () => alertasActivas.filter((alerta) => alerta.tipo === 'bajo_stock'),
    [alertasActivas],
  )

  const [periodo, setPeriodo] = useState('7')
  const [descargando, setDescargando] =
    useState<FormatoReporte | null>(null)
  const [mensaje, setMensaje] = useState<Mensaje | null>(null)

  async function descargarReporte(formato: FormatoReporte) {
    if (descargando) return

    setDescargando(formato)
    setMensaje(null)

    try {
      const ruta =
        `/reportes/exportar?formato=${formato}` +
        `&dias=${periodo}`

      const solicitar = () =>
        fetch(`${API_URL}${ruta}`, {
          method: 'GET',
          credentials: 'include',
        })

      let respuesta = await solicitar()

      // Renovar la sesión una vez si el token expiró.
      if (respuesta.status === 401) {
        const renovacion = await fetch(
          `${API_URL}/auth/refresh`,
          {
            method: 'POST',
            credentials: 'include',
            headers: {
              'Content-Type': 'application/json',
            },
          }
        )

        if (renovacion.ok) {
          respuesta = await solicitar()
        }
      }

      if (!respuesta.ok) {
        const cuerpo = await respuesta
          .json()
          .catch(() => null)

        let detalle = 'No se pudo generar el reporte.'

        if (
          cuerpo &&
          typeof cuerpo.error === 'string'
        ) {
          detalle = cuerpo.error
        } else if (
          cuerpo &&
          typeof cuerpo.message === 'string'
        ) {
          detalle = cuerpo.message
        }

        if (respuesta.status === 401) {
          detalle =
            'Tu sesión ha expirado. Inicia sesión nuevamente.'
        }

        if (respuesta.status === 403) {
          detalle =
            'Tu usuario no tiene permiso para exportar reportes.'
        }

        throw new Error(detalle)
      }

      const archivo = await respuesta.blob()

      if (archivo.size === 0) {
        throw new Error(
          'El servidor devolvió un archivo vacío.'
        )
      }

      const primerosBytes = new Uint8Array(
        await archivo.slice(0, 5).arrayBuffer()
      )

      const archivoValido =
        formato === 'pdf'
          ? String.fromCharCode(...primerosBytes) ===
            '%PDF-'
          : primerosBytes[0] === 80 &&
            primerosBytes[1] === 75

      if (!archivoValido) {
        throw new Error(
          'El servidor devolvió un archivo con formato incorrecto.'
        )
      }

      const extension =
        formato === 'pdf' ? 'pdf' : 'xlsx'

      const nombre =
        `StockIA_Reporte_${periodo}_dias.${extension}`

      const url = URL.createObjectURL(archivo)

      const enlace = document.createElement('a')
      enlace.href = url
      enlace.download = nombre

      document.body.appendChild(enlace)
      enlace.click()
      enlace.remove()

      setTimeout(() => {
        URL.revokeObjectURL(url)
      }, 30000)

      setMensaje({
        tipo: 'exito',
        texto:
          `Se inició la descarga de ${nombre}. ` +
          'Revisa el archivo descargado.',
      })
    } catch (error) {
      setMensaje({
        tipo: 'error',
        texto:
          error instanceof Error
            ? error.message
            : 'Ocurrió un error inesperado.',
      })
    } finally {
      setDescargando(null)
    }
  }

  const {
    data: preferencias,
    isLoading: cargandoPreferencias,
    isError: errorPreferencias,
    refetch,
  } = usePreferenciasDashboard(puedeVerKpis ? usuario?.id : undefined)
  const guardarPreferenciasMutation = useGuardarPreferenciasDashboard()
  const restablecerPreferenciasMutation = useRestablecerPreferenciasDashboard()

  const [indicadoresSeleccionados, setIndicadoresSeleccionados] =
    useState<(keyof Kpis)[]>(INDICADORES_PREDETERMINADOS)

  const [guardando, setGuardando] = useState(false)
  const [mensajePreferencias, setMensajePreferencias] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (preferencias?.valor?.indicadores) {
      const indicadoresValidos = preferencias.valor.indicadores.filter(
        (clave): clave is keyof Kpis =>
          INDICADORES.some((indicador) => indicador.clave === clave)
      )

      setIndicadoresSeleccionados(
        indicadoresValidos.length > 0
          ? indicadoresValidos
          : INDICADORES_PREDETERMINADOS
      )
    } else if (!cargandoPreferencias) {
      setIndicadoresSeleccionados(INDICADORES_PREDETERMINADOS)
    }
  }, [preferencias, cargandoPreferencias])

  function cambiarIndicador(clave: keyof Kpis) {
    setIndicadoresSeleccionados((actuales) =>
      actuales.includes(clave)
        ? actuales.filter((indicador) => indicador !== clave)
        : [...actuales, clave]
    )

    setMensajePreferencias('')
    setError('')
  }

  async function guardarPreferencias() {
    if (indicadoresSeleccionados.length === 0) {
      setError('Debe seleccionar al menos un indicador.')
      return
    }

    setGuardando(true)
    setMensajePreferencias('')
    setError('')

    try {
      await guardarPreferenciasMutation.mutateAsync(indicadoresSeleccionados)
      await refetch()

      setMensajePreferencias('Preferencias guardadas correctamente.')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudieron guardar las preferencias.'
      )
    } finally {
      setGuardando(false)
    }
  }

  async function restablecerPreferencias() {
    setGuardando(true)
    setMensajePreferencias('')
    setError('')

    try {
      await restablecerPreferenciasMutation.mutateAsync()
      setIndicadoresSeleccionados(INDICADORES_PREDETERMINADOS)

      await refetch()

      setMensajePreferencias('Se restablecieron los indicadores predeterminados.')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo restablecer la configuración.'
      )
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className="space-y-6">

      {/* Encabezado del dashboard */}
      <div>
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Indicadores operativos del inventario.
        </p>
      </div>

      {puedeVerKpis && cargandoKpis && (
        <p className="text-muted-foreground">Cargando indicadores...</p>
      )}
      {puedeVerKpis && errorKpis && (
        <p className="text-destructive">
          No se pudieron cargar los indicadores.
        </p>
      )}
      {puedeVerKpis && kpis && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {Object.entries(kpis)
            .filter(([clave]) =>
              INDICADORES.some(
                (indicador) =>
                  indicador.clave === clave &&
                  indicadoresSeleccionados.includes(indicador.clave),
              ),
            )
            .map(([clave, valor]) => (
            <div key={clave} className="rounded-xl border bg-white p-4">
              <p className="text-sm text-muted-foreground">
                {ETIQUETAS_KPI[clave] ?? clave.replaceAll('_', ' ')}
              </p>
              <p className="mt-2 text-2xl font-semibold">{valor}</p>
            </div>
          ))}
        </div>
      )}
      {puedeVerKpis && <IndicadoresGeneralesPanel />}
      {puedeVerAlertas && (
        <section
          className="space-y-5 rounded-xl border bg-white p-5"
          aria-labelledby="alertas-titulo"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="alertas-titulo" className="text-lg font-semibold">
                Alertas del inventario
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Filtra las alertas activas y revisa primero las de mayor
                urgencia.
              </p>
            </div>
            <button
              type="button"
              className="rounded-lg border px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-50"
              onClick={() => void actualizarAlertas()}
              disabled={!usuarioId || actualizandoAlertas}
            >
              {actualizandoAlertas ? 'Actualizando...' : 'Actualizar alertas'}
            </button>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-44 flex-1 space-y-1 sm:flex-none">
              <label
                htmlFor="us30-prioridad"
                className="block text-sm font-medium"
              >
                Prioridad
              </label>
              <select
                id="us30-prioridad"
                className="w-full rounded-lg border bg-white px-3 py-2 text-sm"
                value={filtros.prioridad}
                onChange={(evento) => {
                  const prioridad = evento.target.value
                  if (esPrioridad(prioridad)) {
                    setFiltros((actual) => ({ ...actual, prioridad }))
                  }
                }}
                disabled={cargandoUsuario}
              >
                <option value="todas">Todas las prioridades</option>
                <option value="critica">Crítica</option>
                <option value="alta">Alta</option>
                <option value="media">Media</option>
                <option value="baja">Baja</option>
              </select>
            </div>

            <div className="min-w-48 flex-1 space-y-1 sm:flex-none">
              <label
                htmlFor="us30-categoria"
                className="block text-sm font-medium"
              >
                Categoría
              </label>
              <select
                id="us30-categoria"
                className="w-full rounded-lg border bg-white px-3 py-2 text-sm"
                value={filtros.categoria}
                onChange={(evento) => {
                  const categoria = evento.target.value
                  if (esCategoria(categoria)) {
                    setFiltros((actual) => ({ ...actual, categoria }))
                  }
                }}
                disabled={cargandoUsuario}
              >
                <option value="todas">Todas las categorías</option>
                <option value="riesgo_vencimiento">
                  Riesgo de vencimiento
                </option>
                <option value="bajo_stock">Bajo stock</option>
                <option value="anomalia">Anomalía</option>
              </select>
            </div>

            {filtrosAplicados && (
              <button
                type="button"
                className="rounded-lg border px-3 py-2 text-sm hover:bg-slate-50"
                onClick={() => setFiltros(FILTROS_INICIALES)}
              >
                Limpiar filtros
              </button>
            )}
          </div>

          <p className="text-xs text-muted-foreground" aria-live="polite">
            Ordenadas de mayor a menor urgencia. Se consultan nuevas alertas
            cada 30 segundos.
            {usuarioId && filtrosCargadosPara === usuarioId
              ? ' Los filtros se recuerdan para tu usuario en este navegador.'
              : ''}
          </p>

          {cargandoUsuario && (
            <p className="text-sm text-muted-foreground">
              Verificando usuario...
            </p>
          )}
          {usuarioId && cargandoAlertas && (
            <p className="text-sm text-muted-foreground">
              Cargando alertas...
            </p>
          )}
          {usuarioId && errorAlertas && (
            <p className="text-sm text-destructive">
              No se pudieron cargar las alertas.
            </p>
          )}

          {usuarioId && !cargandoAlertas && !errorAlertas && (
            <>
              <p className="text-sm text-muted-foreground">
                {alertasFiltradas.length} de {alertasActivas.length} alertas
                activas
              </p>

              {alertasActivas.length === 0 ? (
                <div className="rounded-lg border bg-slate-50 p-4 text-sm text-muted-foreground">
                  No hay alertas activas para mostrar.
                </div>
              ) : alertasFiltradas.length === 0 ? (
                <div
                  className="rounded-lg border bg-amber-50 p-4 text-sm text-amber-800"
                  role="status"
                >
                  No hay resultados para los filtros seleccionados.
                </div>
              ) : (
                <ul className="space-y-3">
                  {alertasFiltradas.map((alerta) => (
                    <li
                      key={String(alerta.id)}
                      className="rounded-lg border p-4"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${clasePrioridad(alerta.severidad)}`}
                        >
                          {ETIQUETAS_PRIORIDAD[alerta.severidad] ??
                            alerta.severidad}
                        </span>
                        <span className="text-sm font-medium">
                          {ETIQUETAS_CATEGORIA[alerta.tipo] ?? alerta.tipo}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          Estado: {alerta.estado === 'nueva' ? 'Nueva' : 'Vista'}
                        </span>
                      </div>
                      <p className="mt-2 text-sm">{alerta.mensaje}</p>
                      <p className="mt-2 text-xs text-muted-foreground">
                        {fechaLegible(alerta.fecha_creacion)}
                        {alerta.producto_id != null
                          ? ` · Producto #${alerta.producto_id}`
                          : ''}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </section>
      )}

      {puedeVerAlertas && <AlertasVencimientoPanel />}
      {puedeVerKpis && (
        <section
          aria-label="Predicciones de demanda"
          className="space-y-4"
        >
          <PrediccionesDashboard />
        </section>
      )}
      {puedeVerKpis && <StockDashboard />}
      {puedeVerAlertas && (
        <section className="rounded-xl border bg-white p-4">
          <h2 className="font-semibold">Alertas de bajo stock</h2>
          {usuarioId && !cargandoAlertas && !errorAlertas && alertasBajoStock.length === 0 && (
            <p className="mt-2 text-sm text-muted-foreground">No hay productos por debajo del stock mínimo.</p>
          )}
          {usuarioId && alertasBajoStock.length > 0 && (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="p-2">Producto</th>
                    <th className="p-2">Stock</th>
                    <th className="p-2">Mínimo</th>
                    <th className="p-2">Faltan</th>
                    <th className="p-2">Severidad</th>
                  </tr>
                </thead>
                <tbody>
                  {alertasBajoStock.map((alerta) => (
                    <tr key={alerta.id} className="border-b last:border-0">
                      <td className="p-2">{alerta.datos_origen?.nombre ?? alerta.mensaje}</td>
                      <td className="p-2">{alerta.datos_origen?.stock_disponible ?? '-'}</td>
                      <td className="p-2">{alerta.datos_origen?.stock_minimo ?? '-'}</td>
                      <td className="p-2">{alerta.datos_origen?.faltante ?? '-'}</td>
                      <td className="p-2 capitalize">{alerta.severidad}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
      <section className="rounded-xl border bg-white p-6">
        <div>
          <h2 className="text-xl font-semibold">
            Exportar reportes
          </h2>

          <p className="mt-2 text-sm text-muted-foreground">
            Descarga información del inventario,
            predicciones y alertas vigentes.
          </p>
        </div>

        <div className="mt-6 max-w-sm">
          <label
            htmlFor="periodo-reporte"
            className="mb-2 block text-sm font-medium"
          >
            Seleccionar periodo
          </label>

          <select
            id="periodo-reporte"
            value={periodo}
            disabled={descargando !== null}
            onChange={(evento) => {
              setPeriodo(evento.target.value)
              setMensaje(null)
            }}
            className="w-full rounded-lg border bg-white px-4 py-3 text-sm"
          >
            <option value="7">Próximos 7 días</option>
            <option value="14">Próximos 14 días</option>
            <option value="30">Próximos 30 días</option>
          </select>
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => descargarReporte('pdf')}
            disabled={descargando !== null}
            className="rounded-lg bg-red-600 px-5 py-3 text-sm font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {descargando === 'pdf'
              ? 'Generando PDF...'
              : 'Descargar PDF'}
          </button>

          <button
            type="button"
            onClick={() => descargarReporte('excel')}
            disabled={descargando !== null}
            className="rounded-lg bg-green-700 px-5 py-3 text-sm font-medium text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {descargando === 'excel'
              ? 'Generando Excel...'
              : 'Descargar Excel'}
          </button>
        </div>

        {mensaje && (
          <div
            role="status"
            aria-live="polite"
            className={
              mensaje.tipo === 'exito'
                ? 'mt-5 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800'
                : 'mt-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800'
            }
          >
            {mensaje.texto}
          </div>
        )}

        <div className="mt-6 border-t pt-4">
          <p className="text-sm font-medium">
            Contenido del reporte
          </p>

          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg bg-gray-50 p-3 text-sm">
              Inventario
            </div>

            <div className="rounded-lg bg-gray-50 p-3 text-sm">
              Predicciones
            </div>

            <div className="rounded-lg bg-gray-50 p-3 text-sm">
              Alertas vigentes
            </div>
          </div>
        </div>
      </section>

      {puedeVerKpis && (
        <section className="space-y-4 rounded-xl border bg-white p-5">

        <div>
          <h2 className="text-lg font-semibold">
            Preferencias de visualización
          </h2>

          <p className="mt-1 text-sm text-muted-foreground">
            Seleccione los indicadores que desea visualizar
            en su dashboard.
          </p>
        </div>

        {cargandoPreferencias ? (
          <p className="text-sm text-muted-foreground">
            Cargando preferencias...
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">

            {INDICADORES.map((indicador) => (
              <label
                key={indicador.clave}
                className="flex cursor-pointer items-center gap-3 rounded-lg border p-3 hover:bg-gray-50"
              >
                <input
                  type="checkbox"
                  checked={indicadoresSeleccionados.includes(
                    indicador.clave
                  )}
                  onChange={() => cambiarIndicador(indicador.clave)}
                  disabled={guardando}
                  className="h-4 w-4 accent-green-700"
                />

                <span className="text-sm font-medium">
                  {indicador.etiqueta}
                </span>
              </label>
            ))}

          </div>
        )}

        {/* Acciones de configuración */}
        <div className="flex flex-wrap gap-3">

          <button
            type="button"
            onClick={() => void guardarPreferencias()}
            disabled={
              guardando ||
              cargandoPreferencias ||
              indicadoresSeleccionados.length === 0
            }
            className="rounded-md bg-green-800 px-4 py-2 text-sm font-medium text-white hover:bg-green-900 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {guardando ? 'Procesando...' : 'Guardar preferencias'}
          </button>

          <button
            type="button"
            onClick={() => void restablecerPreferencias()}
            disabled={guardando || cargandoPreferencias}
            className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Restablecer valores por defecto
          </button>

        </div>

        {/* Confirmación de operaciones */}
        {mensajePreferencias && (
          <p role="status" className="text-sm text-green-700">
            ✓ {mensajePreferencias}
          </p>
        )}

        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}

        {errorPreferencias && (
          <p role="alert" className="text-sm text-red-600">
            No se pudieron recuperar las preferencias guardadas.
          </p>
        )}

        </section>
      )}
    </div>
  )
}
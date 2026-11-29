import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useAuth } from '@/auth/AuthContext'
import { api } from '@/lib/api'

export interface Kpis {
  productos_activos: number
  ventas_mes_actual: number
  alertas_activas: number
  alertas_criticas: number
  stock_bajo: number
  ordenes_pendientes: number
}

export type IndicadoresInicio = Partial<Record<
  'productos_activos' | 'ventas_mes_actual' | 'alertas_activas' | 'alertas_criticas' | 'stock_bajo' | 'ordenes_pendientes',
  number
>>

export interface AlertaInicio {
  id: number
  tipo: string
  severidad: string
  mensaje: string
  estado: string
  fecha_creacion: string
  producto_id?: number | null
}

export interface PrediccionRelevante {
  producto_id: number
  codigo: string
  nombre: string
  horizonte_dias: number
  demanda_estimada: number
  stock_disponible: number
  faltante: number
  tendencia: string | null
}

export interface ResumenInicio {
  generado_en: string
  alertas_recientes: AlertaInicio[]
  predicciones_relevantes: PrediccionRelevante[]
  kpis: IndicadoresInicio
  hay_novedades: boolean
}

export function useKpis(habilitado = true) {
  return useQuery({
    queryKey: ['reportes', 'kpis'],
    enabled: habilitado,
    refetchInterval: 30000,
    queryFn: async () => {
      const respuesta = await api.get<{ data: Kpis }>('/reportes/kpis')
      return respuesta.data
    },
  })
}

export function useResumenInicio() {
  const { usuario } = useAuth()
  return useQuery({
    queryKey: ['reportes', 'inicio', usuario?.id ?? null],
    enabled: Boolean(usuario),
    staleTime: 0,
    refetchOnMount: 'always',
    refetchInterval: 30000,
    queryFn: async () => {
      const respuesta = await api.get<{ data: ResumenInicio }>('/reportes/inicio')
      return respuesta.data
    },
  })
}

export interface AlertaDashboard {
  id: number
  tipo: string
  severidad: string
  mensaje: string
  estado: string
  fecha_creacion: string
  producto_id: number | null
  datos_origen?: { nombre?: string }
}

export function useAlertasDashboard(habilitado = true) {
  return useQuery({
    queryKey: ['dashboard', 'alertas'],
    enabled: habilitado,
    refetchInterval: 30000,
    queryFn: async () => {
      const respuesta = await api.get<{ data: AlertaDashboard[] }>('/alertas')
      return respuesta.data
    },
  })
}

export interface RespuestaAlertasPaginadas {
  data: AlertaDashboard[]
  paginacion: {
    pagina: number
    limite: number
    total: number
    totalPaginas: number
  }
}

export function useAlertasPaginadas(
  pagina: number,
  filtro: string,
  habilitado = true,
) {
  return useQuery({
    queryKey: ['dashboard', 'alertas', 'paginadas', pagina, filtro],
    enabled: habilitado,
    refetchInterval: 30000,
    queryFn: () => {
      const severidad = filtro === 'todas' ? '' : `&severidad=${filtro}`
      return api.get<RespuestaAlertasPaginadas>(
        `/alertas?pagina=${pagina}&estado=nueva,vista${severidad}`,
      )
    },
  })
}

export interface AlertaBajoStock {
  id: number
  mensaje: string
  severidad: string
  estado: string
  fecha_creacion: string
  datos_origen?: {
    codigo?: string
    nombre?: string
    stock_disponible?: number
    stock_minimo?: number
    faltante?: number
  } | null
}

export function useAlertasBajoStock(habilitado: boolean) {
  return useQuery({
    queryKey: ['alertas', 'bajo-stock'],
    enabled: habilitado,
    refetchInterval: 30000,
    queryFn: async () => {
      const respuesta = await api.get<{ data: AlertaBajoStock[] }>('/alertas?tipo=bajo_stock')
      return respuesta.data.filter((a) => a.estado === 'nueva' || a.estado === 'vista')
    },
  })
}

export const CLAVE_PREFERENCIA_DASHBOARD = 'dashboard_kpis'

export interface ValorPreferenciaDashboard {
  indicadores: (keyof Kpis)[]
}

export interface PreferenciaDashboard {
  id: number
  usuario_id: number
  clave: string
  valor: ValorPreferenciaDashboard
  fecha_actualizacion: string
}

interface RespuestaPreferencias {
  data: PreferenciaDashboard[]
}

interface RespuestaPreferencia {
  message?: string
  data: PreferenciaDashboard
}

interface RespuestaOperacion {
  message: string
}

export async function obtenerPreferenciasDashboard() {
  const respuesta = await api.get<RespuestaPreferencias>('/preferencias')
  return respuesta.data.find((preferencia) => preferencia.clave === CLAVE_PREFERENCIA_DASHBOARD)
}

export function usePreferenciasDashboard(usuarioId?: number) {
  return useQuery({
    queryKey: ['preferencias-dashboard', usuarioId],
    enabled: Boolean(usuarioId),
    queryFn: obtenerPreferenciasDashboard,
  })
}

export async function guardarPreferenciasDashboard(indicadores: (keyof Kpis)[]) {
  const respuesta = await api.post<RespuestaPreferencia>('/preferencias', {
    clave: CLAVE_PREFERENCIA_DASHBOARD,
    valor: { indicadores },
  })
  return respuesta.data
}

export function useGuardarPreferenciasDashboard() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: guardarPreferenciasDashboard,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['preferencias-dashboard'] }),
  })
}

export async function restablecerPreferenciasDashboard() {
  return api.del<RespuestaOperacion>(`/preferencias/${CLAVE_PREFERENCIA_DASHBOARD}`)
}

export function useRestablecerPreferenciasDashboard() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: restablecerPreferenciasDashboard,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['preferencias-dashboard'] }),
  })
}

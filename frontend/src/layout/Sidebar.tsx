import { NavLink } from 'react-router'
import {
  Home, LayoutDashboard, Package, Boxes, ShoppingCart,
  TrendingUp, Scale, Brain, Settings, Users, ScrollText, History, AlertTriangle, ReceiptText, Contact, ClipboardList
} from 'lucide-react'

import { cn } from '@/lib/utils'
import { useAuth, type PermisoCodigo } from '@/auth/AuthContext'

// Coincide 1 a 1 con las 11 pantallas del prototipo de Figma (ProyectoHU),
// mÃ¡s Kardex, que no estaba en el prototipo original pero se sumÃ³ como
// pantalla propia a pedido de Alfredo.
export const NAV: { to: string; label: string; icon: typeof Home; fin?: boolean; permiso?: PermisoCodigo }[] = [
  { to: '/', label: 'Inicio', icon: Home, fin: true },
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, permiso: 'ver_kpis' },
  { to: '/productos', label: 'Productos', icon: Package, permiso: 'gestionar_productos' },
  { to: '/inventario', label: 'Lotes e inventario', icon: Boxes, permiso: 'gestionar_inventario' },
  { to: '/reabastecimiento', label: 'Reabastecimiento', icon: ClipboardList, permiso: 'gestionar_reabastecimiento' },
  { to: '/kardex', label: 'Kardex', icon: History, permiso: 'gestionar_inventario' },
  { to: '/ventas', label: 'Ventas', icon: ShoppingCart, permiso: 'gestionar_ventas' },
  { to: '/operaciones', label: 'Operaciones', icon: ReceiptText, permiso: 'gestionar_ventas' },
  { to: '/comprobantes', label: 'Comprobantes', icon: ReceiptText, permiso: 'gestionar_ventas' },
  { to: '/clientes', label: 'Clientes', icon: Contact, permiso: 'gestionar_ventas' },
  { to: '/prediccion', label: 'Predicción y riesgo', icon: TrendingUp, permiso: 'ver_kpis' },
  { to: '/prediccion/historico', label: 'Predicción vs ventas', icon: Scale, permiso: 'ver_kpis' },
  { to: '/riesgo-vencimiento', label: 'Riesgo de vencimiento', icon: AlertTriangle, permiso: 'ver_alertas' },
  { to: '/modelo-ml', label: 'Modelo ML', icon: Brain, permiso: 'ver_kpis' },
  { to: '/configuracion', label: 'Configuración', icon: Settings, permiso: 'configurar_umbrales' },
  { to: '/usuarios', label: 'Usuarios', icon: Users, permiso: 'gestionar_usuarios' },
  { to: '/auditoria', label: 'Auditoría', icon: ScrollText, permiso: 'ver_auditoria' },
]

interface SidebarProps {
  mobileOpen: boolean
  onNavigate: () => void
}

export function Sidebar({ mobileOpen, onNavigate }: SidebarProps) {
  const { usuario, tienePermiso } = useAuth()

  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-50 flex h-dvh w-64 shrink-0 flex-col bg-sidebar text-sidebar-foreground transition-transform duration-200 md:static md:z-auto md:translate-x-0',
        mobileOpen
          ? 'visible translate-x-0'
          : 'invisible -translate-x-full md:visible',
      )}
    >
      <div className="flex items-center gap-2 px-5 py-5">
        <img src="/logo_vlag.png" alt="Logo VLAG" className="size-7 object-contain" />
        <span className="text-base font-semibold">StockIA</span>
      </div>

      <nav aria-label="Menú principal" className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-3">
        {NAV.filter(({ to, permiso }) =>
          to === '/dashboard'
            ? tienePermiso('ver_kpis') || tienePermiso('ver_alertas')
            : !permiso || tienePermiso(permiso)
        ).map(({ to, label, icon: Icon, fin }) => (
          <NavLink
            key={to}
            to={to}
            end={fin}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors',
                isActive
                  ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium'
                  : 'text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground',
              )
            }
          >
            <Icon className="size-4 shrink-0" />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="flex items-center gap-3 border-t border-sidebar-border px-5 py-4">
        <span className="grid size-8 place-items-center rounded-full bg-secondary text-sm font-semibold text-secondary-foreground">
          <img src="/usericon.png" alt="Usuario" className="size-8 rounded-full object-cover" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{usuario?.nombres} {usuario?.apellidos}</p>
          <p className="truncate text-xs text-sidebar-foreground/60">{usuario?.rol_nombre}</p>
        </div>
      </div>
    </aside>
  )
}
import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router'

import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'
import { useInventarioRealtime } from '@/lib/socket'

// El título del topbar sale de la misma ruta activa, así ninguna página
// tiene que repetirlo a mano.
const TITULOS: Record<string, string> = {
  '/': 'Inicio',
  '/dashboard': 'Dashboard',
  '/productos': 'Productos',
  '/inventario': 'Lotes e inventario',
  '/kardex': 'Kardex',
  '/ventas': 'Ventas',
  '/prediccion': 'Predicción y riesgo',
  '/riesgo-vencimiento': 'Riesgo de vencimiento',
  '/operaciones': 'Operaciones',
  '/comprobantes': 'Comprobantes',
  '/clientes': 'Clientes',
  '/modelo-ml': 'Modelo ML',
  '/configuracion': 'Configuración',
  '/usuarios': 'Usuarios',
  '/auditoria': 'Auditoría',
  '/cambiar-contrasena': 'Cambiar contraseña',
}

export function AppShell() {
  useInventarioRealtime()
  const { pathname } = useLocation()
  const [menuMovilAbierto, setMenuMovilAbierto] = useState(false)
  const titulo = TITULOS[pathname] ?? 'StockIA'

  useEffect(() => {
    setMenuMovilAbierto(false)
  }, [pathname])

  return (
    <div className="flex h-dvh overflow-hidden">
      <Sidebar
        mobileOpen={menuMovilAbierto}
        onNavigate={() => setMenuMovilAbierto(false)}
      />
      {menuMovilAbierto && (
        <button
          type="button"
          aria-label="Cerrar menú"
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
          onClick={() => setMenuMovilAbierto(false)}
        />
      )}
      <div className="flex flex-1 flex-col overflow-hidden">
        <Topbar
          titulo={titulo}
          onMenuClick={() => setMenuMovilAbierto(true)}
        />
        <main className="min-h-0 flex-1 overflow-y-auto bg-muted/30 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

import { KeyRound, Search, LogOut, Menu } from 'lucide-react'
import { Link } from 'react-router'

import { NotificacionesMenu } from './NotificacionesMenu'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
//import { Button } from '@/components/ui/button'
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import { useAuth } from '@/auth/AuthContext'

export function Topbar({
  titulo,
  onMenuClick,
}: {
  titulo: string
  onMenuClick: () => void
}) {
  const { usuario, cerrarSesion } = useAuth()

  return (
    <header className="flex min-h-16 shrink-0 items-center justify-between gap-2 border-b bg-background px-3 sm:px-6">
      <div className="flex min-w-0 items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="shrink-0 md:hidden"
          aria-label="Abrir menú"
          onClick={onMenuClick}
        >
          <Menu className="size-5" />
        </Button>
        <div className="min-w-0">
          <h1 className="truncate text-base font-semibold sm:text-lg">{titulo}</h1>
          <p className="hidden truncate text-xs text-muted-foreground sm:block">
          Bienvenido, {usuario?.nombres ?? 'usuario'} · Rol: {usuario?.rol_nombre ?? usuario?.rol ?? 'sin rol'}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <div className="relative hidden sm:block">
          <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Buscar producto…" className="w-64 pl-8" />
        </div>

        <NotificacionesMenu />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="grid size-8 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
              <img src="/usericon.png" alt="Usuario" className="size-8 rounded-full object-cover" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <div className="px-2 py-1.5">
              <p className="text-sm font-medium">{usuario?.nombres} {usuario?.apellidos}</p>
              <p className="text-xs text-muted-foreground">{usuario?.email}</p>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link to="/cambiar-contrasena"><KeyRound /> Cambiar contraseña</Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={cerrarSesion}>
              <LogOut /> Cerrar sesión
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}

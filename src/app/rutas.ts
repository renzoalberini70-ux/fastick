import type { Rol } from '@/types'

/** Pantalla de inicio según el rol del usuario logueado. */
export function rutaInicial(rol: Rol): string {
  switch (rol) {
    case 'SUPERADMIN':
      return '/admin'
    case 'VENDEDOR':
      return '/vendedor'
    case 'PRODUCTORA':
      return '/panel/eventos'
  }
}

/** Página "Mi cuenta" del panel que corresponde al rol. */
export function rutaCuenta(rol: Rol): string {
  switch (rol) {
    case 'SUPERADMIN':
      return '/admin/cuenta'
    case 'VENDEDOR':
      return '/vendedor/cuenta'
    case 'PRODUCTORA':
      return '/panel/cuenta'
  }
}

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
    case 'ESCANER':
      return '/escaner'
  }
}

/** Página "Mi cuenta" del panel que corresponde al rol. El escáner no tiene: solo escanea. */
export function rutaCuenta(rol: Rol): string {
  switch (rol) {
    case 'SUPERADMIN':
      return '/admin/cuenta'
    case 'VENDEDOR':
      return '/vendedor/cuenta'
    case 'PRODUCTORA':
      return '/panel/cuenta'
    case 'ESCANER':
      return '/escaner'
  }
}

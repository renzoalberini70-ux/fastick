import { Link } from 'react-router'
import { useAuth } from '@/app/auth-context'

/** Link para que un vendedor o escáner registre su propia productora con la misma cuenta. */
export function SumarProductora() {
  const { profile } = useAuth()
  if (profile?.rol !== 'VENDEDOR' && profile?.rol !== 'ESCANER') return null
  return (
    <p className="pt-4 text-center text-sm text-muted-foreground">
      ¿Producís tus propios eventos?{' '}
      <Link to="/registro/google" className="font-medium text-foreground underline underline-offset-4">
        Registrá tu productora con esta cuenta
      </Link>
    </p>
  )
}

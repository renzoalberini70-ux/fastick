import type { ComponentProps } from 'react'
import type { VariantProps } from 'class-variance-authority'
import { Link } from 'react-router'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type Props = ComponentProps<typeof Link> & VariantProps<typeof buttonVariants>

/** Link de React Router con estilo de botón (semánticamente sigue siendo un link). */
export function ButtonLink({ className, variant, size, ...props }: Props) {
  return <Link className={cn(buttonVariants({ variant, size }), className)} {...props} />
}

import { useEffect, type ReactNode } from 'react'
import { PublicFooter } from '@/components/public/PublicFooter'
import { PublicHeader } from '@/components/public/PublicHeader'

const ACTUALIZADA = '17 de noviembre de 2026'

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="font-heading text-xl font-bold tracking-tight sm:text-2xl">{titulo}</h2>
      <div className="mt-3 space-y-3 text-[15px] leading-relaxed text-muted-foreground [&_strong]:font-semibold [&_strong]:text-foreground">{children}</div>
    </section>
  )
}

/** /privacidad — política de privacidad (también la pide Google para el login con Google). */
export function PrivacidadPage() {
  useEffect(() => {
    document.title = 'Política de privacidad · FastTick'
  }, [])

  return (
    <div className="min-h-screen bg-background">
      <PublicHeader />
      <main className="mx-auto max-w-3xl px-4 pt-28 pb-20 sm:px-5">
        <p className="text-xs font-semibold tracking-[0.18em] text-uv uppercase">Legal</p>
        <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-[-0.03em] sm:text-5xl">Política de privacidad</h1>
        <p className="mt-3 text-sm text-muted-foreground">Última actualización: {ACTUALIZADA}</p>

        <p className="mt-8 text-[15px] leading-relaxed text-muted-foreground">
          FastTick es una plataforma para vender y controlar entradas con QR. Acá contamos qué datos guardamos, para qué los usamos y qué podés hacer con ellos.
          Pedimos solo lo necesario para que la compra y el ingreso al evento funcionen.
        </p>

        <Seccion titulo="Qué datos guardamos">
          <p>
            <strong>Si comprás entradas:</strong> tu email, el evento, la cantidad, el monto y el estado del pago. No necesitás crear una cuenta. Los datos de
            tu tarjeta o medio de pago los maneja Mercado Pago: FastTick nunca los ve ni los guarda.
          </p>
          <p>
            <strong>Si sos productora:</strong> el nombre de tu productora, tu email, tus eventos, tus ventas y tu saldo de créditos. Tu contraseña la
            administra nuestro proveedor de autenticación y se guarda cifrada; nosotros no podemos verla.
          </p>
          <p>
            <strong>Si sos vendedor o personal de escaneo:</strong> cuando entrás con Google recibimos tu nombre, tu email y tu foto de perfil de Google.
            No accedemos a tus contactos, correos, archivos ni a ningún otro dato de tu cuenta de Google. Guardamos también las ventas que cargás y las
            entradas que escaneás.
          </p>
        </Seccion>

        <Seccion titulo="Para qué los usamos">
          <p>Para generar y enviarte tus entradas, validar los QR en la puerta, mostrarle a cada productora las ventas de sus eventos, verificar las invitaciones de vendedores y personal de escaneo, y prevenir fraudes.</p>
          <p>No vendemos tus datos ni los usamos para publicidad.</p>
        </Seccion>

        <Seccion titulo="Con quién los compartimos">
          <p>
            <strong>Con la productora del evento:</strong> ve el email y los datos de las compras de sus propios eventos, para poder organizar el ingreso y
            atender consultas.
          </p>
          <p>
            <strong>Con los servicios que hacen funcionar FastTick:</strong> Supabase (base de datos y autenticación), Cloudflare (alojamiento de la web),
            Mercado Pago (pagos) y el proveedor de envío de emails. Cada uno procesa los datos solo para prestar su servicio.
          </p>
        </Seccion>

        <Seccion titulo="Cookies y almacenamiento">
          <p>Usamos el almacenamiento del navegador solo para mantener tu sesión iniciada. No usamos cookies de publicidad ni de seguimiento.</p>
        </Seccion>

        <Seccion titulo="Cuánto tiempo los guardamos">
          <p>Guardamos los datos de compras y entradas mientras sean necesarios para el evento, para resolver reclamos y para cumplir obligaciones legales o contables.</p>
        </Seccion>

        <Seccion titulo="Tus derechos">
          <p>
            Podés pedir ver, corregir o borrar tus datos en cualquier momento. Si tenés cuenta, podés cambiar tu nombre desde <strong>Mi cuenta</strong>. Para
            cualquier otro pedido, respondé cualquier email que te hayamos enviado o contactá a la productora de tu evento.
          </p>
          <p>
            En Argentina, la Agencia de Acceso a la Información Pública es el organismo de control de la Ley 25.326 de Protección de Datos Personales y
            recibe denuncias y reclamos relacionados con el incumplimiento de esa ley.
          </p>
        </Seccion>

        <Seccion titulo="Cambios en esta política">
          <p>Si cambiamos esta política, vamos a actualizar la fecha de arriba. Si el cambio es importante, lo vamos a avisar en la web.</p>
        </Seccion>
      </main>
      <PublicFooter />
    </div>
  )
}

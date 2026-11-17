import { PaginaLegal, SeccionLegal } from '@/components/public/PaginaLegal'

const ACTUALIZADA = '17 de noviembre de 2026'

/** /privacidad — política de privacidad (también la pide Google para el login con Google). */
export function PrivacidadPage() {
  return (
    <PaginaLegal
      titulo="Política de privacidad"
      actualizada={ACTUALIZADA}
      intro="FastTick es una plataforma para vender y controlar entradas con QR. Acá contamos qué datos guardamos, para qué los usamos y qué podés hacer con ellos. Pedimos solo lo necesario para que la compra y el ingreso al evento funcionen."
    >
      <SeccionLegal titulo="Qué datos guardamos">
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
      </SeccionLegal>

      <SeccionLegal titulo="Para qué los usamos">
        <p>Para generar y enviarte tus entradas, validar los QR en la puerta, mostrarle a cada productora las ventas de sus eventos, verificar las invitaciones de vendedores y personal de escaneo, y prevenir fraudes.</p>
        <p>No vendemos tus datos ni los usamos para publicidad.</p>
      </SeccionLegal>

      <SeccionLegal titulo="Con quién los compartimos">
        <p>
          <strong>Con la productora del evento:</strong> ve el email y los datos de las compras de sus propios eventos, para poder organizar el ingreso y
          atender consultas.
        </p>
        <p>
          <strong>Con los servicios que hacen funcionar FastTick:</strong> Supabase (base de datos y autenticación), Cloudflare (alojamiento de la web),
          Mercado Pago (pagos) y el proveedor de envío de emails. Cada uno procesa los datos solo para prestar su servicio.
        </p>
      </SeccionLegal>

      <SeccionLegal titulo="Cookies y almacenamiento">
        <p>Usamos el almacenamiento del navegador solo para mantener tu sesión iniciada. No usamos cookies de publicidad ni de seguimiento.</p>
      </SeccionLegal>

      <SeccionLegal titulo="Cuánto tiempo los guardamos">
        <p>Guardamos los datos de compras y entradas mientras sean necesarios para el evento, para resolver reclamos y para cumplir obligaciones legales o contables.</p>
      </SeccionLegal>

      <SeccionLegal titulo="Tus derechos">
        <p>
          Podés pedir ver, corregir o borrar tus datos en cualquier momento. Si tenés cuenta, podés cambiar tu nombre desde <strong>Mi cuenta</strong>. Para
          cualquier otro pedido, respondé cualquier email que te hayamos enviado o contactá a la productora de tu evento.
        </p>
        <p>
          En Argentina, la Agencia de Acceso a la Información Pública es el organismo de control de la Ley 25.326 de Protección de Datos Personales y
          recibe denuncias y reclamos relacionados con el incumplimiento de esa ley.
        </p>
      </SeccionLegal>

      <SeccionLegal titulo="Cambios en esta política">
        <p>Si cambiamos esta política, vamos a actualizar la fecha de arriba. Si el cambio es importante, lo vamos a avisar en la web.</p>
      </SeccionLegal>
    </PaginaLegal>
  )
}

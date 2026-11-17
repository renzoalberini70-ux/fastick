import { Link } from 'react-router'
import { PaginaLegal, SeccionLegal } from '@/components/public/PaginaLegal'

const ACTUALIZADA = '17 de noviembre de 2026'

/**
 * Datos del titular de FastTick. Completar razón social y CUIT antes de vender:
 * la ley de Defensa del Consumidor exige que estén visibles.
 */
const TITULAR = {
  nombre: 'FastTick',
  cuit: '',
  domicilio: '',
}

/** /terminos — términos y condiciones de uso (borrador: revisarlo con un abogado). */
export function TerminosPage() {
  return (
    <PaginaLegal
      titulo="Términos y condiciones"
      actualizada={ACTUALIZADA}
      intro={
        <p>
          Estos términos regulan el uso de FastTick, tanto para quienes compran entradas como para las productoras que venden. Al comprar una entrada o
          crear una cuenta, aceptás estos términos y nuestra <Link to="/privacidad" className="text-foreground underline underline-offset-4">política de privacidad</Link>.
        </p>
      }
    >
      <SeccionLegal titulo="1. Qué es FastTick">
        <p>
          FastTick es una plataforma tecnológica que permite a productoras de eventos vender entradas con código QR y controlar el ingreso. <strong>FastTick no
          organiza los eventos</strong>: cada evento es responsabilidad de la productora que lo publica, que fija el precio, las condiciones de acceso y es
          quien recibe el pago de las entradas.
        </p>
      </SeccionLegal>

      <SeccionLegal titulo="2. Compra de entradas">
        <p>
          Para comprar no necesitás registrarte: elegís la cantidad, ingresás tu email y pagás por Mercado Pago. Mientras pagás, las entradas quedan
          reservadas por unos minutos; si el pago no se completa a tiempo, la reserva se libera.
        </p>
        <p>
          Una vez acreditado el pago, recibís tus entradas por email y también podés verlas desde el link que te mostramos al terminar la compra. Revisá que el
          email esté bien escrito: es el único dato de contacto que tenemos.
        </p>
        <p>
          Los precios están en pesos argentinos e incluyen todos los cargos que se muestran antes de pagar. El precio depende de la tanda vigente al momento de
          la compra.
        </p>
      </SeccionLegal>

      <SeccionLegal titulo="3. Uso de las entradas">
        <p>
          <strong>Cada QR permite un solo ingreso.</strong> Al escanearse en la puerta queda marcado como usado y no puede volver a usarse. Cuidá tus entradas
          como si fueran efectivo: no compartas el QR ni el link de tus entradas con desconocidos. Si dos personas presentan el mismo QR, entra solo la
          primera.
        </p>
        <p>
          La productora puede pedir documento y aplicar sus propias condiciones de admisión (por ejemplo, edad mínima). Las entradas compradas a terceros por
          fuera de FastTick no tienen garantía.
        </p>
      </SeccionLegal>

      <SeccionLegal titulo="4. Cambios, cancelaciones y devoluciones">
        <p>
          Las entradas no tienen cambio ni devolución, salvo que el evento se cancele o se reprograme, o en los casos que establezca la Ley 24.240 de Defensa
          del Consumidor.
        </p>
        <p>
          Si el evento se cancela, la productora es responsable de devolver el dinero. Si el evento se reprograma, tus entradas siguen siendo válidas para la
          nueva fecha; si no podés asistir, podés pedirle la devolución a la productora.
        </p>
        <p>
          Si tu pago se acredita cuando las entradas ya se agotaron (por ejemplo, porque se venció tu reserva), no se emiten entradas y el pago se devuelve.
        </p>
      </SeccionLegal>

      <SeccionLegal titulo="5. Productoras">
        <p>
          Las productoras se registran con datos reales y son responsables de la información de sus eventos, del cumplimiento de las normas aplicables
          (habilitaciones, impuestos, seguridad) y de atender los reclamos de sus compradores.
        </p>
        <p>
          Para vender entradas, la productora necesita <strong>créditos</strong>: 1 crédito equivale a 1 entrada emitida. Los créditos se compran por paquetes
          a los precios publicados en el panel y no son reembolsables. El dinero de las entradas va directo a la cuenta de Mercado Pago de la productora.
        </p>
        <p>
          La productora puede invitar vendedores y personal de escaneo para sus eventos y es responsable por lo que hagan con ese acceso. FastTick puede
          suspender cuentas que publiquen eventos falsos, engañosos o ilegales.
        </p>
      </SeccionLegal>

      <SeccionLegal titulo="6. Responsabilidad">
        <p>
          FastTick se ocupa de que la venta, el envío y el control de entradas funcionen correctamente. No es responsable por la realización, el contenido, la
          seguridad ni la calidad de los eventos, ni por las decisiones de admisión de la productora.
        </p>
      </SeccionLegal>

      <SeccionLegal titulo="7. Reclamos y contacto">
        <p>
          Para consultas sobre un evento, contactá a la productora. Para problemas con tu compra o con la plataforma, respondé cualquier email que te hayamos
          enviado.
        </p>
        <p>
          También podés hacer tu reclamo ante{' '}
          <a href="https://www.argentina.gob.ar/defensadelconsumidor" target="_blank" rel="noreferrer">
            Defensa del Consumidor
          </a>
          .
        </p>
      </SeccionLegal>

      <SeccionLegal titulo="8. Titular y ley aplicable">
        <p>
          Titular del servicio: <strong>{TITULAR.nombre}</strong>
          {TITULAR.cuit && <> · CUIT {TITULAR.cuit}</>}
          {TITULAR.domicilio && <> · {TITULAR.domicilio}</>}.
        </p>
        <p>Estos términos se rigen por las leyes de la República Argentina.</p>
      </SeccionLegal>
    </PaginaLegal>
  )
}

# FastTick — Contexto del proyecto para Claude Code

Este archivo es la fuente de verdad del proyecto. Leelo siempre antes de tocar código. Si algo cambia (modelo de datos, reglas de negocio, stack o arquitectura), actualizá este archivo en el mismo commit.

## 1. Qué es FastTick

Ticketera de eventos con entradas QR. El objetivo #1 es que **comprar una entrada sea rapidísimo**: el comprador entra a un link de evento, elige cantidad, pone su email y listo. Sin registro, sin fricción.

Tipos de usuarios:
- **Productoras** (se registran): crean y administran sus eventos, cargan tandas de precio, configuran su método de cobro y compran créditos para poder vender entradas.
- **Vendedores** (se registran por invitación): gente que una productora invita, evento por evento, para vender entradas por fuera de la app (efectivo, transferencia, etc.). Cargan la venta manualmente y solo ven sus propias ventas, nunca las del evento completo.
- **Compradores finales** (NO se registran): entran al link público de un evento, compran entradas, reciben sus QR por email + un link para copiarlos.
- **Personal de escaneo** (rol `ESCANER`, se registra por invitación): gente que una productora invita, evento por evento, para controlar las entradas en la puerta. Solo puede escanear QR de esos eventos; nada más.

Hay un **Superadmin** que administra toda la plataforma (productoras, paquetes de crédito, precios y moderación).

## 2. Roles

| Rol | Se registra | Qué puede hacer |
|---|---|---|
| **Superadmin** | Sí (uno o pocos usuarios, creados mediante un proceso administrativo seguro) | Ver todas las productoras y eventos, configurar los paquetes de crédito y sus precios, ver ventas globales, suspender productoras |
| **Productora** | Sí (email + contraseña o Google OAuth, mediante Supabase Auth) | Crear/editar eventos, configurar tandas de precio, activar manualmente una tanda, configurar método de cobro, comprar créditos, ver ventas y estadísticas de sus eventos, invitar/revocar vendedores por evento. Además puede vender o escanear en eventos de **otras** productoras que la inviten (ver 2.3) |
| **Vendedor** | Sí, por invitación de una productora a un evento puntual — login exclusivo con Google OAuth (sin contraseña propia) | Ver los eventos a los que fue invitado, cargar ventas manuales (email + cantidad, sin pasarela de pago — cobra por fuera de la app) y ver únicamente sus propias ventas de esos eventos |
| **Escáner** (`ESCANER`) | Sí, por invitación de una productora a un evento puntual — login exclusivo con Google OAuth | **Solo** escanear los QR de los eventos a los que fue invitado. No ve eventos, ventas, tandas ni compradores por las tablas: todo lo que necesita lo recibe por RPC con datos mínimos |
| **Comprador** | No | Entra a `fastick.app/e/[slug-evento]`, compra entradas de la tanda vigente y recibe QRs |

También escanean entradas la **productora** (sus eventos) y los **vendedores** (los eventos donde tienen invitación aceptada). El superadmin no escanea.

### 2.1 Vendedor — detalle

- La invitación se crea desde el detalle de un evento (`event_vendedores`, estado `PENDIENTE` → `ACEPTADA`/`REVOCADA`), no para toda la cuenta de la productora: el mismo email puede estar invitado a varios eventos por separado.
- El vendedor inicia sesión **exclusivamente con Google OAuth mediante Supabase Auth**. La invitación debe validarse del lado confiable (Supabase Edge Function y/o función SQL RPC), nunca confiando únicamente en una comprobación del frontend.
- Flujo esperado: la productora crea una invitación asociada a un evento y a un email; el vendedor se autentica con Google usando ese mismo email; el sistema valida que exista una invitación pendiente y vigente para ese email; luego vincula el `auth.users.id` con su perfil y acepta la invitación. Si hay varias invitaciones pendientes para el mismo email, se pueden aceptar todas según las reglas del producto.
- Un email que ya pertenece a un superadmin no debe obtener permisos de vendedor por iniciar sesión con Google. Una productora **sí** puede aceptar invitaciones de otras productoras (sección 2.3). La validación debe impedir accesos indebidos.
- Si una productora o superadmin entra con Google usando **su mismo email** (verificado), Supabase vincula esa identidad a su cuenta existente. En `/vendedor/aceptar` el superadmin va directo a su panel; la productora llama a `aceptar_invitaciones()` (acepta las pendientes que tenga, sigue siendo `PRODUCTORA`) y va a `/elegir`.
- Cada venta manual del vendedor crea una `orders` con `canal: MANUAL` y `vendedor_id`. Como no pasa por pasarela, **la orden se crea directamente como `PAGADO`** (ver sección 8) y en la misma transacción genera tickets, **descuenta crédito de la productora** (1 crédito = 1 QR, igual que una venta online) y luego se manda el email. Si la productora no tiene créditos suficientes o la tanda no tiene stock suficiente, la venta se rechaza (ver sección 5).
- No hay integración de cobro para el vendedor: el dinero lo maneja él por fuera de la plataforma.
- **Implementación:** la validación y aceptación es la RPC `public.aceptar_invitaciones()` (exige proveedor `google` y email verificado en `auth.users`, rechaza superadmin y emails de otra cuenta, crea el perfil `VENDEDOR` si no tiene y acepta todas las invitaciones `PENDIENTE` del email en una transacción). La venta manual es la Edge Function `crear-venta-manual` → RPC `crear_venta_manual` (corre como el usuario) y después envía el email. El email de invitación lo manda la Edge Function `enviar-invitacion`. Para habilitar Google en local ver el bloque `[auth.external.google]` de `supabase/config.toml`.

### 2.2 Escáner y escaneo en la puerta — detalle

- Las invitaciones de escáner van en una **tabla propia**, `event_escaneres` (no en `event_vendedores`), para que ninguna política que da acceso a "vendedores del evento" alcance al escáner. Mismo flujo que los vendedores: invitación por evento → login con Google con ese email → `aceptar_invitaciones()`.
- `aceptar_invitaciones()` maneja los dos tipos: sin perfil, si hay alguna invitación de vendedor pendiente crea `VENDEDOR`, si no `ESCANER`. Un `VENDEDOR` o una `PRODUCTORA` aceptan invitaciones de vendedor y de escáner. Un `ESCANER` acepta solo las de escáner (`SOLO_ESCANEO` si lo invitan a vender). Devuelve el `rol` para redirigir al panel correcto.
- Permiso de escaneo: `private.puede_escanear_evento()` = productora dueña, vendedor aceptado o escáner aceptado (activos).
- **Escanear** = RPC `validar_entrada(event_id, codigo)`: bloquea el ticket (`FOR UPDATE`), verifica que sea de ese evento y de una orden `PAGADO`, y lo pasa a `USADO` una sola vez, guardando `used_at` y `escaneado_por`. Resultados: `VALIDA`, `YA_USADA` (con hora y quién), `OTRO_EVENTO` (sin revelar cuál), `NO_PAGADA`, `NO_EXISTE`, `CODIGO_INVALIDO`. Nunca se valida en el cliente.
- **Código corto** para cargar a mano: los primeros 8 caracteres del QR (`3F2A-9C1E`), visible debajo de cada QR en "mis entradas" y en el email. Se busca solo entre las entradas de ese evento; si es ambiguo, no se acepta.
- Pantalla `/escanear/:eventId` (productora, vendedor o escáner): cámara con `BarcodeDetector` nativo o `jsQR` de respaldo (`src/hooks/useCamaraQr.ts`), resultado a pantalla completa (verde pasa / rojo no pasa, con vibración y sonido), contador de ingresos (`resumen_escaneo`) y carga manual. La cámara solo funciona en HTTPS o localhost. El panel del escáner (`/escaner`) lista sus eventos con `eventos_para_escanear()`.

### 2.3 Una cuenta, varios paneles

Es normal que la misma persona tenga su productora y a la vez venda o escanee para otra. `profiles.rol` es el **tipo de cuenta** (uno solo), y los permisos de vendedor/escáner dependen siempre de una invitación `ACEPTADA` a cada evento puntual:

- `PRODUCTORA`: sus eventos + vender/escanear donde tenga invitación aceptada (`es_vendedor_de_evento` y `es_escaner_de_evento` aceptan `PRODUCTORA`). Ninguna política de productora alcanza eventos ajenos (todas exigen `productora_id = auth.uid()`).
- `VENDEDOR`: vender y escanear donde lo invitaron. `ESCANER`: solo escanear. `SUPERADMIN`: no se mezcla con nada.
- Un `VENDEDOR` o `ESCANER` que se registra como productora con Google (`registrar_productora_google`) pasa a `PRODUCTORA` y conserva sus invitaciones aceptadas. `/registro` con sesión de vendedor/escáner lleva directo a `/registro/google`, y sus paneles tienen el link "Registrá tu productora con esta cuenta".
- RPC `mis_paneles()` → `{admin, productora, vendedor, escaner}`. Después de iniciar sesión se va a `/elegir`: si hay un solo panel redirige, si hay varios el usuario elige. Los encabezados muestran "Cambiar panel" (`CambiarPanel`) cuando hay más de uno.
- El panel `/vendedor` excluye los eventos propios (`listarEventosVendedor` filtra `productora_id <> uid`); `/escaner` lista todo lo que puede escanear (`eventos_para_escanear`).
- Límite: si la productora usa un email y la invitan con otro, son dos cuentas distintas (hay que cerrar sesión para cambiar).

## 3. Flujos principales

### 3.1 Alta de productora

Formulario simple: nombre de productora, email y contraseña. La cuenta se crea con Supabase Auth y se genera su perfil asociado en `public.profiles`, con rol `PRODUCTORA` y 0 créditos hasta que compre (no hay créditos de regalo automáticos, para no incentivar cuentas falsas; las bonificaciones las da el superadmin a mano). La asignación del rol debe realizarse en una operación confiable (por ejemplo, trigger controlado o Edge Function), nunca permitiendo que el cliente elija elevar sus permisos.

**Con Google:** `/registro` también tiene "Registrarme con Google". La vuelta del OAuth es `/registro/google`, que pide el nombre de la productora y llama a la RPC `public.registrar_productora_google(p_nombre)`: exige proveedor `google` y email verificado, crea el perfil `PRODUCTORA` con 0 créditos, es idempotente si ya es productora, convierte a `PRODUCTORA` una cuenta `VENDEDOR`/`ESCANER` (sección 2.3) y devuelve `ROL_INCOMPATIBLE` para superadmin o si el email es de otra cuenta. Una productora de Google después inicia sesión con el botón de Google de `/login` (pasa por `/vendedor/aceptar` → `/elegir`). Si alguien entra con Google sin perfil ni invitaciones, `/vendedor/aceptar` le ofrece registrar su productora con esa cuenta.

### 3.2 Creación de evento

La productora carga: nombre, descripción, fecha, lugar, imagen/flyer y **tandas de precio** (ej.: Preventa, 1ra tanda, 2da tanda...), cada una con:
- precio,
- **límite de QRs de la tanda** (`cantidad_total`: cuántas entradas se pueden vender como máximo en esa tanda),
- orden en que se activan,
- fecha límite opcional (`fecha_limite`).

Solo una tanda está "vigente" a la vez. El cambio de tanda es **automático** (por stock agotado o por fecha límite vencida) **o manual** (la productora activa otra tanda desde el panel). Ver reglas en sección 5. Se genera un `slug` único → link público del evento.

### 3.3 Compra de entrada (comprador final, sin login)

1. Entra a `/e/[slug]`.
2. Ve información del evento y el precio de la tanda **vigente** (no elige tanda, es automático).
3. Selector `- N +` de cantidad de entradas. El máximo del selector es el menor entre el stock disponible de la tanda y los créditos disponibles de la productora (el backend lo vuelve a validar igual).
4. Completa email **dos veces** (para evitar errores de tipeo; es el único dato de contacto).
5. Al confirmar, el backend crea la orden `PENDIENTE` con **reserva** de stock y créditos (`reservada_hasta`, ver sección 5). Si no hay stock o créditos suficientes, se rechaza antes de ir a pagar.
6. Paga (según el método de cobro que configuró la productora para ese evento).
7. Al confirmarse el pago (webhook): se generan N tickets con QR único cada uno, se envían por email y se muestra en pantalla un **link aleatorio** (token único) para acceder/copiar las entradas sin depender del email.

El comprador no necesita una cuenta de Supabase Auth. La consulta de sus entradas se realiza mediante un token aleatorio, difícil de adivinar y validado por una operación segura del backend.

Si el evento no tiene tanda vigente con stock, o la productora no tiene créditos, la página pública muestra el evento como **"Agotado / no disponible"** y no permite iniciar la compra.

### 3.4 Compra de créditos (productora → plataforma)

La productora entra a su panel, ve los paquetes de crédito disponibles (ver tabla en sección 5), elige uno, paga y se le acreditan los créditos. Sin créditos suficientes, no puede vender entradas (ver sección 5). El panel debe mostrar el saldo de forma visible y avisar cuando está bajo o en cero, con acceso directo a comprar más.

### 3.5 Panel Superadmin

CRUD de paquetes de crédito (cantidad y precio por crédito, 100% editable), **dar o quitar créditos a una productora** (RPC `admin_ajustar_creditos`, con motivo obligatorio; cada ajuste queda en `private.ajustes_creditos` con quién, cuánto y cuándo, y se ve en el panel; el saldo nunca queda negativo), listado de productoras con su saldo de créditos y ventas, activar/desactivar productoras y ver métricas globales. Todas las operaciones administrativas deben validarse en el backend y respetar RLS.

### 3.6 Panel de configuración de cobro (productora)

Cada productora define cómo cobra sus propias entradas (Mercado Pago Connect / Stripe Connect / manual). **Dejar para el final del desarrollo** — es la parte más compleja (OAuth con la pasarela, split de pagos, etc.). Mientras tanto se puede mockear o dejar un solo método global para poder avanzar con el resto.

**Implementado: Mercado Pago OAuth (marketplace).** Stripe Connect y "manual" quedan pendientes.
- La productora conecta su cuenta desde `/panel/cobro` → Edge Function `mp-conectar` (URL de autorización con `state` firmado por HMAC, válido 15 min) → MP redirige a `mp-oauth-callback`, que canjea el `code` y guarda `access_token` + `refresh_token` **cifrados en Supabase Vault** vía RPC `guardar_credenciales_mp` (solo `service_role`). `payment_configs` guarda solo `credenciales_secret_id`, `mp_user_id` y `expira_at`; un solo método activo por productora.
- `crear-orden` verifica que la productora tenga cuenta conectada **antes** de reservar, crea la preferencia con el token de la productora (el dinero va directo a ella), `external_reference = orden:<id>`, vencimiento = `reservada_hasta` y `notification_url` con `?productora=<id>`. Si falla la preferencia, la orden pasa a `EXPIRADO` en el acto.
- `mercado-pago-webhook` consulta el pago con el token de esa productora y verifica que la orden sea de un evento suyo y que el monto alcance, antes de llamar a `confirmar_orden_pagada`.
- El token se renueva con el `refresh_token` cuando faltan menos de 7 días para que venza.
- El plazo en que MP libera la plata (al instante / 10 / 18 / 35 días) es configuración de la cuenta de cada productora: no se puede fijar desde la integración. Al conectar, `/panel/cobro` muestra `AvisoPlataAlInstante` con los pasos para elegir "Al instante" (se oculta con "Ya lo configuré", guardado en el navegador).
- Comisión de FastTick por venta: `marketplace_fee` según el secreto `MP_COMISION_PORCENTAJE` (default 0, ver §10).

**Desarrollo (mock):** con el secreto `PAGOS_MOCK=true`, la Edge Function `crear-orden` devuelve un checkout interno (`/checkout/:token`) y la Edge Function `mock-pagar` simula el webhook llamando a la misma lógica de confirmación (`confirmarPago` en `supabase/functions/_shared/entradas.ts` → RPC `confirmar_orden_pagada`). **`PAGOS_MOCK` nunca debe estar en `true` en producción.**

### 3.7 Vista previa del link del evento (WhatsApp, Instagram, etc.)

Los links `/e/:slug` se comparten mucho por redes y mensajería. Como la app es una SPA de Vite, el `index.html` no trae las meta tags del evento y los crawlers de vista previa (que no ejecutan JavaScript) no verían ni el flyer ni el nombre.

Solución: una **Cloudflare Pages Function** (`functions/e/[slug].ts`, ruta `/e/:slug`; lógica pura y testeada en `edge/og.ts`) que:
1. Toma el `slug` de la URL.
2. Consulta a Supabase con la clave `anon` la vista pública `eventos_publicos` (solo eventos `PUBLICADO`, solo campos públicos: nombre, descripción corta, fecha, lugar, `imagen_url`).
3. Inyecta en el `<head>` del `index.html` las meta tags `og:title`, `og:description`, `og:image`, `og:url`, `og:type=website` y `twitter:card=summary_large_image`.
4. Devuelve el HTML con la SPA intacta (el usuario ve la app normal; el crawler ve las meta tags).
5. Si el evento no existe o falla la consulta, devuelve el `index.html` sin modificar con meta tags genéricas de FastTick. Nunca debe romper la carga de la página.
6. Cachea unos minutos en Cloudflare la consulta a Supabase (`cf.cacheTtl`) para no pegarle en cada visita. El HTML no se cachea, porque cada deploy cambia los archivos de la SPA.

Los flyers se guardan en un bucket **público** de Supabase Storage (`event-flyers`) para que `og:image` sea una URL absoluta accesible por los crawlers. Recomendado: guardar los flyers redimensionados a ~1200×630 o similar, en JPG/WebP liviano.

No se usa una Supabase Edge Function para esto porque Supabase no sirve `text/html` desde su dominio por defecto.

## 4. Modelo de datos (diseñar e implementar mediante migraciones SQL de Supabase)

El modelo relacional vive en PostgreSQL de Supabase. No usar Prisma ni `schema.prisma`. Las tablas de la aplicación se ubican en el esquema `public`; la identidad y las credenciales las administra Supabase Auth en `auth.users`.

- **`profiles`** — perfil asociado a `auth.users`: `id` (UUID, PK y FK a `auth.users.id`), `email`, `nombre`, `rol` (`SUPERADMIN` | `PRODUCTORA` | `VENDEDOR` | `ESCANER`), `credit_balance` (entero, `CHECK >= 0`), `activo`, `created_at`. No guardar `passwordHash`: las contraseñas son responsabilidad exclusiva de Supabase Auth.
- **`payment_configs`** — `id`, `user_id` (productora, FK a `profiles.id`), `proveedor` (`MERCADOPAGO` | `STRIPE` | `MANUAL`), `credenciales_secret_id` (referencia a un secreto de Supabase Vault — las credenciales nunca en texto plano), `activo`. Único por `(user_id, proveedor)`.
- **`events`** — `id`, `productora_id`, `nombre`, `descripcion`, `fecha`, `lugar`, `imagen_url`, `slug` (único), `estado` (`BORRADOR` | `PUBLICADO` | `FINALIZADO`), `created_at`.
- **`event_vendedores`** (invitación/membresía de vendedor a un evento) — `id`, `event_id`, `email`, `user_id` (nullable hasta aceptar, FK a `profiles.id`), `estado` (`PENDIENTE` | `ACEPTADA` | `REVOCADA`), `token` (único, link de invitación), `invited_at`, `accepted_at`. Único por `(event_id, email)`.
- **`price_tiers`** (tanda) — `id`, `event_id`, `nombre`, `precio`, `cantidad_total` (límite de QRs de la tanda, `CHECK > 0`), `cantidad_vendida` (`CHECK cantidad_vendida <= cantidad_total`), `orden`, `estado` (`PENDIENTE` | `VIGENTE` | `AGOTADA` | `CERRADA`), `fecha_limite` (`timestamptz`, nullable), `activada_at` (nullable), `activacion` (`AUTOMATICA` | `MANUAL`, nullable — cómo pasó a vigente). Índice único parcial para garantizar **una sola tanda `VIGENTE` por evento**: `UNIQUE (event_id) WHERE estado = 'VIGENTE'`.
- **`orders`** (compra) — `id`, `event_id`, `price_tier_id`, `email`, `cantidad_entradas`, `monto_total`, `estado_pago` (`PENDIENTE` | `PAGADO` | `RECHAZADO` | `EXPIRADO` | `REEMBOLSO_PENDIENTE`), `reservada_hasta` (`timestamptz`, nullable — solo para órdenes online `PENDIENTE`), `access_token` (único, aleatorio), `canal` (`ONLINE` | `MANUAL`), `vendedor_id` (nullable, quién la cargó si fue venta manual), `pago_externo_id` (nullable, único — id del pago en la pasarela, para idempotencia del webhook), `created_at`, `paid_at`, `entradas_enviadas_at` (nullable — último envío del email con QRs; limita reenvíos a 1 por minuto).
- **`private.configuracion`** (una sola fila, no expuesta por la API) — `reserva_minutos` (default 15), `max_entradas_por_compra` (default 20, tope por compra online para evitar que alguien reserve todo el stock).
- **`event_escaneres`** (invitación/membresía de escáner a un evento) — misma forma que `event_vendedores`. Único por `(event_id, email)`.
- **`tickets`** — `id`, `order_id`, `codigo_qr` (UUID único), `estado` (`VALIDO` | `USADO`), `used_at`, `escaneado_por` (nullable, FK a `profiles.id`), `created_at`.
- **`credit_packages`** — `id`, `nombre`, `cantidad_creditos`, `precio_por_credito`, `activo` (editable por Superadmin; precios iniciales en sección 5).
- **`credit_transactions`** — `id`, `productora_id`, `credit_package_id`, `cantidad_creditos`, `monto_pagado`, `estado_pago` (`PENDIENTE` | `PAGADO` | `RECHAZADO`), `pago_externo_id` (nullable, único), `created_at`, `paid_at`. Guarda cantidad y monto al momento de la compra (el paquete puede editarse después).

Vistas:
- **`eventos_publicos`** — vista de solo lectura para `anon` con los eventos `PUBLICADO` y únicamente sus campos públicos. La usan la página `/e/:slug` y la Edge Function de vista previa (sección 3.7).

Los nombres físicos de tablas y columnas se mantienen en `snake_case`. Definir claves foráneas, índices, restricciones `UNIQUE` y checks para proteger la integridad. Las operaciones que modifican varias tablas relacionadas deben ser transaccionales mediante funciones SQL RPC o Edge Functions que las invoquen.

## 5. Reglas de negocio

### Moneda

- **Todo en ARS, moneda fija.** Precios de entradas, montos de órdenes y precios de paquetes de crédito están en pesos argentinos. No hay campo `moneda` en ninguna tabla ni conversión de monedas.
- Los montos se guardan como `numeric(12,2)` (nunca `float`). En la UI se formatean con `Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' })`.
- Si en el futuro se necesitara otra moneda, se agrega como cambio de esquema explícito (y se actualiza este archivo).

### Créditos

- **1 crédito = 1 QR.** Se descuenta del saldo de la productora cuando una orden pasa a `PAGADO` (online por webhook, o manual al crearse).
- **Sin créditos no se vende.** Si la productora no tiene créditos disponibles suficientes para la cantidad pedida, se bloquea la venta (online y manual) y no se generan QRs. Para seguir vendiendo tiene que comprar más créditos.
- **Créditos disponibles** = `credit_balance` − créditos reservados por órdenes online `PENDIENTE` con `reservada_hasta > now()` de cualquiera de sus eventos.
- `credit_balance` nunca puede quedar negativo (`CHECK >= 0`).

Paquetes iniciales en ARS (100% editables desde el panel Superadmin, no hardcodear):

| Créditos | Precio por crédito |
|---|---|
| 300 | $200 |
| 500 | $175 |
| 1000 | $150 |
| 10000 | $100 |

### Reservas (`reservada_hasta`)

- Al iniciar una compra online, la RPC `crear_orden` (transaccional, con bloqueo de fila sobre la tanda y el perfil de la productora — `SELECT ... FOR UPDATE`) valida stock y créditos disponibles y crea la orden `PENDIENTE` con `reservada_hasta = now() + 15 minutos` (valor configurable).
- **Stock disponible de una tanda** = `cantidad_total` − `cantidad_vendida` − entradas de órdenes `PENDIENTE` con `reservada_hasta > now()` de esa tanda.
- Mientras la reserva esté activa, esas entradas y créditos no se le pueden vender a nadie más.
- Un job de `pg_cron` (cada minuto) marca como `EXPIRADO` las órdenes `PENDIENTE` vencidas. Igualmente, todos los cálculos de disponibilidad filtran por `reservada_hasta > now()`, así que no dependen de que el job haya corrido.
- **Pago que llega tarde** (webhook de una orden ya `EXPIRADO`): se intenta confirmar igual si todavía hay stock y créditos; si no hay, la orden pasa a `REEMBOLSO_PENDIENTE` y se notifica a la productora/superadmin para devolver el dinero. Nunca se generan QRs sin stock o sin créditos.
- Las ventas `MANUAL` no usan reserva: validan y confirman en la misma transacción.
- **Anti-acaparamiento:** `crear_orden` solo la puede ejecutar `service_role` (la Edge Function `crear-orden`; nunca directo desde la API). Esa función exige el captcha de Cloudflare Turnstile si está configurado (`TURNSTILE_SECRET_KEY` en Supabase + `VITE_TURNSTILE_SITE_KEY` en la web), limita los pedidos por IP y por email en 10 minutos (RPC `registrar_intento_compra`, defaults 12 y 6, ajustables con `LIMITE_COMPRAS_POR_IP/EMAIL`) y libera la reserva anterior del mismo email en el mismo evento.

### Tandas

- Una sola tanda vigente por evento a la vez (garantizado por índice único parcial).
- Cada tanda tiene un **límite de QRs** (`cantidad_total`). No se pueden vender más entradas que ese límite en esa tanda, contando reservas activas.
- Una compra no puede repartirse entre dos tandas: si la tanda vigente no tiene stock para la cantidad pedida, se informa el máximo disponible.
- **Cambio automático** a la siguiente tanda (la próxima `PENDIENTE` por `orden`) cuando:
  - se vende la última entrada de la vigente → pasa a `AGOTADA` (se hace dentro de la misma transacción que confirma la orden);
  - vence su `fecha_limite` → pasa a `CERRADA` (lo hace un job de `pg_cron` cada minuto, y además `crear_orden` verifica la fecha en el momento para no vender una tanda vencida).
- **Cambio manual:** la productora puede activar cualquier tanda `PENDIENTE` de su evento desde el panel (RPC `activar_tanda`). La vigente anterior pasa a `CERRADA`. Queda registrado con `activacion = 'MANUAL'`.
- Si no queda ninguna tanda `PENDIENTE` para activar, el evento queda sin tanda vigente y se muestra como agotado.
- El comprador nunca elige tanda: siempre compra al precio de la vigente.

### Entradas / QR

- 1 ticket = 1 QR único, no reusable (estado `VALIDO` → `USADO` al escanearse).
- El comprador puede pedir varias entradas en una sola compra (todas van al mismo email + mismo link de acceso).

## 6. Stack tecnológico

- **React + Vite + TypeScript** — frontend de la aplicación y routing del lado del cliente.
- **Supabase** — plataforma backend: PostgreSQL (base de datos), Supabase Auth (autenticación), Row Level Security o RLS (autorización a nivel de fila), Storage (archivos), Edge Functions (lógica confiable del backend) y `pg_cron` (jobs programados: expiración de reservas y cierre de tandas por fecha).
- **Supabase JS (`@supabase/supabase-js`)** — conexión del frontend con Supabase. En el cliente solo usar la URL del proyecto y la clave `anon`/publishable; nunca exponer `service_role` ni secretos.
- **Supabase Auth** — email/contraseña para Productoras y Superadmin; Google OAuth para Productoras (alta con `registrar_productora_google`, sección 3.1), Vendedores y Escáneres (sujeto a validación de invitación y rol del lado confiable). El Comprador final nunca necesita autenticarse.
- **Tailwind CSS + shadcn/ui** — estilos y componentes de interfaz.
- **`qrcode`** (npm) — generación de códigos QR dentro de una Edge Function o entorno confiable cuando corresponda; no confiar en datos generados por el cliente para validar entradas.
- **Resend** — envío de emails transaccionales (entradas e invitaciones), invocado desde Edge Functions. Alternativa para demo: SMTP (por ejemplo Gmail con contraseña de aplicación, puerto 465) vía `SMTP_HOST/SMTP_USER/SMTP_PASS`. Orden de prioridad en `supabase/functions/_shared/email.ts`: Resend → SMTP → Mailpit local.
- **Mercado Pago** — checkout para compra de créditos (productora → FastTick). Los webhooks deben recibirse y validarse en una Edge Function. Para cobro de entradas (comprador → productora), ver sección 3.6; queda para el final.
- **Supabase Storage** — bucket público `event-flyers` para flyers (necesario para las vistas previas, sección 3.7); cualquier otro archivo privado va en buckets privados con políticas.
- **Cloudflare Pages** — hosting del frontend + **Pages Functions** para las meta tags de `/e/:slug` (sección 3.7). El fallback de SPA es automático (no hay `404.html`). Config en `wrangler.toml`; probar local con `pnpm cf:dev`. Las variables públicas `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` de producción están commiteadas en `.env.production` (las usa el build) y en `[vars]` de `wrangler.toml` (las usa la función); el panel de Cloudflare solo admite secretos porque el proyecto usa `wrangler.toml`. Supabase en la nube: proyecto `mvtivhxgpfsbyzkepicv`. Sitio: **https://fastick.app** (dominio comprado en Hostinger, DNS en Cloudflare; `www.fastick.app` y `fastick.pages.dev` también sirven la app).
- **pnpm** — package manager.
- **Vitest** (unit) + **Playwright** (e2e, especialmente el flujo de compra, reservas, autenticación y permisos).

## 7. Estructura de carpetas propuesta

Estructura orientativa para una SPA React + Vite. No crear carpetas ni convenciones propias de Next.js App Router, API Routes o Server Actions.

```text
fasttick/
├── public/
├── src/
│   ├── app/                         # configuración general, providers y router
│   ├── assets/
│   ├── components/
│   │   ├── ui/
│   │   └── ...
│   ├── pages/                       # páginas/vistas según las rutas
│   │   ├── public/
│   │   │   └── EventPage.tsx        # ruta pública /e/:slug
│   │   ├── auth/
│   │   ├── dashboard/               # panel productora
│   │   └── admin/                   # panel superadmin
│   ├── hooks/
│   ├── lib/
│   │   └── supabase.ts              # cliente Supabase
│   ├── services/                    # llamadas a Supabase y funciones de dominio
│   ├── types/
│   └── main.tsx
├── supabase/
│   ├── config.toml
│   ├── migrations/                  # migraciones SQL versionadas (tablas, RLS, RPCs, pg_cron)
│   ├── functions/
│   │   ├── aceptar-invitacion/
│   │   ├── crear-orden/             # reserva stock + créditos, inicia checkout
│   │   ├── confirmar-orden-pagada/
│   │   ├── crear-venta-manual/
│   │   ├── mercado-pago-webhook/
│   │   └── ...
│   └── seed.sql                     # datos iniciales no sensibles, si corresponde
├── functions/
│   └── e/[slug].ts                  # Cloudflare Pages Function: meta tags Open Graph para /e/:slug
├── edge/
│   └── og.ts                        # lógica pura de las meta tags (testeada con Vitest)
├── wrangler.toml
├── .env.example
├── index.html
├── package.json
├── vite.config.ts
├── CLAUDE.md
└── README.md
```

La estructura exacta puede evolucionar, pero debe respetar la separación entre frontend, migraciones SQL y funciones backend de Supabase. Las rutas `/e/:slug` son rutas del frontend; la Pages Function de Cloudflare solo agrega meta tags, no renderiza la página.

## 8. Convenciones de desarrollo

- TypeScript estricto, sin `any` salvo justificación.
- **Estilo visual ("Electric Night"):** tokens en `src/index.css`. Tema oscuro único (sin selector claro/oscuro; `<html class="dark">` para que apliquen las variantes `dark:` de shadcn/ui). Fondo `#09090f`, superficies `#171725`, texto `#f8fafc`, texto secundario `#9d9db8`, bordes `#262639`, radio base 1rem. Primario = violeta eléctrico `#7c3aed` con texto blanco: botones de acción, foco e isotipo. `acento` = magenta `#c026d3` solo como relleno (badges, con texto blanco). Para texto o íconos de color sobre fondo oscuro usar las variantes claras, porque los tonos base no llegan a 4.5:1 en texto chico: `uv` (`#a78bfa`, violeta) y `acento-claro` (`#e879f9`, magenta). No usar `bg-primary` como fondo de bloques grandes: para eso, `bg-card` con `border`. Los QR se muestran siempre oscuros sobre blanco. Tipografías libres: Inter (texto), Outfit (títulos, `font-heading`) y Mansalva (detalles, `font-marker`). Formato de hora 24 h.
- **Movimiento y formato público:** utilidades en `src/index.css` (`anim-reveal`, `anim-rise`, `anim-deal`, `anim-slap`, `anim-pop`, `anim-float`, `anim-marquee-y`, `anim-progress`, `resaltador`, `profundidad`, `entrada-muesca`, `cta`) con curvas `--ease-out-strong` y resortes `--ft-settle/--ft-pop/--ft-slap`. `<Reveal>` (src/components/motion) anima al entrar en pantalla y `useParallax` mueve capas con el mouse. Todo respeta `prefers-reduced-motion`. Componentes públicos en `src/components/public/` (encabezado vidrio, carrusel de destacados, cartelera con filtros, sección de productoras, tarjeta de evento).
- **Marca:** isotipo = monograma FT (una T cuya mitad derecha forma una F, inclinada 12°, con muesca de troquel), siempre violeta `#7c3aed` sobre oscuro, o monocromo blanco/negro. Logotipo "FastTick" en Outfit 800, tracking −0.035em, color blanco `#f8fafc`. En la versión horizontal, el isotipo mide 1.3 × la altura de mayúscula. Componentes `Logo` (horizontal) y `LogoMark` (isotipo, usa `currentColor`) en `src/components/Logo.tsx`. Archivos SVG (isotipo, logotipo en trazos, horizontal, monocromos y avatar) en `public/brand/`, más `public/favicon.svg`, generados con `scripts/generar-marca.py`. El magenta no se usa en la marca, solo en detalles de la interfaz.
- **Gráficos:** componentes propios en SVG (`src/components/graficos/`, sin librería): `GraficoSerie` (columnas o línea, con tooltip por hover y teclado, y "Ver datos en tabla"), `BarraSegmentada` y `Medidor`. Una sola serie va en `primary`, sin leyenda. Para series con identidad (canal de venta) usar `serie-online` (`#7c3aed`) y `serie-vendedores` (`#1a9fd6`): par validado para daltonismo. **No** usar violeta + magenta como par de series, porque con protanopía se confunden.
- **Dashboard del evento** (`/panel/eventos/:id/dashboard`): las métricas se calculan en el cliente con `calcularEstadisticas` (`src/lib/estadisticas.ts`, con tests) a partir de lo que la productora ya lee por RLS (órdenes, tandas, invitaciones), agrupado en hora argentina. Ingresos = órdenes `PAGADO`; la conversión online excluye las reservas todavía vigentes.
- Toda la lógica de negocio sensible (descuento de créditos, reservas, cambio de tandas, generación/confirmación de tickets, validación de invitaciones, cambios de roles y confirmación de pagos) debe ejecutarse en Supabase Edge Functions y/o funciones SQL RPC con permisos controlados. Nunca confiar en el cliente para estas operaciones.
- Configurar RLS en **todas** las tablas expuestas a través de la API de Supabase. Aplicar mínimo privilegio: productoras solo acceden a sus propios eventos, tandas, órdenes y datos; vendedores solo a los eventos a los que fueron invitados y a sus propias ventas; compradores solo acceden a sus entradas mediante un token seguro y una operación limitada; `anon` solo lee la vista `eventos_publicos`; Superadmin mediante operaciones administrativas verificadas.
- No confiar en que ocultar botones o proteger rutas en React sea autorización suficiente. La autorización real debe estar en RLS y/o en Edge Functions/RPC.
- La clave `service_role` y cualquier secreto de proveedor solo pueden existir en entornos confiables (Edge Functions/secretos del proyecto), nunca en el bundle de Vite ni en variables `VITE_*`.
- Los webhooks de pago son la única fuente de verdad para marcar una orden **online** (`canal = ONLINE`) como `PAGADO`; nunca confiar en el redirect del frontend. Verificar firma/autenticidad del webhook y procesar eventos de forma idempotente (usando `pago_externo_id` único).
- **Excepción — ventas manuales:** las órdenes `MANUAL` se crean directamente como `PAGADO` por la RPC `crear-venta-manual`, validando que el usuario autenticado sea vendedor con invitación `ACEPTADA` para ese evento, que la tanda vigente tenga stock y que la productora tenga créditos suficientes.
- Crear y versionar cambios de esquema mediante migraciones SQL de Supabase en `supabase/migrations/`, con nombres descriptivos (por ejemplo, `create_events_and_price_tiers.sql`). **No usar Prisma ni migraciones de Prisma.**
- **Privilegios explícitos:** la migración de RLS revoca todos los privilegios por defecto de `anon`/`authenticated` sobre tablas y funciones de `public` (también para objetos futuros). Cada migración nueva debe hacer `grant` explícito de lo que corresponda. Las escrituras desde el cliente se limitan con grants **por columna** (ej.: la productora puede editar `precio` de una tanda, pero nunca `estado` ni `cantidad_vendida`).
- **Esquema `private`:** helpers de autorización (`private.rol_actual()`, `private.es_superadmin()`, `private.es_productora_de_evento()`, `private.es_vendedor_de_evento()`), triggers y funciones administrativas viven en `private`, que la API no expone. Las RPC que el cliente sí debe poder llamar van en `public` con `grant execute` explícito.
- **Alta de cuentas:** un trigger sobre `auth.users` crea el perfil `PRODUCTORA` solo para registros con email/contraseña (ignora cualquier rol del metadata). Un login con Google **no** crea perfil: el perfil `VENDEDOR`/`ESCANER` se crea al validar la invitación (`aceptar_invitaciones()`) y el `PRODUCTORA` al registrarse con Google desde `/registro` (`registrar_productora_google()`). Una cuenta puede tener varios paneles (sección 2.3). Un usuario con perfil `activo = false` pierde todo acceso vía RLS.
- **Login con Google directo** (`src/lib/googleLogin.ts`): con `VITE_GOOGLE_CLIENT_ID` (público, en `.env.production`) la web va directo a Google (OpenID, `response_type=id_token`, con `state` y `nonce`) y vuelve a `/auth/google`, que abre la sesión con `supabase.auth.signInWithIdToken`. Así Google muestra fastick.app y no `<proyecto>.supabase.co`. Requiere las URIs `https://fastick.app/auth/google` (y www / pages.dev) en el cliente OAuth de Google. Sin la variable (local) se usa `signInWithOAuth`. Logo para la verificación de marca de Google: `public/brand/fasttick-logo-120.png`.
- **Recuperar contraseña:** `/recuperar` (pide el link con `resetPasswordForEmail`) → `/restablecer` (guarda la nueva con `updateUser`). Mínimo 8 caracteres. Plantillas de email de Auth en español en `supabase/templates/` (en la nube se pegan en Authentication → Emails).
- **Páginas legales:** `/terminos` (borrador a revisar con un abogado; completar `TITULAR` con razón social y CUIT) y `/privacidad`. `robots.txt` en `public/` y `/sitemap.xml` como Pages Function (`functions/sitemap.xml.ts`, lógica en `edge/sitemap.ts`).
- **Crear Superadmin:** el usuario se registra normalmente y luego, desde el SQL editor/psql (nunca vía API), se ejecuta `select private.promover_a_superadmin('email@ejemplo.com');`.
- Commits en español, formato `tipo: descripción corta` (ej.: `feat: compra de entradas con tandas`).
- Variables públicas del frontend en `.env.example` con prefijo `VITE_` (por ejemplo, `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` o la clave publishable correspondiente). Nunca incluir secretos en el frontend ni commitearlos.
- Mantener las operaciones críticas atómicas. Si confirmar una orden implica actualizar stock, descontar créditos, cambiar de tanda y crear tickets, hacerlo en una única transacción SQL/RPC con bloqueo de filas (`SELECT ... FOR UPDATE`) que garantice consistencia e idempotencia. El envío de email va **después** de confirmar la transacción.

## 9. Prioridades (orden sugerido de desarrollo)

1. Modelo de datos en PostgreSQL mediante migraciones SQL + configuración de RLS + autenticación de productora/superadmin.
2. CRUD de eventos y tandas (panel productora), incluyendo activación manual de tanda.
3. Flujo público de compra de entrada con reservas (sin pago real todavía, mock) + jobs de `pg_cron` (expiración de reservas y cierre de tandas por fecha).
4. Generación de QR + envío de email + página de "mis entradas" vía token.
5. Sistema de créditos: paquetes, compra, descuento al vender, bloqueo sin créditos.
6. Panel Superadmin (gestión de paquetes de crédito y productoras).
7. Vista previa del link del evento (Cloudflare Pages Function + meta tags OG).
8. Integración real de pago para compra de créditos (Mercado Pago).
9. **Al final:** configuración de método de cobro por productora (Mercado Pago Connect / Stripe Connect) para que cada una cobre sus propias entradas.
10. ~~Escaneo de QR en la puerta del evento~~ — implementado (rol `ESCANER`, ver sección 2.2).

## 10. Supuestos y preguntas abiertas (confirmar con el dueño del proyecto)

- ¿La comisión de FastTick es solo la venta de créditos, o además se queda con un % de cada venta?
- ¿Las entradas se pueden transferir/revender entre compradores?
- Duración de la reserva: se asumen 15 minutos (configurable en `private.configuracion`).
- Tope de entradas por compra online: se asumen 20 (configurable en `private.configuracion`). Las ventas manuales de vendedores tienen tope técnico de 1000 por carga.

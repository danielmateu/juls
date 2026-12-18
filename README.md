# Juls — Recuerdos en Familia

**Juls** es una PWA *cozy* y privada para guardar, organizar y rememorar recuerdos familiares. Diseñada para sentirse como un álbum de papel cálido abierto en el sofá, con un stack **100% gratuito** (sin límites de 2 proyectos ni pausas por inactividad) y un acceso sin fricción pensado también para abuelos, primos y hermanos.

## Stack (0 €)

- **Framework**: Next.js 16 (App Router, Server Actions, `proxy.ts`) + React 19
- **Estilos**: Tailwind CSS v4 + temas personalizables por familia (`polaroid-paper`, `japanese-linen`, `cozy-wood`) + Modo Lámpara de Mesa + Modo Lectura Cómoda + capa preparada para modos estacionales
- **Base de datos**: **Neon PostgreSQL** + **Drizzle ORM** (`npm run db:push`)
- **Auth sin contraseñas**: **Better Auth** (código OTP de 6 dígitos + Magic Link)
- **Storage privado**: **Cloudflare R2** (10 GB gratis, 0 € egress, URLs firmadas S3)
- **Emails**: Resend (con fallback a consola en desarrollo si no hay clave aún)
- **Idiomas**: Español (`es`), Català (`ca`), English (`en`)
- **Tests**: Vitest

## Arranque en local

```bash
npm install
npm run dev
```

La app funciona en local incluso **antes** de conectar Neon o Cloudflare R2 (mostrando la landing interactiva, el selector de estética, idiomas y vistas de vista previa).

## Conectar Neon + Cloudflare R2 (5 minutos, 0 €)

1. Crea un proyecto gratis en [neon.tech](https://neon.tech/) y copia tu `DATABASE_URL`.
2. Copia `.env.example` a `.env.local`, pega `DATABASE_URL` y genera un `BETTER_AUTH_SECRET` aleatorio (mínimo 32 caracteres).
3. Crea todas las tablas en Neon con un solo comando:
   ```bash
   npm run db:push
   ```
4. *(Opcional en desarrollo)* Si todavía no configuras `RESEND_API_KEY`, los códigos OTP de 6 dígitos y Magic Links se imprimirán directamente en la consola donde ejecutas `npm run dev` para que puedas iniciar sesión al instante.
5. Para fotos y notas de voz (Fase 2), crea un bucket privado `juls-media` en **Cloudflare R2** (10 GB gratis) y añade `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` y `R2_BUCKET_NAME` en `.env.local`.

## Scripts

- `npm run dev` — Servidor de desarrollo
- `npm run db:push` — Sincroniza `db/schema.ts` con Neon PostgreSQL
- `npm run db:studio` — Abre Drizzle Studio para explorar tu base de datos
- `npm run typecheck` — Comprobación estricta de TypeScript
- `npm run lint` — ESLint
- `npm run test` — Tests unitarios con Vitest
- `npm run build` — Build de producción

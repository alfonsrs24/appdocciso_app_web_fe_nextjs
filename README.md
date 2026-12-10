# AppDoc AI — Frontend Web Application (`appdocciso_app_web_fe_nextjs`)

Aplicación web de **AppDoc AI** construida con **Next.js (App Router)**, **React**, **TypeScript (strict)**, **Tailwind CSS** y **Supabase Auth SDK**.

## Principios de arquitectura

- El frontend consume exclusivamente la API Flask versionada (`/api/v1`) enviando `Authorization: Bearer <access_token>`.
- **Supabase Auth** gestiona registro, login, recuperación y refresh de sesión; el frontend nunca consulta tablas privadas ni utiliza `SUPABASE_SERVICE_ROLE_KEY`.
- Todas las credenciales de aplicaciones objetivo se envían por HTTPS al backend y nunca se almacenan en `localStorage`, `sessionStorage` ni estado persistente.
- La autorización real se aplica siempre en el backend Flask.

## Desarrollo local

1. Copiar `.env.example` a `.env.local` y configurar `NEXT_PUBLIC_*`.
2. Instalar dependencias:
   ```bash
   npm install
   ```
3. Iniciar servidor de desarrollo:
   ```bash
   npm run dev
   ```
4. Verificaciones:
   ```bash
   npm run typecheck
   npm test
   npm run build
   ```

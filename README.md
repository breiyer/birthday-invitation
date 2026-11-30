# 👑 Invitación Digital Mis XV Años — Givana Naiad Milian Amaya

Página web interactiva de invitación a fiesta de 15 años, con sistema completo de **invitaciones personalizadas por cupos, códigos QR, confirmación de nombres/apellidos para el decorador y escáner de acceso en puerta** respaldado por **Supabase**.

## 🌐 Vistas del Proyecto
- **`index.html`** (`?inv=<token>`): Carta de invitación pública y personalizada (muestra el Pase QR del invitado, cupo asignado, formulario de confirmación con nombre y apellido de cada asistente, itinerario, música de fondo, vestimenta y muro de deseos).
- **`admin.html`**: Portal del **Creador de Invitaciones** (crear invitaciones con nombre completo y cupo, generar URL única, copiar/enviar por WhatsApp, editar, eliminar y exportar lista CSV/Excel para el decorador).
- **`checkin.html`**: Portal del **Verificador en Puerta** (únicamente escáner de cámara para validar QRs, detectar QRs inválidos o duplicados, ver nombre/cupo y aprobar/rechazar ingreso).

## ⚙️ Configuración de Supabase (3 pasos)
1. Crea un proyecto gratuito en [supabase.com](https://supabase.com).
2. En **SQL Editor**, pega y ejecuta todo el contenido de `supabase/schema.sql`.
3. En **Authentication → Users**, crea los **2 usuarios**:
   - `creador@givana-xv.local` (con tu contraseña)
   - `puerta@givana-xv.local` (con tu contraseña)
   Luego ejecuta las sentencias `INSERT INTO public.user_roles ...` del final de `supabase/schema.sql` para asignarles sus roles (`creator` y `verifier`).
4. En **Project Settings → API**, copia `Project URL` y `anon public key` dentro de `js/supabase-config.js`.

/* ============================================================
   SUPABASE-CONFIG.JS — Configuración compartida de Supabase
   y helpers de autenticación / QR payload
   ============================================================ */

(function (global) {
    'use strict';

    // Reemplaza estos dos valores con los de tu proyecto en Supabase:
    // Supabase Dashboard -> Project Settings -> API
    const SUPABASE_URL = 'https://TU-PROYECTO.supabase.co';
    const SUPABASE_ANON_KEY = 'TU_SUPABASE_ANON_KEY';

    // Dominio por defecto cuando el usuario escribe solo un nombre de usuario (ej. "creador" o "puerta")
    const USERNAME_EMAIL_DOMAIN = 'givana-xv.local';

    // Prefijo oficial para reconocer códigos QR legítimos de la invitación
    const QR_PREFIX = 'GIVANA-XV:';

    function isConfigured() {
        return (
            SUPABASE_URL.startsWith('https://') &&
            !SUPABASE_URL.includes('TU-PROYECTO') &&
            SUPABASE_ANON_KEY.length > 20 &&
            !SUPABASE_ANON_KEY.includes('TU_SUPABASE')
        );
    }

    function createClient() {
        if (!isConfigured() || !global.supabase || !global.supabase.createClient) {
            return null;
        }
        return global.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
            auth: {
                persistSession: true,
                autoRefreshToken: true
            }
        });
    }

    /**
     * Convierte "creador" -> "creador@givana-xv.local", o deja intacto si ya trae "@".
     */
    function normalizeLoginIdentifier(identifier) {
        const clean = String(identifier || '').trim().toLowerCase();
        if (!clean) return '';
        return clean.includes('@') ? clean : `${clean}@${USERNAME_EMAIL_DOMAIN}`;
    }

    /**
     * Construye el texto contenido dentro del código QR.
     */
    function buildQrPayload(token) {
        return `${QR_PREFIX}${String(token || '').trim()}`;
    }

    /**
     * Extrae el token válido desde el texto escaneado de un QR.
     * Devuelve null si el QR no corresponde al formato esperado.
     */
    function parseQrPayload(rawText) {
        const text = String(rawText || '').trim();
        if (!text) return null;

        // Formato principal: GIVANA-XV:<token>
        if (text.startsWith(QR_PREFIX)) {
            const token = text.slice(QR_PREFIX.length).trim();
            return /^[a-zA-Z0-9_-]{6,64}$/.test(token) ? token : null;
        }

        // Soporte si escanean la URL de la invitación directamente (?inv=<token>)
        try {
            if (text.startsWith('http://') || text.startsWith('https://')) {
                const url = new URL(text);
                const inv = url.searchParams.get('inv');
                if (inv && /^[a-zA-Z0-9_-]{6,64}$/.test(inv.trim())) {
                    return inv.trim();
                }
            }
        } catch (_) {
            return null;
        }

        return null;
    }

    /**
     * Genera la URL pública de invitación a partir de la ubicación actual.
     */
    function buildInvitationUrl(token) {
        const url = new URL('index.html', global.location.href);
        url.search = '';
        url.hash = '';
        url.searchParams.set('inv', token);
        return url.toString();
    }

    /**
     * Escapa texto HTML para prevenir XSS al renderizar datos de usuarios.
     */
    function escapeHtml(value) {
        return String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    global.AppSupabase = {
        SUPABASE_URL,
        SUPABASE_ANON_KEY,
        USERNAME_EMAIL_DOMAIN,
        QR_PREFIX,
        isConfigured,
        createClient,
        normalizeLoginIdentifier,
        buildQrPayload,
        parseQrPayload,
        buildInvitationUrl,
        escapeHtml
    };
})(window);

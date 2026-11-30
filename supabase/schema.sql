-- ============================================================
-- SUPABASE SCHEMA — Invitación XV Años Givana Naiad
-- Ejecutar completo en: Supabase Dashboard -> SQL Editor
-- ============================================================

-- Extensión necesaria para tokens aleatorios criptográficos
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- 1. Tabla de roles administrativos ('creator' y 'verifier')
CREATE TABLE IF NOT EXISTS public.user_roles (
    user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    role text NOT NULL CHECK (role IN ('creator', 'verifier')),
    display_name text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Tabla principal de invitaciones
CREATE TABLE IF NOT EXISTS public.invitations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    token text UNIQUE NOT NULL DEFAULT encode(extensions.gen_random_bytes(8), 'hex'),
    full_name text NOT NULL CHECK (char_length(trim(full_name)) >= 2),
    cupo integer NOT NULL DEFAULT 1 CHECK (cupo >= 1 AND cupo <= 20),
    table_name text NOT NULL DEFAULT '',
    rsvp_status text NOT NULL DEFAULT 'pending' CHECK (rsvp_status IN ('pending', 'confirmed', 'declined')),
    confirmed_count integer NOT NULL DEFAULT 0 CHECK (confirmed_count >= 0 AND confirmed_count <= 20),
    attendees jsonb NOT NULL DEFAULT '[]'::jsonb,
    dietary_notes text NOT NULL DEFAULT '',
    checkin_status text NOT NULL DEFAULT 'pending' CHECK (checkin_status IN ('pending', 'approved', 'rejected')),
    checked_in_at timestamptz,
    checked_in_by uuid REFERENCES auth.users(id),
    created_by uuid REFERENCES auth.users(id) DEFAULT auth.uid(),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_invitations_token ON public.invitations (token);
CREATE INDEX IF NOT EXISTS idx_invitations_created_at ON public.invitations (created_at DESC);

-- 3. Trigger para actualizar updated_at automáticamente
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_invitations_updated_at ON public.invitations;
CREATE TRIGGER trg_invitations_updated_at
BEFORE UPDATE ON public.invitations
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

-- 4. Función auxiliar de rol (evita recursión en políticas RLS)
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT role FROM public.user_roles WHERE user_id = auth.uid() LIMIT 1;
$$;

-- 5. Habilitar Row Level Security (RLS)
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;

-- Políticas para user_roles: cada usuario autenticado solo lee su propio rol
DROP POLICY IF EXISTS "Users can view own role" ON public.user_roles;
CREATE POLICY "Users can view own role"
ON public.user_roles
FOR SELECT
TO authenticated
USING (user_id = auth.uid());

-- Políticas para invitations: SOLO el usuario 'creator' tiene CRUD completo
DROP POLICY IF EXISTS "Creator full access on invitations" ON public.invitations;
CREATE POLICY "Creator full access on invitations"
ON public.invitations
FOR ALL
TO authenticated
USING (public.current_user_role() = 'creator')
WITH CHECK (public.current_user_role() = 'creator');

-- Nota de seguridad:
-- Ni 'anon' ni 'verifier' tienen políticas SELECT/UPDATE directas sobre public.invitations.
-- Solo acceden mediante funciones RPC SECURITY DEFINER estrictamente validadas por token.

-- ============================================================
-- 6. FUNCIONES RPC SEGURAS
-- ============================================================

-- 6.1 Consultar rol del usuario autenticado
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT role FROM public.user_roles WHERE user_id = auth.uid() LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_my_role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_role() TO authenticated;

-- 6.2 Invitado: consultar SU invitación por token exacto
CREATE OR REPLACE FUNCTION public.get_invitation_by_token(p_token text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_inv public.invitations%ROWTYPE;
BEGIN
    IF p_token IS NULL OR char_length(trim(p_token)) < 6 THEN
        RETURN jsonb_build_object('found', false);
    END IF;

    SELECT * INTO v_inv
    FROM public.invitations
    WHERE token = trim(p_token)
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('found', false);
    END IF;

    RETURN jsonb_build_object(
        'found', true,
        'token', v_inv.token,
        'full_name', v_inv.full_name,
        'cupo', v_inv.cupo,
        'rsvp_status', v_inv.rsvp_status,
        'confirmed_count', v_inv.confirmed_count,
        'attendees', v_inv.attendees,
        'dietary_notes', v_inv.dietary_notes,
        'checkin_status', v_inv.checkin_status,
        'checked_in_at', v_inv.checked_in_at
    );
END;
$$;

REVOKE ALL ON FUNCTION public.get_invitation_by_token(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_invitation_by_token(text) TO anon, authenticated;

-- 6.3 Invitado: confirmar o declinar asistencia (validando cupo máximo)
CREATE OR REPLACE FUNCTION public.submit_rsvp(
    p_token text,
    p_status text,
    p_confirmed_count integer,
    p_attendees jsonb,
    p_dietary_notes text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_inv public.invitations%ROWTYPE;
    v_clean_attendees jsonb := '[]'::jsonb;
    v_item jsonb;
    v_first text;
    v_last text;
BEGIN
    IF p_token IS NULL OR char_length(trim(p_token)) < 6 THEN
        RAISE EXCEPTION 'Token de invitación inválido';
    END IF;

    IF p_status NOT IN ('confirmed', 'declined') THEN
        RAISE EXCEPTION 'Estado RSVP inválido';
    END IF;

    SELECT * INTO v_inv
    FROM public.invitations
    WHERE token = trim(p_token)
    LIMIT 1;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Invitación no encontrada';
    END IF;

    IF p_status = 'confirmed' THEN
        IF p_confirmed_count IS NULL OR p_confirmed_count < 1 OR p_confirmed_count > v_inv.cupo THEN
            RAISE EXCEPTION 'La cantidad de asistentes (%) excede el cupo asignado (%)', p_confirmed_count, v_inv.cupo;
        END IF;

        IF p_attendees IS NULL OR jsonb_typeof(p_attendees) <> 'array' OR jsonb_array_length(p_attendees) <> p_confirmed_count THEN
            RAISE EXCEPTION 'Debe ingresar nombre y apellido de cada asistente confirmado';
        END IF;

        FOR v_item IN SELECT * FROM jsonb_array_elements(p_attendees)
        LOOP
            v_first := trim(COALESCE(v_item->>'firstName', ''));
            v_last  := trim(COALESCE(v_item->>'lastName', ''));
            IF char_length(v_first) < 1 OR char_length(v_last) < 1 THEN
                RAISE EXCEPTION 'Todos los asistentes deben tener nombre y apellido';
            END IF;
            v_clean_attendees := v_clean_attendees || jsonb_build_array(
                jsonb_build_object('firstName', v_first, 'lastName', v_last)
            );
        END LOOP;

        UPDATE public.invitations
        SET rsvp_status = 'confirmed',
            confirmed_count = p_confirmed_count,
            attendees = v_clean_attendees,
            dietary_notes = COALESCE(trim(p_dietary_notes), '')
        WHERE id = v_inv.id
        RETURNING * INTO v_inv;
    ELSE
        UPDATE public.invitations
        SET rsvp_status = 'declined',
            confirmed_count = 0,
            attendees = '[]'::jsonb,
            dietary_notes = COALESCE(trim(p_dietary_notes), '')
        WHERE id = v_inv.id
        RETURNING * INTO v_inv;
    END IF;

    RETURN jsonb_build_object(
        'found', true,
        'token', v_inv.token,
        'full_name', v_inv.full_name,
        'cupo', v_inv.cupo,
        'rsvp_status', v_inv.rsvp_status,
        'confirmed_count', v_inv.confirmed_count,
        'attendees', v_inv.attendees,
        'dietary_notes', v_inv.dietary_notes,
        'checkin_status', v_inv.checkin_status
    );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_rsvp(text, text, integer, jsonb, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_rsvp(text, text, integer, jsonb, text) TO anon, authenticated;

-- 6.4 Verificador en puerta: consultar QR escaneado (SOLO rol 'verifier')
CREATE OR REPLACE FUNCTION public.verify_invitation_qr(p_token text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_role text;
    v_inv public.invitations%ROWTYPE;
BEGIN
    v_role := public.current_user_role();
    IF v_role IS DISTINCT FROM 'verifier' THEN
        RAISE EXCEPTION 'No autorizado: esta función es exclusiva del verificador en puerta';
    END IF;

    IF p_token IS NULL OR char_length(trim(p_token)) < 6 THEN
        RETURN jsonb_build_object('valid', false, 'reason', 'MALFORMED');
    END IF;

    SELECT * INTO v_inv
    FROM public.invitations
    WHERE token = trim(p_token)
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('valid', false, 'reason', 'NOT_FOUND');
    END IF;

    RETURN jsonb_build_object(
        'valid', true,
        'token', v_inv.token,
        'full_name', v_inv.full_name,
        'cupo', v_inv.cupo,
        'table_name', v_inv.table_name,
        'rsvp_status', v_inv.rsvp_status,
        'confirmed_count', v_inv.confirmed_count,
        'attendees', v_inv.attendees,
        'dietary_notes', v_inv.dietary_notes,
        'checkin_status', v_inv.checkin_status,
        'checked_in_at', v_inv.checked_in_at
    );
END;
$$;

REVOKE ALL ON FUNCTION public.verify_invitation_qr(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_invitation_qr(text) TO authenticated;

-- 6.5 Verificador en puerta: aprobar o rechazar ingreso (SOLO rol 'verifier')
CREATE OR REPLACE FUNCTION public.set_checkin_decision(p_token text, p_decision text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_role text;
    v_inv public.invitations%ROWTYPE;
BEGIN
    v_role := public.current_user_role();
    IF v_role IS DISTINCT FROM 'verifier' THEN
        RAISE EXCEPTION 'No autorizado: esta función es exclusiva del verificador en puerta';
    END IF;

    IF p_decision NOT IN ('approved', 'rejected') THEN
        RAISE EXCEPTION 'Decisión inválida: debe ser approved o rejected';
    END IF;

    UPDATE public.invitations
    SET checkin_status = p_decision,
        checked_in_at = now(),
        checked_in_by = auth.uid()
    WHERE token = trim(p_token)
    RETURNING * INTO v_inv;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('valid', false, 'reason', 'NOT_FOUND');
    END IF;

    RETURN jsonb_build_object(
        'valid', true,
        'token', v_inv.token,
        'full_name', v_inv.full_name,
        'cupo', v_inv.cupo,
        'table_name', v_inv.table_name,
        'rsvp_status', v_inv.rsvp_status,
        'confirmed_count', v_inv.confirmed_count,
        'attendees', v_inv.attendees,
        'checkin_status', v_inv.checkin_status,
        'checked_in_at', v_inv.checked_in_at
    );
END;
$$;

REVOKE ALL ON FUNCTION public.set_checkin_decision(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_checkin_decision(text, text) TO authenticated;

-- ============================================================
-- 7. MURO DE DESEOS (Persistencia opcional en la nube)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.wishes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    author_name text NOT NULL CHECK (char_length(trim(author_name)) >= 2),
    message text NOT NULL CHECK (char_length(trim(message)) >= 2 AND char_length(message) <= 600),
    created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.wishes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read wishes" ON public.wishes;
CREATE POLICY "Public can read wishes"
ON public.wishes FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Public can insert wishes" ON public.wishes;
CREATE POLICY "Public can insert wishes"
ON public.wishes FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Creator can delete wishes" ON public.wishes;
CREATE POLICY "Creator can delete wishes"
ON public.wishes FOR DELETE TO authenticated
USING (public.current_user_role() = 'creator');

-- ============================================================
-- 8. ASIGNACIÓN DE USUARIOS (Ejecutar DESPUÉS de crear los 2 usuarios en Authentication -> Users)
-- ============================================================
-- Ejemplo (reemplaza los correos por los que crees en Supabase Authentication):
--
-- INSERT INTO public.user_roles (user_id, role, display_name)
-- SELECT id, 'creator', 'Administrador de Invitaciones'
-- FROM auth.users WHERE email = 'creador@givana-xv.local'
-- ON CONFLICT (user_id) DO UPDATE SET role = 'creator';
--
-- INSERT INTO public.user_roles (user_id, role, display_name)
-- SELECT id, 'verifier', 'Verificador en Puerta'
-- FROM auth.users WHERE email = 'puerta@givana-xv.local'
-- ON CONFLICT (user_id) DO UPDATE SET role = 'verifier';

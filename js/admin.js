/* ============================================================
   ADMIN.JS — Portal del Encargado de Crear Invitaciones
   Auth (rol 'creator'), CRUD de invitaciones, URL + QR, CSV decorador
   ============================================================ */

(function () {
    'use strict';

    const state = {
        supabase: null,
        user: null,
        invitations: [],
        lastCreatedInvite: null
    };

    document.addEventListener('DOMContentLoaded', async () => {
        if (!window.AppSupabase) return;

        if (!window.AppSupabase.isConfigured()) {
            document.getElementById('configWarning')?.classList.remove('hidden');
        } else {
            state.supabase = window.AppSupabase.createClient();
        }

        bindEvents();
        await checkSession();
    });

    function bindEvents() {
        document.getElementById('loginForm')?.addEventListener('submit', handleLogin);
        document.getElementById('btnLogout')?.addEventListener('click', handleLogout);
        document.getElementById('inviteForm')?.addEventListener('submit', handleSaveInvite);
        document.getElementById('btnCancelEdit')?.addEventListener('click', resetForm);
        document.getElementById('searchInput')?.addEventListener('input', renderInvitations);
        document.getElementById('btnExportCsv')?.addEventListener('click', exportDecoratorCsv);

        document.getElementById('btnCopyCreatedUrl')?.addEventListener('click', () => {
            const url = document.getElementById('createdUrlInput')?.value;
            if (url) copyText(url, document.getElementById('btnCopyCreatedUrl'));
        });

        document.getElementById('btnViewCreatedQr')?.addEventListener('click', () => {
            if (state.lastCreatedInvite) openQrModal(state.lastCreatedInvite);
        });

        document.getElementById('btnCloseModal')?.addEventListener('click', closeQrModal);
        document.getElementById('qrModal')?.addEventListener('click', (e) => {
            if (e.target.id === 'qrModal') closeQrModal();
        });
    }

    async function checkSession() {
        if (!state.supabase) return;

        const { data: { session } } = await state.supabase.auth.getSession();
        if (!session) {
            showView('login');
            return;
        }

        const role = await fetchMyRole();
        if (role !== 'creator') {
            await state.supabase.auth.signOut();
            showLoginError('Este usuario no tiene permisos para crear invitaciones (rol requerido: Creador).');
            showView('login');
            return;
        }

        state.user = session.user;
        const idLabel = document.getElementById('creatorIdentity');
        if (idLabel) idLabel.textContent = `Conectado: ${session.user.email}`;
        showView('dashboard');
        await loadInvitations();
    }

    async function fetchMyRole() {
        const { data, error } = await state.supabase.rpc('get_my_role');
        if (error) return null;
        return data;
    }

    async function handleLogin(e) {
        e.preventDefault();
        hideLoginError();

        if (!state.supabase) {
            showLoginError('Primero configura SUPABASE_URL y SUPABASE_ANON_KEY en js/supabase-config.js.');
            return;
        }

        const rawUser = document.getElementById('loginUser')?.value;
        const password = document.getElementById('loginPass')?.value;
        const email = window.AppSupabase.normalizeLoginIdentifier(rawUser);

        const btn = document.getElementById('btnLoginSubmit');
        if (btn) { btn.disabled = true; btn.textContent = 'Verificando...'; }

        const { error } = await state.supabase.auth.signInWithPassword({ email, password });

        if (btn) { btn.disabled = false; btn.textContent = '🔐 Iniciar Sesión'; }

        if (error) {
            showLoginError('Usuario o contraseña incorrectos.');
            return;
        }

        await checkSession();
    }

    async function handleLogout() {
        if (state.supabase) await state.supabase.auth.signOut();
        state.user = null;
        state.invitations = [];
        showView('login');
    }

    function showView(name) {
        document.getElementById('loginView')?.classList.toggle('hidden', name !== 'login');
        document.getElementById('dashboardView')?.classList.toggle('hidden', name !== 'dashboard');
    }

    function showLoginError(msg) {
        const el = document.getElementById('loginError');
        if (!el) return;
        el.textContent = msg;
        el.classList.remove('hidden');
    }

    function hideLoginError() {
        document.getElementById('loginError')?.classList.add('hidden');
    }

    async function loadInvitations() {
        const { data, error } = await state.supabase
            .from('invitations')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) {
            document.getElementById('inviteList').innerHTML = `<p class="alert-box alert-box--error">Error cargando invitaciones: ${window.AppSupabase.escapeHtml(error.message)}</p>`;
            return;
        }

        state.invitations = data || [];
        updateKpis();
        renderInvitations();
    }

    function updateKpis() {
        const total = state.invitations.length;
        const cupos = state.invitations.reduce((acc, i) => acc + (Number(i.cupo) || 0), 0);
        const confirmed = state.invitations.reduce((acc, i) => acc + (i.rsvp_status === 'confirmed' ? (Number(i.confirmed_count) || 0) : 0), 0);
        const checkedIn = state.invitations
            .filter(i => i.checkin_status === 'approved')
            .reduce((acc, i) => acc + (i.confirmed_count > 0 ? Number(i.confirmed_count) : Number(i.cupo)), 0);

        document.getElementById('kpiTotalInvites').textContent = total;
        document.getElementById('kpiTotalCupos').textContent = cupos;
        document.getElementById('kpiConfirmedCupos').textContent = confirmed;
        document.getElementById('kpiCheckedIn').textContent = checkedIn;
    }

    async function handleSaveInvite(e) {
        e.preventDefault();
        const errBox = document.getElementById('formError');
        errBox?.classList.add('hidden');

        const editId = document.getElementById('editInviteId').value.trim();
        const fullName = document.getElementById('invFullName').value.trim();
        const cupo = parseInt(document.getElementById('invCupo').value, 10) || 1;
        const tableName = document.getElementById('invTable').value.trim();

        if (fullName.length < 2 || cupo < 1 || cupo > 20) {
            errBox.textContent = 'Ingresa un nombre válido y un cupo entre 1 y 20.';
            errBox.classList.remove('hidden');
            return;
        }

        const btn = document.getElementById('btnSaveInvite');
        btn.disabled = true;
        btn.textContent = 'Guardando...';

        let savedRecord = null;
        let dbError = null;

        if (editId) {
            const { data, error } = await state.supabase
                .from('invitations')
                .update({ full_name: fullName, cupo, table_name: tableName })
                .eq('id', editId)
                .select()
                .single();
            savedRecord = data;
            dbError = error;
        } else {
            const { data, error } = await state.supabase
                .from('invitations')
                .insert([{ full_name: fullName, cupo, table_name: tableName }])
                .select()
                .single();
            savedRecord = data;
            dbError = error;
        }

        btn.disabled = false;
        btn.textContent = editId ? '💾 Guardar Cambios' : '✨ Registrar y Generar URL';

        if (dbError) {
            errBox.textContent = dbError.message || 'No se pudo guardar la invitación.';
            errBox.classList.remove('hidden');
            return;
        }

        resetForm();
        showCreatedBanner(savedRecord, Boolean(editId));
        await loadInvitations();
    }

    function showCreatedBanner(invite, wasEdit) {
        state.lastCreatedInvite = invite;
        const banner = document.getElementById('createdBanner');
        const url = window.AppSupabase.buildInvitationUrl(invite.token);

        document.getElementById('createdTitle').textContent = wasEdit
            ? `✅ Invitación actualizada: ${invite.full_name}`
            : `✅ Invitación creada: ${invite.full_name} (${invite.cupo} cupo/s)`;
        document.getElementById('createdUrlInput').value = url;

        const waMsg = `¡Hola ${invite.full_name}! ✨ Te comparto con mucha ilusión la invitación digital a los XV años de Givana Naiad (14 de Noviembre, 2026). Tienes ${invite.cupo} ${invite.cupo === 1 ? 'cupo asignado' : 'cupos asignados'}. Ingresa aquí para ver tu Pase QR y confirmar los nombres de quienes asistirán: ${url}`;
        document.getElementById('btnShareCreatedWa').href = `https://wa.me/?text=${encodeURIComponent(waMsg)}`;

        banner.classList.remove('hidden');
    }

    function startEditInvite(invite) {
        document.getElementById('editInviteId').value = invite.id;
        document.getElementById('invFullName').value = invite.full_name;
        document.getElementById('invCupo').value = invite.cupo;
        document.getElementById('invTable').value = invite.table_name || '';

        document.getElementById('formHeading').textContent = '✏ Editar Invitación';
        document.getElementById('btnSaveInvite').textContent = '💾 Guardar Cambios';
        document.getElementById('btnCancelEdit').classList.remove('hidden');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function resetForm() {
        document.getElementById('editInviteId').value = '';
        document.getElementById('invFullName').value = '';
        document.getElementById('invCupo').value = '1';
        document.getElementById('invTable').value = '';
        document.getElementById('formHeading').textContent = '✨ Nueva Invitación';
        document.getElementById('btnSaveInvite').textContent = '✨ Registrar y Generar URL';
        document.getElementById('btnCancelEdit').classList.add('hidden');
        document.getElementById('formError').classList.add('hidden');
    }

    async function deleteInvite(invite) {
        const ok = window.confirm(`¿Eliminar la invitación de "${invite.full_name}"? Su código QR dejará de ser válido inmediatamente.`);
        if (!ok) return;

        const { error } = await state.supabase
            .from('invitations')
            .delete()
            .eq('id', invite.id);

        if (error) {
            window.alert('No se pudo eliminar: ' + error.message);
            return;
        }

        await loadInvitations();
    }

    function renderInvitations() {
        const container = document.getElementById('inviteList');
        const query = (document.getElementById('searchInput')?.value || '').trim().toLowerCase();
        const esc = window.AppSupabase.escapeHtml;

        const filtered = state.invitations.filter(inv => {
            if (!query) return true;
            const inName = inv.full_name.toLowerCase().includes(query);
            const inTable = (inv.table_name || '').toLowerCase().includes(query);
            const inAttendees = Array.isArray(inv.attendees) && inv.attendees.some(a =>
                `${a.firstName} ${a.lastName}`.toLowerCase().includes(query)
            );
            return inName || inTable || inAttendees;
        });

        if (filtered.length === 0) {
            container.innerHTML = `<p class="card__text">No hay invitaciones que coincidan.</p>`;
            return;
        }

        container.innerHTML = '';

        filtered.forEach(inv => {
            const url = window.AppSupabase.buildInvitationUrl(inv.token);
            const waText = `¡Hola ${inv.full_name}! ✨ Te reenvío tu invitación a los XV años de Givana Naiad (${inv.cupo} cupo/s). Abre este enlace para ver tu QR y confirmar asistencia: ${url}`;
            const waHref = `https://wa.me/?text=${encodeURIComponent(waText)}`;

            const rsvpBadge = getRsvpBadge(inv);
            const checkinBadge = getCheckinBadge(inv);

            let attendeesHtml = '';
            if (Array.isArray(inv.attendees) && inv.attendees.length > 0) {
                const names = inv.attendees.map(a => esc(`${a.firstName} ${a.lastName}`)).join(' · ');
                attendeesHtml = `<div class="invite-item__attendees"><strong>Asistentes:</strong> ${names}</div>`;
            }

            const item = document.createElement('article');
            item.className = 'invite-item';
            item.innerHTML = `
                <div class="invite-item__top">
                    <div>
                        <div class="invite-item__name">${esc(inv.full_name)}</div>
                        <div class="invite-item__sub">
                            Cupo: <strong>${inv.cupo}</strong>
                            ${inv.table_name ? ` · Mesa: <strong>${esc(inv.table_name)}</strong>` : ''}
                            ${inv.dietary_notes ? ` · Obs: ${esc(inv.dietary_notes)}` : ''}
                        </div>
                    </div>
                    <div class="invite-item__badges">
                        ${rsvpBadge}
                        ${checkinBadge}
                    </div>
                </div>
                ${attendeesHtml}
                <div class="invite-item__actions">
                    <button type="button" class="btn btn--sm btn--solid act-copy">📋 Copiar URL</button>
                    <a href="${waHref}" target="_blank" rel="noopener" class="btn btn--sm btn--whatsapp">💬 Enviar</a>
                    <button type="button" class="btn btn--sm act-qr">🎫 QR</button>
                    <button type="button" class="btn btn--sm act-edit">✏ Editar</button>
                    <button type="button" class="btn btn--sm btn--danger act-del">🗑 Eliminar</button>
                </div>
            `;

            item.querySelector('.act-copy').addEventListener('click', (e) => copyText(url, e.currentTarget));
            item.querySelector('.act-qr').addEventListener('click', () => openQrModal(inv));
            item.querySelector('.act-edit').addEventListener('click', () => startEditInvite(inv));
            item.querySelector('.act-del').addEventListener('click', () => deleteInvite(inv));

            container.appendChild(item);
        });
    }

    function getRsvpBadge(inv) {
        if (inv.rsvp_status === 'confirmed') {
            return `<span class="status-badge status-badge--confirmed">RSVP: ${inv.confirmed_count}/${inv.cupo}</span>`;
        }
        if (inv.rsvp_status === 'declined') {
            return `<span class="status-badge status-badge--declined">No asiste</span>`;
        }
        return `<span class="status-badge status-badge--pending">RSVP pendiente</span>`;
    }

    function getCheckinBadge(inv) {
        if (inv.checkin_status === 'approved') {
            return `<span class="status-badge status-badge--approved">✅ Ingresó</span>`;
        }
        if (inv.checkin_status === 'rejected') {
            return `<span class="status-badge status-badge--rejected">⛔ Rechazado</span>`;
        }
        return '';
    }

    function openQrModal(invite) {
        const modal = document.getElementById('qrModal');
        const qrBox = document.getElementById('modalQrContainer');
        const url = window.AppSupabase.buildInvitationUrl(invite.token);

        document.getElementById('modalGuestName').textContent = invite.full_name;
        document.getElementById('modalGuestCupo').textContent = `Cupo autorizado: ${invite.cupo} ${invite.cupo === 1 ? 'persona' : 'personas'}`;
        document.getElementById('modalInviteUrl').textContent = url;

        qrBox.innerHTML = '';
        if (typeof window.QRCode !== 'undefined') {
            new window.QRCode(qrBox, {
                text: window.AppSupabase.buildQrPayload(invite.token),
                width: 190,
                height: 190,
                colorDark: '#120b14',
                colorLight: '#ffffff',
                correctLevel: window.QRCode.CorrectLevel.H
            });
        }

        const copyBtn = document.getElementById('btnModalCopyUrl');
        copyBtn.onclick = () => copyText(url, copyBtn);

        modal.classList.add('open');
    }

    function closeQrModal() {
        document.getElementById('qrModal')?.classList.remove('open');
    }

    function copyText(text, btnEl) {
        navigator.clipboard?.writeText(text).then(() => {
            if (!btnEl) return;
            const prev = btnEl.textContent;
            btnEl.textContent = '✅ Copiado';
            setTimeout(() => { btnEl.textContent = prev; }, 1600);
        });
    }

    function exportDecoratorCsv() {
        const rows = [['Titular Invitacion', 'Nombre Asistente', 'Apellido Asistente', 'Estado RSVP', 'Cupo Total', 'Mesa', 'Observaciones', 'Estado Puerta']];

        state.invitations.forEach(inv => {
            const base = [
                inv.full_name,
                '',
                '',
                inv.rsvp_status,
                inv.cupo,
                inv.table_name || '',
                inv.dietary_notes || '',
                inv.checkin_status
            ];

            if (Array.isArray(inv.attendees) && inv.attendees.length > 0) {
                inv.attendees.forEach(att => {
                    rows.push([
                        inv.full_name,
                        att.firstName || '',
                        att.lastName || '',
                        inv.rsvp_status,
                        inv.cupo,
                        inv.table_name || '',
                        inv.dietary_notes || '',
                        inv.checkin_status
                    ]);
                });
            } else {
                rows.push(base);
            }
        });

        const csvContent = '\uFEFF' + rows
            .map(cols => cols.map(val => `"${String(val).replace(/"/g, '""')}"`).join(','))
            .join('\r\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = 'Lista-Invitados-Decorador-XV-Givana.csv';
        link.click();
    }

})();

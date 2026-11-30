/* ============================================================
   CHECKIN.JS — Verificador de Códigos QR en Puerta
   Auth (rol 'verifier'), Escáner QR, Validación y Aprobación/Rechazo
   ============================================================ */

(function () {
    'use strict';

    const state = {
        supabase: null,
        user: null,
        scanner: null,
        isScanning: false,
        lastScannedToken: null,
        isBusy: false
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
        document.getElementById('btnStartScan')?.addEventListener('click', startScanner);
        document.getElementById('btnStopScan')?.addEventListener('click', stopScanner);
        document.getElementById('manualForm')?.addEventListener('submit', handleManualSubmit);
    }

    async function checkSession() {
        if (!state.supabase) return;

        const { data: { session } } = await state.supabase.auth.getSession();
        if (!session) {
            showView('login');
            return;
        }

        const { data: role, error } = await state.supabase.rpc('get_my_role');
        if (error || role !== 'verifier') {
            await state.supabase.auth.signOut();
            showLoginError('Este usuario no corresponde al verificador de puerta (rol requerido: Verificador).');
            showView('login');
            return;
        }

        state.user = session.user;
        document.getElementById('verifierIdentity').textContent = `Conectado: ${session.user.email}`;
        showView('scanner');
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
        btn.disabled = true;
        btn.textContent = 'Verificando...';

        const { error } = await state.supabase.auth.signInWithPassword({ email, password });

        btn.disabled = false;
        btn.textContent = '🔐 Iniciar Sesión';

        if (error) {
            showLoginError('Usuario o contraseña incorrectos.');
            return;
        }

        await checkSession();
    }

    async function handleLogout() {
        await stopScanner();
        if (state.supabase) await state.supabase.auth.signOut();
        state.user = null;
        document.getElementById('scanResultArea')?.classList.add('hidden');
        showView('login');
    }

    function showView(name) {
        document.getElementById('loginView')?.classList.toggle('hidden', name !== 'login');
        document.getElementById('scannerView')?.classList.toggle('hidden', name !== 'scanner');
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

    // ============================================================
    // QR SCANNER
    // ============================================================
    async function startScanner() {
        const readerEl = document.getElementById('qrReader');
        const camErr = document.getElementById('cameraError');
        camErr?.classList.add('hidden');

        if (typeof window.Html5Qrcode === 'undefined') {
            camErr.textContent = 'No se pudo cargar el módulo de cámara.';
            camErr.classList.remove('hidden');
            return;
        }

        readerEl.classList.remove('hidden');
        if (!state.scanner) {
            state.scanner = new window.Html5Qrcode('qrReader');
        }

        try {
            await state.scanner.start(
                { facingMode: 'environment' },
                { fps: 10, qrbox: { width: 230, height: 230 } },
                onQrDecoded,
                () => { /* Ignorar lecturas vacías por frame */ }
            );
            state.isScanning = true;
            document.getElementById('btnStartScan').classList.add('hidden');
            document.getElementById('btnStopScan').classList.remove('hidden');
        } catch (err) {
            readerEl.classList.add('hidden');
            camErr.textContent = 'No se pudo acceder a la cámara. Verifica los permisos del navegador o usa el campo manual.';
            camErr.classList.remove('hidden');
        }
    }

    async function stopScanner() {
        if (state.scanner && state.isScanning) {
            try {
                await state.scanner.stop();
            } catch (_) { /* ignore */ }
        }
        state.isScanning = false;
        document.getElementById('qrReader')?.classList.add('hidden');
        document.getElementById('btnStartScan')?.classList.remove('hidden');
        document.getElementById('btnStopScan')?.classList.add('hidden');
    }

    async function onQrDecoded(decodedText) {
        if (state.isBusy) return;
        state.isBusy = true;
        await stopScanner();
        await verifyQrPayload(decodedText);
        state.isBusy = false;
    }

    async function handleManualSubmit(e) {
        e.preventDefault();
        const raw = document.getElementById('manualCodeInput')?.value.trim();
        if (!raw) return;

        // Permitir también pegar un token directo si coincide con formato hex/alphanumeric
        const directToken = /^[a-zA-Z0-9_-]{6,64}$/.test(raw)
            ? window.AppSupabase.buildQrPayload(raw)
            : raw;

        await verifyQrPayload(directToken);
    }

    async function verifyQrPayload(rawText) {
        const resultArea = document.getElementById('scanResultArea');
        const token = window.AppSupabase.parseQrPayload(rawText);

        if (!token) {
            renderInvalidResult('El código QR escaneado no pertenece a una invitación de este evento.');
            return;
        }

        resultArea.classList.remove('hidden');
        resultArea.innerHTML = `<div class="scan-result-card"><p class="card__text">Validando código QR...</p></div>`;

        const { data, error } = await state.supabase.rpc('verify_invitation_qr', {
            p_token: token
        });

        if (error) {
            renderInvalidResult(error.message || 'Error al verificar el código QR.');
            return;
        }

        if (!data || !data.valid) {
            renderInvalidResult('Código QR no válido: esta invitación no existe o fue eliminada.');
            return;
        }

        state.lastScannedToken = data.token;
        renderValidResult(data);
    }

    function renderInvalidResult(reason) {
        const resultArea = document.getElementById('scanResultArea');
        const esc = window.AppSupabase.escapeHtml;
        resultArea.classList.remove('hidden');
        resultArea.innerHTML = `
            <div class="scan-result-card scan-result-card--invalid">
                <span style="font-size: 2.6rem;">❌</span>
                <h3 class="card__title" style="color: #ffcdd2; margin-top: 8px;">QR NO VÁLIDO</h3>
                <p class="card__text" style="color: #ffcdd2;">${esc(reason)}</p>
                <div class="btn-group" style="margin-top: 16px;">
                    <button type="button" class="btn btn--solid btn--sm" id="btnScanNext">📷 Escanear Otro QR</button>
                </div>
            </div>
        `;
        document.getElementById('btnScanNext')?.addEventListener('click', resetForNextScan);
    }

    function renderValidResult(inv) {
        const resultArea = document.getElementById('scanResultArea');
        const esc = window.AppSupabase.escapeHtml;

        let statusBanner = `<span class="status-badge status-badge--pending">⏳ Pendiente de ingreso</span>`;
        let warningHtml = '';

        if (inv.checkin_status === 'approved') {
            const timeStr = inv.checked_in_at
                ? new Date(inv.checked_in_at).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })
                : '';
            statusBanner = `<span class="status-badge status-badge--approved">✅ INGRESO YA APROBADO ${timeStr ? `(${timeStr})` : ''}</span>`;
            warningHtml = `<div class="alert-box alert-box--warn">⚠️ <strong>Atención:</strong> Este QR ya registró un ingreso anteriormente. Verifica si es un duplicado antes de aprobar.</div>`;
        } else if (inv.checkin_status === 'rejected') {
            statusBanner = `<span class="status-badge status-badge--rejected">⛔ INGRESO RECHAZADO</span>`;
            warningHtml = `<div class="alert-box alert-box--error">Este pase fue marcado como rechazado anteriormente.</div>`;
        }

        let attendeesHtml = '';
        if (Array.isArray(inv.attendees) && inv.attendees.length > 0) {
            const list = inv.attendees.map(a => `<li>${esc(a.firstName)} ${esc(a.lastName)}</li>`).join('');
            attendeesHtml = `
                <div class="invite-item__attendees" style="text-align: left; margin-top: 12px;">
                    <strong>Asistentes confirmados (${inv.confirmed_count}):</strong>
                    <ul style="margin: 6px 0 0 18px;">${list}</ul>
                </div>
            `;
        } else if (inv.rsvp_status === 'declined') {
            attendeesHtml = `<div class="alert-box alert-box--warn">El invitado había indicado en RSVP que no asistiría.</div>`;
        }

        resultArea.classList.remove('hidden');
        resultArea.innerHTML = `
            <div class="scan-result-card scan-result-card--valid">
                ${statusBanner}
                <h3 class="card__title" style="font-size: 1.45rem; margin-top: 12px;">${esc(inv.full_name)}</h3>
                <div class="qr-pass__meta" style="margin: 12px 0;">
                    <div class="qr-pass__stat">
                        <span class="qr-pass__stat-label">Cupo Autorizado</span>
                        <span class="qr-pass__stat-value">${inv.cupo} ${inv.cupo === 1 ? 'persona' : 'personas'}</span>
                    </div>
                    <div class="qr-pass__stat">
                        <span class="qr-pass__stat-label">Mesa</span>
                        <span class="qr-pass__stat-value">${inv.table_name ? esc(inv.table_name) : 'Por asignar'}</span>
                    </div>
                </div>
                ${attendeesHtml}
                ${warningHtml}
                <div class="decision-actions">
                    <button type="button" class="btn btn--whatsapp" id="btnApproveEntry">✅ Aprobar Ingreso</button>
                    <button type="button" class="btn btn--danger" id="btnRejectEntry">⛔ Rechazar Ingreso</button>
                </div>
                <div class="btn-group" style="margin-top: 14px;">
                    <button type="button" class="btn btn--sm" id="btnScanNext">📷 Escanear Siguiente</button>
                </div>
            </div>
        `;

        document.getElementById('btnApproveEntry')?.addEventListener('click', () => sendDecision('approved'));
        document.getElementById('btnRejectEntry')?.addEventListener('click', () => sendDecision('rejected'));
        document.getElementById('btnScanNext')?.addEventListener('click', resetForNextScan);
    }

    async function sendDecision(decision) {
        if (!state.lastScannedToken) return;
        const btnApprove = document.getElementById('btnApproveEntry');
        const btnReject = document.getElementById('btnRejectEntry');
        if (btnApprove) btnApprove.disabled = true;
        if (btnReject) btnReject.disabled = true;

        const { data, error } = await state.supabase.rpc('set_checkin_decision', {
            p_token: state.lastScannedToken,
            p_decision: decision
        });

        if (error || !data || !data.valid) {
            window.alert('No se pudo registrar la decisión: ' + (error?.message || 'Error desconocido'));
            if (btnApprove) btnApprove.disabled = false;
            if (btnReject) btnReject.disabled = false;
            return;
        }

        renderValidResult(data);
    }

    function resetForNextScan() {
        document.getElementById('manualCodeInput').value = '';
        document.getElementById('scanResultArea').classList.add('hidden');
        startScanner();
    }

})();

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
            showLoginError('Este usuario no corresponde al verificador de puerta.');
            showView('login');
            return;
        }

        state.user = session.user;
        document.getElementById('verifierIdentity').textContent = `Sesión: ${session.user.email}`;
        showView('scanner');
    }

    async function handleLogin(e) {
        e.preventDefault();
        hideLoginError();

        if (!state.supabase) {
            showLoginError('Configura SUPABASE_URL y SUPABASE_ANON_KEY en js/supabase-config.js.');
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
        btn.textContent = 'Iniciar sesión';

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
        const stageEl = document.getElementById('scannerStage');
        const camErr = document.getElementById('cameraError');
        const liveBadge = document.getElementById('liveIndicator');
        camErr?.classList.add('hidden');

        if (typeof window.Html5Qrcode === 'undefined') {
            camErr.textContent = 'No se pudo cargar el módulo de cámara.';
            camErr.classList.remove('hidden');
            return;
        }

        stageEl.classList.remove('hidden');
        if (!state.scanner) {
            state.scanner = new window.Html5Qrcode('qrReader');
        }

        try {
            await state.scanner.start(
                { facingMode: 'environment' },
                { fps: 10, qrbox: { width: 230, height: 230 } },
                onQrDecoded,
                () => { /* Ignorar lecturas vacías */ }
            );
            state.isScanning = true;
            liveBadge?.classList.remove('hidden');
            document.getElementById('btnStartScan').classList.add('hidden');
            document.getElementById('btnStopScan').classList.remove('hidden');
        } catch (err) {
            stageEl.classList.add('hidden');
            liveBadge?.classList.add('hidden');
            camErr.textContent = 'No se pudo acceder a la cámara. Verifica los permisos del navegador o usa el ingreso manual.';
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
        document.getElementById('scannerStage')?.classList.add('hidden');
        document.getElementById('liveIndicator')?.classList.add('hidden');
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
        resultArea.innerHTML = `<div class="scan-result"><p class="p-card__sub">Validando código QR...</p></div>`;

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
            <div class="scan-result scan-result--invalid">
                <span class="p-badge p-badge--error">QR NO VÁLIDO</span>
                <h3 class="p-card__title" style="color: var(--p-error-text); margin-top: 12px;">Acceso denegado</h3>
                <p class="p-card__sub" style="color: var(--p-error-text);">${esc(reason)}</p>
                <div class="p-btn-group" style="justify-content: center; margin-top: 16px;">
                    <button type="button" class="p-btn p-btn--primary" id="btnScanNext">Escanear otro QR</button>
                </div>
            </div>
        `;
        document.getElementById('btnScanNext')?.addEventListener('click', resetForNextScan);
    }

    function renderValidResult(inv) {
        const resultArea = document.getElementById('scanResultArea');
        const esc = window.AppSupabase.escapeHtml;

        let statusBanner = `<span class="p-badge">Puerta: Pendiente de ingreso</span>`;
        let warningHtml = '';

        if (inv.checkin_status === 'approved') {
            const timeStr = inv.checked_in_at
                ? new Date(inv.checked_in_at).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })
                : '';
            statusBanner = `<span class="p-badge p-badge--success">Puerta: Ingreso aprobado ${timeStr ? `(${timeStr})` : ''}</span>`;
            warningHtml = `<div class="p-alert p-alert--warn"><strong>Atención:</strong> Este QR ya registró un ingreso anteriormente${timeStr ? ` a las ${timeStr}` : ''}. Verifica si es un duplicado antes de aprobar nuevamente.</div>`;
        } else if (inv.checkin_status === 'rejected') {
            statusBanner = `<span class="p-badge p-badge--error">Puerta: Ingreso rechazado</span>`;
            warningHtml = `<div class="p-alert p-alert--error">Este pase fue marcado como rechazado previamente.</div>`;
        }

        const rsvpInfo = inv.rsvp_status === 'confirmed'
            ? `RSVP confirmado: ${inv.confirmed_count} de ${inv.cupo}`
            : (inv.rsvp_status === 'declined' ? 'RSVP: Marcado como No asiste' : 'RSVP: Pendiente por confirmar');

        resultArea.classList.remove('hidden');
        resultArea.innerHTML = `
            <div class="scan-result scan-result--valid">
                ${statusBanner}
                <h3 class="p-card__title" style="font-size: 1.35rem; margin-top: 12px;">${esc(inv.full_name)}</h3>
                <p class="p-card__sub">${esc(rsvpInfo)}${inv.table_name ? ` · Mesa: ${esc(inv.table_name)}` : ''}</p>

                <div class="scan-meta-grid">
                    <div class="scan-meta-box">
                        <span class="scan-meta-box__label">Cupo autorizado</span>
                        <span class="scan-meta-box__val">${inv.cupo} ${inv.cupo === 1 ? 'persona' : 'personas'}</span>
                    </div>
                    <div class="scan-meta-box">
                        <span class="scan-meta-box__label">Estado RSVP</span>
                        <span class="scan-meta-box__val">${inv.rsvp_status === 'confirmed' ? 'Confirmado' : (inv.rsvp_status === 'declined' ? 'Declinado' : 'Pendiente')}</span>
                    </div>
                </div>

                ${warningHtml}

                <div class="decision-actions">
                    <button type="button" class="p-btn p-btn--success p-btn--lg" id="btnApproveEntry">Aprobar ingreso</button>
                    <button type="button" class="p-btn p-btn--danger-solid p-btn--lg" id="btnRejectEntry">Rechazar ingreso</button>
                </div>

                <div class="p-btn-group" style="justify-content: center; margin-top: 14px;">
                    <button type="button" class="p-btn p-btn--sm" id="btnScanNext">Escanear siguiente</button>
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

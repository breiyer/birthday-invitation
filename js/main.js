/* ============================================================
   MAIN.JS — Invitación XV Años Givana Naiad
   Countdown, Scroll Reveal, Parallax, Lanterns, Stars,
   Fairy Lights, Particles, Music Engine, QR Pass & RSVP
   ============================================================ */

(function () {
    'use strict';

    const CONFIG = {
        eventDate: '2026-11-14T20:00:00',
        lanternCount: 14,
        starCount: 80,
        fairyLightCount: 18,
        particleCount: 24,
        revealThreshold: 0.15,
        parallaxSpeed: 0.3,
        whatsappNumber: '573133972380',
        whatsappDefaultMessage: '¡Hola! Confirmo mi asistencia a los XV de Givana Naiad.'
    };

    const state = {
        supabase: null,
        inviteToken: null,
        invitation: null,
        maxCupo: 4,
        selectedCupo: 1,
        attendStatus: 'confirmed'
    };

    document.addEventListener('DOMContentLoaded', () => {
        if (window.AppSupabase) {
            state.supabase = window.AppSupabase.createClient();
        }

        initInvitationOverlay();
        initCountdown();
        initScrollReveal();
        initParallax();
        generateStars();
        generateFairyLights();
        generateLanterns();
        generateParticles();
        initMusicPlayer();
        initPersonalizedInvitation();
        initRSVPForm();
        initWishesWall();
        updateWhatsAppButton();
        initSmoothScroll();
    });

    // ============================================================
    // INVITATION OVERLAY (Open button)
    // ============================================================
    function initInvitationOverlay() {
        const overlay = document.getElementById('invitationOverlay');
        const btnOpen = document.getElementById('btnOpenInvitation');

        if (!overlay || !btnOpen) return;

        btnOpen.addEventListener('click', () => {
            overlay.classList.add('hidden');
            document.body.style.overflow = '';
            playBackgroundMusic();
            setTimeout(() => checkReveal(), 300);
        });

        document.body.style.overflow = 'hidden';
    }

    // ============================================================
    // COUNTDOWN TIMER
    // ============================================================
    function initCountdown() {
        const eventDate = new Date(CONFIG.eventDate).getTime();
        const daysEl = document.getElementById('days');
        const hoursEl = document.getElementById('hours');
        const minutesEl = document.getElementById('minutes');
        const secondsEl = document.getElementById('seconds');

        if (!daysEl) return;

        function update() {
            const diff = eventDate - Date.now();
            if (diff <= 0) {
                daysEl.textContent = '00';
                hoursEl.textContent = '00';
                minutesEl.textContent = '00';
                secondsEl.textContent = '00';
                return;
            }

            const d = Math.floor(diff / 86400000);
            const h = Math.floor((diff % 86400000) / 3600000);
            const m = Math.floor((diff % 3600000) / 60000);
            const s = Math.floor((diff % 60000) / 1000);

            animateNumber(daysEl, d);
            animateNumber(hoursEl, h);
            animateNumber(minutesEl, m);
            animateNumber(secondsEl, s);
        }

        function animateNumber(el, value) {
            const str = String(value).padStart(2, '0');
            if (el.textContent !== str) {
                el.style.transform = 'rotateX(90deg)';
                el.style.opacity = '0.3';
                setTimeout(() => {
                    el.textContent = str;
                    el.style.transform = 'rotateX(0deg)';
                    el.style.opacity = '1';
                }, 200);
            }
        }

        update();
        setInterval(update, 1000);
    }

    // ============================================================
    // SCROLL REVEAL
    // ============================================================
    let revealObserver;

    function initScrollReveal() {
        const revealElements = document.querySelectorAll('.reveal, .reveal-left, .reveal-right, .reveal-scale');

        if ('IntersectionObserver' in window) {
            revealObserver = new IntersectionObserver((entries) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('active');
                        revealObserver.unobserve(entry.target);
                    }
                });
            }, {
                threshold: CONFIG.revealThreshold,
                rootMargin: '0px 0px -50px 0px'
            });

            revealElements.forEach(el => revealObserver.observe(el));
        } else {
            revealElements.forEach(el => el.classList.add('active'));
        }
    }

    function checkReveal() {
        const revealElements = document.querySelectorAll('.reveal:not(.active), .reveal-left:not(.active), .reveal-right:not(.active), .reveal-scale:not(.active)');
        revealElements.forEach(el => {
            const rect = el.getBoundingClientRect();
            if (rect.top < window.innerHeight * 0.88) {
                el.classList.add('active');
                if (revealObserver) revealObserver.unobserve(el);
            }
        });
    }

    // ============================================================
    // PARALLAX
    // ============================================================
    function initParallax() {
        const parallaxElements = document.querySelectorAll('[data-parallax]');
        if (parallaxElements.length === 0) return;

        let ticking = false;

        window.addEventListener('scroll', () => {
            if (!ticking) {
                requestAnimationFrame(() => {
                    const scrollY = window.pageYOffset;
                    parallaxElements.forEach(el => {
                        const speed = parseFloat(el.dataset.parallax) || CONFIG.parallaxSpeed;
                        const rect = el.parentElement.getBoundingClientRect();
                        const offset = (rect.top + window.pageYOffset) - scrollY;
                        el.style.transform = `translateY(${offset * speed * 0.3}px)`;
                    });
                    ticking = false;
                });
                ticking = true;
            }
        }, { passive: true });
    }

    // ============================================================
    // ATMOSPHERIC GENERATORS (Stars, Fairy Lights, Lanterns, Sparkles)
    // ============================================================
    function generateStars() {
        const container = document.getElementById('starsContainer');
        if (!container) return;

        for (let i = 0; i < CONFIG.starCount; i++) {
            const star = document.createElement('div');
            star.className = 'star';
            const size = Math.random() * 2.5 + 0.5;
            star.style.cssText = `
                width: ${size}px;
                height: ${size}px;
                left: ${Math.random() * 100}%;
                top: ${Math.random() * 100}%;
                --twinkle-duration: ${2 + Math.random() * 4}s;
                --twinkle-delay: ${Math.random() * 5}s;
                opacity: ${0.3 + Math.random() * 0.5};
            `;
            container.appendChild(star);
        }
    }

    function generateFairyLights() {
        const container = document.getElementById('fairyLightsContainer');
        if (!container) return;

        for (let i = 0; i < CONFIG.fairyLightCount; i++) {
            const orb = document.createElement('div');
            orb.className = 'fairy-light';
            const size = 10 + Math.random() * 18;
            orb.style.cssText = `
                width: ${size}px;
                height: ${size}px;
                left: ${Math.random() * 100}%;
                top: ${Math.random() * 100}%;
                --fl-dur: ${4 + Math.random() * 4}s;
                --fl-delay: ${Math.random() * 4}s;
            `;
            container.appendChild(orb);
        }
    }

    function generateLanterns() {
        const container = document.getElementById('lanternsContainer');
        if (!container) return;

        for (let i = 0; i < CONFIG.lanternCount; i++) {
            const lantern = document.createElement('div');
            lantern.className = 'lantern';
            const size = 0.7 + Math.random() * 0.6;
            lantern.style.cssText = `
                left: ${Math.random() * 100}%;
                --duration: ${9 + Math.random() * 8}s;
                --delay: ${Math.random() * 10}s;
                transform: scale(${size});
            `;
            container.appendChild(lantern);
        }
    }

    function generateParticles() {
        const container = document.getElementById('particlesContainer');
        if (!container) return;

        for (let i = 0; i < CONFIG.particleCount; i++) {
            const particle = document.createElement('div');
            particle.className = 'particle';
            particle.style.cssText = `
                left: ${Math.random() * 100}%;
                top: ${50 + Math.random() * 50}%;
                --p-duration: ${6 + Math.random() * 8}s;
                --p-delay: ${Math.random() * 10}s;
            `;
            container.appendChild(particle);
        }
    }

    // ============================================================
    // MUSIC ENGINE (MP3 + Fairytale Web Audio Synth Fallback)
    // ============================================================
    let audioCtx = null;
    let synthPlaying = false;
    let synthTimer = null;
    let synthGain = null;

    const FAIRY_MELODY = [
        { f: 523.25, d: 1.0 }, { f: 659.25, d: 1.0 }, { f: 783.99, d: 1.5 }, { f: 659.25, d: 0.5 },
        { f: 587.33, d: 1.0 }, { f: 523.25, d: 1.5 }, { f: 493.88, d: 0.5 }, { f: 440.00, d: 2.0 },
        { f: 440.00, d: 1.0 }, { f: 523.25, d: 1.0 }, { f: 659.25, d: 1.5 }, { f: 587.33, d: 0.5 },
        { f: 523.25, d: 1.0 }, { f: 493.88, d: 1.0 }, { f: 392.00, d: 2.0 },
        { f: 392.00, d: 1.0 }, { f: 523.25, d: 1.0 }, { f: 587.33, d: 1.0 }, { f: 659.25, d: 1.5 },
        { f: 698.46, d: 0.5 }, { f: 659.25, d: 1.0 }, { f: 587.33, d: 1.0 }, { f: 523.25, d: 2.0 }
    ];

    function getAudioContext() {
        if (!audioCtx) {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            if (AudioContextClass) audioCtx = new AudioContextClass();
        }
        if (audioCtx && audioCtx.state === 'suspended') {
            audioCtx.resume();
        }
        return audioCtx;
    }

    function playMusicBoxChime(freq, time, duration) {
        if (!audioCtx) return;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        const overtone = audioCtx.createOscillator();
        const overtoneGain = audioCtx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, time);
        overtone.type = 'triangle';
        overtone.frequency.setValueAtTime(freq * 2.01, time);

        const attack = 0.005;
        const decay = duration * 0.9;

        gain.gain.setValueAtTime(0, time);
        gain.gain.linearRampToValueAtTime(0.18, time + attack);
        gain.gain.exponentialRampToValueAtTime(0.0001, time + attack + decay);

        overtoneGain.gain.setValueAtTime(0, time);
        overtoneGain.gain.linearRampToValueAtTime(0.04, time + attack);
        overtoneGain.gain.exponentialRampToValueAtTime(0.0001, time + attack + (decay * 0.5));

        osc.connect(gain);
        overtone.connect(overtoneGain);
        gain.connect(synthGain || audioCtx.destination);
        overtoneGain.connect(synthGain || audioCtx.destination);

        osc.start(time);
        overtone.start(time);
        osc.stop(time + attack + decay);
        overtone.stop(time + attack + decay);
    }

    function startMusicBox() {
        const ctx = getAudioContext();
        if (!ctx) return;

        synthPlaying = true;
        const musicBtn = document.getElementById('musicToggle');
        if (musicBtn) musicBtn.classList.add('playing');

        if (!synthGain) {
            synthGain = ctx.createGain();
            synthGain.gain.setValueAtTime(0.55, ctx.currentTime);
            const delay = ctx.createDelay();
            delay.delayTime.value = 0.28;
            const delayGain = ctx.createGain();
            delayGain.gain.value = 0.25;
            synthGain.connect(delay);
            delay.connect(delayGain);
            delayGain.connect(delay);
            delayGain.connect(ctx.destination);
            synthGain.connect(ctx.destination);
        }

        let step = 0;
        const tempo = 0.55;

        function scheduleNext() {
            if (!synthPlaying) return;
            const item = FAIRY_MELODY[step];
            playMusicBoxChime(item.f, ctx.currentTime + 0.05, item.d * tempo);
            step = (step + 1) % FAIRY_MELODY.length;
            synthTimer = setTimeout(scheduleNext, item.d * tempo * 1000);
        }

        scheduleNext();
    }

    function stopMusicBox() {
        synthPlaying = false;
        if (synthTimer) {
            clearTimeout(synthTimer);
            synthTimer = null;
        }
        const musicBtn = document.getElementById('musicToggle');
        if (musicBtn) musicBtn.classList.remove('playing');
    }

    function playBackgroundMusic() {
        const audio = document.getElementById('bgMusic');
        const musicBtn = document.getElementById('musicToggle');
        const sourceEl = audio ? audio.querySelector('source') : null;
        const hasSource = audio && (audio.getAttribute('src') || (sourceEl && sourceEl.getAttribute('src')));

        if (hasSource) {
            audio.volume = 0.4;
            audio.play().then(() => {
                if (musicBtn) musicBtn.classList.add('playing');
            }).catch(() => {
                startMusicBox();
            });
        } else {
            startMusicBox();
        }
    }

    function pauseBackgroundMusic() {
        const audio = document.getElementById('bgMusic');
        if (audio && !audio.paused) audio.pause();
        stopMusicBox();
    }

    function toggleBackgroundMusic() {
        const audio = document.getElementById('bgMusic');
        const musicBtn = document.getElementById('musicToggle');
        const isAudioPlaying = audio && !audio.paused;

        if (isAudioPlaying || synthPlaying) {
            pauseBackgroundMusic();
            if (musicBtn) musicBtn.classList.remove('playing');
        } else {
            playBackgroundMusic();
        }
    }

    function initMusicPlayer() {
        const musicBtn = document.getElementById('musicToggle');
        if (!musicBtn) return;
        musicBtn.addEventListener('click', toggleBackgroundMusic);
    }

    // ============================================================
    // PERSONALIZED INVITATION & QR PASS (?inv=<token>)
    // ============================================================
    async function initPersonalizedInvitation() {
        const params = new URLSearchParams(window.location.search);
        const token = params.get('inv');
        if (!token) return;

        state.inviteToken = token.trim();
        const passSection = document.getElementById('paseDigital');
        if (passSection) passSection.style.display = 'flex';

        if (!state.supabase) {
            showInvalidPass('Falta configurar la conexión con Supabase en js/supabase-config.js.');
            return;
        }

        const { data, error } = await state.supabase.rpc('get_invitation_by_token', {
            p_token: state.inviteToken
        });

        if (error || !data || !data.found) {
            showInvalidPass();
            return;
        }

        state.invitation = data;
        state.maxCupo = Number(data.cupo) || 1;
        state.selectedCupo = data.confirmed_count > 0 ? Math.min(data.confirmed_count, state.maxCupo) : state.maxCupo;

        applyInvitationToUI(data);
    }

    function showInvalidPass(customMessage) {
        const validBox = document.getElementById('qrPassValidContent');
        const invalidBox = document.getElementById('qrPassInvalidContent');
        if (validBox) validBox.style.display = 'none';
        if (invalidBox) {
            invalidBox.style.display = 'block';
            if (customMessage) {
                const p = invalidBox.querySelector('.card__text');
                if (p) p.textContent = customMessage;
            }
        }
    }

    function applyInvitationToUI(inv) {
        const cupoLabel = `${inv.cupo} ${inv.cupo === 1 ? 'persona' : 'personas'}`;

        // Overlay personalization
        const greeting = document.getElementById('overlayGreeting');
        const badge = document.getElementById('overlayGuestBadge');
        if (greeting) greeting.textContent = `¡Hola, ${inv.full_name}!`;
        if (badge) {
            badge.textContent = `🎫 Pase asignado: ${cupoLabel}`;
            badge.style.display = 'inline-flex';
        }

        // QR Pass Card
        const nameEl = document.getElementById('qrGuestName');
        const cupoEl = document.getElementById('qrGuestCupo');
        if (nameEl) nameEl.textContent = inv.full_name;
        if (cupoEl) cupoEl.textContent = cupoLabel;

        updateQrStatusBadge(inv);
        renderQrCode(inv);

        // Personalize RSVP section
        const inviteHeader = document.getElementById('rsvpInviteHeader');
        const genericNameGroup = document.getElementById('rsvpGenericNameGroup');
        const genericNameInput = document.getElementById('rsvpName');
        const inviteNameEl = document.getElementById('rsvpInviteName');
        const inviteMaxEl = document.getElementById('rsvpInviteMaxCupo');
        const goToQrBtn = document.getElementById('btnGoToQr');

        if (inviteHeader) inviteHeader.style.display = 'block';
        if (genericNameGroup) genericNameGroup.style.display = 'none';
        if (genericNameInput) genericNameInput.required = false;
        if (inviteNameEl) inviteNameEl.textContent = inv.full_name;
        if (inviteMaxEl) inviteMaxEl.textContent = `Cupo máximo autorizado: ${cupoLabel}`;
        if (goToQrBtn) goToQrBtn.style.display = 'inline-flex';

        if (inv.rsvp_status === 'declined') {
            setAttendanceChoice('declined');
        } else {
            setAttendanceChoice('confirmed');
        }

        const dietEl = document.getElementById('rsvpDiet');
        if (dietEl && inv.dietary_notes) {
            dietEl.value = inv.dietary_notes;
        }

        updateStepperUI();
        renderAttendeeInputs(inv.attendees || []);
        updateWhatsAppButton(inv.full_name, state.selectedCupo, inv.attendees);
    }

    function updateQrStatusBadge(inv) {
        const badge = document.getElementById('qrStatusBadge');
        if (!badge) return;

        badge.className = 'status-badge';
        if (inv.checkin_status === 'approved') {
            badge.classList.add('status-badge--approved');
            badge.textContent = '✅ Ingreso aprobado en puerta';
        } else if (inv.checkin_status === 'rejected') {
            badge.classList.add('status-badge--rejected');
            badge.textContent = '⛔ Ingreso rechazado';
        } else if (inv.rsvp_status === 'confirmed') {
            badge.classList.add('status-badge--confirmed');
            badge.textContent = `✅ Asistencia confirmada (${inv.confirmed_count} de ${inv.cupo})`;
        } else if (inv.rsvp_status === 'declined') {
            badge.classList.add('status-badge--declined');
            badge.textContent = '❌ No podrá asistir';
        } else {
            badge.classList.add('status-badge--pending');
            badge.textContent = '⏳ Pendiente de confirmar nombres';
        }
    }

    function renderQrCode(inv) {
        const container = document.getElementById('qrCodeContainer');
        if (!container || typeof window.QRCode === 'undefined' || !window.AppSupabase) return;

        container.innerHTML = '';
        const payload = window.AppSupabase.buildQrPayload(inv.token);

        new window.QRCode(container, {
            text: payload,
            width: 190,
            height: 190,
            colorDark: '#120b14',
            colorLight: '#ffffff',
            correctLevel: window.QRCode.CorrectLevel.H
        });

        const downloadBtn = document.getElementById('btnDownloadQr');
        if (downloadBtn) {
            downloadBtn.onclick = () => downloadQrPassImage(inv, container);
        }
    }

    function downloadQrPassImage(inv, qrContainer) {
        const qrCanvas = qrContainer.querySelector('canvas');
        const qrImg = qrContainer.querySelector('img');
        const source = qrCanvas || qrImg;
        if (!source) return;

        const cardCanvas = document.createElement('canvas');
        cardCanvas.width = 640;
        cardCanvas.height = 820;
        const ctx = cardCanvas.getContext('2d');

        // Background
        const grad = ctx.createLinearGradient(0, 0, 0, 820);
        grad.addColorStop(0, '#1a0f2e');
        grad.addColorStop(1, '#0d0811');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 640, 820);

        // Gold border
        ctx.strokeStyle = '#d4af37';
        ctx.lineWidth = 4;
        ctx.strokeRect(24, 24, 592, 772);

        // Header text
        ctx.fillStyle = '#d4af37';
        ctx.textAlign = 'center';
        ctx.font = 'bold 34px Georgia, serif';
        ctx.fillText('Mis XV Años — Givana Naiad', 320, 95);

        ctx.fillStyle = '#e6e6fa';
        ctx.font = '20px sans-serif';
        ctx.fillText('14 de Noviembre, 2026 • 8:00 PM', 320, 132);
        ctx.fillText('AURA | Patio de Eventos', 320, 162);

        // Guest info
        ctx.fillStyle = '#fdf8f5';
        ctx.font = 'bold 28px Georgia, serif';
        ctx.fillText(inv.full_name, 320, 225);

        ctx.fillStyle = '#f5e6a3';
        ctx.font = '22px sans-serif';
        ctx.fillText(`Cupo autorizado: ${inv.cupo} ${inv.cupo === 1 ? 'persona' : 'personas'}`, 320, 265);

        // White QR frame
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(145, 305, 350, 350);
        ctx.drawImage(source, 170, 330, 300, 300);

        ctx.fillStyle = '#c0b0cc';
        ctx.font = '18px sans-serif';
        ctx.fillText('Presenta este código QR en la entrada del evento', 320, 710);
        ctx.fillStyle = '#8a7a96';
        ctx.font = '14px monospace';
        ctx.fillText(`REF: ${inv.token}`, 320, 750);

        const link = document.createElement('a');
        link.download = `Pase-XV-Givana-${inv.full_name.replace(/\s+/g, '_')}.png`;
        link.href = cardCanvas.toDataURL('image/png');
        link.click();
    }

    // ============================================================
    // RSVP MULTI-ATTENDEE FORM
    // ============================================================
    function initRSVPForm() {
        const form = document.getElementById('rsvpForm');
        const btnYes = document.getElementById('btnAttendYes');
        const btnNo = document.getElementById('btnAttendNo');
        const btnMinus = document.getElementById('btnCupoMinus');
        const btnPlus = document.getElementById('btnCupoPlus');
        const btnEdit = document.getElementById('btnEditRsvp');

        if (!form) return;

        if (btnYes) btnYes.addEventListener('click', () => setAttendanceChoice('confirmed'));
        if (btnNo) btnNo.addEventListener('click', () => setAttendanceChoice('declined'));

        if (btnMinus) {
            btnMinus.addEventListener('click', () => {
                if (state.selectedCupo > 1) {
                    state.selectedCupo -= 1;
                    updateStepperUI();
                    renderAttendeeInputs(collectCurrentAttendeeValues());
                }
            });
        }

        if (btnPlus) {
            btnPlus.addEventListener('click', () => {
                if (state.selectedCupo < state.maxCupo) {
                    state.selectedCupo += 1;
                    updateStepperUI();
                    renderAttendeeInputs(collectCurrentAttendeeValues());
                }
            });
        }

        if (btnEdit) {
            btnEdit.addEventListener('click', () => {
                form.style.display = 'flex';
                const success = document.getElementById('rsvpSuccess');
                if (success) success.classList.remove('show');
            });
        }

        // Initial render for default demo state
        updateStepperUI();
        renderAttendeeInputs([]);

        form.addEventListener('submit', handleRsvpSubmit);
    }

    function setAttendanceChoice(status) {
        state.attendStatus = status;
        const hiddenInput = document.getElementById('rsvpAttendValue');
        const btnYes = document.getElementById('btnAttendYes');
        const btnNo = document.getElementById('btnAttendNo');
        const cupoGroup = document.getElementById('rsvpCupoGroup');
        const attendeesGroup = document.getElementById('rsvpAttendeesGroup');

        if (hiddenInput) hiddenInput.value = status;
        if (btnYes) btnYes.setAttribute('aria-pressed', status === 'confirmed' ? 'true' : 'false');
        if (btnNo) btnNo.setAttribute('aria-pressed', status === 'declined' ? 'true' : 'false');

        const showAttendees = status === 'confirmed';
        if (cupoGroup) cupoGroup.style.display = showAttendees ? 'block' : 'none';
        if (attendeesGroup) attendeesGroup.style.display = showAttendees ? 'block' : 'none';
    }

    function updateStepperUI() {
        const display = document.getElementById('cupoValueDisplay');
        const btnMinus = document.getElementById('btnCupoMinus');
        const btnPlus = document.getElementById('btnCupoPlus');

        if (display) {
            display.textContent = `${state.selectedCupo} ${state.selectedCupo === 1 ? 'persona' : 'personas'}`;
        }
        if (btnMinus) btnMinus.disabled = state.selectedCupo <= 1;
        if (btnPlus) btnPlus.disabled = state.selectedCupo >= state.maxCupo;
    }

    function collectCurrentAttendeeValues() {
        const rows = document.querySelectorAll('#attendeesList .attendee-row');
        return Array.from(rows).map(row => ({
            firstName: row.querySelector('.att-first')?.value || '',
            lastName: row.querySelector('.att-last')?.value || ''
        }));
    }

    function renderAttendeeInputs(existingList) {
        const container = document.getElementById('attendeesList');
        if (!container) return;

        container.innerHTML = '';
        for (let i = 0; i < state.selectedCupo; i++) {
            const existing = existingList[i] || {};
            const row = document.createElement('div');
            row.className = 'attendee-row';
            row.innerHTML = `
                <span class="attendee-row__title">Asistente ${i + 1}</span>
                <div class="attendee-row__fields">
                    <input type="text" class="att-first" placeholder="Nombre" required>
                    <input type="text" class="att-last" placeholder="Apellido" required>
                </div>
            `;
            const firstInput = row.querySelector('.att-first');
            const lastInput = row.querySelector('.att-last');
            if (firstInput) firstInput.value = existing.firstName || '';
            if (lastInput) lastInput.value = existing.lastName || '';
            container.appendChild(row);
        }
    }

    async function handleRsvpSubmit(e) {
        e.preventDefault();

        const form = document.getElementById('rsvpForm');
        const errorBox = document.getElementById('rsvpError');
        const submitBtn = document.getElementById('rsvpSubmitBtn');
        const successMsg = document.getElementById('rsvpSuccess');
        const successText = document.getElementById('rsvpSuccessText');
        const dietEl = document.getElementById('rsvpDiet');

        if (errorBox) errorBox.style.display = 'none';

        const isConfirmed = state.attendStatus === 'confirmed';
        let attendees = [];

        if (isConfirmed) {
            attendees = collectCurrentAttendeeValues().map(a => ({
                firstName: a.firstName.trim(),
                lastName: a.lastName.trim()
            }));

            const missing = attendees.some(a => !a.firstName || !a.lastName);
            if (missing) {
                if (errorBox) {
                    errorBox.textContent = 'Por favor escribe el nombre y apellido de cada asistente para el listado de mesas.';
                    errorBox.style.display = 'block';
                }
                return;
            }
        }

        const dietaryNotes = dietEl ? dietEl.value.trim() : '';

        // If linked to Supabase personal invitation, persist in database
        if (state.inviteToken && state.supabase) {
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = 'Guardando...';
            }

            const { data, error } = await state.supabase.rpc('submit_rsvp', {
                p_token: state.inviteToken,
                p_status: state.attendStatus,
                p_confirmed_count: isConfirmed ? state.selectedCupo : 0,
                p_attendees: attendees,
                p_dietary_notes: dietaryNotes
            });

            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.textContent = '✨ Confirmar Asistencia';
            }

            if (error) {
                if (errorBox) {
                    errorBox.textContent = error.message || 'Ocurrió un error al guardar tu confirmación.';
                    errorBox.style.display = 'block';
                }
                return;
            }

            state.invitation = data;
            updateQrStatusBadge(data);
            updateWhatsAppButton(data.full_name, data.confirmed_count, data.attendees);
            if (successText) {
                successText.textContent = isConfirmed
                    ? `¡Confirmados ${data.confirmed_count} cupo(s) para ${data.full_name}! Tu Pase QR ya está listo.`
                    : `Hemos registrado que no podrás asistir. ¡Muchas gracias por avisarnos!`;
            }
        } else {
            const guestName = document.getElementById('rsvpName')?.value.trim() || 'Invitado';
            updateWhatsAppButton(guestName, isConfirmed ? state.selectedCupo : 0, attendees);
            if (successText) {
                successText.textContent = 'Tu confirmación se preparó correctamente (vista demo). Puedes enviarla también por WhatsApp.';
            }
        }

        form.style.display = 'none';
        if (successMsg) successMsg.classList.add('show');
    }

    // ============================================================
    // WHATSAPP BUTTON
    // ============================================================
    function updateWhatsAppButton(guestName, count, attendees) {
        const waBtn = document.getElementById('whatsappBtn');
        if (!waBtn) return;

        let msg = CONFIG.whatsappDefaultMessage;
        if (guestName) {
            const namesText = Array.isArray(attendees) && attendees.length > 0
                ? ` Asistentes: ${attendees.map(a => `${a.firstName} ${a.lastName}`).join(', ')}.`
                : '';
            msg = count > 0
                ? `¡Hola! Confirmo asistencia a los XV de Givana Naiad. Invitación: ${guestName} (${count} cupo/s).${namesText}`
                : `¡Hola! Lamentablemente no podremos asistir a los XV de Givana Naiad. Invitación: ${guestName}.`;
        }

        waBtn.href = `https://wa.me/${CONFIG.whatsappNumber}?text=${encodeURIComponent(msg)}`;
    }

    // ============================================================
    // MURO DE DESEOS
    // ============================================================
    async function initWishesWall() {
        const form = document.getElementById('wishesForm');
        const list = document.getElementById('wishesList');
        const success = document.getElementById('wishSuccess');

        if (!form) return;

        if (state.supabase && list) {
            const { data } = await state.supabase
                .from('wishes')
                .select('author_name, message, created_at')
                .order('created_at', { ascending: false })
                .limit(12);

            if (Array.isArray(data)) {
                data.forEach(item => appendWishItem(list, item.author_name, item.message));
            }
        }

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const author = document.getElementById('wishName')?.value.trim();
            const message = document.getElementById('wishMessage')?.value.trim();
            if (!author || !message) return;

            if (state.supabase) {
                await state.supabase.from('wishes').insert([{ author_name: author, message }]);
            }

            if (list) appendWishItem(list, author, message, true);
            form.style.display = 'none';
            if (success) success.classList.add('show');
        });
    }

    function appendWishItem(container, author, message, prepend = false) {
        const esc = window.AppSupabase ? window.AppSupabase.escapeHtml : (s => s);
        const card = document.createElement('div');
        card.className = 'wish-item';
        card.innerHTML = `
            <p class="wish-item__author">✨ ${esc(author)}</p>
            <p class="wish-item__text">${esc(message)}</p>
        `;
        if (prepend && container.firstChild) {
            container.insertBefore(card, container.firstChild);
        } else {
            container.appendChild(card);
        }
    }

    // ============================================================
    // SMOOTH SCROLL
    // ============================================================
    function initSmoothScroll() {
        document.querySelectorAll('a[href^="#"]').forEach(link => {
            link.addEventListener('click', (e) => {
                const targetId = link.getAttribute('href');
                if (targetId === '#') return;
                const target = document.querySelector(targetId);
                if (target) {
                    e.preventDefault();
                    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            });
        });
    }

})();

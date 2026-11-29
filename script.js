(() => {
    'use strict';

    const root = document.documentElement;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const mobileViewport = window.matchMedia('(max-width: 800px)');
    let motionPaused = false;
    root.classList.add('has-js');

    // Themes follow the system until the visitor makes an explicit choice.
    const themeButton = document.getElementById('themeToggle');
    const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
    let explicitTheme = false;
    try {
        explicitTheme = ['light', 'dark'].includes(localStorage.getItem('artory-theme'));
    } catch { /* The theme switch also works without storage. */ }

    function applyTheme(theme) {
        const dark = theme === 'dark';
        root.dataset.theme = theme;
        themeButton.setAttribute('aria-pressed', String(dark));
        themeButton.setAttribute('aria-label', `Switch to ${dark ? 'light' : 'dark'} theme`);
        themeButton.title = themeButton.getAttribute('aria-label');
        document.querySelector('meta[name="theme-color"]').content = dark ? '#101611' : '#f7f8f4';
    }

    applyTheme(root.dataset.theme || (systemTheme.matches ? 'dark' : 'light'));
    themeButton.hidden = false;
    themeButton.addEventListener('click', () => {
        const theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
        explicitTheme = true;
        applyTheme(theme);
        try { localStorage.setItem('artory-theme', theme); } catch { /* No persistence required. */ }
    });
    systemTheme.addEventListener('change', (event) => {
        if (!explicitTheme) applyTheme(event.matches ? 'dark' : 'light');
    });
    window.addEventListener('storage', (event) => {
        if (event.key !== 'artory-theme' && event.key !== null) return;
        explicitTheme = event.newValue === 'light' || event.newValue === 'dark';
        applyTheme(explicitTheme ? event.newValue : systemTheme.matches ? 'dark' : 'light');
    });

    // Mobile navigation: keyboard support, focus containment, and Escape to close.
    const menuButton = document.getElementById('menuToggle');
    const navigation = document.getElementById('navigation');
    const header = document.getElementById('header');
    const main = document.getElementById('main');
    const footer = document.querySelector('.footer');
    const chatLink = document.querySelector('.chat-link');
    let menuOpen = false;
    menuButton.hidden = false;

    function setMenu(open, restoreFocus = false) {
        menuOpen = open;
        menuButton.setAttribute('aria-expanded', String(open));
        menuButton.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
        navigation.classList.toggle('is-open', open);
        document.body.classList.toggle('menu-open', open);
        main.inert = open;
        footer.inert = open;
        chatLink.inert = open;
        if (open) navigation.querySelector('a').focus({ preventScroll: true });
        if (restoreFocus) menuButton.focus({ preventScroll: true });
    }

    menuButton.addEventListener('click', () => setMenu(!menuOpen));
    header.querySelector('.logo').addEventListener('click', () => {
        if (menuOpen) setMenu(false);
    });
    navigation.querySelectorAll('a').forEach((link) => {
        link.addEventListener('click', () => {
            if (!menuOpen) return;
            setMenu(false);
            const target = document.getElementById(link.hash.slice(1));
            if (target) {
                target.setAttribute('tabindex', '-1');
                target.focus({ preventScroll: true });
                target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true });
            }
        });
    });
    document.addEventListener('keydown', (event) => {
        if (!menuOpen) return;
        if (event.key === 'Escape') {
            setMenu(false, true);
            return;
        }
        if (event.key !== 'Tab') return;
        const focusable = [...header.querySelectorAll('a[href], button:not([hidden])')]
            .filter((element) => element.getClientRects().length > 0);
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    });
    mobileViewport.addEventListener('change', () => {
        if (!mobileViewport.matches && menuOpen) setMenu(false);
    });

    // Read visible scenes together, then update compositor-friendly transforms.
    // Native scrolling stays in control; there is no scrolling library or loop.
    const hero = document.getElementById('hero');
    const heroArt = document.getElementById('heroArt');
    let scrollFrame = 0;
    const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
    const sceneConfigs = [
        { selector: '.hero', type: 'hero' },
        { selector: '.approach__photo-wrap', type: 'image', depth: 46, scale: 1.16 },
        { selector: '.approach__photo-note', type: 'note', anchor: '.approach__photography', depth: -20 },
        { selector: '.project', type: 'project', anchor: '.work .container' },
        { selector: '.service--web', type: 'device', direction: -1 },
        { selector: '.service--software', type: 'device', direction: 1 },
        { selector: '.process__steps', type: 'process' },
        { selector: '.process__photo', type: 'image', depth: 12, scale: 1.18 },
        { selector: '.contact', type: 'contact' },
    ];
    const scenes = sceneConfigs.flatMap((config) => [...document.querySelectorAll(config.selector)].map((element) => {
        element.dataset.parallax = config.type;
        return {
            ...config,
            element,
            anchor: config.anchor ? element.closest(config.anchor) : element,
            image: config.type === 'image' ? element.querySelector('.editorial-photo') : null,
            steps: config.type === 'process' ? [...element.querySelectorAll('.process-step')] : [],
            currentStep: -1,
            values: {},
        };
    }));
    const activeScenes = new Set(scenes);

    function updateScene(scene, rect, viewportHeight, strength, stepPositions, imageHeight) {
        const entry = clamp((viewportHeight * .92 - rect.top) / (viewportHeight * .75));
        const travel = clamp((viewportHeight * .5 - rect.top - rect.height * .5) / ((viewportHeight + rect.height) * .5), -1, 1);
        function set(name, value) {
            if (scene.values[name] === value) return;
            scene.values[name] = value;
            scene.element.style.setProperty(name, value);
        }
        function px(value) { return `${value.toFixed(2)}px`; }
        function deg(value) { return `${value.toFixed(3)}deg`; }

        switch (scene.type) {
            case 'hero': {
                const progress = clamp(-rect.top / Math.max(rect.height * .9, 1));
                set('--hero-copy-y', px(-progress * 16 * strength));
                set('--hero-copy-opacity', '1');
                set('--hero-depth-y', px(progress * 28 * strength));
                set('--hero-depth-turn', deg(progress * 8 * strength));
                set('--hero-depth-tilt', deg(-progress * 4 * strength));
                set('--hero-depth-scale', (1 + progress * .06 * strength).toFixed(3));
                set('--hero-orbit-y', px(-progress * 18 * strength));
                set('--hero-orbit-turn', deg(progress * 8 * strength));
                set('--hero-chip-front-y', px(-progress * 30 * strength));
                set('--hero-chip-back-y', px(progress * 16 * strength));
                set('--hero-chip-turn', deg(progress * -2 * strength));
                break;
            }
            case 'image': {
                const scale = 1 + (scene.scale - 1 + (1 - entry) * .035) * strength;
                const overscan = imageHeight * (scale - 1) * .47;
                set('--parallax-y', px(clamp(travel * scene.depth * strength, -overscan, overscan)));
                set('--image-scale', scale.toFixed(3));
                set('--image-inset', `${((1 - entry) * 4 * strength).toFixed(2)}%`);
                break;
            }
            case 'note':
                set('--parallax-y', px(travel * scene.depth * strength));
                break;
            case 'project':
                set('--project-scale', (1 - (1 - entry) * .09 * strength).toFixed(3));
                set('--project-turn', deg((1 - entry) * 5 * strength));
                set('--project-image-y', px(travel * 10 * strength));
                break;
            case 'device':
                set('--device-turn', deg((1 - entry) * 6 * scene.direction * strength));
                set('--device-y', px((1 - entry) * 24 * strength));
                break;
            case 'process': {
                set('--process-progress', clamp((viewportHeight * .64 - rect.top) / Math.max(rect.height, 1)).toFixed(3));
                const nextStep = Math.max(0, stepPositions.filter((top) => top < viewportHeight * .64).length - 1);
                if (scene.currentStep !== nextStep) {
                    scene.steps.forEach((step, index) => step.classList.toggle('is-current', index === nextStep));
                    scene.currentStep = nextStep;
                }
                break;
            }
            case 'contact':
                set('--contact-ring-y', px(travel * -70 * strength));
                set('--contact-title-y', px(travel * -18 * strength));
                break;
        }
    }

    function updateScroll() {
        const maxScroll = root.scrollHeight - window.innerHeight;
        const progress = maxScroll > 0 ? String(clamp(window.scrollY / maxScroll)) : '0';
        const viewportHeight = window.innerHeight;
        const strength = mobileViewport.matches || !finePointer.matches ? .6 : 1;
        // Collect geometry before writing styles to avoid repeated layout work.
        const measurements = root.classList.contains('has-parallax') && !menuOpen
            ? [...activeScenes].map((scene) => ({
                scene,
                rect: scene.anchor.getBoundingClientRect(),
                imageHeight: scene.image ? scene.image.clientHeight : 0,
                stepPositions: scene.steps.map((step) => step.getBoundingClientRect().top),
            }))
            : [];
        root.style.setProperty('--scroll-progress', progress);
        header.classList.toggle('is-scrolled', window.scrollY > 16);
        measurements.forEach(({ scene, rect, stepPositions, imageHeight }) => updateScene(scene, rect, viewportHeight, strength, stepPositions, imageHeight));
        scrollFrame = 0;
    }
    function requestScrollUpdate() {
        if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScroll);
    }
    window.addEventListener('scroll', requestScrollUpdate, { passive: true });
    window.addEventListener('resize', requestScrollUpdate, { passive: true });
    finePointer.addEventListener('change', requestScrollUpdate);
    if ('IntersectionObserver' in window) {
        const sceneByElement = new Map(scenes.map((scene) => [scene.element, scene]));
        const sceneObserver = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                const scene = sceneByElement.get(entry.target);
                if (entry.isIntersecting) activeScenes.add(scene);
                else activeScenes.delete(scene);
            });
            requestScrollUpdate();
        }, { rootMargin: '180px 0px' });
        scenes.forEach((scene) => sceneObserver.observe(scene.element));
    }
    if ('ResizeObserver' in window) new ResizeObserver(requestScrollUpdate).observe(document.body);
    updateScroll();

    // A single shared observer handles entrances and one-time stat counters.
    const counterFrames = new Map();
    const animatedCounters = new WeakSet();
    function animateCounter(element) {
        if (animatedCounters.has(element)) return;
        animatedCounters.add(element);
        const end = Number(element.dataset.count);
        if (reducedMotion.matches) { element.textContent = String(end); return; }
        const start = performance.now();
        function tick(now) {
            const progress = Math.min((now - start) / 1100, 1);
            element.textContent = String(Math.round(end * (1 - (1 - progress) ** 3)));
            if (progress < 1 && !reducedMotion.matches && !motionPaused && !document.hidden) {
                counterFrames.set(element, requestAnimationFrame(tick));
            } else {
                element.textContent = String(end);
                counterFrames.delete(element);
            }
        }
        counterFrames.set(element, requestAnimationFrame(tick));
    }

    document.querySelectorAll('.stats, .services__grid').forEach((group) => {
        [...group.children].forEach((element, index) => element.style.setProperty('--reveal-delay', `${Math.min(index * 90, 180)}ms`));
    });

    if ('IntersectionObserver' in window) {
        const revealObserver = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                entry.target.classList.add('is-visible');
                entry.target.querySelectorAll('[data-count]').forEach(animateCounter);
                revealObserver.unobserve(entry.target);
            });
        }, { threshold: 0.08 });
        document.querySelectorAll('.reveal').forEach((element) => revealObserver.observe(element));
        if (!reducedMotion.matches) root.classList.add('has-motion');

        const navLinks = [...navigation.querySelectorAll('a:not(.nav__link--mobile)')];
        const visibleSections = new Set();
        const sectionObserver = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) visibleSections.add(entry.target.id);
                else visibleSections.delete(entry.target.id);
            });
            const active = navLinks.find((link) => visibleSections.has(link.hash.slice(1)));
            navLinks.forEach((link) => {
                if (link === active) link.setAttribute('aria-current', 'location');
                else link.removeAttribute('aria-current');
            });
        }, { rootMargin: '-15% 0px -40% 0px', threshold: 0 });
        navLinks.forEach((link) => {
            const section = document.getElementById(link.hash.slice(1));
            if (section) sectionObserver.observe(section);
        });
    }

    let artFrame = 0;
    function resetArt() {
        cancelAnimationFrame(artFrame);
        artFrame = 0;
        heroArt.style.removeProperty('--art-x');
        heroArt.style.removeProperty('--art-y');
        heroArt.style.removeProperty('--art-rotate');
    }
    hero.addEventListener('pointermove', (event) => {
        if (!finePointer.matches || reducedMotion.matches || motionPaused || artFrame) return;
        const x = event.clientX;
        const y = event.clientY;
        artFrame = requestAnimationFrame(() => {
            const rect = hero.getBoundingClientRect();
            const relativeX = x / rect.width - .5;
            const relativeY = (y - rect.top) / rect.height - .5;
            heroArt.style.setProperty('--art-x', `${relativeX * 20}px`);
            heroArt.style.setProperty('--art-y', `${relativeY * 15}px`);
            heroArt.style.setProperty('--art-rotate', `${-7 + relativeX * 4}deg`);
            artFrame = 0;
        });
    }, { passive: true });
    hero.addEventListener('pointerleave', resetArt);

    if ('IntersectionObserver' in window) {
        new IntersectionObserver((entries) => {
            heroArt.classList.toggle('is-offscreen', !entries[0].isIntersecting);
        }).observe(hero);
    }

    // Pause every continuous decorative animation with one accessible control.
    const marquee = document.querySelector('.marquee');
    const motionButton = document.getElementById('motionToggle');
    motionButton.hidden = false;
    function updateMotion() {
        const paused = motionPaused || reducedMotion.matches || document.hidden;
        root.classList.toggle('motion-paused', paused);
        root.classList.toggle('has-parallax', !paused);
        marquee.classList.toggle('is-paused', paused);
        motionButton.setAttribute('aria-pressed', String(motionPaused));
        motionButton.setAttribute('aria-label', motionPaused ? 'Resume decorative animations' : 'Pause decorative animations');
        if (paused) resetArt();
        if (reducedMotion.matches) root.classList.remove('has-motion');
        if (paused) {
            counterFrames.forEach((frame, element) => {
                cancelAnimationFrame(frame);
                element.textContent = element.dataset.count;
            });
            counterFrames.clear();
        }
        requestScrollUpdate();
    }
    motionButton.addEventListener('click', () => { motionPaused = !motionPaused; updateMotion(); });
    reducedMotion.addEventListener('change', updateMotion);
    document.addEventListener('visibilitychange', updateMotion);
    updateMotion();

    document.querySelectorAll('[data-spotlight]').forEach((card) => {
        let frame = 0;
        card.addEventListener('pointermove', (event) => {
            if (!finePointer.matches || reducedMotion.matches || motionPaused || frame) return;
            const x = event.clientX;
            const y = event.clientY;
            frame = requestAnimationFrame(() => {
                const rect = card.getBoundingClientRect();
                card.style.setProperty('--spot-x', `${x - rect.left}px`);
                card.style.setProperty('--spot-y', `${y - rect.top}px`);
                frame = 0;
            });
        }, { passive: true });
        card.addEventListener('pointerleave', () => {
            cancelAnimationFrame(frame);
            frame = 0;
            card.style.removeProperty('--spot-x');
            card.style.removeProperty('--spot-y');
        });
    });

    // Testimonials advance on request, giving readers control of the pace.
    const slides = [...document.querySelectorAll('.testimonial')];
    const slider = document.getElementById('testimonialSlider');
    let currentSlide = 0;
    function showSlide(index, animate = true) {
        currentSlide = (index + slides.length) % slides.length;
        slides.forEach((slide, slideIndex) => {
            slide.hidden = slideIndex !== currentSlide;
            slide.classList.toggle('is-entering', animate && slideIndex === currentSlide);
        });
        document.getElementById('testimonialIndex').textContent = String(currentSlide + 1).padStart(2, '0');
    }
    if (slides.length > 1) {
        showSlide(0, false);
        document.getElementById('testimonialControls').hidden = false;
        document.getElementById('testimonialPrev').addEventListener('click', () => showSlide(currentSlide - 1));
        document.getElementById('testimonialNext').addEventListener('click', () => showSlide(currentSlide + 1));
        slider.addEventListener('keydown', (event) => {
            if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
            event.preventDefault();
            showSlide(currentSlide + (event.key === 'ArrowRight' ? 1 : -1));
        });
    }

    // Native details retain their keyboard and no-JavaScript behavior.
    const questions = [...document.querySelectorAll('.faq-item')];
    questions.forEach((question) => {
        question.addEventListener('toggle', () => {
            if (question.open) questions.forEach((other) => { if (other !== question) other.open = false; });
            requestScrollUpdate();
        });
    });

    document.getElementById('year').textContent = String(new Date().getFullYear());
})();

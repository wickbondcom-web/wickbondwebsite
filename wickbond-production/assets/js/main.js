/**
 * 
 * REQUIRED HTML
 * -------------
 * <div id="announcer" aria-live="polite" aria-atomic="true" class="sr-only"></div>
 * 
 * ============================================================================
 */

(function () {
    'use strict';

    /* =========================================================================
       CONFIGURATION
    ========================================================================= */

    const CONFIG = {
        // Scroll behavior
        scrollThreshold: 150,
        headerOffset: 100,

        // Timing
        resizeDebounce: 150,
        announceDelay: 50,
        announceClearDelay: 1000,
        focusDelay: 100,
        transitionDuration: 500,

        // Animation
        animationThreshold: 0.1,

        // Breakpoints
        breakpoints: {
            mobile: 480,
            tablet: 768,
            desktop: 1024
        },

        // Element selectors
        selectors: {
            morphHeader: '#morphHeader',
            contactHub: '#contactHub',
            dotTrigger: '#dotTrigger',
            menuToggle: '#menuToggle',
            mobileNav: '#mobileNav',
            progressCircle: '#progressCircle',
            timelineProgress: '#timelineProgress',
            backToTop: '#backToTop',
            announcer: '#announcer',
            currentYear: '#currentYear',
            inquiryForm: '#inquiryForm',
            quoteForm: '#quoteForm'
        },

        // Form settings
        form: {
            emailRegex: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
            honeypotFields: ['_gotcha', 'website'],
            mailtoAddress: 'inquiry@wickbond.com'
        }
    };

    /* =========================================================================
       UTILITIES
    ========================================================================= */

    /**
     * Safe query selector with error handling
     * @param {string} selector - CSS selector
     * @param {Element} context - Parent element (default: document)
     * @returns {Element|null}
     */
    function $(selector, context = document) {
        if (!selector || typeof selector !== 'string') return null;

        try {
            return context.querySelector(selector);
        } catch (e) {
            if (process.env.NODE_ENV !== 'production') {
                console.warn(`Invalid selector: ${selector}`);
            }
            return null;
        }
    }

    /**
     * Safe query selector all with error handling
     * @param {string} selector - CSS selector
     * @param {Element} context - Parent element (default: document)
     * @returns {NodeList}
     */
    function $$(selector, context = document) {
        if (!selector || typeof selector !== 'string') return [];

        try {
            return context.querySelectorAll(selector);
        } catch (e) {
            if (process.env.NODE_ENV !== 'production') {
                console.warn(`Invalid selector: ${selector}`);
            }
            return [];
        }
    }

    /**
     * Debounce function for resize handlers
     * @param {Function} func - Function to debounce
     * @param {number} wait - Wait time in milliseconds
     * @returns {Function}
     */
    function debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func.apply(this, args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }

    /**
     * Throttle function using requestAnimationFrame
     * Optimal for scroll handlers
     * @param {Function} func - Function to throttle
     * @returns {Function}
     */
    function rafThrottle(func) {
        let ticking = false;
        return function executedFunction(...args) {
            if (!ticking) {
                requestAnimationFrame(() => {
                    func.apply(this, args);
                    ticking = false;
                });
                ticking = true;
            }
        };
    }

    /**
     * Check if user prefers reduced motion
     * @returns {boolean}
     */
    function prefersReducedMotion() {
        return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    /**
     * Check if element is visible in viewport
     * @param {Element} element - Element to check
     * @returns {boolean}
     */
    function isInViewport(element) {
        if (!element) return false;
        const rect = element.getBoundingClientRect();
        return (
            rect.top < window.innerHeight &&
            rect.bottom > 0 &&
            rect.left < window.innerWidth &&
            rect.right > 0
        );
    }

    /**
     * Generate unique ID
     * @param {string} prefix - ID prefix
     * @returns {string}
     */
    function generateId(prefix = 'wb') {
        return `${prefix}-${Math.random().toString(36).substr(2, 9)}`;
    }

    /* =========================================================================
       ACCESSIBILITY UTILITIES
    ========================================================================= */

    /**
     * Announce message to screen readers
     * Requires HTML: <div id="announcer" aria-live="polite" aria-atomic="true" class="sr-only"></div>
     * @param {string} message - Message to announce
     */
    function announce(message) {
        const announcer = elements.announcer;
        if (!announcer) return;

        // Clear first to ensure re-announcement of same message
        announcer.textContent = '';

        // Use setTimeout to ensure DOM update triggers announcement
        setTimeout(() => {
            announcer.textContent = message;
        }, CONFIG.announceDelay);

        // Clear after announcement is read
        setTimeout(() => {
            announcer.textContent = '';
        }, CONFIG.announceClearDelay);
    }

    /**
     * Trap focus within an element (for modals, mobile nav, etc.)
     * @param {Element} element - Container element
     * @returns {Function} - Cleanup function to remove trap
     */
    function trapFocus(element) {
        if (!element) {
            return function cleanup() { };
        }

        const focusableSelectors = [
            'a[href]:not([disabled]):not([tabindex="-1"])',
            'button:not([disabled]):not([tabindex="-1"])',
            'input:not([disabled]):not([tabindex="-1"])',
            'select:not([disabled]):not([tabindex="-1"])',
            'textarea:not([disabled]):not([tabindex="-1"])',
            '[tabindex]:not([tabindex="-1"]):not([disabled])'
        ].join(', ');

        const focusableElements = element.querySelectorAll(focusableSelectors);

        // Guard: No focusable elements — return no-op cleanup
        if (focusableElements.length === 0) {
            return function cleanup() { };
        }

        const firstFocusable = focusableElements[0];
        const lastFocusable = focusableElements[focusableElements.length - 1];

        function handleKeydown(e) {
            if (e.key !== 'Tab') return;

            if (e.shiftKey) {
                // Shift + Tab: Moving backwards
                if (document.activeElement === firstFocusable) {
                    e.preventDefault();
                    lastFocusable.focus();
                }
            } else {
                // Tab: Moving forwards
                if (document.activeElement === lastFocusable) {
                    e.preventDefault();
                    firstFocusable.focus();
                }
            }
        }

        element.addEventListener('keydown', handleKeydown);

        // Focus first element after short delay (allows transition to complete)
        setTimeout(() => {
            firstFocusable.focus();
        }, CONFIG.focusDelay);

        // Return cleanup function
        return function cleanup() {
            element.removeEventListener('keydown', handleKeydown);
        };
    }

    /**
     * Set focus to element with tabindex management
     * Cleans up tabindex on blur to prevent DOM pollution
     * @param {Element} element - Element to focus
     */
    function focusElement(element) {
        if (!element) return;

        // Make element focusable if it isn't
        const needsTabindex = !element.hasAttribute('tabindex') &&
            !element.matches('a, button, input, select, textarea, [tabindex]');

        if (needsTabindex) {
            element.setAttribute('tabindex', '-1');

            // Clean up tabindex on blur
            element.addEventListener('blur', () => {
                element.removeAttribute('tabindex');
            }, { once: true });
        }

        element.focus({ preventScroll: true });
    }

    /* =========================================================================
       ELEMENT CACHE
    ========================================================================= */

    /**
     * Cached element references
     * Populated by cacheElements() on init
     */
    const elements = {
        morphHeader: null,
        contactHub: null,
        dotTrigger: null,
        menuToggle: null,
        mobileNav: null,
        progressCircle: null,
        timelineProgress: null,
        backToTop: null,
        announcer: null,
        currentYear: null,
        inquiryForm: null,
        quoteForm: null
    };

    /**
     * Cached element collections
     * Populated by cacheElements() on init
     */
    const collections = {
        navLinks: [],
        mobileNavLinks: [],
        glassCards: [],
        sections: [],
        contentSections: [],
        sectionsWithId: [],
        anchorLinks: [],
        desktopDropdowns: [],
        mobileDropdowns: [],
        mobileDropdownItems: []
    };

    /**
     * Cache all element references
     * FIX #1: Uses hasOwnProperty check to prevent key pollution
     */
    function cacheElements() {
        // Single elements — only cache keys that exist in elements object
        Object.entries(CONFIG.selectors).forEach(([key, selector]) => {
            if (Object.prototype.hasOwnProperty.call(elements, key)) {
                elements[key] = $(selector);
            }
        });

        // Collections
        collections.navLinks = $$('.nav-link');

        collections.mobileNavLinks = elements.mobileNav
            ? $$('.mobile-nav-link', elements.mobileNav)
            : [];

        collections.glassCards = $$('.glass-card');
        collections.sections = $$('.section');
        collections.contentSections = $$('.content-section');
        collections.sectionsWithId = $$('section[id]');

        // FIX #2: Scoped anchor links — exclude skip links and non-nav anchors
        // Only select anchors within navigation, hero, and CTA areas
        collections.anchorLinks = $$(
            'nav a[href^="#"]:not(.skip-link), ' +
            '.hero-actions a[href^="#"], ' +
            '.cta-card[href^="#"], ' +
            '.footer-link[href^="#"], ' +
            '.mobile-nav-link[href^="#"], ' +
            '.mobile-nav-dropdown-item[href^="#"]'
        );

        collections.desktopDropdowns = $$('.nav-dropdown-trigger');
        collections.mobileDropdowns = $$('.mobile-nav-dropdown-trigger');
        collections.mobileDropdownItems = $$('.mobile-nav-dropdown-item');
    }

    /* =========================================================================
       STATE MANAGEMENT
    ========================================================================= */

    /**
     * Application state
     * Single source of truth for UI state
     */
    const state = {
        hubOpen: false,
        mobileNavOpen: false,
        isScrolling: false,
        currentSection: null,
        focusTrapCleanup: null,
        lastFocusedElement: null
    };

    /* =========================================================================
       PROGRESS RING
    ========================================================================= */

    let circumference = 0;

    /**
     * Initialize SVG progress ring
     * Calculates circumference for stroke-dashoffset animation
     */
    function initProgressRing() {
        const circle = elements.progressCircle;
        if (!circle) return;

        try {
            const radius = circle.r.baseVal.value;
            circumference = radius * 2 * Math.PI;
            circle.style.strokeDasharray = `${circumference} ${circumference}`;
            circle.style.strokeDashoffset = String(circumference);
        } catch (e) {
            console.warn('Progress ring initialization failed:', e);
            circumference = 0;
        }
    }

    /**
     * Set progress ring percentage
     * @param {number} percent - Progress percentage (0-100)
     */
    function setProgress(percent) {
        const circle = elements.progressCircle;
        if (!circle || circumference === 0) return;

        const clampedPercent = Math.max(0, Math.min(100, percent));
        const offset = circumference - (clampedPercent / 100) * circumference;
        circle.style.strokeDashoffset = String(offset);
    }

    /* =========================================================================
       MORPH HEADER
    ========================================================================= */

    /**
     * Update morph header state based on scroll position
     * Handles pill ↔ dot mode transitions
     */
    function updateMorphHeader() {
        const header = elements.morphHeader;
        if (!header) return;

        const scrollY = window.scrollY;
        const docHeight = document.documentElement.scrollHeight - window.innerHeight;
        const progress = docHeight > 0 ? Math.min(scrollY / docHeight, 1) : 0;

        // Mode switching with transition class for CSS animations
        if (scrollY > CONFIG.scrollThreshold) {
            // Switch to dot mode
            if (!header.classList.contains('dot-mode')) {
                header.classList.add('is-transitioning');
                header.classList.remove('pill-mode');
                header.classList.add('dot-mode');

                // Close mobile nav when morphing to dot
                if (state.mobileNavOpen) {
                    closeMobileNav();
                }

                // Remove transition class after animation completes
                setTimeout(() => {
                    header.classList.remove('is-transitioning');
                }, CONFIG.transitionDuration);
            }
        } else {
            // Switch to pill mode
            if (!header.classList.contains('pill-mode')) {
                header.classList.add('is-transitioning');
                header.classList.remove('dot-mode');
                header.classList.add('pill-mode');

                // Close contact hub when returning to pill mode
                if (state.hubOpen) {
                    closeContactHub();
                }

                setTimeout(() => {
                    header.classList.remove('is-transitioning');
                }, CONFIG.transitionDuration);
            }
        }

        // Update progress ring
        setProgress(progress * 100);

        // Update timeline progress
        updateTimelineProgress();
    }

    /* =========================================================================
       CONTACT HUB
    ========================================================================= */

    /**
     * Open contact hub dropdown
     */
    function openContactHub() {
        const hub = elements.contactHub;
        const trigger = elements.dotTrigger;
        if (!hub || !trigger) return;

        // Store last focused element for restoration
        state.lastFocusedElement = document.activeElement;

        state.hubOpen = true;
        hub.classList.add('is-open');
        trigger.setAttribute('aria-expanded', 'true');

        announce('Contact menu opened');

        // Focus first link after transition
        const firstLink = $('.hub-link', hub);
        if (firstLink) {
            setTimeout(() => {
                firstLink.focus();
            }, CONFIG.focusDelay);
        }
    }

    /**
     * Close contact hub dropdown
     */
    function closeContactHub() {
        const hub = elements.contactHub;
        const trigger = elements.dotTrigger;
        if (!hub || !trigger) return;

        state.hubOpen = false;
        hub.classList.remove('is-open');
        trigger.setAttribute('aria-expanded', 'false');

        announce('Contact menu closed');

        // Return focus to trigger if in dot mode
        if (elements.morphHeader?.classList.contains('dot-mode')) {
            trigger.focus();
        } else if (state.lastFocusedElement) {
            state.lastFocusedElement.focus();
        }
    }

    /**
     * Toggle contact hub open/closed
     */
    function toggleContactHub() {
        state.hubOpen ? closeContactHub() : openContactHub();
    }

    /**
     * Initialize contact hub functionality
     */
    function initContactHub() {
        const trigger = elements.dotTrigger;
        const hub = elements.contactHub;

        if (!trigger || !hub) return;

        // Click handler for dot trigger
        trigger.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleContactHub();
        });

        // Keyboard navigation within hub
        const hubLinks = $$('.hub-link, .hub-footer', hub);

        hubLinks.forEach((link, index) => {
            link.addEventListener('keydown', (e) => {
                let nextIndex;

                switch (e.key) {
                    case 'ArrowDown':
                        e.preventDefault();
                        nextIndex = (index + 1) % hubLinks.length;
                        hubLinks[nextIndex]?.focus();
                        break;

                    case 'ArrowUp':
                        e.preventDefault();
                        nextIndex = (index - 1 + hubLinks.length) % hubLinks.length;
                        hubLinks[nextIndex]?.focus();
                        break;

                    case 'Home':
                        e.preventDefault();
                        hubLinks[0]?.focus();
                        break;

                    case 'End':
                        e.preventDefault();
                        hubLinks[hubLinks.length - 1]?.focus();
                        break;

                    case 'Escape':
                        closeContactHub();
                        break;
                }
            });
        });

        // Back to top button
        elements.backToTop?.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();

            window.scrollTo({
                top: 0,
                behavior: prefersReducedMotion() ? 'auto' : 'smooth'
            });

            closeContactHub();

            // Announce action
            announce('Scrolling to top of page');
        });
    }

    /* =========================================================================
       MOBILE NAVIGATION
    ========================================================================= */

    /**
     * Open mobile navigation
     */
    function openMobileNav() {
        const nav = elements.mobileNav;
        const toggle = elements.menuToggle;
        if (!nav || !toggle) return;

        // Store last focused element
        state.lastFocusedElement = document.activeElement;

        state.mobileNavOpen = true;
        nav.classList.add('is-open');
        nav.setAttribute('aria-hidden', 'false');
        toggle.setAttribute('aria-expanded', 'true');
        document.body.classList.add('nav-open');

        announce('Navigation menu opened');

        // Trap focus within nav
        state.focusTrapCleanup = trapFocus(nav);
    }

    /**
     * Close mobile navigation
     */
    function closeMobileNav() {
        const nav = elements.mobileNav;
        const toggle = elements.menuToggle;
        if (!nav || !toggle) return;

        state.mobileNavOpen = false;
        nav.classList.remove('is-open');
        nav.setAttribute('aria-hidden', 'true');
        toggle.setAttribute('aria-expanded', 'false');
        document.body.classList.remove('nav-open');

        announce('Navigation menu closed');

        // Release focus trap
        if (state.focusTrapCleanup) {
            state.focusTrapCleanup();
            state.focusTrapCleanup = null;
        }

        // Reset all mobile dropdowns
        $$('.mobile-nav-dropdown').forEach(dropdown => {
            dropdown.classList.remove('is-open');
            const dropdownTrigger = $('.mobile-nav-dropdown-trigger', dropdown);
            dropdownTrigger?.setAttribute('aria-expanded', 'false');
        });

        // Return focus to toggle button
        toggle.focus();
    }

    /**
     * Toggle mobile navigation open/closed
     */
    function toggleMobileNav() {
        state.mobileNavOpen ? closeMobileNav() : openMobileNav();
    }

    /**
     * Initialize mobile navigation functionality
     */
    function initMobileNav() {
        const toggle = elements.menuToggle;
        if (!toggle) return;

        // Toggle button click
        toggle.addEventListener('click', toggleMobileNav);

        // Close on nav link click
        collections.mobileNavLinks.forEach(link => {
            link.addEventListener('click', () => {
                // Small delay to allow navigation to start
                setTimeout(closeMobileNav, 100);
            });
        });

        // Mobile dropdown accordions
        collections.mobileDropdowns.forEach(trigger => {
            trigger.addEventListener('click', function () {
                const dropdown = this.closest('.mobile-nav-dropdown');
                if (!dropdown) return;

                const isOpen = dropdown.classList.contains('is-open');

                // Close all dropdowns first (accordion behavior)
                $$('.mobile-nav-dropdown').forEach(d => {
                    d.classList.remove('is-open');
                    const t = $('.mobile-nav-dropdown-trigger', d);
                    t?.setAttribute('aria-expanded', 'false');
                });

                // Toggle current if it was closed
                if (!isOpen) {
                    dropdown.classList.add('is-open');
                    this.setAttribute('aria-expanded', 'true');
                }
            });
        });

        // Close on dropdown item click
        collections.mobileDropdownItems.forEach(link => {
            link.addEventListener('click', () => {
                setTimeout(closeMobileNav, 100);
            });
        });
    }

    /* =========================================================================
       DESKTOP DROPDOWNS
    ========================================================================= */

    /**
     * Initialize desktop dropdown functionality
     */
    function initDesktopDropdowns() {
        collections.desktopDropdowns.forEach(trigger => {
            // Click to toggle
            trigger.addEventListener('click', function (e) {
                e.preventDefault();
                const isExpanded = this.getAttribute('aria-expanded') === 'true';

                // Close all other dropdowns first
                collections.desktopDropdowns.forEach(t => {
                    if (t !== this) {
                        t.setAttribute('aria-expanded', 'false');
                    }
                });

                // Toggle current
                this.setAttribute('aria-expanded', String(!isExpanded));
            });

            // Keyboard: Escape to close
            trigger.addEventListener('keydown', function (e) {
                if (e.key === 'Escape') {
                    this.setAttribute('aria-expanded', 'false');
                    this.focus();
                }
            });
        });

        // Close when clicking outside any dropdown
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.nav-dropdown')) {
                collections.desktopDropdowns.forEach(trigger => {
                    trigger.setAttribute('aria-expanded', 'false');
                });
            }
        });
    }

    /* =========================================================================
       GLOBAL KEYBOARD HANDLER
    ========================================================================= */

    /**
     * Initialize global keyboard event handlers
     */
    function initKeyboardHandlers() {
        document.addEventListener('keydown', (e) => {
            // Escape key handling with priority order
            if (e.key === 'Escape') {
                // Priority 1: Close mobile nav
                if (state.mobileNavOpen) {
                    closeMobileNav();
                    return;
                }

                // Priority 2: Close contact hub
                if (state.hubOpen) {
                    closeContactHub();
                    return;
                }

                // Priority 3: Close any open desktop dropdowns
                collections.desktopDropdowns.forEach(trigger => {
                    trigger.setAttribute('aria-expanded', 'false');
                });
            }
        });
    }

    /* =========================================================================
       CLICK OUTSIDE HANDLER
    ========================================================================= */

    /**
     * Initialize click outside handlers for closeable elements
     */
    function initClickOutside() {
        document.addEventListener('click', (e) => {
            // Close contact hub when clicking outside
            if (state.hubOpen && elements.contactHub && elements.dotTrigger) {
                const clickedInHub = elements.contactHub.contains(e.target);
                const clickedTrigger = elements.dotTrigger.contains(e.target);

                if (!clickedInHub && !clickedTrigger) {
                    closeContactHub();
                }
            }
        });
    }

    /* =========================================================================
       SMOOTH SCROLL
    ========================================================================= */

    /**
     * Initialize smooth scroll for anchor links
     * FIX #3: Cleans up tabindex after focus to prevent DOM pollution
     */
    function initSmoothScroll() {
        collections.anchorLinks.forEach(link => {
            link.addEventListener('click', function (e) {
                const href = this.getAttribute('href');

                // Skip if just "#", empty, or external link
                if (!href || href === '#' || href.startsWith('http')) {
                    return;
                }

                // Handle same-page anchor links
                if (href.startsWith('#')) {
                    const targetId = href.slice(1);
                    const target = document.getElementById(targetId);

                    if (target) {
                        e.preventDefault();

                        // Calculate offset position accounting for fixed header
                        const offsetPosition = target.getBoundingClientRect().top
                            + window.pageYOffset
                            - CONFIG.headerOffset;

                        // Scroll to target
                        window.scrollTo({
                            top: offsetPosition,
                            behavior: prefersReducedMotion() ? 'auto' : 'smooth'
                        });

                        // Update URL without page jump
                        history.pushState(null, '', href);

                        // Close mobile nav if open
                        if (state.mobileNavOpen) {
                            closeMobileNav();
                        }

                        // FIX #3: Focus target with tabindex cleanup
                        // Set tabindex, focus, then clean up on blur
                        target.setAttribute('tabindex', '-1');
                        target.focus({ preventScroll: true });

                        target.addEventListener('blur', () => {
                            target.removeAttribute('tabindex');
                        }, { once: true });
                    }
                }
            });
        });

        // Handle browser back/forward navigation
        window.addEventListener('popstate', () => {
            if (location.hash) {
                const target = document.getElementById(location.hash.slice(1));

                if (target) {
                    const offsetPosition = target.getBoundingClientRect().top
                        + window.pageYOffset
                        - CONFIG.headerOffset;

                    window.scrollTo({
                        top: offsetPosition,
                        behavior: prefersReducedMotion() ? 'auto' : 'smooth'
                    });
                }
            }
        });
    }

    /* =========================================================================
       TIMELINE PROGRESS
    ========================================================================= */

    /**
     * Update timeline progress bar based on scroll position
     */
    function updateTimelineProgress() {
        const progress = elements.timelineProgress;
        if (!progress) return;

        const timeline = progress.parentElement;
        if (!timeline) return;

        const rect = timeline.getBoundingClientRect();
        const windowHeight = window.innerHeight;
        const timelineTop = rect.top;
        const timelineHeight = rect.height;

        // Only update if timeline is in viewport
        if (timelineTop < windowHeight && timelineTop + timelineHeight > 0) {
            const visibleTop = Math.max(0, windowHeight - timelineTop);
            const progressPercent = Math.min(
                visibleTop / (timelineHeight + windowHeight * 0.5),
                1
            );
            progress.style.height = `${progressPercent * 100}%`;
        }
    }

    /* =========================================================================
       SCROLL SPY (Active Nav Highlighting)
    ========================================================================= */

    /**
     * Initialize scroll spy for active navigation highlighting
     */
    function initScrollSpy() {
        // Skip if no sections or nav links
        if (collections.sectionsWithId.length === 0 || collections.navLinks.length === 0) {
            return;
        }

        const observerOptions = {
            root: null,
            rootMargin: '-20% 0px -70% 0px',
            threshold: 0
        };

        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const id = entry.target.getAttribute('id');
                    state.currentSection = id;

                    // Update nav links
                    collections.navLinks.forEach(link => {
                        const linkHref = link.getAttribute('href');

                        if (linkHref === `#${id}`) {
                            link.classList.add('is-active');
                            link.setAttribute('aria-current', 'true');
                        } else {
                            link.classList.remove('is-active');
                            link.removeAttribute('aria-current');
                        }
                    });
                }
            });
        }, observerOptions);

        collections.sectionsWithId.forEach(section => {
            observer.observe(section);
        });
    }

    /* =========================================================================
       INTERSECTION OBSERVER ANIMATIONS
    ========================================================================= */

    /**
     * Initialize fade-in animations using Intersection Observer
     */
    function initAnimations() {
        // Skip all animations if user prefers reduced motion
        if (prefersReducedMotion()) return;

        // Section fade-in animations
        if (collections.sections.length > 0) {
            const sectionObserver = new IntersectionObserver(
                (entries) => {
                    entries.forEach(entry => {
                        if (entry.isIntersecting) {
                            entry.target.style.opacity = '1';
                            entry.target.style.transform = 'translateY(0)';
                            sectionObserver.unobserve(entry.target);
                        }
                    });
                },
                {
                    threshold: CONFIG.animationThreshold,
                    rootMargin: '0px 0px -50px 0px'
                }
            );

            collections.sections.forEach(section => {
                // Set initial hidden state
                section.style.opacity = '0';
                section.style.transform = 'translateY(20px)';
                section.style.transition = 'opacity 0.6s ease-out, transform 0.6s ease-out';
                sectionObserver.observe(section);
            });
        }

        // Content section animations (for subpages)
        if (collections.contentSections.length > 0) {
            const contentObserver = new IntersectionObserver(
                (entries) => {
                    entries.forEach(entry => {
                        if (entry.isIntersecting) {
                            entry.target.classList.add('is-visible');
                            contentObserver.unobserve(entry.target);
                        }
                    });
                },
                {
                    threshold: CONFIG.animationThreshold,
                    rootMargin: '0px 0px -30px 0px'
                }
            );

            collections.contentSections.forEach(section => {
                contentObserver.observe(section);
            });
        }
    }

    /* =========================================================================
       GLASS CARD HOVER OPTIMIZATION
    ========================================================================= */

    /**
     * Initialize glass card hover performance optimization
     * Uses will-change only during hover to prevent layer explosion
     */
    function initGlassCards() {
        collections.glassCards.forEach(card => {
            card.addEventListener('mouseenter', function () {
                this.style.willChange = 'transform, box-shadow';
            });

            card.addEventListener('mouseleave', function () {
                // Delay removal to allow transition to complete
                setTimeout(() => {
                    this.style.willChange = 'auto';
                }, 300);
            });
        });
    }

    /* =========================================================================
       FORM HANDLING
    ========================================================================= */

    /**
     * Initialize form handling
     */
    function initForms() {
        // Quote form (typically uses Formspree)
        if (elements.quoteForm) {
            elements.quoteForm.addEventListener('submit', handleFormSubmit);
            initFormValidation(elements.quoteForm);
        }

        // Inquiry form (mailto fallback)
        if (elements.inquiryForm) {
            elements.inquiryForm.addEventListener('submit', handleFormSubmit);
            initFormValidation(elements.inquiryForm);
        }
    }

    /**
     * Initialize real-time form validation
     * @param {HTMLFormElement} form - Form element
     */
    function initFormValidation(form) {
        const inputs = $$('input, select, textarea', form);

        inputs.forEach(input => {
            // Validate on blur
            input.addEventListener('blur', () => {
                validateField(input);
            });

            // Clear error on input
            input.addEventListener('input', () => {
                if (input.classList.contains('is-invalid')) {
                    validateField(input);
                }
            });
        });
    }

    /**
     * Validate a single form field
     * FIX #5: Uses .closest() for resilient error element lookup
     * @param {HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement} field - Field to validate
     * @returns {boolean} - Whether field is valid
     */
    function validateField(field) {
        const formGroup = field.closest('.form-group');
        let errorEl = formGroup?.querySelector('.form-error');
        let isValid = true;
        let errorMessage = '';

        // Required validation
        if (field.hasAttribute('required') && !field.value.trim()) {
            isValid = false;
            errorMessage = 'This field is required';
        }

        // Email validation
        else if (field.type === 'email' && field.value.trim()) {
            if (!CONFIG.form.emailRegex.test(field.value)) {
                isValid = false;
                errorMessage = 'Please enter a valid email address';
            }
        }

        // Phone validation (basic)
        else if (field.type === 'tel' && field.value.trim()) {
            const phoneRegex = /^[\d\s\-\+\(\)]{7,}$/;
            if (!phoneRegex.test(field.value)) {
                isValid = false;
                errorMessage = 'Please enter a valid phone number';
            }
        }

        // Update field state
        if (isValid) {
            field.classList.remove('is-invalid');
            field.classList.add('is-valid');
            field.removeAttribute('aria-invalid');
            if (errorEl) errorEl.textContent = '';
        } else {
            field.classList.remove('is-valid');
            field.classList.add('is-invalid');
            field.setAttribute('aria-invalid', 'true');

            // Create error element if it doesn't exist
            if (formGroup && !errorEl) {
                errorEl = document.createElement('span');
                errorEl.className = 'form-error';
                errorEl.setAttribute('role', 'alert');
                errorEl.id = generateId('error');
                field.setAttribute('aria-describedby', errorEl.id);
                formGroup.appendChild(errorEl);
            }

            if (errorEl) {
                errorEl.textContent = errorMessage;
            }
        }

        return isValid;
    }

    /**
     * Handle form submission
     * @param {Event} e - Submit event
     */
    function handleFormSubmit(e) {
        const form = e.target;

        // Check for honeypot (spam protection)
        for (const fieldName of CONFIG.form.honeypotFields) {
            const honeypot = $(`[name="${fieldName}"]`, form);
            if (honeypot && honeypot.value) {
                e.preventDefault();
                console.warn('Bot submission detected');
                return;
            }
        }

        // Validate all required fields
        const requiredFields = $$('[required]', form);
        let isValid = true;
        let firstInvalidField = null;

        requiredFields.forEach(field => {
            if (!validateField(field)) {
                isValid = false;
                if (!firstInvalidField) {
                    firstInvalidField = field;
                }
            }
        });

        // Also validate email fields even if not required
        const emailFields = $$('[type="email"]', form);
        emailFields.forEach(field => {
            if (field.value.trim() && !validateField(field)) {
                isValid = false;
                if (!firstInvalidField) {
                    firstInvalidField = field;
                }
            }
        });

        // Handle invalid form
        if (!isValid) {
            e.preventDefault();
            announce('Please correct the errors in the form');

            // Focus first invalid field
            if (firstInvalidField) {
                firstInvalidField.focus();
            }
            return;
        }

        // Add loading state
        form.classList.add('form-submitting');
        const submitBtn = $('[type="submit"]', form);
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.setAttribute('aria-busy', 'true');
        }

        // Check if using mailto fallback
        const action = form.getAttribute('action');
        if (action && action.startsWith('mailto:')) {
            e.preventDefault();
            handleMailtoSubmit(form);
        }
        // Otherwise let form submit normally (Formspree, etc.)
    }

    /**
     * Handle mailto form submission (fallback)
     * @param {HTMLFormElement} form - Form element
     */
    function handleMailtoSubmit(form) {
        const formData = new FormData(form);
        const data = Object.fromEntries(formData.entries());

        // Build subject line
        const companyName = data.companyName || data.company || 'Website';
        const subject = encodeURIComponent(`Production Inquiry from ${companyName}`);

        // Build email body
        let body = 'PRODUCTION BRIEF SUBMISSION\n';
        body += '==============================\n\n';

        Object.entries(data).forEach(([key, value]) => {
            // Skip empty values and hidden fields
            if (value && !key.startsWith('_')) {
                // Convert camelCase to Title Case
                const label = key
                    .replace(/([A-Z])/g, ' $1')
                    .replace(/^./, str => str.toUpperCase())
                    .trim();
                body += `${label}: ${value}\n`;
            }
        });

        body += '\n==============================\n';
        body += 'Submitted via Wickbond Website';

        // Construct mailto link
        const mailtoLink = `mailto:${CONFIG.form.mailtoAddress}?subject=${subject}&body=${encodeURIComponent(body)}`;

        announce('Opening your email client...');

        // Open email client
        window.location.href = mailtoLink;

        // Reset form state after delay
        setTimeout(() => {
            form.classList.remove('form-submitting');
            const submitBtn = $('[type="submit"]', form);
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.removeAttribute('aria-busy');
            }
        }, 1000);
    }

    /* =========================================================================
       RESIZE HANDLER
    ========================================================================= */

    /**
     * Debounced resize handler
     */
    const handleResize = debounce(() => {
        // Close mobile nav on desktop breakpoint
        if (window.innerWidth > CONFIG.breakpoints.tablet && state.mobileNavOpen) {
            closeMobileNav();
        }

        // Re-run scroll handler to update header state
        updateMorphHeader();
    }, CONFIG.resizeDebounce);

    /**
     * Initialize resize handler
     */
    function initResizeHandler() {
        window.addEventListener('resize', handleResize, { passive: true });
    }

    /* =========================================================================
       SCROLL HANDLER
    ========================================================================= */

    /**
     * Initialize scroll handler with RAF throttling
     */
    function initScrollHandler() {
        const throttledScroll = rafThrottle(updateMorphHeader);
        window.addEventListener('scroll', throttledScroll, { passive: true });

        // Initial call to set correct state
        updateMorphHeader();
    }

    /* =========================================================================
       CURRENT YEAR
    ========================================================================= */

    /**
     * Set current year in footer
     */
    function initCurrentYear() {
        if (elements.currentYear) {
            elements.currentYear.textContent = String(new Date().getFullYear());
        }
    }

    /* =========================================================================
       CONSOLE BRANDING
    ========================================================================= */

    /**
     * Log branding to console (development only)
     */
    function logBranding() {
        // Only log in development
        const isDev = location.hostname === 'localhost' ||
            location.hostname === '127.0.0.1' ||
            location.hostname.includes('.local');

        if (isDev) {
            console.log(
                '%c🕯️ Wickbond Pvt. Ltd.\n%cDesign System v7.1 — Production Ready',
                'font-size: 18px; font-weight: 700; color: #002366;',
                'font-size: 12px; color: #5D6D7E;'
            );
        }
    }

    /* =========================================================================
       INITIALIZATION
    ========================================================================= */

    /**
     * Initialize all components
     */
    function init() {
        try {
            // Phase 1: Cache DOM elements
            cacheElements();

            // Phase 2: Initialize core functionality
            initCurrentYear();
            initProgressRing();
            initScrollHandler();

            // Phase 3: Initialize navigation
            initContactHub();
            initMobileNav();
            initDesktopDropdowns();

            // Phase 4: Initialize interactions
            initKeyboardHandlers();
            initClickOutside();
            initSmoothScroll();
            initScrollSpy();

            // Phase 5: Initialize enhancements
            initAnimations();
            initGlassCards();
            initForms();
            initResizeHandler();

            // Phase 6: Development aids
            logBranding();

        } catch (error) {
            console.error('Wickbond initialization error:', error);

            // Graceful degradation: ensure basic functionality
            document.body.classList.add('js-error');
        }
    }

    /* =========================================================================
       DOM READY
    ========================================================================= */

    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        // DOM already loaded
        init();
    }

    /* =========================================================================
       PUBLIC API (Optional)
    ========================================================================= */

    // Expose minimal API for external use if needed
    window.Wickbond = {
        version: '7.1',
        announce: announce,
        closeContactHub: closeContactHub,
        closeMobileNav: closeMobileNav
    };

})();
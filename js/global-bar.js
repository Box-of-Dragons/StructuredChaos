/* global-bar.js — shared site switcher bar for the Structured Chaos family.
 *
 * Each site includes this script and a placeholder element:
 *   <div id="global-bar" data-active="structured-chaos"></div>
 *   <script src="https://structuredchaos.dev/js/global-bar.js" defer></script>
 *
 * The script injects the bar HTML into the placeholder and marks the link
 * matching data-active (or the current hostname, if data-active is omitted)
 * as active. Keeping the markup here means the bar has one source of truth
 * across Structured Chaos, Box of Dragons, KnitStitch, and JSketcher.
 *
 * Local dev: when running on localhost, 127.0.0.1, or *.ddev.site, the bar
 * links to the local dev servers instead of the production URLs. The active
 * site always links to "/" (current origin root) so it works regardless of
 * which port the dev server landed on.
 */
(function () {
    'use strict';

    var SITES = [
        { id: 'structured-chaos', label: 'Structured Chaos', href: 'https://structuredchaos.dev/' },
        { id: 'box-of-dragons',   label: 'Box of Dragons',   href: 'https://boxofdragons.structuredchaos.dev/' },
        { id: 'knitstitch',       label: 'KnitStitch',       href: 'https://knitstitch.structuredchaos.dev/' },
        { id: 'jsketcher',        label: 'JSketcher',        href: 'https://jsketcher.structuredchaos.dev/' },
        { id: 'bollocks',         label: 'BOLLOCKS',         href: 'https://bollocks.structuredchaos.dev/' },
        { id: 'account',          label: 'Login',            href: 'https://auth.structuredchaos.dev/', align: 'right' }
    ];

    // Local dev URL overrides — used when isLocal() returns true.
    // The active site always gets "/" instead, so port shifts (e.g. Vite
    // falling back to 5174) don't break the active link.
    var LOCAL_HREFS = {
        'structured-chaos': 'http://localhost:4000',
        'box-of-dragons':   'http://boxofdragons.ddev.site',
        'knitstitch':       'http://localhost:5173',
        'jsketcher':        'http://localhost:3001',
        'bollocks':         'http://localhost:8931',
        'account':          'http://localhost:3000'
    };

    function accountBase(local) {
        return local ? LOCAL_HREFS.account : 'https://auth.structuredchaos.dev';
    }

    function isLocal() {
        var host = (location.hostname || '').toLowerCase();
        return host === 'localhost'
            || host === '127.0.0.1'
            || host.indexOf('.ddev.site') !== -1;
    }

    function resolveActiveId(placeholder) {
        var explicit = placeholder && placeholder.getAttribute('data-active');
        if (explicit) return explicit;

        var host = (location.hostname || '').toLowerCase();
        if (host === 'structuredchaos.dev' || host === 'www.structuredchaos.dev') return 'structured-chaos';
        if (host.indexOf('boxofdragons') === 0) return 'box-of-dragons';
        if (host.indexOf('knitstitch') === 0) return 'knitstitch';
        if (host.indexOf('jsketcher') === 0) return 'jsketcher';
        if (host.indexOf('bollocks') === 0) return 'bollocks';
        if (host.indexOf('auth') === 0 || host.indexOf('www.auth') === 0) return 'account';
        return '';
    }

    var MENU_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
        '<path d="M4 7h16M4 12h16M4 17h16"/></svg>';

    function resolveHref(site, activeId, local) {
        // Active site: always link to the current origin root.
        // Works on both production and local dev (handles port shifts).
        if (site.id === activeId) return '/';

        // Non-active sites: use local dev URLs when running locally,
        // production URLs otherwise.
        if (local && LOCAL_HREFS[site.id]) return LOCAL_HREFS[site.id];
        return site.href;
    }

    function render(placeholder) {
        var activeId = resolveActiveId(placeholder);
        var local = isLocal();
        var activeLabel = 'Sites';

        var siteLinks = [];
        var rightLinks = [];
        SITES.forEach(function (site) {
            var cls = 'global-bar-link'
                + (site.id === activeId ? ' active' : '')
                + (site.align === 'right' ? ' global-bar-link--right' : '');
            var href = resolveHref(site, activeId, local);
            var html = '<a class="' + cls + '" href="' + href + '">' + site.label + '</a>';
            if (site.align === 'right') {
                rightLinks.push(html);
            } else {
                siteLinks.push(html);
                if (site.id === activeId) activeLabel = site.label;
            }
        });

        placeholder.setAttribute('role', 'navigation');
        placeholder.setAttribute('aria-label', 'Site switcher');
        placeholder.className = 'global-bar';
        placeholder.innerHTML = '<div class="shell global-bar-row">'
            + '<button class="global-bar-toggle" type="button" aria-label="Open site menu" aria-expanded="false" aria-controls="global-bar-menu">'
            + MENU_ICON + '</button>'
            + '<span class="global-bar-current">' + activeLabel + '</span>'
            + '<nav class="global-bar-menu" id="global-bar-menu" aria-label="Family sites">' + siteLinks.join('') + '</nav>'
            + rightLinks.join('')
            + '</div>';

        wireToggle(placeholder);
        hydrateAccountLink(placeholder, local);
    }

    // Hamburger toggle — only visible on small screens (CSS hides it on
    // desktop, where the links are always shown in a row).
    function wireToggle(placeholder) {
        var button = placeholder.querySelector('.global-bar-toggle');
        if (!button) return;

        function setOpen(open) {
            placeholder.classList.toggle('global-bar--open', open);
            button.setAttribute('aria-expanded', String(open));
            button.setAttribute('aria-label', open ? 'Close site menu' : 'Open site menu');
        }

        button.addEventListener('click', function (e) {
            e.stopPropagation();
            setOpen(!placeholder.classList.contains('global-bar--open'));
        });
        document.addEventListener('click', function (e) {
            if (!placeholder.contains(e.target)) setOpen(false);
        });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') setOpen(false);
        });
    }

    function hydrateAccountLink(placeholder, local) {
        var link = placeholder.querySelector('.global-bar-link--right');
        if (!link || !window.fetch) return;

        var base = accountBase(local);
        fetch(base + '/api/auth/get-session', {
            credentials: 'include',
            mode: 'cors'
        })
            .then(function (response) {
                if (!response.ok) return null;
                return response.json();
            })
            .then(function (session) {
                if (!session || !session.user) return;
                var name = session.user.name || (session.user.email || '').split('@')[0] || 'Account';
                link.textContent = name;
                link.href = base + '/admin/users';
                link.setAttribute('aria-label', 'Open account');
            })
            .catch(function () {
                // If auth is unavailable or CORS blocks the check, keep the Login link.
            });
    }

    function init() {
        var placeholders = document.querySelectorAll('[id="global-bar"], [data-global-bar]');
        for (var i = 0; i < placeholders.length; i++) {
            render(placeholders[i]);
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();

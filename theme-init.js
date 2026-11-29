/* Apply the preferred theme before CSS loads to avoid a light/dark flash. */
(() => {
    'use strict';
    let savedTheme;
    try {
        savedTheme = localStorage.getItem('artory-theme');
    } catch {
        // Storage may be unavailable in private browsing or local-file previews.
    }
    const theme = savedTheme === 'light' || savedTheme === 'dark'
        ? savedTheme
        : window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#101611' : '#f7f8f4';
})();

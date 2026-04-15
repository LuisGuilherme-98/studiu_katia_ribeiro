/**
 * app.js
 * ─────────────────────────────────────────────────────────────────
 * Application entry point.
 *
 * Responsibilities:
 *  • Bootstrap: wire all global event listeners (login, nav, modals,
 *    search inputs).
 *  • Post-login: update the sidebar user card; show/hide admin
 *    content; navigate to the dashboard.
 *  • This file only orchestrates — it contains no business logic.
 *    All logic lives in the dedicated modules.
 *
 * Load order (defined in index.html <script> tags):
 *   utils.js → repository.js → auth.js → pages.js →
 *   modals.js → router.js → app.js
 *
 * Dependencies: All other modules.
 * ─────────────────────────────────────────────────────────────────
 */

const App = (() => {
  'use strict';

  /* ── Login ──────────────────────────────────────── */

  /**
   * Attempt login with the current form values.
   * On success: hide login screen, show app, navigate to dashboard.
   * On failure: show the error alert.
   */
  const _attemptLogin = () => {
    const username = Utils.el('input-login-user').value.trim();
    const password = Utils.el('input-login-pass').value;
    const errorEl  = Utils.el('login-error');

    if (Auth.login(username, password)) {
      Utils.hide(errorEl);
      _boot();
    } else {
      Utils.show(errorEl);
    }
  };

  const _bindLogin = () => {
    Utils.el('btn-login').addEventListener('click', _attemptLogin);

    // Allow submitting with Enter from the password field
    Utils.el('input-login-pass').addEventListener('keydown', e => {
      if (e.key === 'Enter') _attemptLogin();
    });

    Utils.el('btn-logout').addEventListener('click', () => {
      Auth.logout();
      Utils.hide(Utils.el('view-app'));
      Utils.show(Utils.el('view-login'));
      Utils.el('input-login-user').value = '';
      Utils.el('input-login-pass').value = '';
    });
  };

  /* ── Post-login boot ────────────────────────────── */

  /**
   * Called once after a successful login.
   * Sets up the UI for the authenticated user.
   */
  const _boot = () => {
    const user = Auth.user();

    // Populate sidebar user card
    Utils.el('user-avatar').textContent = user.nome[0].toUpperCase();
    Utils.el('user-name').textContent   = user.nome.split(' ')[0];
    Utils.el('user-role').textContent   = user.perfil === 'admin'
      ? 'Administradora'
      : 'Funcionária';

    // Show admin-only nav items conditionally
    Utils.els('.js-admin-only').forEach(item => {
      item.style.display = Auth.isAdmin() ? 'flex' : 'none';
    });

    Utils.hide(Utils.el('view-login'));
    Utils.show(Utils.el('view-app'));
    Router.navigate('dashboard');
  };

  /* ── Navigation ─────────────────────────────────── */

  const _bindNavigation = () => {
    Utils.els('.nav-item[data-page]').forEach(item =>
      item.addEventListener('click', () => Router.navigate(item.dataset.page)),
    );
  };

  /* ── Modal save buttons ──────────────────────────── */

  /**
   * Wire all modal save buttons to their handlers.
   * Centralised here so modals.js doesn't need to know about the DOM.
   */
  const _bindModalSave = () => {
    Utils.el('btn-ag-save').addEventListener('click',  () => AgendaModal.save());
    Utils.el('btn-cli-save').addEventListener('click', () => ClienteModal.save());
    Utils.el('btn-svc-save').addEventListener('click', () => ServicoModal.save());
    Utils.el('btn-fn-save').addEventListener('click',  () => FuncionariaModal.save());
  };

  /* ── Search inputs ───────────────────────────────── */

  /**
   * Live search: re-render the page table on every keystroke.
   */
  const _bindSearch = () => {
    Utils.el('search-clientes').addEventListener('input', () => ClientesPage.render());
    Utils.el('search-servicos').addEventListener('input', () => ServicosPage.render());
    Utils.el('search-func').addEventListener('input',     () => FuncionariasPage.render());
  };

  /* ── Public API ──────────────────────────────────── */
  return Object.freeze({
    /**
     * Initialise the application.
     * Must be called once after the DOM is ready.
     */
    init() {
      _bindLogin();
      _bindNavigation();
      _bindModalSave();
      _bindSearch();
      CalendarCtrl.init();  // Wire calendar prev/next and day-click once
    },
  });
})();

/* ─────────────────────────────────────────────────
   🚀  START
   DOMContentLoaded ensures the HTML is parsed before
   we touch any DOM elements.
───────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => App.init());

/**
 * router.js
 * ─────────────────────────────────────────────────────────────────
 * Client-side router.
 *
 * How it works:
 *  • ROUTES is a declarative map: pageId → { title, render, action? }
 *  • navigate(pageId) updates the UI: nav highlight, page visibility,
 *    topbar title, and optional CTA button — then calls render().
 *  • Pages are shown/hidden using aria-hidden, which is handled by
 *    a single CSS rule in base.css ([aria-hidden="true"] { display:none })
 *
 * Dependencies: Auth, Utils, and all Page objects (pages.js)
 * ─────────────────────────────────────────────────────────────────
 */

const Router = (() => {
  'use strict';

  /* ── Route table ──────────────────────────────── */

  /**
   * @typedef  {object}   Route
   * @property {string}   title      — Topbar heading
   * @property {Function} render     — Called every time the page is navigated to
   * @property {object}   [action]   — Optional topbar CTA button
   * @property {string}   action.label
   * @property {Function} action.handler
   * @property {boolean}  [action.adminOnly] — Hide button for non-admins
   */

  /** @type {Record<string, Route>} */
  const ROUTES = {
    dashboard: {
      title:  'Dashboard',
      render: () => DashboardPage.render(),
    },
    agenda: {
      title:  'Agenda',
      render: () => AgendaPage.render(),
      action: { label: '+ Agendar', handler: () => AgendaModal.openNew() },
    },
    clientes: {
      title:  'Clientes',
      render: () => ClientesPage.render(),
      action: { label: '+ Nova Cliente', handler: () => ClienteModal.openNew() },
    },
    servicos: {
      title:  'Serviços',
      render: () => ServicosPage.render(),
      action: { label: '+ Novo Serviço', handler: () => ServicoModal.openNew(), adminOnly: true },
    },
    funcionarias: {
      title:  'Funcionárias',
      render: () => FuncionariasPage.render(),
      action: { label: '+ Nova Funcionária', handler: () => FuncionariaModal.openNew() },
    },
    financeiro: {
      title:  'Financeiro',
      render: () => FinanceiroPage.render(),
    },
  };

  /** @type {string|null} Currently active page id */
  let _currentPage = null;

  /* ── Private helpers ──────────────────────────── */

  /** Update the sidebar nav item highlight. */
  const _updateNavHighlight = pageId => {
    Utils.els('.nav-item').forEach(item => {
      const isActive = item.dataset.page === pageId;
      item.toggleAttribute('aria-current', isActive);
      if (isActive) item.setAttribute('aria-current', 'page');
      else          item.removeAttribute('aria-current');
    });
  };

  /** Show the target page; hide all others. */
  const _updatePageVisibility = pageId => {
    Utils.els('.page').forEach(page => Utils.hide(page));
    Utils.show(Utils.el(`page-${pageId}`));
  };

  /**
   * Render the topbar: title + optional CTA button.
   * If the action is adminOnly and the user isn't admin, the button is omitted.
   */
  const _updateTopbar = (pageId, route) => {
    Utils.el('page-title').textContent = route.title;

    const actionsEl = Utils.el('topbar-actions');
    const { action } = route;

    if (action && (!action.adminOnly || Auth.isAdmin())) {
      actionsEl.innerHTML = `<button class="btn btn--accent" id="topbar-cta">${action.label}</button>`;
      Utils.el('topbar-cta').addEventListener('click', action.handler);
    } else {
      actionsEl.innerHTML = '';
    }
  };

  /* ── Public API ───────────────────────────────── */
  return Object.freeze({
    /**
     * Navigate to the given page.
     * Safe to call with an unknown id — logs a warning and does nothing.
     *
     * @param {string} pageId  Key in ROUTES
     */
    navigate(pageId) {
      const route = ROUTES[pageId];
      if (!route) {
        console.warn(`[Router] Unknown page: "${pageId}"`);
        return;
      }

      _currentPage = pageId;

      _updateNavHighlight(pageId);
      _updatePageVisibility(pageId);
      _updateTopbar(pageId, route);
      route.render();
    },

    /** @returns {string|null} The currently active page id */
    currentPage() { return _currentPage; },
  });
})();

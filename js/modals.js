/**
 * modals.js
 * ─────────────────────────────────────────────────────────────────
 * Modal system: controller + one object per modal.
 *
 * Structure:
 *  • ModalCtrl      — generic open/close + editingId tracking
 *  • ChipSelector   — service picker widget (used inside AgendaModal)
 *  • AgendaModal    — create/edit agendamentos
 *  • ClienteModal   — create/edit clientes
 *  • ServicoModal   — create/edit serviços
 *  • FuncionariaModal — create/edit funcionárias
 *
 * Convention:
 *  • Every modal object exposes openNew(), openEdit(id), save().
 *  • Modals are shown/hidden via aria-hidden (handled by ModalCtrl).
 *  • After save, the modal closes, shows a toast, and calls the
 *    relevant page re-render. It also refreshes DashboardPage when
 *    relevant so stats stay in sync.
 *
 * Dependencies: Utils, Repo, Auth, DashboardPage, CalendarCtrl,
 *               and the individual page renderers.
 * ─────────────────────────────────────────────────────────────────
 */

/* ══════════════════════════════════════════════════
   MODAL CONTROLLER
   Manages open/close state and the shared editingId.
   ══════════════════════════════════════════════════ */

const ModalCtrl = (() => {
  'use strict';

  /**
   * The id of the record currently being edited.
   * null  → we are in "create new" mode.
   * @type {number|null}
   */
  let _editingId = null;

  /* Wire global close behaviours once at module load */
  const _init = () => {
    // Backdrop click → close
    Utils.els('.modal-overlay').forEach(overlay =>
      overlay.addEventListener('click', e => {
        if (e.target === overlay) Utils.hide(overlay);
      }),
    );

    // [data-modal-close] attribute → close named modal
    Utils.els('[data-modal-close]').forEach(btn =>
      btn.addEventListener('click', () => {
        Utils.hide(Utils.el(btn.dataset.modalClose));
        _editingId = null;
      }),
    );
  };

  _init();

  return Object.freeze({
    /**
     * Open a modal by element id.
     * @param {string} modalId  DOM element id (e.g. 'modal-agendamento')
     */
    open(modalId) { Utils.show(Utils.el(modalId)); },

    /**
     * Close a modal by element id.
     * Also resets editingId.
     * @param {string} modalId
     */
    close(modalId) { Utils.hide(Utils.el(modalId)); _editingId = null; },

    /** @returns {number|null} */
    getEditingId() { return _editingId; },

    /** @param {number|null} id */
    setEditingId(id) { _editingId = id; },
  });
})();

/* ══════════════════════════════════════════════════
   CHIP SELECTOR
   A stateless service-picker widget.
   Returns a getValue() closure per init() call so
   multiple instances would not share state.
   ══════════════════════════════════════════════════ */

const ChipSelector = {
  /**
   * Render chips into a container and return a value accessor.
   *
   * @param   {string} containerId  DOM element id
   * @param   {string} [preselected] Initially selected chip value
   * @returns {{ getValue: () => string }}
   */
  init(containerId, preselected = '') {
    let selected  = preselected || Repo.servicos.all()[0]?.nome || '';
    const container = Utils.el(containerId);

    const _refresh = () => {
      container.innerHTML = Repo.servicos.all()
        .map(s => `
          <div class="chip"
               role="option"
               aria-selected="${s.nome === selected}"
               data-value="${s.nome}">${s.nome}</div>`)
        .join('');
    };

    container.addEventListener('click', e => {
      const chip = e.target.closest('.chip[data-value]');
      if (!chip) return;
      selected = chip.dataset.value;
      _refresh();
    });

    _refresh();

    return { getValue: () => selected };
  },
};

/* ══════════════════════════════════════════════════
   AGENDAMENTO MODAL
   ══════════════════════════════════════════════════ */

const AgendaModal = {
  /** @type {{ getValue: () => string }|null} */
  _chips: null,

  /**
   * Populate the cliente and funcionária dropdowns.
   * @param {object|null} ag  Existing record for pre-selection, or null.
   */
  _populateDropdowns(ag = null) {
    Utils.el('ag-cliente').innerHTML = Repo.clientes.all()
      .map(c => `<option value="${c.id}" ${c.id === ag?.clienteId ? 'selected' : ''}>${c.nome}</option>`)
      .join('');

    Utils.el('ag-func').innerHTML = Repo.users.all()
      .map(f => `<option value="${f.id}" ${f.id === ag?.funcId ? 'selected' : ''}>${f.nome}</option>`)
      .join('');
  },

  /**
   * Open in "create" mode.
   * @param {string} [defaultDate]  Pre-fill the date field (defaults to today)
   */
  openNew(defaultDate = Utils.today()) {
    ModalCtrl.setEditingId(null);
    Utils.el('modal-ag-title').innerHTML = 'Novo <em>Agendamento</em>';
    Utils.el('ag-status-wrap').hidden    = true;
    Utils.el('ag-data').value            = defaultDate;
    Utils.el('ag-hora').value            = '09:00';
    Utils.el('ag-obs').value             = '';
    this._populateDropdowns();
    this._chips = ChipSelector.init('ag-chips');
    ModalCtrl.open('modal-agendamento');
  },

  /**
   * Open in "edit" mode, pre-filling all fields.
   * @param {number} id  Agendamento id
   */
  openEdit(id) {
    const ag = Repo.agendamentos.find(id);
    if (!ag) return;

    ModalCtrl.setEditingId(id);
    Utils.el('modal-ag-title').innerHTML = 'Editar <em>Agendamento</em>';
    Utils.el('ag-status-wrap').hidden    = false;
    Utils.el('ag-data').value            = ag.data;
    Utils.el('ag-hora').value            = ag.hora;
    Utils.el('ag-obs').value             = ag.obs || '';
    Utils.el('ag-status').value          = ag.status;
    this._populateDropdowns(ag);
    this._chips = ChipSelector.init('ag-chips', ag.servico);
    ModalCtrl.open('modal-agendamento');
  },

  /** Validate, persist, and refresh the UI. */
  save() {
    const data = Utils.el('ag-data').value;
    const hora = Utils.el('ag-hora').value;

    if (!data || !hora) {
      Utils.toast('Preencha data e horário!');
      return;
    }

    const servico   = this._chips.getValue();
    const svc       = Repo.servicos.all().find(s => s.nome === servico);
    const editingId = ModalCtrl.getEditingId();

    const payload = {
      clienteId: Number(Utils.el('ag-cliente').value),
      funcId:    Number(Utils.el('ag-func').value),
      data, hora, servico,
      preco:  svc?.preco ?? 0,
      status: editingId ? Utils.el('ag-status').value : 'confirmado',
      obs:    Utils.el('ag-obs').value,
    };

    if (editingId) {
      Repo.agendamentos.update(editingId, payload);
    } else {
      Repo.agendamentos.add({ id: Repo.nextId(), ...payload });
    }

    ModalCtrl.close('modal-agendamento');
    Utils.toast(editingId ? 'Agendamento atualizado!' : 'Agendamento criado! 🌸');

    // Refresh affected views
    CalendarCtrl.renderList();
    DashboardPage.render();
  },
};

/* ══════════════════════════════════════════════════
   CLIENTE MODAL
   ══════════════════════════════════════════════════ */

const ClienteModal = {
  /** Clear all fields and open in "create" mode. */
  openNew() {
    ModalCtrl.setEditingId(null);
    Utils.el('modal-cli-title').innerHTML = 'Nova <em>Cliente</em>';
    ['cli-nome', 'cli-tel', 'cli-email', 'cli-aniv', 'cli-obs']
      .forEach(id => { Utils.el(id).value = ''; });
    ModalCtrl.open('modal-cliente');
  },

  /**
   * Open in "edit" mode, pre-filling all fields.
   * @param {number} id  Cliente id
   */
  openEdit(id) {
    const c = Repo.clientes.find(id);
    if (!c) return;

    ModalCtrl.setEditingId(id);
    Utils.el('modal-cli-title').innerHTML = 'Editar <em>Cliente</em>';
    Utils.el('cli-nome').value  = c.nome  || '';
    Utils.el('cli-tel').value   = c.tel   || '';
    Utils.el('cli-email').value = c.email || '';
    Utils.el('cli-aniv').value  = c.aniv  || '';
    Utils.el('cli-obs').value   = c.obs   || '';
    ModalCtrl.open('modal-cliente');
  },

  /** Validate, persist, and refresh the UI. */
  save() {
    const nome = Utils.el('cli-nome').value.trim();
    if (!nome) { Utils.toast('Informe o nome da cliente!'); return; }

    const editingId = ModalCtrl.getEditingId();
    const payload   = {
      nome,
      tel:    Utils.el('cli-tel').value,
      email:  Utils.el('cli-email').value,
      aniv:   Utils.el('cli-aniv').value,
      obs:    Utils.el('cli-obs').value,
      // Preserve the last-attendance date when editing
      ultimo: editingId ? (Repo.clientes.find(editingId)?.ultimo ?? '') : '',
    };

    if (editingId) {
      Repo.clientes.update(editingId, payload);
    } else {
      Repo.clientes.add({ id: Repo.nextId(), ...payload });
    }

    ModalCtrl.close('modal-cliente');
    Utils.toast(editingId ? 'Cliente atualizada!' : 'Cliente cadastrada!');
    ClientesPage.render();
    DashboardPage.render();
  },
};

/* ══════════════════════════════════════════════════
   SERVIÇO MODAL
   ══════════════════════════════════════════════════ */

const ServicoModal = {
  openNew() {
    ModalCtrl.setEditingId(null);
    Utils.el('modal-svc-title').innerHTML = 'Novo <em>Serviço</em>';
    ['svc-nome', 'svc-preco', 'svc-duracao'].forEach(id => { Utils.el(id).value = ''; });
    ModalCtrl.open('modal-servico');
  },

  /** @param {number} id  Serviço id */
  openEdit(id) {
    const s = Repo.servicos.find(id);
    if (!s) return;

    ModalCtrl.setEditingId(id);
    Utils.el('modal-svc-title').innerHTML = 'Editar <em>Serviço</em>';
    Utils.el('svc-nome').value    = s.nome;
    Utils.el('svc-cat').value     = s.cat;
    Utils.el('svc-preco').value   = s.preco;
    Utils.el('svc-duracao').value = s.duracao;
    ModalCtrl.open('modal-servico');
  },

  save() {
    const nome = Utils.el('svc-nome').value.trim();
    if (!nome) { Utils.toast('Informe o nome do serviço!'); return; }

    const editingId = ModalCtrl.getEditingId();
    const payload   = {
      nome,
      cat:     Utils.el('svc-cat').value,
      preco:   parseFloat(Utils.el('svc-preco').value)    || 0,
      duracao: parseInt(Utils.el('svc-duracao').value, 10) || 60,
    };

    if (editingId) {
      Repo.servicos.update(editingId, payload);
    } else {
      Repo.servicos.add({ id: Repo.nextId(), ...payload });
    }

    ModalCtrl.close('modal-servico');
    Utils.toast(editingId ? 'Serviço atualizado!' : 'Serviço cadastrado!');
    ServicosPage.render();
  },
};

/* ══════════════════════════════════════════════════
   FUNCIONÁRIA MODAL
   ══════════════════════════════════════════════════ */

const FuncionariaModal = {
  openNew() {
    ModalCtrl.setEditingId(null);
    Utils.el('modal-fn-title').innerHTML = 'Nova <em>Funcionária</em>';
    ['fn-nome', 'fn-esp', 'fn-user', 'fn-senha'].forEach(id => { Utils.el(id).value = ''; });
    ModalCtrl.open('modal-funcionaria');
  },

  /** @param {number} id  User id */
  openEdit(id) {
    const f = Repo.users.find(id);
    if (!f) return;

    ModalCtrl.setEditingId(id);
    Utils.el('modal-fn-title').innerHTML = 'Editar <em>Funcionária</em>';
    Utils.el('fn-nome').value   = f.nome   || '';
    Utils.el('fn-esp').value    = f.esp    || '';
    Utils.el('fn-user').value   = f.user   || '';
    Utils.el('fn-senha').value  = '';  // Never pre-fill passwords
    Utils.el('fn-perfil').value = f.perfil || 'funcionaria';
    ModalCtrl.open('modal-funcionaria');
  },

  save() {
    const nome  = Utils.el('fn-nome').value.trim();
    const user  = Utils.el('fn-user').value.trim();
    const senha = Utils.el('fn-senha').value;

    if (!nome || !user) {
      Utils.toast('Preencha nome e usuária!');
      return;
    }

    const editingId = ModalCtrl.getEditingId();
    const payload   = {
      nome, user,
      esp:    Utils.el('fn-esp').value,
      perfil: Utils.el('fn-perfil').value,
    };

    if (editingId) {
      // Password is optional when editing — only update if provided
      if (senha) payload.senha = senha;
      Repo.users.update(editingId, payload);
    } else {
      if (!senha) { Utils.toast('Informe uma senha!'); return; }
      Repo.users.add({ id: Repo.nextId(), senha, ...payload });
    }

    ModalCtrl.close('modal-funcionaria');
    Utils.toast(editingId ? 'Funcionária atualizada!' : 'Funcionária cadastrada!');
    FuncionariasPage.render();
  },
};

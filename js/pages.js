/**
 * pages.js
 * ─────────────────────────────────────────────────────────────────
 * Page renderers.
 *
 * Design principles:
 *  • Every page object is stateless — it reads from Repo on render.
 *  • Pages do not call each other; cross-page refreshes happen via
 *    the app's event wiring in app.js (e.g. after a modal save).
 *  • The calendar is the one exception — it owns internal state
 *    (selected date, visible month) via CalendarCtrl.
 *
 * Structure:
 *  • AgendaItemView  — shared template for booking items
 *  • CalendarCtrl    — internal sub-controller for AgendaPage
 *  • DashboardPage
 *  • AgendaPage
 *  • ClientesPage
 *  • ServicosPage
 *  • FuncionariasPage
 *  • FinanceiroPage
 *
 * Dependencies: Utils, Repo, Auth, and modal objects (modals.js)
 * ─────────────────────────────────────────────────────────────────
 */

/* ══════════════════════════════════════════════════
   SHARED: AGENDA ITEM VIEW
   ══════════════════════════════════════════════════ */

/**
 * Produces the HTML for a single agenda/booking item.
 * Used by both DashboardPage and CalendarCtrl.
 */
const AgendaItemView = {
  /**
   * @param   {object} ag  Agendamento record
   * @returns {string}     HTML string
   */
  render(ag) {
    const cliente = Repo.clientes.find(ag.clienteId);
    const func    = Repo.users.find(ag.funcId);
    const hour    = parseInt((ag.hora || '00').split(':')[0]);

    return `
      <div class="agenda-item"
           data-id="${ag.id}"
           role="button"
           tabindex="0"
           aria-label="Agendamento de ${cliente?.nome ?? '—'} às ${ag.hora}">
        <div class="agenda-item__time">
          <div class="agenda-item__hour">${ag.hora || '—'}</div>
          <div class="agenda-item__period">${hour >= 12 ? 'PM' : 'AM'}</div>
        </div>
        <div class="agenda-item__rule" aria-hidden="true"></div>
        <div class="agenda-item__body">
          <div class="agenda-item__client">${cliente?.nome ?? '—'}</div>
          <div class="agenda-item__detail">${ag.servico ?? '—'} · ${Utils.formatBRL(ag.preco)}</div>
          <div class="agenda-item__pro">💅 ${func?.nome ?? '—'}</div>
        </div>
        <span class="badge badge--${ag.status ?? 'pendente'}">${ag.status ?? 'pendente'}</span>
      </div>`;
  },

  /**
   * Bind click handlers on all agenda items inside a container.
   * Opens the edit modal when clicked.
   * @param {HTMLElement} container
   */
  bindClicks(container) {
    container.querySelectorAll('.agenda-item').forEach(node =>
      node.addEventListener('click', () =>
        AgendaModal.openEdit(Number(node.dataset.id)),
      ),
    );
  },
};

/* ══════════════════════════════════════════════════
   SHARED: CALENDAR CONTROLLER
   ══════════════════════════════════════════════════ */

/**
 * Owns the calendar's internal state (visible month, selected date)
 * and handles rendering + interaction for the Agenda page.
 *
 * Kept separate from AgendaPage so the state survives
 * navigating away and back.
 */
const CalendarCtrl = (() => {
  const MONTHS = Object.freeze([
    'Janeiro','Fevereiro','Março','Abril','Maio','Junho',
    'Julho','Agosto','Setembro','Outubro','Novembro','Dezembro',
  ]);

  const now = new Date();
  let _year     = now.getFullYear();
  let _month    = now.getMonth();
  let _selected = Utils.today();

  /* ── Calendar rendering ─────────────────────── */

  const _renderGrid = () => {
    Utils.el('cal-month-label').textContent = `${MONTHS[_month]} ${_year}`;

    const firstDay   = new Date(_year, _month, 1).getDay();
    const lastDay    = new Date(_year, _month + 1, 0).getDate();
    const prevLast   = new Date(_year, _month, 0).getDate();
    const totalCells = Math.ceil((firstDay + lastDay) / 7) * 7;
    const TODAY      = Utils.today();

    const cells = Array.from({ length: totalCells }, (_, i) => {
      let day, dateStr, otherMonth = false;

      if (i < firstDay) {
        day         = prevLast - firstDay + i + 1;
        dateStr     = Utils.toDateStr(new Date(_year, _month - 1, day));
        otherMonth  = true;
      } else if (i >= firstDay + lastDay) {
        day         = i - firstDay - lastDay + 1;
        dateStr     = Utils.toDateStr(new Date(_year, _month + 1, day));
        otherMonth  = true;
      } else {
        day     = i - firstDay + 1;
        dateStr = Utils.toDateStr(new Date(_year, _month, day));
      }

      const hasEvents = Repo.agendamentos.all().some(
        a => a.data === dateStr && a.status !== 'cancelado',
      );

      const classes = [
        'calendar__day',
        otherMonth            ? 'calendar__day--other-month' : '',
        dateStr === TODAY     ? 'calendar__day--today'        : '',
        dateStr === _selected ? 'calendar__day--selected'     : '',
        hasEvents             ? 'calendar__day--has-events'   : '',
      ].filter(Boolean).join(' ');

      return `
        <div class="${classes}"
             data-date="${dateStr}"
             role="gridcell"
             tabindex="0"
             aria-label="${dateStr}"
             aria-pressed="${dateStr === _selected}">${day}</div>`;
    });

    Utils.el('cal-days').innerHTML = cells.join('');
  };

  /* ── Agenda list rendering ──────────────────── */

  const renderList = () => {
    const [, m, d] = _selected.split('-');
    Utils.el('agenda-date-label').textContent =
      `${d} de ${MONTHS[parseInt(m) - 1]}`;

    const items = Repo.agendamentos.all()
      .filter(a => a.data === _selected)
      .sort((a, b) => a.hora.localeCompare(b.hora));

    const container = Utils.el('agenda-list');
    container.innerHTML = items.length
      ? items.map(a => AgendaItemView.render(a)).join('')
      : Utils.emptyState('Nenhum agendamento neste dia');

    AgendaItemView.bindClicks(container);
  };

  /* ── Full render (grid + list) ──────────────── */

  const render = () => { _renderGrid(); renderList(); };

  /* ── Public API ─────────────────────────────── */
  return {
    render,
    renderList,

    /**
     * Wire the calendar nav buttons.
     * Must be called once during app initialisation.
     */
    init() {
      Utils.el('cal-prev').addEventListener('click', () => {
        if (--_month < 0) { _month = 11; _year--; }
        render();
      });
      Utils.el('cal-next').addEventListener('click', () => {
        if (++_month > 11) { _month = 0; _year++; }
        render();
      });
      Utils.el('cal-days').addEventListener('click', e => {
        const cell = e.target.closest('.calendar__day[data-date]');
        if (!cell) return;
        _selected = cell.dataset.date;
        render();
      });
    },
  };
})();

/* ══════════════════════════════════════════════════
   DASHBOARD PAGE
   ══════════════════════════════════════════════════ */

const DashboardPage = {
  render() {
    const TODAY    = Utils.today();
    const now      = new Date();
    const prefix   = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const all      = Repo.agendamentos.all();
    const todayAgs = all.filter(a => a.data === TODAY);
    const monthAgs = all.filter(a => a.data?.startsWith(prefix));
    const done     = monthAgs.filter(a => a.status === 'concluido');
    const revenue  = Utils.sumBy(done, a => a.preco);

    Utils.el('stat-hoje').textContent     = todayAgs.length;
    Utils.el('stat-mes').textContent      = done.length;
    Utils.el('stat-clientes').textContent = Repo.clientes.all().length;
    Utils.el('stat-receita').textContent  = Utils.formatBRL(revenue);

    const upcoming = Utils
      .sortByDesc(
        all.filter(a => a.data >= TODAY && a.status !== 'cancelado'),
        a => -(a.data + a.hora).localeCompare('0'),
      )
      .sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora))
      .slice(0, 5);

    const container = Utils.el('dash-agenda');
    container.innerHTML = upcoming.length
      ? upcoming.map(a => AgendaItemView.render(a)).join('')
      : Utils.emptyState('Nenhum agendamento próximo');

    AgendaItemView.bindClicks(container);
  },
};

/* ══════════════════════════════════════════════════
   AGENDA PAGE
   ══════════════════════════════════════════════════ */

const AgendaPage = {
  render() { CalendarCtrl.render(); },
};

/* ══════════════════════════════════════════════════
   CLIENTES PAGE
   ══════════════════════════════════════════════════ */

const ClientesPage = {
  render() {
    const q = Utils.el('search-clientes').value.toLowerCase();

    const rows = Repo.clientes.all()
      .filter(c => c.nome.toLowerCase().includes(q))
      .map(c => `
        <tr>
          <td class="td--name">${c.nome}</td>
          <td>${c.tel || '—'}</td>
          <td>${Utils.formatDate(c.aniv)}</td>
          <td>${Utils.formatDate(c.ultimo)}</td>
          <td>
            <div class="row-actions">
              <button class="btn btn--icon" data-edit="${c.id}" aria-label="Editar ${c.nome}">✏️</button>
              <button class="btn btn--icon" data-del="${c.id}"  aria-label="Excluir ${c.nome}">🗑️</button>
            </div>
          </td>
        </tr>`);

    const tbody = Utils.el('clientes-tbody');
    tbody.innerHTML = rows.join('') ||
      `<tr><td colspan="5" style="text-align:center;padding:40px;color:var(--color-text-muted)">Nenhuma cliente encontrada.</td></tr>`;

    tbody.querySelectorAll('[data-edit]').forEach(btn =>
      btn.addEventListener('click', () => ClienteModal.openEdit(Number(btn.dataset.edit))),
    );
    tbody.querySelectorAll('[data-del]').forEach(btn =>
      btn.addEventListener('click', () => {
        if (!confirm('Excluir esta cliente?')) return;
        Repo.clientes.remove(Number(btn.dataset.del));
        this.render();
        Utils.toast('Cliente removida.');
      }),
    );
  },
};

/* ══════════════════════════════════════════════════
   SERVIÇOS PAGE
   ══════════════════════════════════════════════════ */

const ServicosPage = {
  render() {
    const q = Utils.el('search-servicos').value.toLowerCase();

    const rows = Repo.servicos.all()
      .filter(s => s.nome.toLowerCase().includes(q))
      .map(s => `
        <tr>
          <td class="td--name">${s.nome}</td>
          <td><span class="badge badge--categoria">${s.cat}</span></td>
          <td>${s.duracao} min</td>
          <td>R$ ${(s.preco || 0).toFixed(2)}</td>
          <td>
            <div class="row-actions">
              <button class="btn btn--icon" data-edit="${s.id}" aria-label="Editar ${s.nome}">✏️</button>
              <button class="btn btn--icon" data-del="${s.id}"  aria-label="Excluir ${s.nome}">🗑️</button>
            </div>
          </td>
        </tr>`);

    const tbody = Utils.el('servicos-tbody');
    tbody.innerHTML = rows.join('') ||
      `<tr><td colspan="5" style="text-align:center;padding:40px;color:var(--color-text-muted)">Nenhum serviço encontrado.</td></tr>`;

    tbody.querySelectorAll('[data-edit]').forEach(btn =>
      btn.addEventListener('click', () => ServicoModal.openEdit(Number(btn.dataset.edit))),
    );
    tbody.querySelectorAll('[data-del]').forEach(btn =>
      btn.addEventListener('click', () => {
        if (!confirm('Excluir este serviço?')) return;
        Repo.servicos.remove(Number(btn.dataset.del));
        this.render();
        Utils.toast('Serviço removido.');
      }),
    );
  },
};

/* ══════════════════════════════════════════════════
   FUNCIONÁRIAS PAGE
   ══════════════════════════════════════════════════ */

const FuncionariasPage = {
  render() {
    const q    = Utils.el('search-func').value.toLowerCase();
    const self = Auth.user();

    const rows = Repo.users.all()
      .filter(f => f.nome.toLowerCase().includes(q))
      .map(f => `
        <tr>
          <td class="td--name">${f.nome}</td>
          <td>${f.esp || '—'}</td>
          <td>${f.user}</td>
          <td>
            <span class="badge badge--${f.perfil === 'admin' ? 'admin' : 'func'}">
              ${f.perfil === 'admin' ? 'Admin' : 'Funcionária'}
            </span>
          </td>
          <td>
            <div class="row-actions">
              <button class="btn btn--icon" data-edit="${f.id}" aria-label="Editar ${f.nome}">✏️</button>
              ${f.id !== self.id
                ? `<button class="btn btn--icon" data-del="${f.id}" aria-label="Excluir ${f.nome}">🗑️</button>`
                : ''}
            </div>
          </td>
        </tr>`);

    const tbody = Utils.el('func-tbody');
    tbody.innerHTML = rows.join('');

    tbody.querySelectorAll('[data-edit]').forEach(btn =>
      btn.addEventListener('click', () => FuncionariaModal.openEdit(Number(btn.dataset.edit))),
    );
    tbody.querySelectorAll('[data-del]').forEach(btn =>
      btn.addEventListener('click', () => {
        if (!confirm('Excluir esta funcionária?')) return;
        Repo.users.remove(Number(btn.dataset.del));
        this.render();
        Utils.toast('Funcionária removida.');
      }),
    );
  },
};

/* ══════════════════════════════════════════════════
   FINANCEIRO PAGE
   ══════════════════════════════════════════════════ */

const FinanceiroPage = {
  render() {
    const done   = Repo.agendamentos.all().filter(a => a.status === 'concluido');
    const total  = Utils.sumBy(done, a => a.preco);
    const ticket = done.length ? total / done.length : 0;

    Utils.el('fin-total').textContent  = Utils.formatBRL(total);
    Utils.el('fin-ticket').textContent = Utils.formatBRL(ticket);
    Utils.el('fin-qtd').textContent    = done.length;

    this._renderBarChart(done, total);
    this._renderTopList(done);
  },

  /** @private */
  _renderBarChart(done, totalRevenue) {
    const bySvc = Utils.groupSum(done, a => a.servico, a => a.preco);
    const maxVal = Math.max(...Object.values(bySvc), 1);

    Utils.el('fin-bar').innerHTML = Object.entries(bySvc).length
      ? Utils.sortByDesc(Object.entries(bySvc), ([, v]) => v)
          .map(([name, val]) => `
            <div class="bar-chart__row">
              <div class="bar-chart__label">${name}</div>
              <div class="bar-chart__track">
                <div class="bar-chart__fill" style="width: ${((val / maxVal) * 100).toFixed(1)}%"></div>
              </div>
              <div class="bar-chart__value">${Utils.formatBRL(val)}</div>
            </div>`)
          .join('')
      : `<p style="margin-top:16px;font-size:13px;color:var(--color-text-muted)">Sem dados ainda.</p>`;
  },

  /** @private */
  _renderTopList(done) {
    const byFunc = Utils.groupSum(
      done,
      a => Repo.users.find(a.funcId)?.nome ?? 'Desconhecida',
      () => 1,   // count attendances
    );

    Utils.el('fin-top-func').innerHTML = Object.keys(byFunc).length
      ? Utils.sortByDesc(Object.entries(byFunc), ([, v]) => v)
          .map(([nome, qtd], i) => `
            <div class="top-list__item">
              <div class="top-list__rank" aria-hidden="true">${i + 1}</div>
              <div>
                <div class="top-list__name">${nome}</div>
                <div class="top-list__count">${qtd} atendimento${qtd > 1 ? 's' : ''}</div>
              </div>
            </div>`)
          .join('')
      : `<p style="font-size:13px;color:var(--color-text-muted)">Sem dados ainda.</p>`;
  },
};

/**
 * repository.js
 * ─────────────────────────────────────────────────────────────────
 * Data persistence layer using localStorage as the backend.
 *
 * Design:
 *  • All collections (users, clientes, servicos, agendamentos) are
 *    accessed through a uniform interface: { all, find, add, update, remove }.
 *  • Every write auto-persists to localStorage via a private _commit().
 *  • The module is initialised with seed data on first run.
 *  • Exposed as the global `Repo` object.
 *
 * Dependency: Utils (utils.js)
 * ─────────────────────────────────────────────────────────────────
 */

const Repo = (() => {
  'use strict';

  const STORAGE_KEY = 'salonkatia_v1';

  /* ── Seed data ────────────────────────────────── */

  /**
   * Returns a fresh seed dataset.
   * Called only when localStorage is empty or corrupt.
   * Wrapped in a factory so TODAY is evaluated at runtime.
   * @returns {object}
   */
  const _buildSeed = () => {
    const TODAY = Utils.today();
    return {
      nextId: 10,

      users: [
        { id: 1, nome: 'Administradora', user: 'admin', senha: '1234', perfil: 'admin',       esp: 'Gestão'       },
        { id: 2, nome: 'Maria Oliveira',  user: 'maria', senha: '1234', perfil: 'funcionaria', esp: 'Cabeleireira' },
        { id: 3, nome: 'Lara Souza',      user: 'lara',  senha: '1234', perfil: 'funcionaria', esp: 'Manicure'     },
      ],

      clientes: [
        { id: 1, nome: 'Ana Beatriz Santos', tel: '(27) 9 9876-5432', email: 'ana@email.com',   aniv: '1992-05-14', obs: 'Sem amônia',       ultimo: TODAY },
        { id: 2, nome: 'Carla Mendes',        tel: '(27) 9 9123-4567', email: 'carla@email.com', aniv: '1988-11-02', obs: '',                  ultimo: TODAY },
        { id: 3, nome: 'Fernanda Lima',        tel: '(27) 9 8765-4321', email: 'fer@email.com',   aniv: '1995-07-30', obs: 'Alergia a formol', ultimo: ''    },
        { id: 4, nome: 'Juliana Costa',        tel: '(27) 9 9999-0000', email: 'ju@email.com',    aniv: '1990-02-18', obs: '',                  ultimo: ''    },
        { id: 5, nome: 'Patricia Rocha',       tel: '(27) 9 8888-1111', email: 'pat@email.com',   aniv: '1985-09-25', obs: '',                  ultimo: ''    },
      ],

      servicos: [
        { id: 1, nome: 'Corte feminino',        cat: 'Cabelo',      preco: 80,  duracao: 60  },
        { id: 2, nome: 'Coloração',              cat: 'Cabelo',      preco: 180, duracao: 120 },
        { id: 3, nome: 'Manicure',               cat: 'Unhas',       preco: 35,  duracao: 50  },
        { id: 4, nome: 'Pedicure',               cat: 'Unhas',       preco: 45,  duracao: 60  },
        { id: 5, nome: 'Escova modeladora',      cat: 'Cabelo',      preco: 70,  duracao: 60  },
        { id: 6, nome: 'Design de sobrancelha',  cat: 'Sobrancelha', preco: 30,  duracao: 30  },
        { id: 7, nome: 'Limpeza de pele',        cat: 'Estética',    preco: 120, duracao: 90  },
      ],

      agendamentos: [
        { id: 1, clienteId: 1, funcId: 2, data: TODAY,                    hora: '09:00', servico: 'Corte feminino',       preco: 80,  status: 'confirmado', obs: ''             },
        { id: 2, clienteId: 2, funcId: 3, data: TODAY,                    hora: '10:00', servico: 'Manicure',              preco: 35,  status: 'pendente',   obs: ''             },
        { id: 3, clienteId: 3, funcId: 2, data: TODAY,                    hora: '14:00', servico: 'Coloração',             preco: 180, status: 'confirmado', obs: 'Luvas extras' },
        { id: 4, clienteId: 4, funcId: 3, data: TODAY,                    hora: '15:30', servico: 'Pedicure',              preco: 45,  status: 'concluido',  obs: ''             },
        { id: 5, clienteId: 5, funcId: 2, data: Utils.addDays(TODAY, 1), hora: '09:30', servico: 'Escova modeladora',     preco: 70,  status: 'confirmado', obs: ''             },
        { id: 6, clienteId: 1, funcId: 3, data: Utils.addDays(TODAY, 1), hora: '11:00', servico: 'Design de sobrancelha', preco: 30,  status: 'pendente',   obs: ''             },
      ],
    };
  };

  /* ── Internal state ───────────────────────────── */

  let _db;

  /**
   * Write current state to localStorage.
   * Called automatically after every mutation.
   */
  const _commit = () =>
    localStorage.setItem(STORAGE_KEY, JSON.stringify(_db));

  /**
   * Load from localStorage, falling back to seed data.
   * Gracefully handles JSON parse errors from corrupt storage.
   */
  const _load = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      _db = raw ? JSON.parse(raw) : _buildSeed();
    } catch {
      console.warn('[Repo] localStorage parse failed — loading seed data.');
      _db = _buildSeed();
    }
  };

  /* ── Collection factory ───────────────────────── */

  /**
   * Creates a CRUD interface for a named collection.
   *
   * @param {string} name  Key in _db (e.g. 'clientes')
   * @returns {{ all, find, add, update, remove }}
   */
  const _collection = name => ({
    /**
     * Return a reference to the full collection array.
     * @returns {Array}
     */
    all: () => _db[name],

    /**
     * Find a single record by numeric id.
     * @param   {number} id
     * @returns {object|undefined}
     */
    find: id => _db[name].find(r => r.id === id),

    /**
     * Append a new record and persist.
     * @param {object} record  Must include a unique numeric `id`.
     */
    add: record => { _db[name].push(record); _commit(); },

    /**
     * Merge a patch object into the record with the given id.
     * @param {number} id
     * @param {object} patch  Partial record — only provided keys are updated.
     */
    update: (id, patch) => {
      const record = _db[name].find(r => r.id === id);
      if (!record) {
        console.warn(`[Repo] ${name}.update: record ${id} not found`);
        return;
      }
      Object.assign(record, patch);
      _commit();
    },

    /**
     * Delete the record with the given id and persist.
     * @param {number} id
     */
    remove: id => { _db[name] = _db[name].filter(r => r.id !== id); _commit(); },
  });

  /* ── Initialise ───────────────────────────────── */
  _load();

  /* ── Public API ───────────────────────────────── */
  return Object.freeze({
    /**
     * Generate the next unique integer id.
     * Auto-increments the internal counter and persists.
     * @returns {number}
     */
    nextId: () => {
      const id = _db.nextId++;
      _commit();
      return id;
    },

    users:        _collection('users'),
    clientes:     _collection('clientes'),
    servicos:     _collection('servicos'),
    agendamentos: _collection('agendamentos'),
  });
})();

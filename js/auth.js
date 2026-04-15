/**
 * auth.js
 * ─────────────────────────────────────────────────────────────────
 * Authentication module.
 *
 * Scope:
 *  • Validates credentials against the users collection.
 *  • Holds the current user in memory for the JS session lifetime.
 *  • Does NOT touch localStorage or cookies — session ends on
 *    page reload, which is appropriate for a local-first app.
 *
 * Dependencies: Repo (repository.js)
 * ─────────────────────────────────────────────────────────────────
 */

const Auth = (() => {
  'use strict';

  /** @type {object|null} Currently authenticated user record */
  let _currentUser = null;

  /* ── Public API ───────────────────────────────── */
  return Object.freeze({
    /**
     * Attempt to authenticate a user.
     * Searches the users collection for a matching username+password.
     *
     * @param   {string}  username
     * @param   {string}  password
     * @returns {boolean} true if credentials are valid
     */
    login(username, password) {
      const match = Repo.users.all().find(
        u => u.user === username && u.senha === password,
      );
      _currentUser = match ?? null;
      return Boolean(match);
    },

    /**
     * Clear the current session.
     * Called on logout button click.
     */
    logout() {
      _currentUser = null;
    },

    /**
     * Return the currently authenticated user record.
     * @returns {object|null}
     */
    user() {
      return _currentUser;
    },

    /**
     * Check whether the current user has admin privileges.
     * Fails safely (returns false) when not logged in.
     * @returns {boolean}
     */
    isAdmin() {
      return _currentUser?.perfil === 'admin';
    },
  });
})();

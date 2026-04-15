/**
 * utils.js
 * ─────────────────────────────────────────────────────────────────
 * Pure utility functions — no side effects, no DOM access.
 *
 * Rules:
 *  • Every function here must be a pure transformation.
 *  • No imports from other app modules.
 *  • All functions are exported on the global `Utils` namespace
 *    so they can be used across modules without a bundler.
 * ─────────────────────────────────────────────────────────────────
 */

const Utils = (() => {
  'use strict';

  /* ── Date helpers ─────────────────────────────── */

  /**
   * Convert a Date object to an ISO 8601 date string.
   * @param   {Date}   date
   * @returns {string} 'YYYY-MM-DD'
   */
  const toDateStr = date =>
    [date.getFullYear(), date.getMonth() + 1, date.getDate()]
      .map(n => String(n).padStart(2, '0'))
      .join('-');

  /**
   * Add (or subtract) `n` days to a date string.
   * Uses T12:00:00 to avoid DST edge cases.
   * @param   {string} dateStr 'YYYY-MM-DD'
   * @param   {number} n       Days to add (negative to subtract)
   * @returns {string}
   */
  const addDays = (dateStr, n) => {
    const d = new Date(`${dateStr}T12:00:00`);
    d.setDate(d.getDate() + n);
    return toDateStr(d);
  };

  /**
   * Format a 'YYYY-MM-DD' string to Brazilian locale.
   * Returns '—' for empty/undefined values.
   * @param   {string|undefined} str
   * @returns {string}
   */
  const formatDate = str =>
    str ? new Date(`${str}T12:00:00`).toLocaleDateString('pt-BR') : '—';

  /**
   * Format a number as Brazilian currency (no cents).
   * @param   {number} n
   * @returns {string} 'R$0'
   */
  const formatBRL = n => `R$${(n || 0).toFixed(0)}`;

  /**
   * Get today's date string.
   * @returns {string} 'YYYY-MM-DD'
   */
  const today = () => toDateStr(new Date());

  /* ── Array helpers ────────────────────────────── */

  /**
   * Sort an array by a numeric key getter, descending.
   * Does NOT mutate the original array.
   * @param   {Array}    arr
   * @param   {Function} keyFn   Item → number
   * @returns {Array}
   */
  const sortByDesc = (arr, keyFn) =>
    [...arr].sort((a, b) => keyFn(b) - keyFn(a));

  /**
   * Sum a numeric field across an array of objects.
   * @param   {Array}    arr
   * @param   {Function} keyFn   Item → number
   * @returns {number}
   */
  const sumBy = (arr, keyFn) =>
    arr.reduce((acc, item) => acc + (keyFn(item) || 0), 0);

  /**
   * Group array items by a string key, returning totals.
   * @param   {Array}    arr
   * @param   {Function} keyFn    Item → string  (the group key)
   * @param   {Function} valueFn  Item → number  (what to sum)
   * @returns {Record<string, number>}
   *
   * @example
   * groupSum(orders, o => o.category, o => o.amount)
   * // → { 'Cabelo': 340, 'Unhas': 80 }
   */
  const groupSum = (arr, keyFn, valueFn) =>
    arr.reduce((acc, item) => {
      const key = keyFn(item);
      acc[key] = (acc[key] || 0) + (valueFn(item) || 0);
      return acc;
    }, {});

  /* ── DOM helpers ──────────────────────────────── */

  /**
   * Shorthand for document.getElementById.
   * Throws a clear error if the element is not found,
   * which catches typos at initialisation time.
   * @param   {string} id
   * @returns {HTMLElement}
   */
  const el = id => {
    const node = document.getElementById(id);
    if (!node) throw new Error(`[Utils.el] Element #${id} not found`);
    return node;
  };

  /** Shorthand for document.querySelectorAll. */
  const els = sel => document.querySelectorAll(sel);

  /**
   * Show an element by setting aria-hidden="false".
   * CSS in base.css hides elements with aria-hidden="true".
   * @param {HTMLElement} element
   */
  const show = element => element.setAttribute('aria-hidden', 'false');

  /**
   * Hide an element by setting aria-hidden="true".
   * @param {HTMLElement} element
   */
  const hide = element => element.setAttribute('aria-hidden', 'true');

  /**
   * Create and show a temporary toast notification.
   * Auto-removes after 2.8 seconds with a fade-out.
   * @param {string} message
   */
  const toast = message => {
    const node = document.createElement('div');
    node.className   = 'toast';
    node.textContent = message;
    document.body.appendChild(node);

    setTimeout(() => {
      node.style.transition = 'opacity 0.3s';
      node.style.opacity    = '0';
      setTimeout(() => node.remove(), 300);
    }, 2800);
  };

  /**
   * Generate the HTML for a standard empty state.
   * @param   {string} message
   * @returns {string} HTML string
   */
  const emptyState = message => `
    <div class="empty-state" role="status">
      <div class="empty-state__icon" aria-hidden="true">🌸</div>
      <p class="empty-state__text">${message}</p>
    </div>`;

  /* ── Public API ───────────────────────────────── */
  return Object.freeze({
    toDateStr,
    addDays,
    formatDate,
    formatBRL,
    today,
    sortByDesc,
    sumBy,
    groupSum,
    el,
    els,
    show,
    hide,
    toast,
    emptyState,
  });
})();

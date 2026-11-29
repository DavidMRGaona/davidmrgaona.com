/**
 * Barra lateral (plan 5.3.3): despliega y pliega categorías, "contraer todo" y
 * persistencia en `sessionStorage` (decisión D3). La restauración previa al
 * pintado la hace el script en línea de `Layout.astro`.
 */
import { sessionArea, writeStored } from './storage.ts'
import {
  CATEGORIES_KEY,
  serializeOpenCategories,
  type CategoryState,
} from './sidebar-state.ts'

interface CategoryRow {
  button: HTMLElement
  nav: HTMLElement
  name: string
}

function rowsOf(sidebar: HTMLElement): CategoryRow[] {
  const rows: CategoryRow[] = []
  for (const button of sidebar.querySelectorAll<HTMLElement>(
    '.categories > button.category'
  )) {
    const nav = button.nextElementSibling
    if (!(nav instanceof HTMLElement) || nav.tagName !== 'NAV') continue
    rows.push({
      button,
      nav,
      name: button.querySelector('span')?.textContent ?? '',
    })
  }
  return rows
}

function setOpen(row: CategoryRow, open: boolean): void {
  row.nav.classList.toggle('collapsed', !open)
  const caret = row.button.querySelector('svg')
  if (caret) caret.style.transform = open ? '' : 'rotate(-90deg)'
}

function isOpen(row: CategoryRow): boolean {
  return !row.nav.classList.contains('collapsed')
}

function persist(rows: readonly CategoryRow[]): void {
  const states: CategoryState[] = rows.map((row) => ({
    name: row.name,
    open: isOpen(row),
  }))
  writeStored(sessionArea, CATEGORIES_KEY, serializeOpenCategories(states))
}

function init(): void {
  const sidebar = document.querySelector<HTMLElement>('aside.sidebar')
  if (!sidebar) return

  sidebar.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null
    if (!target) return
    const rows = rowsOf(sidebar)

    if (target.closest('button.collapse-categories')) {
      for (const row of rows) setOpen(row, false)
      persist(rows)
      return
    }

    const button = target.closest('button.category')
    const row = rows.find((candidate) => candidate.button === button)
    if (row) {
      setOpen(row, !isOpen(row))
      persist(rows)
    }
  })
}

init()

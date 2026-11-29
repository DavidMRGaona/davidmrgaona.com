import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'
import { resolveOpenCategories } from '../sidebar-state.ts'

/** Ejecuta un script en línea real con un documento simulado mínimo. */
function load(name: string): string {
  return fs.readFileSync(new URL(`./${name}.js`, import.meta.url), 'utf8')
}

class FakeClasses {
  readonly set: Set<string>
  constructor(initial: string) {
    this.set = new Set(initial.split(' ').filter(Boolean))
  }
  add(...names: string[]) {
    for (const n of names) this.set.add(n)
  }
  remove(...names: string[]) {
    for (const n of names) this.set.delete(n)
  }
  replace(from: string, to: string) {
    this.set.delete(from)
    this.set.add(to)
  }
  contains(name: string) {
    return this.set.has(name)
  }
  toggle(name: string, force: boolean) {
    if (force) this.set.add(name)
    else this.set.delete(name)
  }
}

interface Store {
  getItem(key: string): string | null
}

const store = (data: Record<string, string>): Store => ({
  getItem: (key) => (key in data ? (data[key] as string) : null),
})
const blocked: Store = {
  getItem: () => {
    throw new Error('SecurityError')
  },
}

function run(source: string, globals: Record<string, unknown>): void {
  vm.runInNewContext(source, globals)
}

// --- head-theme.js -------------------------------------------------------

function runHead(local: Store) {
  const properties = new Map<string, string>()
  const head: unknown[] = []
  run(load('head-theme'), {
    localStorage: local,
    document: {
      documentElement: {
        style: { setProperty: (k: string, v: string) => properties.set(k, v) },
      },
      head: { appendChild: (el: unknown) => head.push(el) },
      createElement: () => ({ id: '', textContent: '' }),
    },
  })
  return { properties, head: head as { id: string; textContent: string }[] }
}

test('head: fija --primary y el fondo previo del tema guardado', () => {
  const dark = runHead(store({ theme: 'dark', primary: '#ffb038' }))
  assert.equal(dark.properties.get('--primary'), '#ffb038')
  assert.equal(dark.head[0]?.id, 'pre-bg')
  assert.equal(dark.head[0]?.textContent, 'body{background-color:#272727}')
  const light = runHead(store({ theme: 'light' }))
  assert.equal(light.head[0]?.textContent, 'body{background-color:white}')
  assert.equal(light.properties.size, 0)
})

test('head: sin valores, valores corruptos o almacenamiento bloqueado no hace nada', () => {
  for (const local of [
    store({}),
    store({ theme: 'blue', primary: 'red;x' }),
    blocked,
  ]) {
    const result = runHead(local)
    assert.equal(result.properties.size, 0)
    assert.equal(result.head.length, 0)
  }
})

// --- shell-state.js ------------------------------------------------------

function runShell(local: Store, session: Store, initial = 'theme dark') {
  const classes = new FakeClasses(initial)
  const body = { style: { backgroundColor: '' } }
  let preRemoved = false
  run(load('shell-state'), {
    localStorage: local,
    sessionStorage: session,
    document: {
      currentScript: { parentElement: { classList: classes } },
      body,
      getElementById: () => ({ remove: () => (preRemoved = true) }),
    },
  })
  return { classes: classes.set, body, preRemoved }
}

test('shell: aplica el tema guardado sin tocar collapsed ni no-sidebar', () => {
  const result = runShell(
    store({ theme: 'light' }),
    store({}),
    'theme dark no-sidebar collapsed'
  )
  assert.deepEqual([...result.classes].sort(), [
    'collapsed',
    'light',
    'no-sidebar',
    'theme',
  ])
  assert.equal(result.body.style.backgroundColor, 'white')
  assert.equal(result.preRemoved, true)
})

test('shell: restaura el estado de la barra sin tocar tema ni no-sidebar', () => {
  const collapsed = runShell(
    store({}),
    store({ sidebar: 'collapsed' }),
    'theme light no-sidebar'
  )
  assert.deepEqual([...collapsed.classes].sort(), [
    'collapsed',
    'light',
    'no-sidebar',
    'theme',
  ])
  assert.equal(collapsed.body.style.backgroundColor, '')
  const expanded = runShell(
    store({}),
    store({ sidebar: 'expanded' }),
    'theme dark collapsed'
  )
  assert.equal(expanded.classes.has('collapsed'), false)
  assert.equal(expanded.classes.has('dark'), true)
})

test('shell: sin estado, valores no reconocidos o almacenamiento bloqueado no cambia nada', () => {
  for (const [local, session] of [
    [store({}), store({})],
    [store({ theme: 'x' }), store({ sidebar: 'x' })],
    [blocked, blocked],
  ] as const) {
    const result = runShell(local, session)
    assert.deepEqual([...result.classes].sort(), ['dark', 'theme'])
    assert.equal(result.body.style.backgroundColor, '')
    assert.equal(result.preRemoved, false)
  }
})

test('shell: el tema se aplica aunque sessionStorage esté bloqueado', () => {
  const result = runShell(store({ theme: 'light' }), blocked)
  assert.equal(result.classes.has('light'), true)
})

// --- switcher-state.js ---------------------------------------------------

function runSwitcher(local: Store) {
  const label = { textContent: 'Dark' }
  const image = { dataset: { sunSrc: '/sun.png' }, src: '/moon.png' }
  const button = {
    querySelector: (selector: string) =>
      selector === 'span' ? label : selector === 'img' ? image : null,
  }
  run(load('switcher-state'), {
    localStorage: local,
    document: {
      querySelector: (selector: string) =>
        selector === 'button.theme-switcher' ? button : null,
    },
  })
  return { label: label.textContent, src: image.src }
}

test('switcher: con tema light guardado deja "Light" y el sol', () => {
  assert.deepEqual(runSwitcher(store({ theme: 'light' })), {
    label: 'Light',
    src: '/sun.png',
  })
})

test('switcher: sin tema, con dark, valores corruptos o almacenamiento bloqueado no cambia nada', () => {
  for (const local of [
    store({}),
    store({ theme: 'dark' }),
    store({ theme: 'blue' }),
    blocked,
  ]) {
    assert.deepEqual(runSwitcher(local), { label: 'Dark', src: '/moon.png' })
  }
})

test('switcher: sin el botón en el documento no falla', () => {
  assert.doesNotThrow(() =>
    run(load('switcher-state'), {
      localStorage: store({ theme: 'light' }),
      document: { querySelector: () => null },
    })
  )
})

// --- footer-state.js -----------------------------------------------------

function runFooter(local: Store) {
  const image = {
    dataset: { darkSrc: '/white.png', lightSrc: '/dark.png' },
    src: '/white.png',
  }
  let selector = ''
  run(load('footer-state'), {
    localStorage: local,
    document: {
      querySelectorAll: (value: string) => {
        selector = value
        return [image]
      },
    },
  })
  return { src: image.src, selector }
}

test('footer: con tema light guardado deja la variante de fondo claro', () => {
  const result = runFooter(store({ theme: 'light' }))
  assert.equal(result.src, '/dark.png')
  assert.equal(
    result.selector,
    'footer.footer img[data-dark-src][data-light-src]'
  )
})

test('footer: sin tema, con dark, corrupto o bloqueado no cambia nada', () => {
  for (const local of [
    store({}),
    store({ theme: 'dark' }),
    store({ theme: 'blue' }),
    blocked,
  ]) {
    assert.equal(runFooter(local).src, '/white.png')
  }
})

// --- categories-state.js -------------------------------------------------

interface FakeCategory {
  name: string
  current: boolean
  collapsed: boolean
  caret: string
}

function runCategories(session: Store, categories: FakeCategory[]): void {
  const classes = categories.map(
    (c) => new FakeClasses(c.collapsed ? 'collapsed' : '')
  )
  const buttons = categories.map((category, index) => {
    const nav = {
      classList: {
        toggle: (name: string, force: boolean) => {
          classes[index]?.toggle(name, force)
          category.collapsed = classes[index]?.contains('collapsed') ?? false
        },
      },
      querySelector: (selector: string) =>
        selector === 'a.active' && category.current ? {} : null,
    }
    return {
      nextElementSibling: nav,
      querySelector: (selector: string) =>
        selector === 'span'
          ? { textContent: category.name }
          : {
              style: {
                set transform(value: string) {
                  category.caret = value
                },
                get transform() {
                  return category.caret
                },
              },
            },
    }
  })
  run(load('categories-state'), {
    sessionStorage: session,
    document: {
      querySelector: () => ({ querySelectorAll: () => buttons }),
    },
  })
}

const sample = (): FakeCategory[] => [
  { name: 'A', current: false, collapsed: true, caret: 'rotate(-90deg)' },
  { name: 'B', current: true, collapsed: false, caret: '' },
  { name: 'C', current: false, collapsed: true, caret: 'rotate(-90deg)' },
]

test('categories: restaura la lista y aplica encima la del post actual', () => {
  const categories = sample()
  runCategories(store({ categories: '["C"]' }), categories)
  assert.deepEqual(
    categories.map((c) => [c.name, c.collapsed, c.caret]),
    [
      ['A', true, 'rotate(-90deg)'],
      ['B', false, ''],
      ['C', false, ''],
    ]
  )
})

test('categories: lista vacía cierra todo salvo la del post actual', () => {
  const categories = sample()
  categories[0]!.collapsed = false
  categories[0]!.caret = ''
  runCategories(store({ categories: '[]' }), categories)
  assert.deepEqual(
    categories.map((c) => c.collapsed),
    [true, false, true]
  )
})

test('categories: sin clave, corrupta o bloqueada deja el build intacto', () => {
  for (const session of [
    store({}),
    store({ categories: '{' }),
    store({ categories: '{"a":1}' }),
    store({ categories: '["A",1]' }),
    blocked,
  ]) {
    const categories = sample()
    runCategories(session, categories)
    assert.deepEqual(
      categories.map((c) => c.collapsed),
      [true, false, true]
    )
    assert.deepEqual(
      categories.map((c) => c.caret),
      ['rotate(-90deg)', '', 'rotate(-90deg)']
    )
  }
})

test('categories: coincide con resolveOpenCategories (lógica de referencia)', () => {
  const saveds = [[], ['A'], ['B'], ['A', 'C'], ['Z'], ['A', 'B', 'C']]
  for (const saved of saveds) {
    const categories = sample()
    runCategories(store({ categories: JSON.stringify(saved) }), categories)
    const expected = resolveOpenCategories(categories, saved)?.map(
      (c) => !c.open
    )
    assert.deepEqual(
      categories.map((c) => c.collapsed),
      expected,
      JSON.stringify(saved)
    )
  }
})

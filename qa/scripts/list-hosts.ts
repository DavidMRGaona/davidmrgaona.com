/** Diagnóstico: hosts externos solicitados por cada página (tras las reglas de red del arnés). */
import { chromium } from '@playwright/test'
import { BASE_URL } from '../lib/env.ts'
import { PAGES } from '../lib/matrix.ts'
import { contextOptions, installNetworkRules, waitForHydration } from '../lib/setup.ts'

const browser = await chromium.launch()
const hosts = new Map<string, Set<string>>()
for (const def of PAGES) {
  const ctx = await browser.newContext(contextOptions(1440, 900))
  await installNetworkRules(ctx)
  const page = await ctx.newPage()
  page.on('request', (r) => {
    const u = new URL(r.url())
    if (u.origin !== new URL(BASE_URL).origin && u.protocol.startsWith('http')) {
      if (!hosts.has(u.host)) hosts.set(u.host, new Set())
      hosts.get(u.host)!.add(def.id)
    }
  })
  await page.goto(BASE_URL + def.url)
  await waitForHydration(page, def)
  await ctx.close()
}
await browser.close()
for (const [h, p] of hosts) console.log(h, [...p].join(','))

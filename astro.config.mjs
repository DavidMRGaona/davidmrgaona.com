import { URL } from 'node:url'
import { defineConfig } from 'astro/config'
import sitemap from '@astrojs/sitemap'
import { unified } from '@astrojs/markdown-remark'
import rehypeExternalLinks from 'rehype-external-links'
import { loadLastmod } from './src/lib/lastmod.ts'

// Fechas del frontmatter (no la del build): el sitemap es reproducible.
const lastmod = loadLastmod('./content')

export default defineConfig({
  site: 'https://davidmrgaona.com',
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'always' },
  compressHTML: 'jsx',
  devToolbar: { enabled: false },
  prefetch: false,
  markdown: {
    processor: unified({
      gfm: true,
      smartypants: false,
      rehypePlugins: [
        [
          rehypeExternalLinks,
          { rel: ['nofollow'], properties: { target: '_blank' } },
        ],
      ],
    }),
    syntaxHighlight: false,
  },
  integrations: [
    sitemap({
      serialize(item) {
        const date = lastmod.get(new URL(item.url).pathname)
        if (date !== undefined) item.lastmod = date.toISOString().slice(0, 10)
        return item
      },
    }),
  ],
})

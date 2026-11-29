import { defineConfig } from 'astro/config'
import sitemap from '@astrojs/sitemap'
import { unified } from '@astrojs/markdown-remark'
import rehypeExternalLinks from 'rehype-external-links'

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
  integrations: [sitemap()],
})

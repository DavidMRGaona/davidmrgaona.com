import type { APIRoute } from 'astro'
import { getPosts } from '../lib/posts.ts'
import { buildSearchIndex } from '../lib/search-index.ts'

export const GET: APIRoute = async () =>
  new Response(JSON.stringify(buildSearchIndex(await getPosts())), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })

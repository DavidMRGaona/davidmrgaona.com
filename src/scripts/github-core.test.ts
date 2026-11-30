import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  findRepo,
  followersLabel,
  formatCount,
  parseRepos,
} from './github-core.ts'

test('followersLabel formatea con separador de miles local', () => {
  assert.equal(
    followersLabel({ followers: 1234 }),
    `${(1234).toLocaleString()} Seguidores en Github`
  )
  assert.equal(followersLabel({ followers: 0 }), '0 Seguidores en Github')
  assert.equal(followersLabel({ followers: '57' }), '57 Seguidores en Github')
})

test('followersLabel devuelve null si el valor no es numérico', () => {
  assert.equal(followersLabel({}), null)
  assert.equal(followersLabel({ followers: 'x' }), null)
  assert.equal(followersLabel({ followers: undefined }), null)
  assert.equal(followersLabel(null), null)
  assert.equal(followersLabel([]), null)
  assert.equal(followersLabel('texto'), null)
})

test('parseRepos tolera respuestas que no son una lista', () => {
  assert.deepEqual(parseRepos({ message: 'rate limit exceeded' }), [])
  assert.deepEqual(parseRepos(null), [])
  assert.deepEqual(
    parseRepos([
      { name: 'a', stargazers_count: 42 },
      { stargazers_count: 1 },
      7,
      null,
    ]),
    [{ name: 'a', stars: 42 }]
  )
})

test('findRepo busca por nombre exacto', () => {
  const repos = parseRepos([
    { name: 'davidmrgaona.com', stargazers_count: 42 },
    { name: 'GuildForge', stargazers_count: 7 },
  ])
  assert.equal(findRepo(repos, 'GuildForge')?.stars, 7)
  assert.equal(findRepo(repos, 'guildforge'), undefined)
  assert.equal(findRepo(repos, 'otro'), undefined)
})

test('formatCount', () => {
  assert.equal(formatCount(7), '7')
  assert.equal(formatCount(1234), (1234).toLocaleString())
})

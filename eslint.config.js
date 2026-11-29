import { defineConfig, globalIgnores } from 'eslint/config'
import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import astro from 'eslint-plugin-astro'

export default defineConfig(
  globalIgnores([
    'node_modules/',
    '.astro/',
    'dist/',
    'public/',
    'content/',
    'legacy-gatsby/',
    'qa/',
    'docs/',
    'design-artifacts/',
    '_bmad/',
    '_bmad-output/',
    '.*/',
  ]),
  js.configs.recommended,
  tseslint.configs.recommended,
  astro.configs.recommended
)

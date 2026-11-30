# davidmrgaona.com

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)

David's personal website: a static blog built with [Astro](https://astro.build) and TypeScript.

## Content

The posts and notes live in a separate repository, included here as the `content` git submodule. The commit that `content` points to in this repository is the source of truth for what gets built.

```sh
git clone --recurse-submodules https://github.com/davidmrgaona/davidmrgaona.com.git
# or, in an existing clone:
git submodule update --init
```

To publish new content, commit it in the `content` repository, advance the submodule pointer here (`git add content`), commit and push this repository.

## Development

Requires Node.js 26.13.1 (see `.nvmrc`).

```sh
npm install
npm run dev          # development server
npm run build        # static site into dist/
npm run preview      # serves dist/ on http://localhost:4321
npm run check        # type checking (astro check)
npm run lint         # ESLint
npm run test:unit    # unit tests
```

## Deployment

The `Dockerfile` builds the Astro site and serves `dist/` with an unprivileged nginx listening on port 8080. The nginx configuration lives in `deploy/nginx/`. The redirects are generated from `public/_redirects` by `scripts/redirects-to-nginx.ts`, so that file is the source of the redirect rules.

The `content` submodule must be present in the build context, otherwise the build has no posts to render.

```sh
docker build -t davidmrgaona-site .
docker run --rm -p 8080:8080 davidmrgaona-site
```

To check the HTTP behavior (status codes, redirects, content types, caching and compression) of a running instance:

```sh
cd qa
npx tsx scripts/check-http-parity.ts http://localhost:8080
```

**Note**: The source for this site was not created to be a template or theme, but for my own use. Feel free to take whatever inspiration from it that you want, but this code was not written with the intention of being cloned and deployed. As such, I do not provide support or guidance for doing that.

## License

This project is open source and available under the [MIT License](LICENSE).

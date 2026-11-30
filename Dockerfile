# syntax=docker/dockerfile:1

# --- Etapa de build: Astro --------------------------------------------------
# La versión de Node es la de .nvmrc (26.13.1). Si cambia .nvmrc, cámbiala aquí.
FROM node:26.13.1-alpine3.24 AS build
WORKDIR /app

COPY package.json package-lock.json .npmrc ./
RUN npm ci

COPY . .

# El contenido Markdown vive en el submódulo `content/`, que debe estar
# presente en el contexto de build. Sin él Astro generaría un sitio vacío o
# fallaría con un error poco claro: se corta aquí con un mensaje explícito.
RUN if [ ! -d content/posts ] || [ -z "$(ls -A content/posts 2>/dev/null)" ]; then \
      echo "ERROR: content/ esta vacio o incompleto (falta content/posts)." >&2; \
      echo "Inicializa el submodulo antes de construir: git submodule update --init" >&2; \
      echo "y activa la clonacion de submodulos en la plataforma de despliegue." >&2; \
      exit 1; \
    fi

RUN npm run build

# Las redirecciones no se escriben a mano: se generan desde public/_redirects
# (falla si alguna regla usa una sintaxis que nginx no replica).
RUN node scripts/redirects-to-nginx.ts public/_redirects /tmp/redirects.conf

# Archivos de configuración de la plataforma anterior: no deben servirse.
RUN rm -f dist/_redirects dist/_headers

# --- Etapa final: nginx sin privilegios ------------------------------------
# nginx-unprivileged (mantenida por el equipo de nginx) corre como UID 101 y
# escucha en el 8080: no necesita root ni capacidades para el puerto 80.
FROM nginxinc/nginx-unprivileged:1.30.6-alpine3.24

COPY deploy/nginx/site.conf /etc/nginx/conf.d/default.conf
COPY deploy/nginx/cache-revalidate.conf /etc/nginx/snippets/cache-revalidate.conf
COPY --from=build /tmp/redirects.conf /etc/nginx/redirects.conf
COPY --from=build /app/dist /usr/share/nginx/html

RUN nginx -t

EXPOSE 8080

# La portada existe siempre; se comprueba por loopback y sin salir del contenedor.
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1

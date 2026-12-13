FROM python:3.12-slim AS build
WORKDIR /build
COPY ops/build.py ops/worker.js ops/
COPY web web
RUN python ops/build.py
FROM nginx:stable-alpine
COPY --from=build /build/web /srv/web
COPY ops/local.conf /etc/nginx/conf.d/default.conf
COPY ops/routes.conf /etc/nginx/routes.conf
COPY ops/api.conf /etc/nginx/api.conf
COPY ops/limits.conf /etc/nginx/conf.d/00-limits.conf

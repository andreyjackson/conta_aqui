# Imagem completa: o better-sqlite3 é compilado aqui e precisa de Python e g++.
FROM node:26 AS build
WORKDIR /app
ENV NUXT_TELEMETRY_DISABLED=1
# O postinstall roda `nuxt prepare`, que lê o nuxt.config.ts.
COPY package.json package-lock.json nuxt.config.ts ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:26-slim
WORKDIR /app
ENV NODE_ENV=production NITRO_HOST=0.0.0.0 NITRO_PORT=3000
COPY --from=build /app/.output ./.output
# As migrações são lidas do disco ao abrir o banco, a partir da pasta atual.
COPY server/db/migracoes ./server/db/migracoes
RUN mkdir data && chown node:node data
USER node
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]

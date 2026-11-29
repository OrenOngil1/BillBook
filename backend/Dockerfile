# Build context is the repo root (see docker-compose.yml) so the image can see shared/.
FROM node:26-alpine AS builder
WORKDIR /app
COPY package*.json ./
COPY backend/package.json ./backend/
COPY frontend/package.json ./frontend/
COPY shared/package.json ./shared/
RUN npm ci -w backend
COPY shared ./shared
WORKDIR /app/backend
COPY backend/prisma ./prisma
COPY backend/src ./src
COPY backend/tsconfig*.json ./
RUN npx prisma generate
RUN npm run build

FROM node:26-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
COPY backend/package.json ./backend/
COPY frontend/package.json ./frontend/
COPY shared/package.json ./shared/
RUN npm ci -w backend --omit=dev && npm cache clean --force
# shared ships as .ts source; Node strips the types at runtime.
COPY --chown=node:node shared ./shared
WORKDIR /app/backend
COPY --from=builder --chown=node:node /app/backend/dist ./dist
COPY --from=builder --chown=node:node /app/backend/prisma ./prisma
COPY --chown=node:node backend/prisma7.config.ts ./prisma7.config.ts
COPY --chown=node:node backend/scripts/start.sh ./scripts/start.sh
RUN chmod +x ./scripts/start.sh
USER node
EXPOSE 3000
CMD [ "./scripts/start.sh" ]

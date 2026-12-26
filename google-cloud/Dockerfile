FROM node:22-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY server.js tables.sql ./
COPY assets ./assets
ENV NODE_ENV=production
USER node
CMD ["node","server.js"]

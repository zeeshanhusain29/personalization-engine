FROM node:22-slim

WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm install --omit=dev --no-audit --no-fund

COPY shared /app/shared
COPY backend /app/backend

ENV PORT=4000
EXPOSE 4000

CMD ["node", "server.js"]

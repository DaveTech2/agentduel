# Results bot container (Railway / Render / any VPS with Docker)
FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
# all config comes from environment variables (see .env.example); never bake keys into the image
CMD ["node", "src/index.js"]

FROM node:22-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY *.js schema.sql ./
USER node
EXPOSE 8000
CMD ["sh", "-c", "node setup.js && exec node server.js"]

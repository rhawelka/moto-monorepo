FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
COPY . .
RUN npm ci
RUN npx nx build identity-service --configuration=production

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/dist/apps/identity-service ./dist
WORKDIR /app/dist
EXPOSE 3100
CMD ["node", "main.js"]

# syntax=docker/dockerfile:1

# ---- build: install exact dependencies and produce the static site in /app/dist ----
FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Optional, baked in at build time (see .env.example). Empty = "not set"; the app still works.
ARG VITE_DEFAULT_UPI_ID=
ENV VITE_DEFAULT_UPI_ID=${VITE_DEFAULT_UPI_ID}
RUN npm run build

# ---- serve: plain nginx, no Node at runtime ----
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80

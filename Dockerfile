# Production image: the built app served by nginx, which forwards /api to the backend.
#   docker build -t job-hunt-web .
#   docker run -d -p 80:80 -e API_PROXY_TARGET=https://your-backend.example.com job-hunt-web
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/job-hunt.conf
COPY --chmod=755 api-proxy-target.sh /docker-entrypoint.d/10-api-proxy-target.sh
COPY --from=build /app/dist /usr/share/nginx/html

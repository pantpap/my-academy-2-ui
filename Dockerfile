# Οδηγίες: deploy/README.md στο repo του API
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npx ng build --configuration production,docker

FROM nginx:stable-alpine
# Πού βρίσκεται το API, όπως το βλέπει αυτό το container. Χωρίς / στο τέλος.
ENV API_URL=http://api:3000
# Το nginx ξαναβρίσκει τη διεύθυνση του API όταν αλλάξει (π.χ. μετά από νέο deploy του).
ENV NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1
ENV NGINX_ENVSUBST_FILTER=^(API_URL|NGINX_LOCAL_RESOLVERS)$
COPY docker/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist/athlos-ui/browser /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=10s --timeout=5s --start-period=10s --retries=5 \
  CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1

FROM node:22-alpine
RUN apk add --no-cache openssl \
 && mkdir -p /opt/lab/tls \
 && openssl req -x509 -newkey rsa:2048 -nodes -keyout /opt/lab/tls/server.key -out /opt/lab/tls/server.crt -days 365 -subj "/CN=localhost" -addext "subjectAltName=DNS:localhost,IP:127.0.0.1" \
 && chown -R node:node /opt/lab \
 && chmod 600 /opt/lab/tls/server.key
WORKDIR /opt/lab
COPY --chown=node:node server.mjs ./server.mjs
USER node
EXPOSE 8080 8443
CMD ["node", "server.mjs"]

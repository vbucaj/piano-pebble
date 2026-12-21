FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3010
COPY --chown=node:node server/package*.json ./server/
RUN --mount=type=secret,id=npm_ca if [ -f /run/secrets/npm_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/npm_ca; fi; npm ci --prefix server --omit=dev --ignore-scripts --no-audit --no-fund
COPY --chown=node:node package.json ./
COPY --chown=node:node server ./server
COPY --chown=node:node src/notation.js src/lessons.js ./src/
COPY --chown=node:node src/tutor/context.js ./src/tutor/
USER node
EXPOSE 3010
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node","server/tutor-service.js"]

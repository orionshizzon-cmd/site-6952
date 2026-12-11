FROM node:24-bookworm-slim
WORKDIR /app
COPY api-server.js package.json ./
COPY assets/data.js assets/finance.js assets/recurrence.js ./assets/
ENV NODE_ENV=production
ENV ORION_BIND=0.0.0.0
ENV ORION_DB_PATH=/data/orion.sqlite
RUN mkdir -p /data
VOLUME ["/data"]
EXPOSE 8787
CMD ["node", "api-server.js"]

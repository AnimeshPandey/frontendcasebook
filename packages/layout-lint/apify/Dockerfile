FROM apify/actor-node-playwright-chrome:24-1.65.2
COPY --chown=myuser:myuser package*.json ./
RUN npm --quiet set progress=false \
    && npm ci --omit=dev \
    && (npm list --omit=dev --all || true) \
    && rm -rf ~/.npm
COPY --chown=myuser:myuser . ./
CMD ["node", "main.js"]

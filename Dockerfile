FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates curl ripgrep python3 unzip zip jq procps bubblewrap && rm -rf /var/lib/apt/lists/*
# The three official tools, exactly as each company publishes them. Raise a version here to update one.
RUN npm install -g @anthropic-ai/claude-code@2.1.356 @openai/codex@0.180.0 @xai-official/grok@1.0.116 && claude --version && codex --version && grok --version && rm -rf /root/.grok /root/.codex /root/.claude*
# One locked-down account per bot, sharing only the project folders.
RUN groupadd -g 2000 room && useradd -u 2001 -g 2000 -M -d /data/home/claude -s /bin/bash claude && useradd -u 2002 -g 2000 -M -d /data/home/chatgpt -s /bin/bash chatgpt && useradd -u 2003 -g 2000 -M -d /data/home/grok -s /bin/bash grok
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server ./server
COPY public ./public
ENV NODE_ENV=production
EXPOSE 8080
CMD ["node", "--disable-warning=ExperimentalWarning", "server/index.js"]

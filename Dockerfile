# The two voice models, fetched once and checked, so talking works without any voice company.
FROM debian:bookworm-slim AS voice
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates bzip2 && rm -rf /var/lib/apt/lists/*
WORKDIR /v
RUN set -e; R=https://github.com/k2-fsa/sherpa-onnx/releases/download; \
 curl -fsSL --retry 4 -o hear.tar.bz2 $R/asr-models/sherpa-onnx-whisper-base.en.tar.bz2; curl -fsSL --retry 4 -o say.tar.bz2 $R/tts-models/sherpa-onnx-supertonic-tts-int8-2026-03-06.tar.bz2; \
 echo "475bc7052ce299c007f6d5d5407ba8601f819a2867f6eecee510ed17df581542  hear.tar.bz2" | sha256sum -c -; echo "8c74359f63edd5045d47747f65331f0f6dbcbc91d7e898dd756d631295fe3259  say.tar.bz2" | sha256sum -c -; \
 tar xjf hear.tar.bz2; tar xjf say.tar.bz2; mkdir -p /opt/voice/hear /opt/voice/say; \
 mv sherpa-onnx-whisper-base.en/base.en-encoder.int8.onnx sherpa-onnx-whisper-base.en/base.en-decoder.int8.onnx sherpa-onnx-whisper-base.en/base.en-tokens.txt /opt/voice/hear/; \
 mv sherpa-onnx-supertonic-tts-int8-2026-03-06/* /opt/voice/say/; chmod -R a+rX /opt/voice; rm -rf /v/*

FROM node:24-bookworm-slim AS app
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates curl ripgrep python3 python3-pip unzip zip jq procps bubblewrap \
 libreoffice-writer-nogui libreoffice-calc-nogui libreoffice-impress-nogui poppler-utils pandoc ffmpeg imagemagick chromium \
 fonts-liberation fonts-dejavu-core fonts-noto-color-emoji && rm -rf /var/lib/apt/lists/*
RUN pip3 install --no-cache-dir --break-system-packages python-docx openpyxl python-pptx pypdf pdfplumber reportlab pillow numpy matplotlib
# GitHub's own tool, for signing in from the app.
RUN set -e; A=$(dpkg --print-architecture); curl -fsSL --retry 4 -o /tmp/gh.deb https://github.com/cli/cli/releases/download/v2.89.0/gh_2.89.0_linux_$A.deb; dpkg -i /tmp/gh.deb; rm /tmp/gh.deb; gh --version
# The three official tools, exactly as each company publishes them. Raise a version here to update one.
RUN npm install -g @anthropic-ai/claude-code@2.1.356 @openai/codex@0.180.0 @xai-official/grok@1.0.116 && claude --version && codex --version && grok --version && rm -rf /root/.grok /root/.codex /root/.claude*
# One locked-down account per bot, sharing only the project folders.
RUN groupadd -g 2000 room && useradd -u 2001 -g 2000 -M -d /data/home/claude -s /bin/bash claude && useradd -u 2002 -g 2000 -M -d /data/home/chatgpt -s /bin/bash chatgpt && useradd -u 2003 -g 2000 -M -d /data/home/grok -s /bin/bash grok
COPY --from=voice /opt/voice /opt/voice
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server ./server
COPY public ./public
COPY tools/look.cjs ./tools/look.cjs
RUN printf '#!/bin/sh\nexec node /app/tools/look.cjs "$@"\n' > /usr/local/bin/look && chmod 755 /usr/local/bin/look && look --test && node -e "require('sherpa-onnx-node')"
ENV NODE_ENV=production

# Every test has to pass in this very image first. If one fails, the build stops here and the live version stays up.
FROM app AS check
COPY test ./test
COPY demo/build.py demo/demo.js ./demo/
COPY tools/check.mjs ./tools/check.mjs
RUN node tools/check.mjs && date > /tested

FROM app
COPY --from=check /tested /app/.tested
EXPOSE 8080
CMD ["node", "--disable-warning=ExperimentalWarning", "server/index.js"]

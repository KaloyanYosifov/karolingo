# syntax=docker/dockerfile:1
# Build context: the repository root.

# The built app is the same on each platform, so build it on the build host.
FROM --platform=$BUILDPLATFORM oven/bun:1.3.12@sha256:8956c7667fa17beb6e3c664115e66bdacfe502da5d99603626e74c197bdef160 AS build
WORKDIR /src
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun run build-only

# These packages are plain JavaScript, so one install fits each platform.
FROM --platform=$BUILDPLATFORM oven/bun:1.3.12@sha256:8956c7667fa17beb6e3c664115e66bdacfe502da5d99603626e74c197bdef160 AS deps
WORKDIR /src
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production

# The checksums come from
# https://downloads.claude.ai/claude-code-releases/<version>/manifest.json.
FROM debian:12-slim@sha256:7ff6ba31527b9e336162fa061746c366c4b2032f4d2cff2078bea43f78efe3f8 AS cli
ARG TARGETARCH
ARG CLAUDE_VERSION=2.1.308
ARG CLAUDE_SHA256_AMD64=356733f185fa988e6bf3aa9a555269fdd167982a2e2a80d3c8a78037bb92ad58
ARG CLAUDE_SHA256_ARM64=fdd22e6cbb734d580f5664c48df4294eeec850218ff07f186f9af30426396ee1
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl \
    && rm -rf /var/lib/apt/lists/*
RUN set -eu; \
    case "$TARGETARCH" in \
      amd64) platform=linux-x64; sum="$CLAUDE_SHA256_AMD64" ;; \
      arm64) platform=linux-arm64; sum="$CLAUDE_SHA256_ARM64" ;; \
      *) echo "unsupported arch $TARGETARCH" >&2; exit 1 ;; \
    esac; \
    curl -fsSL -o /claude \
      "https://downloads.claude.ai/claude-code-releases/${CLAUDE_VERSION}/${platform}/claude"; \
    echo "${sum}  /claude" | sha256sum -c -; \
    chmod 0755 /claude

# Not distroless: the Claude CLI needs a shell and glibc.
FROM oven/bun:1.3.12-slim@sha256:d3c7094c144dd3975d183a4dbc4ec0a764223995bff73290d983edb47043a75f
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates \
    && rm -rf /var/lib/apt/lists/*
RUN useradd --create-home --uid 10001 --shell /bin/sh karolingo \
    && mkdir /data \
    && chown 10001:10001 /data
WORKDIR /app
COPY package.json bun.lock ./
COPY --from=deps /src/node_modules ./node_modules
COPY server/ ./server/
COPY src/data/ ./src/data/
COPY --from=build /src/dist ./dist
COPY --from=cli /claude /usr/local/bin/claude
USER 10001
ENV STATIC_DIR=/app/dist \
    DATA_DIR=/data \
    DISABLE_AUTOUPDATER=1 \
    NODE_ENV=production
EXPOSE 3001
CMD ["bun", "server/index.ts"]

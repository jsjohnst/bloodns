# Builds bloodns for Linux and packs it into a small image.
FROM docker.io/library/debian:trixie-slim AS build
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates clang curl git libc6-dev lld \
 && rm -rf /var/lib/apt/lists/*

# Keep this in step with `toolchain` in package.blood. The archive is checked against the hash here,
# not one downloaded beside it.
ARG BLOOD_VERSION=0.0.25
ARG BLOOD_SHA256=68a0dd09f4386ee8a39c4120857e015fc94afa1830ca98341bb7a0fb294b2249
RUN curl -fsSL -o /tmp/blood.tar.gz \
      "https://github.com/anomalyco/blood/releases/download/v${BLOOD_VERSION}/blood-${BLOOD_VERSION}-linux-arm64.tar.gz" \
 && echo "${BLOOD_SHA256}  /tmp/blood.tar.gz" | sha256sum -c - \
 && mkdir /opt/blood \
 && tar -xzf /tmp/blood.tar.gz -C /opt/blood \
 && rm /tmp/blood.tar.gz
ENV PATH="/opt/blood:${PATH}" BLOOD_TOOLCHAIN=local

WORKDIR /src
COPY package.blood package.lock ./
RUN blood pkg fetch
COPY . .
RUN blood --frozen build -o /bloodns

FROM docker.io/library/debian:trixie-slim
RUN useradd --system --no-create-home --shell /usr/sbin/nologin bloodns \
 && mkdir -p /etc/bloodns/zones \
 && install -d -o bloodns -g bloodns /var/lib/bloodns
COPY --from=build /bloodns /usr/local/bin/bloodns
USER bloodns
# Options given to `container run` still win over these.
ENV BLOODNS_ZONES=/etc/bloodns/zones BLOODNS_LISTEN=0.0.0.0:5300 BLOODNS_ADMIN=0.0.0.0:8053
EXPOSE 5300/udp 5300/tcp 8053/tcp 8054/tcp
ENTRYPOINT ["/usr/local/bin/bloodns"]

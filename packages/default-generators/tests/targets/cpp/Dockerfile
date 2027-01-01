# Runs the generated C++ code of the target tests (see ../TargetRunner.ts).
FROM ubuntu:24.04

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update \
    && apt-get install -y --no-install-recommends build-essential ca-certificates cmake curl unzip \
    && rm -rf /var/lib/apt/lists/*

# Builds and installs the ANTLR4 C++ runtime, so the test cases compile without network access.
RUN mkdir -p /opt/antlr/src \
    && curl -sSL https://www.antlr.org/download/antlr4-cpp-runtime-4.13.2-source.zip -o /opt/antlr/runtime.zip \
    && unzip -q /opt/antlr/runtime.zip -d /opt/antlr/src \
    && rm /opt/antlr/runtime.zip \
    && cmake -S /opt/antlr/src -B /opt/antlr/build -DCMAKE_BUILD_TYPE=Release -DANTLR_BUILD_CPP_TESTS=OFF \
        -DWITH_DEMO=OFF -DANTLR_BUILD_SHARED=OFF -DCMAKE_INSTALL_PREFIX=/usr/local \
    && cmake --build /opt/antlr/build -j 4 --target install \
    && rm -rf /opt/antlr/src /opt/antlr/build

COPY run.sh /opt/antlr/run.sh

ENTRYPOINT ["sh", "/opt/antlr/run.sh"]

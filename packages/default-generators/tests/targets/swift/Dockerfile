# Runs the generated Swift code of the target tests (see ../TargetRunner.ts).
FROM swift:5.10.1-jammy

ENV HOME=/tmp

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Builds the ANTLR4 Swift runtime as a module, so the test cases compile without network access.
RUN mkdir -p /opt/antlr/src /opt/antlr/lib \
    && curl -sSL https://github.com/antlr/antlr4/archive/refs/tags/4.13.2.tar.gz -o /opt/antlr/antlr4.tar.gz \
    && tar -xzf /opt/antlr/antlr4.tar.gz -C /opt/antlr/src --strip-components=1 \
        antlr4-4.13.2/runtime/Swift/Sources/Antlr4 \
    && rm /opt/antlr/antlr4.tar.gz \
    && swiftc -swift-version 5 -O -module-name Antlr4 -emit-module -emit-library \
        -emit-module-path /opt/antlr/lib/Antlr4.swiftmodule -o /opt/antlr/lib/libAntlr4.so \
        $(find /opt/antlr/src -name "*.swift") \
    && rm -rf /opt/antlr/src /tmp/.cache \
    && chmod -R a+rX /opt/antlr

COPY run.sh /opt/antlr/run.sh

ENTRYPOINT ["sh", "/opt/antlr/run.sh"]

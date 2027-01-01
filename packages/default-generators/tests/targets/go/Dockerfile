# Runs the generated Go code of the target tests (see ../TargetRunner.ts).
FROM golang:1.24-bookworm

ENV GOMODCACHE=/opt/antlr/pkg/mod \
    GOCACHE=/tmp/go-cache

WORKDIR /opt/antlr
COPY go.mod /opt/antlr/go.mod

# Resolves the complete module graph (including transitive dependencies) into go.mod and go.sum.
RUN printf 'package main\n\nimport _ "github.com/antlr4-go/antlr/v4"\n\nfunc main() {}\n' > /opt/antlr/main.go \
    && go mod tidy \
    && rm /opt/antlr/main.go \
    && chmod -R a+rwX /opt/antlr /tmp/go-cache

# The module cache holds everything the test cases need, so they build without network access.
ENV GOPROXY=off \
    GOSUMDB=off \
    GOTOOLCHAIN=local \
    GOFLAGS=-mod=mod

COPY run.sh /opt/antlr/run.sh

ENTRYPOINT ["sh", "/opt/antlr/run.sh"]

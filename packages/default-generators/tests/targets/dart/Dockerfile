# Runs the generated Dart code of the target tests (see ../TargetRunner.ts).
FROM dart:3.14

ENV HOME=/tmp \
    DART_SUPPRESS_ANALYTICS=true \
    PUB_CACHE=/opt/antlr/pub-cache \
    PUB_ENVIRONMENT=antlr-ng-target-tests

WORKDIR /opt/antlr/template
COPY pubspec.yaml /opt/antlr/template/pubspec.yaml

# Fetches the packages into the image, so the test cases need no network access.
RUN dart pub get && chmod -R a+rwX /opt/antlr

COPY run.sh /opt/antlr/run.sh

ENTRYPOINT ["sh", "/opt/antlr/run.sh"]

# Runs the generated PHP code of the target tests (see ../TargetRunner.ts).
FROM php:8.3-cli

RUN apt-get update \
    && apt-get install -y --no-install-recommends libonig-dev unzip \
    && docker-php-ext-install mbstring \
    && rm -rf /var/lib/apt/lists/*

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /opt/antlr/runtime
RUN composer require antlr/antlr4-php-runtime:^0.10 --no-interaction --no-progress

ENV RUNTIME=/opt/antlr/runtime
COPY run.sh /opt/antlr/run.sh

ENTRYPOINT ["sh", "/opt/antlr/run.sh"]

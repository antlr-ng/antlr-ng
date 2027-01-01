# Runs the generated Java code of the target tests (see ../TargetRunner.ts).
FROM eclipse-temurin:21-jdk

ADD https://repo1.maven.org/maven2/org/antlr/antlr4-runtime/4.13.2/antlr4-runtime-4.13.2.jar /opt/antlr/antlr4-runtime.jar
RUN chmod a+r /opt/antlr/antlr4-runtime.jar

ENV CLASSPATH=/opt/antlr/antlr4-runtime.jar
COPY run.sh /opt/antlr/run.sh

ENTRYPOINT ["sh", "/opt/antlr/run.sh"]

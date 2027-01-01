# Runs the generated Python code of the target tests (see ../TargetRunner.ts).
FROM python:3.12-slim

RUN pip install --no-cache-dir antlr4-python3-runtime==4.13.2

ENV PYTHONDONTWRITEBYTECODE=1
COPY run.sh /opt/antlr/run.sh

ENTRYPOINT ["sh", "/opt/antlr/run.sh"]

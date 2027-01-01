#!/bin/sh
# Compiles and runs every test case in /work. Each sub folder contains the generated files, the driver (Test.java)
# and the input. The results are written to the files exit-code, compile.txt, output.txt and errors.txt.

for dir in /work/*/; do
    cd "$dir" || continue
    if javac -nowarn -encoding UTF-8 -d classes ./*.java > compile.txt 2>&1; then
        # UseSVE=0 avoids a JVM warning on arm64 hosts, which would otherwise end up in the error output.
        java -XX:+IgnoreUnrecognizedVMOptions -XX:UseSVE=0 -cp "$CLASSPATH:classes" Test input \
            > output.txt 2> errors.txt
        echo $? > exit-code
    else
        echo compile-error > exit-code
    fi
done

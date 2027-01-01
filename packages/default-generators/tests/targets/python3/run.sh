#!/bin/sh
# Runs every test case in /work. Each sub folder contains the generated files, the driver (Test.py) and the input.
# The results are written to the files exit-code, compile.txt, output.txt and errors.txt.

for dir in /work/*/; do
    cd "$dir" || continue
    if python3 -m py_compile ./*.py > compile.txt 2>&1; then
        python3 Test.py input > output.txt 2> errors.txt
        echo $? > exit-code
    else
        echo compile-error > exit-code
    fi
done

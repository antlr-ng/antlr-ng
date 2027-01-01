#!/bin/sh
# Compiles and runs every test case in /work. Each sub folder contains the generated files, the driver (main.go)
# and the input. The results are written to the files exit-code, compile.txt, output.txt and errors.txt.
# Folders with a file named compile-only are only compiled, with an empty main function added.

for dir in /work/*/; do
    cd "$dir" || continue
    cp /opt/antlr/go.mod /opt/antlr/go.sum .
    if [ -f compile-only ]; then
        printf 'package main\n\nfunc main() {}\n' > compile_stub.go
    fi

    if go build -o test-driver . > compile.txt 2>&1; then
        if [ -f compile-only ]; then
            echo 0 > exit-code
            continue
        fi

        ./test-driver input > output.txt 2> errors.txt
        echo $? > exit-code
    else
        echo compile-error > exit-code
    fi
done

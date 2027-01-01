#!/bin/sh
# Compiles and runs every test case in /work. Each sub folder contains the generated files, the driver (main.swift)
# and the input. The results are written to the files exit-code, compile.txt, output.txt and errors.txt.
# Folders with a file named compile-only get an empty main.swift instead of the driver.

for dir in /work/*/; do
    cd "$dir" || continue

    if [ -f compile-only ]; then
        printf '// Compile check.\n' > main.swift
        if swiftc -swift-version 5 -I/opt/antlr/lib -L/opt/antlr/lib -lAntlr4 \
            -Xlinker -rpath -Xlinker /opt/antlr/lib ./*.swift -o test-driver > compile.txt 2>&1; then
            echo 0 > exit-code
        else
            echo compile-error > exit-code
        fi
        continue
    fi

    if swiftc -swift-version 5 -I/opt/antlr/lib -L/opt/antlr/lib -lAntlr4 \
        -Xlinker -rpath -Xlinker /opt/antlr/lib ./*.swift -o test-driver > compile.txt 2>&1; then
        ./test-driver input > output.txt 2> errors.txt
        echo $? > exit-code
    else
        echo compile-error > exit-code
    fi
done

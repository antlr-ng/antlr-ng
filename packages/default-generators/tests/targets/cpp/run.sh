#!/bin/sh
# Compiles and runs every test case in /work. Each sub folder contains the generated files, the driver (Test.cpp)
# and the input. The results are written to the files exit-code, compile.txt, output.txt and errors.txt.
# Folders with a file named compile-only are only checked for compile errors.

for dir in /work/*/; do
    cd "$dir" || continue

    if [ -f compile-only ]; then
        if g++ -std=c++17 -I/usr/local/include/antlr4-runtime -fsyntax-only ./*.cpp > compile.txt 2>&1; then
            echo 0 > exit-code
        else
            echo compile-error > exit-code
        fi
        continue
    fi

    if g++ -std=c++17 -I/usr/local/include/antlr4-runtime ./*.cpp -L/usr/local/lib -lantlr4-runtime -pthread \
        -o test-driver > compile.txt 2>&1; then
        ./test-driver input > output.txt 2> errors.txt
        echo $? > exit-code
    else
        echo compile-error > exit-code
    fi
done

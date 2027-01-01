#!/bin/sh
# Compiles and runs every test case in /work. Each sub folder contains the generated files, the driver (Test.php)
# and the input. The results are written to the files exit-code, compile.txt, output.txt and errors.txt.
# Folders with a file named compile-only are only checked for syntax errors.

for dir in /work/*/; do
    cd "$dir" || continue

    compile_ok=1
    : > compile.txt
    for file in ./*.php; do
        if ! php -l "$file" >> compile.txt 2>&1; then
            compile_ok=0
            break
        fi
    done

    if [ "$compile_ok" -eq 1 ]; then
        if [ -f compile-only ]; then
            echo 0 > exit-code
            continue
        fi

        php Test.php input > output.txt 2> errors.txt
        echo $? > exit-code
    else
        echo compile-error > exit-code
    fi
done

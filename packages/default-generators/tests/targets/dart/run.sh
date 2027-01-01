#!/bin/sh
# Compiles and runs every test case in /work. Each sub folder contains the generated files, the driver (Test.dart)
# and the input. The results are written to the files exit-code, compile.txt, output.txt and errors.txt.
# Folders with a file named compile-only get a stub library, which imports all generated files, instead of the driver.

for dir in /work/*/; do
    cd "$dir" || continue
    cp /opt/antlr/template/pubspec.yaml /opt/antlr/template/pubspec.lock .
    cp -r /opt/antlr/template/.dart_tool .

    if [ -f compile-only ]; then
        files=$(ls ./*.dart 2>/dev/null)
        : > compile_stub.dart
        for file in $files; do
            printf "import '%s';\n" "${file#./}" >> compile_stub.dart
        done
        printf 'void main() {}\n' >> compile_stub.dart

        if dart compile kernel compile_stub.dart -o compile.dill > compile.txt 2>&1; then
            echo 0 > exit-code
        else
            echo compile-error > exit-code
        fi
        continue
    fi

    if dart compile kernel Test.dart -o test.dill > compile.txt 2>&1; then
        dart test.dill input > output.txt 2> errors.txt
        echo $? > exit-code
    else
        echo compile-error > exit-code
    fi
done

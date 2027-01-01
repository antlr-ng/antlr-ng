#!/bin/sh
# Compiles and runs every test case in /work. Each sub folder contains the generated files, the driver (Test.cs)
# and the input. The results are written to the files exit-code, compile.txt, output.txt and errors.txt.
# Folders with a file named compile-only are only compiled, as a library.

for dir in /work/*/; do
    cd "$dir" || continue
    cp /opt/antlr/Test.csproj /opt/antlr/NuGet.config .

    if [ -f compile-only ]; then
        if dotnet build -c Release --nologo -v quiet -p:OutputType=Library -o out > compile.txt 2>&1; then
            echo 0 > exit-code
        else
            echo compile-error > exit-code
        fi
        continue
    fi

    if dotnet build -c Release --nologo -v quiet -o out > compile.txt 2>&1; then
        ./out/test-driver input > output.txt 2> errors.txt
        echo $? > exit-code
    else
        echo compile-error > exit-code
    fi
done

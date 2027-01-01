# Runs the generated C# code of the target tests (see ../TargetRunner.ts).
FROM mcr.microsoft.com/dotnet/sdk:8.0

ENV DOTNET_CLI_TELEMETRY_OPTOUT=1 \
    DOTNET_NOLOGO=1 \
    DOTNET_SKIP_FIRST_TIME_EXPERIENCE=1 \
    DOTNET_CLI_HOME=/tmp/dotnet \
    NUGET_SCRATCH=/tmp/nuget-scratch \
    NUGET_PACKAGES=/opt/antlr/nuget

WORKDIR /opt/antlr
COPY Test.csproj /opt/antlr/Test.csproj

# Restores the packages into the image, so the test cases build without network access. NuGet skips its
# migrations, and with it a named mutex which other users than root cannot create in a container, if the
# migration marker file exists in XDG_DATA_HOME.
RUN mkdir -p /opt/antlr/restore /tmp/dotnet /tmp/nuget-scratch \
    && cp /opt/antlr/Test.csproj /opt/antlr/restore/ \
    && dotnet restore /opt/antlr/restore/Test.csproj \
    && mkdir -p /opt/antlr/xdg-data/NuGet/Migrations \
    && cp -r /root/.local/share/NuGet/. /opt/antlr/xdg-data/NuGet/ \
    && touch /opt/antlr/xdg-data/NuGet/Migrations/1 \
    && rm -rf /opt/antlr/restore \
    && chmod -R a+rwX /opt/antlr /tmp/dotnet /tmp/nuget-scratch

ENV XDG_DATA_HOME=/opt/antlr/xdg-data

# With all packages in NUGET_PACKAGES, restore resolves them from there and needs no source.
COPY NuGet.config /opt/antlr/NuGet.config
COPY run.sh /opt/antlr/run.sh

ENTRYPOINT ["sh", "/opt/antlr/run.sh"]

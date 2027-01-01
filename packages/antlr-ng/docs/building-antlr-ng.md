# Building antlr-ng

Most programmers do not need the information on this page because they will simply download the Node.js package from NPM (see also [Getting Started](/getting-started)).

For all others here's the (short) step list to create a new production build or even a complete Node.js package. Remember, you need Node.js installed on your machine.

1. Get the code from Github (https://github.com/antlr-ng/antlr-ng). The repository is an npm workspace with two packages: `packages/antlr-ng` (the tool) and `packages/default-generators` (`@antlr-ng/antlr-ng-default-generators`).
2. Open a terminal in the root folder of the repo clone and install all dependencies of both packages:

```bash
> npm i
```

3. Once the installation is finish run:

```bash
npm run build
```

which builds antlr-ng first (generated parsers, bundle and declarations in `packages/antlr-ng/dist`) and then the default generators, which compile against the antlr-ng build. The antlr-ng build itself loads the default generators from their sources, so no separate checkout or build step is needed.

`npm test`, `npm run lint` and `npm run check` in the root folder run the corresponding scripts of both packages. Use `-w packages/antlr-ng` or `-w packages/default-generators` to run a script for one package only.

If you want to build the full package run:

```bash
npm pack -w packages/antlr-ng
```

There's nothing more here - can't be any simpler.

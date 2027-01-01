[![GitHub Workflow Status (with event)](https://img.shields.io/github/actions/workflow/status/antlr-ng/antlr-ng/nodejs.yml?branch=main&style=for-the-badge&color=green&logo=github)](https://github.com/antlr-ng/antlr-ng/actions/workflows/nodejs.yml)
![License](https://img.shields.io/github/license/antlr-ng/antlr-ng?style=for-the-badge&color=lightgreen)

<p align="center">
<img src="https://raw.githubusercontent.com/antlr-ng/antlr-ng/main/packages/antlr-ng/docs/antlr-ng-logo3.svg" title="ANTLR Next Generation" alt="antlr-ng the parser generator" height="200" /><br/>
<label style="font-size: 90%">Part of the Next Generation ANTLR Project</label>
</p>

<hr />

# antlr-ng - Next Generation ANTLR

This repository contains the antlr-ng parser generator and its default target generators. Both are separate npm packages, which are developed together in an npm workspace:

| Package | Folder | Description |
|---|---|---|
| [@antlr-ng/antlr-ng](https://www.npmjs.com/package/@antlr-ng/antlr-ng) | [packages/antlr-ng](./packages/antlr-ng/readme.md) | The tool: grammar processing, analysis, code generation engine and the generator API. |
| [@antlr-ng/antlr-ng-default-generators](https://www.npmjs.com/package/@antlr-ng/antlr-ng-default-generators) | [packages/default-generators](./packages/default-generators/README.md) | The default target generators for TypeScript, Java, C++, C#, Go, Python3, Dart, Swift and PHP. |

The documentation is available at [www.antlr-ng.org](https://www.antlr-ng.org/).

## Development

Node.js 22.12 or later is required. Install the dependencies and build both packages in the root folder:

```bash
npm i
npm run build
npm test
```

The root scripts `build`, `test`, `coverage`, `lint`, `lint:fix` and `check` run the corresponding scripts of both packages. To run a script for one package only, add `-w packages/antlr-ng` or `-w packages/default-generators`. See [Building antlr-ng](./packages/antlr-ng/docs/building-antlr-ng.md) for details.

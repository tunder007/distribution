# @softeneers/distribution

> Discover the skills in a repo and distribute them everywhere — copy to global ~/.claude + ~/.cursor, or build a copyable starter template.

Zero runtime dependencies. Node ≥ 18. Part of the [Softeneers tools](https://github.com/tunder007/softeneers-tools) suite.

## Install

```bash
# one-off, no install
npx @softeneers/distribution

# or install globally
npm i -g @softeneers/distribution

# or as a dev dependency
npm i -D @softeneers/distribution
```

## Usage

```bash
skill-sync [path]   # dry-run by default
```

## What it does

See [`functionalities/`](./functionalities/) for the full per-feature documentation, and
[`example-output/`](./example-output/) for sample reports.

## Part of a suite

Install every Softeneers tool at once with the wrapper:

```bash
npm i -g softeneers-tools
softeneers-tools run distribution -- [args]
```

## License

MIT © 2026 Softeneers

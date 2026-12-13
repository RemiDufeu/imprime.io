# Contributing to Imprime

Thank you for your interest in Imprime! Bug reports, ideas, and pull requests are all welcome.

## Report a bug

Open an [issue](https://github.com/imprime-io/imprime.io/issues) with:

- what you did, what you expected, and what happened
- the version you run, or "app.imprime.io"
- if you can, the template as a `.imprime.json` file (**Export** on its card) and the values you sent, without confidential data

Report a security problem privately instead: see [SECURITY.md](./SECURITY.md).

## Suggest a feature

Check the [roadmap](./README.md#roadmap) and the [open issues](https://github.com/imprime-io/imprime.io/issues) first. If your idea is already there, add a 👍 or a comment. If not, open an issue that describes what you want to do, and why.

## Open a pull request

1. For anything larger than a small fix, open an issue first, so that we agree on the approach before you write it.
2. Fork the repository, create a branch from `main`, and follow [Local development](https://imprime.io/docs/self-hosting/development/) to run Imprime and check your change.
3. Open the pull request against `main`. Say what changes, why, and how you tested it.

Two things to know:

- **There are no automated tests.** CI builds the shared packages and checks the types, so your description has to say what a reviewer should look at.
- **Every document is drawn twice**, by the editor and by the PDF export. If your change is visual, generate a PDF and attach a screenshot of both.

The documentation lives on [imprime.io/docs](https://imprime.io/docs/), not in this repository. If your change affects it, say so in the pull request.

## License

By contributing, you agree that your work is published under the [Apache 2.0](./LICENSE) license.

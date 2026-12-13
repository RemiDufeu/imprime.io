# Imprime

Imprime generates PDF documents from templates. You design a template in a visual editor, place variables where the content changes, then get each PDF from the editor, a REST API call, or an AI agent over MCP.

It is built for developers: run it as a separate component of your architecture and leave the templates and the PDF rendering to it.

**[Website](https://imprime.io/) · [Documentation](https://imprime.io/docs/) · [Open the app](https://app.imprime.io/)**

![The Imprime editor](./doc/editor.png)

## Why Imprime

Generating documents from code is still tedious: DOCX markup is hard to maintain, and HTML templates turn every layout change into a development task. Imprime separates the two. The layout lives in an editor that anyone can use, and the data comes from your code as JSON.

## Features

- **Visual editor**: rich text, shapes, images, and groups with auto-layout.
- **Variables**: text, images, conditions, and lists that repeat a block or a whole page.
- **REST API**: send JSON, get a PDF back.
- **MCP server**: let Claude and other AI agents create, edit, and fill your templates.
- **Self-hosting**: one Docker image and a MongoDB, on your own servers.

## Documentation

- [Quickstart](https://imprime.io/docs/getting-started/quickstart/)
- [Editor tutorial](https://imprime.io/docs/getting-started/workspace/)
- [Recipes](https://imprime.io/docs/recipes/badge/)
- [REST API](https://imprime.io/docs/api/overview/)
- [MCP](https://imprime.io/docs/mcp/overview/)
- [Self-hosting](https://imprime.io/docs/self-hosting/overview/)
- [Local development](https://imprime.io/docs/self-hosting/development/)

## Roadmap

- Arrow shapes
- A default style (font and background color) per template
- Test API

The roadmap evolves with your feedback. Issues and pull requests are welcome (see [Contributing](./CONTRIBUTING.md)): open an [issue](https://github.com/imprime-io/imprime.io/issues) to suggest a feature, or vote for the ones that interest you.

## License

Imprime is under the [Apache 2.0](./LICENSE) license: you may use, modify, and redistribute it, including commercially. We only ask, in all friendship, that you don't take Imprime as it is and resell it as your own product or service.

To support the project, use it, share it, contribute, or use the [official hosted version](https://app.imprime.io/).

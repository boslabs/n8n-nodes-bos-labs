# n8n-nodes-bos-labs

n8n nodes for two [Bos Labs](https://apify.com/bos_labs) tools that run on Apify:

- **Bos Labs Document to Markdown** turns PDF, Word, PowerPoint, Excel, EPUB and HTML files, including scanned PDFs (OCR), into Markdown and heading-aware chunks for RAG. Each chunk carries a `headingPath` such as `Introduction > Background`, which works well as vector-store metadata.
- **Bos Labs Audio & Video Transcriber** turns audio and video files into text, timestamped segments and SRT/VTT subtitles with Whisper. No OpenAI key is needed.

Both nodes have the tool's own fields, so there's no JSON input to write. Both can also be used as tools by the n8n AI Agent.

[Installation](#installation) · [Credentials](#credentials) · [Usage](#usage) · [Pricing](#pricing) · [Compatibility](#compatibility)

## Installation

Follow the [community nodes installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) and install `n8n-nodes-bos-labs`.

## Credentials

1. Create a free Apify account at [apify.com](https://apify.com) if you don't have one.
2. Copy your API token from **Apify Console > Settings > API & Integrations**.
3. In n8n, create a **Bos Labs (Apify) API** credential and paste the token.

Runs are billed to your own Apify account at the tools' pay-per-result prices.

## Usage

### Document to Markdown

| Field | What it does |
|---|---|
| Document URLs | Direct links to files, one per line or comma-separated. Expressions work, for example `{{ $json.fileUrl }}`. |
| OCR Scanned Pages | Reads scanned pages and images with OCR. |
| Create RAG Chunks | Splits each document into heading-aware chunks with token counts. |
| Output One Item Per Chunk | One n8n item per chunk, ready for an embeddings or vector store node. |

Output per document: `status`, `url`, `title`, `markdown`, `tokenEstimate`, `chunkCount` and `chunks` (each with `text`, `headingPath` and a token count). With **Output One Item Per Chunk**, each item is a chunk plus `sourceUrl` and `documentTitle`.

A typical RAG flow: **Google Drive / S3 / HTTP trigger** → **Bos Labs Document to Markdown** (one item per chunk) → **Embeddings** → **Pinecone / Qdrant / Supabase Vector Store**.

### Audio & Video Transcriber

| Field | What it does |
|---|---|
| Media URLs | Direct links to MP3, M4A, WAV, FLAC, MP4, WebM and similar files. |
| Model | tiny (fastest), base (balanced) or small (most accurate). |
| Language | A language code such as `en`, or `auto`. |

Output per file: `status`, `url`, `language`, `text`, `billedMinutes`, plus `segments` and links to SRT/VTT files when enabled.

### Long jobs

The node starts the run, waits for it and returns the results. Long files or big batches can take several minutes. Raise **Max Wait (Seconds)** under **Options** if needed. If the wait runs out, the run keeps going on Apify and the error links to it.

Failed files come back as rows with `status` and `error` instead of stopping the whole batch.

## Pricing

Both tools are pay per result on Apify. See current prices on the listings:

- [Document to Markdown](https://apify.com/bos_labs/document-to-markdown-rag)
- [Audio & Video Transcriber](https://apify.com/bos_labs/audio-video-transcriber)

Until Jan 31, 2027, the first $0.50 of usage per tool is free for each user.

## Compatibility

Works with n8n 1.x and later. It makes no calls other than to `api.apify.com`.

## Resources

- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)
- [More examples](https://github.com/boslabs/examples)
- Issues and feature requests: [GitHub issues](https://github.com/boslabs/n8n-nodes-bos-labs/issues)

## License

MIT

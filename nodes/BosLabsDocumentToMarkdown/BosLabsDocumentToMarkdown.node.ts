import type {
	IDataObject,
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';
import { parseUrls, runActor } from '../shared/apify';

export class BosLabsDocumentToMarkdown implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Bos Labs Document to Markdown',
		name: 'bosLabsDocumentToMarkdown',
		icon: { light: 'file:boslabs.svg', dark: 'file:boslabs.dark.svg' },
		group: ['transform'],
		version: [1],
		subtitle: 'PDF, DOCX & scanned PDF to Markdown',
		description:
			'Convert PDF, Word, PowerPoint, Excel, EPUB and HTML files (including scanned PDFs with OCR) to Markdown and heading-aware RAG chunks',
		defaults: { name: 'Document to Markdown' },
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		usableAsTool: true,
		credentials: [{ name: 'bosLabsApifyApi', required: true }],
		properties: [
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				options: [{ name: 'Convert', value: 'convert', action: 'Convert documents to markdown' }],
				default: 'convert',
			},
			{
				displayName: 'Document URLs',
				name: 'urls',
				type: 'string',
				typeOptions: { rows: 3 },
				default: '',
				required: true,
				placeholder: 'https://example.com/report.pdf',
				description:
					'Direct links to the files, one per line or separated by commas. Links must download the file itself (S3, GCS, Dropbox ?dl=1, a public URL).',
			},
			{
				displayName: 'OCR Scanned Pages',
				name: 'ocr',
				type: 'boolean',
				required: true,
				default: false,
				description:
					'Whether to read scanned pages and images with OCR. Pages that already have text are not OCRed. OCR pages are billed separately.',
			},
			{
				displayName: 'Create RAG Chunks',
				name: 'chunking',
				type: 'boolean',
				required: true,
				default: true,
				description: 'Whether to split each document into heading-aware chunks with token counts',
			},
			{
				displayName: 'Output One Item Per Chunk',
				name: 'splitChunks',
				type: 'boolean',
				required: true,
				default: false,
				displayOptions: { show: { chunking: [true] } },
				description:
					'Whether to output each chunk as its own item, ready for an embeddings or vector store node. Off: one item per document.',
			},
			{
				displayName: 'Options',
				name: 'options',
				type: 'collection',
				placeholder: 'Add option',
				default: {},
				options: [
					{
						displayName: 'Chunk Overlap (Tokens)',
						name: 'chunkOverlapTokens',
						type: 'number',
						typeOptions: { minValue: 0, maxValue: 2000 },
						default: 80,
					},
					{
						displayName: 'Chunk Size (Tokens)',
						name: 'chunkSizeTokens',
						type: 'number',
						typeOptions: { minValue: 100, maxValue: 8000 },
						default: 800,
					},
					{
						displayName: 'Include Full Markdown',
						name: 'includeMarkdown',
						type: 'boolean',
						default: true,
						description: 'Whether to return the whole document as Markdown as well as the chunks',
					},
					{
						displayName: 'Max File Size (MB)',
						name: 'maxFileSizeMb',
						type: 'number',
						typeOptions: { minValue: 1, maxValue: 200 },
						default: 50,
					},
					{
						displayName: 'Max OCR Pages Per Document',
						name: 'ocrMaxPages',
						type: 'number',
						typeOptions: { minValue: 1, maxValue: 500 },
						default: 100,
					},
					{
						displayName: 'Max Wait (Seconds)',
						name: 'maxWaitSeconds',
						type: 'number',
						typeOptions: { minValue: 60, maxValue: 3600 },
						default: 900,
						description: 'How long the node waits for the conversion to finish',
					},
					{
						displayName: 'OCR Languages',
						name: 'ocrLanguages',
						type: 'string',
						default: 'eng',
						description: 'Tesseract language codes joined with +, for example eng+deu',
					},
				],
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			try {
				const urls = parseUrls(this.getNodeParameter('urls', i));
				if (urls.length === 0) {
					throw new NodeOperationError(this.getNode(), 'Add at least one document URL.', {
						itemIndex: i,
					});
				}
				const chunking = this.getNodeParameter('chunking', i) as boolean;
				const splitChunks = chunking && (this.getNodeParameter('splitChunks', i, false) as boolean);
				const options = this.getNodeParameter('options', i, {}) as IDataObject;
				const maxWaitSeconds = (options.maxWaitSeconds as number) ?? 900;
				delete options.maxWaitSeconds;

				const input: IDataObject = {
					urls,
					ocr: this.getNodeParameter('ocr', i) as boolean,
					chunking,
					...options,
				};

				const docs = await runActor(
					this,
					i,
					'bos_labs~document-to-markdown-rag',
					input,
					maxWaitSeconds,
				);

				for (const doc of docs) {
					const chunks = Array.isArray(doc.chunks) ? (doc.chunks as IDataObject[]) : [];
					if (splitChunks && doc.status === 'ok' && chunks.length > 0) {
						for (const chunk of chunks) {
							returnData.push({
								json: { ...chunk, sourceUrl: doc.url, documentTitle: doc.title },
								pairedItem: { item: i },
							});
						}
					} else {
						returnData.push({ json: doc, pairedItem: { item: i } });
					}
				}
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
					continue;
				}
				throw new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
			}
		}

		return [returnData];
	}
}

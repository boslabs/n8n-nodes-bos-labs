import type {
	IDataObject,
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';
import { parseUrls, runActor } from '../shared/apify';

export class BosLabsTranscriber implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Bos Labs Audio & Video Transcriber',
		name: 'bosLabsTranscriber',
		icon: { light: 'file:boslabs.svg', dark: 'file:boslabs.dark.svg' },
		group: ['transform'],
		version: [1],
		subtitle: '={{"Whisper " + $parameter["model"]}}',
		description:
			'Transcribe audio and video files to text, timestamped segments and SRT/VTT subtitles with Whisper, no OpenAI key needed',
		defaults: { name: 'Transcribe Audio' },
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
				options: [{ name: 'Transcribe', value: 'transcribe', action: 'Transcribe audio or video files' }],
				default: 'transcribe',
			},
			{
				displayName: 'Media URLs',
				name: 'urls',
				type: 'string',
				typeOptions: { rows: 3 },
				default: '',
				required: true,
				placeholder: 'https://example.com/episode.mp3',
				description:
					'Direct links to audio or video files (MP3, M4A, WAV, FLAC, MP4, WebM...), one per line or separated by commas',
			},
			{
				displayName: 'Model',
				name: 'model',
				type: 'options',
				required: true,
				options: [
					{ name: 'Tiny (Fastest)', value: 'tiny' },
					{ name: 'Base (Balanced)', value: 'base' },
					{ name: 'Small (Most Accurate)', value: 'small' },
				],
				default: 'base',
				description: 'Whisper model size. Larger is more accurate and slower.',
			},
			{
				displayName: 'Language',
				name: 'language',
				type: 'string',
				required: true,
				default: 'auto',
				description: 'Spoken language code such as en, de or es, or auto to detect it',
			},
			{
				displayName: 'Options',
				name: 'options',
				type: 'collection',
				placeholder: 'Add option',
				default: {},
				options: [
					{
						displayName: 'Beam Size',
						name: 'beamSize',
						type: 'number',
						typeOptions: { minValue: 1, maxValue: 5 },
						default: 1,
						description: 'Higher can be slightly more accurate and is slower',
					},
					{
						displayName: 'Include Segments',
						name: 'includeSegments',
						type: 'boolean',
						default: true,
						description: 'Whether to return timestamped segments',
					},
					{
						displayName: 'Include SRT',
						name: 'includeSrt',
						type: 'boolean',
						default: true,
						description: 'Whether to return SRT subtitles',
					},
					{
						displayName: 'Include VTT',
						name: 'includeVtt',
						type: 'boolean',
						default: true,
						description: 'Whether to return WebVTT subtitles',
					},
					{
						displayName: 'Max Duration (Minutes)',
						name: 'maxDurationMinutes',
						type: 'number',
						typeOptions: { minValue: 1, maxValue: 600 },
						default: 120,
						description: 'Longer files are cut at this length',
					},
					{
						displayName: 'Max File Size (MB)',
						name: 'maxFileSizeMb',
						type: 'number',
						typeOptions: { minValue: 1, maxValue: 2000 },
						default: 500,
					},
					{
						displayName: 'Max Wait (Seconds)',
						name: 'maxWaitSeconds',
						type: 'number',
						typeOptions: { minValue: 60, maxValue: 3600 },
						default: 1800,
						description: 'How long the node waits for the transcription to finish',
					},
					{
						displayName: 'Skip Silence',
						name: 'skipSilence',
						type: 'boolean',
						default: true,
						description: 'Whether to skip long silent parts, which is faster and cheaper',
					},
					{
						displayName: 'Translate to English',
						name: 'translateToEnglish',
						type: 'boolean',
						default: false,
					},
					{
						displayName: 'Word Timestamps',
						name: 'wordTimestamps',
						type: 'boolean',
						default: false,
						description: 'Whether to return a timestamp for every word',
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
					throw new NodeOperationError(this.getNode(), 'Add at least one media URL.', {
						itemIndex: i,
					});
				}
				const options = this.getNodeParameter('options', i, {}) as IDataObject;
				const maxWaitSeconds = (options.maxWaitSeconds as number) ?? 1800;
				delete options.maxWaitSeconds;

				const input: IDataObject = {
					urls,
					model: this.getNodeParameter('model', i) as string,
					language: this.getNodeParameter('language', i) as string,
					...options,
				};

				const results = await runActor(
					this,
					i,
					'bos_labs~audio-video-transcriber',
					input,
					maxWaitSeconds,
				);
				for (const result of results) {
					returnData.push({ json: result, pairedItem: { item: i } });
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

import type { IDataObject, IExecuteFunctions, IHttpRequestOptions } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

const BASE = 'https://api.apify.com/v2';
const TERMINAL = ['SUCCEEDED', 'FAILED', 'ABORTED', 'TIMED-OUT'];

async function call(
	ctx: IExecuteFunctions,
	options: IHttpRequestOptions,
): Promise<IDataObject | IDataObject[]> {
	return (await ctx.helpers.httpRequestWithAuthentication.call(ctx, 'bosLabsApifyApi', {
		json: true,
		...options,
	})) as IDataObject | IDataObject[];
}

/** Splits a list of URLs given as an array, or as text separated by new lines or commas. */
export function parseUrls(value: unknown): string[] {
	const raw = Array.isArray(value) ? value.map(String) : String(value ?? '').split(/[\n,]+/);
	return raw.map((u) => u.trim()).filter((u) => u.length > 0);
}

/**
 * Starts a Bos Labs Actor on the user's Apify account, waits for it to finish
 * (server-side long polling, no local timers) and returns the dataset items.
 */
export async function runActor(
	ctx: IExecuteFunctions,
	itemIndex: number,
	actorId: string,
	input: IDataObject,
	maxWaitSeconds: number,
): Promise<IDataObject[]> {
	const started = (await call(ctx, {
		method: 'POST',
		url: `${BASE}/acts/${actorId}/runs`,
		qs: { waitForFinish: 60 },
		body: input,
	})) as IDataObject;

	let run = (started.data ?? {}) as IDataObject;
	const deadline = Date.now() + maxWaitSeconds * 1000;

	while (!TERMINAL.includes(String(run.status)) && Date.now() < deadline) {
		const polled = (await call(ctx, {
			method: 'GET',
			url: `${BASE}/actor-runs/${String(run.id)}`,
			qs: { waitForFinish: 60 },
		})) as IDataObject;
		run = (polled.data ?? {}) as IDataObject;
	}

	if (!TERMINAL.includes(String(run.status))) {
		throw new NodeOperationError(
			ctx.getNode(),
			`The run is still going after ${maxWaitSeconds} seconds. It keeps running on Apify: https://console.apify.com/actors/runs/${String(run.id)}`,
			{ itemIndex, description: 'Raise "Max Wait (Seconds)" for long files or large batches.' },
		);
	}

	if (run.status !== 'SUCCEEDED') {
		throw new NodeOperationError(ctx.getNode(), `The Bos Labs run ended with status ${String(run.status)}.`, {
			itemIndex,
			description: `Run details: https://console.apify.com/actors/runs/${String(run.id)}`,
		});
	}

	const items = await call(ctx, {
		method: 'GET',
		url: `${BASE}/datasets/${String(run.defaultDatasetId)}/items`,
		qs: { clean: true, format: 'json' },
	});
	return Array.isArray(items) ? items : [];
}

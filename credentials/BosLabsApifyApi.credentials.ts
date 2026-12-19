import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class BosLabsApifyApi implements ICredentialType {
	name = 'bosLabsApifyApi';

	displayName = 'Bos Labs (Apify) API';

	icon: Icon = { light: 'file:../icons/boslabs.svg', dark: 'file:../icons/boslabs.dark.svg' };

	documentationUrl = 'https://docs.apify.com/platform/integrations/api#api-token';

	properties: INodeProperties[] = [
		{
			displayName: 'Apify API Token',
			name: 'apiToken',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			description:
				'Your Apify API token, from Apify Console > Settings > API & Integrations. Bos Labs tools run on Apify and are billed to your Apify account.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials?.apiToken}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://api.apify.com',
			url: '/v2/users/me',
			method: 'GET',
		},
	};
}

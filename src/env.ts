import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	PUBLIC_SUPABASE_URL: {
		public: true,
		static: true,
		schema: (value) => {
			if (!value?.trim()) {
				throw new Error('PUBLIC_SUPABASE_URL is required.');
			}
			if (!URL.canParse(value)) {
				throw new Error('PUBLIC_SUPABASE_URL must be a valid HTTP(S) URL.');
			}
			const url = new URL(value);
			if (url.protocol !== 'http:' && url.protocol !== 'https:') {
				throw new Error('PUBLIC_SUPABASE_URL must use the http or https protocol.');
			}
			return value;
		}
	},
	PUBLIC_SUPABASE_PUBLISHABLE_KEY: {
		public: true,
		static: true,
		schema: (value) => {
			if (!value?.trim()) {
				throw new Error('PUBLIC_SUPABASE_PUBLISHABLE_KEY is required and must be non-empty.');
			}
			return value;
		}
	}
});

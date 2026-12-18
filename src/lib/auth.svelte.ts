import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '#lib/supabase.js';

export const authState = $state({
	session: null as Session | null,
	user: null as User | null,
	ready: false
});

let initialization: Promise<void> | null = null;

export function initializeAuth(): Promise<void> {
	if (initialization) return initialization;
	initialization = (async () => {
		supabase.auth.onAuthStateChange((_event, session) => {
			authState.session = session;
			authState.user = session?.user ?? null;
			authState.ready = true;
		});
		const { data, error } = await supabase.auth.getSession();
		if (error) throw error;
		authState.session = data.session;
		authState.user = data.session?.user ?? null;
		authState.ready = true;
	})();
	return initialization;
}

<script lang="ts">
	import { supabase } from '#lib/supabase.js';

	let mode = $state<'sign-in' | 'sign-up'>('sign-in');
	let email = $state('');
	let password = $state('');
	let displayName = $state('');
	let error = $state('');
	let message = $state('');
	let busy = $state(false);

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		error = '';
		message = '';
		if (mode === 'sign-up' && !displayName.trim()) {
			error = 'Enter your name to create an account.';
			return;
		}
		busy = true;
		try {
			if (mode === 'sign-in') {
				const result = await supabase.auth.signInWithPassword({ email: email.trim(), password });
				if (result.error) throw result.error;
			} else {
				const result = await supabase.auth.signUp({
					email: email.trim(),
					password,
					options: { data: { display_name: displayName.trim() } }
				});
				if (result.error) throw result.error;
				if (!result.data.session) message = 'Check your email to confirm your account, then sign in.';
			}
		} catch (cause) {
			error = cause instanceof Error ? cause.message : 'Unable to authenticate. Please try again.';
		} finally {
			busy = false;
		}
	}
</script>

<svelte:head>
	<title>Sign in | JEE Main 2027</title>
	<meta name="description" content="Sign in to your JEE Main 2027 preparation tracker." />
</svelte:head>

<main class="safe-pt grid min-h-screen place-items-center bg-slate-50 px-4 py-10 dark:bg-slate-950">
	<div class="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900 sm:p-8">
		<a href="/" class="text-sm font-bold text-blue-700 dark:text-blue-300">JEE Main 2027</a>
		<h1 class="mt-5 text-2xl font-black">{mode === 'sign-in' ? 'Welcome back' : 'Create your account'}</h1>
		<p class="mt-2 text-sm text-slate-500 dark:text-slate-400">Track your syllabus, practice, and progress.</p>
		<div class="mt-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
			<button class:font-bold={mode === 'sign-in'} class="rounded-lg px-3 py-2 text-sm" onclick={() => { mode = 'sign-in'; error = ''; message = ''; }}>Sign in</button>
			<button class:font-bold={mode === 'sign-up'} class="rounded-lg px-3 py-2 text-sm" onclick={() => { mode = 'sign-up'; error = ''; message = ''; }}>Sign up</button>
		</div>
		<form class="mt-6 space-y-4" onsubmit={submit}>
			{#if mode === 'sign-up'}
				<label class="block text-sm font-medium">
					Display name
					<input class="mt-1.5 w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2.5 dark:border-slate-700" bind:value={displayName} autocomplete="name" required />
				</label>
			{/if}
			<label class="block text-sm font-medium">
				Email
				<input class="mt-1.5 w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2.5 dark:border-slate-700" bind:value={email} type="email" autocomplete="email" required />
			</label>
			<label class="block text-sm font-medium">
				Password
				<input class="mt-1.5 w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2.5 dark:border-slate-700" bind:value={password} type="password" autocomplete={mode === 'sign-in' ? 'current-password' : 'new-password'} minlength="6" required />
			</label>
			{#if error}<p role="alert" class="rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/50 dark:text-red-200">{error}</p>{/if}
			{#if message}<p role="status" class="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">{message}</p>{/if}
			<button class="w-full rounded-xl bg-blue-700 px-4 py-3 font-semibold text-white hover:bg-blue-800 disabled:opacity-60" type="submit" disabled={busy}>
				{busy ? 'Please wait…' : mode === 'sign-in' ? 'Sign in' : 'Create account'}
			</button>
		</form>
	</div>
</main>

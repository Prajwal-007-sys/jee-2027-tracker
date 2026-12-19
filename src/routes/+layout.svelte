<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { authState, initializeAuth } from '#lib/auth.svelte.js';
	import { SUBJECT_ORDER, SUBJECTS } from '#lib/constants.js';
	import { supabase } from '#lib/supabase.js';
	import { appStore, clearStore, initializeStore } from '#lib/store.svelte.js';
	import { testsStore } from '#lib/tests.svelte.js';
	import './layout.css';
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
	let authError = $state('');

	onMount(() => {
		void initializeAuth().catch((error: unknown) => {
			authError = error instanceof Error ? error.message : 'Unable to load your session.';
		});
	});

	$effect(() => {
		if (!authState.ready) return;
		const pathname = page.url.pathname;
		const user = authState.user;
		if (!user) {
			clearStore();
			if (pathname !== '/login') void goto('/login', { replaceState: true });
			return;
		}
		if (pathname === '/login') {
			void goto('/', { replaceState: true });
			return;
		}
		const displayName = user.user_metadata.display_name;
		void initializeStore(user.id, typeof displayName === 'string' ? displayName : undefined);
	});

	function isActive(path: string) {
		return path === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(path);
	}

	async function signOut() {
		const { error } = await supabase.auth.signOut();
		if (error) authError = error.message;
	}

	function retryStore() {
		const user = authState.user;
		if (user) void initializeStore(user.id);
	}

</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

{#if authError}
	<main class="mx-auto max-w-xl p-6 pt-16">
		<p class="text-red-700 dark:text-red-300">{authError}</p>
	</main>
{:else if !authState.ready}
	<main class="grid min-h-screen place-items-center p-6 text-slate-600 dark:text-slate-300">Loading your account…</main>
{:else if authState.user && page.url.pathname !== '/login' && !appStore.ready}
	<main class="grid min-h-screen place-items-center p-6">
		{#if appStore.error}
			<div class="max-w-md text-center">
				<p class="text-red-700 dark:text-red-300">{appStore.error}</p>
				<button class="mt-4 rounded-lg bg-blue-700 px-4 py-2 text-white" onclick={retryStore}>Retry</button>
			</div>
		{:else if appStore.seeding}
			<div class="w-full max-w-md text-center">
				<p class="text-lg font-semibold">Setting up your syllabus…</p>
				<p class="mt-2 text-sm text-slate-500 dark:text-slate-400">
					{appStore.seedProgress.phase === 'complete'
						? 'Finishing setup'
						: `Adding ${appStore.seedProgress.phase}`}
					{appStore.seedProgress.completed} / {appStore.seedProgress.total}
				</p>
				<progress class="mt-4 w-full" value={appStore.seedProgress.completed} max={appStore.seedProgress.total}></progress>
			</div>
		{:else}
			<p class="text-slate-600 dark:text-slate-300">Loading your syllabus…</p>
		{/if}
	</main>
{:else if authState.user && page.url.pathname !== '/login'}
	<div class="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
		<header class="safe-pt border-b border-slate-200 bg-white/90 px-4 pb-4 dark:border-slate-800 dark:bg-slate-900/90 md:sticky md:top-0 md:z-20">
			<div class="mx-auto flex max-w-6xl items-center justify-between gap-4 pt-3">
				<a href="/" class="text-lg font-black tracking-tight">JEE <span class="text-blue-600">2027</span></a>
				<nav class="hidden items-center gap-2 md:flex">
					<a class:font-bold={isActive('/')} class="rounded-lg px-3 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-800" href="/">Dashboard</a>
					{#each SUBJECT_ORDER as subject}
						<a class:font-bold={isActive(`/s/${subject}`)} class="rounded-lg px-3 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-800" href={`/s/${subject}`}>{SUBJECTS[subject].shortLabel}</a>
					{/each}
					<a class:font-bold={isActive('/tests')} class="rounded-lg px-3 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-800" href="/tests">Tests</a>
				</nav>
				<div class="flex items-center gap-2">
					<a href="/settings" aria-label="Settings" class="grid size-11 place-items-center rounded-lg border border-slate-300 text-xl hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800">⚙</a>
					<button class="hidden min-h-11 rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800 md:block" onclick={signOut}>Sign out</button>
				</div>
			</div>
		</header>
		<main class="mx-auto max-w-6xl px-4 pb-24 pt-6 md:pb-10 md:pt-8">
			{@render children()}
		</main>
		<nav aria-label="Main navigation" class="safe-pb fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white/95 px-1 pt-2 shadow-lg dark:border-slate-800 dark:bg-slate-900/95 md:hidden">
			<a class:font-bold={isActive('/')} class="flex min-h-11 flex-col items-center justify-center gap-1 py-1 text-[11px]" href="/">Dashboard</a>
			{#each SUBJECT_ORDER as subject}
				<a class:font-bold={isActive(`/s/${subject}`)} class="flex min-h-11 flex-col items-center justify-center gap-1 py-1 text-[11px]" href={`/s/${subject}`}>{SUBJECTS[subject].shortLabel}</a>
			{/each}
			<a class:font-bold={isActive('/tests')} class="flex min-h-11 flex-col items-center justify-center gap-1 py-1 text-[11px]" href="/tests">Tests</a>
		</nav>
		{#if appStore.toast || testsStore.toast}
			<div role="status" class="fixed bottom-20 left-1/2 z-[60] -translate-x-1/2 rounded-xl bg-slate-900 px-4 py-3 text-sm text-white shadow-xl md:bottom-6">{testsStore.toast || appStore.toast}</div>
		{/if}
	</div>
{:else}
	{@render children()}
{/if}

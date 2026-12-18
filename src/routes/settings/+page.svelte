<script lang="ts">
	import { authState } from '#lib/auth.svelte.js';
	import { appStore, resetSyllabus, updateProfile } from '#lib/store.svelte.js';
	import { supabase } from '#lib/supabase.js';

	let confirmReset = $state(false);
	let error = $state('');
	let daysLeft = $derived.by(() => {
		const date = appStore.profile?.exam_date;
		if (!date) return null;
		const target = new Date(`${date}T00:00:00`).getTime();
		return Math.ceil((target - new Date().setHours(0, 0, 0, 0)) / 86_400_000);
	});

	function changeDisplayName(value: string) {
		if (value.trim()) updateProfile({ display_name: value.trim() }, true);
	}

	async function signOut() {
		const { error: signOutError } = await supabase.auth.signOut();
		if (signOutError) error = signOutError.message;
	}

	async function reset() {
		if (await resetSyllabus()) confirmReset = false;
	}
</script>

<svelte:head>
	<title>Settings | JEE Main 2027</title>
</svelte:head>

<section class="mx-auto max-w-2xl space-y-6">
	<div>
		<p class="text-sm font-semibold text-blue-700 dark:text-blue-300">Account</p>
		<h1 class="mt-1 text-3xl font-black">Settings</h1>
	</div>
	<section class="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6">
		<div>
			<h2 class="font-bold">Profile</h2>
			<p class="mt-1 text-sm text-slate-500 dark:text-slate-400">{authState.user?.email}</p>
		</div>
		<label class="block text-sm font-medium">Display name
			<input class="mt-1.5 w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2.5 dark:border-slate-700" value={appStore.profile?.display_name ?? ''} oninput={(event) => changeDisplayName(event.currentTarget.value)} onblur={(event) => { if (!event.currentTarget.value.trim()) event.currentTarget.value = appStore.profile?.display_name ?? ''; }} placeholder="Your name" autocomplete="name" />
		</label>
		<label class="block text-sm font-medium">JEE Main exam date
			<input class="mt-1.5 w-full rounded-xl border border-slate-300 bg-transparent px-3 py-2.5 dark:border-slate-700" type="date" value={appStore.profile?.exam_date ?? ''} onchange={(event) => updateProfile({ exam_date: event.currentTarget.value || null }, true)} />
		</label>
		{#if daysLeft !== null}
			<p class="rounded-xl bg-blue-50 p-3 text-sm font-semibold text-blue-900 dark:bg-blue-950/50 dark:text-blue-100">
				{daysLeft > 0 ? `${daysLeft} days until your exam` : daysLeft === 0 ? 'Your exam is today' : `Exam date was ${Math.abs(daysLeft)} days ago`}
			</p>
		{/if}
		{#if error}<p role="alert" class="text-sm text-red-700 dark:text-red-300">{error}</p>{/if}
		<button class="rounded-xl border border-slate-300 px-4 py-2.5 font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800" onclick={signOut}>Sign out</button>
	</section>

	<section class="rounded-2xl border border-red-200 bg-white p-5 dark:border-red-950 dark:bg-slate-900 sm:p-6">
		<h2 class="font-bold text-red-800 dark:text-red-200">Reset syllabus to defaults</h2>
		<p class="mt-2 text-sm text-slate-600 dark:text-slate-300">This deletes all your chapters and cascades to topics and subtopics, then seeds the default syllabus again. All edits, custom items, and progress will be erased.</p>
		{#if confirmReset}
			<div class="mt-4 rounded-xl bg-red-50 p-4 dark:bg-red-950/40">
				<p class="text-sm font-semibold text-red-900 dark:text-red-100">This action cannot be undone. Are you sure you want to erase all syllabus data?</p>
				<div class="mt-3 flex flex-wrap gap-2">
					<button class="rounded-lg bg-red-700 px-4 py-2 font-semibold text-white" onclick={reset}>Erase all and reseed</button>
					<button class="rounded-lg border px-4 py-2" onclick={() => (confirmReset = false)}>Cancel</button>
				</div>
			</div>
		{:else}
			<button class="mt-4 rounded-xl border border-red-300 px-4 py-2.5 font-semibold text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/40" onclick={() => (confirmReset = true)}>Reset syllabus</button>
		{/if}
	</section>
</section>

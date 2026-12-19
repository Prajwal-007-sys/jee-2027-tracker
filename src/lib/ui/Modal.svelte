<script lang="ts">
	import { onDestroy } from 'svelte';
	import { modalStack, closeModal, closeTopModal } from '#lib/ui/modals.svelte.js';
	import type { Snippet } from 'svelte';

	let { id, title, children, footer, onclose }: {
		id: string;
		title: string;
		children: Snippet;
		footer?: Snippet;
		onclose?: () => void;
	} = $props();
	let entry = $derived(modalStack.find((item) => item.id === id));
	let top = $derived(modalStack.at(-1)?.id === id);
	let open = $derived(entry !== undefined);
	let previousOverflow = '';

	function keydown(event: KeyboardEvent) {
		if (event.key === 'Escape' && top) {
			event.preventDefault();
			if (closeTopModal()) onclose?.();
		}
	}

	function dismiss() {
		if (closeModal(id)) onclose?.();
	}

	$effect(() => {
		if (open && typeof document !== 'undefined') {
			previousOverflow = document.body.style.overflow;
			document.body.style.overflow = 'hidden';
		} else if (typeof document !== 'undefined') {
			document.body.style.overflow = previousOverflow;
		}
	});

	onDestroy(() => {
		if (typeof document !== 'undefined') document.body.style.overflow = previousOverflow;
	});
</script>

<svelte:window onkeydown={keydown} />

{#if open}
	<div class="fixed inset-0 flex items-stretch justify-center bg-slate-950/60 md:items-center md:p-6" style={`z-index:${50 + modalStack.findIndex((item) => item.id === id)}`} role="presentation" onclick={(event) => { if (event.target === event.currentTarget && top) dismiss(); }}>
		<dialog open aria-modal="true" aria-labelledby={`${id}-title`} class="m-0 flex max-h-dvh min-h-0 w-full max-w-none flex-col bg-white p-0 shadow-2xl dark:bg-slate-900 md:my-auto md:max-h-[min(90dvh,56rem)] md:max-w-4xl md:rounded-2xl">
			<header class="safe-pt sticky top-0 z-10 flex shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 pb-3 pt-3 dark:border-slate-800 dark:bg-slate-900 md:rounded-t-2xl md:px-6">
				<h2 id={`${id}-title`} class="text-lg font-bold">{entry?.title ?? title}</h2>
				<button class="grid size-11 shrink-0 place-items-center rounded-full text-2xl hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Close dialog" onclick={dismiss}>×</button>
			</header>
			<div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 md:px-6">{@render children()}</div>
			{#if footer}
				<footer class="safe-pb sticky bottom-0 shrink-0 border-t border-slate-200 bg-white px-4 pb-3 pt-3 dark:border-slate-800 dark:bg-slate-900 md:rounded-b-2xl md:px-6">{@render footer()}</footer>
			{/if}
		</dialog>
	</div>
{/if}

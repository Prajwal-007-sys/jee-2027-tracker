export type ModalEntry = { id: string; title: string };

export const modalStack = $state<ModalEntry[]>([]);

export function openModal(id: string, title: string) {
	const existing = modalStack.findIndex((entry) => entry.id === id);
	if (existing >= 0) modalStack.splice(existing, 1);
	modalStack.push({ id, title });
}

export function closeModal(id: string): boolean {
	const index = modalStack.findIndex((entry) => entry.id === id);
	if (index < 0) return false;
	modalStack.splice(index, 1);
	return true;
}

export function closeTopModal(): boolean {
	if (!modalStack.length) return false;
	modalStack.pop();
	return true;
}

export function clearModals() {
	modalStack.length = 0;
}

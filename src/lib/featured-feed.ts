import type { ShowcaseProduct } from './types';

const MAX_SLOTS = 6;

export class FeaturedFeed {
	private readonly items: ShowcaseProduct[];
	private slots: ShowcaseProduct[];
	private cursor: number;
	private slotIndex = 0;

	constructor(items: ShowcaseProduct[]) {
		this.items = items;
		this.slots = items.slice(0, MAX_SLOTS);
		this.cursor = this.slots.length;
	}

	get current(): ShowcaseProduct[] {
		return this.slots;
	}

	next(visibleCount: number): ShowcaseProduct[] {
		const count = Math.min(visibleCount, this.slots.length);
		if (count === 0 || this.items.length <= count) return this.slots;

		const index = this.slotIndex % count;
		const visibleIds = new Set(this.slots.slice(0, count).map((item) => item.id));
		for (let attempt = 0; attempt < this.items.length; attempt++) {
			const candidate = this.items[this.cursor % this.items.length];
			this.cursor++;
			if (visibleIds.has(candidate.id)) continue;

			const slots = [...this.slots];
			const hiddenIndex = slots.findIndex((item) => item.id === candidate.id);
			if (hiddenIndex !== -1) slots[hiddenIndex] = slots[index];
			slots[index] = candidate;
			this.slots = slots;
			this.slotIndex = (index + 1) % count;
			break;
		}
		return this.slots;
	}
}

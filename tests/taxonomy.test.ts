import test from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORIES, validateTaxonomy } from '../src/lib/categories.ts';
import { CATEGORY_PAGES, findCategoryPage } from '../src/lib/category-pages.ts';

test('taxonomia íntegra: sem órfãos, ciclos ou níveis fora de 1..3', () => {
	assert.deepEqual(validateTaxonomy(), []);
});

test('toda primária aprovada tem página própria (inclusive Alimentos)', () => {
	const primaries = CATEGORIES.filter(
		(category) => category.parentId === undefined && category.status === 'approved'
	);
	for (const primary of primaries) {
		assert.ok(
			findCategoryPage(primary.id),
			`primária aprovada sem página: ${primary.id} (${primary.name})`
		);
	}
	assert.equal(CATEGORY_PAGES.length, primaries.length);
});

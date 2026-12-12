import { createElement } from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { EMPTY_ITEM_LISTS, listName, type ItemLists } from '@apc/domain/lists';
import { apiUrl } from '../../../app/api';
import { loadQueue } from '../../sync/inventoryCopy';
import { useItemLists } from './useItemLists';

// What changes the lists the item form picks from: a new name is queued on the phone, so it joins its list at once,
// also away from the server, and renaming, merging and deleting go to the server, which moves the items along.

/** A vehicle brand the lists hold, to add a model under. */
const CHEVROLET = { id: '00000000-0000-4000-8000-0000000000c1', name: 'Chevrolet' };
/** A category the lists hold, to rename, merge and delete. */
const BRAKES = { id: '00000000-0000-4000-8000-0000000000f1', name: 'Freios' };
const LISTS: ItemLists = { ...EMPTY_ITEM_LISTS, categories: [BRAKES], vehicleBrands: [CHEVROLET] };

/**
 * Uses the hook, as the Inventory does, over the lists it shows.
 * @param lists The lists.
 * @returns What the hook gives.
 */
async function hook(lists = LISTS): Promise<ReturnType<typeof useItemLists>> {
  let given: ReturnType<typeof useItemLists> | undefined;
  function Probe() {
    given = useItemLists(lists);
    return null;
  }
  await ReactTestRenderer.act(async () => {
    ReactTestRenderer.create(createElement(Probe));
  });
  return given!;
}

/**
 * Answers the next call to the server.
 * @param status Its status.
 * @param body Its JSON body, none when left out.
 */
function answer(status: number, body?: unknown) {
  (fetch as jest.Mock).mockResolvedValueOnce(body === undefined ? new Response(null, { status }) : Response.json(body, { status }));
}

/**
 * Tells what the last call to the server asked.
 * @returns Its address, after the server's, and its method.
 */
function lastCall(): { path: string; method: string } {
  const [url, init] = (fetch as jest.Mock).mock.calls.at(-1) as [string, RequestInit | undefined];
  return { path: url.slice(apiUrl().length), method: init?.method ?? 'GET' };
}

beforeEach(() => (fetch as jest.Mock).mockReset());

// A model typed in on the phone is queued under its vehicle brand's name, written as the list writes it, and given
// back at once, with no call to the server.
test('Mobile: a new name is queued on the phone, under its vehicle brand', async () => {
  const { create } = await hook();

  const made = await create('vehicleModels', '  opala ', CHEVROLET.id);

  expect(made).toEqual({ id: expect.any(String), name: listName('  opala ') });
  expect(await loadQueue()).toEqual([
    expect.objectContaining({ id: made!.id, type: 'addName', kind: 'vehicleModels', name: listName('  opala '), vehicleBrand: 'Chevrolet' }),
  ]);
  expect(fetch).not.toHaveBeenCalled();
});

// Renaming, merging and deleting a name go to the server's route for its list, and say how it went: the entry
// renamed, how many items moved, whether it was deleted, or that it failed.
test('Mobile: renaming, merging and deleting a name go to the server', async () => {
  const { rename, merge, remove } = await hook();

  answer(200, { ...BRAKES, name: 'Freio' });
  expect(await rename('categories', BRAKES.id, 'Freio')).toEqual({ ...BRAKES, name: 'Freio' });
  expect(lastCall()).toEqual({ path: `/categories/${BRAKES.id}`, method: 'PATCH' });

  answer(200, { moved: 3 });
  expect(await merge('categories', BRAKES.id, CHEVROLET.id)).toBe(3);
  expect(lastCall()).toEqual({ path: `/categories/${BRAKES.id}/merge`, method: 'POST' });

  answer(204);
  expect(await remove('categories', BRAKES.id)).toBe(true);
  expect(lastCall()).toEqual({ path: `/categories/${BRAKES.id}`, method: 'DELETE' });

  answer(500);
  expect(await remove('categories', BRAKES.id)).toBe(false);
});

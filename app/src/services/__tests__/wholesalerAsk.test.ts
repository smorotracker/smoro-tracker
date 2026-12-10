jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
import AsyncStorage from '@react-native-async-storage/async-storage';
import { makeStore } from '../store';
import { answerWholesaler } from '../wholesalers';

beforeEach(() => AsyncStorage.clear());

describe('asking once about a wholesaler', () => {
  it('Yes saves it as a wholesaler place and clears the question', async () => {
    const st = makeStore(true);
    expect((await st.getWsPending()).map((a) => a.name)).toEqual(["Middy's Molendinar"]);
    expect(await answerWholesaler('demo-ws', true, true)).toBe(true);
    expect(await st.getWsPending()).toEqual([]);
    const ws = (await st.getPlaces()).filter((p) => p.kind === 'wholesaler').map((p) => p.name);
    expect(ws).toContain("Middy's Molendinar");
  });
  it('No remembers the spot and saves nothing', async () => {
    const st = makeStore(true);
    const before = (await st.getPlaces()).length;
    expect(await answerWholesaler('demo-ws', false, true)).toBe(false);
    expect(await st.getWsPending()).toEqual([]);
    expect(await st.getWsDeclined()).toHaveLength(1);
    expect((await st.getPlaces()).length).toBe(before);
  });
});

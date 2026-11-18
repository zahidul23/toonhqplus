// One district sort shared by Quick Create and ToonHQ's create-group modal.
export const DISTRICT_SORT_SETTING = 'quick-teleport-district-sort';

export type DistrictSort = { key: 'name' | 'population'; descending: boolean };
export const DEFAULT_DISTRICT_SORT: DistrictSort = { key: 'name', descending: false };

export function isDistrictSort(value: any): value is DistrictSort {
  return (value?.key === 'name' || value?.key === 'population') && typeof value.descending === 'boolean';
}

// Clicking the active sort again reverses it. Both start ascending.
export function nextDistrictSort(current: DistrictSort, key: DistrictSort['key']): DistrictSort {
  return current.key === key
    ? { key, descending: !current.descending }
    : { key, descending: false };
}

// Districts without a population reading go last in either direction.
export function sortDistricts<T extends { name: string }>(districts: T[], sort: DistrictSort, populationByDistrict: Record<string, number>): T[] {
  const direction = sort.descending ? -1 : 1;
  return [...districts].sort((a, b) => {
    if (sort.key === 'population') {
      const popA = populationByDistrict[a.name], popB = populationByDistrict[b.name];
      if (popA == null || popB == null) {
        if (popA != null) return -1;
        if (popB != null) return 1;
      } else if (popA !== popB) return (popA - popB) * direction;
      return a.name.localeCompare(b.name);
    }
    return a.name.localeCompare(b.name) * direction;
  });
}

// Populations to sort by. Districts TTR reports as anything but online are left
// out, so they sort last with the districts that have no reading at all.
export function sortablePopulations(snapshot: { populationByDistrict?: Record<string, number>; statusByDistrict?: Record<string, string> } | null | undefined): Record<string, number> {
  const status = snapshot?.statusByDistrict || {};
  return Object.fromEntries(Object.entries(snapshot?.populationByDistrict || {})
    .filter(([name]) => !status[name] || status[name] === 'online'));
}

// Population is only shown with district indicators, so only sort by it then.
export function effectiveDistrictSort(sort: DistrictSort, indicatorsEnabled: boolean): DistrictSort {
  return sort.key === 'population' && !indicatorsEnabled ? DEFAULT_DISTRICT_SORT : sort;
}

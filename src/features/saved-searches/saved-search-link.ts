export function savedSearchLink(id: string) {
  return {
    pathname: '/',
    search: new URLSearchParams({ savedSearch: id }).toString(),
  };
}

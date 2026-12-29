/** What a page gets when it can be opened with "?view=app". */
export interface PolicyPageProps {
  searchParams: Promise<{ view?: string | string[] }>;
}

/**
 * The phone app opens the policies with "?view=app". Google Play doesn't let an app lead to a page where people can pay another way,
 * so these have no menu, no log in and no links to the prices.
 */
export const isInApp = async ({ searchParams }: PolicyPageProps) => (await searchParams).view === "app";

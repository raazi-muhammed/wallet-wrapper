import { cookies } from "next/headers";
import { defaultShouldDehydrateQuery, dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query";
import { DashboardProvider } from "@/app/components/DashboardProvider";
import { DashboardShell } from "@/app/components/DashboardShell";
import { maskToken, readToken, sessionKey } from "@/lib/session";
import { queryKeys } from "@/lib/query-keys";
import { fetchAccounts, fetchCategories, fetchLabels } from "@/lib/wallet-reads";

export default async function DashboardLayout({
  sidebar,
  detail,
}: {
  sidebar: React.ReactNode;
  detail: React.ReactNode;
}) {
  // `children` (the implicit slot) is intentionally never rendered here —
  // all real UI lives in the `@sidebar`/`@detail` slots. See ./page.tsx and
  // ./default.tsx, both of which return null.
  const storedSidebarWidth = (await cookies()).get("wallet_sidebar_px")?.value;
  const token = await readToken();
  const session = token ? sessionKey(token) : "";

  // Load the accounts before sending the HTML, so the first paint has the
  // sidebar and its data instead of skeletons. Categories and labels are only
  // needed by forms and secondary pages, so they start now but stream in
  // afterwards rather than holding up the page. The layout isn't re-rendered on
  // client navigations, so this runs once per page load. A failed fetch leaves
  // it to the client query to try again.
  const queryClient = new QueryClient();
  if (token) {
    void queryClient.prefetchQuery({ queryKey: queryKeys.categories(session), queryFn: () => fetchCategories(token) });
    void queryClient.prefetchQuery({ queryKey: queryKeys.labels(session), queryFn: () => fetchLabels(token) });
    await queryClient.prefetchQuery({ queryKey: queryKeys.accounts(session), queryFn: () => fetchAccounts(token) });
  }

  const state = dehydrate(queryClient, {
    // Pending queries are sent as promises that resolve on the client.
    shouldDehydrateQuery: (query) => defaultShouldDehydrateQuery(query) || query.state.status === "pending",
  });

  return (
    <DashboardProvider session={session} maskedToken={token ? maskToken(token) : ""} storedSidebarWidth={storedSidebarWidth}>
      <HydrationBoundary state={state}>
        <DashboardShell sidebar={sidebar} detail={detail} />
      </HydrationBoundary>
    </DashboardProvider>
  );
}

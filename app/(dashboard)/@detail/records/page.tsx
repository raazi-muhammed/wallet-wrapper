import { AccountRecordsView } from "@/app/components/AccountRecordsView";

// The same view as "/", at a path of its own: on phones "/" shows the sidebar
// instead of the records (see DashboardShell).
export default function Page() {
  return <AccountRecordsView accountId={undefined} />;
}

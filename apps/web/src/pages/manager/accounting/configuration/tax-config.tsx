import { TaxConfigScreen } from "@/components/manager/accounting/configuration/TaxConfigScreen";
import { ManagerShell } from "@/components/manager/shell";

export default function ManagerAccountingTaxConfigPage() {
  return (
    <ManagerShell>
      <TaxConfigScreen />
    </ManagerShell>
  );
}

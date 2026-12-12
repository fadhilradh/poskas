import { AppShell } from '@/components/app-shell'
import { IncomeExpense } from '@/components/income-expense'

export function HomePage() {
  return (
    <AppShell>
      {() => (
        <div className="space-y-6">
          <h1 className="text-2xl font-semibold">Ringkasan</h1>
          <IncomeExpense />
        </div>
      )}
    </AppShell>
  )
}

import { formatRupiah } from '@poskas/core'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'

import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ChartContainer, ChartTooltip, type ChartConfig } from '@/components/ui/chart'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { addDays, fmtLong, fmtShort, todayWib } from '@/lib/dates'
import { supabase } from '@/lib/supabase'
import { unwrap } from '@/lib/use-action'

// Divalidasi (dataviz validate_palette): lolos CVD + kontras di latar putih.
const config = {
  income: { label: 'Pemasukan', color: '#16a34a' },
  expense: { label: 'Pengeluaran', color: '#257de0' },
} satisfies ChartConfig

type Row = { day: string; income: number; expense: number }
const RANGES = ['7', '14', '30'] as const

export function IncomeExpense() {
  const [range, setRange] = useState<(typeof RANGES)[number]>('14')
  const [view, setView] = useState<'chart' | 'table'>('chart')
  const to = todayWib()
  const from = addDays(to, -(Number(range) - 1))

  const { data, isLoading, error } = useQuery({
    queryKey: ['daily_income_expense', from, to],
    queryFn: async (): Promise<Row[]> => {
      const rows = unwrap(await supabase.rpc('daily_income_expense', { p_from: from, p_to: to })) as
        { day: string; income: number | string; expense: number | string }[]
      return rows.map((r) => ({ day: r.day, income: Number(r.income), expense: Number(r.expense) }))
    },
  })

  const total = (data ?? []).reduce(
    (t, r) => ({ income: t.income + r.income, expense: t.expense + r.expense }),
    { income: 0, expense: 0 },
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <ToggleGroup
          type="single" variant="outline" size="sm" value={range}
          onValueChange={(v) => v && setRange(v as typeof range)}
        >
          {RANGES.map((r) => (
            <ToggleGroupItem key={r} value={r}>{r} hari</ToggleGroupItem>
          ))}
        </ToggleGroup>
        <ToggleGroup
          type="single" variant="outline" size="sm" value={view} className="ml-auto"
          onValueChange={(v) => v && setView(v as typeof view)}
        >
          <ToggleGroupItem value="chart">Grafik</ToggleGroupItem>
          <ToggleGroupItem value="table">Tabel</ToggleGroupItem>
        </ToggleGroup>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Stat label="Pemasukan" value={total.income} color={config.income.color} />
        <Stat label="Pengeluaran" value={total.expense} color={config.expense.color} />
        <Stat label="Selisih" value={total.income - total.expense} valueClass={diffClass(total.income - total.expense)} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Pemasukan & pengeluaran harian</CardTitle>
          <CardAction className="flex gap-4 text-sm">
            <Legend label="Pemasukan" color={config.income.color} />
            <Legend label="Pengeluaran" color={config.expense.color} />
          </CardAction>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="h-72 animate-pulse rounded-lg bg-muted" />
          ) : error ? (
            <p className="text-sm text-destructive">Gagal memuat data.</p>
          ) : view === 'chart' ? (
            <ChartContainer config={config} className="aspect-auto h-72 w-full">
              <BarChart data={data} barGap={2} barCategoryGap="20%" margin={{ left: 4, right: 4 }}>
                <CartesianGrid vertical={false} strokeDasharray="0" />
                <XAxis
                  dataKey="day" tickLine={false} axisLine={false} tickMargin={8} minTickGap={16}
                  tickFormatter={fmtShort}
                />
                <YAxis
                  tickLine={false} axisLine={false} width={56} tickFormatter={compact} allowDecimals={false}
                  domain={[0, (max: number) => Math.max(max, 100_000)]}
                />
                <ChartTooltip cursor={{ fill: 'var(--muted)' }} content={<Tip />} />
                <Bar dataKey="income" fill="var(--color-income)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expense" fill="var(--color-expense)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ChartContainer>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tanggal</TableHead>
                  <TableHead className="text-right">Pemasukan</TableHead>
                  <TableHead className="text-right">Pengeluaran</TableHead>
                  <TableHead className="text-right">Selisih</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[...(data ?? [])].reverse().map((r) => (
                  <TableRow key={r.day}>
                    <TableCell>{fmtLong(r.day)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatRupiah(r.income)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatRupiah(r.expense)}</TableCell>
                    <TableCell className={`text-right tabular-nums ${diffClass(r.income - r.expense)}`}>{formatRupiah(r.income - r.expense)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

// Selisih minus merah, selain itu hijau.
function diffClass(n: number) {
  return n < 0 ? 'text-red-600' : 'text-green-600'
}

function Stat({ label, value, color, valueClass = '' }: { label: string; value: number; color?: string; valueClass?: string }) {
  return (
    <Card size="sm">
      <CardHeader>
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          {color && <span className="size-2.5 rounded-sm" style={{ background: color }} />}
          {label}
        </p>
        <CardTitle className={`text-2xl tabular-nums ${valueClass}`}>{formatRupiah(value)}</CardTitle>
      </CardHeader>
    </Card>
  )
}

function Legend({ label, color }: { label: string; color: string }) {
  return (
    <span className="flex items-center gap-1.5 text-muted-foreground">
      <span className="size-2.5 rounded-sm" style={{ background: color }} />
      {label}
    </span>
  )
}

function Tip({ active, payload }: { active?: boolean; payload?: { payload: Row }[] }) {
  const row = payload?.[0]?.payload
  if (!active || !row) return null
  return (
    <div className="grid min-w-44 gap-1.5 rounded-lg border bg-background px-3 py-2 text-xs shadow-md">
      <p className="font-medium">{fmtLong(row.day)}</p>
      {(['income', 'expense'] as const).map((k) => (
        <div key={k} className="flex items-center gap-2">
          <span className="size-2.5 rounded-sm" style={{ background: config[k].color }} />
          <span className="text-muted-foreground">{config[k].label}</span>
          <span className="ml-auto font-medium tabular-nums">{formatRupiah(row[k])}</span>
        </div>
      ))}
    </div>
  )
}

/** Sumbu Y ringkas: 500 rb, 1,2 jt. */
function compact(v: number): string {
  if (v >= 1_000_000) return `${(v / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt`
  if (v >= 1_000) return `${Math.round(v / 1_000)} rb`
  return String(v)
}

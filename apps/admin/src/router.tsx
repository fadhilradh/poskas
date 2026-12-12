import { createRootRoute, createRoute, createRouter, Outlet } from '@tanstack/react-router'

import { HomePage } from './routes/home'
import { LoginPage } from './routes/login'
import { UsersPage } from './routes/users'
import { ExpensesPage } from './routes/expenses'
import { ExpenseDetailPage } from './routes/expense-detail'
import { DevicesPage } from './routes/devices'

const rootRoute = createRootRoute({ component: () => <Outlet /> })

const homeRoute = createRoute({ getParentRoute: () => rootRoute, path: '/', component: HomePage })
const usersRoute = createRoute({ getParentRoute: () => rootRoute, path: '/pengguna', component: UsersPage })
const expensesRoute = createRoute({ getParentRoute: () => rootRoute, path: '/pengeluaran', component: ExpensesPage })
const expenseDetailRoute = createRoute({ getParentRoute: () => rootRoute, path: '/pengeluaran/$id', component: ExpenseDetailPage })
const devicesRoute = createRoute({ getParentRoute: () => rootRoute, path: '/hp', component: DevicesPage })
const loginRoute = createRoute({ getParentRoute: () => rootRoute, path: '/masuk', component: LoginPage })

export const router = createRouter({ routeTree: rootRoute.addChildren([homeRoute, expensesRoute, expenseDetailRoute, usersRoute, devicesRoute, loginRoute]) })

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

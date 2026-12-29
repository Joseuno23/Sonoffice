import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import AppShell from '../layouts/AppShell';
import Login from '../pages/Login';
import Dashboard from '../pages/Dashboard';
import OrdersList from '../pages/OrdersList';
import OrderDetail from '../pages/OrderDetail';
import OrderForm from '../pages/OrderForm';
import Settings from '../pages/Settings';
import SystemMenus from '../pages/SystemMenus';
import SystemRoles from '../pages/SystemRoles';
import SystemUsers from '../pages/SystemUsers';
import ComingSoon from '../pages/ComingSoon';
import CodeOfEthics from '../pages/CodeOfEthics';
import SigPolicies from '../pages/SigPolicies';
import SigScope from '../pages/SigScope';
import InternalRegulation from '../pages/InternalRegulation';
import Helpdesk from '../pages/Helpdesk';
import CostOrdersList from '../pages/CostOrdersList';
import CostOrderForm from '../pages/CostOrderForm';
import CostOrderPrint from '../pages/CostOrderPrint';
import CostOrderCompensate from '../pages/CostOrderCompensate';
import CostOrdersReport from '../pages/CostOrdersReport';
import CostOrdersCompensationReport from '../pages/CostOrdersCompensationReport';
import ExpenseOrdersReport from '../pages/ExpenseOrdersReport';
import RolePermissions from '../pages/RolePermissions';
import BudgetPlaceholder from '../pages/BudgetPlaceholder';
import ExternalProductionBudgets from '../pages/ExternalProductionBudgets';
import ExternalProductionBudgetForm from '../pages/ExternalProductionBudgetForm';
import ExternalProductionBudgetPrint from '../pages/ExternalProductionBudgetPrint';
import ExternalProductionBudgetSupport from '../pages/ExternalProductionBudgetSupport';
import InternalProductionBudgets from '../pages/InternalProductionBudgets';
import InternalProductionBudgetForm from '../pages/InternalProductionBudgetForm';
import InternalProductionBudgetPrint from '../pages/InternalProductionBudgetPrint';
import InternalProductionBudgetSupport from '../pages/InternalProductionBudgetSupport';
import AvisosBudgets from '../pages/AvisosBudgets';
import AvisosBudgetForm from '../pages/AvisosBudgetForm';
import AvisosBudgetSupport from '../pages/AvisosBudgetSupport';
import AvisosBudgetPrint from '../pages/AvisosBudgetPrint';
import ClassifiedBudgets from '../pages/ClassifiedBudgets';
import ImpresosBudgets from '../pages/ImpresosBudgets';
import ImpresosBudgetForm from '../pages/ImpresosBudgetForm';
import ImpresosBudgetPrint from '../pages/ImpresosBudgetPrint';
import ImpresosBudgetSupport from '../pages/ImpresosBudgetSupport';
import ClassifiedBudgetForm from '../pages/ClassifiedBudgetForm';
import ClassifiedBudgetSupport from '../pages/ClassifiedBudgetSupport';
import ClassifiedBudgetPrint from '../pages/ClassifiedBudgetPrint';
import RevistaBudgets from '../pages/RevistaBudgets';
import RevistaBudgetForm from '../pages/RevistaBudgetForm';
import RevistaBudgetSupport from '../pages/RevistaBudgetSupport';
import RevistaBudgetPrint from '../pages/RevistaBudgetPrint';
import ExpenseOrdersList from '../pages/ExpenseOrdersList';
import ExpenseOrderForm from '../pages/ExpenseOrderForm';
import ExpenseOrderPrint from '../pages/ExpenseOrderPrint';
import ExpenseOrderApproveBulk from '../pages/ExpenseOrderApproveBulk';

const budgetTypes = [
  { slug: 'revista', label: 'Revista' },
  { slug: 'radio', label: 'Radio' },
  { slug: 'television', label: 'Televisión' },
  { slug: 'produccion-externa', label: 'Producción Externa' },
  { slug: 'publicidad-exterior', label: 'Publicidad Exterior' },
  { slug: 'articulos-publicitarios', label: 'Artículos Publicitarios' },
];

function RequireAuth({ children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/medios/ordenes-costo/:id/imprimir"
        element={
          <RequireAuth>
            <CostOrderPrint />
          </RequireAuth>
        }
      />
      <Route
        path="/medios/ordenes-gastos/:id/imprimir"
        element={
          <RequireAuth>
            <ExpenseOrderPrint />
          </RequireAuth>
        }
      />
      <Route
        path="/medios/presupuestos/produccion-externa/:id/imprimir"
        element={
          <RequireAuth>
            <ExternalProductionBudgetPrint />
          </RequireAuth>
        }
      />
      <Route
        path="/medios/presupuestos/produccion-interna/:id/imprimir"
        element={
          <RequireAuth>
            <InternalProductionBudgetPrint />
          </RequireAuth>
        }
      />
      <Route path="/medios/presupuestos/avisos/:id/imprimir" element={<RequireAuth><AvisosBudgetPrint /></RequireAuth>} />
      <Route path="/medios/presupuestos/clasificado/:id/imprimir" element={<RequireAuth><ClassifiedBudgetPrint /></RequireAuth>} />
      <Route path="/medios/presupuestos/revista/:id/imprimir" element={<RequireAuth><RevistaBudgetPrint /></RequireAuth>} />
      <Route path="/medios/presupuestos/impreso/:id/imprimir" element={<RequireAuth><ImpresosBudgetPrint /></RequireAuth>} />
      <Route
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      >
        <Route path="/" element={<Dashboard />} />
        <Route path="/ordenes" element={<OrdersList />} />
        <Route path="/ordenes/nueva" element={<OrderForm />} />
        <Route path="/ordenes/:id" element={<OrderDetail />} />
        <Route path="/usuarios" element={<Settings />} />
        {/* Módulos del roadmap — pantalla "en construcción" */}
        <Route path="/buscador" element={<ComingSoon />} />
        <Route path="/cotizaciones" element={<ComingSoon />} />
        <Route path="/contratos" element={<ComingSoon />} />
        <Route path="/facturacion" element={<ComingSoon />} />
        <Route path="/recepcion" element={<ComingSoon />} />
        <Route path="/clientes" element={<ComingSoon />} />
        <Route path="/medios" element={<ComingSoon />} />
        <Route path="/imagenes" element={<ComingSoon />} />
        <Route path="/correspondencia" element={<ComingSoon />} />
        <Route path="/calidad" element={<ComingSoon />} />
        <Route path="/tiempos" element={<ComingSoon />} />
        <Route path="/activos" element={<ComingSoon />} />
        <Route path="/sistema" element={<ComingSoon />} />
        <Route path="/system/menus" element={<SystemMenus />} />
        <Route path="/system/roles" element={<SystemRoles />} />
        <Route path="/system/roles/permissions" element={<RolePermissions />} />
        <Route path="/system/users" element={<SystemUsers />} />
        <Route path="/helpdesk" element={<Helpdesk />} />
        <Route path="/medios/ordenes-costo/listar" element={<CostOrdersList />} />
        <Route path="/medios/ordenes-costo/compensar" element={<CostOrderCompensate />} />
        <Route path="/medios/ordenes-costo/nueva" element={<CostOrderForm />} />
        <Route path="/medios/ordenes-costo/:id/editar" element={<CostOrderForm />} />
        <Route path="/medios/ordenes-gastos/listar" element={<ExpenseOrdersList />} />
        <Route path="/medios/ordenes-gastos/aprobacion-masiva" element={<ExpenseOrderApproveBulk />} />
        <Route path="/medios/ordenes-gastos/nueva" element={<ExpenseOrderForm />} />
        <Route path="/medios/ordenes-gastos/:id/editar" element={<ExpenseOrderForm />} />
        <Route path="/medios/presupuestos/produccion-externa/listar" element={<ExternalProductionBudgets />} />
        <Route path="/medios/presupuestos/produccion-externa/nuevo" element={<ExternalProductionBudgetForm />} />
        <Route path="/medios/presupuestos/produccion-externa/:id/editar" element={<ExternalProductionBudgetForm />} />
        <Route path="/medios/presupuestos/produccion-externa/:id/soporte-pauta" element={<ExternalProductionBudgetSupport />} />
        <Route path="/medios/presupuestos/produccion-interna/listar" element={<InternalProductionBudgets />} />
        <Route path="/medios/presupuestos/produccion-interna/nuevo" element={<InternalProductionBudgetForm />} />
        <Route path="/medios/presupuestos/produccion-interna/:id/editar" element={<InternalProductionBudgetForm />} />
        <Route path="/medios/presupuestos/produccion-interna/:id/soporte-pauta" element={<InternalProductionBudgetSupport />} />
        <Route path="/medios/presupuestos/avisos/listar" element={<AvisosBudgets />} />
        <Route path="/medios/presupuestos/avisos/nuevo" element={<AvisosBudgetForm />} />
        <Route path="/medios/presupuestos/avisos/:id/editar" element={<AvisosBudgetForm />} />
        <Route path="/medios/presupuestos/avisos/:id/soporte-pauta" element={<AvisosBudgetSupport />} />
        <Route path="/medios/presupuestos/clasificado/listar" element={<ClassifiedBudgets />} />
        <Route path="/medios/presupuestos/impreso/listar" element={<ImpresosBudgets />} />
        <Route path="/medios/presupuestos/impreso/nuevo" element={<ImpresosBudgetForm />} />
        <Route path="/medios/presupuestos/impreso/:id/editar" element={<ImpresosBudgetForm />} />
        <Route path="/medios/presupuestos/impreso/:id/soportes" element={<ImpresosBudgetSupport />} />
        <Route path="/medios/presupuestos/clasificado/nuevo" element={<ClassifiedBudgetForm />} />
        <Route path="/medios/presupuestos/clasificado/:id/editar" element={<ClassifiedBudgetForm />} />
        <Route path="/medios/presupuestos/clasificado/:id/soporte-pauta" element={<ClassifiedBudgetSupport />} />
        <Route path="/medios/presupuestos/revista/listar" element={<RevistaBudgets />} />
        <Route path="/medios/presupuestos/revista/nuevo" element={<RevistaBudgetForm />} />
        <Route path="/medios/presupuestos/revista/:id/editar" element={<RevistaBudgetForm />} />
        <Route path="/medios/presupuestos/revista/:id/soporte-pauta" element={<RevistaBudgetSupport />} />
        {budgetTypes.map((budgetType) => (
          <Route key={`${budgetType.slug}-listar`} path={`/medios/presupuestos/${budgetType.slug}/listar`} element={<BudgetPlaceholder typeLabel={budgetType.label} />} />
        ))}
        <Route path="/reportes/ordenes-costo" element={<Navigate to="/reportes/ordenes-costo/general" replace />} />
        <Route path="/reportes/ordenes-costo/general" element={<CostOrdersReport />} />
        <Route path="/reportes/ordenes-costo/compensacion" element={<CostOrdersCompensationReport />} />
        <Route path="/reportes/ordenes-gasto" element={<Navigate to="/reportes/ordenes-gasto/general" replace />} />
        <Route path="/reportes/ordenes-gasto/general" element={<ExpenseOrdersReport />} />
        <Route path="/accesos-rapidos/codigo-etica-conducta" element={<CodeOfEthics />} />
        <Route path="/accesos-rapidos/politicas-sig" element={<SigPolicies />} />
        <Route path="/accesos-rapidos/alcance-sig" element={<SigScope />} />
        <Route path="/accesos-rapidos/reglamento-interno" element={<InternalRegulation />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

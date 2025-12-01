import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import DashboardLayout from './layouts/DashboardLayout';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import POS from './pages/POS';
import Payroll from './pages/Payroll';
import Advances from './pages/Advances';
import Inventory from './pages/Inventory';
import Finance from './pages/Finance';
import EmployeeManagement from './pages/EmployeeManagement';
import MenuManagement from './pages/MenuManagement';

function AppRoutes() {
  const { isAuthenticated } = useAuth();

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/*"
        element={
          <ProtectedRoute>
            <DashboardLayout>
              <Routes>
                <Route path="/" element={<POS />} />
                <Route path="employees" element={<EmployeeManagement />} />
                <Route path="menu" element={<MenuManagement />} />
                <Route path="payroll" element={<Payroll />} />
                <Route path="advances" element={<Advances />} />
                <Route path="inventory" element={<Inventory />} />
                <Route path="finance" element={<Finance />} />
              </Routes>
            </DashboardLayout>
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to={isAuthenticated ? "/" : "/login"} replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <Router>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </Router>
  );
}
import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { FiCoffee, FiDollarSign, FiUsers, FiLogOut, FiUser, FiGift, FiMenu } from 'react-icons/fi';

const SidebarItem = ({ icon: Icon, label, to, active }) => (
  <Link to={to} className={`flex items-center gap-3 p-3 rounded-lg transition-all ${active ? 'bg-zohra-blue text-white font-bold' : 'hover:bg-white/5 text-gray-400'}`}>
    <Icon className="text-xl" />
    <span>{label}</span>
  </Link>
);

export default ({ children }) => {
  const loc = useLocation();
  const navigate = useNavigate();
  const { user, logout, userRole } = useAuth();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const canAccessPayroll = userRole === 'manager' || userRole === 'owner';

  return (
    <div className="flex h-full w-full">
      <aside className="w-64 glass-panel m-2 flex flex-col p-6 rounded-xl overflow-y-auto">
        <h1 className="text-2xl font-bold text-zohra-blue mb-2 text-center">Al Zohra</h1>
        <p className="text-xs text-gray-400 text-center mb-8 capitalize">{userRole} • {user?.full_name}</p>
        <nav className="space-y-2 flex-1">
          <SidebarItem to="/" icon={FiCoffee} label="POS" active={loc.pathname === '/'} />
          <SidebarItem to="/employees" icon={FiUsers} label="Employees" active={loc.pathname === '/employees'} />
          <SidebarItem to="/menu" icon={FiMenu} label="Menu" active={loc.pathname === '/menu'} />
          {canAccessPayroll && (
            <SidebarItem to="/payroll" icon={FiUser} label="Payroll" active={loc.pathname === '/payroll'} />
          )}
          <SidebarItem to="/advances" icon={FiGift} label="Advances" active={loc.pathname === '/advances'} />
          <SidebarItem to="/inventory" icon={FiDollarSign} label="Inventory" active={loc.pathname === '/inventory'} />
          <SidebarItem to="/finance" icon={FiDollarSign} label="Financials" active={loc.pathname === '/finance'} />
        </nav>
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 w-full p-3 mt-auto rounded-lg hover:bg-red-500/20 transition text-gray-400 hover:text-red-400"
        >
          <FiLogOut />
          <span>Logout</span>
        </button>
      </aside>
      <main className="flex-1 flex flex-col overflow-hidden">{children}</main>
    </div>
  );
};
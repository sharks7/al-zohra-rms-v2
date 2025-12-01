import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { FiAlertCircle, FiPlus, FiChevronLeft, FiChevronRight } from 'react-icons/fi';

const Payroll = () => {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const { userRole } = useAuth();
  
  const currentDate = new Date();
  const [selectedMonth, setSelectedMonth] = useState(currentDate.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(currentDate.getFullYear());

  // Only manager and owner can access payroll
  const canManagePayroll = userRole === 'manager' || userRole === 'owner';

  if (!canManagePayroll) {
    return (
      <div className="h-full flex items-center justify-center p-4">
        <div className="text-center glass-panel p-8 rounded-xl max-w-md">
          <FiAlertCircle className="text-4xl text-yellow-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold mb-2">Access Restricted</h2>
          <p className="text-gray-400">Only managers and owners can access payroll management. Please contact your manager for assistance.</p>
        </div>
      </div>
    );
  }

  useEffect(() => {
    fetchPayrollData();
  }, [selectedMonth, selectedYear]);

  const fetchPayrollData = async () => {
    setLoading(true);
    try {
      const response = await axios.get('http://localhost:5000/api/payroll/monthly', {
        params: { month: selectedMonth, year: selectedYear }
      });
      setEmployees(response.data.data);
      setError('');
    } catch (err) {
      setError('Failed to load payroll data');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleAdvance = async (id, name) => {
    const amount = prompt(`Enter Advance Amount (₹) for ${name}:`);
    if (!amount || isNaN(amount) || parseFloat(amount) <= 0) return;
    
    try {
      setError('');
      setSuccessMessage('');
      await axios.post('http://localhost:5000/api/payroll/advance', { 
        employeeId: id, 
        amount: parseFloat(amount) 
      });
      setSuccessMessage(`✓ Advance of ₹${parseFloat(amount).toFixed(2)} given to ${name}`);
      fetchPayrollData();
      setTimeout(() => setSuccessMessage(''), 4000);
    } catch(e) { 
      setError(e.response?.data?.error || 'Error giving advance');
    }
  };

  const handlePayroll = async (id, name, daysWorked) => {
    if(!confirm(`Run payroll for ${name}? This will deduct active advances from their salary.`)) return;
    
    try {
      setError('');
      setSuccessMessage('');
      const res = await axios.post('http://localhost:5000/api/payroll/run', { employeeId: id });
      const { netPay, advanceDeduction, baseSalary } = res.data;
      
      setSuccessMessage(
        `✓ Payroll processed for ${name}\n` +
        `Base Salary: ₹${baseSalary.toFixed(2)}\n` +
        `Advances Deducted: ₹${advanceDeduction.toFixed(2)}\n` +
        `Net Pay: ₹${netPay.toFixed(2)}`
      );
      fetchPayrollData();
      setTimeout(() => setSuccessMessage(''), 5000);
    } catch(e) { 
      setError(e.response?.data?.error || 'Error running payroll');
    }
  };

  const handleMonthChange = (offset) => {
    let newMonth = selectedMonth + offset;
    let newYear = selectedYear;
    
    if (newMonth < 1) {
      newMonth = 12;
      newYear -= 1;
    } else if (newMonth > 12) {
      newMonth = 1;
      newYear += 1;
    }
    
    setSelectedMonth(newMonth);
    setSelectedYear(newYear);
  };

  const monthName = new Date(selectedYear, selectedMonth - 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  if (loading && employees.length === 0) {
    return (
      <div className="h-full flex items-center justify-center">
        <p className="text-gray-400">Loading payroll data...</p>
      </div>
    );
  }

  return (
    <div className="glass-panel p-8 h-full w-full rounded-xl flex flex-col overflow-hidden">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-3xl font-bold text-zohra-blue">Monthly Payroll</h2>
        
        {/* Month/Year Navigation */}
        <div className="flex items-center gap-4 glass-panel px-6 py-3 rounded-lg">
          <button
            onClick={() => handleMonthChange(-1)}
            className="p-2 hover:bg-white/10 rounded transition"
            title="Previous month"
          >
            <FiChevronLeft size={20} />
          </button>
          
          <div className="text-center min-w-[200px]">
            <p className="text-lg font-bold text-zohra-blue">{monthName}</p>
            <p className="text-xs text-gray-400">Month {selectedMonth}/{selectedYear}</p>
          </div>
          
          <button
            onClick={() => handleMonthChange(1)}
            className="p-2 hover:bg-white/10 rounded transition"
            title="Next month"
          >
            <FiChevronRight size={20} />
          </button>
        </div>
      </div>
      
      {error && (
        <div className="flex items-center gap-2 p-4 bg-red-500/20 border border-red-500 rounded-lg mb-4">
          <FiAlertCircle className="text-red-500" />
          <p className="text-red-200">{error}</p>
        </div>
      )}

      {successMessage && (
        <div className="p-4 bg-green-500/20 border border-green-500 rounded-lg mb-4">
          <p className="text-green-200 whitespace-pre-line text-sm">{successMessage}</p>
        </div>
      )}

      <div className="overflow-auto flex-1">
        <table className="w-full text-left border-collapse text-sm">
          <thead className="bg-white/5 text-gray-400 border-b border-white/10 sticky top-0">
            <tr>
              <th className="p-4 font-semibold">Name</th>
              <th className="p-4 font-semibold">Position</th>
              <th className="p-4 font-semibold text-right">Days Worked</th>
              <th className="p-4 font-semibold text-right">Base Salary</th>
              <th className="p-4 font-semibold text-right">Calculated Salary</th>
              <th className="p-4 font-semibold text-right">Advances</th>
              <th className="p-4 font-semibold text-right">Net Pay</th>
              <th className="p-4 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {employees.length === 0 ? (
              <tr>
                <td colSpan="8" className="p-4 text-center text-gray-400">
                  No employees found for this period
                </td>
              </tr>
            ) : (
              employees.map(emp => (
                <tr key={emp.id} className="border-b border-white/5 hover:bg-white/5 transition">
                  <td className="p-4 font-bold">{emp.full_name}</td>
                  <td className="p-4 text-gray-400">{emp.position}</td>
                  <td className="p-4 text-right">
                    <span className="bg-white/10 px-3 py-1 rounded">
                      {emp.days_worked || 0} days
                    </span>
                  </td>
                  <td className="p-4 text-right text-zohra-blue font-semibold">
                    ₹{parseFloat(emp.base_salary).toFixed(2)}
                  </td>
                  <td className="p-4 text-right font-semibold">
                    ₹{parseFloat(emp.calculated_salary || emp.base_salary).toFixed(2)}
                  </td>
                  <td className={`p-4 text-right font-bold ${parseFloat(emp.active_advances) > 0 ? 'text-red-400' : 'text-green-400'}`}>
                    ₹{parseFloat(emp.active_advances).toFixed(2)}
                  </td>
                  <td className="p-4 text-right text-green-300 font-bold">
                    ₹{parseFloat(emp.net_pay || emp.base_salary).toFixed(2)}
                  </td>
                  <td className="p-4 flex gap-2">
                    <button 
                      onClick={() => handleAdvance(emp.id, emp.full_name)} 
                      className="btn-secondary text-xs flex items-center gap-1 whitespace-nowrap"
                    >
                      <FiPlus size={14} /> Advance
                    </button>
                    <button 
                      onClick={() => handlePayroll(emp.id, emp.full_name, emp.days_worked)} 
                      className="btn-primary text-xs whitespace-nowrap"
                    >
                      Process
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Summary Footer */}
      {employees.length > 0 && (
        <div className="mt-4 grid grid-cols-4 gap-4 pt-4 border-t border-white/10">
          <div className="glass-panel p-4 rounded-lg text-center">
            <p className="text-gray-400 text-sm mb-2">Total Base Salary</p>
            <p className="text-2xl font-bold text-zohra-blue">
              ₹{employees.reduce((sum, e) => sum + parseFloat(e.base_salary), 0).toFixed(2)}
            </p>
          </div>
          <div className="glass-panel p-4 rounded-lg text-center">
            <p className="text-gray-400 text-sm mb-2">Total Advances</p>
            <p className="text-2xl font-bold text-red-400">
              ₹{employees.reduce((sum, e) => sum + parseFloat(e.active_advances), 0).toFixed(2)}
            </p>
          </div>
          <div className="glass-panel p-4 rounded-lg text-center">
            <p className="text-gray-400 text-sm mb-2">Total Deductions</p>
            <p className="text-2xl font-bold text-yellow-400">
              ₹{employees.reduce((sum, e) => sum + parseFloat(e.advance_deduction || 0), 0).toFixed(2)}
            </p>
          </div>
          <div className="glass-panel p-4 rounded-lg text-center">
            <p className="text-gray-400 text-sm mb-2">Total Net Pay</p>
            <p className="text-2xl font-bold text-green-400">
              ₹{employees.reduce((sum, e) => sum + parseFloat(e.net_pay || e.base_salary), 0).toFixed(2)}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default Payroll;

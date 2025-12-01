import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { FiAlertCircle, FiCheckCircle, FiPlus, FiX, FiTrash2 } from 'react-icons/fi';

const Advances = () => {
  const [advances, setAdvances] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [filterStatus, setFilterStatus] = useState('all'); // all, active, recovered
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({ employeeId: '', amount: '' });
  const { userRole } = useAuth();

  const canManageAdvances = userRole === 'manager' || userRole === 'owner';

  const fetchAdvances = () => {
    axios.get('http://localhost:5000/api/payroll/advances')
      .then(res => {
        setAdvances(res.data);
        setError('');
      })
      .catch(err => {
        setError('Failed to load advances');
        console.error(err);
      });
  };

  const fetchEmployees = () => {
    axios.get('http://localhost:5000/api/employees')
      .then(res => {
        setEmployees(res.data);
      })
      .catch(err => {
        console.error('Failed to load employees:', err);
      });
  };

  useEffect(() => {
    setLoading(true);
    Promise.all([
      fetchAdvances(),
      fetchEmployees()
    ]).finally(() => setLoading(false));
  }, []);

  const handleAddAdvance = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    if (!formData.employeeId || !formData.amount) {
      setError('All fields are required');
      return;
    }

    if (parseFloat(formData.amount) <= 0) {
      setError('Amount must be greater than 0');
      return;
    }

    try {
      await axios.post('http://localhost:5000/api/payroll/advance', {
        employeeId: parseInt(formData.employeeId),
        amount: parseFloat(formData.amount)
      });

      const empName = employees.find(e => e.id == formData.employeeId)?.full_name || 'Employee';
      setSuccessMessage(`✓ Advance of ₹${parseFloat(formData.amount).toFixed(2)} given to ${empName}`);
      setFormData({ employeeId: '', amount: '' });
      setShowForm(false);
      fetchAdvances();
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to add advance');
    }
  };

  const handleDeleteAdvance = async (id) => {
    if (!window.confirm('Delete this advance record? This action cannot be undone.')) return;

    try {
      await axios.delete(`http://localhost:5000/api/payroll/advances/${id}`);
      setSuccessMessage('✓ Advance deleted successfully');
      fetchAdvances();
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to delete advance');
    }
  };

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <p className="text-gray-400">Loading advances...</p>
      </div>
    );
  }

  const filteredAdvances = advances.filter(adv => {
    if (filterStatus === 'active') return !adv.is_recovered;
    if (filterStatus === 'recovered') return adv.is_recovered;
    return true;
  });

  const totalAdvances = advances.reduce((sum, adv) => sum + parseFloat(adv.amount), 0);
  const activeAdvances = advances.filter(a => !a.is_recovered).reduce((sum, adv) => sum + parseFloat(adv.amount), 0);
  const recoveredAdvances = advances.filter(a => a.is_recovered).reduce((sum, adv) => sum + parseFloat(adv.amount), 0);

  return (
    <div className="p-8 h-full w-full flex flex-col overflow-hidden bg-gradient-to-br from-midnight to-midnight/95">
      {/* Header */}
      <div className="flex justify-between items-center mb-8">
        <div>
          <h2 className="text-3xl font-bold text-zohra-blue mb-2">Salary Advances</h2>
          <p className="text-xs text-gray-400">Track and manage employee salary advances</p>
        </div>
        {canManageAdvances && (
          <button
            onClick={() => setShowForm(!showForm)}
            className="flex items-center gap-2 btn-primary"
          >
            <FiPlus /> Give Advance
          </button>
        )}
      </div>

      {/* Messages */}
      {error && (
        <div className="flex items-center gap-2 p-4 bg-red-500/20 border border-red-500 rounded-lg mb-4">
          <FiAlertCircle className="text-red-500" />
          <p className="text-red-200">{error}</p>
        </div>
      )}

      {successMessage && (
        <div className="flex items-center gap-2 p-4 bg-green-500/20 border border-green-500 rounded-lg mb-4">
          <FiCheckCircle className="text-green-500" />
          <p className="text-green-200">{successMessage}</p>
        </div>
      )}

      {/* Add Advance Form */}
      {showForm && canManageAdvances && (
        <form onSubmit={handleAddAdvance} className="glass-panel p-6 mb-6 rounded-xl space-y-4">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-xl font-bold">Give Salary Advance</h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-gray-400 hover:text-white transition"
            >
              <FiX size={24} />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Employee *</label>
              <select
                value={formData.employeeId}
                onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })}
                className="w-full px-4 py-2 bg-white/5 border border-white/10 rounded-lg text-white focus:outline-none focus:border-zohra-blue"
                required
              >
                <option value="">Select Employee</option>
                {employees.filter(e => e.status === 'active').map(emp => (
                  <option key={emp.id} value={emp.id}>
                    {emp.full_name} - {emp.position}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Amount (₹) *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={formData.amount}
                onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                className="w-full px-4 py-2 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-zohra-blue"
                placeholder="5000"
                required
              />
            </div>
          </div>

          <div className="flex gap-3 justify-end">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary"
            >
              Give Advance
            </button>
          </div>
        </form>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="glass-panel p-4 rounded-lg">
          <p className="text-gray-400 text-sm uppercase mb-2">Total Advances</p>
          <p className="text-2xl font-bold text-zohra-blue">₹{totalAdvances.toFixed(2)}</p>
        </div>
        <div className="glass-panel p-4 rounded-lg">
          <p className="text-gray-400 text-sm uppercase mb-2">Active Advances</p>
          <p className="text-2xl font-bold text-red-400">₹{activeAdvances.toFixed(2)}</p>
        </div>
        <div className="glass-panel p-4 rounded-lg">
          <p className="text-gray-400 text-sm uppercase mb-2">Recovered</p>
          <p className="text-2xl font-bold text-green-400">₹{recoveredAdvances.toFixed(2)}</p>
        </div>
      </div>

      {/* Filter Buttons */}
      <div className="flex gap-2 mb-6">
        <button
          onClick={() => setFilterStatus('all')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
            filterStatus === 'all' ? 'btn-primary' : 'btn-secondary'
          }`}
        >
          All ({advances.length})
        </button>
        <button
          onClick={() => setFilterStatus('active')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
            filterStatus === 'active' ? 'btn-primary' : 'btn-secondary'
          }`}
        >
          Active ({advances.filter(a => !a.is_recovered).length})
        </button>
        <button
          onClick={() => setFilterStatus('recovered')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
            filterStatus === 'recovered' ? 'btn-primary' : 'btn-secondary'
          }`}
        >
          Recovered ({advances.filter(a => a.is_recovered).length})
        </button>
      </div>

      {/* Advances Table */}
      <div className="glass-panel rounded-xl overflow-hidden flex-1 flex flex-col">
        <div className="overflow-auto flex-1">
          <table className="w-full text-left border-collapse">
            <thead className="bg-white/5 text-gray-400 border-b border-white/10 sticky top-0">
              <tr>
                <th className="p-4 font-semibold">Employee Name</th>
                <th className="p-4 font-semibold">Advance Amount</th>
                <th className="p-4 font-semibold">Date Given</th>
                <th className="p-4 font-semibold">Status</th>
                {canManageAdvances && <th className="p-4 font-semibold">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {filteredAdvances.length === 0 ? (
                <tr>
                  <td colSpan={canManageAdvances ? 5 : 4} className="p-4 text-center text-gray-400">
                    {filterStatus === 'all' && 'No advances found'}
                    {filterStatus === 'active' && 'No active advances'}
                    {filterStatus === 'recovered' && 'No recovered advances'}
                  </td>
                </tr>
              ) : (
                filteredAdvances.map((adv) => (
                  <tr key={adv.id} className="border-b border-white/5 hover:bg-white/5 transition">
                    <td className="p-4 font-semibold">{adv.employee_name || 'Unknown'}</td>
                    <td className="p-4 text-zohra-blue font-bold">₹{parseFloat(adv.amount).toFixed(2)}</td>
                    <td className="p-4 text-gray-400 text-sm">
                      {new Date(adv.created_at).toLocaleDateString('en-IN')}
                    </td>
                    <td className="p-4">
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-semibold ${
                          adv.is_recovered
                            ? 'bg-green-500/20 text-green-300'
                            : 'bg-red-500/20 text-red-300'
                        }`}
                      >
                        {adv.is_recovered ? 'Recovered' : 'Active'}
                      </span>
                    </td>
                    {canManageAdvances && (
                      <td className="p-4">
                        <button
                          onClick={() => handleDeleteAdvance(adv.id)}
                          className="p-2 hover:bg-red-500/20 rounded transition text-red-400"
                          title="Delete"
                        >
                          <FiTrash2 size={16} />
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Advances;
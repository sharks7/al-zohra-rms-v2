import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { FiAlertCircle } from 'react-icons/fi';

const Advances = () => {
  const [advances, setAdvances] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filterStatus, setFilterStatus] = useState('all'); // all, active, recovered
  const { userRole } = useAuth();

  const fetchAdvances = () => {
    setLoading(true);
    axios.get('http://localhost:5000/api/payroll/advances')
      .then(res => {
        setAdvances(res.data);
        setError('');
      })
      .catch(err => {
        setError('Failed to load advances');
        console.error(err);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchAdvances();
  }, []);

  const filteredAdvances = advances.filter(adv => {
    if (filterStatus === 'active') return !adv.is_recovered;
    if (filterStatus === 'recovered') return adv.is_recovered;
    return true;
  });

  const totalAdvances = advances.reduce((sum, adv) => sum + parseFloat(adv.amount), 0);
  const activeAdvances = advances.filter(a => !a.is_recovered).reduce((sum, adv) => sum + parseFloat(adv.amount), 0);
  const recoveredAdvances = advances.filter(a => a.is_recovered).reduce((sum, adv) => sum + parseFloat(adv.amount), 0);

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <p className="text-gray-400">Loading advances...</p>
      </div>
    );
  }

  return (
    <div className="glass-panel p-8 h-full w-full rounded-xl flex flex-col overflow-hidden">
      <h2 className="text-2xl font-bold mb-6 text-zohra-blue">Salary Advances Tracking</h2>

      {error && (
        <div className="flex items-center gap-2 p-4 bg-red-500/20 border border-red-500 rounded-lg mb-4">
          <FiAlertCircle className="text-red-500" />
          <p className="text-red-200">{error}</p>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-white/5 border border-white/10 rounded-lg p-4">
          <p className="text-gray-400 text-sm uppercase mb-2">Total Advances</p>
          <p className="text-2xl font-bold text-zohra-blue">₹{totalAdvances.toFixed(2)}</p>
        </div>
        <div className="bg-white/5 border border-white/10 rounded-lg p-4">
          <p className="text-gray-400 text-sm uppercase mb-2">Active Advances</p>
          <p className="text-2xl font-bold text-red-400">₹{activeAdvances.toFixed(2)}</p>
        </div>
        <div className="bg-white/5 border border-white/10 rounded-lg p-4">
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
          All
        </button>
        <button
          onClick={() => setFilterStatus('active')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
            filterStatus === 'active' ? 'btn-primary' : 'btn-secondary'
          }`}
        >
          Active Only
        </button>
        <button
          onClick={() => setFilterStatus('recovered')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
            filterStatus === 'recovered' ? 'btn-primary' : 'btn-secondary'
          }`}
        >
          Recovered Only
        </button>
      </div>

      {/* Advances Table */}
      <div className="overflow-auto flex-1">
        <table className="w-full text-left border-collapse">
          <thead className="bg-white/5 text-gray-400 border-b border-white/10 sticky top-0">
            <tr>
              <th className="p-4 font-semibold">Employee Name</th>
              <th className="p-4 font-semibold">Advance Amount</th>
              <th className="p-4 font-semibold">Date Given</th>
              <th className="p-4 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody>
            {filteredAdvances.length === 0 ? (
              <tr>
                <td colSpan="4" className="p-4 text-center text-gray-400">
                  {filterStatus === 'all' && 'No advances found'}
                  {filterStatus === 'active' && 'No active advances'}
                  {filterStatus === 'recovered' && 'No recovered advances'}
                </td>
              </tr>
            ) : (
              filteredAdvances.map((adv, idx) => (
                <tr key={adv.id || idx} className="border-b border-white/5 hover:bg-white/5 transition">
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
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default Advances;

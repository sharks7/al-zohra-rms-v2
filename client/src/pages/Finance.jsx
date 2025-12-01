import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { FiChevronLeft, FiChevronRight } from 'react-icons/fi';

const FinanceCard = ({ title, value, color }) => (
    <div className="glass-panel p-6 rounded-xl">
      <h3 className="text-gray-400 text-sm uppercase font-semibold">{title}</h3>
      <p className={`text-3xl font-bold mt-2 ${color}`}>₹{value.toFixed(2)}</p>
    </div>
);

const Finance = () => {
  const currentDate = new Date();
  const [selectedMonth, setSelectedMonth] = useState(currentDate.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(currentDate.getFullYear());
  const [data, setData] = useState({ revenue: 0, expenses: 0, profit: 0 });
  const [loading, setLoading] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(new Date().toLocaleTimeString('en-IN'));

  useEffect(() => {
    fetchFinanceData();
  }, [selectedMonth, selectedYear]);

  const fetchFinanceData = async () => {
    setLoading(true);
    try {
      const response = await axios.get('http://localhost:5000/api/finance/pnl', {
        params: { month: selectedMonth, year: selectedYear }
      });
      setData(response.data);
      setLastUpdate(new Date().toLocaleTimeString('en-IN'));
    } catch (err) {
      console.error('Failed to load finance data:', err);
    } finally {
      setLoading(false);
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

  return (
    <div className="p-8 h-full w-full overflow-auto flex flex-col">
      <div className="flex justify-between items-center mb-8">
        <h2 className="text-3xl font-bold text-zohra-blue">Profit & Loss Statement</h2>
        
        {/* Month/Year Navigation */}
        <div className="flex items-center gap-4 glass-panel px-6 py-3 rounded-lg">
          <button
            onClick={() => handleMonthChange(-1)}
            className="p-2 hover:bg-white/10 rounded transition"
            title="Previous month"
          >
            <FiChevronLeft size={20} />
          </button>
          
          <div className="text-center min-w-[180px]">
            <p className="text-lg font-bold text-zohra-blue">{monthName}</p>
            <p className="text-xs text-gray-400">Period {selectedMonth}/{selectedYear}</p>
          </div>
          
          <button
            onClick={() => handleMonthChange(1)}
            className="p-2 hover:bg-white/10 rounded transition"
            title="Next month"
          >
            <FiChevronRight size={20} />
          </button>
        </div>
        
        <p className="text-xs text-gray-400">Updated: {lastUpdate}</p>
      </div>
      
      <div className="grid grid-cols-3 gap-6 mb-8">
        <FinanceCard 
          title="Total Revenue" 
          value={data.revenue} 
          color="text-green-400" 
        />
        <FinanceCard 
          title="Total Expenses & COGS" 
          value={data.expenses} 
          color="text-red-400" 
        />
        <FinanceCard 
          title="Net Profit" 
          value={data.profit} 
          color={data.profit >= 0 ? "text-zohra-blue" : "text-red-400"}
        />
      </div>

      <div className="glass-panel p-6 rounded-xl">
        <h3 className="text-lg font-bold mb-6 text-white">Financial Summary</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Revenue Details */}
          <div className="border-r border-white/10 pr-8">
            <h4 className="text-sm uppercase font-semibold text-gray-400 mb-4">Revenue</h4>
            <div className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-gray-300">Sales Revenue:</span>
                <span className="text-green-400 font-bold">₹{data.revenue.toFixed(2)}</span>
              </div>
              <div className="mt-4 pt-4 border-t border-white/10">
                <p className="text-gray-400 text-xs mb-2">All income generated from sales this period</p>
              </div>
            </div>
          </div>

          {/* Expenses Details */}
          <div className="border-r border-white/10 pr-8">
            <h4 className="text-sm uppercase font-semibold text-gray-400 mb-4">Expenses</h4>
            <div className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-gray-300">COGS & Salaries:</span>
                <span className="text-red-400 font-bold">₹{data.expenses.toFixed(2)}</span>
              </div>
              <div className="mt-4 pt-4 border-t border-white/10">
                <p className="text-gray-400 text-xs mb-2">Cost of goods sold & operational expenses</p>
              </div>
            </div>
          </div>

          {/* Profit Summary */}
          <div>
            <h4 className="text-sm uppercase font-semibold text-gray-400 mb-4">Bottom Line</h4>
            <div className="bg-white/5 p-4 rounded-lg">
              <div className="flex justify-between mb-2">
                <span className="text-gray-300">Revenue:</span>
                <span className="text-green-400 font-bold">+₹{data.revenue.toFixed(2)}</span>
              </div>
              <div className="flex justify-between mb-4 pb-4 border-b border-white/10">
                <span className="text-gray-300">Expenses:</span>
                <span className="text-red-400 font-bold">-₹{data.expenses.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-lg">
                <span className="font-semibold text-white">Net Profit:</span>
                <span className={`font-bold ${data.profit >= 0 ? 'text-zohra-blue' : 'text-red-400'}`}>
                  ₹{data.profit.toFixed(2)}
                </span>
              </div>
              {data.profit >= 0 && (
                <p className="text-xs text-green-400 mt-3">✓ Profitable period</p>
              )}
              {data.profit < 0 && (
                <p className="text-xs text-red-400 mt-3">⚠ Operating at a loss</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
export default Finance;
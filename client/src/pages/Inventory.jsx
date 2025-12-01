import React, { useState, useEffect } from 'react';
import axios from 'axios';

const Inventory = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axios.get('http://localhost:5000/api/inventory')
      .then(res => {
        setItems(res.data);
        setLoading(false);
      })
      .catch(err => {
        console.error('Failed to load inventory:', err);
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <p className="text-gray-400">Loading inventory...</p>
      </div>
    );
  }

  return (
    <div className="glass-panel p-8 h-full w-full rounded-xl flex flex-col overflow-hidden">
        <h2 className="text-2xl font-bold mb-6 text-zohra-blue">Inventory Management</h2>
        <div className="overflow-auto flex-1">
          <table className="w-full text-left border-collapse">
            <thead className="bg-white/5 text-gray-400 border-b border-white/10 sticky top-0">
              <tr>
                <th className="p-4 font-semibold">Item Name</th>
                <th className="p-4 font-semibold">Stock Quantity</th>
                <th className="p-4 font-semibold">Unit</th>
                <th className="p-4 font-semibold">Unit Cost</th>
                <th className="p-4 font-semibold">Total Value</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td colSpan="5" className="p-4 text-center text-gray-400">No inventory items</td>
                </tr>
              ) : (
                items.map(item => {
                  const totalValue = parseFloat(item.stock_qty) * parseFloat(item.unit_cost);
                  const isLow = parseFloat(item.stock_qty) < 10;
                  
                  return (
                    <tr key={item.id} className="border-b border-white/5 hover:bg-white/5 transition">
                      <td className="p-4 font-semibold">{item.name}</td>
                      <td className={`p-4 font-bold ${isLow ? 'text-red-400' : 'text-green-400'}`}>
                        {parseFloat(item.stock_qty).toFixed(2)}
                      </td>
                      <td className="p-4 text-gray-400 text-sm">{item.unit}</td>
                      <td className="p-4 text-zohra-blue">₹{parseFloat(item.unit_cost).toFixed(2)}</td>
                      <td className="p-4 font-semibold">₹{totalValue.toFixed(2)}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
    </div>
  );
};
export default Inventory;
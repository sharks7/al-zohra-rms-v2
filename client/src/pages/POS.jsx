import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { FiX, FiMinus, FiPlus, FiCheckCircle, FiAlertCircle } from 'react-icons/fi';

const POS = () => {
  const [menu, setMenu] = useState([]);
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(false);
  const [menuLoading, setMenuLoading] = useState(true);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [orderId, setOrderId] = useState('');
  const [orderTime, setOrderTime] = useState('');

  useEffect(() => {
    const loadMenu = async () => {
      try {
        setMenuLoading(true);
        const response = await axios.get('http://localhost:5000/api/menu');
        setMenu(response.data);
        setErrorMessage('');
      } catch (err) {
        console.error('Failed to load menu:', err);
        setErrorMessage('Unable to load menu. Please refresh the page.');
        setMenu([]);
      } finally {
        setMenuLoading(false);
      }
    };

    loadMenu();

    // Cleanup on unmount
    return () => {
      setErrorMessage('');
      setSuccessMessage('');
    };
  }, []);

  const addToCart = (item) => {
    setCart(prev => {
      const exist = prev.find(i => i.id === item.id);
      return exist ? prev.map(i => i.id === item.id ? {...i, qty: i.qty + 1 } : i) : [...prev, {...item, qty: 1 }];
    });
  };

  const removeFromCart = (itemId) => {
    setCart(prev => prev.filter(i => i.id !== itemId));
  };

  const updateQuantity = (itemId, newQty) => {
    if (newQty <= 0) {
      removeFromCart(itemId);
    } else {
      setCart(prev => prev.map(i => i.id === itemId ? {...i, qty: newQty} : i));
    }
  };

  const clearCart = () => {
    if (cart.length > 0 && window.confirm('Clear entire cart?')) {
      setCart([]);
      setSuccessMessage('');
      setErrorMessage('');
    }
  };

  const processOrder = async () => {
    if (cart.length === 0) {
      setErrorMessage('Cart is empty!');
      return;
    }

    setLoading(true);
    setErrorMessage('');
    setSuccessMessage('');
    
    try {
      const response = await axios.post('http://localhost:5000/api/orders', { items: cart });
      const now = new Date();
      setOrderId(`#${Math.random().toString(36).substr(2, 9).toUpperCase()}`);
      setOrderTime(now.toLocaleTimeString('en-IN', { hour12: false }));
      setSuccessMessage(`✓ Order Processed & Ledger Updated!`);
      setCart([]);
      
      // Clear success message after 5 seconds
      setTimeout(() => setSuccessMessage(''), 5000);
    } catch (err) {
      setErrorMessage(err.response?.data?.error || 'Error processing order');
    } finally {
      setLoading(false);
    }
  };

  const total = cart.reduce((acc, item) => acc + (item.price * item.qty), 0);

  return (
    <div className="flex gap-4 h-full w-full overflow-hidden">
      {/* Menu Items */}
      <div className="flex-1 overflow-auto p-4">
        <h2 className="text-2xl font-bold mb-6 text-zohra-blue">Menu</h2>
        
        {errorMessage && (
          <div className="flex items-center gap-2 p-4 bg-red-500/20 border border-red-500 rounded-lg mb-6">
            <FiAlertCircle className="text-red-400" />
            <p className="text-red-200">{errorMessage}</p>
          </div>
        )}

        {menuLoading ? (
          <div className="flex items-center justify-center h-40">
            <p className="text-gray-400">Loading menu...</p>
          </div>
        ) : menu.length === 0 ? (
          <div className="flex items-center justify-center h-40">
            <p className="text-gray-400">No menu items available</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {menu.map(item => (
              <button 
                key={item.id} 
                onClick={() => addToCart(item)} 
                className="glass-panel p-4 text-left hover:scale-[1.02] transition hover:bg-white/10"
              >
                <h3 className="font-bold text-base mb-2">{item.name}</h3>
                <p className="text-xs text-gray-400 mb-2">{item.category}</p>
                <p className="text-zohra-blue font-bold text-lg">₹{item.price}</p>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Cart & Order Summary */}
      <div className="w-96 glass-panel m-4 p-6 flex flex-col rounded-xl overflow-hidden">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold">Order Summary</h2>
          {cart.length > 0 && (
            <button 
              onClick={clearCart} 
              className="text-xs btn-secondary"
            >
              Clear Cart
            </button>
          )}
        </div>

        {/* Messages */}
        {successMessage && (
          <div className="flex items-center gap-2 p-3 bg-green-500/20 border border-green-500 rounded-lg mb-4 text-sm">
            <FiCheckCircle className="text-green-400" />
            <div>
              <p className="text-green-200 font-semibold">{successMessage}</p>
              {orderId && <p className="text-green-300 text-xs">{orderId} • {orderTime}</p>}
            </div>
          </div>
        )}

        {errorMessage && cart.length > 0 && (
          <div className="flex items-center gap-2 p-3 bg-red-500/20 border border-red-500 rounded-lg mb-4 text-sm">
            <FiAlertCircle className="text-red-400" />
            <p className="text-red-200">{errorMessage}</p>
          </div>
        )}

        {/* Cart Items */}
        <div className="flex-1 overflow-auto space-y-3 mb-4 border-b border-white/10 pb-4">
          {cart.length === 0 ? (
            <p className="text-center text-gray-400 text-sm py-8">Cart is empty</p>
          ) : (
            cart.map(item => (
              <div key={item.id} className="bg-white/5 p-3 rounded-lg">
                <div className="flex justify-between items-start mb-2">
                  <div className="flex-1">
                    <p className="font-semibold text-sm">{item.name}</p>
                    <p className="text-gray-400 text-xs">{item.category}</p>
                  </div>
                  <button 
                    onClick={() => removeFromCart(item.id)}
                    className="text-red-400 hover:text-red-300 transition"
                  >
                    <FiX size={18} />
                  </button>
                </div>
                
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <button 
                      onClick={() => updateQuantity(item.id, item.qty - 1)}
                      className="p-1 hover:bg-white/10 rounded transition"
                    >
                      <FiMinus size={14} />
                    </button>
                    <span className="w-6 text-center font-bold">{item.qty}</span>
                    <button 
                      onClick={() => updateQuantity(item.id, item.qty + 1)}
                      className="p-1 hover:bg-white/10 rounded transition"
                    >
                      <FiPlus size={14} />
                    </button>
                  </div>
                  <p className="text-zohra-blue font-bold">₹{(item.price * item.qty).toFixed(2)}</p>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Total and Payment */}
        {cart.length > 0 && (
          <div className="space-y-4">
            <div className="bg-white/5 p-4 rounded-lg">
              <div className="flex justify-between mb-3">
                <span className="text-gray-400">Subtotal:</span>
                <span>₹{total.toFixed(2)}</span>
              </div>
              <div className="border-t border-white/10 pt-3">
                <div className="flex justify-between text-xl font-bold">
                  <span>Total</span>
                  <span className="text-zohra-blue">₹{total.toFixed(2)}</span>
                </div>
              </div>
            </div>
            
            <button 
              onClick={processOrder} 
              disabled={loading || cart.length === 0}
              className="w-full btn-primary disabled:opacity-50 disabled:cursor-not-allowed py-3 font-bold"
            >
              {loading ? 'Processing...' : 'PAY NOW'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
export default POS;
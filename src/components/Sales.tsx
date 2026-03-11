import { useState, useEffect, FormEvent, ChangeEvent } from 'react';
import { User, Product, Client, Sale, Payment } from '../types';
import { Plus, Search, ShoppingCart, CheckCircle2, AlertCircle, Info, History, CreditCard, Banknote, Smartphone, Calendar, Clock, Printer, Download } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { BANGLADESH_BANKS, MFS_PROVIDERS } from '../constants';
import { downloadCSV } from '../utils/export';

interface SalesProps {
  user: User;
}

export default function Sales({ user }: SalesProps) {
  const [sales, setSales] = useState<Sale[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);
  const [salePayments, setSalePayments] = useState<Payment[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFilter, setDateFilter] = useState({
    start: '',
    end: ''
  });

  const [newSale, setNewSale] = useState({
    client_id: '',
    product_id: '',
    quantity: '',
    unit: 'Drum',
    sale_price: '',
    paid_amount: '',
    is_special_discount: false,
    sale_date: new Date().toISOString().split('T')[0],
    payment_method: 'cash',
    reference_no: '',
    provider_name: ''
  });

  const [newPayment, setNewPayment] = useState({
    amount: '',
    payment_method: 'cash',
    payment_date: new Date().toISOString().split('T')[0],
    payment_time: new Date().toTimeString().slice(0, 5),
    reference_no: '',
    provider_name: ''
  });

  const fetchData = async () => {
    const [salesRes, productsRes, clientsRes] = await Promise.all([
      fetch('/api/sales', { headers: { 'x-user-id': user.id.toString() } }),
      fetch('/api/products', { headers: { 'x-user-id': user.id.toString() } }),
      fetch('/api/clients', { headers: { 'x-user-id': user.id.toString() } })
    ]);
    setSales(await salesRes.json());
    setProducts(await productsRes.json());
    setClients(await clientsRes.json());
  };

  useEffect(() => {
    fetchData();
  }, [user.id]);

  const convertToDrums = (qty: number, unit: string) => {
    switch (unit) {
      case 'Drum': return qty;
      case 'Kg': return qty / 25;
      case 'Gram': return qty / 25000;
      case 'ml': return qty / 25000; // Simplified 1ml = 1g
      default: return qty;
    }
  };

  const qtyDrums = convertToDrums(parseFloat(newSale.quantity || '0'), newSale.unit);
  const selectedProduct = products.find(p => p.id === parseInt(newSale.product_id));
  const isInsufficientStock = selectedProduct ? qtyDrums > (selectedProduct as any).quantity_drums : false;

  const handleAddSale = async (e: FormEvent) => {
    e.preventDefault();
    if (isInsufficientStock) {
      alert("Insufficient stock! Please reduce quantity.");
      return;
    }
    
    const res = await fetch('/api/sales', {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'x-user-id': user.id.toString()
      },
      body: JSON.stringify({
        client_id: parseInt(newSale.client_id),
        product_id: parseInt(newSale.product_id),
        quantity_drums: qtyDrums,
        sale_price: parseFloat(newSale.sale_price),
        paid_amount: parseFloat(newSale.paid_amount || '0'),
        is_special_discount: newSale.is_special_discount,
        sale_date: newSale.sale_date,
        payment_method: newSale.payment_method,
        reference_no: newSale.reference_no,
        provider_name: newSale.provider_name
      }),
    });

    if (res.ok) {
      setIsModalOpen(false);
      setNewSale({ 
        client_id: '', 
        product_id: '', 
        quantity: '', 
        unit: 'Drum', 
        sale_price: '', 
        paid_amount: '', 
        is_special_discount: false,
        sale_date: new Date().toISOString().split('T')[0],
        payment_method: 'cash',
        reference_no: '',
        provider_name: ''
      });
      fetchData();
    } else {
      const err = await res.json();
      alert(err.error || 'Failed to add sale');
    }
  };

  const handleAddPayment = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedSale) return;

    const res = await fetch('/api/payments', {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'x-user-id': user.id.toString()
      },
      body: JSON.stringify({
        sale_id: selectedSale.id,
        amount: parseFloat(newPayment.amount),
        payment_method: newPayment.payment_method,
        payment_date: `${newPayment.payment_date}T${newPayment.payment_time}:00`,
        reference_no: newPayment.reference_no,
        provider_name: newPayment.provider_name
      }),
    });

    if (res.ok) {
      setNewPayment({
        amount: '',
        payment_method: 'cash',
        payment_date: new Date().toISOString().split('T')[0],
        payment_time: new Date().toTimeString().slice(0, 5),
        reference_no: '',
        provider_name: ''
      });
      // Refresh payments and sales
      const paymentsRes = await fetch(`/api/payments/${selectedSale.id}`, { headers: { 'x-user-id': user.id.toString() } });
      setSalePayments(await paymentsRes.json());
      fetchData();
    } else {
      const err = await res.json();
      alert(err.error || 'Failed to add payment');
    }
  };

  const openPaymentHistory = async (sale: Sale) => {
    setSelectedSale(sale);
    setIsPaymentModalOpen(true);
    const res = await fetch(`/api/payments/${sale.id}`, { headers: { 'x-user-id': user.id.toString() } });
    setSalePayments(await res.json());
  };

  const filteredSales = sales.filter(s => {
    const matchesSearch = s.client_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         s.product_name.toLowerCase().includes(searchTerm.toLowerCase());
    
    if (!matchesSearch) return false;

    if (dateFilter.start || dateFilter.end) {
      const saleDate = new Date(s.sale_date || s.created_at);
      saleDate.setHours(0, 0, 0, 0);

      if (dateFilter.start) {
        const start = new Date(dateFilter.start);
        start.setHours(0, 0, 0, 0);
        if (saleDate < start) return false;
      }

      if (dateFilter.end) {
        const end = new Date(dateFilter.end);
        end.setHours(23, 59, 59, 999);
        if (saleDate > end) return false;
      }
    }

    return true;
  });

  const handleExport = () => {
    const headers = ['Date', 'Client', 'Product', 'Qty (Drums)', 'Qty (Kg)', 'Total Bill (TK)', 'Paid (TK)', 'Due (TK)', 'Status'];
    downloadCSV(
      filteredSales,
      'Sales_Ledger',
      headers,
      (s) => {
        const total = s.sale_price * s.quantity_drums;
        const due = total - s.paid_amount;
        const status = s.is_special_discount ? 'Special' : (due <= 0 ? 'Paid' : 'Due');
        return [
          new Date(s.sale_date || s.created_at).toLocaleDateString(),
          s.client_name,
          s.product_name,
          s.quantity_drums.toFixed(2),
          (s.quantity_drums * 25).toFixed(2),
          total,
          s.paid_amount,
          s.is_special_discount ? 0 : due,
          status
        ];
      }
    );
  };

  const getPaymentIcon = (method: string) => {
    switch (method) {
      case 'cash': return <Banknote size={14} />;
      case 'bank': return <CreditCard size={14} />;
      case 'bkash': return <Smartphone size={14} />;
      default: return <Smartphone size={14} />;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4 no-print">
        <div className="flex flex-col md:flex-row gap-4 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" size={18} />
            <input
              type="text"
              placeholder="Search sales by client or product..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-white border border-stone-200 rounded-2xl py-2.5 pl-10 pr-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
            />
          </div>
          
          <div className="flex items-center gap-2 bg-white p-1.5 rounded-2xl border border-stone-200 shadow-sm">
            <div className="flex items-center gap-2 px-2">
              <Calendar size={14} className="text-stone-400" />
              <input 
                type="date" 
                value={dateFilter.start}
                onChange={(e) => setDateFilter({...dateFilter, start: e.target.value})}
                className="text-xs bg-transparent focus:outline-none text-stone-600"
                title="Start Date"
              />
            </div>
            <span className="text-stone-300">/</span>
            <div className="flex items-center gap-2 px-2">
              <input 
                type="date" 
                value={dateFilter.end}
                onChange={(e) => setDateFilter({...dateFilter, end: e.target.value})}
                className="text-xs bg-transparent focus:outline-none text-stone-600"
                title="End Date"
              />
            </div>
            {(dateFilter.start || dateFilter.end) && (
              <button 
                onClick={() => setDateFilter({ start: '', end: '' })}
                className="p-1 hover:bg-stone-100 rounded-full text-stone-400"
                title="Clear Date Filter"
              >
                <Plus className="rotate-45" size={14} />
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              try {
                window.print();
              } catch (e) {
                alert("Printing is blocked in this view. Please open the app in a-new tab to print.");
              }
            }}
            className="bg-white border border-stone-200 text-stone-600 px-4 py-2.5 rounded-2xl font-bold hover:bg-stone-50 transition-all flex items-center gap-2 no-print"
          >
            <Printer size={20} />
            <span>Print Ledger</span>
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="bg-white border border-stone-200 text-emerald-600 px-4 py-2.5 rounded-2xl font-bold hover:bg-emerald-50 transition-all flex items-center gap-2 no-print"
          >
            <Download size={20} />
            <span>Export CSV</span>
          </button>
          <button
            onClick={() => setIsModalOpen(true)}
            className="bg-emerald-500 hover:bg-emerald-400 text-white px-6 py-2.5 rounded-2xl font-bold transition-all shadow-lg shadow-emerald-500/20 flex items-center gap-2 no-print"
          >
            <Plus size={20} />
            <span>New Sale Entry</span>
          </button>
        </div>
      </div>

      {/* Print Header */}
      <div className="hidden print:block mb-8 border-b-2 border-stone-800 pb-4">
        <h1 className="text-2xl font-bold text-stone-900">Sales Ledger</h1>
        <p className="text-stone-500">Mohip Enterprise • Generated on {new Date().toLocaleString()}</p>
      </div>

      <div className="bg-white rounded-3xl border border-stone-200 shadow-sm overflow-hidden">
        <table className="w-full text-left">
          <thead>
            <tr className="bg-stone-50 text-stone-500 text-xs uppercase tracking-wider">
              <th className="px-6 py-4 font-semibold">Date & Client</th>
              <th className="px-6 py-4 font-semibold">Product & Qty</th>
              <th className="px-6 py-4 font-semibold text-right">Total (৳)</th>
              <th className="px-6 py-4 font-semibold text-right">Paid (৳)</th>
              <th className="px-6 py-4 font-semibold text-right">Due (৳)</th>
              <th className="px-6 py-4 font-semibold text-center">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {filteredSales.map((sale) => {
              const total = sale.sale_price * sale.quantity_drums;
              const due = total - sale.paid_amount;
              return (
                <tr key={sale.id} className="hover:bg-stone-50 transition-colors">
                  <td className="px-6 py-4">
                    <p className="font-semibold text-stone-800">{sale.client_name}</p>
                    <p className="text-xs text-stone-400">{new Date(sale.sale_date || sale.created_at).toLocaleDateString()}</p>
                  </td>
                  <td className="px-6 py-4">
                    <p className="text-stone-700 font-medium">{sale.product_name}</p>
                    <p className="text-xs text-stone-500">{sale.quantity_drums.toFixed(2)} Drums ({sale.quantity_drums * 25} Kg)</p>
                  </td>
                  <td className="px-6 py-4 text-right font-mono text-stone-800">
                    {total.toLocaleString()}
                  </td>
                  <td className="px-6 py-4 text-right font-mono text-emerald-600">
                    <button 
                      onClick={() => openPaymentHistory(sale)}
                      className="hover:underline flex items-center justify-end gap-1 ml-auto"
                    >
                      {sale.paid_amount.toLocaleString()}
                      <History size={12} className="text-stone-400" />
                    </button>
                  </td>
                  <td className="px-6 py-4 text-right font-mono text-red-500">
                    {sale.is_special_discount ? '0 (Discounted)' : due.toLocaleString()}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex justify-center">
                      <button onClick={() => openPaymentHistory(sale)}>
                        {sale.is_special_discount ? (
                          <span className="text-[10px] font-bold px-2 py-1 rounded-lg bg-blue-100 text-blue-700 uppercase">Special</span>
                        ) : due <= 0 ? (
                          <span className="text-[10px] font-bold px-2 py-1 rounded-lg bg-emerald-100 text-emerald-700 uppercase">Paid</span>
                        ) : (
                          <span className="text-[10px] font-bold px-2 py-1 rounded-lg bg-amber-100 text-amber-700 uppercase">Due</span>
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* New Sale Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="p-6 border-b border-stone-100 flex items-center justify-between bg-stone-50 shrink-0">
                <div className="flex items-center gap-3">
                  <button 
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="md:hidden p-2 -ml-2 text-stone-400 hover:text-stone-600"
                  >
                    <Plus className="rotate-45" size={20} />
                  </button>
                  <div className="w-10 h-10 rounded-xl bg-emerald-500 text-white flex items-center justify-center">
                    <ShoppingCart size={20} />
                  </div>
                  <h3 className="text-xl font-bold text-stone-800">New Sales Entry</h3>
                </div>
                <button onClick={() => setIsModalOpen(false)} className="text-stone-400 hover:text-stone-600">
                  <Plus className="rotate-45" size={24} />
                </button>
              </div>
              <form onSubmit={handleAddSale} className="p-8 space-y-6 overflow-y-auto">
                <div className="grid grid-cols-2 gap-6">
                  <div>
                    <label className="block text-xs font-bold text-stone-500 uppercase mb-2">Sale Date</label>
                    <input
                      type="date"
                      required
                      value={newSale.sale_date}
                      onChange={(e) => setNewSale({...newSale, sale_date: e.target.value})}
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-500 uppercase mb-2">Select Client</label>
                    <select
                      required
                      value={newSale.client_id}
                      onChange={(e) => setNewSale({...newSale, client_id: e.target.value})}
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    >
                      <option value="">Choose Client...</option>
                      {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-500 uppercase mb-2">Select Product</label>
                    <select
                      required
                      value={newSale.product_id}
                      onChange={(e) => setNewSale({...newSale, product_id: e.target.value})}
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    >
                      <option value="">Choose Product...</option>
                      {products.map(p => <option key={p.id} value={p.id}>{p.name} (Stock: {p.quantity_drums} Drums)</option>)}
                    </select>
                  </div>
                  
                  <div className="flex gap-2">
                    <div className="flex-1">
                      <label className="block text-xs font-bold text-stone-500 uppercase mb-2">Quantity</label>
                      <input
                        type="number"
                        step="any"
                        required
                        value={newSale.quantity}
                        onChange={(e) => setNewSale({...newSale, quantity: e.target.value})}
                        className="w-full bg-stone-50 border border-stone-200 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                        placeholder="0.00"
                      />
                    </div>
                    <div className="w-32">
                      <label className="block text-xs font-bold text-stone-500 uppercase mb-2">Unit</label>
                      <select
                        value={newSale.unit}
                        onChange={(e) => setNewSale({...newSale, unit: e.target.value})}
                        className="w-full bg-stone-50 border border-stone-200 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                      >
                        <option>Drum</option>
                        <option>Kg</option>
                        <option>Gram</option>
                        <option>ml</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-500 uppercase mb-2">Sale Price (per Drum)</label>
                    <input
                      type="number"
                      required
                      value={newSale.sale_price}
                      onChange={(e) => setNewSale({...newSale, sale_price: e.target.value})}
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                      placeholder="0.00"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-500 uppercase mb-2">Paid Amount (৳)</label>
                    <input
                      type="number"
                      value={newSale.paid_amount}
                      onChange={(e) => setNewSale({...newSale, paid_amount: e.target.value})}
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                      placeholder="0.00"
                    />
                  </div>

                  {parseFloat(newSale.paid_amount || '0') > 0 && (
                    <>
                      <div>
                        <label className="block text-xs font-bold text-stone-500 uppercase mb-2">Payment Method</label>
                        <select
                          value={newSale.payment_method}
                          onChange={(e) => setNewSale({...newSale, payment_method: e.target.value})}
                          className="w-full bg-stone-50 border border-stone-200 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                        >
                          <option value="cash">Cash</option>
                          <option value="bank">Bank Transfer</option>
                          <option value="bkash">bKash / MFS</option>
                          <option value="digital">Digital / Card</option>
                        </select>
                      </div>

                      {newSale.payment_method === 'bank' && (
                        <>
                          <div>
                            <label className="block text-xs font-bold text-stone-500 uppercase mb-2">Bank Name</label>
                            <select
                              required
                              value={newSale.provider_name}
                              onChange={(e) => setNewSale({...newSale, provider_name: e.target.value})}
                              className="w-full bg-stone-50 border border-stone-200 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                            >
                              <option value="">Select Bank...</option>
                              {BANGLADESH_BANKS.map(b => <option key={b} value={b}>{b}</option>)}
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-stone-500 uppercase mb-2">Account Number</label>
                            <input
                              type="text"
                              required
                              value={newSale.reference_no}
                              onChange={(e) => setNewSale({...newSale, reference_no: e.target.value})}
                              className="w-full bg-stone-50 border border-stone-200 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                              placeholder="Account No"
                            />
                          </div>
                        </>
                      )}

                      {newSale.payment_method === 'bkash' && (
                        <>
                          <div>
                            <label className="block text-xs font-bold text-stone-500 uppercase mb-2">MFS Provider</label>
                            <select
                              required
                              value={newSale.provider_name}
                              onChange={(e) => setNewSale({...newSale, provider_name: e.target.value})}
                              className="w-full bg-stone-50 border border-stone-200 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                            >
                              <option value="">Select Provider...</option>
                              {MFS_PROVIDERS.map(m => <option key={m} value={m}>{m}</option>)}
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-stone-500 uppercase mb-2">MFS Number</label>
                            <input
                              type="text"
                              required
                              value={newSale.reference_no}
                              onChange={(e) => setNewSale({...newSale, reference_no: e.target.value})}
                              className="w-full bg-stone-50 border border-stone-200 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                              placeholder="01XXXXXXXXX"
                            />
                          </div>
                        </>
                      )}

                      {newSale.payment_method === 'cash' && (
                        <div>
                          <label className="block text-xs font-bold text-stone-500 uppercase mb-2">Chalan / Receipt No</label>
                          <input
                            type="text"
                            value={newSale.reference_no}
                            onChange={(e) => setNewSale({...newSale, reference_no: e.target.value})}
                            className="w-full bg-stone-50 border border-stone-200 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                            placeholder="Optional"
                          />
                        </div>
                      )}
                    </>
                  )}

                  <div className="flex items-center gap-3 pt-8">
                    <input
                      type="checkbox"
                      id="special_discount"
                      checked={newSale.is_special_discount}
                      onChange={(e) => setNewSale({...newSale, is_special_discount: e.target.checked})}
                      className="w-5 h-5 rounded border-stone-300 text-emerald-500 focus:ring-emerald-500"
                    />
                    <label htmlFor="special_discount" className="text-sm font-semibold text-stone-700 flex items-center gap-1">
                      Special Discount / Sample
                      <Info size={14} className="text-stone-400" title="If checked, the difference between sale price and paid amount will not be counted as Due." />
                    </label>
                  </div>
                </div>

                {/* Summary Box */}
                <div className={`p-6 rounded-2xl border transition-all ${isInsufficientStock ? 'bg-red-50 border-red-200' : 'bg-stone-50 border-stone-200'}`}>
                  {isInsufficientStock && (
                    <div className="flex items-center gap-2 text-red-600 mb-4 animate-pulse">
                      <AlertCircle size={18} />
                      <span className="text-sm font-bold uppercase tracking-tight">Warning: Insufficient Stock!</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm text-stone-500">Total Bill:</span>
                    <span className="font-bold text-stone-900">৳{(parseFloat(newSale.sale_price || '0') * convertToDrums(parseFloat(newSale.quantity || '0'), newSale.unit)).toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-stone-500">Stock Deduction:</span>
                    <span className={`font-bold ${isInsufficientStock ? 'text-red-600' : 'text-emerald-600'}`}>
                      {convertToDrums(parseFloat(newSale.quantity || '0'), newSale.unit).toFixed(4)} Drums
                    </span>
                  </div>
                  {selectedProduct && (
                    <div className="flex justify-between items-center mt-2 pt-2 border-t border-stone-200/50">
                      <span className="text-xs text-stone-400">Available Stock:</span>
                      <span className="text-xs font-bold text-stone-600">{(selectedProduct as any).quantity_drums.toFixed(2)} Drums</span>
                    </div>
                  )}
                </div>

                <div className="pt-4 flex gap-4">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="flex-1 px-6 py-3 rounded-xl font-bold text-stone-600 hover:bg-stone-100 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isInsufficientStock || !newSale.client_id || !newSale.product_id || !newSale.quantity}
                    className={`flex-1 px-6 py-3 rounded-xl font-bold transition-all shadow-lg ${
                      isInsufficientStock 
                        ? 'bg-stone-300 cursor-not-allowed text-stone-500 shadow-none' 
                        : 'bg-emerald-500 hover:bg-emerald-400 text-white shadow-emerald-500/20'
                    }`}
                  >
                    Confirm Sale
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Payment History & Add Payment Modal */}
      <AnimatePresence>
        {isPaymentModalOpen && selectedSale && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="p-6 border-b border-stone-100 flex items-center justify-between bg-stone-50">
                <div className="flex items-center gap-3">
                  <button 
                    type="button"
                    onClick={() => setIsPaymentModalOpen(false)}
                    className="lg:hidden p-2 -ml-2 text-stone-400 hover:text-stone-600"
                  >
                    <Plus className="rotate-45" size={20} />
                  </button>
                  <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center">
                    <History size={20} />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-stone-800">Payment History</h3>
                    <p className="text-xs text-stone-500">Sale ID: {selectedSale.id} • Client: {selectedSale.client_name}</p>
                  </div>
                </div>
                <button onClick={() => setIsPaymentModalOpen(false)} className="text-stone-400 hover:text-stone-600">
                  <Plus className="rotate-45" size={24} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Left: History */}
                <div className="space-y-4">
                  <h4 className="text-sm font-bold text-stone-400 uppercase tracking-widest">Transaction Log</h4>
                  <div className="space-y-3">
                    {salePayments.length === 0 ? (
                      <div className="p-8 text-center bg-stone-50 rounded-2xl border border-dashed border-stone-200">
                        <p className="text-stone-400 text-sm italic">No payments recorded yet.</p>
                      </div>
                    ) : (
                      salePayments.map((payment) => (
                        <div key={payment.id} className="p-4 bg-white border border-stone-100 rounded-2xl shadow-sm flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                              payment.payment_method === 'cash' ? 'bg-emerald-100 text-emerald-600' :
                              payment.payment_method === 'bank' ? 'bg-blue-100 text-blue-600' : 'bg-purple-100 text-purple-600'
                            }`}>
                              {getPaymentIcon(payment.payment_method)}
                            </div>
                            <div>
                              <p className="font-bold text-stone-800">৳{payment.amount.toLocaleString()}</p>
                              <p className="text-[10px] text-stone-400 flex items-center gap-1">
                                <Calendar size={10} /> {new Date(payment.payment_date).toLocaleDateString()}
                                <Clock size={10} className="ml-1" /> {new Date(payment.payment_date).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-[10px] font-bold text-stone-500 uppercase">{payment.payment_method}</p>
                            <p className="text-[10px] text-stone-400">{payment.provider_name || payment.reference_no}</p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="p-6 bg-stone-900 rounded-2xl text-white">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-xs text-zinc-400">Total Bill</span>
                      <span className="font-bold">৳{(selectedSale.sale_price * selectedSale.quantity_drums).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-xs text-zinc-400">Total Paid</span>
                      <span className="font-bold text-emerald-400">৳{selectedSale.paid_amount.toLocaleString()}</span>
                    </div>
                    <div className="h-px bg-white/10 my-3" />
                    <div className="flex justify-between items-center">
                      <span className="text-xs text-zinc-400">Remaining Due</span>
                      <span className="text-xl font-bold text-amber-400">৳{(selectedSale.sale_price * selectedSale.quantity_drums - selectedSale.paid_amount).toLocaleString()}</span>
                    </div>
                  </div>
                </div>

                {/* Right: Add Payment */}
                <div className="space-y-4">
                  <h4 className="text-sm font-bold text-stone-400 uppercase tracking-widest">Add New Payment</h4>
                  <form onSubmit={handleAddPayment} className="space-y-4 bg-stone-50 p-6 rounded-2xl border border-stone-200">
                    <div>
                      <label className="block text-xs font-bold text-stone-500 uppercase mb-2">Amount (৳)</label>
                      <input
                        type="number"
                        required
                        value={newPayment.amount}
                        onChange={(e) => setNewPayment({...newPayment, amount: e.target.value})}
                        className="w-full bg-white border border-stone-200 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                        placeholder="0.00"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-stone-500 uppercase mb-2">Date</label>
                        <input
                          type="date"
                          required
                          value={newPayment.payment_date}
                          onChange={(e) => setNewPayment({...newPayment, payment_date: e.target.value})}
                          className="w-full bg-white border border-stone-200 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-stone-500 uppercase mb-2">Time</label>
                        <input
                          type="time"
                          required
                          value={newPayment.payment_time}
                          onChange={(e) => setNewPayment({...newPayment, payment_time: e.target.value})}
                          className="w-full bg-white border border-stone-200 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-stone-500 uppercase mb-2">Method</label>
                      <select
                        value={newPayment.payment_method}
                        onChange={(e) => setNewPayment({...newPayment, payment_method: e.target.value as any})}
                        className="w-full bg-white border border-stone-200 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                      >
                        <option value="cash">Cash</option>
                        <option value="bank">Bank Transfer</option>
                        <option value="bkash">bKash / MFS</option>
                        <option value="digital">Digital / Card</option>
                      </select>
                    </div>

                    {newPayment.payment_method === 'bank' && (
                      <>
                        <div>
                          <label className="block text-xs font-bold text-stone-500 uppercase mb-2">Bank Name</label>
                          <select
                            required
                            value={newPayment.provider_name}
                            onChange={(e) => setNewPayment({...newPayment, provider_name: e.target.value})}
                            className="w-full bg-white border border-stone-200 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                          >
                            <option value="">Select Bank...</option>
                            {BANGLADESH_BANKS.map(b => <option key={b} value={b}>{b}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-stone-500 uppercase mb-2">Account Number</label>
                          <input
                            type="text"
                            required
                            value={newPayment.reference_no}
                            onChange={(e) => setNewPayment({...newPayment, reference_no: e.target.value})}
                            className="w-full bg-white border border-stone-200 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                            placeholder="Account No"
                          />
                        </div>
                      </>
                    )}

                    {newPayment.payment_method === 'bkash' && (
                      <>
                        <div>
                          <label className="block text-xs font-bold text-stone-500 uppercase mb-2">MFS Provider</label>
                          <select
                            required
                            value={newPayment.provider_name}
                            onChange={(e) => setNewPayment({...newPayment, provider_name: e.target.value})}
                            className="w-full bg-white border border-stone-200 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                          >
                            <option value="">Select Provider...</option>
                            {MFS_PROVIDERS.map(m => <option key={m} value={m}>{m}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-stone-500 uppercase mb-2">MFS Number</label>
                          <input
                            type="text"
                            required
                            value={newPayment.reference_no}
                            onChange={(e) => setNewPayment({...newPayment, reference_no: e.target.value})}
                            className="w-full bg-white border border-stone-200 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                            placeholder="01XXXXXXXXX"
                          />
                        </div>
                      </>
                    )}

                    {newPayment.payment_method === 'cash' && (
                      <div>
                        <label className="block text-xs font-bold text-stone-500 uppercase mb-2">Chalan / Receipt No</label>
                        <input
                          type="text"
                          value={newPayment.reference_no}
                          onChange={(e) => setNewPayment({...newPayment, reference_no: e.target.value})}
                          className="w-full bg-white border border-stone-200 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                          placeholder="Optional"
                        />
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={parseFloat(newPayment.amount || '0') <= 0}
                      className="w-full bg-amber-500 hover:bg-amber-400 disabled:opacity-50 disabled:cursor-not-allowed text-white px-6 py-3 rounded-xl font-bold transition-all shadow-lg shadow-amber-500/20"
                    >
                      Add Payment
                    </button>
                  </form>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

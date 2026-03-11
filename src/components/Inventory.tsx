import { useState, useEffect, FormEvent } from 'react';
import { User, Product } from '../types';
import { Plus, Search, Package, Trash2, Edit3, AlertTriangle, Printer, Download } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { downloadCSV } from '../utils/export';

interface InventoryProps {
  user: User;
}

export default function Inventory({ user }: InventoryProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [newProduct, setNewProduct] = useState({
    name: '',
    type: 'Liquid',
    cost_price: '',
    initial_stock: ''
  });

  const fetchProducts = async () => {
    const res = await fetch('/api/products', { headers: { 'x-user-id': user.id.toString() } });
    const data = await res.json();
    setProducts(data);
  };

  useEffect(() => {
    fetchProducts();
  }, [user.id]);

  const handleAddProduct = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/products', {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'x-user-id': user.id.toString()
      },
      body: JSON.stringify({
        ...newProduct,
        cost_price: parseFloat(newProduct.cost_price),
        initial_stock: parseFloat(newProduct.initial_stock)
      }),
    });
    if (res.ok) {
      setIsModalOpen(false);
      setNewProduct({ name: '', type: 'Liquid', cost_price: '', initial_stock: '' });
      fetchProducts();
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this product?')) return;
    const res = await fetch(`/api/products/${id}`, {
      method: 'DELETE',
      headers: { 'x-user-id': user.id.toString() }
    });
    if (res.ok) fetchProducts();
  };

  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleExport = () => {
    const headers = ['Chemical Name', 'Type', 'Cost Price (TK)', 'Stock (Drums)', 'Stock (Kg)'];
    downloadCSV(
      filteredProducts,
      'Inventory_Stock',
      headers,
      (p) => [
        p.name,
        p.type,
        p.cost_price,
        p.quantity_drums,
        p.quantity_drums * 25
      ]
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" size={18} />
          <input
            type="text"
            placeholder="Search chemicals..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-white border border-stone-200 rounded-2xl py-2.5 pl-10 pr-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              try {
                window.print();
              } catch (e) {
                alert("Printing is blocked in this view. Please open the app in a new tab to print.");
              }
            }}
            className="bg-white border border-stone-200 text-stone-600 px-4 py-2.5 rounded-2xl font-bold hover:bg-stone-50 transition-all flex items-center gap-2 no-print"
          >
            <Printer size={20} />
            <span>Print Stock</span>
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="bg-white border border-stone-200 text-emerald-600 px-4 py-2.5 rounded-2xl font-bold hover:bg-emerald-50 transition-all flex items-center gap-2 no-print"
          >
            <Download size={20} />
            <span>Export CSV</span>
          </button>
          {user.role === 'admin' && (
            <button
              onClick={() => setIsModalOpen(true)}
              className="bg-emerald-500 hover:bg-emerald-400 text-white px-6 py-2.5 rounded-2xl font-bold transition-all shadow-lg shadow-emerald-500/20 flex items-center gap-2 no-print"
            >
              <Plus size={20} />
              <span>Add Product</span>
            </button>
          )}
        </div>
      </div>

      {/* Print Header */}
      <div className="hidden print:block mb-8 border-b-2 border-stone-800 pb-4">
        <h1 className="text-2xl font-bold text-stone-900">Inventory Stock Report</h1>
        <p className="text-stone-500">Mohip Enterprise • Generated on {new Date().toLocaleString()}</p>
      </div>

      <div className="bg-white rounded-3xl border border-stone-200 shadow-sm overflow-hidden">
        <table className="w-full text-left">
          <thead>
            <tr className="bg-stone-50 text-stone-500 text-xs uppercase tracking-wider">
              <th className="px-6 py-4 font-semibold">Chemical Name</th>
              <th className="px-6 py-4 font-semibold">Type</th>
              <th className="px-6 py-4 font-semibold text-right">Cost Price (৳)</th>
              <th className="px-6 py-4 font-semibold text-right">Current Stock</th>
              <th className="px-6 py-4 font-semibold text-center">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {filteredProducts.map((product) => (
              <tr key={product.id} className="hover:bg-stone-50 transition-colors">
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-stone-100 flex items-center justify-center text-stone-500">
                      <Package size={20} />
                    </div>
                    <span className="font-semibold text-stone-800">{product.name}</span>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <span className="text-xs font-bold px-2 py-1 rounded-lg bg-stone-100 text-stone-600 uppercase">
                    {product.type}
                  </span>
                </td>
                <td className="px-6 py-4 text-right font-mono text-stone-600">
                  {product.cost_price.toLocaleString()}
                </td>
                <td className="px-6 py-4 text-right">
                  <div className="flex flex-col items-end">
                    <span className={`font-bold ${product.quantity_drums < 5 ? 'text-red-500' : 'text-stone-800'}`}>
                      {product.quantity_drums} Drums
                    </span>
                    <span className="text-[10px] text-stone-400 uppercase">
                      ({product.quantity_drums * 25} Kg)
                    </span>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center justify-center gap-2">
                    {user.role === 'admin' ? (
                      <>
                        <button className="p-2 hover:bg-blue-50 text-blue-600 rounded-lg transition-colors" title="Edit">
                          <Edit3 size={18} />
                        </button>
                        <button 
                          onClick={() => handleDelete(product.id)}
                          className="p-2 hover:bg-red-50 text-red-600 rounded-lg transition-colors" 
                          title="Delete"
                        >
                          <Trash2 size={18} />
                        </button>
                      </>
                    ) : (
                      <span className="text-xs text-stone-400 italic">View Only</span>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add Product Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden"
            >
              <div className="p-6 border-b border-stone-100 flex items-center justify-between bg-stone-50">
                <h3 className="text-xl font-bold text-stone-800">Add New Chemical</h3>
                <button onClick={() => setIsModalOpen(false)} className="text-stone-400 hover:text-stone-600">
                  <Plus className="rotate-45" size={24} />
                </button>
              </div>
              <form onSubmit={handleAddProduct} className="p-8 space-y-6">
                <div className="grid grid-cols-2 gap-6">
                  <div className="col-span-2">
                    <label className="block text-xs font-bold text-stone-500 uppercase mb-2">Chemical Name</label>
                    <input
                      type="text"
                      required
                      value={newProduct.name}
                      onChange={(e) => setNewProduct({...newProduct, name: e.target.value})}
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                      placeholder="e.g. Meparfluthrin Liquid"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-500 uppercase mb-2">Type</label>
                    <select
                      value={newProduct.type}
                      onChange={(e) => setNewProduct({...newProduct, type: e.target.value})}
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    >
                      <option>Liquid</option>
                      <option>Semi-Solid</option>
                      <option>Full Solid</option>
                      <option>Powder</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-500 uppercase mb-2">Cost Price (per Drum)</label>
                    <input
                      type="number"
                      required
                      value={newProduct.cost_price}
                      onChange={(e) => setNewProduct({...newProduct, cost_price: e.target.value})}
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                      placeholder="0.00"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-xs font-bold text-stone-500 uppercase mb-2">Initial Stock (Drums)</label>
                    <input
                      type="number"
                      required
                      value={newProduct.initial_stock}
                      onChange={(e) => setNewProduct({...newProduct, initial_stock: e.target.value})}
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                      placeholder="1 Drum = 25 Kg"
                    />
                  </div>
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
                    className="flex-1 bg-emerald-500 hover:bg-emerald-400 text-white px-6 py-3 rounded-xl font-bold transition-all shadow-lg shadow-emerald-500/20"
                  >
                    Save Product
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

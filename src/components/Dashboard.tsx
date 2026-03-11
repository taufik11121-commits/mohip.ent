import { useState, useEffect, ChangeEvent } from 'react';
import { User, Product, Sale } from '../types';
import { TrendingUp, Package, Users, AlertCircle, ArrowUpRight, ArrowDownRight, Download, Upload, Printer } from 'lucide-react';
import { motion } from 'motion/react';

interface DashboardProps {
  user: User;
}

export default function Dashboard({ user }: DashboardProps) {
  const [stats, setStats] = useState({
    totalSales: 0,
    totalDue: 0,
    lowStock: 0,
    totalClients: 0
  });
  const [recentSales, setRecentSales] = useState<Sale[]>([]);
  const [isImporting, setIsImporting] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [salesRes, productsRes, clientsRes] = await Promise.all([
          fetch('/api/sales', { headers: { 'x-user-id': user.id.toString() } }),
          fetch('/api/products', { headers: { 'x-user-id': user.id.toString() } }),
          fetch('/api/clients', { headers: { 'x-user-id': user.id.toString() } })
        ]);

        const sales: Sale[] = await salesRes.json();
        const products: Product[] = await productsRes.json();
        const clients = await clientsRes.json();

        const totalSales = sales.reduce((acc, s) => acc + (s.sale_price * s.quantity_drums), 0);
        const totalPaid = sales.reduce((acc, s) => acc + s.paid_amount, 0);
        const lowStock = products.filter(p => p.quantity_drums < 5).length;

        setStats({
          totalSales,
          totalDue: totalSales - totalPaid,
          lowStock,
          totalClients: clients.length
        });
        setRecentSales(sales.slice(-5).reverse());
      } catch (err) {
        console.error(err);
      }
    };
    fetchData();
  }, [user.id]);

  const cards = [
    { label: 'Total Sales', value: `৳${stats.totalSales.toLocaleString()}`, icon: TrendingUp, color: 'bg-emerald-500', trend: '+12%' },
    { label: 'Total Due', value: `৳${stats.totalDue.toLocaleString()}`, icon: AlertCircle, color: 'bg-amber-500', trend: '-5%' },
    { label: 'Low Stock Items', value: stats.lowStock, icon: Package, color: 'bg-blue-500', trend: 'Critical' },
    { label: 'Active Clients', value: stats.totalClients, icon: Users, color: 'bg-purple-500', trend: '+3 new' },
  ];

  const handleImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!confirm("Warning: Importing a database will overwrite all current data. Are you sure you want to proceed?")) {
      e.target.value = '';
      return;
    }

    const formData = new FormData();
    formData.append('database', file);
    setIsImporting(true);

    try {
      const res = await fetch('/api/admin/import', {
        method: 'POST',
        headers: { 'x-user-id': user.id.toString() },
        body: formData
      });

      if (res.ok) {
        alert("✅ Database imported successfully! The page will now reload to apply changes.");
        window.location.reload();
      } else {
        const err = await res.json();
        alert("❌ " + (err.error || "Failed to import database"));
      }
    } catch (err) {
      console.error(err);
      alert("❌ An error occurred during import");
    } finally {
      setIsImporting(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-8">
      <motion.div 
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4"
      >
        <div>
          <h1 className="text-3xl font-serif italic font-bold text-stone-900">Welcome back,</h1>
          <p className="text-stone-500 mt-1">
            <span className="font-bold text-emerald-600">{user.full_name || user.username}</span> 
            {user.designation && ` • ${user.designation}`}
            {user.company && ` • ${user.company}`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            try {
              window.print();
            } catch (e) {
              alert("Printing is blocked in this view. Please open the app in a new tab to print.");
            }
          }}
          className="bg-white border border-stone-200 text-stone-600 px-4 py-2.5 rounded-2xl font-bold hover:bg-stone-50 transition-all flex items-center gap-2 no-print shadow-sm"
        >
          <Printer size={20} />
          <span>Print Summary</span>
        </button>
      </motion.div>

      {/* Print Header */}
      <div className="hidden print:block mb-8 border-b-2 border-stone-800 pb-4">
        <h1 className="text-2xl font-bold text-stone-900">Business Summary Report</h1>
        <p className="text-stone-500">Mohip Enterprise • Generated on {new Date().toLocaleString()}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {cards.map((card, i) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="bg-white p-6 rounded-3xl border border-stone-200 shadow-sm hover:shadow-md transition-shadow"
          >
            <div className="flex items-start justify-between mb-4">
              <div className={`${card.color} p-3 rounded-2xl text-white`}>
                <card.icon size={24} />
              </div>
              <span className={`text-xs font-bold px-2 py-1 rounded-full ${
                card.trend.includes('+') ? 'bg-emerald-50 text-emerald-600' : 
                card.trend === 'Critical' ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-600'
              }`}>
                {card.trend}
              </span>
            </div>
            <p className="text-stone-500 text-sm font-medium">{card.label}</p>
            <h3 className="text-2xl font-bold text-stone-900 mt-1">{card.value}</h3>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-white rounded-3xl border border-stone-200 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-stone-100 flex items-center justify-between">
            <h3 className="font-bold text-stone-800">Recent Sales Activity</h3>
            <button className="text-emerald-600 text-sm font-semibold hover:underline">View All</button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-stone-50 text-stone-500 text-xs uppercase tracking-wider">
                  <th className="px-6 py-4 font-semibold">Client</th>
                  <th className="px-6 py-4 font-semibold">Product</th>
                  <th className="px-6 py-4 font-semibold">Amount</th>
                  <th className="px-6 py-4 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {recentSales.map((sale) => (
                  <tr key={sale.id} className="hover:bg-stone-50 transition-colors">
                    <td className="px-6 py-4">
                      <p className="font-medium text-stone-800">{sale.client_name}</p>
                      <p className="text-xs text-stone-500">{new Date(sale.created_at).toLocaleDateString()}</p>
                    </td>
                    <td className="px-6 py-4 text-stone-600">{sale.product_name}</td>
                    <td className="px-6 py-4 font-mono font-medium text-stone-900">৳{(sale.sale_price * sale.quantity_drums).toLocaleString()}</td>
                    <td className="px-6 py-4">
                      <span className={`text-[10px] font-bold px-2 py-1 rounded-full uppercase tracking-tighter ${
                        sale.paid_amount >= (sale.sale_price * sale.quantity_drums) 
                          ? 'bg-emerald-100 text-emerald-700' 
                          : 'bg-amber-100 text-amber-700'
                      }`}>
                        {sale.paid_amount >= (sale.sale_price * sale.quantity_drums) ? 'Paid' : 'Due'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-zinc-900 rounded-3xl p-6 text-white shadow-xl relative overflow-hidden">
          <div className="relative z-10">
            <h3 className="text-xl font-serif italic font-bold mb-4">Quick Insights</h3>
            <div className="space-y-6">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-400">
                  <ArrowUpRight size={20} />
                </div>
                <div>
                  <p className="text-sm text-zinc-400">Top Selling</p>
                  <p className="font-bold">Meparfluthrin Liquid</p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-amber-500/20 flex items-center justify-center text-amber-400">
                  <ArrowDownRight size={20} />
                </div>
                <div>
                  <p className="text-sm text-zinc-400">Low Stock Alert</p>
                  <p className="font-bold">Soda Ash (2 Drums left)</p>
                </div>
              </div>
            </div>
            <div className="mt-8 p-4 bg-white/5 rounded-2xl border border-white/10">
              <p className="text-xs text-zinc-500 uppercase tracking-widest mb-2">System Status</p>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-sm font-medium">Database Synced</span>
              </div>
              <div className="flex flex-col gap-2">
                <button 
                  onClick={() => {
                    alert("Google Drive Sync requires API Configuration. For now, a manual backup will be downloaded.");
                    window.location.href = `/api/admin/backup?token=${user.id}`; // Simplified auth for download
                  }}
                  className="w-full bg-white/10 hover:bg-white/20 text-white text-xs font-bold py-2 rounded-lg transition-all flex items-center justify-center gap-2"
                >
                  <ArrowUpRight size={14} />
                  Sync to Google Drive
                </button>
                <button 
                  onClick={() => window.location.href = `/api/admin/backup?token=${user.id}`}
                  className="w-full bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold py-2 rounded-lg transition-all flex items-center justify-center gap-2"
                >
                  <Download size={14} />
                  Manual Export
                </button>
                {user.role === 'admin' && (
                  <div className="relative">
                    <input
                      type="file"
                      accept=".db"
                      onChange={handleImport}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                    />
                    <button 
                      disabled={isImporting}
                      className={`w-full ${isImporting ? 'bg-zinc-700' : 'bg-zinc-800 hover:bg-zinc-700'} text-white text-xs font-bold py-2 rounded-lg transition-all flex items-center justify-center gap-2`}
                    >
                      {isImporting ? (
                        <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      ) : (
                        <Upload size={14} />
                      )}
                      {isImporting ? 'Importing...' : 'Import Backup (.db)'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="absolute -bottom-20 -right-20 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl" />
        </div>
      </div>
    </div>
  );
}

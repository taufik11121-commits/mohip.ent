import { useState, useEffect } from 'react';
import { User, Sale } from '../types';
import { Download, Printer, Calendar, FileText, ChevronRight } from 'lucide-react';
import { motion } from 'motion/react';
import { downloadCSV } from '../utils/export';

interface ReportsProps {
  user: User;
}

export default function Reports({ user }: ReportsProps) {
  const [sales, setSales] = useState<Sale[]>([]);
  const [filter, setFilter] = useState('daily'); // daily, weekly, monthly, custom
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);

  useEffect(() => {
    const fetchSales = async () => {
      const res = await fetch('/api/sales', { headers: { 'x-user-id': user.id.toString() } });
      const data = await res.json();
      setSales(data);
    };
    fetchSales();
  }, [user.id]);

  const getFilteredSales = () => {
    const now = new Date();
    return sales.filter(s => {
      const saleDate = new Date(s.sale_date || s.created_at);
      saleDate.setHours(0, 0, 0, 0);
      
      const now = new Date();
      now.setHours(0, 0, 0, 0);

      if (filter === 'daily') {
        return saleDate.getTime() === now.getTime();
      } else if (filter === 'weekly') {
        const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        return saleDate >= oneWeekAgo && saleDate <= now;
      } else if (filter === 'monthly') {
        return saleDate.getMonth() === now.getMonth() && saleDate.getFullYear() === now.getFullYear();
      } else if (filter === 'custom') {
        const start = new Date(startDate);
        start.setHours(0, 0, 0, 0);
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        return saleDate >= start && saleDate <= end;
      }
      return true;
    });
  };

  const filteredSales = getFilteredSales();
  const totalRevenue = filteredSales.reduce((acc, s) => acc + (s.sale_price * s.quantity_drums), 0);
  const totalPaid = filteredSales.reduce((acc, s) => acc + s.paid_amount, 0);
  const totalDue = totalRevenue - totalPaid;

  const handlePrint = () => {
    window.print();
  };

  const handleExport = () => {
    const headers = ['Date', 'Client', 'Product', 'Total (TK)', 'Paid (TK)', 'Due (TK)'];
    downloadCSV(
      filteredSales,
      `Sales_Report_${filter}`,
      headers,
      (s) => {
        const total = s.sale_price * s.quantity_drums;
        const due = total - s.paid_amount;
        return [
          new Date(s.created_at).toLocaleDateString(),
          s.client_name,
          s.product_name,
          total,
          s.paid_amount,
          s.is_special_discount ? 0 : due
        ];
      }
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 no-print">
        <div className="space-y-4">
          <div className="flex bg-white p-1 rounded-2xl border border-stone-200 shadow-sm w-fit">
            {['daily', 'weekly', 'monthly', 'custom'].map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-6 py-2 rounded-xl text-sm font-bold transition-all capitalize ${
                  filter === f ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20' : 'text-stone-500 hover:bg-stone-50'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          {filter === 'custom' && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-3 bg-white p-4 rounded-2xl border border-stone-200 shadow-sm"
            >
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-stone-400 uppercase ml-1">From</label>
                <input 
                  type="date" 
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="bg-stone-50 border border-stone-200 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>
              <div className="pt-4 text-stone-300">
                <ChevronRight size={16} />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-stone-400 uppercase ml-1">To</label>
                <input 
                  type="date" 
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="bg-stone-50 border border-stone-200 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>
            </motion.div>
          )}
        </div>

        <div className="flex gap-3">
          <button 
            onClick={handlePrint}
            className="bg-white border border-stone-200 text-stone-700 px-6 py-2.5 rounded-2xl font-bold hover:bg-stone-50 transition-all flex items-center gap-2"
          >
            <Printer size={18} />
            <span>Print Report</span>
          </button>
          <button 
            onClick={handleExport}
            className="bg-zinc-900 text-white px-6 py-2.5 rounded-2xl font-bold hover:bg-zinc-800 transition-all flex items-center gap-2"
          >
            <Download size={18} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-8 rounded-3xl border border-stone-200 shadow-sm">
          <p className="text-stone-500 text-xs font-bold uppercase tracking-widest mb-2">Total Revenue</p>
          <h3 className="text-3xl font-bold text-stone-900">৳{totalRevenue.toLocaleString()}</h3>
          <div className="mt-4 flex items-center gap-2 text-emerald-600 text-sm font-bold">
            <TrendingUpIcon size={16} />
            <span>+14.5% from last {filter}</span>
          </div>
        </div>
        <div className="bg-white p-8 rounded-3xl border border-stone-200 shadow-sm">
          <p className="text-stone-500 text-xs font-bold uppercase tracking-widest mb-2">Total Collected</p>
          <h3 className="text-3xl font-bold text-emerald-600">৳{totalPaid.toLocaleString()}</h3>
          <div className="mt-4 w-full bg-stone-100 h-2 rounded-full overflow-hidden">
            <div 
              className="bg-emerald-500 h-full" 
              style={{ width: `${(totalPaid / totalRevenue) * 100 || 0}%` }} 
            />
          </div>
        </div>
        <div className="bg-white p-8 rounded-3xl border border-stone-200 shadow-sm">
          <p className="text-stone-500 text-xs font-bold uppercase tracking-widest mb-2">Outstanding Due</p>
          <h3 className="text-3xl font-bold text-red-500">৳{totalDue.toLocaleString()}</h3>
          <p className="mt-4 text-stone-400 text-xs italic">Requires immediate follow-up</p>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-stone-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-stone-100 flex items-center justify-between">
          <h3 className="font-bold text-stone-800 flex items-center gap-2">
            <FileText size={20} className="text-emerald-500" />
            Detailed Sales Ledger - {filter.charAt(0).toUpperCase() + filter.slice(1)}
          </h3>
          <span className="text-xs text-stone-400 font-medium">Showing {filteredSales.length} entries</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-stone-50 text-stone-500 text-xs uppercase tracking-wider">
                <th className="px-6 py-4 font-semibold">Date</th>
                <th className="px-6 py-4 font-semibold">Client</th>
                <th className="px-6 py-4 font-semibold">Product</th>
                <th className="px-6 py-4 font-semibold text-right">Amount (৳)</th>
                <th className="px-6 py-4 font-semibold text-right">Paid (৳)</th>
                <th className="px-6 py-4 font-semibold text-right">Due (৳)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filteredSales.map((sale) => {
                const total = sale.sale_price * sale.quantity_drums;
                const due = total - sale.paid_amount;
                return (
                  <tr key={sale.id} className="hover:bg-stone-50 transition-colors">
                    <td className="px-6 py-4 text-stone-600 text-sm">
                      {new Date(sale.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 font-semibold text-stone-800">{sale.client_name}</td>
                    <td className="px-6 py-4 text-stone-600 text-sm">{sale.product_name}</td>
                    <td className="px-6 py-4 text-right font-mono text-stone-800">{total.toLocaleString()}</td>
                    <td className="px-6 py-4 text-right font-mono text-emerald-600">{sale.paid_amount.toLocaleString()}</td>
                    <td className="px-6 py-4 text-right font-mono text-red-500">{sale.is_special_discount ? 0 : due.toLocaleString()}</td>
                  </tr>
                );
              })}
              {filteredSales.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-stone-400 italic">
                    No sales recorded for this period.
                  </td>
                </tr>
              )}
            </tbody>
            <tfoot className="bg-stone-50 font-bold text-stone-900 border-t border-stone-200">
              <tr>
                <td colSpan={3} className="px-6 py-4 text-right uppercase tracking-wider text-xs text-stone-500">Grand Total</td>
                <td className="px-6 py-4 text-right font-mono">৳{totalRevenue.toLocaleString()}</td>
                <td className="px-6 py-4 text-right font-mono text-emerald-600">৳{totalPaid.toLocaleString()}</td>
                <td className="px-6 py-4 text-right font-mono text-red-500">৳{totalDue.toLocaleString()}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}

function TrendingUpIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="23 6 13.5 15.5 8.5 10.5 1 18"></polyline>
      <polyline points="17 6 23 6 23 12"></polyline>
    </svg>
  );
}

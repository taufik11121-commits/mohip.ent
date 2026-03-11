import { useState, useEffect } from 'react';
import { User, AuditLog, Product, Sale } from '../types';
import { History, Trash2, ShieldAlert, Clock, User as UserIcon } from 'lucide-react';
import { motion } from 'motion/react';

interface AdminHistoryProps {
  user: User;
}

export default function AdminHistory({ user }: AdminHistoryProps) {
  const [data, setData] = useState<{
    deletedProducts: Product[];
    deletedSales: Sale[];
    auditLogs: AuditLog[];
  }>({
    deletedProducts: [],
    deletedSales: [],
    auditLogs: []
  });
  const [activeTab, setActiveTab] = useState('logs'); // logs, products, sales

  useEffect(() => {
    const fetchData = async () => {
      const res = await fetch('/api/admin/history', { headers: { 'x-user-id': user.id.toString() } });
      const data = await res.json();
      setData(data);
    };
    fetchData();
  }, [user.id]);

  return (
    <div className="space-y-8">
      <div className="flex bg-white p-1 rounded-2xl border border-stone-200 shadow-sm w-fit">
        {[
          { id: 'logs', label: 'Audit Logs', icon: Clock },
          { id: 'products', label: 'Deleted Products', icon: PackageIcon },
          { id: 'sales', label: 'Deleted Sales', icon: Trash2 },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-6 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center gap-2 ${
              activeTab === tab.id ? 'bg-zinc-900 text-white shadow-lg' : 'text-stone-500 hover:bg-stone-50'
            }`}
          >
            <tab.icon size={18} />
            {tab.label}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-3xl border border-stone-200 shadow-sm overflow-hidden">
        {activeTab === 'logs' && (
          <div className="divide-y divide-stone-100">
            {data.auditLogs.map((log) => (
              <div key={log.id} className="p-6 hover:bg-stone-50 transition-colors flex items-start gap-4">
                <div className="w-10 h-10 rounded-full bg-stone-100 flex items-center justify-center text-stone-500 shrink-0">
                  <UserIcon size={20} />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <p className="font-bold text-stone-800">{log.username}</p>
                    <span className="text-xs text-stone-400">{new Date(log.timestamp).toLocaleString()}</span>
                  </div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider ${
                      log.action.includes('DELETE') ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700'
                    }`}>
                      {log.action}
                    </span>
                  </div>
                  <p className="text-sm text-stone-600">{log.details}</p>
                </div>
              </div>
            ))}
            {data.auditLogs.length === 0 && (
              <div className="p-12 text-center text-stone-400 italic">No audit logs found.</div>
            )}
          </div>
        )}

        {activeTab === 'products' && (
          <table className="w-full text-left">
            <thead>
              <tr className="bg-stone-50 text-stone-500 text-xs uppercase tracking-wider">
                <th className="px-6 py-4 font-semibold">Product Name</th>
                <th className="px-6 py-4 font-semibold">Type</th>
                <th className="px-6 py-4 font-semibold text-right">Cost Price</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {data.deletedProducts.map((p) => (
                <tr key={p.id} className="text-stone-400 italic">
                  <td className="px-6 py-4">{p.name}</td>
                  <td className="px-6 py-4">{p.type}</td>
                  <td className="px-6 py-4 text-right">৳{p.cost_price.toLocaleString()}</td>
                </tr>
              ))}
              {data.deletedProducts.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-6 py-12 text-center text-stone-400 italic">No deleted products.</td>
                </tr>
              )}
            </tbody>
          </table>
        )}

        {activeTab === 'sales' && (
          <table className="w-full text-left">
            <thead>
              <tr className="bg-stone-50 text-stone-500 text-xs uppercase tracking-wider">
                <th className="px-6 py-4 font-semibold">Date</th>
                <th className="px-6 py-4 font-semibold">Client</th>
                <th className="px-6 py-4 font-semibold">Product</th>
                <th className="px-6 py-4 font-semibold text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {data.deletedSales.map((s) => (
                <tr key={s.id} className="text-stone-400 italic">
                  <td className="px-6 py-4">{new Date(s.created_at).toLocaleDateString()}</td>
                  <td className="px-6 py-4">{s.client_name}</td>
                  <td className="px-6 py-4">{s.product_name}</td>
                  <td className="px-6 py-4 text-right">৳{(s.sale_price * s.quantity_drums).toLocaleString()}</td>
                </tr>
              ))}
              {data.deletedSales.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center text-stone-400 italic">No deleted sales records.</td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      <div className="bg-red-50 border border-red-100 rounded-3xl p-6 flex items-start gap-4">
        <div className="p-3 bg-red-100 text-red-600 rounded-2xl">
          <ShieldAlert size={24} />
        </div>
        <div>
          <h4 className="font-bold text-red-900">Data Integrity Notice</h4>
          <p className="text-sm text-red-700 mt-1">
            This section is only visible to Super Admins. All "deleted" items are soft-deleted and preserved here for audit purposes. 
            Permanent deletion is disabled to ensure business continuity and fraud prevention.
          </p>
        </div>
      </div>
    </div>
  );
}

function PackageIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
      <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
      <line x1="12" y1="22.08" x2="12" y2="12"></line>
    </svg>
  );
}

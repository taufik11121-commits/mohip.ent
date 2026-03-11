import { useState, useEffect, FormEvent } from 'react';
import { User, Client } from '../types';
import { Plus, Search, UserPlus, Phone, MapPin, ExternalLink, Printer, Download } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { downloadCSV } from '../utils/export';

interface ClientsProps {
  user: User;
}

export default function Clients({ user }: ClientsProps) {
  const [clients, setClients] = useState<Client[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [newClient, setNewClient] = useState({
    name: '',
    phone: '',
    address: ''
  });

  const fetchClients = async () => {
    const res = await fetch('/api/clients', { headers: { 'x-user-id': user.id.toString() } });
    const data = await res.json();
    setClients(data);
  };

  useEffect(() => {
    fetchClients();
  }, [user.id]);

  const handleAddClient = async (e: FormEvent) => {
    e.preventDefault();
    
    // BD Mobile Validation: starts with 01, total 11 digits
    const bdMobileRegex = /^01[3-9]\d{8}$/;
    if (!bdMobileRegex.test(newClient.phone)) {
      alert("Please enter a valid Bangladesh mobile number (e.g., 01712345678)");
      return;
    }

    const res = await fetch('/api/clients', {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'x-user-id': user.id.toString()
      },
      body: JSON.stringify(newClient),
    });
    if (res.ok) {
      setIsModalOpen(false);
      setNewClient({ name: '', phone: '', address: '' });
      fetchClients();
    }
  };

  const filteredClients = clients.filter(c => 
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.phone.includes(searchTerm)
  );

  const handleExport = () => {
    const headers = ['Client ID', 'Name', 'Phone', 'Address'];
    downloadCSV(
      filteredClients,
      'Client_List',
      headers,
      (c) => [
        c.id,
        c.name,
        c.phone,
        c.address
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
            placeholder="Search clients by name or phone..."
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
            <span>Print List</span>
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
            <UserPlus size={20} />
            <span>Add Client</span>
          </button>
        </div>
      </div>

      {/* Print Header */}
      <div className="hidden print:block mb-8 border-b-2 border-stone-800 pb-4">
        <h1 className="text-2xl font-bold text-stone-900">Client List</h1>
        <p className="text-stone-500">Mohip Enterprise • Generated on {new Date().toLocaleString()}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredClients.map((client, i) => (
          <motion.div
            key={client.id}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: i * 0.05 }}
            className="bg-white p-6 rounded-3xl border border-stone-200 shadow-sm hover:shadow-md transition-all group"
          >
            <div className="flex items-start justify-between mb-4">
              <div className="w-12 h-12 rounded-2xl bg-stone-100 flex items-center justify-center text-stone-500 group-hover:bg-emerald-50 group-hover:text-emerald-600 transition-colors">
                <UserPlus size={24} />
              </div>
              <button className="text-stone-300 hover:text-stone-600 transition-colors">
                <ExternalLink size={18} />
              </button>
            </div>
            <h3 className="text-lg font-bold text-stone-900 mb-1">{client.name}</h3>
            <div className="space-y-2 mt-4">
              <div className="flex items-center gap-2 text-sm text-stone-500">
                <Phone size={14} className="text-emerald-500" />
                <span>{client.phone}</span>
              </div>
              <div className="flex items-start gap-2 text-sm text-stone-500">
                <MapPin size={14} className="text-emerald-500 mt-1 shrink-0" />
                <span>{client.address}</span>
              </div>
            </div>
            <div className="mt-6 pt-4 border-t border-stone-100 flex justify-between items-center">
              <span className="text-[10px] uppercase tracking-widest text-stone-400 font-bold">Client ID: #{client.id}</span>
              <button className="text-xs font-bold text-emerald-600 hover:underline">View Sales History</button>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Add Client Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden"
            >
              <div className="p-6 border-b border-stone-100 flex items-center justify-between bg-stone-50">
                <h3 className="text-xl font-bold text-stone-800">Register New Client</h3>
                <button onClick={() => setIsModalOpen(false)} className="text-stone-400 hover:text-stone-600">
                  <Plus className="rotate-45" size={24} />
                </button>
              </div>
              <form onSubmit={handleAddClient} className="p-8 space-y-6">
                <div>
                  <label className="block text-xs font-bold text-stone-500 uppercase mb-2">Full Name / Company</label>
                  <input
                    type="text"
                    required
                    value={newClient.name}
                    onChange={(e) => setNewClient({...newClient, name: e.target.value})}
                    className="w-full bg-stone-50 border border-stone-200 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    placeholder="Enter client name"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-500 uppercase mb-2">Phone Number</label>
                  <input
                    type="tel"
                    required
                    value={newClient.phone}
                    onChange={(e) => setNewClient({...newClient, phone: e.target.value})}
                    className="w-full bg-stone-50 border border-stone-200 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    placeholder="+880..."
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-500 uppercase mb-2">Address</label>
                  <textarea
                    required
                    value={newClient.address}
                    onChange={(e) => setNewClient({...newClient, address: e.target.value})}
                    className="w-full bg-stone-50 border border-stone-200 rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 min-h-[100px]"
                    placeholder="Enter full address"
                  />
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
                    Save Client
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

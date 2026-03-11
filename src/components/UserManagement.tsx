import { useState, useEffect, FormEvent } from 'react';
import { User } from '../types';
import { UserPlus, Search, Trash2, Shield, User as UserIcon, Building, Briefcase, Edit2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface UserManagementProps {
  currentUser: User;
}

export default function UserManagement({ currentUser }: UserManagementProps) {
  const [users, setUsers] = useState<User[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [newUser, setNewUser] = useState({
    username: '',
    password: '',
    role: 'user' as const,
    full_name: '',
    designation: '',
    company: 'Mohip Enterprise',
    permissions: ['dashboard', 'inventory', 'sales', 'clients', 'reports'] as string[]
  });

  const availablePermissions = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'inventory', label: 'Inventory' },
    { id: 'sales', label: 'Sales Ledger' },
    { id: 'clients', label: 'Clients' },
    { id: 'reports', label: 'Reports' },
    { id: 'users', label: 'User Management' },
    { id: 'history', label: 'Admin History' },
  ];

  const fetchUsers = async () => {
    const res = await fetch('/api/admin/users', { headers: { 'x-user-id': currentUser.id.toString() } });
    const data = await res.json();
    setUsers(data);
  };

  useEffect(() => {
    fetchUsers();
  }, [currentUser.id]);

  const handleAddUser = async (e: FormEvent) => {
    e.preventDefault();
    const url = editingUser ? `/api/admin/users/${editingUser.id}` : '/api/admin/users';
    const method = editingUser ? 'PUT' : 'POST';

    const res = await fetch(url, {
      method,
      headers: { 
        'Content-Type': 'application/json',
        'x-user-id': currentUser.id.toString()
      },
      body: JSON.stringify(newUser),
    });
    if (res.ok) {
      setIsModalOpen(false);
      setEditingUser(null);
      setNewUser({ 
        username: '', 
        password: '', 
        role: 'user', 
        full_name: '', 
        designation: '', 
        company: 'Mohip Enterprise',
        permissions: ['dashboard', 'inventory', 'sales', 'clients', 'reports']
      });
      fetchUsers();
    } else {
      const err = await res.json();
      alert(err.error || `Failed to ${editingUser ? 'update' : 'add'} user`);
    }
  };

  const handleEdit = (user: User) => {
    setEditingUser(user);
    setNewUser({
      username: user.username,
      password: '', // Don't show password
      role: user.role,
      full_name: user.full_name || '',
      designation: user.designation || '',
      company: user.company || 'Mohip Enterprise',
      permissions: user.permissions ? JSON.parse(user.permissions) : []
    });
    setIsModalOpen(true);
  };

  const handleDelete = async (id: number) => {
    if (id === currentUser.id) {
      alert("You cannot delete yourself.");
      return;
    }
    if (!confirm('Are you sure you want to delete this user? All their associated client records will remain but they will lose access.')) return;
    try {
      const res = await fetch(`/api/admin/users/${id}`, {
        method: 'DELETE',
        headers: { 'x-user-id': currentUser.id.toString() }
      });
      if (res.ok) {
        fetchUsers();
      } else {
        const err = await res.json();
        alert(err.error || 'Failed to delete user. This might be because the user has existing records (Sales/Clients) linked to them.');
      }
    } catch (e) {
      alert('Connection error while trying to delete user.');
    }
  };

  const filteredUsers = users.filter(u => 
    u.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.full_name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" size={18} />
          <input
            type="text"
            placeholder="Search users by name or ID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-white border border-stone-200 rounded-2xl py-2.5 pl-10 pr-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
          />
        </div>
        <button
          onClick={() => {
            setEditingUser(null);
            setNewUser({ 
              username: '', 
              password: '', 
              role: 'user', 
              full_name: '', 
              designation: '', 
              company: 'Mohip Enterprise',
              permissions: ['dashboard', 'inventory', 'sales', 'clients', 'reports']
            });
            setIsModalOpen(true);
          }}
          className="bg-zinc-900 hover:bg-zinc-800 text-white px-6 py-2.5 rounded-2xl font-bold transition-all shadow-lg flex items-center gap-2"
        >
          <UserPlus size={20} />
          <span>Create New User</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredUsers.map((user, i) => (
          <motion.div
            key={user.id}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: i * 0.05 }}
            className="bg-white p-6 rounded-3xl border border-stone-200 shadow-sm hover:shadow-md transition-all group relative overflow-hidden"
          >
            <div className="flex items-start justify-between mb-4 relative z-10">
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${user.role === 'admin' ? 'bg-emerald-100 text-emerald-600' : 'bg-stone-100 text-stone-500'}`}>
                {user.role === 'admin' ? <Shield size={24} /> : <UserIcon size={24} />}
              </div>
              <div className="flex gap-1">
                <button 
                  onClick={() => handleEdit(user)}
                  className="text-stone-300 hover:text-emerald-500 transition-colors p-2"
                  title="Edit User"
                >
                  <Edit2 size={18} />
                </button>
                {user.id !== currentUser.id && (
                  <button 
                    onClick={() => handleDelete(user.id)}
                    className="text-stone-300 hover:text-red-500 transition-colors p-2"
                    title="Delete User"
                  >
                    <Trash2 size={18} />
                  </button>
                )}
              </div>
            </div>
            
            <div className="relative z-10">
              <h3 className="text-lg font-bold text-stone-900 mb-0.5">{user.full_name || 'Unnamed User'}</h3>
              <p className="text-xs font-bold text-emerald-600 uppercase tracking-widest mb-4">ID: {user.username}</p>
              
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm text-stone-500">
                  <Briefcase size={14} className="text-stone-400" />
                  <span>{user.designation || 'No Designation'}</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-stone-500">
                  <Building size={14} className="text-stone-400" />
                  <span>{user.company || 'Mohip Enterprise'}</span>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-stone-100 flex flex-col gap-3 relative z-10">
              <div className="flex flex-wrap gap-1">
                {user.permissions && JSON.parse(user.permissions).map((p: string) => (
                  <span key={p} className="text-[8px] font-bold px-1.5 py-0.5 rounded bg-stone-100 text-stone-500 uppercase">
                    {p}
                  </span>
                ))}
              </div>
              <div className="flex justify-between items-center">
                <span className={`text-[10px] font-bold px-2 py-1 rounded-lg uppercase tracking-tighter ${user.role === 'admin' ? 'bg-emerald-50 text-emerald-700' : 'bg-stone-50 text-stone-600'}`}>
                  {user.role}
                </span>
                {user.id === currentUser.id && (
                  <span className="text-[10px] text-emerald-600 font-bold uppercase italic">Logged In</span>
                )}
              </div>
            </div>

            {user.role === 'admin' && (
              <div className="absolute -right-4 -bottom-4 opacity-5">
                <Shield size={120} />
              </div>
            )}
          </motion.div>
        ))}
      </div>

      {/* Create User Modal */}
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
                <h3 className="text-xl font-bold text-stone-800">{editingUser ? 'Edit User Account' : 'Create User Account'}</h3>
                <button onClick={() => setIsModalOpen(false)} className="text-stone-400 hover:text-stone-600">
                  <PlusIcon className="rotate-45" size={24} />
                </button>
              </div>
              <form onSubmit={handleAddUser} className="p-8 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2">
                    <label className="block text-xs font-bold text-stone-500 uppercase mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      value={newUser.full_name}
                      onChange={(e) => setNewUser({...newUser, full_name: e.target.value})}
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl py-2.5 px-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                      placeholder="e.g. Md Taufikur Rahman"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-500 uppercase mb-1">User ID (Username)</label>
                    <input
                      type="text"
                      required
                      value={newUser.username}
                      onChange={(e) => setNewUser({...newUser, username: e.target.value})}
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl py-2.5 px-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                      placeholder="e.g. ME03"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-500 uppercase mb-1">Password {editingUser && '(Leave blank to keep current)'}</label>
                    <input
                      type="password"
                      required={!editingUser}
                      value={newUser.password}
                      onChange={(e) => setNewUser({...newUser, password: e.target.value})}
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl py-2.5 px-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                      placeholder="••••••••"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-500 uppercase mb-1">Designation</label>
                    <input
                      type="text"
                      value={newUser.designation}
                      onChange={(e) => setNewUser({...newUser, designation: e.target.value})}
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl py-2.5 px-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                      placeholder="e.g. Sales Executive"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-500 uppercase mb-1">Role</label>
                    <select
                      value={newUser.role}
                      onChange={(e) => setNewUser({...newUser, role: e.target.value as any})}
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl py-2.5 px-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    >
                      <option value="user">General User</option>
                      <option value="admin">Super Admin</option>
                    </select>
                  </div>
                  <div className="col-span-2">
                    <label className="block text-xs font-bold text-stone-500 uppercase mb-2">Permissions (Access Control)</label>
                    <div className="grid grid-cols-2 gap-2 bg-stone-50 p-4 rounded-xl border border-stone-200">
                      {availablePermissions.map(p => (
                        <label key={p.id} className="flex items-center gap-2 cursor-pointer group">
                          <input
                            type="checkbox"
                            checked={newUser.permissions.includes(p.id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setNewUser({...newUser, permissions: [...newUser.permissions, p.id]});
                              } else {
                                setNewUser({...newUser, permissions: newUser.permissions.filter(perm => perm !== p.id)});
                              }
                            }}
                            className="w-4 h-4 rounded border-stone-300 text-emerald-600 focus:ring-emerald-500/20"
                          />
                          <span className="text-xs text-stone-600 group-hover:text-stone-900 transition-colors">{p.label}</span>
                        </label>
                      ))}
                    </div>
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
                    className="flex-1 bg-zinc-900 hover:bg-zinc-800 text-white px-6 py-3 rounded-xl font-bold transition-all shadow-lg"
                  >
                    {editingUser ? 'Update Account' : 'Create Account'}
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

function PlusIcon({ size, className }: { size: number, className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <line x1="12" y1="5" x2="12" y2="19"></line>
      <line x1="5" y1="12" x2="19" y2="12"></line>
    </svg>
  );
}
